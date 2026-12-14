// OrderLine is the line item in the order
export type OrderLine = {
    itemId: string;
    quantity: number;
}

// ReservedLine is the line item in the reserved inventory
export type ReservedLine = {
    itemId: string;
    quantity: number;
    unitPrice: number;
}

// inventoryPort is the port fot the inventory module
export interface inventoryPort {
    reserve(lines: OrderLine[]): ReservedLine[];
}