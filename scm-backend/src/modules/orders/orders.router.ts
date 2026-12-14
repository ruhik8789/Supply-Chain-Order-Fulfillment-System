import { Router } from 'express';
import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { isAppErrorBody } from '../../errors/app-error.js';
import { sendAppError } from '../../errors/send-error.js';
import { requireUser } from '../auth/auth.access.js';
import { parsePlaceOrderBody } from './orders.validation.js';
import * as orderService from './orders.service.js';

export const ordersRouter = Router();

ordersRouter.post('/', (req: Request, res: Response) => {
    const result = parsePlaceOrderBody(req.body);
    if (!result.ok) {
        sendAppError(res, result.error); // Name should be meaningful
        return;
    }

    try {
        const actor = requireUser(req);
        const order = orderService.placeOrder({
            customerId: actor.userId,
            address: result.data.address,
            items: result.data.items,
        });
        res.status(StatusCodes.CREATED).json(order);
    } catch (err: unknown) {
        if (isAppErrorBody(err)) {
            sendAppError(res, err);
            return;
        }
        throw err;
    }
});