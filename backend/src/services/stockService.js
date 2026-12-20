import { Product, StockMovement } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { afterStockChange } from './notificationService.js';

/**
 * The ONLY place stock quantities change. Always call inside a transaction and pass its session.
 * Safety comes from MongoDB itself, not from "read, check, write":
 *   OUT uses one atomic update with the condition currentStock >= quantity, so two people selling
 *   the last item at the same moment can never push stock below zero.
 */
export const createStockService = ({ Product, StockMovement, afterChange = null }) => {
  const notFoundOrInsufficient = async (productId, session, quantity) => {
    const p = await Product.findById(productId, null, { session });
    if (!p) throw new ApiError(404, 'Product not found');
    throw new ApiError(409, `Not enough stock for "${p.name}": only ${p.currentStock} available, you asked for ${quantity}.`);
  };

  const record = async (session, doc) => {
    const [movement] = await StockMovement.create([doc], { session });
    return movement;
  };

  /** type 'IN' adds, type 'OUT' removes. quantity is always a positive whole number. */
  const applyStockChange = async ({ productId, type, quantity, reasonCode, reason, unitPrice, referenceType = 'Manual', referenceId, userId, session }) => {
    if (!Number.isInteger(quantity) || quantity < 1) throw new ApiError(400, 'Quantity must be a whole number of at least 1');
    if (!['IN', 'OUT'].includes(type)) throw new ApiError(400, 'Invalid stock movement type');

    const filter = type === 'OUT' ? { _id: productId, currentStock: { $gte: quantity } } : { _id: productId };
    const delta = type === 'OUT' ? -quantity : quantity;
    // new:false -> returns the document as it was BEFORE the change
    const before = await Product.findOneAndUpdate(filter, { $inc: { currentStock: delta } }, { new: false, session });
    if (!before) return notFoundOrInsufficient(productId, session, quantity);

    const movement = await record(session, {
      product: productId, type, previousQty: before.currentStock, quantityChanged: delta, updatedQty: before.currentStock + delta,
      reasonCode, reason, unitPrice, referenceType, referenceId, user: userId,
    });
    await afterChange?.({ product: before, updatedQty: before.currentStock + delta, session });
    return { movement, before, updatedQty: before.currentStock + delta };
  };

  /** Set stock to the counted physical quantity. */
  const adjustStock = async ({ productId, actualStock, reason, userId, session }) => {
    if (!Number.isInteger(actualStock) || actualStock < 0) throw new ApiError(400, 'Physical stock must be a whole number, 0 or more');
    const current = await Product.findById(productId, null, { session });
    if (!current) throw new ApiError(404, 'Product not found');

    const difference = actualStock - current.currentStock;
    if (difference === 0) throw new ApiError(400, `Physical stock (${actualStock}) already matches the system stock. Nothing to adjust.`);

    // Only update if stock is still what we just read; otherwise someone sold/received in between
    const before = await Product.findOneAndUpdate(
      { _id: productId, currentStock: current.currentStock }, { $set: { currentStock: actualStock } }, { new: false, session });
    if (!before) throw new ApiError(409, 'Stock changed while you were counting. Please reload and adjust again.');

    const movement = await record(session, {
      product: productId, type: 'ADJUSTMENT', previousQty: before.currentStock, quantityChanged: difference, updatedQty: actualStock,
      reasonCode: 'adjustment', reason, referenceType: 'Manual', user: userId,
    });
    await afterChange?.({ product: before, updatedQty: actualStock, session });
    return { movement, before, updatedQty: actualStock };
  };

  return { applyStockChange, adjustStock };
};

export const { applyStockChange, adjustStock } = createStockService({ Product, StockMovement, afterChange: afterStockChange });
