import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, Loader2, PackagePlus } from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency } from '../utils/format';
import { calcLines } from '../utils/money';
import ProductPicker from '../components/ProductPicker';
import { inputCls, Label } from '../components/StockFormShell';

const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export default function PurchaseForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [header, setHeader] = useState({ supplier: '', supplierInvoiceNo: '', date: todayStr(), notes: '' });
  const [lines, setLines] = useState([]);
  const [pay, setPay] = useState({ paidAmount: '', paymentMethod: 'cash' });
  const [updatePrices, setUpdatePrices] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api.get('/suppliers', { params: { all: true } }).then((r) => setSuppliers(r.data.data)).catch((e) => setError(getErrorMessage(e))); }, []);

  const addProduct = (p) => {
    if (!p) return;
    setLines((ls) => {
      const i = ls.findIndex((l) => l.product._id === p._id);
      if (i >= 0) return ls.map((l, k) => (k === i ? { ...l, quantity: String((parseInt(l.quantity, 10) || 0) + 1) } : l));
      return [...ls, { product: p, quantity: '1', unitPrice: String(p.purchasePrice), gstPercent: String(p.gstPercent) }];
    });
  };
  const setLine = (i, k, v) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const removeLine = (i) => setLines((ls) => ls.filter((_, j) => j !== i));

  const calc = useMemo(() => calcLines(lines), [lines]);
  const paid = parseFloat(pay.paidAmount) || 0;
  const overpaid = Math.round(paid * 100) > Math.round(calc.total * 100);
  const due = Math.max(calc.total - paid, 0);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!header.supplier) return setError('Select a supplier');
    if (lines.length === 0) return setError('Add at least one product');
    if (lines.some((l) => !(parseInt(l.quantity, 10) >= 1))) return setError('Every quantity must be at least 1');
    if (overpaid) return setError('Paid amount is more than the invoice total');

    setSaving(true);
    try {
      const body = {
        supplier: header.supplier, supplierInvoiceNo: header.supplierInvoiceNo || undefined, notes: header.notes || undefined,
        items: lines.map((l) => ({ product: l.product._id, quantity: parseInt(l.quantity, 10), unitPrice: parseFloat(l.unitPrice) || 0, gstPercent: parseFloat(l.gstPercent) || 0 })),
        paidAmount: paid, paymentMethod: pay.paymentMethod, updateProductPrices: updatePrices,
      };
      if (header.date !== todayStr()) body.date = new Date(`${header.date}T12:00:00`).toISOString();
      const res = await api.post('/purchases', body);
      toast.success(`Purchase ${res.data.data.invoiceNo} saved and stock updated`);
      navigate(`/purchases/${res.data.data._id}`);
    } catch (err) {
      setError(getErrorMessage(err));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/purchases" className="rounded-lg p-2 hover:bg-slate-200" aria-label="Back"><ArrowLeft size={20} /></Link>
        <h1 className="text-2xl font-semibold">New Purchase</h1>
      </div>
      {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}

      <div className="card grid gap-4 md:grid-cols-3">
        <div>
          <Label required>Supplier</Label>
          <select required className={inputCls} value={header.supplier} onChange={(e) => setHeader({ ...header, supplier: e.target.value })}>
            <option value="">Select supplier</option>{suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        </div>
        <div><Label>Supplier's invoice no.</Label><input className={inputCls} maxLength={50} value={header.supplierInvoiceNo} onChange={(e) => setHeader({ ...header, supplierInvoiceNo: e.target.value })} /></div>
        <div><Label required>Purchase date</Label><input required type="date" max={todayStr()} className={inputCls} value={header.date} onChange={(e) => setHeader({ ...header, date: e.target.value })} /></div>
      </div>

      <div className="card space-y-4">
        <div><Label>Add products</Label><ProductPicker value={null} onChange={addProduct} /></div>

        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-slate-300 py-8 text-sm text-slate-500"><PackagePlus size={28} className="text-slate-300" />Search above to add the products you bought.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Product</th><th className="w-24">Qty</th><th className="w-32">Unit price ₹</th><th className="w-24">GST %</th><th className="w-32 text-right">Line total</th><th className="w-10" /></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={l.product._id} className="border-t border-slate-100 align-top">
                    <td className="py-2 pr-2"><div className="font-medium">{l.product.name}</div><div className="text-xs text-slate-500">{l.product.sku} · in stock {l.product.currentStock}</div></td>
                    <td className="pr-2 pt-2"><input type="number" min="1" step="1" className={inputCls} value={l.quantity} onChange={(e) => setLine(i, 'quantity', e.target.value)} aria-label="Quantity" /></td>
                    <td className="pr-2 pt-2"><input type="number" min="0" step="0.01" className={inputCls} value={l.unitPrice} onChange={(e) => setLine(i, 'unitPrice', e.target.value)} aria-label="Unit price" />
                      {Number(l.unitPrice) !== l.product.purchasePrice && <div className="mt-0.5 text-xs text-slate-500">was ₹{l.product.purchasePrice}</div>}</td>
                    <td className="pr-2 pt-2"><input type="number" min="0" max="100" step="0.01" className={inputCls} value={l.gstPercent} onChange={(e) => setLine(i, 'gstPercent', e.target.value)} aria-label="GST percent" /></td>
                    <td className="pt-4 text-right font-medium">{formatCurrency(calc.lines[i].total)}</td>
                    <td className="pt-3 text-right"><button type="button" onClick={() => removeLine(i)} className="p-1 text-slate-400 hover:text-red-600" aria-label="Remove"><Trash2 size={16} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-4">
          <h2 className="font-medium">Payment</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label>Paid now (₹)</Label><input type="number" min="0" step="0.01" className={inputCls} placeholder="0 = pay later" value={pay.paidAmount} onChange={(e) => setPay({ ...pay, paidAmount: e.target.value })} />
              {overpaid && <p className="mt-1 text-xs text-red-600">More than the invoice total.</p>}</div>
            <div><Label>Method</Label><select className={inputCls} value={pay.paymentMethod} onChange={(e) => setPay({ ...pay, paymentMethod: e.target.value })}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank">Bank transfer</option><option value="other">Other</option></select></div>
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={updatePrices} onChange={(e) => setUpdatePrices(e.target.checked)} /> Update each product's purchase price to the price entered here (changes are saved in price history)</label>
          <div><Label>Notes</Label><textarea rows={2} maxLength={500} className={inputCls} value={header.notes} onChange={(e) => setHeader({ ...header, notes: e.target.value })} /></div>
        </div>

        <div className="card space-y-2 text-sm">
          <h2 className="font-medium">Summary</h2>
          <div className="flex justify-between"><span className="text-slate-500">Subtotal (before GST)</span><span>{formatCurrency(calc.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">GST</span><span>{formatCurrency(calc.gst)}</span></div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-semibold"><span>Total</span><span>{formatCurrency(calc.total)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Paid now</span><span>{formatCurrency(paid)}</span></div>
          <div className={`flex justify-between font-medium ${due > 0 ? 'text-red-600' : 'text-emerald-600'}`}><span>Balance due</span><span>{formatCurrency(due)}</span></div>
          <button disabled={saving || lines.length === 0} className="btn-primary mt-3 w-full justify-center disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />} Save purchase &amp; add stock</button>
        </div>
      </div>
    </form>
  );
}
