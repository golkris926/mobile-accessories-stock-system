import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, History, Loader2, ArrowUpDown } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from './ui/Toast';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/getErrorMessage';
import Modal from './ui/Modal';
import ConfirmDialog from './ui/ConfirmDialog';
import Pagination from './ui/Pagination';
import StatusBadge from './ui/StatusBadge';
import HistoryModal from './HistoryModal';

/**
 * Reusable list + create/edit/delete page.
 *  endpoint   '/categories'
 *  fields     [{ name, label, type, required, placeholder }]
 *  columns    [{ key, label, render? }]
 *  writeRoles roles allowed to add/edit (delete is always admin only)
 *  hasHistory show a transaction-history button (customers/suppliers)
 */
export default function CrudPage({ title, singular, endpoint, fields, columns, writeRoles = ['admin'], hasHistory = false }) {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const canWrite = writeRoles.includes(user.role);

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState({ by: 'name', order: 'asc' });
  const debounced = useDebounce(search);

  const [form, setForm] = useState(null);      // { id?, values }
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [historyFor, setHistoryFor] = useState(null);

  useEffect(() => { setPage(1); }, [debounced, status]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get(endpoint, { params: { page, limit: 10, search: debounced || undefined, isActive: status || undefined, sortBy: sort.by, order: sort.order } });
      setRows(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [endpoint, page, debounced, status, sort]);

  useEffect(() => { load(); }, [load]);

  const blank = () => Object.fromEntries(fields.map((f) => [f.name, '']));
  const openAdd = () => { setFormError(''); setForm({ values: { ...blank(), isActive: true } }); };
  const openEdit = (row) => {
    setFormError('');
    setForm({ id: row._id, values: { ...blank(), ...Object.fromEntries(fields.map((f) => [f.name, row[f.name] ?? ''])), isActive: row.isActive } });
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (form.id) await api.put(`${endpoint}/${form.id}`, form.values);
      else await api.post(endpoint, form.values);
      toast.success(`${singular} ${form.id ? 'updated' : 'added'}`);
      setForm(null);
      load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`${endpoint}/${toDelete._id}`);
      toast.success(`${singular} deleted`);
      setToDelete(null);
      if (rows.length === 1 && page > 1) setPage(page - 1); else load();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const toggleSort = (key) =>
    setSort((s) => (s.by === key ? { by: key, order: s.order === 'asc' ? 'desc' : 'asc' } : { by: key, order: 'asc' }));

  const inputCls = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20';
  const sortable = ['name', 'phone', 'email'];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {canWrite && <button onClick={openAdd} className="btn-primary"><Plus size={16} /> Add {singular}</button>}
      </div>

      <div className="card !p-0">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${title.toLowerCase()}…`} className={`${inputCls} pl-9`} />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputCls} sm:w-40`} aria-label="Filter by status">
            <option value="">All status</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className="whitespace-nowrap px-4 py-3">
                    {sortable.includes(c.key) ? (
                      <button onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">{c.label}<ArrowUpDown size={12} /></button>
                    ) : c.label}
                  </th>
                ))}
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={columns.length + 2} className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></td></tr>}
              {!loading && loadError && <tr><td colSpan={columns.length + 2} className="py-10 text-center text-red-600">{loadError}</td></tr>}
              {!loading && !loadError && rows.length === 0 && <tr><td colSpan={columns.length + 2} className="py-10 text-center text-slate-500">No {title.toLowerCase()} found.</td></tr>}
              {!loading && rows.map((row) => (
                <tr key={row._id} className="border-t border-slate-100 hover:bg-slate-50">
                  {columns.map((c) => <td key={c.key} className="px-4 py-3">{c.render ? c.render(row) : row[c.key] || '-'}</td>)}
                  <td className="px-4 py-3"><StatusBadge active={row.isActive} /></td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {hasHistory && <button onClick={() => setHistoryFor(row)} className="p-1.5 text-slate-500 hover:text-navy-700" title="Transaction history" aria-label="History"><History size={16} /></button>}
                    {canWrite && <button onClick={() => openEdit(row)} className="p-1.5 text-slate-500 hover:text-navy-700" title="Edit" aria-label="Edit"><Pencil size={16} /></button>}
                    {isAdmin && <button onClick={() => setToDelete(row)} className="p-1.5 text-slate-500 hover:text-red-600" title="Delete" aria-label="Delete"><Trash2 size={16} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination pagination={pagination} onPage={setPage} />
      </div>

      {form && (
        <Modal title={`${form.id ? 'Edit' : 'Add'} ${singular}`} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-4">
            {formError && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</div>}
            {fields.map((f) => (
              <div key={f.name}>
                <label className="mb-1 block text-sm font-medium">{f.label}{f.required && <span className="text-red-500"> *</span>}</label>
                {f.type === 'textarea' ? (
                  <textarea rows={3} className={inputCls} value={form.values[f.name]} placeholder={f.placeholder} onChange={(e) => setForm({ ...form, values: { ...form.values, [f.name]: e.target.value } })} />
                ) : (
                  <input type={f.type || 'text'} required={f.required} className={inputCls} value={form.values[f.name]} placeholder={f.placeholder} onChange={(e) => setForm({ ...form, values: { ...form.values, [f.name]: e.target.value } })} />
                )}
              </div>
            ))}
            {form.id && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.values.isActive} onChange={(e) => setForm({ ...form, values: { ...form.values, isActive: e.target.checked } })} /> Active
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setForm(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancel</button>
              <button disabled={saving} className="btn-primary disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />} Save</button>
            </div>
          </form>
        </Modal>
      )}

      {toDelete && <ConfirmDialog message={`Delete "${toDelete.name}"? This cannot be undone.`} busy={deleting} onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />}
      {historyFor && <HistoryModal endpoint={endpoint} record={historyFor} onClose={() => setHistoryFor(null)} />}
    </div>
  );
}
