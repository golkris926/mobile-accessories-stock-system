import { Product, Sale, Purchase, Return, Expense } from '../models/index.js';
import { toPaise, toRupees } from '../utils/money.js';

export const SHOP_TZ = () => process.env.SHOP_TIMEZONE || 'Asia/Kolkata';

/* ------------------------------------------------------------------ time zones ------------------------------ */
// Milliseconds the zone is ahead of UTC at a given instant
const tzOffsetMs = (tz, date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date).filter((x) => x.type !== 'literal').map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(date.getTime() / 1000) * 1000;
};

// The real instant at which the calendar day y-m-d begins in the given zone
export const zonedMidnight = (tz, y, m, d) => {
  const guess = Date.UTC(y, m - 1, d);
  const first = guess - tzOffsetMs(tz, new Date(guess));
  return new Date(guess - tzOffsetMs(tz, new Date(first)));
};

// Today's calendar date (y, m, d) in the zone
export const zonedToday = (tz, now = new Date()) => {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now).split('-').map(Number);
  return { y, m, d };
};

export const dayBounds = (tz, now = new Date()) => {
  const { y, m, d } = zonedToday(tz, now);
  return { from: zonedMidnight(tz, y, m, d), to: zonedMidnight(tz, y, m, d + 1) };
};
export const monthBounds = (tz, now = new Date()) => {
  const { y, m } = zonedToday(tz, now);
  return { from: zonedMidnight(tz, y, m, 1), to: zonedMidnight(tz, y, m + 1, 1) };
};

// Labels for chart axes: the last `n` months ('2026-12') / days ('2026-12-20') in the zone, oldest first
export const lastMonths = (tz, n, now = new Date()) => {
  const { y, m } = zonedToday(tz, now);
  return Array.from({ length: n }, (_, i) => {
    const t = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
  });
};
export const lastDays = (tz, n, now = new Date()) => {
  const { y, m, d } = zonedToday(tz, now);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1, d - (n - 1 - i))).toISOString().slice(0, 10));
};
export const ymOf = (tz, date) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit' }).format(new Date(date)).replace(/\//g, '-').slice(0, 7);

/* ------------------------------------------------------------------ money maths (pure) ----------------------- */
// How much profit a customer return takes back (excludes GST). Restocked goods return their cost to stock;
// damaged goods do not, so that cost stays lost. A refund smaller than the item value leaves the difference with the shop.
export const returnProfitReversal = (ret) => {
  let p = 0;
  for (const i of ret.items || []) {
    p += toPaise(i.refund) - toPaise(i.gstAmount) - (i.restocked ? Math.round(toPaise(i.costPrice) * i.quantity) : 0);
  }
  p -= toPaise(ret.totalValue) - toPaise(ret.refundAmount);
  return p; // paise
};

/** Sales, refunds, profit, purchases and expenses for one period. Cancelled documents must already be excluded. */
export const calcPeriod = ({ sales = [], returns = [], purchases = [], expenses = [] }) => {
  const grossSalesP = sales.reduce((a, s) => a + toPaise(s.totalAmount), 0);
  const grossProfitP = sales.reduce((a, s) => a + toPaise(s.profit), 0);
  const refundsP = returns.reduce((a, r) => a + toPaise(r.refundAmount), 0);
  const reversalP = returns.reduce((a, r) => a + returnProfitReversal(r), 0);
  const purchasesP = purchases.reduce((a, p) => a + toPaise(p.totalAmount), 0);
  const expensesP = expenses.reduce((a, e) => a + toPaise(e.amount), 0);
  return {
    invoices: sales.length, grossSales: toRupees(grossSalesP), refunds: toRupees(refundsP), netSales: toRupees(grossSalesP - refundsP),
    profit: toRupees(grossProfitP - reversalP), purchases: toRupees(purchasesP), expenses: toRupees(expensesP),
  };
};

/* ------------------------------------------------------------------ pipelines (exported so they can be tested) */
export const salesSeriesPipeline = ({ from, format, tz }) => [
  { $match: { status: { $ne: 'cancelled' }, date: { $gte: from } } },
  { $group: { _id: { $dateToString: { format, date: '$date', timezone: tz } }, sales: { $sum: '$totalAmount' }, profit: { $sum: '$profit' }, invoices: { $sum: 1 } } },
];

export const topProductsPipeline = ({ from, limit = 5 }) => [
  { $match: { status: { $ne: 'cancelled' }, date: { $gte: from } } },
  { $unwind: '$items' },
  { $addFields: { netQty: { $subtract: ['$items.quantity', { $ifNull: ['$items.returnedQty', 0] }] } } },
  { $group: {
    _id: '$items.product', name: { $first: '$items.name' }, sku: { $first: '$items.sku' },
    units: { $sum: '$netQty' },
    revenue: { $sum: { $multiply: ['$items.total', { $divide: ['$netQty', '$items.quantity'] }] } },
  } },
  { $match: { units: { $gt: 0 } } },
  { $sort: { units: -1, revenue: -1 } },
  { $limit: limit },
];

