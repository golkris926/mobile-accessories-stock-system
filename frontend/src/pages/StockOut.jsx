import { useState } from 'react';
import api from '../api/axios';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/getErrorMessage';
import ProductPicker from '../components/ProductPicker';
import usePreselectedProduct from '../hooks/usePreselectedProduct';
import { inputCls, Label, ProductInfo, SuccessPanel, SubmitButton, applyResult } from '../components/StockFormShell';

const REASONS = [
  { value: 'sale', label: 'Sale (without invoice)' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'lost', label: 'Lost / stolen' },
  { value: 'other', label: 'Other' },
];

export default function StockOut() {
  const toast = useToast();
  const [product, setProduct] = usePreselectedProduct();
  const [form, setForm] = useState({ quantity: '', reasonCode: 'sale', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const pick = (p) => { setProduct(p); setResult(null); setError(''); setForm({ quantity: '', reasonCode: 'sale', note: '' }); };
  const tooMany = product && Number(form.quantity) > product.currentStock;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await api.post('/stock/out', { productId: product._id, quantity: Number(form.quantity), reasonCode: form.reasonCode, note: form.note || undefined });
      const d = res.data.data;
      setResult({ name: product.name, previous: product.currentStock, updated: d.product.currentStock });
      setProduct(applyResult(product, d));
      setForm({ ...form, quantity: '', note: '' });
      toast.success('Stock removed');
    } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Stock Out</h1>
      <p className="text-sm text-slate-500">Remove stock that left the shop without an invoice. For normal sales, create an invoice in Sales.</p>
      <form onSubmit={submit} className="card space-y-4">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</div>}
        <div><Label required>Product</Label><ProductPicker value={product} onChange={pick} /></div>
        {product && <ProductInfo product={product} />}
        {product && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label required>Quantity to remove</Label>
                <input required type="number" min="1" max={product.currentStock} step="1" className={inputCls} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                {tooMany && <p className="mt-1 text-xs text-red-600">Only {product.currentStock} in stock.</p>}
              </div>
              <div>
                <Label required>Reason</Label>
                <select className={inputCls} value={form.reasonCode} onChange={(e) => setForm({ ...form, reasonCode: e.target.value })}>
                  {REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
            </div>
            <div><Label required={form.reasonCode === 'other'}>Note</Label><input required={form.reasonCode === 'other'} className={inputCls} maxLength={300} placeholder={form.reasonCode === 'other' ? 'Describe the reason' : 'Optional details'} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
            <SubmitButton busy={busy} disabled={product.currentStock <= 0 || tooMany}>Remove stock</SubmitButton>
            {product.currentStock <= 0 && <p className="text-sm text-red-600">This product is out of stock.</p>}
          </>
        )}
      </form>
      <SuccessPanel result={result} />
    </div>
  );
}
