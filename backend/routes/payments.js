import express from 'express';
import Razorpay from 'razorpay';
import nodemailer from 'nodemailer';
import { randomUUID } from 'node:crypto';
import { authenticate } from './auth.js';
import { findProductById } from './products.js';
import { AuthEmailError, sendOrderConfirmation } from '../email.js';

const router = express.Router();

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_1234567890',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'demo_secret_key',
});

const sendOrderEmail = async ({ email, orderId, amount, products, address }) => {
  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: Number(process.env.EMAIL_PORT || 587),
    secure: false,
    auth: {
      user: process.env.EMAIL_USER || 'your_email@gmail.com',
      pass: process.env.EMAIL_PASS || 'your_email_password',
    },
  });

  const productList = products
    .map(
      (item) => `- ${item.name} x ${item.quantity} = ₹${item.price * item.quantity}`
    )
    .join('<br>');

  const mailOptions = {
    from: process.env.EMAIL_USER || 'your_email@gmail.com',
    to: email,
    subject: `Your ShoppingCartWeb Order ${orderId}`,
    html: `
      <h2>Order Confirmed</h2>
      <p><strong>Order ID:</strong> ${orderId}</p>
      <p><strong>Total Amount:</strong> ₹${amount}</p>
      <p><strong>Delivery Address:</strong> ${address}</p>
      <h3>Products</h3>
      <p>${productList}</p>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.log('Email sending failed:', error.message);
    return false;
  }
};

router.post('/demo-order', authenticate, async (req, res) => {
  const { items, address } = req.body || {};
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return res.status(400).json({ message: 'Your order must contain between 1 and 50 items.' });
  }

  const addressFields = ['name', 'phone', 'street', 'city', 'state', 'pincode'];
  if (
    !address
    || addressFields.some((field) => (
      typeof address[field] !== 'string'
      || !address[field].trim()
      || address[field].length > 200
    ))
  ) {
    return res.status(400).json({ message: 'Please provide a complete delivery address.' });
  }

  const orderItems = [];
  for (const item of items) {
    const productId = Number(item?.id);
    const quantity = Number(item?.quantity);
    const product = Number.isSafeInteger(productId) ? findProductById(productId) : null;
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return res.status(400).json({ message: 'Your order contains an invalid product or quantity.' });
    }

    const size = typeof item.size === 'string' ? item.size.trim() : '';
    if (product.sizes?.length && !product.sizes.includes(size)) {
      return res.status(400).json({ message: `Please choose a valid size for ${product.name}.` });
    }

    orderItems.push({
      name: product.name,
      type: product.type,
      color: product.color,
      fabric: product.fabric,
      size,
      quantity,
      price: product.price,
    });
  }

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const total = Math.round(subtotal >= 6000 ? subtotal * 0.9 : subtotal);
  const createdAt = new Date();
  const order = {
    orderId: `DEMO-${randomUUID().slice(0, 8).toUpperCase()}`,
    createdAt,
    items: orderItems,
    subtotal,
    discount: subtotal - total,
    total,
    address: Object.fromEntries(addressFields.map((field) => [field, address[field].trim()])),
  };

  try {
    await sendOrderConfirmation(req.user.email, order);
  } catch (error) {
    console.error('Order confirmation email delivery failed:', error.name);
    const message = error instanceof AuthEmailError
      ? error.message
      : 'The order confirmation email could not be sent. Please try again.';
    return res.status(502).json({ message });
  }

  return res.json({
    success: true,
    orderId: order.orderId,
    createdAt: createdAt.toISOString(),
    email: req.user.email,
  });
});

router.post('/create-order', async (req, res) => {
  const { amount, currency = 'INR', receipt = 'order_rcptid_11' } = req.body;

  if (!amount) {
    return res.status(400).json({ message: 'Amount is required' });
  }

  try {
    const order = await razorpay.orders.create({
      amount: Number(amount) * 100,
      currency,
      receipt,
    });

    res.json({
      success: true,
      order,
      keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_1234567890',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Razorpay order creation failed',
      error: error.message,
    });
  }
});

router.post('/verify', async (req, res) => {
  const { paymentId, orderId, signature, email, amount, products, address } = req.body;

  if (!paymentId || !orderId || !signature) {
    return res.status(400).json({ message: 'Payment verification failed' });
  }

  const emailSent = await sendOrderEmail({
    email: email || 'demo@example.com',
    orderId,
    amount,
    products: products || [],
    address: address || 'Demo Address',
  });

  res.json({
    success: true,
    message: 'Payment verified successfully',
    emailSent,
    orderId,
    paymentId,
  });
});

export default router;
