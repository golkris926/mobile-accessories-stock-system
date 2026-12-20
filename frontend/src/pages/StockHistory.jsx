import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import api from '../api/axios';
import { getErrorMessage } from '../utils/getErrorMessage';
import ProductPicker from '../components/ProductPicker';
import Pagination from '../components/ui/Pagination';
import { inputCls } from '../components/StockFormShell';

const TYPE_STYLE = { IN: 'bg-emerald-100 text-emerald-700', OUT: 'bg-red-100 text-red-700', ADJUSTMENT: 'bg-blue-100 text-blue-700' };
const startOfDay = (d) => new Date(`${d}T00:00:00`).toISOString();
const endOfDay = (d) => new Date(`${d}T23:59:59.999`).toISOString();

export default function StockHistory() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [product, setProduct] = useState(null);
  const [filters, setFilters] = useState({ type: '', reasonCode: '', from: '', to: '' });

  useEffect(() => { setPage(1); }, [product, filters]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = { page, limit: 15 };
      if (product) params.product = product._id;
      if (filters.type) params.type = filters.type;
      if (filters.reasonCode) params.reasonCode = filters.reasonCode;
      if (filters.from) params.from = startOfDay(filters.from);
      if (filters.to) params.to = endOfDay(filters.to);
      const res = await api.get('/stock/movements', { params });
      setRows(res.data.data); setPagination(res.data.pagination);
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }, [page, product, filters]);

  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Stock Movement History</h1>

      <div className="card !p-0">
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2"><ProductPicker value={product} onChange={setProduct} /></div>
          <select className={inputCls} value={filters.type} onChange={set('type')} aria-label="Type">
            <option value="">All types</option><option value="IN">Stock In</option><option value="OUT">Stock Out</option><option value="ADJUSTMENT">Adjustment</option>
          </select>
          <input type="date" className={inputCls} value={filters.from} max={filters.to || undefined} onChange={set('from')} aria-label="From date" />
          <input type="date" className={inputCls} value={filters.to} min={filters.from || undefined} onChange={set('to')} aria-label="To date" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date & time</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Previous</th><th className="px-4 py-3 text-right">Change</th><th className="px-4 py-3 text-right">Updated</th>
                <th className="px-4 py-3">Reason</th><th className="px-4 py-3">User</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={8} className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></td></tr>}
              {!loading && error && <tr><td colSpan={8} className="py-10 text-center text-red-600">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={8} className="py-10 text-center text-slate-500">No stock movements found.</td></tr>}
              {!loading && rows.map((m) => (
                <tr key={m._id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-2.5">{new Date(m.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="px-4 py-2.5"><div className="font-medium">{m.product?.name || 'Deleted product'}</div><div className="text-xs text-slate-500">{m.product?.sku}</div></td>
                  <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${TYPE_STYLE[m.type]}`}>{m.type}</span></td>
                  <td className="px-4 py-2.5 text-right">{m.previousQty}</td>
                  <td className={`px-4 py-2.5 text-right font-semibold ${m.quantityChanged > 0 ? 'text-emerald-600' : 'text-red-600'}`}>{m.quantityChanged > 0 ? `+${m.quantityChanged}` : m.quantityChanged}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{m.updatedQty}</td>
                  <td className="px-4 py-2.5">{m.reason}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{m.user?.name || '-'}</td>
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
