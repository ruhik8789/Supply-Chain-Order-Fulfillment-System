import 'dotenv/config';
import path from 'node:path';

const port = Number(process.env.PORT ?? 3000);
const databaseFile = process.env.DATABASE_FILE ?? path.join(process.cwd(), 'data', 'scm.sqlite')
if (!Number.isFinite(port) || port <= 0) throw new Error('Invalid port');

const jwtSecret = process.env.JWT_SECRET ?? '';
const jwtExpiresIn = process.env.JWT_EXPIRES_IN ?? '1h';

if (jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long');
}

export const env = {
    port,
    nodeEnv: process.env.NODE_ENV ?? 'development',
    databaseFile,
    jwtSecret,
    jwtExpiresIn,
    inventoryUrl: process.env.INVENTORY_URL ?? 'http://127.0.0.1:3002',
    internalToken: process.env.INTERNAL_TOKEN ?? ''
};