import { Router } from 'express';
import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { isAppErrorBody } from '../../errors/app-error.js';
import { sendAppError } from '../../errors/send-error.js';
import { requireUser } from '../auth/auth.access.js';
import { parseIdempotencyKey, parsePlaceOrderBody } from './orders.validation.js';
import * as orderService from './orders.service.js';

export const ordersRouter = Router();

ordersRouter.post('/', async (req: Request, res: Response) => {
    const keyResult = parseIdempotencyKey(req.header('idempotency-key'));
    if (!keyResult.ok) {
        sendAppError(res, keyResult.error);
        return;
    }

    const result = parsePlaceOrderBody(req.body);
    if (!result.ok) {
        sendAppError(res, result.error);
        return;
    }

    try {
        const actor = requireUser(req);
        const placed = await orderService.placeOrder({
            customerId: actor.userId,
            address: result.data.address,
            items: result.data.items,
            idempotencyKey: keyResult.data,
        });
        const status = placed.created ? StatusCodes.CREATED : StatusCodes.OK;
        res.status(status).json(placed.body);
    } catch (err: unknown) {
        if (isAppErrorBody(err)) {
            sendAppError(res, err);
            return;
        }
        throw err;
    }
});
