import { useState } from 'react';
import api from '../api/axios';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/getErrorMessage';
import ProductPicker from '../components/ProductPicker';
import usePreselectedProduct from '../hooks/usePreselectedProduct';
import { inputCls, Label, ProductInfo, SuccessPanel, SubmitButton, applyResult } from '../components/StockFormShell';

export default function StockIn() {
  const toast = useToast();
  const [product, setProduct] = usePreselectedProduct();
  const [form, setForm] = useState({ quantity: '', unitPrice: '', updatePurchasePrice: false, note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const pick = (p) => { setProduct(p); setResult(null); setError(''); setForm({ quantity: '', unitPrice: p ? String(p.purchasePrice) : '', updatePurchasePrice: false, note: '' }); };
  const priceDiffers = product && form.unitPrice !== '' && Number(form.unitPrice) !== product.purchasePrice;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await api.post('/stock/in', {
        productId: product._id, quantity: Number(form.quantity),
        unitPrice: form.unitPrice === '' ? undefined : Number(form.unitPrice),
        updatePurchasePrice: priceDiffers && form.updatePurchasePrice, note: form.note || undefined,
      });
      const d = res.data.data;
      setResult({ name: product.name, previous: product.currentStock, updated: d.product.currentStock });
      setProduct(applyResult({ ...product, purchasePrice: priceDiffers && form.updatePurchasePrice ? Number(form.unitPrice) : product.purchasePrice }, d));
      setForm({ ...form, quantity: '', note: '', updatePurchasePrice: false });
      toast.success('Stock added');
    } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Stock In</h1>
      <p className="text-sm text-slate-500">Add stock you received. For purchases from a supplier with an invoice, use Purchases instead.</p>
      <form onSubmit={submit} className="card space-y-4">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</div>}
        <div><Label required>Product</Label><ProductPicker value={product} onChange={pick} /></div>
        {product && <ProductInfo product={product} />}
        {product && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label required>Quantity received</Label><input required type="number" min="1" step="1" className={inputCls} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
              <div><Label>Purchase price per unit (₹)</Label><input type="number" min="0" step="0.01" className={inputCls} value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} /></div>
            </div>
            {priceDiffers && (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.updatePurchasePrice} onChange={(e) => setForm({ ...form, updatePurchasePrice: e.target.checked })} />
                Also update the product's purchase price from ₹{product.purchasePrice} to ₹{form.unitPrice}</label>
            )}
            <div><Label>Reason / note</Label><input className={inputCls} maxLength={300} placeholder="e.g. Delivery from Sharma Traders" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
            <SubmitButton busy={busy}>Add stock</SubmitButton>
          </>
        )}
      </form>
      <SuccessPanel result={result} />
    </div>
  );
}
