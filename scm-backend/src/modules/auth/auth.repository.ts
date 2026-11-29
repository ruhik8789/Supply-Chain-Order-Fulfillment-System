import { db } from "../../db/database";
import { PublicUser, UserRecord, UserRole } from "./auth.types";

const insertCustomerStmt = db.prepare(`
    INSERT INTO users (email, password_hash, role) VALUES (@email, @password_hash, 'customer')
    RETURNING id, email, role, is_active, created_at, updated_at    
    `);

export function insertCustomer(input: { email: string; password_hash: string }): PublicUser {
    const row = insertCustomerStmt.get(input) as UserRecord;
    return toPublicUser(row);
}

function toPublicUser(row: UserRecord): PublicUser {
    return {
        id: row.id,
        email: row.email,
        role: row.role as UserRole,
        is_active: row.is_active === 1,
        created_at: row.created_at,
        updated_at: row.updated_at,
    }
}