import { takeForOrder } from "../items/items.service";
import { OrderLine, ReservedLine } from "./inventory.port";

export const localInventory = {
    reserve(lines: OrderLine[]): ReservedLine[] {
        return lines.map((line) => {
            const item = takeForOrder(line.itemId, line.quantity);
            if(!item) {
                throw new Error('Item was not reserved');
            }

            return {
                itemId: line.itemId,
                quantity: line.quantity,
                unitPrice: item.unit_price
            };
        });
    },
};