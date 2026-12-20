import mongoose from 'mongoose';
import { Sale, Setting } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/helpers.js';
import { logAudit } from '../utils/audit.js';
import { saleService, hideProfitFor } from '../services/saleService.js';
import { buildInvoicePdf } from '../services/invoicePdf.js';

const findOr404 = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Sale not found');
  const s = await Sale.findById(id).populate('customer', 'name phone email address gstin').populate('createdBy', 'name').populate('cancelledBy', 'name');
  if (!s) throw new ApiError(404, 'Sale not found');
  return s;
};

// GET /api/sales/config - what the billing screen needs to calculate the same totals as the server
export const getConfig = asyncHandler(async (req, res) => {
  const s = await Setting.getSingleton();
  res.json({ success: true, data: { pricesIncludeGst: !!s.pricesIncludeGst, saleInvoicePrefix: s.saleInvoicePrefix } });
});

// GET /api/sales
export const listSales = asyncHandler(async (req, res) => {
  const q = req.query;
  const filter = {};
  if (q.search?.trim()) {
    const rx = new RegExp(escapeRegex(q.search.trim()), 'i');
    filter.$or = [{ invoiceNo: rx }, { customerName: rx }];
  }
  if (q.customer && mongoose.isValidObjectId(q.customer)) filter.customer = q.customer;
  if (['cash', 'upi', 'card', 'other'].includes(q.paymentMethod)) filter.paymentMethod = q.paymentMethod;
  if (['completed', 'returned', 'partially_returned', 'cancelled'].includes(q.status)) filter.status = q.status;
  if (q.from || q.to) {
    filter.date = {};
    if (q.from && !Number.isNaN(Date.parse(q.from))) filter.date.$gte = new Date(q.from);
    if (q.to && !Number.isNaN(Date.parse(q.to))) filter.date.$lte = new Date(q.to);
    if (!Object.keys(filter.date).length) delete filter.date;
  }
  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 10, 1), 100);
  const [rows, total] = await Promise.all([
    Sale.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate('createdBy', 'name'),
    Sale.countDocuments(filter),
  ]);
  res.json({ success: true, data: rows.map((s) => hideProfitFor(s, req.user)), pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
});

export const getSale = asyncHandler(async (req, res) => {
  res.json({ success: true, data: hideProfitFor(await findOr404(req.params.id), req.user) });
});

export const createSale = asyncHandler(async (req, res) => {
  const sale = await saleService.create({ body: req.body, user: req.user });
  await logAudit(req, 'CREATE', 'Sale', sale._id, { invoiceNo: sale.invoiceNo, total: sale.totalAmount, discount: sale.discountTotal, items: sale.items.length });
  res.status(201).json({ success: true, data: hideProfitFor(await findOr404(sale._id), req.user) });
});

export const cancelSale = asyncHandler(async (req, res) => {
  const sale = await saleService.cancel({ id: req.params.id, reason: req.body.reason, user: req.user });
  await logAudit(req, 'CANCEL', 'Sale', sale._id, { invoiceNo: sale.invoiceNo, reason: req.body.reason });
  res.json({ success: true, data: hideProfitFor(await findOr404(sale._id), req.user) });
});

// GET /api/sales/:id/invoice  -> PDF
export const invoicePdf = asyncHandler(async (req, res) => {
  const sale = await findOr404(req.params.id);
  const shop = await Setting.getSingleton();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${sale.invoiceNo}.pdf"`);
  buildInvoicePdf({ sale: sale.toObject(), shop: shop.toObject() }).pipe(res);
});
