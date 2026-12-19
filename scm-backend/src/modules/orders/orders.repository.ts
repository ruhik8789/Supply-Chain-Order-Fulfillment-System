import { db } from '../../db/database.js';
import type { Order, OrderDetail } from './orders.types.js';

const insertOrderStmt = db.prepare(`
    INSERT INTO orders (customer_id, address, idempotency_key)
    VALUES (@customerId, @address, @idempotencyKey)
    RETURNING id, customer_id, address, status, created_at, updated_at
`);

const insertOrderDetailStmt = db.prepare(`
    INSERT INTO order_details (order_id, item_id, quantity, unit_price)
    VALUES (@orderId, @itemId, @quantity, @unitPrice)
    RETURNING id, order_id, item_id, quantity, unit_price
`);

const findByKeyStmt = db.prepare(`
    SELECT id, customer_id, address, status, created_at, updated_at
    FROM orders WHERE idempotency_key = ?
`);

const findDetailsStmt = db.prepare(`
    SELECT id, order_id, item_id, quantity, unit_price
    FROM order_details WHERE order_id = ?
`);

type PricedLine = { itemId: number; quantity: number; unitPrice: number };

export function findByKey(key: string): Order | undefined {
    return findByKeyStmt.get(key) as Order | undefined;
}

export function getWithDetails(orderId: number): { order: Order; details: OrderDetail[] } | undefined {
    const order = db.prepare(`
        SELECT id, customer_id, address, status, created_at, updated_at FROM orders WHERE id = ?
    `).get(orderId) as Order | undefined;
    if (!order) return undefined;
    return { order, details: findDetailsStmt.all(orderId) as OrderDetail[] };
}

export function placeOrder(input: {
    customerId: number;
    address: string;
    idempotencyKey: string;
    items: PricedLine[];
}): { order: Order; details: OrderDetail[] } {
    const place = db.transaction((row: typeof input) => {
        const order = insertOrderStmt.get({
            customerId: row.customerId,
            address: row.address,
            idempotencyKey: row.idempotencyKey,
        }) as Order;

        const details = row.items.map((item) =>
            insertOrderDetailStmt.get({
                orderId: order.id,
                itemId: item.itemId,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
            }) as OrderDetail,
        );

        return { order, details };
    });

    return place.immediate(input);
}