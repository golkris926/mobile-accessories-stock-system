import { asyncHandler } from '../utils/asyncHandler.js';
import {
  SHOP_TZ, dayBounds, monthBounds, stockTotals, periodSummary, salesSeries, topProducts, recentTransactions,
} from '../services/reportingService.js';

// GET /api/dashboard
export const getDashboard = asyncHandler(async (req, res) => {
  const tz = SHOP_TZ();
  const now = new Date();
  const [stock, today, month, monthly, daily, top, recent] = await Promise.all([
    stockTotals(),
    periodSummary(dayBounds(tz, now)),
    periodSummary(monthBounds(tz, now)),
    salesSeries({ tz, unit: 'month', count: 12, now }),
    salesSeries({ tz, unit: 'day', count: 14, now }),
    topProducts({ tz, days: 30, limit: 5, now }),
    recentTransactions(10),
  ]);

  const data = { timezone: tz, generatedAt: now, stock, today, month, monthly, daily, topProducts: top, recent };

  // Staff see sales and stock, but not profit, cost-side money or inventory value (consistent with the sales screens)
  if (req.user.role !== 'admin') {
    for (const k of ['costValue', 'retailValue']) delete data.stock[k];
    for (const p of [data.today, data.month]) { delete p.profit; delete p.purchases; delete p.expenses; }
    for (const row of [...data.monthly, ...data.daily]) delete row.profit;
    data.recent = data.recent.filter((r) => ['sale', 'return'].includes(r.type));
  }
  res.json({ success: true, data });
});
