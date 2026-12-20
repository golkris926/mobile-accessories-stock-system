import { Sale, Product, Customer, Counter, Setting } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { toPaise, toRupees } from '../utils/money.js';
import { withTransaction } from '../utils/transaction.js';
import * as realStock from './stockService.js';

/**
 * Invoice maths, in whole paise.
 *  gstInclusive=false: price excludes GST, GST is added on top of (price x qty - discount)
 *  gstInclusive=true : price already contains GST (MRP style); GST is extracted from what the customer pays
 * Profit never includes GST: profit = (amount excluding GST) - (cost x qty)
 */
export const calculateSale = (items, { gstInclusive = false } = {}) => {
  let gross = 0, disc = 0, gst = 0, total = 0, profit = 0;
  const lines = items.map((i) => {
    const lineGross = i.quantity * toPaise(i.unitPrice);
    const lineDisc = toPaise(i.discount || 0);
    if (lineDisc > lineGross) throw new ApiError(400, `Discount for "${i.name}" is more than the item amount`);
    const net = lineGross - lineDisc;
    const g = i.gstPercent || 0;
    let lineGst; let lineTotal;
    if (gstInclusive) { lineTotal = net; lineGst = net - Math.round((net * 100) / (100 + g)); }
    else { lineGst = Math.round((net * g) / 100); lineTotal = net + lineGst; }
    gross += lineGross; disc += lineDisc; gst += lineGst; total += lineTotal;
    profit += lineTotal - lineGst - i.quantity * toPaise(i.costPrice);
    return { ...i, unitPrice: toRupees(toPaise(i.unitPrice)), discount: toRupees(lineDisc), gstAmount: toRupees(lineGst), total: toRupees(lineTotal) };
  });
  return { lines, subtotal: toRupees(gross), discountTotal: toRupees(disc), gstAmount: toRupees(gst), totalAmount: toRupees(total), profit: toRupees(profit) };
};

export const createSaleService = ({ Sale, Product, Customer, Counter, Setting, stock, tx }) => {
  const create = async ({ body, user }) => {
    const { customer: customerId, customerName, items, paymentMethod = 'cash', notes } = body;

    let customer = null;
    if (customerId) {
      customer = await Customer.findById(customerId);
      if (!customer) throw new ApiError(400, 'Selected customer does not exist');
      if (!customer.isActive) throw new ApiError(400, `Customer "${customer.name}" is inactive`);
    }
    const ids = items.map((i) => String(i.product));
    if (new Set(ids).size !== ids.length) throw new ApiError(400, 'A product appears twice on this invoice. Combine it into one line.');

    const products = await Product.find({ _id: { $in: ids } });
    const byId = new Map(products.map((p) => [String(p._id), p]));
    // Price, cost and GST always come from the database, never from the browser
    const lineInputs = items.map((i) => {
      const p = byId.get(String(i.product));
      if (!p) throw new ApiError(400, 'One of the selected products no longer exists');
      if (!p.isActive) throw new ApiError(400, `"${p.name}" is inactive and cannot be sold`);
      return { product: p._id, name: p.name, sku: p.sku, quantity: i.quantity, unitPrice: p.sellingPrice, costPrice: p.purchasePrice, discount: i.discount || 0, gstPercent: p.gstPercent };
    });

    const settings = await Setting.getSingleton();
    const gstInclusive = !!settings.pricesIncludeGst;
    const calc = calculateSale(lineInputs, { gstInclusive });
    const prefix = settings.saleInvoicePrefix || 'INV';

    let sale;
    await tx(async (session) => {
      const seq = await Counter.next('sale', session);
      const invoiceNo = `${prefix}-${String(seq).padStart(5, '0')}`;
      sale = new Sale({
        invoiceNo, customer: customer?._id, customerName: customer?.name || customerName?.trim() || 'Walk-in Customer',
        items: calc.lines, subtotal: calc.subtotal, discountTotal: calc.discountTotal, gstAmount: calc.gstAmount,
        totalAmount: calc.totalAmount, profit: calc.profit, pricesIncludeGst: gstInclusive, paymentMethod, notes, createdBy: user._id,
      });
      await sale.save({ session });

      // The stock service refuses to go below zero; if ANY line is short, the whole sale is rolled back
      const ordered = [...calc.lines].sort((a, b) => String(a.product).localeCompare(String(b.product)));
      for (const line of ordered) {
        await stock.applyStockChange({
          productId: line.product, type: 'OUT', quantity: line.quantity, reasonCode: 'sale', reason: `Sale ${invoiceNo}`,
          unitPrice: line.unitPrice, referenceType: 'Sale', referenceId: sale._id, userId: user._id, session,
        });
      }
    });
    return sale;
  };

  // Void a sale made by mistake: puts the items back on the shelf
  const cancel = async ({ id, reason, user }) => {
    let result;
    await tx(async (session) => {
      const s = await Sale.findById(id, null, { session });
      if (!s) throw new ApiError(404, 'Sale not found');
      if (s.status === 'cancelled') throw new ApiError(400, 'This sale is already cancelled');
      if (s.status !== 'completed') throw new ApiError(400, 'This sale has returns recorded against it and cannot be cancelled. Handle it through Returns.');
      result = await Sale.findOneAndUpdate({ _id: id, status: 'completed' },
        { $set: { status: 'cancelled', cancelledAt: new Date(), cancelledBy: user._id, cancelReason: reason } }, { new: true, session });
      if (!result) throw new ApiError(409, 'This sale was just changed. Reload and try again.');
      for (const line of s.items) {
        await stock.applyStockChange({
          productId: line.product, type: 'IN', quantity: line.quantity, reasonCode: 'sale',
          reason: `Sale ${s.invoiceNo} cancelled – ${reason}`, referenceType: 'Sale', referenceId: s._id, userId: user._id, session,
        });
      }
    });
    return result;
  };

  return { create, cancel };
};

export const saleService = createSaleService({ Sale, Product, Customer, Counter, Setting, stock: realStock, tx: withTransaction });

// Staff must not see cost or profit figures
export const hideProfitFor = (sale, user) => {
  const obj = typeof sale.toObject === 'function' ? sale.toObject() : { ...sale };
  if (user?.role === 'admin') return obj;
  delete obj.profit;
  obj.items = (obj.items || []).map(({ costPrice, ...rest }) => rest); // eslint-disable-line no-unused-vars
  return obj;
};
