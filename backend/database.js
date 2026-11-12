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

export function findUserByEmail(email) {
  return database.prepare('SELECT * FROM users WHERE email = ?').get(email.trim());
}

export function createUser({ name, email, password, mobile, address }) {
  const result = database.prepare(
    'INSERT INTO users (name, email, password, mobile, address) VALUES (?, ?, ?, ?, ?)'
  ).run(name, email.trim(), password, mobile, address);

  return database.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
}