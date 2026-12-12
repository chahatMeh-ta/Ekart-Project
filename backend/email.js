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
  const login = purpose === 'login';
  const codePurpose = verification ? 'email verification' : login ? 'sign-in' : 'password reset';
  const subject = verification
    ? 'Verify your DESIRE account'
    : login ? 'Your DESIRE sign-in code' : 'Reset your DESIRE password';
  await deliverEmail({
    to: email,
    subject,
    text: `Your ${codePurpose} code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
    html: `<p>Your ${codePurpose} code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:5px">${code}</p><p>This code expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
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

export async function sendOrderConfirmation(email, order) {
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
  const formatPrice = (amount) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(order.createdAt));
  const productRows = order.items.map((item) => {
    const details = [
      item.type,
      item.size ? `Size: ${item.size}` : '',
      item.color,
      item.fabric,
    ].filter(Boolean).join(' · ');
    return `<tr>
      <td>${escapeHtml(item.name)}${details ? `<br><small>${escapeHtml(details)}</small>` : ''}</td>
      <td>${item.quantity}</td>
      <td>${formatPrice(item.price)}</td>
      <td>${formatPrice(item.price * item.quantity)}</td>
    </tr>`;
  }).join('');
  const address = [
    order.address.name,
    order.address.street,
    order.address.city,
    order.address.state,
    order.address.pincode,
    order.address.phone,
  ].map(escapeHtml).join(', ');
  const textItems = order.items.map((item) => {
    const details = [item.type, item.size ? `Size: ${item.size}` : '', item.color, item.fabric]
      .filter(Boolean)
      .join(' | ');
    return `- ${item.name}${details ? ` (${details})` : ''} x ${item.quantity}: ${formatPrice(item.price * item.quantity)}`;
  }).join('\n');

  await deliverEmail({
    to: email,
    subject: `DESIRE order confirmation ${order.orderId}`,
    text: [
      'Your DESIRE order has been paid and confirmed.',
      `Order ID: ${order.orderId}`,
      `Date and time: ${formattedDate} (IST)`,
      '',
      textItems,
      '',
      `Subtotal: ${formatPrice(order.subtotal)}`,
      `Discount: -${formatPrice(order.discount)}`,
      `Total: ${formatPrice(order.total)}`,
      `Delivery address: ${address}`,
    ].join('\n'),
    html: `
      <h2>DESIRE order confirmation</h2>
      <p>Your payment has been received and your order is confirmed.</p>
      <p><strong>Order ID:</strong> ${escapeHtml(order.orderId)}<br>
      <strong>Date and time:</strong> ${escapeHtml(formattedDate)} (IST)</p>
      <table cellpadding="8" cellspacing="0" border="1">
        <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead>
        <tbody>${productRows}</tbody>
      </table>
      <p>Subtotal: ${formatPrice(order.subtotal)}<br>
      Discount: -${formatPrice(order.discount)}<br>
      <strong>Total: ${formatPrice(order.total)}</strong></p>
      <p><strong>Delivery address:</strong> ${address}</p>
    `,
  });
}
