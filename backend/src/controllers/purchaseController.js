import mongoose from 'mongoose';
import { Purchase } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/helpers.js';
import { logAudit } from '../utils/audit.js';
import { purchaseService } from '../services/purchaseService.js';

const findOr404 = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Purchase not found');
  const p = await Purchase.findById(id).populate('supplier', 'name phone email gstin address').populate('createdBy', 'name')
    .populate('cancelledBy', 'name').populate('payments.createdBy', 'name');
  if (!p) throw new ApiError(404, 'Purchase not found');
  return p;
};

// GET /api/purchases
export const listPurchases = asyncHandler(async (req, res) => {
  const q = req.query;
  const filter = {};
  if (q.search?.trim()) {
    const rx = new RegExp(escapeRegex(q.search.trim()), 'i');
    filter.$or = [{ invoiceNo: rx }, { supplierInvoiceNo: rx }];
  }
  if (q.supplier && mongoose.isValidObjectId(q.supplier)) filter.supplier = q.supplier;
  if (q.status === 'cancelled') filter.status = 'cancelled';
  else if (q.status) filter.status = 'received';
  const owing = { $gt: [{ $subtract: ['$totalAmount', '$paidAmount'] }, 0.005] };
  if (q.status === 'paid') filter.$expr = { $not: [owing] };
  if (q.status === 'unpaid') { filter.paidAmount = { $lte: 0 }; filter.$expr = owing; }
  if (q.status === 'partial') { filter.paidAmount = { $gt: 0 }; filter.$expr = owing; }
  if (q.from || q.to) {
    filter.date = {};
    if (q.from && !Number.isNaN(Date.parse(q.from))) filter.date.$gte = new Date(q.from);
    if (q.to && !Number.isNaN(Date.parse(q.to))) filter.date.$lte = new Date(q.to);
    if (!Object.keys(filter.date).length) delete filter.date;
  }

  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 10, 1), 100);
  const [data, total] = await Promise.all([
    Purchase.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate('supplier', 'name'),
    Purchase.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
});

export const getPurchase = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await findOr404(req.params.id) });
});

export const createPurchase = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.create({ body: req.body, user: req.user });
  await logAudit(req, 'CREATE', 'Purchase', purchase._id, { invoiceNo: purchase.invoiceNo, total: purchase.totalAmount, items: purchase.items.length });
  res.status(201).json({ success: true, data: await findOr404(purchase._id) });
});

export const addPayment = asyncHandler(async (req, res) => {
  const p = await purchaseService.addPayment({ id: req.params.id, ...req.body, user: req.user });
  await logAudit(req, 'PAYMENT', 'Purchase', p._id, { invoiceNo: p.invoiceNo, amount: req.body.amount });
  res.json({ success: true, data: await findOr404(p._id) });
});

export const cancelPurchase = asyncHandler(async (req, res) => {
  const p = await purchaseService.cancel({ id: req.params.id, reason: req.body.reason, user: req.user });
  await logAudit(req, 'CANCEL', 'Purchase', p._id, { invoiceNo: p.invoiceNo, reason: req.body.reason });
  res.json({ success: true, data: await findOr404(p._id) });
});
