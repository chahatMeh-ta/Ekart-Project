import nodemailer from 'nodemailer';

export class AuthEmailError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthEmailError';
  }
}

const exampleValues = new Set([
  'your_email@gmail.com',
  'your_email_password',
  'your_gmail_address@gmail.com',
  'your_gmail_app_password',
]);

function createTransporter() {
  const host = process.env.EMAIL_HOST?.trim();
  const port = Number(process.env.EMAIL_PORT);
  const user = process.env.EMAIL_USER?.trim();
  const configuredPassword = process.env.EMAIL_PASS?.trim();
  const isGmail = host?.toLowerCase() === 'smtp.gmail.com';
  const password = isGmail ? configuredPassword?.replace(/\s/g, '') : configuredPassword;
  if (
    !host
    || !Number.isInteger(port)
    || port < 1
    || port > 65535
    || !user
    || !password
    || exampleValues.has(user.toLowerCase())
    || exampleValues.has(password.toLowerCase())
  ) {
    const instructions = isGmail
      ? 'Set EMAIL_USER to your Gmail address and EMAIL_PASS to its Google App Password, not your normal Gmail password.'
      : 'Set valid EMAIL_HOST, EMAIL_PORT, EMAIL_USER, and EMAIL_PASS values.';
    throw new AuthEmailError(`Email delivery is not configured. ${instructions}`);
  }
  if (isGmail && !/^[A-Za-z0-9]{16}$/.test(password)) {
    throw new AuthEmailError('A Gmail App Password must be 16 letters and numbers. Remove the spaces shown when Google displays it.');
  }

  return {
    user,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass: password },
    }),
  };
}

function safeDeliveryError(error) {
  if (error.code === 'EAUTH' || error.responseCode === 535) {
    return new AuthEmailError(
      'The mail provider rejected the credentials. For Gmail, use a Google App Password in EMAIL_PASS, not your regular email password.'
    );
  }
  if (['ETIMEDOUT', 'ECONNECTION', 'ESOCKET'].includes(error.code)) {
    return new AuthEmailError('Could not connect to the mail provider. Check EMAIL_HOST, EMAIL_PORT, and your network.');
  }
  return new AuthEmailError('The email could not be sent. Check the SMTP settings in backend/.env.');
}

async function deliverEmail(message) {
  const { transporter, user } = createTransporter();
  try {
    await transporter.sendMail({ from: `"DESIRE Store" <${user}>`, ...message });
  } catch (error) {
    throw safeDeliveryError(error);
  } finally {
    transporter.close();
  }
}

export async function sendAuthCode(email, code, purpose) {
  const verification = purpose === 'signup';
  await deliverEmail({
    to: email,
    subject: verification ? 'Verify your DESIRE account' : 'Reset your DESIRE password',
    text: `Your ${verification ? 'email verification' : 'password reset'} code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
    html: `<p>Your ${verification ? 'email verification' : 'password reset'} code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:5px">${code}</p><p>This code expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
  });
}

export async function sendVerificationConfirmation(email, name) {
  const safeName = name.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
  await deliverEmail({
    to: email,
    subject: 'Your DESIRE account is verified',
    text: `Hi ${name}, your email has been verified. Your DESIRE account is ready to use.`,
    html: `<p>Hi ${safeName},</p><p>Your email has been verified. Your DESIRE account is ready to use.</p>`,
  });
}
