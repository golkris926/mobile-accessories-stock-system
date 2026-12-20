import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Loader2, Upload, ArrowLeft, AlertTriangle } from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency, imageUrl } from '../utils/format';

const EMPTY = {
  name: '', sku: '', category: '', brand: '', supplier: '', purchasePrice: '', sellingPrice: '', mrp: '',
  discount: '0', gstPercent: '18', currentStock: '0', minStockLevel: '5', description: '', isActive: true,
};
const inputCls = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20 disabled:bg-slate-100';

function Field({ label, required, hint, children }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}{required && <span className="text-red-500"> *</span>}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

// Used for both /products/new and /products/:id/edit
export default function ProductForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const toast = useToast();

  const [values, setValues] = useState(EMPTY);
  const [lists, setLists] = useState({ categories: [], brands: [], suppliers: [] });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const get = (url) => api.get(url, { params: { all: true } }).then((r) => r.data.data);
    Promise.all([get('/categories'), get('/brands'), get('/suppliers')])
      .then(([categories, brands, suppliers]) => setLists({ categories, brands, suppliers }))
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/products/${id}`)
      .then((res) => {
        const p = res.data.data;
        setValues({
          name: p.name, sku: p.sku, category: p.category?._id || '', brand: p.brand?._id || '', supplier: p.supplier?._id || '',
          purchasePrice: p.purchasePrice, sellingPrice: p.sellingPrice, mrp: p.mrp, discount: p.discount, gstPercent: p.gstPercent,
          currentStock: p.currentStock, minStockLevel: p.minStockLevel, description: p.description || '', isActive: p.isActive,
        });
        setPreview(imageUrl(p.image));
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const set = (k) => (e) => setValues({ ...values, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const onFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) return setError('Only JPG, PNG or WebP images are allowed');
    if (f.size > 2 * 1024 * 1024) return setError('Image must be 2 MB or smaller');
    setError('');
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  // Live profit preview: discount is taken off the selling price; GST is collected for the government, not profit
  const calc = useMemo(() => {
    const sell = parseFloat(values.sellingPrice) || 0;
    const cost = parseFloat(values.purchasePrice) || 0;
    const net = sell * (1 - (parseFloat(values.discount) || 0) / 100);
    const profit = net - cost;
    return { net, profit, margin: net > 0 ? (profit / net) * 100 : 0 };
  }, [values.sellingPrice, values.purchasePrice, values.discount]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (parseFloat(values.sellingPrice) > parseFloat(values.mrp)) return setError('Selling price cannot be higher than MRP');
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(values).forEach(([k, v]) => {
        if (isEdit && k === 'currentStock') return; // stock changes go through Stock In / Out / Adjustment
        fd.append(k, v);
      });
      if (file) fd.append('image', file);
      if (isEdit) await api.put(`/products/${id}`, fd);
      else await api.post('/products', fd);
      toast.success(`Product ${isEdit ? 'updated' : 'added'}`);
      navigate('/products');
    } catch (err) {
      setError(getErrorMessage(err));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader2 className="mx-auto mt-20 animate-spin text-slate-400" />;

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/products" className="rounded-lg p-2 hover:bg-slate-200" aria-label="Back"><ArrowLeft size={20} /></Link>
        <h1 className="text-2xl font-semibold">{isEdit ? 'Edit Product' : 'Add Product'}</h1>
      </div>

      {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}

      <div className="card grid gap-4 md:grid-cols-2">
        <Field label="Product name" required><input required className={inputCls} value={values.name} onChange={set('name')} maxLength={150} /></Field>
        <Field label="SKU / Product code" required hint="Unique. Letters, numbers and - _ . / only"><input required className={`${inputCls} uppercase`} value={values.sku} onChange={set('sku')} maxLength={50} /></Field>
        <Field label="Category" required>
          <select required className={inputCls} value={values.category} onChange={set('category')}>
            <option value="">Select category</option>{lists.categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Brand">
          <select className={inputCls} value={values.brand} onChange={set('brand')}>
            <option value="">No brand</option>{lists.brands.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        </Field>
        <Field label="Supplier">
          <select className={inputCls} value={values.supplier} onChange={set('supplier')}>
            <option value="">No supplier</option>{lists.suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Product image" hint="JPG, PNG or WebP, up to 2 MB">
          <div className="flex items-center gap-3">
            {preview ? <img src={preview} alt="Preview" className="h-14 w-14 rounded-lg border border-slate-200 object-cover" /> : <div className="h-14 w-14 rounded-lg bg-slate-100" />}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50">
              <Upload size={16} /> {preview ? 'Change' : 'Upload'}<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
            </label>
          </div>
        </Field>
      </div>

      <div className="card grid gap-4 md:grid-cols-3">
        <h2 className="font-medium md:col-span-3">Pricing</h2>
        <Field label="Purchase price (₹)" required><input required type="number" min="0" step="0.01" className={inputCls} value={values.purchasePrice} onChange={set('purchasePrice')} /></Field>
        <Field label="Selling price (₹)" required><input required type="number" min="0" step="0.01" className={inputCls} value={values.sellingPrice} onChange={set('sellingPrice')} /></Field>
        <Field label="MRP (₹)" required><input required type="number" min="0" step="0.01" className={inputCls} value={values.mrp} onChange={set('mrp')} /></Field>
        <Field label="Discount (%)"><input type="number" min="0" max="100" step="0.01" className={inputCls} value={values.discount} onChange={set('discount')} /></Field>
        <Field label="GST (%)"><input type="number" min="0" max="100" step="0.01" className={inputCls} value={values.gstPercent} onChange={set('gstPercent')} /></Field>

        <div className="rounded-lg bg-slate-50 p-3 text-sm md:col-span-3">
          <div className="flex flex-wrap gap-x-8 gap-y-1">
            <span>Price after discount: <b>{formatCurrency(calc.net)}</b></span>
            <span className={calc.profit < 0 ? 'text-red-600' : 'text-emerald-700'}>Profit per unit: <b>{formatCurrency(calc.profit)}</b> ({calc.margin.toFixed(1)}%)</span>
          </div>
          {calc.profit < 0 && <p className="mt-2 flex items-center gap-1 text-red-600"><AlertTriangle size={14} /> You will lose money on every sale at these prices.</p>}
        </div>
      </div>

      <div className="card grid gap-4 md:grid-cols-2">
        <h2 className="font-medium md:col-span-2">Stock</h2>
        <Field label={isEdit ? 'Current stock' : 'Opening stock'} hint={isEdit ? 'To change stock use Stock In, Stock Out or Stock Adjustment so it is recorded.' : 'Recorded in stock history as "Opening stock".'}>
          <input type="number" min="0" step="1" className={inputCls} value={values.currentStock} onChange={set('currentStock')} disabled={isEdit} />
        </Field>
        <Field label="Minimum stock level" hint="You get a low-stock alert at or below this number">
          <input type="number" min="0" step="1" className={inputCls} value={values.minStockLevel} onChange={set('minStockLevel')} />
        </Field>
        <div className="md:col-span-2">
          <Field label="Description"><textarea rows={3} className={inputCls} value={values.description} onChange={set('description')} maxLength={1000} /></Field>
        </div>
        {isEdit && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={values.isActive} onChange={set('isActive')} /> Active (inactive products are hidden from new sales and purchases)</label>}
      </div>

      <div className="flex justify-end gap-2">
        <Link to="/products" className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancel</Link>
        <button disabled={saving} className="btn-primary disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />} {isEdit ? 'Save changes' : 'Add product'}</button>
      </div>
    </form>
  );
}
