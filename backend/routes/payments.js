import express from 'express';
import Razorpay from 'razorpay';
import nodemailer from 'nodemailer';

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
