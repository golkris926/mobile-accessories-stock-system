import mongoose from 'mongoose';
import { Notification, Product } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { rebuildAlerts } from '../services/notificationService.js';

// GET /api/notifications?unread=true&type=low_stock&page=1
export const listNotifications = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.unread === 'true') filter.isRead = false;
  if (['low_stock', 'out_of_stock', 'system'].includes(req.query.type)) filter.type = req.query.type;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 100);
  const [data, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('product', 'name sku currentStock').lean(),
    Notification.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
});

// GET /api/notifications/summary  - numbers for the bell, sidebar and dashboard badges
export const summary = asyncHandler(async (req, res) => {
  const [unread, lowStock, outOfStock] = await Promise.all([
    Notification.countDocuments({ isRead: false }),
    Product.countDocuments({ isActive: true, currentStock: { $gt: 0 }, $expr: { $lte: ['$currentStock', '$minStockLevel'] } }),
    Product.countDocuments({ isActive: true, currentStock: { $lte: 0 } }),
  ]);
  res.json({ success: true, data: { unread, lowStock, outOfStock } });
});

export const markRead = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Notification not found');
  const n = await Notification.findByIdAndUpdate(req.params.id, { isRead: true }, { new: true });
  if (!n) throw new ApiError(404, 'Notification not found');
  res.json({ success: true, data: n });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const r = await Notification.updateMany({ isRead: false }, { isRead: true });
  res.json({ success: true, message: `${r.modifiedCount} notification(s) marked as read` });
});

// POST /api/notifications/refresh  (admin) - re-scan all products
export const refresh = asyncHandler(async (req, res) => {
  const result = await rebuildAlerts();
  res.json({ success: true, data: result, message: `Alerts refreshed: ${result.active} product(s) need attention` });
});
