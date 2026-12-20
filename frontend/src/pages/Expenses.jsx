import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Loader2 } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency, formatDate } from '../utils/format';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Pagination from '../components/ui/Pagination';
import { inputCls, Label } from '../components/StockFormShell';

const CATEGORIES = ['rent', 'salary', 'electricity', 'transport', 'maintenance', 'marketing', 'other'];
const startOfDay = (d) => new Date(`${d}T00:00:00`).toISOString();
const endOfDay = (d) => new Date(`${d}T23:59:59.999`).toISOString();
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const blank = () => ({ title: '', category: 'other', amount: '', paymentMethod: 'cash', date: todayStr(), notes: '' });

export default function Expenses() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ category: '', from: '', to: '' });
  const debounced = useDebounce(search);
  const [form, setForm] = useState(null);   // { id?, values }
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => { setPage(1); }, [debounced, filters]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = { page, limit: 10, search: debounced || undefined, category: filters.category || undefined };
      if (filters.from) params.from = startOfDay(filters.from);
      if (filters.to) params.to = endOfDay(filters.to);
      const res = await api.get('/expenses', { params });
      setRows(res.data.data); setTotal(res.data.totalAmount); setPagination(res.data.pagination);
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }, [page, debounced, filters]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  const openEdit = (x) => { setFormError(''); setForm({ id: x._id, values: { title: x.title, category: x.category, amount: String(x.amount), paymentMethod: x.paymentMethod, date: x.date.slice(0, 10), notes: x.notes || '' } }); };

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setFormError('');
    try {
      const v = form.values;
      const body = { ...v, amount: parseFloat(v.amount), date: v.date === todayStr() ? undefined : new Date(`${v.date}T12:00:00`).toISOString() };
      if (form.id) await api.put(`/expenses/${form.id}`, { ...body, date: new Date(`${v.date}T12:00:00`).toISOString() });
      else await api.post('/expenses', body);
      toast.success(`Expense ${form.id ? 'updated' : 'added'}`); setForm(null); load();
    } catch (err) { setFormError(getErrorMessage(err)); } finally { setSaving(false); }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try { await api.delete(`/expenses/${toDelete._id}`); toast.success('Expense deleted'); setToDelete(null); if (rows.length === 1 && page > 1) setPage(page - 1); else load(); }
    catch (err) { toast.error(getErrorMessage(err)); setToDelete(null); } finally { setDeleting(false); }
  };

  const fv = (k) => (e) => setForm({ ...form, values: { ...form.values, [k]: e.target.value } });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Expenses</h1>
        <button onClick={() => { setFormError(''); setForm({ values: blank() }); }} className="btn-primary"><Plus size={16} /> Add Expense</button>
      </div>

      <div className="card flex items-center justify-between border-l-4 border-l-navy-800">
        <div><div className="text-sm text-slate-500">Total expenses{filters.category || filters.from || filters.to || search ? ' (filtered)' : ''}</div><div className="text-3xl font-semibold">{formatCurrency(total)}</div></div>
      </div>

      <div className="card !p-0">
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative"><Search size={16} className="absolute left-3 top-2.5 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title…" className={`${inputCls} pl-9`} /></div>
          <select className={inputCls} value={filters.category} onChange={set('category')} aria-label="Category"><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c[0].toUpperCase() + c.slice(1)}</option>)}</select>
          <input type="date" className={inputCls} value={filters.from} max={filters.to || undefined} onChange={set('from')} aria-label="From date" />
          <input type="date" className={inputCls} value={filters.to} min={filters.from || undefined} onChange={set('to')} aria-label="To date" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Paid by</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Added by</th>{isAdmin && <th className="px-4 py-3 text-right">Actions</th>}</tr></thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></td></tr>}
              {!loading && error && <tr><td colSpan={7} className="py-10 text-center text-red-600">{error}</td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-slate-500">No expenses found.</td></tr>}
              {!loading && rows.map((x) => (
                <tr key={x._id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-2.5">{formatDate(x.date)}</td>
                  <td className="px-4 py-2.5"><div className="font-medium">{x.title}</div>{x.notes && <div className="text-xs text-slate-500">{x.notes}</div>}</td>
                  <td className="px-4 py-2.5 capitalize">{x.category}</td>
                  <td className="px-4 py-2.5 uppercase">{x.paymentMethod}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(x.amount)}</td>
                  <td className="px-4 py-2.5">{x.createdBy?.name || '-'}</td>
                  {isAdmin && <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <button onClick={() => openEdit(x)} className="p-1.5 text-slate-500 hover:text-navy-700" aria-label="Edit"><Pencil size={16} /></button>
                    <button onClick={() => setToDelete(x)} className="p-1.5 text-slate-500 hover:text-red-600" aria-label="Delete"><Trash2 size={16} /></button>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination pagination={pagination} onPage={setPage} />
      </div>

      {form && (
        <Modal title={form.id ? 'Edit expense' : 'Add expense'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-4">
            {formError && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</div>}
            <div><Label required>Title</Label><input required className={inputCls} maxLength={150} value={form.values.title} onChange={fv('title')} placeholder="e.g. January shop rent" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label required>Amount ₹</Label><input required type="number" min="0.01" step="0.01" className={inputCls} value={form.values.amount} onChange={fv('amount')} /></div>
              <div><Label required>Date</Label><input required type="date" max={todayStr()} className={inputCls} value={form.values.date} onChange={fv('date')} /></div>
              <div><Label>Category</Label><select className={inputCls} value={form.values.category} onChange={fv('category')}>{CATEGORIES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</select></div>
              <div><Label>Paid by</Label><select className={inputCls} value={form.values.paymentMethod} onChange={fv('paymentMethod')}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank">Bank transfer</option><option value="other">Other</option></select></div>
            </div>
            <div><Label>Notes</Label><input className={inputCls} maxLength={500} value={form.values.notes} onChange={fv('notes')} /></div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setForm(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancel</button>
              <button disabled={saving} className="btn-primary disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />} Save</button>
            </div>
          </form>
        </Modal>
      )}
      {toDelete && <ConfirmDialog message={`Delete expense "${toDelete.title}" (${formatCurrency(toDelete.amount)})? This cannot be undone.`} busy={deleting} onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />}
    </div>
  );
}
