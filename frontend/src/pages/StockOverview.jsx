import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Loader2, Boxes, IndianRupee, PackageCheck, AlertTriangle, PackageX, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import api from '../api/axios';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency } from '../utils/format';
import Pagination from '../components/ui/Pagination';
import StockBadge from '../components/ui/StockBadge';
import { inputCls } from '../components/StockFormShell';

const TABS = [{ v: '', l: 'All' }, { v: 'ok', l: 'In stock' }, { v: 'low', l: 'Low stock' }, { v: 'out', l: 'Out of stock' }];

function Card({ icon: Icon, label, value, tone = 'text-navy-800 bg-slate-100' }) {
  return (
    <div className="card flex items-center gap-3">
      <div className={`rounded-lg p-2.5 ${tone}`}><Icon size={20} /></div>
      <div><div className="text-xs text-slate-500">{label}</div><div className="text-lg font-semibold">{value}</div></div>
    </div>
  );
}

export default function StockOverview() {
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('');
  const debounced = useDebounce(search);

  useEffect(() => { api.get('/stock/summary').then((r) => setSummary(r.data.data)).catch(() => {}); }, []);
  useEffect(() => { setPage(1); }, [debounced, tab]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/products', { params: { page, limit: 10, search: debounced || undefined, stockStatus: tab || undefined, sortBy: 'currentStock', order: 'asc' } });
      setRows(res.data.data); setPagination(res.data.pagination);
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }, [page, debounced, tab]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Stock Overview</h1>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card icon={Boxes} label="Total units in stock" value={summary ? summary.totalUnits.toLocaleString('en-IN') : '…'} />
        <Card icon={IndianRupee} label="Inventory value (cost)" value={summary ? formatCurrency(summary.costValue) : '…'} />
        <Card icon={IndianRupee} label="Retail value (selling price)" value={summary ? formatCurrency(summary.retailValue) : '…'} />
        <Card icon={PackageCheck} label="Products" value={summary ? summary.totalProducts : '…'} />
        <Card icon={PackageCheck} label="In stock" value={summary ? summary.inStock : '…'} tone="text-emerald-700 bg-emerald-100" />
        <Card icon={AlertTriangle} label="Low stock" value={summary ? summary.lowStock : '…'} tone="text-orange-700 bg-orange-100" />
        <Card icon={PackageX} label="Out of stock" value={summary ? summary.outOfStock : '…'} tone="text-red-700 bg-red-100" />
      </div>

      <div className="card !p-0">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or SKU…" className={`${inputCls} pl-9`} />
          </div>
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map((t) => (
              <button key={t.v} onClick={() => setTab(t.v)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${tab === t.v ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{t.l}</button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Stock</th><th className="px-4 py-3 text-right">Min level</th><th className="px-4 py-3 text-right">Stock value</th><th className="px-4 py-3 text-right">Quick actions</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6} className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></td></tr>}
              {!loading && error && <tr><td colSpan={6} className="py-10 text-center text-red-600">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-slate-500">No products found.</td></tr>}
              {!loading && rows.map((p) => (
                <tr key={p._id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-2.5"><div className="font-medium">{p.name}</div><div className="text-xs text-slate-500">{p.sku}</div></td>
                  <td className="px-4 py-2.5">{p.category?.name || '-'}</td>
                  <td className="px-4 py-2.5"><StockBadge status={p.stockStatus} quantity={p.currentStock} /></td>
                  <td className="px-4 py-2.5 text-right">{p.minStockLevel}</td>
                  <td className="px-4 py-2.5 text-right">{formatCurrency(p.currentStock * p.purchasePrice)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <Link to={`/stock/in?product=${p._id}`} className="mr-1 inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"><ArrowDownToLine size={13} /> In</Link>
                    <Link to={`/stock/out?product=${p._id}`} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"><ArrowUpFromLine size={13} /> Out</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination pagination={pagination} onPage={setPage} />
      </div>
    </div>
  );
}
