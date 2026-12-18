import { db } from '../../db/database.js';
import { createAppError } from '../../errors/app-error.js';
import { ProductErrorCode } from '../../errors/error-codes.js';
import { StatusCodes } from 'http-status-codes';
import { takeForOrder } from './items.service.js';
import type { OrderLine, ReservedLine } from '../orders/inventory.port.js';

const MAX_LINES = 50;

const findStmt = db.prepare(`
    SELECT lines_json, status FROM stock_reservations WHERE idempotency_key = ?
`);

const saveStmt = db.prepare(`
    INSERT INTO stock_reservations (idempotency_key, lines_json, status)
    VALUES (@key, @linesJson, 'reserved')
    ON CONFLICT (idempotency_key) DO UPDATE SET
        lines_json = excluded.lines_json,
        status = 'reserved',
        updated_at = datetime('now')
`);

const markReleasedStmt = db.prepare(`
    UPDATE stock_reservations
    SET status = 'released', updated_at = datetime('now')
    WHERE idempotency_key = ? AND status = 'reserved'
`);

const addStockStmt = db.prepare(`
    UPDATE items
    SET quantity = quantity + ?, updated_at = datetime('now')
    WHERE id = ?
`);