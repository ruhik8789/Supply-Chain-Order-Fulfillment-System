import { db } from "../../db/database";
import { Order, OrderDetail } from "./orders.types";

const insertOrderStmt = db.prepare(`
    INSERT INTO orders (customer_id, address) VALUES (@customerId, @address)
    RETURNING id, customer_id, address, status, created_at, updated_at
    `);

const insertOrderDetailStmt = db.prepare(`
    INSERT INTO order_details (order_id, item_id, quantity, unit_price) 
    VALUES (@orderId, @itemId, @quantity, @unitPrice)
    RETURNING id, order_id, item_id, quantity, unit_price
    `);

type PricedLine = { itemId: number; quantity: number; unitPrice: number; };

export function placeOrder(input: {
    customerId: number;
    address: string;
    items: PricedLine[];
}): {order: Order; details: OrderDetail[]} {
    const place = db.transaction((row: typeof input) => {
        const order = insertOrderStmt.get({
            customerId: row.customerId,
            address: row.address
        }) as Order;

        const details = row.items.map((item) => 
            insertOrderDetailStmt.get({
                orderId: order.id,
                itemId: item.itemId,
                quantity: item.quantity,
                unitPrice: item.unitPrice
            }) as OrderDetail
        )

        return { order, details };
    });

    return place(input);
}