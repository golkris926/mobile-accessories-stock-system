import { Purchase, Product, Supplier, Counter, Setting, PriceHistory } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { toPaise, toRupees } from '../utils/money.js';
import { withTransaction } from '../utils/transaction.js';
import * as realStock from './stockService.js';

/** Totals for a purchase. unitPrice is per unit EXCLUDING GST; GST is added on top, line by line. */
export const calculatePurchase = (items) => {
  let subtotalP = 0; let gstP = 0;
  const lines = items.map((i) => {
    const lineSub = i.quantity * toPaise(i.unitPrice);
    const lineGst = Math.round((lineSub * (i.gstPercent || 0)) / 100);
    subtotalP += lineSub; gstP += lineGst;
    return { ...i, unitPrice: toRupees(toPaise(i.unitPrice)), gstAmount: toRupees(lineGst), total: toRupees(lineSub + lineGst) };
  });
  return { lines, subtotal: toRupees(subtotalP), gstAmount: toRupees(gstP), totalAmount: toRupees(subtotalP + gstP) };
};

export const createPurchaseService = ({ Purchase, Product, Supplier, Counter, Setting, PriceHistory, stock, tx }) => {
  const create = async ({ body, user }) => {
    const { supplier: supplierId, items, supplierInvoiceNo, date, paidAmount = 0, paymentMethod = 'cash', notes, updateProductPrices = true } = body;

    const supplier = await Supplier.findById(supplierId);
    if (!supplier) throw new ApiError(400, 'Selected supplier does not exist');
    if (!supplier.isActive) throw new ApiError(400, `Supplier "${supplier.name}" is inactive`);

    const ids = items.map((i) => String(i.product));
    if (new Set(ids).size !== ids.length) throw new ApiError(400, 'A product appears twice in this purchase. Combine it into one line.');
    if (date && new Date(date).getTime() > Date.now() + 24 * 3600 * 1000) throw new ApiError(400, 'Purchase date cannot be in the future');

    const products = await Product.find({ _id: { $in: ids } });
    const byId = new Map(products.map((p) => [String(p._id), p]));
    const lineInputs = items.map((i) => {
      const p = byId.get(String(i.product));
      if (!p) throw new ApiError(400, 'One of the selected products no longer exists');
      if (!p.isActive) throw new ApiError(400, `"${p.name}" is inactive. Activate it before purchasing.`);
      return { product: p._id, name: p.name, sku: p.sku, quantity: i.quantity, unitPrice: i.unitPrice, gstPercent: i.gstPercent ?? p.gstPercent };
    });

    const calc = calculatePurchase(lineInputs);
    if (toPaise(paidAmount) > toPaise(calc.totalAmount)) {
      throw new ApiError(400, `Paid amount (${paidAmount}) is more than the invoice total (${calc.totalAmount})`);
    }
    const prefix = (await Setting.getSingleton()).purchaseInvoicePrefix || 'PUR';

    let purchase;
    await tx(async (session) => {
      const seq = await Counter.next('purchase', session); // rolls back with the transaction if anything below fails
      const invoiceNo = `${prefix}-${String(seq).padStart(5, '0')}`;
      const when = date ? new Date(date) : new Date();
      purchase = new Purchase({
        invoiceNo, supplierInvoiceNo, supplier: supplier._id, items: calc.lines,
        subtotal: calc.subtotal, gstAmount: calc.gstAmount, totalAmount: calc.totalAmount,
        paidAmount, paymentMethod, date: when, notes, createdBy: user._id,
        payments: paidAmount > 0 ? [{ amount: paidAmount, method: paymentMethod === 'credit' ? 'other' : paymentMethod, date: when, note: 'Paid at purchase', createdBy: user._id }] : [],
      });
      await purchase.save({ session });

      // Raise stock through the one safe stock service (also records history + stock alerts)
      const ordered = [...calc.lines].sort((a, b) => String(a.product).localeCompare(String(b.product)));
      for (const line of ordered) {
        const { before } = await stock.applyStockChange({
          productId: line.product, type: 'IN', quantity: line.quantity, reasonCode: 'purchase',
          reason: `Purchase ${invoiceNo}`, unitPrice: line.unitPrice, referenceType: 'Purchase', referenceId: purchase._id,
          userId: user._id, session,
        });
        if (updateProductPrices && line.unitPrice !== before.purchasePrice) {
          const oldPrices = Object.fromEntries(['purchasePrice', 'sellingPrice', 'mrp', 'discount', 'gstPercent'].map((f) => [f, before[f]]));
          await Product.updateOne({ _id: line.product }, { $set: { purchasePrice: line.unitPrice } }, { session });
          await PriceHistory.create([{ product: line.product, oldPrices, newPrices: { ...oldPrices, purchasePrice: line.unitPrice }, changedBy: user._id, note: `Updated from purchase ${invoiceNo}` }], { session });
        }
      }
    });
    return purchase;
  };

  const addPayment = async ({ id, amount, method = 'cash', note, user }) => {
    const updated = await Purchase.findOneAndUpdate(
      { _id: id, status: 'received', $expr: { $lte: [{ $add: ['$paidAmount', amount] }, { $add: ['$totalAmount', 0.005] }] } },
      { $inc: { paidAmount: amount }, $push: { payments: { amount, method, note, date: new Date(), createdBy: user._id } } },
      { new: true });
    if (updated) return updated;
    const p = await Purchase.findById(id);
    if (!p) throw new ApiError(404, 'Purchase not found');
    if (p.status === 'cancelled') throw new ApiError(400, 'This purchase was cancelled');
    throw new ApiError(400, `Amount is more than the balance due (${p.dueAmount})`);
  };

  const cancel = async ({ id, reason, user }) => {
    let result;
    await tx(async (session) => {
      const p = await Purchase.findById(id, null, { session });
      if (!p) throw new ApiError(404, 'Purchase not found');
      if (p.status === 'cancelled') throw new ApiError(400, 'This purchase is already cancelled');
      result = await Purchase.findOneAndUpdate({ _id: id, status: 'received' },
        { $set: { status: 'cancelled', cancelledAt: new Date(), cancelledBy: user._id, cancelReason: reason } }, { new: true, session });
      if (!result) throw new ApiError(409, 'This purchase was just changed. Reload and try again.');
      for (const line of p.items) {
        try {
          await stock.applyStockChange({
            productId: line.product, type: 'OUT', quantity: line.quantity, reasonCode: 'purchase',
            reason: `Purchase ${p.invoiceNo} cancelled – ${reason}`, referenceType: 'Purchase', referenceId: p._id, userId: user._id, session,
          });
        } catch (err) {
          if (err.statusCode === 409) throw new ApiError(409, `Cannot cancel ${p.invoiceNo}: ${err.message} Some of this stock was already sold or removed.`);
          throw err;
        }
      }
    });
    return result;
  };

  return { create, addPayment, cancel };
};

export const purchaseService = createPurchaseService({
  Purchase, Product, Supplier, Counter, Setting, PriceHistory, stock: realStock, tx: withTransaction,
});
