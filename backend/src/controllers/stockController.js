import mongoose from 'mongoose';
import { Product, StockMovement, PriceHistory } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { withTransaction } from '../utils/transaction.js';
import { applyStockChange, adjustStock } from '../services/stockService.js';
import { buildProductFilter } from '../services/productService.js';
import { stockTotals } from '../services/reportingService.js';

const OUT_LABELS = { sale: 'Sold', damaged: 'Damaged', lost: 'Lost', other: 'Other' };
const PRICE_FIELDS = ['purchasePrice', 'sellingPrice', 'mrp', 'discount', 'gstPercent'];

const respond = (res, status, { movement, updatedQty }, product) =>
  res.status(status).json({ success: true, data: { movement, product: { _id: product._id, name: product.name, sku: product.sku, currentStock: updatedQty } } });

// POST /api/stock/in
export const stockIn = asyncHandler(async (req, res) => {
  const { productId, quantity, unitPrice, updatePurchasePrice, note } = req.body;
  let result, before;
  await withTransaction(async (session) => {
    result = await applyStockChange({
      productId, type: 'IN', quantity, reasonCode: 'purchase', unitPrice,
      reason: note ? `Stock received – ${note}` : 'Stock received', userId: req.user._id, session,
    });
    before = result.before;
    // Optional: this delivery changed the cost, so keep the product's purchase price (and its history) in sync
    if (updatePurchasePrice && unitPrice !== undefined && unitPrice !== before.purchasePrice) {
      const oldPrices = Object.fromEntries(PRICE_FIELDS.map((f) => [f, before[f]]));
      await Product.updateOne({ _id: productId }, { $set: { purchasePrice: unitPrice } }, { session });
      await PriceHistory.create([{ product: productId, oldPrices, newPrices: { ...oldPrices, purchasePrice: unitPrice }, changedBy: req.user._id, note: 'Updated from Stock In' }], { session });
    }
  });
  await logAudit(req, 'STOCK_IN', 'Product', productId, { quantity, previous: before.currentStock, updated: result.updatedQty });
  respond(res, 201, result, before);
});

// POST /api/stock/out
export const stockOut = asyncHandler(async (req, res) => {
  const { productId, quantity, reasonCode, note } = req.body;
  let result;
  await withTransaction(async (session) => {
    result = await applyStockChange({
      productId, type: 'OUT', quantity, reasonCode,
      reason: note ? `${OUT_LABELS[reasonCode]} – ${note}` : OUT_LABELS[reasonCode], userId: req.user._id, session,
    });
  });
  await logAudit(req, 'STOCK_OUT', 'Product', productId, { quantity, reasonCode, previous: result.before.currentStock, updated: result.updatedQty });
  respond(res, 201, result, result.before);
});

// POST /api/stock/adjust
export const adjust = asyncHandler(async (req, res) => {
  const { productId, actualStock, reason } = req.body;
  let result;
  await withTransaction(async (session) => {
    result = await adjustStock({ productId, actualStock, reason, userId: req.user._id, session });
  });
  await logAudit(req, 'STOCK_ADJUSTMENT', 'Product', productId, { from: result.before.currentStock, to: actualStock, reason });
  respond(res, 201, result, result.before);
});

// GET /api/stock/movements
export const listMovements = asyncHandler(async (req, res) => {
  const q = req.query;
  const filter = {};
  if (q.product && mongoose.isValidObjectId(q.product)) filter.product = q.product;
  if (q.user && mongoose.isValidObjectId(q.user)) filter.user = q.user;
  if (['IN', 'OUT', 'ADJUSTMENT'].includes(q.type)) filter.type = q.type;
  if (q.reasonCode) filter.reasonCode = q.reasonCode;
  if (q.from || q.to) {
    filter.createdAt = {};
    if (q.from && !Number.isNaN(Date.parse(q.from))) filter.createdAt.$gte = new Date(q.from);
    if (q.to && !Number.isNaN(Date.parse(q.to))) filter.createdAt.$lte = new Date(q.to);
    if (!Object.keys(filter.createdAt).length) delete filter.createdAt;
  }

  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 15, 1), 100);
  const [data, total] = await Promise.all([
    StockMovement.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .populate('product', 'name sku').populate('user', 'name').lean(),
    StockMovement.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
});

// GET /api/stock/summary  (cards on Stock Overview)
export const stockSummary = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await stockTotals() });
});

// GET /api/stock/alerts  - products at or below their minimum level (the "what do I need to reorder" list)
export const listAlerts = asyncHandler(async (req, res) => {
  const status = ['low', 'out'].includes(req.query.status) ? req.query.status : 'alert';
  const filter = { ...buildProductFilter({ stockStatus: status, search: req.query.search, category: req.query.category }), isActive: true };

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const activeLow = { isActive: true, currentStock: { $gt: 0 }, $expr: { $lte: ['$currentStock', '$minStockLevel'] } };
  const [products, total, low, out] = await Promise.all([
    Product.find(filter).populate('category', 'name').populate('supplier', 'name phone')
      .sort({ currentStock: 1, name: 1 }).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter),
    Product.countDocuments(activeLow),
    Product.countDocuments({ isActive: true, currentStock: { $lte: 0 } }),
  ]);
  // Suggest topping up to twice the minimum level
  const data = products.map((p) => ({ ...p.toJSON(), suggestedOrder: Math.max(p.minStockLevel * 2 - p.currentStock, 1) }));
  res.json({ success: true, data, counts: { low, out, total: low + out }, pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
});
