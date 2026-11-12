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
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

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

export function findUserByEmail(email) {
  return database.prepare('SELECT * FROM users WHERE email = ?').get(email.trim());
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

export function createUser({ name, email, password, mobile, address }) {
  const result = database.prepare(
    'INSERT INTO users (name, email, password, mobile, address) VALUES (?, ?, ?, ?, ?)'
  ).run(name, email.trim(), password, mobile, address);

  return database.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
}