import { useState } from 'react';
import api from '../api/axios';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/getErrorMessage';
import ProductPicker from '../components/ProductPicker';
import usePreselectedProduct from '../hooks/usePreselectedProduct';
import { inputCls, Label, ProductInfo, SuccessPanel, SubmitButton, applyResult } from '../components/StockFormShell';

export default function StockAdjustment() {
  const toast = useToast();
  const [product, setProduct] = usePreselectedProduct();
  const [form, setForm] = useState({ actualStock: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const pick = (p) => { setProduct(p); setResult(null); setError(''); setForm({ actualStock: '', reason: '' }); };
  const entered = form.actualStock !== '';
  const diff = product && entered ? Number(form.actualStock) - product.currentStock : 0;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await api.post('/stock/adjust', { productId: product._id, actualStock: Number(form.actualStock), reason: form.reason });
      const d = res.data.data;
      setResult({ name: product.name, previous: product.currentStock, updated: d.product.currentStock });
      setProduct(applyResult(product, d));
      setForm({ actualStock: '', reason: '' });
      toast.success('Stock adjusted');
    } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Stock Adjustment</h1>
      <p className="text-sm text-slate-500">After counting the shelf, enter the real quantity. The system works out the difference and records it.</p>
      <form onSubmit={submit} className="card space-y-4">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</div>}
        <div><Label required>Product</Label><ProductPicker value={product} onChange={pick} /></div>
        {product && <ProductInfo product={product} />}
        {product && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><Label>System stock</Label><div className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium">{product.currentStock}</div></div>
              <div><Label required>Actual physical stock</Label><input required type="number" min="0" step="1" className={inputCls} value={form.actualStock} onChange={(e) => setForm({ ...form, actualStock: e.target.value })} /></div>
              <div>
                <Label>Difference</Label>
                <div className={`rounded-lg px-3 py-2 text-sm font-semibold ${!entered || diff === 0 ? 'bg-slate-100 text-slate-500' : diff > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                  {entered ? (diff > 0 ? `+${diff}` : diff) : '-'}
                </div>
              </div>
            </div>
            <div><Label required>Reason</Label><input required className={inputCls} maxLength={300} placeholder="e.g. Monthly stock take, counting mistake" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
            {entered && diff === 0 && <p className="text-sm text-slate-500">Physical stock matches the system. Nothing to adjust.</p>}
            <SubmitButton busy={busy} disabled={!entered || diff === 0}>Save adjustment</SubmitButton>
          </>
        )}
      </form>
      <SuccessPanel result={result} />
    </div>
  );
}
