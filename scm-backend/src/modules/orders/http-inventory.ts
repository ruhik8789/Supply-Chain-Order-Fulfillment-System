import { StatusCodes } from 'http-status-codes';
import { createAppError, isAppErrorBody } from '../../errors/app-error.js';
import { ProductErrorCode } from '../../errors/error-codes.js';
import type { InventoryPort, OrderLine, ReservedLine } from './inventory.port.js';

const TIMEOUT_MS = 3_000;

// to create the inventory, order module will be calling it
export function createHttpInventory(baseUrl: string, internalToken: string): InventoryPort {
    return {
        reserve(lines: OrderLine[], idempotencyKey: string) {
            return call<ReservedLine[]>(baseUrl, internalToken, '/internal/reservations', {
                idempotencyKey,
                lines,
            });
        },
        async release(idempotencyKey: string) {
            await call<void>(baseUrl, internalToken, '/internal/reservations/release', {
                idempotencyKey,
            });
        },
    };
}

// To make the actual http call
async function call<T>(baseUrl: string, internalToken: string, path: string, body: unknown): Promise<T> {
    let response: Response;
    try {
        response = await fetch(`${baseUrl}${path}`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-internal-token': internalToken,
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(TIMEOUT_MS), // cancels the fetch if the inventory program doesn't answer within 3 seconds
        });
    } catch {
        throw createAppError({
            errorCode: 'UPSTREAM',
            productErrorCode: ProductErrorCode.INTERNAL_SERVER_ERROR,
            httpStatus: StatusCodes.SERVICE_UNAVAILABLE,
            description: 'Inventory did not answer in time.',
            action: 'Retry with the same Idempotency-Key.',
        });
    }

    if (response.status === StatusCodes.NO_CONTENT) {
        return undefined as T;
    }

    const payload: unknown = await response.json();
    if (!response.ok) {
        if (isAppErrorBody(payload)) throw payload;
        throw createAppError({
            errorCode: 'UPSTREAM',
            productErrorCode: ProductErrorCode.INTERNAL_SERVER_ERROR,
            httpStatus: StatusCodes.BAD_GATEWAY,
            description: 'Inventory returned an unknown error.',
            action: 'Retry with the same Idempotency-Key.',
        });
    }
    return payload as T;
}