export const stockTotalsPipeline = () => [{
  $group: {
    _id: null,
    totalProducts: { $sum: 1 },
    totalUnits: { $sum: '$currentStock' },
    costValue: { $sum: { $multiply: ['$currentStock', '$purchasePrice'] } },
    retailValue: { $sum: { $multiply: ['$currentStock', '$sellingPrice'] } },
    outOfStock: { $sum: { $cond: [{ $lte: ['$currentStock', 0] }, 1, 0] } },
    lowStock: { $sum: { $cond: [{ $and: [{ $gt: ['$currentStock', 0] }, { $lte: ['$currentStock', '$minStockLevel'] }] }, 1, 0] } },
  },
}];

// Fill in months/days that had no sales with zeros, and net out customer returns made in each bucket
export const buildSeries = ({ labels, rows, returns = [], bucketOf }) => {
  const map = new Map(labels.map((l) => [l, { label: l, sales: 0, profit: 0, invoices: 0 }]));
  for (const r of rows) if (map.has(r._id)) Object.assign(map.get(r._id), { sales: toRupees(toPaise(r.sales)), profit: toRupees(toPaise(r.profit)), invoices: r.invoices });
  for (const ret of returns) {
    const e = map.get(bucketOf(ret.date));
    if (!e) continue;
    e.sales = toRupees(toPaise(e.sales) - toPaise(ret.refundAmount));
    e.profit = toRupees(toPaise(e.profit) - returnProfitReversal(ret));
  }
  return labels.map((l) => map.get(l));
};

/* ------------------------------------------------------------------ queries ---------------------------------- */
export const stockTotals = async () => {
  const [agg] = await Product.aggregate(stockTotalsPipeline());
  const s = agg || { totalProducts: 0, totalUnits: 0, costValue: 0, retailValue: 0, outOfStock: 0, lowStock: 0 };
  return { totalProducts: s.totalProducts, totalUnits: s.totalUnits, costValue: s.costValue, retailValue: s.retailValue, outOfStock: s.outOfStock, lowStock: s.lowStock, inStock: s.totalProducts - s.outOfStock - s.lowStock };
};

const RETURN_FIELDS = 'date refundAmount totalValue items.refund items.gstAmount items.costPrice items.quantity items.restocked';

export const periodSummary = async ({ from, to }) => {
  const range = { $gte: from, $lt: to };
  const [sales, returns, purchases, expenses] = await Promise.all([
    Sale.find({ date: range, status: { $ne: 'cancelled' } }).select('totalAmount profit').lean(),
    Return.find({ type: 'customer', date: range }).select(RETURN_FIELDS).lean(),
    Purchase.find({ date: range, status: 'received' }).select('totalAmount').lean(),
    Expense.find({ date: range }).select('amount').lean(),
  ]);
  return calcPeriod({ sales, returns, purchases, expenses });
};

export const salesSeries = async ({ tz, unit, count, now = new Date() }) => {
  const labels = unit === 'month' ? lastMonths(tz, count, now) : lastDays(tz, count, now);
  const [y, m, d] = labels[0].split('-').map(Number);
  const from = zonedMidnight(tz, y, m, unit === 'month' ? 1 : d);
  const format = unit === 'month' ? '%Y-%m' : '%Y-%m-%d';
  const [rows, returns] = await Promise.all([
    Sale.aggregate(salesSeriesPipeline({ from, format, tz })),
    Return.find({ type: 'customer', date: { $gte: from } }).select(RETURN_FIELDS).lean(),
  ]);
  const bucketOf = (date) => (unit === 'month' ? ymOf(tz, date) : new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(date)));
  return buildSeries({ labels, rows, returns, bucketOf });
};

export const topProducts = async ({ days = 30, limit = 5, now = new Date(), tz }) => {
  const { y, m, d } = zonedToday(tz, now);
  const from = zonedMidnight(tz, y, m, d - (days - 1));
  const rows = await Sale.aggregate(topProductsPipeline({ from, limit }));
  return rows.map((r) => ({ product: r._id, name: r.name, sku: r.sku, units: r.units, revenue: toRupees(toPaise(r.revenue)) }));
};

export const recentTransactions = async (limit = 10) => {
  const [sales, purchases, returns, expenses] = await Promise.all([
    Sale.find({ status: { $ne: 'cancelled' } }).sort({ date: -1 }).limit(limit).select('invoiceNo customerName totalAmount date').lean(),
    Purchase.find({ status: 'received' }).sort({ date: -1 }).limit(limit).populate('supplier', 'name').select('invoiceNo supplier totalAmount date').lean(),
    Return.find().sort({ date: -1 }).limit(limit).select('returnNo type customerName refundAmount date').populate('supplier', 'name').lean(),
    Expense.find().sort({ date: -1 }).limit(limit).select('title amount date category').lean(),
  ]);
  return [
    ...sales.map((s) => ({ type: 'sale', id: s._id, ref: s.invoiceNo, label: s.customerName, amount: s.totalAmount, date: s.date })),
    ...purchases.map((p) => ({ type: 'purchase', id: p._id, ref: p.invoiceNo, label: p.supplier?.name || 'Supplier', amount: p.totalAmount, date: p.date })),
    ...returns.map((r) => ({ type: r.type === 'customer' ? 'return' : 'supplier_return', id: r._id, ref: r.returnNo, label: r.type === 'customer' ? r.customerName : r.supplier?.name, amount: r.refundAmount, date: r.date })),
    ...expenses.map((e) => ({ type: 'expense', id: e._id, ref: e.category, label: e.title, amount: e.amount, date: e.date })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, limit);
};
