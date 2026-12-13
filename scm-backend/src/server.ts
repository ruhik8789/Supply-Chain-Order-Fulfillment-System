import express from 'express';
import { env } from './config/env.js';
import { db } from './db/database.js';
import { authRouter } from './modules/auth/auth.router.js';
import { itemsRouter } from './modules/items/items.router.js';
import { ordersRouter } from './modules/orders/orders.router.js';

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => {
  const row = db.prepare('SELECT COUNT(*) AS count FROM items').get() as { count: number };
  res.json({ status: 'ok', itemCount: row.count });
});

app.use('/auth', authRouter);
app.use('/items', itemsRouter);
app.use('/orders', ordersRouter);

app.listen(env.port, () => {
  console.log(`Server listening on http://localhost:${env.port}`);
});