import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Loader2 } from 'lucide-react';
import api from '../api/axios';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency, formatDate } from '../utils/format';
import Pagination from '../components/ui/Pagination';
import PaymentBadge from '../components/ui/PaymentBadge';
import { inputCls } from '../components/StockFormShell';

const startOfDay = (d) => new Date(`${d}T00:00:00`).toISOString();
const endOfDay = (d) => new Date(`${d}T23:59:59.999`).toISOString();

export default function Purchases() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ supplier: '', status: '', from: '', to: '' });
  const [suppliers, setSuppliers] = useState([]);
  const debounced = useDebounce(search);

  useEffect(() => { api.get('/suppliers', { params: { all: true } }).then((r) => setSuppliers(r.data.data)).catch(() => {}); }, []);
  useEffect(() => { setPage(1); }, [debounced, filters]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = { page, limit: 10, search: debounced || undefined };
      if (filters.supplier) params.supplier = filters.supplier;
      if (filters.status) params.status = filters.status;
      if (filters.from) params.from = startOfDay(filters.from);
      if (filters.to) params.to = endOfDay(filters.to);
      const res = await api.get('/purchases', { params });
      setRows(res.data.data); setPagination(res.data.pagination);
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }, [page, debounced, filters]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Purchases</h1>
        <Link to="/purchases/new" className="btn-primary"><Plus size={16} /> New Purchase</Link>
      </div>

      <div className="card !p-0">
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Invoice number…" className={`${inputCls} pl-9`} />
          </div>
          <select className={inputCls} value={filters.supplier} onChange={set('supplier')} aria-label="Supplier"><option value="">All suppliers</option>{suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select>
          <select className={inputCls} value={filters.status} onChange={set('status')} aria-label="Payment status">
            <option value="">All statuses</option><option value="unpaid">Unpaid</option><option value="partial">Partly paid</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option>
          </select>
          <input type="date" className={inputCls} value={filters.from} max={filters.to || undefined} onChange={set('from')} aria-label="From date" />
          <input type="date" className={inputCls} value={filters.to} min={filters.from || undefined} onChange={set('to')} aria-label="To date" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Supplier</th><th className="px-4 py-3 text-right">Items</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Due</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">View</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={8} className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></td></tr>}
              {!loading && error && <tr><td colSpan={8} className="py-10 text-center text-red-600">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={8} className="py-10 text-center text-slate-500">No purchases found.</td></tr>}
              {!loading && rows.map((p) => (
                <tr key={p._id} className={`border-t border-slate-100 hover:bg-slate-50 ${p.status === 'cancelled' ? 'text-slate-400' : ''}`}>
                  <td className="px-4 py-2.5"><div className="font-medium">{p.invoiceNo}</div>{p.supplierInvoiceNo && <div className="text-xs text-slate-500">Supplier ref: {p.supplierInvoiceNo}</div>}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{formatDate(p.date)}</td>
                  <td className="px-4 py-2.5">{p.supplier?.name || '-'}</td>
                  <td className="px-4 py-2.5 text-right">{p.items.length}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(p.totalAmount)}</td>
                  <td className="px-4 py-2.5 text-right">{p.status === 'cancelled' ? '-' : formatCurrency(p.dueAmount)}</td>
                  <td className="px-4 py-2.5"><PaymentBadge status={p.paymentStatus} /></td>
                  <td className="px-4 py-2.5 text-right"><Link to={`/purchases/${p._id}`} className="inline-block p-1.5 text-slate-500 hover:text-navy-700" aria-label="View purchase"><Eye size={16} /></Link></td>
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
