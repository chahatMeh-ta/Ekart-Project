import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const databaseDirectory = join(dirname(fileURLToPath(import.meta.url)), 'data');
mkdirSync(databaseDirectory, { recursive: true });

const database = new DatabaseSync(join(databaseDirectory, 'shopping-cart.sqlite'));

database.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password TEXT NOT NULL,
    mobile TEXT NOT NULL,
    address TEXT NOT NULL,
    email_verified INTEGER NOT NULL DEFAULT 1,
    has_password INTEGER NOT NULL DEFAULT 1,
    auth_provider TEXT NOT NULL DEFAULT 'password',
    token_version INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

const userColumns = new Set(
  database.prepare('PRAGMA table_info(users)').all().map((column) => column.name)
);
if (!userColumns.has('email_verified')) {
  database.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1');
}
if (!userColumns.has('has_password')) {
  database.exec('ALTER TABLE users ADD COLUMN has_password INTEGER NOT NULL DEFAULT 1');
}
if (!userColumns.has('auth_provider')) {
  database.exec("ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'password'");
}
if (!userColumns.has('token_version')) {
  database.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0');
}

database.exec(`
  CREATE TABLE IF NOT EXISTS delivery_addresses (
    user_id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    street TEXT NOT NULL,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    pincode TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`);

database.exec(`
  CREATE TABLE IF NOT EXISTS auth_challenges (
    email TEXT NOT NULL COLLATE NOCASE,
    purpose TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    payload TEXT,
    PRIMARY KEY (email, purpose)
  )
`);

database.exec(`
  CREATE TABLE IF NOT EXISTS payment_orders (
    order_id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    amount_paise INTEGER NOT NULL,
    currency TEXT NOT NULL,
    order_data TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    payment_id TEXT,
    email_sent INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`);

export function findUserByEmail(email) {
  return database.prepare('SELECT * FROM users WHERE email = ?').get(email.trim());
}

export function findUserById(userId) {
  return database.prepare('SELECT * FROM users WHERE id = ?').get(userId) || null;
}

export function findDeliveryAddressByUserId(userId) {
  return database.prepare('SELECT * FROM delivery_addresses WHERE user_id = ?').get(userId) || null;
}

export function saveDeliveryAddress(userId, address) {
  database.prepare(`
    INSERT INTO delivery_addresses (user_id, name, phone, street, city, state, pincode)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      name = excluded.name,
      phone = excluded.phone,
      street = excluded.street,
      city = excluded.city,
      state = excluded.state,
      pincode = excluded.pincode,
      updated_at = CURRENT_TIMESTAMP
  `).run(
    userId,
    address.name,
    address.phone,
    address.street,
    address.city,
    address.state,
    address.pincode,
  );

  return findDeliveryAddressByUserId(userId);
}

export function createUser({
  name,
  email,
  password,
  mobile,
  address,
  emailVerified = true,
  hasPassword = true,
  authProvider = 'password',
}) {
  const result = database.prepare(
    `INSERT INTO users
      (name, email, password, mobile, address, email_verified, has_password, auth_provider)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    name.trim(),
    email.trim().toLowerCase(),
    password,
    mobile.trim(),
    address.trim(),
    emailVerified ? 1 : 0,
    hasPassword ? 1 : 0,
    authProvider,
  );

  return database.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
}

export function updateUserProfile(userId, { name, mobile, password }) {
  if (password) {
    database.prepare(`
      UPDATE users
      SET name = ?, mobile = ?, password = ?, has_password = 1, token_version = token_version + 1
      WHERE id = ?
    `).run(name.trim(), mobile.trim(), password, userId);
  } else {
    database.prepare('UPDATE users SET name = ?, mobile = ? WHERE id = ?')
      .run(name.trim(), mobile.trim(), userId);
  }

  return findUserById(userId);
}

export function saveAuthChallenge({ email, purpose, codeHash, expiresAt, createdAt, payload }) {
  database.prepare(`
    INSERT INTO auth_challenges (email, purpose, code_hash, expires_at, created_at, attempts, payload)
    VALUES (?, ?, ?, ?, ?, 0, ?)
    ON CONFLICT(email, purpose) DO UPDATE SET
      code_hash = excluded.code_hash,
      expires_at = excluded.expires_at,
      created_at = excluded.created_at,
      attempts = 0,
      payload = excluded.payload
  `).run(email.trim().toLowerCase(), purpose, codeHash, expiresAt, createdAt, payload || null);
}

export function findAuthChallenge(email, purpose) {
  return database.prepare(
    'SELECT * FROM auth_challenges WHERE email = ? AND purpose = ?'
  ).get(email.trim().toLowerCase(), purpose) || null;
}

export function incrementAuthChallengeAttempts(email, purpose) {
  database.prepare(`
    UPDATE auth_challenges
    SET attempts = attempts + 1
    WHERE email = ? AND purpose = ?
  `).run(email.trim().toLowerCase(), purpose);
}

export function deleteAuthChallenge(email, purpose) {
  database.prepare('DELETE FROM auth_challenges WHERE email = ? AND purpose = ?')
    .run(email.trim().toLowerCase(), purpose);
}

export function createPaymentOrderRecord({ orderId, userId, amountPaise, currency, order }) {
  database.prepare(`
    INSERT INTO payment_orders (order_id, user_id, amount_paise, currency, order_data)
    VALUES (?, ?, ?, ?, ?)
  `).run(orderId, userId, amountPaise, currency, JSON.stringify(order));
}

export function findPaymentOrder(orderId) {
  return database.prepare('SELECT * FROM payment_orders WHERE order_id = ?').get(orderId) || null;
}

export function findPaidPaymentOrdersByUserId(userId) {
  return database.prepare(`
    SELECT order_id, order_data, created_at
    FROM payment_orders
    WHERE user_id = ? AND status = 'paid'
    ORDER BY created_at DESC, rowid DESC
  `).all(userId).map(({ order_id, order_data, created_at }) => ({
    ...JSON.parse(order_data),
    orderId: order_id,
    status: 'paid',
    createdAt: created_at,
  }));
}

export function markPaymentOrderPaid(orderId, paymentId) {
  return database.prepare(`
    UPDATE payment_orders
    SET status = 'paid', payment_id = ?
    WHERE order_id = ? AND status = 'pending'
  `).run(paymentId, orderId);
}

export function markPaymentOrderEmailSent(orderId) {
  database.prepare('UPDATE payment_orders SET email_sent = 1 WHERE order_id = ?')
    .run(orderId);
}