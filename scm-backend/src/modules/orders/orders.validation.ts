import { STATUS_CODES } from "node:http";
import { AppErrorBody, createAppError } from "../../errors/app-error";
import { ProductErrorCode } from "../../errors/error-codes";
import { PlaceOrderBody, placeOrderSchema } from "./orders.schema";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";

export type ValidationResult<T> = | { ok: true; data: T } | { ok: false; error: AppErrorBody };

export function parsePlaceOrderBody(body: unknown): ValidationResult<PlaceOrderBody> {
    const parsed = placeOrderSchema.safeParse(body);

    if(!parsed.success) {
        return {
            ok: false,
            error: createAppError({
                errorCode: 'VALIDATION_FAILED',
                productErrorCode: ProductErrorCode.VALIDATION_FAILED,
                httpStatus: StatusCodes.BAD_REQUEST,
                description: 'Request validation failed',
                action: 'Fix the fields in details and try again.',
                details: parsed.error.issues.map((issue: z.ZodIssue) => ({
                    field: issue.path.join('.') || 'body',
                    message: issue.message
                })),
            }),
        };
    }

    return { ok: true, data: parsed.data };
}