import bcrypt from 'bcryptjs';
import { PublicUser, RegisterInput } from './auth.types';
import * as authRepository from './auth.repository';

const BCRYPT_COST = 12;

export async function register(input: RegisterInput): Promise<PublicUser> {
    const password_hash = await bcrypt.hash(input.password, BCRYPT_COST);
    return authRepository.insertCustomer({
        email: input.email,
        password_hash
    });
}