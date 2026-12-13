import { StatusCodes } from "http-status-codes";
import { createAppError } from "../../errors/app-error";
import { findItemById, takeStock } from "./items.repository"
import { Item } from "./items.types"
import { ProductErrorCode } from "../../errors/error-codes";
export function takeForOrder(itemId: number, quantity: number): Item | undefined {
    const existing = findItemById(itemId);

    if(!existing) {
        throw createAppError({
            errorCode: 'NOT_FOUND',
            productErrorCode: ProductErrorCode.ITEM_NOT_FOUND,
            httpStatus: StatusCodes.NOT_FOUND,
            description: 'Item not found',
            action: 'Choose an item that still exists.'
        });
    }

    const updated = takeStock(itemId, quantity);

    if(!updated) {
        throw createAppError({
            errorCode: 'OUT_OF_STOCK',
            productErrorCode: ProductErrorCode.ITEM_OUT_OF_STOCK,
            httpStatus: StatusCodes.CONFLICT,
            description: 'Not enough stock to place this order.',
            action: `Only ${existing.quantity} units are available.`
        })
    }

    return updated;
}