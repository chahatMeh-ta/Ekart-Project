import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import express from 'express';
import Razorpay from 'razorpay';
import { authenticate } from './auth.js';
import {
  createPaymentOrderRecord,
  findPaidPaymentOrdersByUserId,
  findPaymentOrder,
  markPaymentOrderEmailSent,
  markPaymentOrderPaid,
} from '../database.js';
import { sendOrderConfirmation } from '../email.js';
import { findProductById, findProductByName } from './products.js';

const router = express.Router();
const addressFields = ['name', 'phone', 'street', 'city', 'state', 'pincode'];

function getRazorpay() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret || keyId.startsWith('your_') || keySecret.startsWith('your_')) {
    return null;
  }

  return {
    keyId,
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
  };
}

function getOrderDetails(body) {
  const { items, address } = body || {};
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return { error: 'Your order must contain between 1 and 50 items.' };
  }

  if (
    !address
    || typeof address !== 'object'
    || Array.isArray(address)
    || addressFields.some((field) => (
      typeof address[field] !== 'string'
      || !address[field].trim()
      || address[field].length > 200
    ))
  ) {
    return { error: 'Please provide a complete delivery address.' };
  }

  const orderItems = [];
  for (const item of items) {
    const productId = Number(item?.id);
    const quantity = Number(item?.quantity);
    const product = Number.isSafeInteger(productId) ? findProductById(productId) : null;
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return { error: 'Your order contains an invalid product or quantity.' };
    }

    const size = typeof item?.size === 'string' ? item.size.trim() : '';
    if (product.sizes?.length && !product.sizes.includes(size)) {
      return { error: `Please choose a valid size for ${product.name}.` };
    }

    orderItems.push({
      id: product.id,
      name: product.name,
      category: product.category,
      type: product.type,
      image: product.image,
      description: product.description,
      oldPrice: product.oldPrice,
      discount: product.discount,
      color: product.color,
      fabric: product.fabric,
      style: product.style,
      pattern: product.pattern,
      occasion: product.occasion,
      sizes: product.sizes || [],
      features: product.features || [],
      tags: product.tags || [],
      size,
      quantity,
      price: product.price,
    });
  }

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const total = Math.round(subtotal >= 6000 ? subtotal * 0.9 : subtotal);
  const amountPaise = total * 100;
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) {
    return { error: 'The order total is invalid.' };
  }

  return {
    order: {
      items: orderItems,
      subtotal,
      discount: subtotal - total,
      total,
      address: Object.fromEntries(addressFields.map((field) => [field, address[field].trim()])),
    },
    amountPaise,
  };
}

router.get('/history', authenticate, (req, res) => {
  const orders = findPaidPaymentOrdersByUserId(req.userId).map((order) => ({
    ...order,
    items: order.items.map((item) => {
      const product = findProductByName(item.name);
      return product ? { ...product, ...item, image: item.image || product.image } : item;
    }),
  }));
  return res.json({ orders });
});

router.post('/create-order', authenticate, async (req, res) => {
  const details = getOrderDetails(req.body);
  if (details.error) {
    return res.status(400).json({ message: details.error });
  }

  const razorpayConfig = getRazorpay();
  if (!razorpayConfig) {
    return res.status(503).json({ message: 'Razorpay is not configured. Check the backend payment keys.' });
  }

  const receipt = `desire_${randomUUID().replace(/-/g, '').slice(0, 20)}`;
  try {
    const razorpayOrder = await razorpayConfig.client.orders.create({
      amount: details.amountPaise,
      currency: 'INR',
      receipt,
    });

    createPaymentOrderRecord({
      orderId: razorpayOrder.id,
      userId: req.userId,
      amountPaise: details.amountPaise,
      currency: 'INR',
      order: details.order,
    });

    return res.json({
      success: true,
      keyId: razorpayConfig.keyId,
      order: {
        id: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
    });
  } catch (error) {
    console.error('Razorpay order creation failed:', error.code || error.name);
    return res.status(502).json({ message: 'Could not start the payment. Please try again.' });
  }
});

router.post('/verify', authenticate, async (req, res) => {
  const orderId = req.body?.razorpay_order_id;
  const paymentId = req.body?.razorpay_payment_id;
  const signature = req.body?.razorpay_signature;
  if (
    typeof orderId !== 'string'
    || orderId.length > 100
    || typeof paymentId !== 'string'
    || paymentId.length > 100
    || typeof signature !== 'string'
    || !/^[a-f\d]{64}$/i.test(signature)
  ) {
    return res.status(400).json({ message: 'Payment verification failed.' });
  }

  const orderRecord = findPaymentOrder(orderId);
  if (!orderRecord || orderRecord.user_id !== req.userId) {
    return res.status(404).json({ message: 'The payment order could not be found.' });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) {
    return res.status(503).json({ message: 'Razorpay is not configured. Check the backend payment keys.' });
  }

  const expectedSignature = createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const receivedSignature = Buffer.from(signature, 'hex');
  if (
    receivedSignature.length !== expectedSignature.length
    || !timingSafeEqual(expectedSignature, receivedSignature)
  ) {
    return res.status(400).json({ message: 'Payment verification failed.' });
  }

  if (orderRecord.status === 'paid' && orderRecord.payment_id !== paymentId) {
    return res.status(409).json({ message: 'This order has already been paid.' });
  }

  if (orderRecord.status !== 'paid') {
    const razorpayConfig = getRazorpay();
    if (!razorpayConfig) {
      return res.status(503).json({ message: 'Razorpay is not configured. Check the backend payment keys.' });
    }

    try {
      let payment = await razorpayConfig.client.payments.fetch(paymentId);
      if (
        payment.order_id !== orderId
        || payment.amount !== orderRecord.amount_paise
        || payment.currency !== orderRecord.currency
      ) {
        return res.status(400).json({ message: 'The payment details do not match this order.' });
      }

      if (payment.status === 'authorized') {
        payment = await razorpayConfig.client.payments.capture(
          paymentId,
          orderRecord.amount_paise,
          orderRecord.currency,
        );
      }
      if (payment.status !== 'captured') {
        return res.status(409).json({ message: 'Payment has not been captured. Please try again.' });
      }

      markPaymentOrderPaid(orderId, paymentId);
    } catch (error) {
      console.error('Razorpay payment verification failed:', error.code || error.name);
      return res.status(502).json({ message: 'Could not confirm the payment yet. Please retry verification.' });
    }
  }

  if (!orderRecord.email_sent) {
    try {
      await sendOrderConfirmation(req.user.email, {
        ...JSON.parse(orderRecord.order_data),
        orderId,
        createdAt: new Date().toISOString(),
      });
      markPaymentOrderEmailSent(orderId);
    } catch (error) {
      console.error('Paid order confirmation email delivery failed:', error.name);
      return res.json({
        success: true,
        emailSent: false,
        message: 'Payment received, but the confirmation email could not be sent. Please contact the store.',
        orderId,
      });
    }
  }

  return res.json({
    success: true,
    emailSent: true,
    email: req.user.email,
    orderId,
  });
});

export default router;
