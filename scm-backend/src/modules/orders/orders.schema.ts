import { z } from "zod";

export const placeOrderLineSchema = z.object({
    itemId: z.number().int().positive(),
    quantity: z.number().int().positive().max(10_000),
});

export const placeOrderSchema = z.object({
    address: z.string().trim().min(5).max(500),
    items: z.array(placeOrderLineSchema).min(1).max(50)
});

export type PlaceOrderBody = z.infer<typeof placeOrderSchema>;