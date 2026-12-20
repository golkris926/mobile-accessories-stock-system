import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { pick, escapeRegex } from '../utils/helpers.js';
import { logAudit } from '../utils/audit.js';

/**
 * Builds list / get / create / update / remove (and optional history) handlers for a simple entity.
 *  fields       - whitelist of body fields (blocks mass-assignment)
 *  searchFields - fields matched by ?search=
 *  usedBy       - [{ Model, field, label }] blocks delete while other records reference it
 *  history      - { Model, field } enables GET /:id/history (sales of a customer, purchases of a supplier)
 */
export const createCrudController = ({ Model, entity, fields, searchFields, usedBy = [], history = null }) => {
  const findOr404 = async (id) => {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(404, `${entity} not found`);
    const doc = await Model.findById(id);
    if (!doc) throw new ApiError(404, `${entity} not found`);
    return doc;
  };

  const list = asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.search?.trim()) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = searchFields.map((f) => ({ [f]: rx }));
    }
    if (req.query.isActive === 'true' || req.query.isActive === 'false') filter.isActive = req.query.isActive === 'true';

    // ?all=true -> every active record, no pagination (for dropdowns in other forms)
    if (req.query.all === 'true') {
      filter.isActive = true;
      const data = await Model.find(filter).sort({ name: 1 }).lean();
      return res.json({ success: true, data });
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
    const sortable = ['name', 'createdAt', ...searchFields];
    const sortBy = sortable.includes(req.query.sortBy) ? req.query.sortBy : 'name';
    const order = req.query.order === 'desc' ? -1 : 1;

    const [data, total] = await Promise.all([
      Model.find(filter).sort({ [sortBy]: order }).skip((page - 1) * limit).limit(limit).lean(),
      Model.countDocuments(filter),
    ]);
    res.json({ success: true, data, pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
  });

  const getOne = asyncHandler(async (req, res) => {
    res.json({ success: true, data: await findOr404(req.params.id) });
  });

  const create = asyncHandler(async (req, res) => {
    const doc = await Model.create(pick(req.body, fields));
    await logAudit(req, 'CREATE', entity, doc._id, { name: doc.name });
    res.status(201).json({ success: true, data: doc });
  });

  const update = asyncHandler(async (req, res) => {
    const doc = await findOr404(req.params.id);
    Object.assign(doc, pick(req.body, [...fields, 'isActive']));
    await doc.save();
    await logAudit(req, 'UPDATE', entity, doc._id, { name: doc.name });
    res.json({ success: true, data: doc });
  });

  const remove = asyncHandler(async (req, res) => {
    const doc = await findOr404(req.params.id);
    for (const { Model: Other, field, label } of usedBy) {
      const n = await Other.countDocuments({ [field]: doc._id });
      if (n > 0) throw new ApiError(409, `Cannot delete "${doc.name}": it is used by ${n} ${label}. Mark it inactive instead.`);
    }
    await doc.deleteOne();
    await logAudit(req, 'DELETE', entity, doc._id, { name: doc.name });
    res.json({ success: true, message: `${entity} deleted` });
  });

  const getHistory = asyncHandler(async (req, res) => {
    const doc = await findOr404(req.params.id);
    const match = { [history.field]: doc._id, ...(history.extraMatch || {}) };
    const [records, agg] = await Promise.all([
      history.Model.find(match).sort({ date: -1 }).limit(100).lean(),
      history.Model.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } }]),
    ]);
    res.json({ success: true, data: { records, totalAmount: agg[0]?.total || 0, count: agg[0]?.count || 0 } });
  });

  return { list, getOne, create, update, remove, getHistory };
};
