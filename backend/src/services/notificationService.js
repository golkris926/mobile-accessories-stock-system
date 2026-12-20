import { Notification, Product, StockMovement } from '../models/index.js';

const TYPE_FOR = { low: 'low_stock', out: 'out_of_stock' };

export const statusOf = (stock, min) => (stock <= 0 ? 'out' : stock <= min ? 'low' : 'ok');

const buildText = (status, { name, sku, stock, min }) =>
  status === 'out'
    ? { title: 'Out of stock', message: `${name} (${sku}) is out of stock.` }
    : { title: 'Low stock', message: `${name} (${sku}) is running low: ${stock} left (minimum ${min}).` };

/**
 * Keeps notifications in step with a product's real stock level. Safe to call repeatedly:
 *  - never creates a second open alert of the same type for one product
 *  - low -> out replaces the "low" alert with an "out" alert
 *  - restocked above the minimum -> open alerts are resolved (and marked read)
 * createOut=false is used when the stock itself did not change (e.g. editing a product), so a brand-new
 * never-stocked product doesn't raise an "out of stock" alert.
 */
export const createNotificationService = ({ Notification }) => {
  const syncProductAlert = async ({ productId, name, sku, stock, min, isActive = true, createOut = true, session }) => {
    const status = isActive ? statusOf(stock, min) : 'ok';
    const wanted = TYPE_FOR[status]; // undefined when stock is fine
    const open = await Notification.find({ product: productId, resolved: false }, null, { session });

    const stale = open.filter((n) => n.type !== wanted).map((n) => n._id);
    if (stale.length) await Notification.updateMany({ _id: { $in: stale } }, { $set: { resolved: true, isRead: true } }, { session });
    if (!wanted) return;

    const text = buildText(status, { name, sku, stock, min });
    const existing = open.find((n) => n.type === wanted);
    if (existing) {
      if (existing.message !== text.message) await Notification.updateOne({ _id: existing._id }, { $set: { message: text.message } }, { session });
    } else if (status !== 'out' || createOut) {
      await Notification.create([{ type: wanted, product: productId, ...text }], { session });
    }
  };
  return { syncProductAlert };
};

export const { syncProductAlert } = createNotificationService({ Notification });

// Hook used by the stock service: `before` is the product as it was before the change
export const afterStockChange = ({ product, updatedQty, session }) =>
  syncProductAlert({
    productId: product._id, name: product.name, sku: product.sku, stock: updatedQty,
    min: product.minStockLevel, isActive: product.isActive, session,
  });

/**
 * Full re-scan (server start, or the "Refresh alerts" button). Catches up on anything that changed outside
 * the normal flow. "Out of stock" alerts only cover products that have actually been in stock before.
 */
export const rebuildAlerts = async () => {
  const everStocked = await StockMovement.distinct('product', { previousQty: { $gt: 0 } });
  const problems = await Product.find({
    isActive: true,
    $or: [
      { currentStock: { $gt: 0 }, $expr: { $lte: ['$currentStock', '$minStockLevel'] } },
      { currentStock: { $lte: 0 }, _id: { $in: everStocked } },
    ],
  });

  for (const p of problems) {
    await syncProductAlert({ productId: p._id, name: p.name, sku: p.sku, stock: p.currentStock, min: p.minStockLevel, isActive: true });
  }
  const resolved = await Notification.updateMany(
    { resolved: false, type: { $in: ['low_stock', 'out_of_stock'] }, product: { $nin: problems.map((p) => p._id) } },
    { $set: { resolved: true, isRead: true } });
  return { active: problems.length, resolved: resolved.modifiedCount ?? 0 };
};
