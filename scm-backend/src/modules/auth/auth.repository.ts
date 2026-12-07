import { db } from "../../db/database";
import { PublicUser, UserRecord, UserRole } from "./auth.types";

const insertCustomerStmt = db.prepare(`
    INSERT INTO users (email, password_hash, role) VALUES (@email, @password_hash, 'customer')
    RETURNING id, email, role, is_active, created_at, updated_at    
    `);

const findByEmailStmt = db.prepare(`
    SELECT id, email, password_hash, role, is_active, created_at, updated_at FROM users WHERE email = ?    
    `);

const deleteExpiredStmt = db.prepare(`
    DELETE FROM revoked_tokens WHERE expires_at <= ?
    `);

const revokeStmt = db.prepare(`
    INSERT OR IGNORE INTO revoked_tokens (jti, user_id, expires_at)
    VALUES (@jti, @user_id, @expires_at)   
    `);

export function revokeToken(input: { jti: string; userId: number; expiresAt: number }): void {
    const nowSeconds = Math.floor(Date.now() / 1000);
    deleteExpiredStmt.run(nowSeconds);
    revokeStmt.run({
        jti: input.jti,
        user_id: input.userId,
        expires_at: input.expiresAt
    });
}

export function insertCustomer(input: { email: string; password_hash: string }): PublicUser {
    const row = insertCustomerStmt.get(input) as UserRecord;
    return toPublicUser(row);
}

export type UserWithSecret = UserRecord & {
    password_hash: string;
}

export function findUserByEmail(email: string): UserWithSecret | undefined{
    return findByEmailStmt.get(email) as UserWithSecret | undefined;
}

export function toPublicUser(row: UserRecord): PublicUser {
    return {
        id: row.id,
        email: row.email,
        role: row.role as UserRole,
        is_active: row.is_active === 1,
        created_at: row.created_at,
        updated_at: row.updated_at,
    }
}