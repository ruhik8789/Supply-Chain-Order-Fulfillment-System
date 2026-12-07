import { readonly } from "zod";
import { UserRole } from "./auth.types";
import { db } from "../../db/database";
import { AppErrorBody, createAppError } from "../../errors/app-error";
import { ProductErrorCode } from "../../errors/error-codes";
import { StatusCodes } from "http-status-codes";
import jwt from 'jsonwebtoken';
import { env } from "../../config/env";
import { createHash } from "node:crypto";
import { Request } from "express";

export type AuthContext = {
    userId: number;
    role: UserRole;
    jti: string;
    expiresAt: number;
};

const ROLES: readonly UserRole[] = ['admin', 'customer', 'warehouse', 'delivery_agent'];

const findRevokedStmt = db.prepare(`
    SELECT 1 AS found FROM revoked_tokens WHERE jti = ?        
`);

function unauthorized(): AppErrorBody {
    return createAppError({
        errorCode: 'UNAUTHORIZED',
        productErrorCode: ProductErrorCode.AUTH_UNAUTHORIZED,
        httpStatus: StatusCodes.UNAUTHORIZED,
        description: 'Authentication required',
        action: 'Log in and send the token in the Authorization header.'
    });
}

export function forbidden(): AppErrorBody {
    return createAppError({
        errorCode: 'FORBIDDEN',
        productErrorCode: ProductErrorCode.AUTH_FORBIDDEN,
        httpStatus: StatusCodes.FORBIDDEN,
        description: 'You do not have access to this action.',
        action: 'Sign in with an account that has the required role.'
    });
}

function readBearerToken(req: Request): string | undefined {
    const header = req.header('authorization');

    if (!header) throw unauthorized();

    const [schema, token] = header.split(' ');
    if (schema !== 'Bearer' || !token) throw unauthorized();
    return token;
}

function isRole(value: unknown): value is UserRole {
    return typeof value === 'string' && ROLES.includes(value as UserRole);
}

export function requireUser(req: Request): AuthContext {
    const token: any = readBearerToken(req) ?? '';

    let payload: jwt.JwtPayload;

    try {
        const decoded = jwt.verify(token, env.jwtSecret);
        if (typeof decoded === 'string') throw unauthorized();
        payload = decoded;
    } catch (err: unknown) {
        if (isAuthError(err)) throw err;
        throw unauthorized();
    }

    const userId = payload.userId;

    if(typeof userId !== 'number' || !isRole(payload.role) || typeof payload.jti !== 'string') {
        throw unauthorized();
    }

    if(typeof payload.exp !== 'number') throw unauthorized();

    const revoked = findRevokedStmt.get(payload.jti) as { found: number } | undefined;
    if(revoked) throw unauthorized();

    return {
        userId,
        role: payload.role,
        jti: payload.jti,
        expiresAt: payload.exp
    };
}

export function requireRole(actor: AuthContext, allowed: readonly UserRole[]): void {
    if (!allowed.includes(actor.role)) throw forbidden();
}

function isAuthError(err: unknown): err is AppErrorBody {
    return (
        typeof err === 'object' && 
        err !== null && 
        'productErrorCode' in err && 
        (err as AppErrorBody).productErrorCode === ProductErrorCode.AUTH_UNAUTHORIZED
    );
}

export function tokenFingerprint(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}