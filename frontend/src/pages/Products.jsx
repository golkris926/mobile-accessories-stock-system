import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, LineChart, Loader2, ArrowUpDown, ImageOff } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency, imageUrl } from '../utils/format';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Pagination from '../components/ui/Pagination';
import StockBadge from '../components/ui/StockBadge';
import PriceHistoryModal from '../components/PriceHistoryModal';

const inputCls = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20';

export default function Products() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ category: '', brand: '', stockStatus: '', isActive: '' });
  const [sort, setSort] = useState({ by: 'createdAt', order: 'desc' });
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [historyFor, setHistoryFor] = useState(null);
  const debounced = useDebounce(search);

  useEffect(() => {
    Promise.all([api.get('/categories', { params: { all: true } }), api.get('/brands', { params: { all: true } })])
      .then(([c, b]) => { setCategories(c.data.data); setBrands(b.data.data); })
      .catch(() => {});
  }, []);

  useEffect(() => { setPage(1); }, [debounced, filters]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const params = { page, limit: 10, search: debounced || undefined, sortBy: sort.by, order: sort.order };
      Object.entries(filters).forEach(([k, v]) => { if (v) params[k] = v; });
      const res = await api.get('/products', { params });
      setRows(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debounced, filters, sort]);

  useEffect(() => { load(); }, [load]);

  const toggleSort = (by) => setSort((s) => (s.by === by ? { by, order: s.order === 'asc' ? 'desc' : 'asc' } : { by, order: 'asc' }));
  const setFilter = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/products/${toDelete._id}`);
      toast.success('Product deleted');
      setToDelete(null);
      if (rows.length === 1 && page > 1) setPage(page - 1); else load();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const SortTh = ({ by, children, className = '' }) => (
    <th className={`whitespace-nowrap px-4 py-3 ${className}`}>
      <button onClick={() => toggleSort(by)} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">{children}<ArrowUpDown size={12} /></button>
    </th>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">All Products</h1>
        <Link to="/products/new" className="btn-primary"><Plus size={16} /> Add Product</Link>
      </div>

      <div className="card !p-0">
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or SKU…" className={`${inputCls} pl-9`} />
          </div>
          <select className={inputCls} value={filters.category} onChange={setFilter('category')} aria-label="Category">
            <option value="">All categories</option>{categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <select className={inputCls} value={filters.brand} onChange={setFilter('brand')} aria-label="Brand">
            <option value="">All brands</option>{brands.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
          <select className={inputCls} value={filters.stockStatus} onChange={setFilter('stockStatus')} aria-label="Stock status">
            <option value="">Any stock level</option><option value="ok">In stock</option><option value="low">Low stock</option><option value="out">Out of stock</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Image</th>
                <SortTh by="name">Product</SortTh>
                <th className="px-4 py-3">Category / Brand</th>
                <SortTh by="purchasePrice" className="text-right">Cost</SortTh>
                <SortTh by="sellingPrice" className="text-right">Price</SortTh>
                <SortTh by="currentStock">Stock</SortTh>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></td></tr>}
              {!loading && loadError && <tr><td colSpan={7} className="py-10 text-center text-red-600">{loadError}</td></tr>}
              {!loading && !loadError && rows.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-slate-500">No products found.</td></tr>}
              {!loading && rows.map((p) => (
                <tr key={p._id} className={`border-t border-slate-100 hover:bg-slate-50 ${p.isActive ? '' : 'opacity-60'}`}>
                  <td className="px-4 py-2">
                    {p.image ? <img src={imageUrl(p.image)} alt="" className="h-11 w-11 rounded-lg border border-slate-200 object-cover" />
                      : <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-400"><ImageOff size={18} /></div>}
                  </td>
                  <td className="px-4 py-2">
                    <div className="font-medium">{p.name}{!p.isActive && <span className="ml-2 text-xs text-slate-500">(inactive)</span>}</div>
                    <div className="text-xs text-slate-500">{p.sku}</div>
                  </td>
                  <td className="px-4 py-2"><div>{p.category?.name || '-'}</div><div className="text-xs text-slate-500">{p.brand?.name || '-'}</div></td>
                  <td className="px-4 py-2 text-right">{formatCurrency(p.purchasePrice)}</td>
                  <td className="px-4 py-2 text-right"><div>{formatCurrency(p.sellingPrice)}</div><div className="text-xs text-slate-400 line-through">{formatCurrency(p.mrp)}</div></td>
                  <td className="px-4 py-2"><StockBadge status={p.stockStatus} quantity={p.currentStock} /></td>
                  <td className="whitespace-nowrap px-4 py-2 text-right">
                    <button onClick={() => setHistoryFor(p)} className="p-1.5 text-slate-500 hover:text-navy-700" title="Price history" aria-label="Price history"><LineChart size={16} /></button>
                    <Link to={`/products/${p._id}/edit`} className="inline-block p-1.5 text-slate-500 hover:text-navy-700" title="Edit" aria-label="Edit"><Pencil size={16} /></Link>
                    {isAdmin && <button onClick={() => setToDelete(p)} className="p-1.5 text-slate-500 hover:text-red-600" title="Delete" aria-label="Delete"><Trash2 size={16} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination pagination={pagination} onPage={setPage} />
      </div>

      {toDelete && <ConfirmDialog message={`Delete "${toDelete.name}"? This cannot be undone.`} busy={deleting} onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />}
      {historyFor && <PriceHistoryModal product={historyFor} onClose={() => setHistoryFor(null)} />}
    </div>
  );
}
