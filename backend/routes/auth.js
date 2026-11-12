import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  createUser,
  findDeliveryAddressByUserId,
  findUserByEmail,
  saveDeliveryAddress,
} from '../database.js';

const router = express.Router();
const jwtSecret = process.env.JWT_SECRET || 'shoppingcart-secret';

const authenticate = (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) {
    return res.status(401).json({ message: 'Please sign in to save your delivery address.' });
  }

  try {
    const payload = jwt.verify(token, jwtSecret);
    if (typeof payload !== 'object' || !Number.isInteger(payload.id)) {
      return res.status(401).json({ message: 'Your sign-in session is invalid. Please sign in again.' });
    }

    req.userId = payload.id;
    return next();
  } catch {
    return res.status(401).json({ message: 'Your sign-in session has expired. Please sign in again.' });
  }
};

router.post('/signup', async (req, res) => {
  const { name, email, password, mobile, address } = req.body;

  if (!name || !email || !password || !mobile || !address) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = findUserByEmail(normalizedEmail);
  if (existingUser) {
    return res.status(409).json({ message: 'User already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  let user;
  try {
    user = createUser({ name, email: normalizedEmail, password: hashedPassword, mobile, address });
  } catch {
    return res.status(409).json({ message: 'User already exists' });
  }

  const token = jwt.sign({ id: user.id, email: user.email }, jwtSecret, {
    expiresIn: '7d',
  });

  res.status(201).json({
    message: 'User created successfully',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      address: user.address,
      deliveryAddress: null,
    },
  });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = findUserByEmail(email);

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const token = jwt.sign({ id: user.id, email: user.email }, jwtSecret, {
    expiresIn: '7d',
  });

  res.json({
    message: 'Login successful',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      address: user.address,
      deliveryAddress: findDeliveryAddressByUserId(user.id),
    },
  });
});

router.put('/delivery-address', authenticate, (req, res) => {
  const address = req.body?.address;
  const fields = ['name', 'phone', 'street', 'city', 'state', 'pincode'];
  if (!address || fields.some((field) => typeof address[field] !== 'string' || !address[field].trim())) {
    return res.status(400).json({ message: 'Please provide your complete delivery address.' });
  }

  const normalizedAddress = Object.fromEntries(
    fields.map((field) => [field, address[field].trim()])
  );
  const deliveryAddress = saveDeliveryAddress(req.userId, normalizedAddress);

  return res.json({ deliveryAddress });
});

export default router;
