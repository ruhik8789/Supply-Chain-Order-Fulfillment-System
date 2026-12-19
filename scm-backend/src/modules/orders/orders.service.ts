import { StatusCodes } from 'http-status-codes';
import { env } from '../../config/env.js';
import { createAppError } from '../../errors/app-error.js';
import { ProductErrorCode } from '../../errors/error-codes.js';
import { createHttpInventory } from './http-inventory.js';
import * as orderRepo from './orders.repository.js';
import type { Order, OrderDetail, PlaceOrderInput } from './orders.types.js';

const inventory = createHttpInventory(env.inventoryUrl, env.internalToken);

export type PlaceOrderResult = {
    created: boolean;
    body: { order: Order; details: OrderDetail[] };
};

function spentKey() {
    return createAppError({
        errorCode: 'CONFLICT',
        productErrorCode: ProductErrorCode.IDEMPOTENCY_CONFLICT,
        httpStatus: StatusCodes.CONFLICT,
        description: 'This Idempotency-Key cannot be reused.',
        action: 'Generate a new Idempotency-Key.',
    });
}

function isUnique(err: unknown): boolean {
    return typeof err === 'object' && err !== null && 'code' in err
        && (err as { code: string }).code === 'SQLITE_CONSTRAINT_UNIQUE';
}

export async function placeOrder(
    input: PlaceOrderInput & { idempotencyKey: string },
): Promise<PlaceOrderResult> {
    const existing = orderRepo.findByKey(input.idempotencyKey);
    if (existing) {
        if (existing.customer_id !== input.customerId) throw spentKey();
        const body = orderRepo.getWithDetails(existing.id);
        if (!body) throw spentKey();
        return { created: false, body };
    }

    const items = await inventory.reserve(input.items, input.idempotencyKey);

    try {
        const body = orderRepo.placeOrder({
            customerId: input.customerId,
            address: input.address,
            idempotencyKey: input.idempotencyKey,
            items,
        });
        console.info(JSON.stringify({
            msg: 'order_placed',
            orderId: body.order.id,
            customerId: input.customerId,
            lines: items.length,
        }));
        return { created: true, body };
    } catch (err: unknown) {
        if (isUnique(err)) {
            const winner = orderRepo.findByKey(input.idempotencyKey);
            if (winner && winner.customer_id === input.customerId) {
                const body = orderRepo.getWithDetails(winner.id);
                if (body) return { created: false, body };
            }
            throw spentKey();
        }
        try {
            await inventory.release(input.idempotencyKey);
        } catch {
            console.error(JSON.stringify({ msg: 'release_failed', key: input.idempotencyKey }));
        }
        throw err;
    }
}