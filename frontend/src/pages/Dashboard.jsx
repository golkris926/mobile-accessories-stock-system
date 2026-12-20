import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package, Boxes, IndianRupee, ShoppingCart, Truck, TrendingUp, AlertTriangle, PackageX, Bell, RefreshCw, Loader2,
  Receipt, Undo2, Trophy,
} from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useAlerts } from '../context/AlertsContext';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency, timeAgo } from '../utils/format';

const compact = (v) => `₹${new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(v)}`;
const monthLabel = (l) => { const [y, m] = l.split('-'); return new Date(Date.UTC(+y, +m - 1, 1)).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }); };
const dayLabel = (l) => { const [y, m, d] = l.split('-'); return new Date(Date.UTC(+y, +m - 1, +d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }); };

function StatCard({ icon: Icon, label, value, sub, tone = 'bg-slate-100 text-navy-800', to }) {
  const body = (
    <div className={`card flex h-full items-start gap-3 ${to ? 'transition hover:shadow-md' : ''}`}>
      <div className={`rounded-xl p-2.5 ${tone}`}><Icon size={20} /></div>
      <div className="min-w-0">
        <div className="text-sm text-slate-500">{label}</div>
        <div className="truncate text-2xl font-semibold">{value}</div>
        {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
      </div>
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

const RECENT = {
  sale: { label: 'Sale', cls: 'bg-emerald-100 text-emerald-700', Icon: ShoppingCart, to: (r) => `/sales/${r.id}`, sign: '+' },
  purchase: { label: 'Purchase', cls: 'bg-blue-100 text-blue-700', Icon: Truck, to: (r) => `/purchases/${r.id}`, sign: '−' },
  return: { label: 'Customer return', cls: 'bg-purple-100 text-purple-700', Icon: Undo2, to: (r) => `/returns/${r.id}`, sign: '−' },
  supplier_return: { label: 'Supplier return', cls: 'bg-indigo-100 text-indigo-700', Icon: Undo2, to: (r) => `/returns/${r.id}`, sign: '+' },
  expense: { label: 'Expense', cls: 'bg-red-100 text-red-700', Icon: Receipt, to: () => '/expenses', sign: '−' },
};

export default function Dashboard() {
  const { isAdmin } = useAuth();
  const { unread } = useAlerts();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState('monthly');

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try { const res = await api.get('/dashboard'); setData(res.data.data); setError(''); }
    catch (err) { setError(getErrorMessage(err)); }
    finally { setRefreshing(false); }
  }, []);

  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

  if (error && !data) return <div className="card max-w-md text-red-600">{error}</div>;
  if (!data) return <Loader2 className="mx-auto mt-20 animate-spin text-slate-400" />;

  const { stock, today, month, topProducts, recent } = data;
  const series = (view === 'monthly' ? data.monthly : data.daily).map((r) => ({ ...r, name: view === 'monthly' ? monthLabel(r.label) : dayLabel(r.label) }));
  const maxUnits = Math.max(...topProducts.map((p) => p.units), 1);
  const hasSales = series.some((r) => r.sales !== 0 || r.invoices > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>Updated {new Date(data.generatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
          <button onClick={() => load(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"><RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh</button>
        </div>
      </div>
      {error && <div className="rounded-lg bg-orange-50 px-4 py-2 text-sm text-orange-700">Could not refresh: {error}. Showing the last loaded figures.</div>}

      {/* Stock */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Package} label="Total products" value={stock.totalProducts.toLocaleString('en-IN')} to="/products" />
        <StatCard icon={Boxes} label="Total stock units" value={stock.totalUnits.toLocaleString('en-IN')} to="/stock" />
        {isAdmin && <StatCard icon={IndianRupee} label="Inventory value" value={formatCurrency(stock.costValue)} sub={`Retail value ${formatCurrency(stock.retailValue)}`} to="/stock" />}
        <StatCard icon={Bell} label="Unread notifications" value={unread} tone="bg-blue-100 text-blue-700" to="/notifications" />
      </div>

      {/* Today */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={ShoppingCart} label="Today's sales" value={formatCurrency(today.netSales)} tone="bg-emerald-100 text-emerald-700"
          sub={`${today.invoices} invoice${today.invoices === 1 ? '' : 's'}${today.refunds > 0 ? ` · ${formatCurrency(today.refunds)} refunded` : ''}`} to="/sales" />
        {isAdmin && <StatCard icon={Truck} label="Today's purchases" value={formatCurrency(today.purchases)} tone="bg-blue-100 text-blue-700" to="/purchases" />}
        {isAdmin && <StatCard icon={TrendingUp} label="Today's profit" value={formatCurrency(today.profit)} tone={today.profit < 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'} sub="After returns, excluding GST" />}
      </div>

      {/* Alerts */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/stock/alerts" className="card flex items-center gap-4 border-l-4 border-l-orange-500 transition hover:shadow-md">
          <div className="rounded-xl bg-orange-100 p-3 text-orange-600"><AlertTriangle size={24} /></div>
          <div><div className="text-sm text-slate-500">Low stock</div><div className="text-3xl font-semibold text-orange-600">{stock.lowStock}</div></div>
        </Link>
        <Link to="/stock/alerts" className="card flex items-center gap-4 border-l-4 border-l-red-600 transition hover:shadow-md">
          <div className="rounded-xl bg-red-100 p-3 text-red-600"><PackageX size={24} /></div>
          <div><div className="text-sm text-slate-500">Out of stock</div><div className="text-3xl font-semibold text-red-600">{stock.outOfStock}</div></div>
        </Link>
      </div>

      {/* Chart */}
      <div className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">Sales {isAdmin ? 'and profit' : ''} <span className="text-sm font-normal text-slate-500">(after returns)</span></h2>
          <div className="flex gap-1">
            {[['monthly', 'Last 12 months'], ['daily', 'Last 14 days']].map(([v, l]) => (
              <button key={v} onClick={() => setView(v)} className={`rounded-lg px-3 py-1.5 text-sm ${view === v ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{l}</button>
            ))}
          </div>
        </div>
        {!hasSales ? <p className="py-16 text-center text-sm text-slate-500">No sales in this period yet. Make a sale and it will appear here.</p> : (
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <ComposedChart data={series} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} interval="preserveStartEnd" />
                <YAxis tickFormatter={compact} tick={{ fontSize: 12 }} width={56} />
                <Tooltip formatter={(v, n) => [formatCurrency(v), n]} />
                <Legend />
                <Bar dataKey="sales" name="Sales" fill="#1e2a47" radius={[4, 4, 0, 0]} />
                {isAdmin && <Line type="monotone" dataKey="profit" name="Profit" stroke="#16a34a" strokeWidth={2} dot={{ r: 3 }} />}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* This month */}
      <div className="card">
        <h2 className="mb-3 font-medium">This month</h2>
        <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-5">
          <div><div className="text-slate-500">Net sales</div><div className="text-lg font-semibold">{formatCurrency(month.netSales)}</div><div className="text-xs text-slate-500">{month.invoices} invoices</div></div>
          {isAdmin && (<>
            <div><div className="text-slate-500">Profit</div><div className="text-lg font-semibold text-emerald-700">{formatCurrency(month.profit)}</div></div>
            <div><div className="text-slate-500">Purchases</div><div className="text-lg font-semibold">{formatCurrency(month.purchases)}</div></div>
            <div><div className="text-slate-500">Expenses</div><div className="text-lg font-semibold">{formatCurrency(month.expenses)}</div></div>
            <div><div className="text-slate-500">Profit after expenses</div><div className={`text-lg font-semibold ${month.profit - month.expenses < 0 ? 'text-red-600' : ''}`}>{formatCurrency(month.profit - month.expenses)}</div></div>
          </>)}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Top sellers */}
        <div className="card">
          <h2 className="mb-3 flex items-center gap-2 font-medium"><Trophy size={18} className="text-amber-500" /> Top selling products <span className="text-sm font-normal text-slate-500">(last 30 days)</span></h2>
          {topProducts.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No sales in the last 30 days.</p> : (
            <ol className="space-y-3">
              {topProducts.map((p, i) => (
                <li key={p.product}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate"><b className="mr-2 text-slate-400">{i + 1}</b>{p.name}</span>
                    <span className="shrink-0 text-slate-500"><b className="text-slate-800">{p.units}</b> sold · {formatCurrency(p.revenue)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-navy-800" style={{ width: `${(p.units / maxUnits) * 100}%` }} /></div>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Recent */}
        <div className="card">
          <h2 className="mb-3 font-medium">Recent transactions</h2>
          {recent.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Nothing yet.</p> : (
            <ul className="divide-y divide-slate-100">
              {recent.map((r) => {
                const t = RECENT[r.type];
                return (
                  <li key={`${r.type}-${r.id}`}>
                    <Link to={t.to(r)} className="flex items-center gap-3 py-2.5 hover:bg-slate-50">
                      <span className={`rounded-lg p-2 ${t.cls}`}><t.Icon size={16} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{r.label || '-'} <span className="font-normal capitalize text-slate-400">· {r.ref}</span></span>
                        <span className="block text-xs text-slate-500">{t.label} · {timeAgo(r.date)}</span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold">{formatCurrency(r.amount)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
