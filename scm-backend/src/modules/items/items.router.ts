import { Router } from 'express';
import type { Request, Response } from 'express';
import * as itemsRepo from './items.repository.js';
import { sendAppError } from '../../errors/send-error.js';
import { StatusCodes } from 'http-status-codes';
import { parseListItemsQuery, parseItemIdParam, itemNotFoundError, parseCreateItemBody, skuDuplicateError, parseUpdateItemBody } from './items.validation.js';
import { itemsToCsv } from './items.export.js';
import { requireRole, requireUser } from '../auth/auth.access.js';
import { isAppErrorBody } from '../../errors/app-error.js';

export const itemsRouter = Router();

// itemsRouter.get('/', (_req, res) => {
//     res.json(itemsRepo.findAllItems());
// });

function requireAdmin(req: Request, res: Response): boolean {
    try {
        requireRole(requireUser(req), ['admin']);
        return true;
    } catch (err: unknown) {
        if (isAppErrorBody(err)) {
            sendAppError(res, err);
            return false;
        }

        throw err;
    }
}

// GET /items
itemsRouter.get('/', (req: Request, res: Response) => {
    const result = parseListItemsQuery(req.query);

    if(!result.ok) {
        sendAppError(res, result.error);
        return;
    }

    res.status(StatusCodes.OK).json(itemsRepo.findItems(result.data));
});

// GET /items/export
itemsRouter.get('/export', (req: Request, res: Response) => {
    const result = parseListItemsQuery(req.query);

    if (!result.ok) {
        sendAppError(res, result.error);
        return;
    }

    const exportQuery = { ...result.data, page: 1, pageSize: 10_000 };
    const items = itemsRepo.findItems(exportQuery);
    const csv = itemsToCsv(items.data);

    res.status(StatusCodes.OK);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=items.csv');
    res.send(csv);
});

// GET /items/:id
itemsRouter.get('/:id', (req: Request, res: Response) => {
    const result = parseItemIdParam(req.params.id);
    
    if (!result.ok) {
        sendAppError(res, result.error)
        return;
    }

    const item = itemsRepo.findItemById(result.data);

    if (!item) {
        sendAppError(res, itemNotFoundError());
        return;
    }

    // res.json(item);

    res.status(StatusCodes.OK);
    res.send(item);
});

// POST /items
itemsRouter.post('/', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    // const parsed = createItemSchema.safeParse(req.body);
    const result = parseCreateItemBody(req.body);

    if (!result.ok) {
        sendAppError(res, result.error);
        return;
    }

    try {
        const item = itemsRepo.createItem(result.data);
        res.status(StatusCodes.CREATED);
        res.send(item);
    } catch (err: unknown) {
        if (
            typeof err === 'object' && 
            err !== null && 
            'code' in err && 
            (err as { code: string }).code === 'SQLITE_CONSTRAINT_UNIQUE' ) {
                sendAppError(res, skuDuplicateError())
                return;
            }
            throw err;
    }
});

// PATCH /items/:id
itemsRouter.patch('/:id', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const idParsed = parseItemIdParam(req.params.id);
    if (!idParsed.ok) {
        sendAppError(res, idParsed.error);
        return;
    }

    // const bodyParsed = updateItemSchema.safeParse(req.body);
    const result = parseUpdateItemBody(req.body);
    if (!result.ok) {
        // res.status(400).json({ error: bodyParsed.error.message });
        sendAppError(res, result.error);
        return;
    }

    // const item = itemsRepo.updateItem(idParsed.data.id, bodyParsed.data);

    const item = itemsRepo.updateItem(idParsed.data, result.data);
    if(!item) {
        // res.status(404).json({ error: 'Item not found' });
        sendAppError(res, itemNotFoundError());
        return;
    }

    // res.json(item);
    res.status(StatusCodes.OK);
    res.send(item);
});

// DELETE /items/:id
itemsRouter.delete('/:id', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    // const parsed = itemIdParamSchema.safeParse({ id: req.params.id });
    const idParsed = parseItemIdParam(req.params.id);
    if (!idParsed.ok) {
        // res.status(400).json({ error: 'Invalid id' });
        sendAppError(res, idParsed.error);
        return;
    }

    const ok = itemsRepo.deleteItem(idParsed.data);
    if(!ok) {
        // res.status(404).json({ error: 'Item not found' });
        sendAppError(res, itemNotFoundError());
        return;
    }

    // res.status(204).send();
    res.status(StatusCodes.NO_CONTENT);
    res.send();
});