import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, FileDown, Loader2 } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/getErrorMessage';
import { downloadInvoice } from '../utils/downloadInvoice';
import { formatCurrency } from '../utils/format';
import Pagination from '../components/ui/Pagination';
import SaleStatusBadge from '../components/ui/SaleStatusBadge';
import { inputCls } from '../components/StockFormShell';

const startOfDay = (d) => new Date(`${d}T00:00:00`).toISOString();
const endOfDay = (d) => new Date(`${d}T23:59:59.999`).toISOString();

export default function Sales() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ paymentMethod: '', status: '', from: '', to: '' });
  const debounced = useDebounce(search);

  useEffect(() => { setPage(1); }, [debounced, filters]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = { page, limit: 10, search: debounced || undefined };
      if (filters.paymentMethod) params.paymentMethod = filters.paymentMethod;
      if (filters.status) params.status = filters.status;
      if (filters.from) params.from = startOfDay(filters.from);
      if (filters.to) params.to = endOfDay(filters.to);
      const res = await api.get('/sales', { params });
      setRows(res.data.data); setPagination(res.data.pagination);
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }, [page, debounced, filters]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  const pdf = async (s) => { try { await downloadInvoice(s._id, s.invoiceNo); } catch { toast.error('Could not download the invoice'); } };
  const cols = isAdmin ? 9 : 8;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Sales</h1>
        <Link to="/sales/new" className="btn-primary"><Plus size={16} /> New Sale</Link>
      </div>

      <div className="card !p-0">
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Invoice or customer…" className={`${inputCls} pl-9`} />
          </div>
          <select className={inputCls} value={filters.paymentMethod} onChange={set('paymentMethod')} aria-label="Payment method">
            <option value="">All payment methods</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="other">Other</option>
          </select>
          <select className={inputCls} value={filters.status} onChange={set('status')} aria-label="Status">
            <option value="">All statuses</option><option value="completed">Completed</option><option value="partially_returned">Part returned</option><option value="returned">Returned</option><option value="cancelled">Cancelled</option>
          </select>
          <input type="date" className={inputCls} value={filters.from} max={filters.to || undefined} onChange={set('from')} aria-label="From date" />
          <input type="date" className={inputCls} value={filters.to} min={filters.from || undefined} onChange={set('to')} aria-label="To date" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3 text-right">Items</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3 text-right">Total</th>{isAdmin && <th className="px-4 py-3 text-right">Profit</th>}<th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={cols} className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></td></tr>}
              {!loading && error && <tr><td colSpan={cols} className="py-10 text-center text-red-600">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={cols} className="py-10 text-center text-slate-500">No sales found.</td></tr>}
              {!loading && rows.map((s) => (
                <tr key={s._id} className={`border-t border-slate-100 hover:bg-slate-50 ${s.status === 'cancelled' ? 'text-slate-400' : ''}`}>
                  <td className="px-4 py-2.5 font-medium">{s.invoiceNo}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{new Date(s.date).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="px-4 py-2.5">{s.customerName}</td>
                  <td className="px-4 py-2.5 text-right">{s.items.length}</td>
                  <td className="px-4 py-2.5 uppercase">{s.paymentMethod}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(s.totalAmount)}</td>
                  {isAdmin && <td className="px-4 py-2.5 text-right text-emerald-700">{s.status === 'cancelled' ? '-' : formatCurrency(s.profit)}</td>}
                  <td className="px-4 py-2.5"><SaleStatusBadge status={s.status} /></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <Link to={`/sales/${s._id}`} className="inline-block p-1.5 text-slate-500 hover:text-navy-700" aria-label="View sale" title="View"><Eye size={16} /></Link>
                    <button onClick={() => pdf(s)} className="p-1.5 text-slate-500 hover:text-navy-700" aria-label="Download invoice" title="Download PDF"><FileDown size={16} /></button>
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
