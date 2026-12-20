import mongoose from 'mongoose';
import { escapeRegex } from '../utils/helpers.js';

export const PRODUCT_FIELDS = [
  'name', 'sku', 'category', 'brand', 'supplier', 'purchasePrice', 'sellingPrice',
  'mrp', 'discount', 'gstPercent', 'minStockLevel', 'description',
];
export const PRICE_FIELDS = ['purchasePrice', 'sellingPrice', 'mrp', 'discount', 'gstPercent'];

// Turn ?search, ?category, ?stockStatus ... into a MongoDB filter
export const buildProductFilter = (q) => {
  const filter = {};
  if (q.search?.trim()) {
    const rx = new RegExp(escapeRegex(q.search.trim()), 'i');
    filter.$or = [{ name: rx }, { sku: rx }];
  }
  for (const key of ['category', 'brand', 'supplier']) {
    if (q[key] && mongoose.isValidObjectId(q[key])) filter[key] = q[key];
  }
  if (q.isActive === 'true' || q.isActive === 'false') filter.isActive = q.isActive === 'true';

  // Must match the Product.stockStatus virtual exactly
  if (q.stockStatus === 'out') filter.currentStock = { $lte: 0 };
  if (q.stockStatus === 'low') {
    filter.currentStock = { $gt: 0 };
    filter.$expr = { $lte: ['$currentStock', '$minStockLevel'] };
  }
  if (q.stockStatus === 'alert') filter.$expr = { $lte: ['$currentStock', '$minStockLevel'] }; // low OR out
  if (q.stockStatus === 'ok') {
    filter.currentStock = { $gt: 0 };
    filter.$expr = { $gt: ['$currentStock', '$minStockLevel'] };
  }
  return filter;
};

// Compare current product prices with incoming ones; returns { oldPrices, newPrices } or null if nothing changed
export const diffPrices = (product, incoming) => {
  const changed = PRICE_FIELDS.some((f) => incoming[f] !== undefined && Number(incoming[f]) !== Number(product[f]));
  if (!changed) return null;
  const snap = (src) => Object.fromEntries(PRICE_FIELDS.map((f) => [f, Number(src[f] ?? product[f])]));
  return { oldPrices: snap(product), newPrices: snap({ ...product.toObject?.() ?? product, ...incoming }) };
};
