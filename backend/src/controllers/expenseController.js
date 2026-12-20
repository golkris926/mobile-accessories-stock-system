import mongoose from 'mongoose';
import { Expense } from '../models/index.js';
import { EXPENSE_CATEGORIES } from '../models/Expense.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex, pick } from '../utils/helpers.js';
import { logAudit } from '../utils/audit.js';

const FIELDS = ['title', 'category', 'amount', 'paymentMethod', 'date', 'notes'];

const findOr404 = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Expense not found');
  const e = await Expense.findById(id);
  if (!e) throw new ApiError(404, 'Expense not found');
  return e;
};

// GET /api/expenses  (also returns the total of everything that matches the filters)
export const listExpenses = asyncHandler(async (req, res) => {
  const q = req.query;
  const filter = {};
  if (q.search?.trim()) filter.title = new RegExp(escapeRegex(q.search.trim()), 'i');
  if (EXPENSE_CATEGORIES.includes(q.category)) filter.category = q.category;
  if (q.from || q.to) {
    filter.date = {};
    if (q.from && !Number.isNaN(Date.parse(q.from))) filter.date.$gte = new Date(q.from);
    if (q.to && !Number.isNaN(Date.parse(q.to))) filter.date.$lte = new Date(q.to);
    if (!Object.keys(filter.date).length) delete filter.date;
  }
  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 10, 1), 100);
  const [data, total, agg] = await Promise.all([
    Expense.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate('createdBy', 'name').lean(),
    Expense.countDocuments(filter),
    Expense.aggregate([{ $match: filter }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
  ]);
  res.json({ success: true, data, totalAmount: agg[0]?.total || 0, pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
});

export const createExpense = asyncHandler(async (req, res) => {
  const e = await Expense.create({ ...pick(req.body, FIELDS), createdBy: req.user._id });
  await logAudit(req, 'CREATE', 'Expense', e._id, { title: e.title, amount: e.amount });
  res.status(201).json({ success: true, data: e });
});

export const updateExpense = asyncHandler(async (req, res) => {
  const e = await findOr404(req.params.id);
  Object.assign(e, pick(req.body, FIELDS));
  await e.save();
  await logAudit(req, 'UPDATE', 'Expense', e._id, { title: e.title, amount: e.amount });
  res.json({ success: true, data: e });
});

export const deleteExpense = asyncHandler(async (req, res) => {
  const e = await findOr404(req.params.id);
  await e.deleteOne();
  await logAudit(req, 'DELETE', 'Expense', e._id, { title: e.title, amount: e.amount });
  res.json({ success: true, message: 'Expense deleted' });
});
