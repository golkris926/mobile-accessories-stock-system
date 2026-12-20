import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Loader2, ArrowDownToLine, RefreshCw } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useAlerts } from '../context/AlertsContext';
import { useToast } from '../components/ui/Toast';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/getErrorMessage';
import Pagination from '../components/ui/Pagination';
import StockBadge from '../components/ui/StockBadge';
import { inputCls } from '../components/StockFormShell';

export default function LowStockAlerts() {
  const { isAdmin } = useAuth();
  const { refresh: refreshBadges } = useAlerts();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({ low: 0, out: 0, total: 0 });
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [rescanning, setRescanning] = useState(false);
  const debounced = useDebounce(search);

  useEffect(() => { setPage(1); }, [debounced, status]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/stock/alerts', { params: { page, limit: 10, search: debounced || undefined, status: status || undefined } });
      setRows(res.data.data); setCounts(res.data.counts); setPagination(res.data.pagination);
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }, [page, debounced, status]);
  useEffect(() => { load(); }, [load]);

  const rescan = async () => {
    setRescanning(true);
    try {
      const res = await api.post('/notifications/refresh');
      toast.success(res.data.message);
      refreshBadges(); load();
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setRescanning(false); }
  };

  const tabs = [{ v: '', l: `All (${counts.total})` }, { v: 'out', l: `Out of stock (${counts.out})` }, { v: 'low', l: `Low stock (${counts.low})` }];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Low Stock Alerts</h1>
        {isAdmin && <button onClick={rescan} disabled={rescanning} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={15} className={rescanning ? 'animate-spin' : ''} /> Re-scan all products</button>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card border-l-4 border-l-red-600"><div className="text-sm text-slate-500">Out of stock</div><div className="text-3xl font-semibold text-red-600">{counts.out}</div></div>
        <div className="card border-l-4 border-l-orange-500"><div className="text-sm text-slate-500">Low stock (at or below minimum)</div><div className="text-3xl font-semibold text-orange-600">{counts.low}</div></div>
      </div>

      <div className="card !p-0">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or SKU…" className={`${inputCls} pl-9`} />
          </div>
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map((t) => <button key={t.v} onClick={() => setStatus(t.v)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${status === t.v ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{t.l}</button>)}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Supplier</th><th className="px-4 py-3">Stock</th><th className="px-4 py-3 text-right">Minimum</th><th className="px-4 py-3 text-right">Suggested order</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></td></tr>}
              {!loading && error && <tr><td colSpan={7} className="py-10 text-center text-red-600">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-emerald-700">All good! No products need restocking.</td></tr>}
              {!loading && rows.map((p) => (
                <tr key={p._id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-2.5"><div className="font-medium">{p.name}</div><div className="text-xs text-slate-500">{p.sku}</div></td>
                  <td className="px-4 py-2.5">{p.category?.name || '-'}</td>
                  <td className="px-4 py-2.5"><div>{p.supplier?.name || '-'}</div>{p.supplier?.phone && <div className="text-xs text-slate-500">{p.supplier.phone}</div>}</td>
                  <td className="px-4 py-2.5"><StockBadge status={p.stockStatus} quantity={p.currentStock} /></td>
                  <td className="px-4 py-2.5 text-right">{p.minStockLevel}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{p.suggestedOrder}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right"><Link to={`/stock/in?product=${p._id}`} className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-navy-700"><ArrowDownToLine size={13} /> Restock</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination pagination={pagination} onPage={setPage} />
      </div>
      <p className="text-xs text-slate-500">Suggested order tops the product up to twice its minimum level.</p>
    </div>
  );
}
