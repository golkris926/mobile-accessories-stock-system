import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, Loader2, ShoppingCart } from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency } from '../utils/format';
import { calcSale } from '../utils/money';
import ProductPicker from '../components/ProductPicker';
import StockBadge from '../components/ui/StockBadge';
import { inputCls, Label } from '../components/StockFormShell';

const METHODS = [{ v: 'cash', l: 'Cash' }, { v: 'upi', l: 'UPI' }, { v: 'card', l: 'Card' }, { v: 'other', l: 'Other' }];
const round2 = (n) => Math.round(n * 100) / 100;

export default function SaleForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const [customers, setCustomers] = useState([]);
  const [gstInclusive, setGstInclusive] = useState(false);
  const [customer, setCustomer] = useState('');
  const [lines, setLines] = useState([]);       // { product, quantity, discount: null (auto) | string }
  const [method, setMethod] = useState('cash');
  const [received, setReceived] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/customers', { params: { all: true } }), api.get('/sales/config')])
      .then(([c, cfg]) => { setCustomers(c.data.data); setGstInclusive(cfg.data.data.pricesIncludeGst); })
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  const addProduct = (p) => {
    if (!p) return;
    if (p.currentStock <= 0) return toast.error(`"${p.name}" is out of stock`);
    setLines((ls) => {
      const i = ls.findIndex((l) => l.product._id === p._id);
      if (i < 0) return [...ls, { product: p, quantity: '1', discount: null }];
      const qty = (parseInt(ls[i].quantity, 10) || 0) + 1;
      if (qty > p.currentStock) { toast.error(`Only ${p.currentStock} of "${p.name}" in stock`); return ls; }
      return ls.map((l, k) => (k === i ? { ...l, quantity: String(qty) } : l));
    });
  };
  const setLine = (i, patch) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const removeLine = (i) => setLines((ls) => ls.filter((_, j) => j !== i));

  // Discount: the product's usual discount % until the cashier types an amount
  const effective = useMemo(() => lines.map((l) => ({
    ...l,
    discount: l.discount !== null ? l.discount : String(round2((parseInt(l.quantity, 10) || 0) * l.product.sellingPrice * (l.product.discount || 0) / 100)),
  })), [lines]);
  const calc = useMemo(() => calcSale(effective, gstInclusive), [effective, gstInclusive]);

  const overStock = lines.some((l) => (parseInt(l.quantity, 10) || 0) > l.product.currentStock);
  const badQty = lines.some((l) => !(parseInt(l.quantity, 10) >= 1));
  const badDisc = calc.lines.some((l) => l.discountTooBig);
  const change = method === 'cash' && received !== '' ? round2(parseFloat(received) - calc.total) : null;
  const canSave = lines.length > 0 && !overStock && !badQty && !badDisc;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!canSave) return;
    setSaving(true);
    try {
      const res = await api.post('/sales', {
        customer: customer || undefined, paymentMethod: method, notes: notes || undefined,
        items: effective.map((l) => ({ product: l.product._id, quantity: parseInt(l.quantity, 10), discount: parseFloat(l.discount) || 0 })),
      });
      toast.success(`Sale ${res.data.data.invoiceNo} saved`);
      navigate(`/sales/${res.data.data._id}`, { state: { created: true } });
    } catch (err) {
      setError(getErrorMessage(err));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/sales" className="rounded-lg p-2 hover:bg-slate-200" aria-label="Back"><ArrowLeft size={20} /></Link>
        <h1 className="text-2xl font-semibold">New Sale</h1>
      </div>
      {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}

      <div className="card space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="md:col-span-2"><Label>Add products</Label><ProductPicker value={null} onChange={addProduct} /></div>
          <div>
            <Label>Customer</Label>
            <select className={inputCls} value={customer} onChange={(e) => setCustomer(e.target.value)}>
              <option value="">Walk-in customer</option>{customers.map((c) => <option key={c._id} value={c._id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
            </select>
          </div>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-slate-300 py-10 text-sm text-slate-500"><ShoppingCart size={30} className="text-slate-300" />Search above to add the items the customer is buying.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Product</th><th className="w-24">Qty</th><th className="w-24 text-right">Price</th><th className="w-28">Discount ₹</th><th className="w-16 text-right">GST</th><th className="w-28 text-right">Amount</th><th className="w-10" /></tr></thead>
              <tbody>
                {effective.map((l, i) => {
                  const q = parseInt(l.quantity, 10) || 0;
                  return (
                    <tr key={l.product._id} className="border-t border-slate-100 align-top">
                      <td className="py-2 pr-2"><div className="font-medium">{l.product.name}</div><div className="mt-0.5"><StockBadge status={l.product.currentStock <= l.product.minStockLevel ? 'low' : 'ok'} quantity={l.product.currentStock} /></div></td>
                      <td className="pr-2 pt-2"><input type="number" min="1" max={l.product.currentStock} step="1" className={`${inputCls} ${q > l.product.currentStock ? 'border-red-500' : ''}`} value={lines[i].quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} aria-label="Quantity" />
                        {q > l.product.currentStock && <div className="mt-0.5 text-xs text-red-600">Only {l.product.currentStock}</div>}</td>
                      <td className="pr-2 pt-4 text-right">{formatCurrency(l.product.sellingPrice)}</td>
                      <td className="pr-2 pt-2"><input type="number" min="0" step="0.01" className={`${inputCls} ${calc.lines[i].discountTooBig ? 'border-red-500' : ''}`} value={l.discount} onChange={(e) => setLine(i, { discount: e.target.value })} aria-label="Discount" /></td>
                      <td className="pr-2 pt-4 text-right text-slate-500">{l.product.gstPercent}%</td>
                      <td className="pt-4 text-right font-medium">{formatCurrency(calc.lines[i].total)}</td>
                      <td className="pt-3 text-right"><button type="button" onClick={() => removeLine(i)} className="p-1 text-slate-400 hover:text-red-600" aria-label="Remove"><Trash2 size={16} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {badDisc && <p className="text-sm text-red-600">A discount is more than its item amount.</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-4">
          <div>
            <Label>Payment method</Label>
            <div className="grid grid-cols-4 gap-2">
              {METHODS.map((m) => (
                <button type="button" key={m.v} onClick={() => setMethod(m.v)} className={`rounded-lg border px-2 py-2 text-sm font-medium ${method === m.v ? 'border-navy-800 bg-navy-800 text-white' : 'border-slate-300 hover:bg-slate-50'}`}>{m.l}</button>
              ))}
            </div>
          </div>
          {method === 'cash' && (
            <div>
              <Label>Cash received (optional, to work out change)</Label>
              <input type="number" min="0" step="0.01" className={inputCls} value={received} onChange={(e) => setReceived(e.target.value)} />
              {change !== null && <p className={`mt-1 text-sm font-medium ${change < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{change < 0 ? `Customer still owes ${formatCurrency(-change)}` : `Change to return: ${formatCurrency(change)}`}</p>}
            </div>
          )}
          <div><Label>Notes</Label><input className={inputCls} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div>

        <div className="card space-y-2 text-sm">
          <h2 className="font-medium">Bill summary</h2>
          <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{formatCurrency(calc.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Discount</span><span>- {formatCurrency(calc.discount)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">{gstInclusive ? 'GST (included in price)' : 'GST'}</span><span>{formatCurrency(calc.gst)}</span></div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-xl font-semibold"><span>Total</span><span>{formatCurrency(calc.total)}</span></div>
          <button disabled={saving || !canSave} className="btn-primary mt-3 w-full justify-center py-3 disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />} Complete sale</button>
          {overStock && <p className="text-xs text-red-600">Reduce quantities to what is in stock.</p>}
        </div>
      </div>
    </form>
  );
}
