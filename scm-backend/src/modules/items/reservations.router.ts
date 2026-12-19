import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { isAppErrorBody, createAppError } from '../../errors/app-error.js';
import { ProductErrorCode } from '../../errors/error-codes.js';
import { sendAppError } from '../../errors/send-error.js';
import { releaseStock, reserveStock } from './stock-reservation.js';

// To validate the body of the request
const bodySchema = z.object({
    idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,100}$/),
    lines: z.array(z.object({
        itemId: z.number().int().positive(),
        quantity: z.number().int().positive().max(10_000),
    })).min(1).max(50),
});

// Comparing the internal token 
function allowed(sent: string | undefined): boolean {
    const expected = env.internalToken;
    if (!sent || !expected || sent.length !== expected.length) return false;
    return timingSafeEqual(Buffer.from(sent), Buffer.from(expected));
}

// If the token is not correct, request will be denied
function denied() {
    return createAppError({
        errorCode: 'UNAUTHORIZED',
        productErrorCode: ProductErrorCode.AUTH_UNAUTHORIZED,
        httpStatus: StatusCodes.UNAUTHORIZED,
        description: 'Internal authentication failed.',
        action: 'Place the order through the orders service.',
    });
}

// creating the reservation route object
export const reservationsRouter = Router();

// Routing for reservations
reservationsRouter.post('/reservations', (req: Request, res: Response) => {
    if (!allowed(req.header('x-internal-token'))) {
        sendAppError(res, denied());
        return;
    }
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
        sendAppError(res, denied());
        return;
    }
    try {
        res.status(StatusCodes.OK).json(reserveStock(parsed.data.lines, parsed.data.idempotencyKey));
    } catch (err: unknown) {
        if (isAppErrorBody(err)) {
            sendAppError(res, err);
            return;
        }
        throw err;
    }
});

// Routing for reservations release
reservationsRouter.post('/reservations/release', (req: Request, res: Response) => {
    if (!allowed(req.header('x-internal-token'))) {
        sendAppError(res, denied());
        return;
    }
    const key = req.body?.idempotencyKey;
    if (typeof key !== 'string') {
        sendAppError(res, denied());
        return;
    }
    try {
        releaseStock(key);
        res.status(StatusCodes.NO_CONTENT).send();
    } catch (err: unknown) {
        if (isAppErrorBody(err)) {
            sendAppError(res, err);
            return;
        }
        throw err;
    }
});