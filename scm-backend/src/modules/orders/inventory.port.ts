// OrderLine is the line item in the order
export type OrderLine = {
    itemId: number;
    quantity: number;
}

// ReservedLine is the line item in the reserved inventory
export type ReservedLine = {
    itemId: number;
    quantity: number;
    unitPrice: number;
}

// inventoryPort is the port for the inventory module
export interface InventoryPort {
    reserve(lines: OrderLine[], idempotencyKey: string): Promise<ReservedLine[]>;
    release(idempotencyKey: string): Promise<void>;
}