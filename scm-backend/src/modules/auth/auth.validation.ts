// auth.schema.ts -> Rules for the JSON body
// auth.validation.ts -> Run those rules on the JSON body and return your AppErrorBody
// auth.repository.ts -> Insert one row and return the public user
// auth.service.ts -> Hash the password and force role = customer
// auth.router.ts -> HTTP only: parse, call service, send status

import { z } from "zod";
import { StatusCodes } from "http-status-codes";
import { createAppError, type AppErrorBody } from "../../errors/app-error";
import { ProductErrorCode } from "../../errors/error-codes";
import { LoginBody, loginBodySchema, RegisterBody, registerBodySchema } from "./auth.schema";

export type ValidationOk<T> = { ok: true; data: T };
export type ValidationFail = { ok: false; error: AppErrorBody };
export type ValidationResult<T> = ValidationOk<T> | ValidationFail;

function fromZodError(error: z.ZodError): ValidationFail {
    return {
        ok: false,
        error: createAppError({
            errorCode: 'VALIDATION_FAILED',
            productErrorCode: ProductErrorCode.VALIDATION_FAILED,
            httpStatus: StatusCodes.BAD_REQUEST,
            description: 'Validation Failed',
            action: 'Fix the fields in details and try again.',
            details: error.issues.map((issue: any) => ({
                field: issue.path.join('.') || 'request',
                message: issue.message,
            })),
        }),
    };
}

export function parseRegisterBody(body: unknown): ValidationResult<RegisterBody> {
    const parsed = registerBodySchema.safeParse(body);
    if (!parsed.success) {
        return fromZodError(parsed.error);
    }
    return { ok: true, data: parsed.data };
}

export function parseLoginBody(body: unknown): ValidationResult<LoginBody> {
    const parsed = loginBodySchema.safeParse(body);
    if (!parsed.success) {
        return fromZodError(parsed.error);
    }
    return { ok: true, data: parsed.data };
}

export function emailTakenError(): AppErrorBody {
    return createAppError({
        errorCode: 'EMAIL_TAKEN',
        productErrorCode: ProductErrorCode.AUTH_EMAIL_TAKEN,
        httpStatus: StatusCodes.CONFLICT,
        description: 'Email is already taken',
        action: 'Use a different email address.',
    })
}

export function invalidCredentialsError(): AppErrorBody {
    return createAppError({
        errorCode: 'INVALID_CREDENTIALS',
        productErrorCode: ProductErrorCode.AUTH_INVALID_CREDENTIALS,
        httpStatus: StatusCodes.UNAUTHORIZED,
        description: 'Email or password is incorrect',
        action: 'Check your email and password and try again.'
    })
}