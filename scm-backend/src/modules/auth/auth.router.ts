import { Router } from "express";
import type { Request, Response } from "express";
import { emailTakenError, invalidCredentialsError, parseRegisterBody } from "./auth.validation";
import { sendAppError } from "../../errors/send-error";
import * as authService from './auth.service';
import { StatusCodes } from "http-status-codes";
import { parseLoginBody } from "./auth.validation";
import { isAppErrorBody } from "../../errors/app-error";
import { requireUser } from "./auth.access";

export const authRouter = Router();

authRouter.post('/register', async (req: Request, res: Response) => {
    const result = parseRegisterBody(req.body);

    if (!result.ok) {
        sendAppError(res, result.error);
        return;
    }

    try {
        const user = await authService.register(result.data);
        res.status(StatusCodes.CREATED).json(user);
    } catch (err: unknown) {
        if (
            typeof err === 'object' &&
            err !== null &&
            'code' in err &&
            (err as { code: string }).code === 'SQLITE_CONSTRAINT_UNIQUE'
        ) {
            sendAppError(res, emailTakenError());
            return;
        }
        throw err;
    }
});

authRouter.post('/login', async (req: Request, res: Response) => {
    const result = parseLoginBody(req.body);

    if (!result.ok) {
        sendAppError(res, result.error);
        return;
    }

    try {
        const session = await authService.login(result.data);
        res.status(StatusCodes.OK).json(session);
    } catch (err: unknown) {
        if(isAppErrorBody(err)) {
            sendAppError(res, err);
            return;
        }
        throw err;
    }
});

authRouter.post('/logout', (req: Request, res: Response) => {
    try {
        const actor = requireUser(req);
        authService.logout(actor);
        res.status(StatusCodes.NO_CONTENT).send();
    } catch (err: unknown) {
        if (isAppErrorBody(err)) {
            sendAppError(res, err);
            return;
        }
        throw err;
    }
})