import bcrypt from 'bcryptjs';
import { PublicUser, RegisterInput } from './auth.types';
import * as authRepository from './auth.repository';
import { invalidCredentialsError } from './auth.validation';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { randomUUID } from 'node:crypto';
import { AuthContext } from './auth.access';

const BCRYPT_COST = 12;

export type LoginResult = {
    token: string;
    user: PublicUser;
};

export async function register(input: RegisterInput): Promise<PublicUser> {
    const password_hash = await bcrypt.hash(input.password, BCRYPT_COST);
    return authRepository.insertCustomer({
        email: input.email,
        password_hash
    });
}

export async function login(input: { email: string, password: string }): Promise<LoginResult> {
    const row = authRepository.findUserByEmail(input.email);
    if (!row || row.is_active !== 1) throw invalidCredentialsError();

    const matches = await bcrypt.compare(input.password, row.password_hash);
    if (!matches) throw invalidCredentialsError();

    // It creates a token(string) the client will send on later request.
    const token = jwt.sign(
        { userId: row.id, role: row.role },
        env.jwtSecret,
        { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'], jwtid: randomUUID() },
    );

    return { token, user: authRepository.toPublicUser(row) }
}

export function logout(actor: AuthContext): void {
    authRepository.revokeToken({
        jti: actor.jti,
        userId: actor.userId,
        expiresAt: actor.expiresAt
    });
}