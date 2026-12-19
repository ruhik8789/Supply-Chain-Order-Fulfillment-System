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

function conflict(description: string) {
    return createAppError({
        errorCode: 'CONFLICT',
        productErrorCode: ProductErrorCode.IDEMPOTENCY_CONFLICT,
        httpStatus: StatusCodes.CONFLICT,
        description,
        action: 'Send a new Idempotency-key for a new order.'
    });
}

// Merging two orders if the item id is same
function mergeLines(lines: OrderLine[]): OrderLine[] {
    const byId = new Map<number, number>();
    for (const line of lines) {
        byId.set(line.itemId, (byId.get(line.itemId) ?? 0) + line.quantity);
    }
    return Array.from(byId, ([itemId, quantity]) => ({ itemId, quantity }));
}

// converting all the orders into a sorted string
function signature(lines: { itemId: number; quantity: number }[]): string {
    return mergeLines(lines)
        .sort((a, b) => a.itemId - b.itemId)
        .map((line) => `${line.itemId}:${line.quantity}`)
        .join(',');
}

// load the existing orders with the same key
function load(key: string): { lines: ReservedLine[]; status: string } | undefined {
    const row = findStmt.get(key) as { lines_json: string; status: string } | undefined;
    if (!row) return undefined;
    const lines = JSON.parse(row.lines_json) as ReservedLine[];
    return { lines, status: row.status };
}

// Run to reserve the stock
export function reserveStock(lines: OrderLine[], key: string): ReservedLine[] {
    if (lines.length === 0 || lines.length > MAX_LINES) {
        throw conflict('Order lines are missing or exceed the limit.');
    }
    const run = db.transaction((input: OrderLine[], idempotencyKey: string): ReservedLine[] => {
        const existing = load(idempotencyKey);
        if (existing && signature(existing.lines) !== signature(input)) {
            throw conflict('This Idempotency-Key was already used for a different cart.');
        }
        if (existing?.status === 'reserved') {
            return existing.lines;
        }
        const reserved: ReservedLine[] = mergeLines(input).map((line) => {
            const item = takeForOrder(line.itemId, line.quantity);
            if (!item) {
                throw new Error('Item was not reserved');
            }
            return { itemId: line.itemId, quantity: line.quantity, unitPrice: item.unit_price };
        });
        saveStmt.run({ key: idempotencyKey, linesJson: JSON.stringify(reserved) });
        return reserved;
    });
    return run.immediate(lines, key);
}

// Run to re-fill the stock
export function releaseStock(key: string): void {
    const run = db.transaction((idempotencyKey: string): void => {
        const existing = load(idempotencyKey);
        if (!existing || existing.status !== 'reserved') return;
        for (const line of existing.lines) {
            const result = addStockStmt.run(line.quantity, line.itemId);
            if (result.changes !== 1) {
                throw new Error('Could not return stock');
            }
        }
        markReleasedStmt.run(idempotencyKey);
    });
    run.immediate(key);
}