import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Loader2 } from 'lucide-react';
import api from '../api/axios';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency, formatDate } from '../utils/format';
import Pagination from '../components/ui/Pagination';
import { inputCls } from '../components/StockFormShell';

const TABS = [{ v: '', l: 'All returns' }, { v: 'customer', l: 'Customer returns' }, { v: 'supplier', l: 'Supplier returns' }];

export default function Returns() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const debounced = useDebounce(search);

  useEffect(() => { setPage(1); }, [debounced, type]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/returns', { params: { page, limit: 10, search: debounced || undefined, type: type || undefined } });
      setRows(res.data.data); setPagination(res.data.pagination);
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }, [page, debounced, type]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Product Returns</h1>
        <Link to="/returns/new" className="btn-primary"><Plus size={16} /> New Return</Link>
      </div>
      <div className="card !p-0">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Return number…" className={`${inputCls} pl-9`} />
          </div>
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map((t) => <button key={t.v} onClick={() => setType(t.v)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${type === t.v ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{t.l}</button>)}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Return</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Against</th><th className="px-4 py-3 text-right">Items</th><th className="px-4 py-3 text-right">Refund / credit</th><th className="px-4 py-3 text-right">View</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></td></tr>}
              {!loading && error && <tr><td colSpan={7} className="py-10 text-center text-red-600">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-slate-500">No returns found.</td></tr>}
              {!loading && rows.map((r) => (
                <tr key={r._id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-medium">{r.returnNo}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{formatDate(r.date)}</td>
                  <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${r.type === 'customer' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>{r.type === 'customer' ? 'Customer' : 'Supplier'}</span></td>
                  <td className="px-4 py-2.5">{r.type === 'customer' ? <>{r.customerName} <span className="text-xs text-slate-500">({r.sale?.invoiceNo})</span></> : r.supplier?.name}</td>
                  <td className="px-4 py-2.5 text-right">{r.items.length}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(r.refundAmount)}</td>
                  <td className="px-4 py-2.5 text-right"><Link to={`/returns/${r._id}`} className="inline-block p-1.5 text-slate-500 hover:text-navy-700" aria-label="View return"><Eye size={16} /></Link></td>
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
