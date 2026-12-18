import { db } from '../../db/database.js';
import * as orderRepo from './orders.repository.js';
import type { Order, OrderDetail, PlaceOrderInput } from './orders.types.js';

// const placeOrderTx = db.transaction((input: PlaceOrderInput): { order: Order; details: OrderDetail[] } => {
//     // const items = input.items.map((line) => {
//     //     const item = takeForOrder(line.itemId, line.quantity);
//     //     if (!item) {
//     //         throw new Error('Item was not reserved');
//     //     }
//     //     return {
//     //         itemId: line.itemId,
//     //         quantity: line.quantity,
//     //         unitPrice: item.unit_price,
//     //     };
//     // });

//     return orderRepo.placeOrder({
//         customerId: input.customerId,
//         address: input.address,
//         items,
//     });
// });

// export function placeOrder(input: PlaceOrderInput): { order: Order; details: OrderDetail[] } {
//     return placeOrderTx(input);
// }