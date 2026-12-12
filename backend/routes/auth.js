import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import {
  createUser,
  deleteAuthChallenge,
  findAuthChallenge,
  findDeliveryAddressByUserId,
  findUserByEmail,
  findUserById,
  incrementAuthChallengeAttempts,
  saveAuthChallenge,
  saveDeliveryAddress,
  updateUserProfile,
} from '../database.js';
import { AuthEmailError, sendAuthCode, sendVerificationConfirmation } from '../email.js';

const router = express.Router();
const jwtSecret = process.env.JWT_SECRET || 'shoppingcart-secret';
const codeLifetimeMs = 10 * 60 * 1000;
const codeResendDelayMs = 60 * 1000;
const maxCodeAttempts = 5;

const normalizeEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');
const emailPattern = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const phonePattern = /^\+?[0-9\s()-]{7,20}$/;

function isValidPassword(password) {
  return typeof password === 'string'
    && password.length >= 8
    && Buffer.byteLength(password, 'utf8') <= 72
    && /[A-Za-z]/.test(password)
    && /\d/.test(password);
}

function passwordMessage() {
  return 'Password must be 8-72 bytes and include at least one letter and one number.';
}

function isEmailConflict(error) {
  return error?.errcode === 2067;
}

function userResponse(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    address: user.address,
    deliveryAddress: findDeliveryAddressByUserId(user.id),
    hasPassword: Boolean(user.has_password),
  };
}

function sessionResponse(user, rememberMe) {
  const token = jwt.sign({ id: user.id, email: user.email, version: user.token_version }, jwtSecret, {
    expiresIn: rememberMe ? '30d' : '12h',
  });
  return {
    message: 'Login successful',
    token,
    user: userResponse(user),
  };
}

function hashCode(email, purpose, code) {
  return createHmac('sha256', jwtSecret)
    .update(`${purpose}:${email}:${code}`)
    .digest('hex');
}

async function sendChallenge(email, purpose, payload) {
  const previousChallenge = findAuthChallenge(email, purpose);
  const now = Date.now();
  if (previousChallenge && now - previousChallenge.created_at < codeResendDelayMs) {
    return false;
  }

  const code = String(randomInt(100000, 1000000));
  saveAuthChallenge({
    email,
    purpose,
    codeHash: hashCode(email, purpose, code),
    expiresAt: now + codeLifetimeMs,
    createdAt: now,
    payload: payload ?? previousChallenge?.payload,
  });

  try {
    await sendAuthCode(email, code, purpose);
  } catch (error) {
    deleteAuthChallenge(email, purpose);
    console.error('Authentication email delivery failed:', error.name);
    if (error instanceof AuthEmailError) {
      throw error;
    }
    throw new AuthEmailError('The email could not be sent. Check the SMTP settings in backend/.env.');
  }

  return true;
}

function verifyChallenge(email, purpose, submittedCode) {
  const challenge = findAuthChallenge(email, purpose);
  if (!challenge || challenge.expires_at <= Date.now() || challenge.attempts >= maxCodeAttempts) {
    deleteAuthChallenge(email, purpose);
    return null;
  }

  const code = typeof submittedCode === 'string' ? submittedCode.trim() : '';
  const expected = Buffer.from(challenge.code_hash, 'hex');
  const actual = Buffer.from(hashCode(email, purpose, code), 'hex');
  if (code.length !== 6 || !/^\d{6}$/.test(code) || !timingSafeEqual(expected, actual)) {
    incrementAuthChallengeAttempts(email, purpose);
    return null;
  }

  return challenge;
}

export const authenticate = (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) {
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }

  let payload;
  try {
    payload = jwt.verify(token, jwtSecret);
  } catch {
    return res.status(401).json({ message: 'Your sign-in session has expired. Please sign in again.' });
  }

  if (typeof payload !== 'object' || !Number.isInteger(payload.id)) {
    return res.status(401).json({ message: 'Your sign-in session is invalid. Please sign in again.' });
  }

  const user = findUserById(payload.id);
  if (!user) {
    return res.status(401).json({ message: 'Your account is no longer available. Please sign in again.' });
  }
  if (payload.version !== user.token_version) {
    return res.status(401).json({ message: 'Your sign-in session has changed. Please sign in again.' });
  }

  req.user = user;
  req.userId = user.id;
  return next();
};

