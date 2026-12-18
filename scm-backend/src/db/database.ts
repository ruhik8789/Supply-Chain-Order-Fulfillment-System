import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import Database from 'better-sqlite3';

const dir = path.dirname(env.databaseFile);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const db = new Database(env.databaseFile);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    unit_price REAL NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_items_sku ON items (sku);
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer'
    CHECK (role IN ('admin', 'customer', 'warehouse', 'delivery_agent')),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires_at 
  ON revoked_tokens (expires_at);
`);

// db.exec(`
//   CREATE TABLE IF NOT EXISTS orders (
//     id INTEGER PRIMARY KEY AUTOINCREMENT,
//     customer_id INTEGER NOT NULL,
//     address TEXT NOT NULL,
//     status TEXT NOT NULL DEFAULT 'placed'
//            CHECK (status IN ('placed', 'packed', 'shipped', 'delivered', 'cancelled')),
//     created_at TEXT NOT NULL DEFAULT (datetime('now')),
//     updated_at TEXT NOT NULL DEFAULT (datetime('now')),
//     FOREIGN KEY (customer_id) REFERENCES users (id)
//   );

//   CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders (customer_id);

//   CREATE TABLE IF NOT EXISTS order_details (
//     id INTEGER PRIMARY KEY AUTOINCREMENT,
//     order_id INTEGER NOT NULL,
//     item_id INTEGER NOT NULL,
//     quantity INTEGER NOT NULL CHECK (quantity > 0),
//     unit_price REAL NOT NULL CHECK (unit_price >= 0),
//     FOREIGN KEY (order_id) REFERENCES orders(id),
//     FOREIGN KEY (item_id) REFERENCES items(id)  
//   );

//   CREATE INDEX IF NOT EXISTS idx_order_details_order_id ON order_details (order_id);
//   `)

db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    address TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'placed'
           CHECK (status IN ('placed', 'packed', 'shipped', 'delivered', 'cancelled')),
    idempotency_key TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders (customer_id);

  CREATE TABLE IF NOT EXISTS order_details (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price REAL NOT NULL CHECK (unit_price >= 0)
  );

  CREATE INDEX IF NOT EXISTS idx_order_details_order_id ON order_details (order_id);

  CREATE TABLE IF NOT EXISTS stock_reservations (
    idempotency_key TEXT PRIMARY KEY,
    lines_json TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('reserved', 'released')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`)

export { db };