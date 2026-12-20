import mongoose from 'mongoose';
import { Notification, Product, Category, Brand, Supplier, StockMovement, PriceHistory, Sale, Purchase, Return } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { pick } from '../utils/helpers.js';
import { logAudit } from '../utils/audit.js';
import { withTransaction } from '../utils/transaction.js';
import { removeImageFile } from '../middleware/upload.js';
import { syncProductAlert } from '../services/notificationService.js';
import { PRODUCT_FIELDS, buildProductFilter, diffPrices } from '../services/productService.js';

const populateRefs = [
  { path: 'category', select: 'name' },
  { path: 'brand', select: 'name' },
  { path: 'supplier', select: 'name' },
];

const cleanData = (body) => {
  const data = pick(body, PRODUCT_FIELDS);
  // Empty selects arrive as '' from the form
  for (const k of ['brand', 'supplier']) if (data[k] === '' || data[k] === 'null') data[k] = undefined;
  return data;
};

const assertRefsExist = async (data) => {
  if (data.category && !(await Category.exists({ _id: data.category }))) throw new ApiError(400, 'Selected category does not exist');
  if (data.brand && !(await Brand.exists({ _id: data.brand }))) throw new ApiError(400, 'Selected brand does not exist');
  if (data.supplier && !(await Supplier.exists({ _id: data.supplier }))) throw new ApiError(400, 'Selected supplier does not exist');
};

const findOr404 = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Product not found');
  const p = await Product.findById(id);
  if (!p) throw new ApiError(404, 'Product not found');
  return p;
};

// GET /api/products
export const listProducts = asyncHandler(async (req, res) => {
  const filter = buildProductFilter(req.query);

  // ?all=true -> compact active list for invoice/stock dropdowns
  if (req.query.all === 'true') {
    filter.isActive = true;
    const data = await Product.find(filter).sort({ name: 1 }).select('name sku currentStock sellingPrice purchasePrice mrp discount gstPercent minStockLevel');
    return res.json({ success: true, data });
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const sortable = ['name', 'sku', 'sellingPrice', 'purchasePrice', 'currentStock', 'createdAt'];
  const sortBy = sortable.includes(req.query.sortBy) ? req.query.sortBy : 'createdAt';
  const order = req.query.order === 'asc' ? 1 : req.query.order === 'desc' ? -1 : sortBy === 'createdAt' ? -1 : 1;

  const [data, total] = await Promise.all([
    Product.find(filter).populate(populateRefs).sort({ [sortBy]: order, _id: 1 }).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
});

// GET /api/products/:id
export const getProduct = asyncHandler(async (req, res) => {
  const product = await findOr404(req.params.id);
  await product.populate(populateRefs);
  res.json({ success: true, data: product });
});

// POST /api/products
export const createProduct = asyncHandler(async (req, res) => {
  const data = cleanData(req.body);
  const openingStock = Number(req.body.currentStock) || 0;
  if (req.file) data.image = `/uploads/products/${req.file.filename}`;

  try {
    await assertRefsExist(data);
    var product; // eslint-disable-line no-var
    // Opening stock must create the product AND its stock-movement record together
    await withTransaction(async (session) => {
      [product] = await Product.create([{ ...data, currentStock: openingStock }], { session });
      if (openingStock > 0) {
        await StockMovement.create([{
          product: product._id, type: 'IN', previousQty: 0, quantityChanged: openingStock, updatedQty: openingStock,
          reasonCode: 'opening', reason: 'Opening stock', unitPrice: data.purchasePrice, referenceType: 'Manual', user: req.user._id,
        }], { session });
        await syncProductAlert({ productId: product._id, name: product.name, sku: product.sku, stock: openingStock, min: product.minStockLevel, session });
      }
    }, openingStock > 0);
  } catch (err) {
    removeImageFile(data.image);
    throw err;
  }

  await logAudit(req, 'CREATE', 'Product', product._id, { name: product.name, sku: product.sku, openingStock });
  res.status(201).json({ success: true, data: product });
});

// PUT /api/products/:id   (stock is NOT editable here; use Stock In / Out / Adjustment)
export const updateProduct = asyncHandler(async (req, res) => {
  const product = await findOr404(req.params.id);
  const data = cleanData(req.body);
  const oldImage = product.image;
  if (req.file) data.image = `/uploads/products/${req.file.filename}`;
  if (req.body.isActive !== undefined) data.isActive = req.body.isActive === true || req.body.isActive === 'true';

  try {
    await assertRefsExist(data);
    const priceChange = diffPrices(product, data);
    const alertSettingsChanged = (data.minStockLevel !== undefined && Number(data.minStockLevel) !== product.minStockLevel) || (data.isActive !== undefined && data.isActive !== product.isActive);
    Object.assign(product, data);
    // brand/supplier cleared in the form -> unset
    if (req.body.brand === '') product.brand = undefined;
    if (req.body.supplier === '') product.supplier = undefined;
    if (product.sellingPrice > product.mrp) throw new ApiError(400, 'Selling price cannot be higher than MRP');

    await withTransaction(async (session) => {
      await product.save({ session });
      if (priceChange) {
        await PriceHistory.create([{ product: product._id, ...priceChange, changedBy: req.user._id }], { session });
      }
      if (alertSettingsChanged) {
        await syncProductAlert({ productId: product._id, name: product.name, sku: product.sku, stock: product.currentStock, min: product.minStockLevel, isActive: product.isActive, createOut: false, session });
      }
    }, true);
    if (priceChange) await logAudit(req, 'PRICE_CHANGE', 'Product', product._id, priceChange);
  } catch (err) {
    if (req.file) removeImageFile(data.image);
    throw err;
  }

  if (req.file) removeImageFile(oldImage);
  await logAudit(req, 'UPDATE', 'Product', product._id, { name: product.name });
  await product.populate(populateRefs);
  res.json({ success: true, data: product });
});

// DELETE /api/products/:id  (admin) - blocked once the product has real history
export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await findOr404(req.params.id);
  const [sales, purchases, returns, movements] = await Promise.all([
    Sale.countDocuments({ 'items.product': product._id }),
    Purchase.countDocuments({ 'items.product': product._id }),
    Return.countDocuments({ 'items.product': product._id }),
    StockMovement.countDocuments({ product: product._id, reason: { $ne: 'Opening stock' } }),
  ]);
  if (sales + purchases + returns + movements > 0) {
    throw new ApiError(409, `Cannot delete "${product.name}": it already has transaction history. Mark it inactive instead.`);
  }

  await withTransaction(async (session) => {
    await StockMovement.deleteMany({ product: product._id }, { session });
    await PriceHistory.deleteMany({ product: product._id }, { session });
    await Notification.deleteMany({ product: product._id }, { session });
    await product.deleteOne({ session });
  }, true);
  removeImageFile(product.image);
  await logAudit(req, 'DELETE', 'Product', product._id, { name: product.name, sku: product.sku });
  res.json({ success: true, message: 'Product deleted' });
});

// GET /api/products/:id/price-history
export const getPriceHistory = asyncHandler(async (req, res) => {
  const product = await findOr404(req.params.id);
  const data = await PriceHistory.find({ product: product._id }).sort({ createdAt: -1 }).limit(100).populate('changedBy', 'name').lean();
  res.json({ success: true, data });
});