router.post('/signup', async (req, res) => {
  const { name, mobile, address } = req.body || {};
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (
    typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100
    || !emailPattern.test(email)
    || !isValidPassword(password)
    || typeof mobile !== 'string' || !phonePattern.test(mobile.trim())
    || typeof address !== 'string' || address.trim().length < 5
  ) {
    return res.status(400).json({
      message: `Enter a valid name, email, phone number, and address. ${passwordMessage()}`,
    });
  }

  if (findUserByEmail(email)) {
    return res.status(409).json({ message: 'An account with this email already exists. Please sign in.' });
  }

  const pendingSignup = JSON.stringify({
    name: name.trim(),
    mobile: mobile.trim(),
    address: address.trim(),
    password: await bcrypt.hash(password, 10),
  });

  try {
    const sent = await sendChallenge(email, 'signup', pendingSignup);
    if (!sent) {
      return res.status(202).json({
        message: 'A verification code was recently sent. Check your inbox or wait before requesting another code.',
        email,
        requiresVerification: true,
      });
    }
  } catch (error) {
    return res.status(503).json({ message: error.message });
  }

  return res.status(202).json({
    message: 'A verification code has been sent to your email.',
    email,
    requiresVerification: true,
  });
});

router.post('/verify-email', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const challenge = verifyChallenge(email, 'signup', req.body?.code);
  if (!challenge) {
    return res.status(400).json({ message: 'The code is invalid or expired. Request a new code and try again.' });
  }

  const signup = JSON.parse(challenge.payload || '{}');
  deleteAuthChallenge(email, 'signup');

  let user;
  try {
    user = createUser({
      ...signup,
      email,
      emailVerified: true,
      hasPassword: true,
      authProvider: 'password',
    });
  } catch (error) {
    if (isEmailConflict(error)) {
      return res.status(409).json({ message: 'An account with this email already exists. Please sign in.' });
    }
    console.error('Could not create verified account:', error.message);
    return res.status(500).json({ message: 'Your account could not be created. Please try again.' });
  }

  const response = sessionResponse(user, req.body?.rememberMe === true);
  try {
    await sendVerificationConfirmation(email, user.name);
    response.message = 'Your email is verified and a confirmation email has been sent.';
    response.emailConfirmationSent = true;
  } catch (error) {
    console.error('Verification confirmation email delivery failed:', error.name);
    response.message = 'Your email is verified, but we could not send the confirmation email.';
    response.emailConfirmationSent = false;
  }
  return res.status(201).json(response);
});

router.post('/resend-code', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const purpose = req.body?.purpose;
  if (!emailPattern.test(email) || !['signup', 'password-reset', 'login'].includes(purpose)) {
    return res.status(400).json({ message: 'Provide a valid email address and verification request.' });
  }

  const challenge = findAuthChallenge(email, purpose);
  const user = ['password-reset', 'login'].includes(purpose) ? findUserByEmail(email) : null;
  if (
    !challenge
    || (['password-reset', 'login'].includes(purpose) && (!user || !user.email_verified))
  ) {
    return res.status(404).json({ message: 'No pending verification was found. Start the request again.' });
  }

  try {
    const sent = await sendChallenge(email, purpose, challenge.payload);
    if (!sent) {
      return res.status(429).json({ message: 'Please wait one minute before requesting another code.' });
    }
  } catch (error) {
    return res.status(503).json({ message: error.message });
  }

  return res.json({ message: 'A new code has been sent to your email.' });
});

router.post('/login', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!emailPattern.test(email) || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Enter a valid email and password.' });
  }

  const user = findUserByEmail(email);
  if (!user || !user.has_password || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Email or password is incorrect. If you signed up with Google, use Google sign-in.' });
  }
  if (!user.email_verified) {
    return res.status(403).json({ message: 'Please verify your email before signing in.' });
  }

  try {
    const sent = await sendChallenge(email, 'login');
    return res.status(202).json({
      message: sent
        ? 'A login verification code has been sent to your email.'
        : 'A login verification code was recently sent. Check your inbox or wait before requesting another code.',
      email,
      requiresVerification: true,
    });
  } catch (error) {
    return res.status(503).json({ message: error.message });
  }
});

router.post('/verify-login', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!emailPattern.test(email)) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }

  const challenge = verifyChallenge(email, 'login', req.body?.code);
  const user = findUserByEmail(email);
  if (!challenge || !user || !user.email_verified) {
    return res.status(400).json({ message: 'The code is invalid or expired. Request a new code and try again.' });
  }

  deleteAuthChallenge(email, 'login');
  return res.json(sessionResponse(user, req.body?.rememberMe === true));
});

