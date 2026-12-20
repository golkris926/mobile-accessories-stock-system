import { Return, Sale, Product, Supplier, Counter } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { toPaise, toRupees } from '../utils/money.js';
import { withTransaction } from '../utils/transaction.js';
import * as realStock from './stockService.js';

/**
 * Share of a line's amount that belongs to `qty` more units, given `done` already returned.
 * Cumulative rounding means partial returns always add up to EXACTLY the line total (no lost or extra paise).
 */
export const lineShare = (totalRupees, lineQty, done, qty) => {
  const t = toPaise(totalRupees);
  return Math.round((t * (done + qty)) / lineQty) - Math.round((t * done) / lineQty);
};

export const createReturnService = ({ Return, Sale, Product, Supplier, Counter, stock, tx }) => {
  const finishRefund = (requested, maxValueP, label) => {
    const refundP = requested === undefined ? maxValueP : toPaise(requested);
    if (refundP > maxValueP) throw new ApiError(400, `Refund (${toRupees(refundP)}) is more than the ${label} (${toRupees(maxValueP)})`);
    return refundP;
  };

  /** Customer brings goods back against a sale */
  const createCustomerReturn = async ({ body, user }) => {
    const { sale: saleId, items, reason, refundAmount, refundMethod = 'cash', notes } = body;
    const ids = items.map((i) => String(i.product));
    if (new Set(ids).size !== ids.length) throw new ApiError(400, 'A product appears twice. Combine it into one line.');

    let ret;
    await tx(async (session) => {
      const sale = await Sale.findById(saleId, null, { session });
      if (!sale) throw new ApiError(404, 'Sale not found');
      if (!['completed', 'partially_returned'].includes(sale.status)) throw new ApiError(400, `Returns cannot be made against a ${sale.status} sale`);

      const seq = await Counter.next('return-customer', session);
      const returnNo = `RET-${String(seq).padStart(5, '0')}`;
      const lines = []; let valueP = 0;
      const now = {};

      for (const it of [...items].sort((a, b) => String(a.product).localeCompare(String(b.product)))) {
        const si = sale.items.find((x) => String(x.product) === String(it.product));
        if (!si) throw new ApiError(400, 'One of the returned products was not on this invoice');
        const done = si.returnedQty || 0;
        const remaining = si.quantity - done;
        if (it.quantity > remaining) throw new ApiError(400, `Only ${remaining} of "${si.name}" can still be returned (sold ${si.quantity}, already returned ${done})`);

        // Optimistic guard: only succeeds if nobody else returned this line since we read it
        const upd = await Sale.updateOne(
          { _id: saleId, items: { $elemMatch: { product: it.product, returnedQty: done === 0 ? { $in: [0, null] } : done } } },
          { $inc: { 'items.$.returnedQty': it.quantity } }, { session });
        if (upd.matchedCount === 0) throw new ApiError(409, 'This sale was just changed by someone else. Reload and try again.');

        const refundP = lineShare(si.total, si.quantity, done, it.quantity);
        const gstP = lineShare(si.gstAmount, si.quantity, done, it.quantity);
        const condition = it.condition || 'good';
        valueP += refundP; now[String(it.product)] = it.quantity;
        lines.push({ product: si.product, name: si.name, sku: si.sku, quantity: it.quantity, unitPrice: si.unitPrice, condition, restocked: condition === 'good',
          refund: toRupees(refundP), gstAmount: toRupees(gstP), costPrice: si.costPrice });
      }

      const refundP = finishRefund(refundAmount, valueP, 'value of the returned items');
      ret = new Return({
        returnNo, type: 'customer', sale: sale._id, customer: sale.customer, customerName: sale.customerName, items: lines, reason, notes,
        totalValue: toRupees(valueP), refundAmount: toRupees(refundP), refundMethod, createdBy: user._id,
      });
      await ret.save({ session });

      // Only goods in good condition go back on the shelf
      for (const l of lines.filter((x) => x.restocked)) {
        await stock.applyStockChange({
          productId: l.product, type: 'IN', quantity: l.quantity, reasonCode: 'return', reason: `Customer return ${returnNo} (${sale.invoiceNo})`,
          unitPrice: l.unitPrice, referenceType: 'Return', referenceId: ret._id, userId: user._id, session,
        });
      }

      const all = sale.items.every((x) => (x.returnedQty || 0) + (now[String(x.product)] || 0) >= x.quantity);
      await Sale.updateOne({ _id: saleId }, { $set: { status: all ? 'returned' : 'partially_returned' } }, { session });
    });
    return ret;
  };

  /** Shop sends goods back to a supplier: stock goes OUT, supplier refunds/credits money */
  const createSupplierReturn = async ({ body, user }) => {
    const { supplier: supplierId, items, reason, refundAmount, refundMethod = 'credit', notes } = body;
    const supplier = await Supplier.findById(supplierId);
    if (!supplier) throw new ApiError(400, 'Selected supplier does not exist');
    const ids = items.map((i) => String(i.product));
    if (new Set(ids).size !== ids.length) throw new ApiError(400, 'A product appears twice. Combine it into one line.');
    const products = await Product.find({ _id: { $in: ids } });
    const byId = new Map(products.map((p) => [String(p._id), p]));

    let ret;
    await tx(async (session) => {
      const seq = await Counter.next('return-supplier', session);
      const returnNo = `SRT-${String(seq).padStart(5, '0')}`;
      let valueP = 0;
      const lines = items.map((it) => {
        const p = byId.get(String(it.product));
        if (!p) throw new ApiError(400, 'One of the selected products no longer exists');
        const unitPrice = it.unitPrice ?? p.purchasePrice;
        const lineP = it.quantity * toPaise(unitPrice);
        valueP += lineP;
        return { product: p._id, name: p.name, sku: p.sku, quantity: it.quantity, unitPrice, condition: it.condition || 'defective', restocked: false, refund: toRupees(lineP), gstAmount: 0, costPrice: p.purchasePrice };
      });
      const refundP = finishRefund(refundAmount, valueP, 'value of the returned goods');
      ret = new Return({ returnNo, type: 'supplier', supplier: supplier._id, items: lines, reason, notes, totalValue: toRupees(valueP), refundAmount: toRupees(refundP), refundMethod, createdBy: user._id });
      await ret.save({ session });

      for (const l of [...lines].sort((a, b) => String(a.product).localeCompare(String(b.product)))) {
        await stock.applyStockChange({
          productId: l.product, type: 'OUT', quantity: l.quantity, reasonCode: 'return', reason: `Returned to supplier ${returnNo} – ${supplier.name}`,
          unitPrice: l.unitPrice, referenceType: 'Return', referenceId: ret._id, userId: user._id, session,
        });
      }
    });
    return ret;
  };

  return { createCustomerReturn, createSupplierReturn };
};

export const returnService = createReturnService({ Return, Sale, Product, Supplier, Counter, stock: realStock, tx: withTransaction });
