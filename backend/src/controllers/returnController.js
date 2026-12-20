import mongoose from 'mongoose';
import { Return, Sale } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/helpers.js';
import { logAudit } from '../utils/audit.js';
import { returnService } from '../services/returnService.js';

const findOr404 = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Return not found');
  const r = await Return.findById(id).populate('sale', 'invoiceNo date totalAmount').populate('customer', 'name phone')
    .populate('supplier', 'name phone').populate('createdBy', 'name');
  if (!r) throw new ApiError(404, 'Return not found');
  return r;
};

// GET /api/returns
export const listReturns = asyncHandler(async (req, res) => {
  const q = req.query;
  const filter = {};
  if (['customer', 'supplier'].includes(q.type)) filter.type = q.type;
  if (q.search?.trim()) filter.returnNo = new RegExp(escapeRegex(q.search.trim()), 'i');
  if (q.from || q.to) {
    filter.date = {};
    if (q.from && !Number.isNaN(Date.parse(q.from))) filter.date.$gte = new Date(q.from);
    if (q.to && !Number.isNaN(Date.parse(q.to))) filter.date.$lte = new Date(q.to);
    if (!Object.keys(filter.date).length) delete filter.date;
  }
  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 10, 1), 100);
  const [data, total] = await Promise.all([
    Return.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .populate('sale', 'invoiceNo').populate('supplier', 'name').lean(),
    Return.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
});

export const getReturn = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await findOr404(req.params.id) });
});

// GET /api/returns/sale-items/:saleId  - what can still be returned from this invoice
export const saleItems = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.saleId)) throw new ApiError(404, 'Sale not found');
  const sale = await Sale.findById(req.params.saleId).lean();
  if (!sale) throw new ApiError(404, 'Sale not found');
  if (!['completed', 'partially_returned'].includes(sale.status)) throw new ApiError(400, `Returns cannot be made against a ${sale.status} sale`);
  const items = sale.items.map((i) => ({
    product: i.product, name: i.name, sku: i.sku, quantity: i.quantity, returnedQty: i.returnedQty || 0,
    remaining: i.quantity - (i.returnedQty || 0), unitPrice: i.unitPrice, total: i.total,
  }));
  res.json({ success: true, data: { sale: { _id: sale._id, invoiceNo: sale.invoiceNo, customerName: sale.customerName, date: sale.date, status: sale.status, totalAmount: sale.totalAmount }, items } });
});

export const createReturn = asyncHandler(async (req, res) => {
  const fn = req.body.type === 'customer' ? returnService.createCustomerReturn : returnService.createSupplierReturn;
  const ret = await fn({ body: req.body, user: req.user });
  await logAudit(req, 'CREATE', 'Return', ret._id, { returnNo: ret.returnNo, type: ret.type, refund: ret.refundAmount, items: ret.items.length });
  res.status(201).json({ success: true, data: await findOr404(ret._id) });
});