router.get('/session', authenticate, (req, res) => {
  return res.json({ user: userResponse(req.user) });
});

router.post('/forgot-password', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!emailPattern.test(email)) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }

  const user = findUserByEmail(email);
  if (user?.email_verified) {
    try {
      await sendChallenge(email, 'password-reset');
    } catch (error) {
      return res.status(503).json({ message: error.message });
    }
  }

  return res.json({ message: 'If an account exists for this email, a password reset code has been sent.' });
});

router.post('/reset-password', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!emailPattern.test(email) || !isValidPassword(password)) {
    return res.status(400).json({ message: passwordMessage() });
  }

  const challenge = verifyChallenge(email, 'password-reset', req.body?.code);
  const user = findUserByEmail(email);
  if (!challenge || !user || !user.email_verified) {
    return res.status(400).json({ message: 'The code is invalid or expired. Request a new code and try again.' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  updateUserProfile(user.id, { name: user.name, mobile: user.mobile, password: hashedPassword });
  deleteAuthChallenge(email, 'password-reset');
  return res.json({ message: 'Your password has been reset. You can now sign in.' });
});

router.post('/google', async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const credential = req.body?.credential;
  if (!clientId) {
    return res.status(503).json({ message: 'Google sign-in is not configured yet. Add the Google OAuth Client ID to the backend settings.' });
  }
  if (typeof credential !== 'string' || !credential) {
    return res.status(400).json({ message: 'Google did not provide a valid sign-in credential.' });
  }

  let googleUser;
  try {
    const ticket = await new OAuth2Client(clientId).verifyIdToken({ idToken: credential, audience: clientId });
    googleUser = ticket.getPayload();
  } catch {
    return res.status(401).json({ message: 'Google could not verify this sign-in. Please try again.' });
  }

  const email = normalizeEmail(googleUser?.email);
  if (!emailPattern.test(email) || googleUser?.email_verified !== true) {
    return res.status(401).json({ message: 'Your Google account must have a verified email address.' });
  }

  let user = findUserByEmail(email);
  if (user && !user.email_verified) {
    return res.status(403).json({ message: 'Please verify this email using the verification code sent to your inbox.' });
  }
  if (!user) {
    try {
      user = createUser({
        name: googleUser.name || email.split('@')[0],
        email,
        password: await bcrypt.hash(randomBytes(32).toString('hex'), 10),
        mobile: '',
        address: '',
        emailVerified: true,
        hasPassword: false,
        authProvider: 'google',
      });
    } catch (error) {
      user = findUserByEmail(email);
      if (!user) {
        if (isEmailConflict(error)) {
          return res.status(409).json({ message: 'Could not create your account. Please try again.' });
        }
        console.error('Could not create Google account:', error.message);
        return res.status(500).json({ message: 'Could not create your account. Please try again.' });
      }
    }
  }

  try {
    const sent = await sendChallenge(email, 'login');
    return res.status(202).json({
      message: sent
        ? 'A login verification code has been sent to your email.'
        : 'A login verification code was recently sent. Check your inbox or wait before requesting another code.',
      email,
      requiresVerification: true,
    });
  } catch (error) {
    return res.status(503).json({ message: error.message });
  }
});

router.put('/profile', authenticate, async (req, res) => {
  const { name, mobile, currentPassword, newPassword } = req.body || {};
  if (
    typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100
    || typeof mobile !== 'string' || !phonePattern.test(mobile.trim())
  ) {
    return res.status(400).json({ message: 'Enter a valid name and phone number.' });
  }

  let password;
  if (newPassword) {
    if (!isValidPassword(newPassword)) {
      return res.status(400).json({ message: passwordMessage() });
    }
    if (req.user.has_password) {
      if (typeof currentPassword !== 'string' || !(await bcrypt.compare(currentPassword, req.user.password))) {
        return res.status(401).json({ message: 'Enter your current password to set a new one.' });
      }
    }
    password = await bcrypt.hash(newPassword, 10);
  }

  const user = updateUserProfile(req.userId, { name, mobile, password });
  const response = { user: userResponse(user) };
  if (password) {
    response.token = jwt.sign(
      { id: user.id, email: user.email, version: user.token_version },
      jwtSecret,
      { expiresIn: req.body?.rememberMe === true ? '30d' : '12h' },
    );
  }
  return res.json(response);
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
