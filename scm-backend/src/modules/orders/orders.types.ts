export type OrderStatus = 'placed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

export type Order = {
    id: number;
    customer_id: number;
    address: string;
    status: OrderStatus;
    created_at: string;
    updated_at: string;
}

export type OrderDetail = {
    id: number;
    order_id: number;
    item_id: number;
    quantity: number;
    unit_price: number;
};

export type PlaceOrderLineInput = {
    itemId: number;
    quantity: number;
}

export type PlaceOrderInput = {
    customerId: number;
    address: string;
    items: PlaceOrderLineInput[];
};