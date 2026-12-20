import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Search, Trash2, Undo2, Truck } from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../components/ui/Toast';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency, formatDate } from '../utils/format';
import { lineShare, sumMoney } from '../utils/money';
import ProductPicker from '../components/ProductPicker';
import { inputCls, Label } from '../components/StockFormShell';

const CONDITIONS = [{ v: 'good', l: 'Good – put back in stock' }, { v: 'damaged', l: 'Damaged – do not restock' }, { v: 'defective', l: 'Defective – do not restock' }];

export default function ReturnForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const [type, setType] = useState('customer');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [common, setCommon] = useState({ reason: '', notes: '', refundMethod: 'cash' });
  const [refundEdit, setRefundEdit] = useState('');

  // customer return
  const [q, setQ] = useState('');
  const dq = useDebounce(q, 300);
  const [found, setFound] = useState([]);
  const [saleData, setSaleData] = useState(null);       // { sale, items }
  const [qtys, setQtys] = useState({});                 // product -> { qty, condition }
  // supplier return
  const [suppliers, setSuppliers] = useState([]);
  const [supplier, setSupplier] = useState('');
  const [lines, setLines] = useState([]);               // { product, quantity, unitPrice, condition }

  useEffect(() => { api.get('/suppliers', { params: { all: true } }).then((r) => setSuppliers(r.data.data)).catch(() => {}); }, []);

  useEffect(() => {
    if (type !== 'customer' || saleData || dq.trim().length < 1) { setFound([]); return; }
    api.get('/sales', { params: { search: dq, limit: 6 } })
      .then((r) => setFound(r.data.data.filter((s) => ['completed', 'partially_returned'].includes(s.status))))
      .catch(() => setFound([]));
  }, [dq, type, saleData]);

  const pickSale = async (s) => {
    setError('');
    try {
      const res = await api.get(`/returns/sale-items/${s._id}`);
      setSaleData(res.data.data); setQtys({}); setRefundEdit(''); setFound([]); setQ('');
    } catch (err) { setError(getErrorMessage(err)); }
  };
  const switchType = (t) => { setType(t); setError(''); setRefundEdit(''); setCommon((c) => ({ ...c, refundMethod: t === 'customer' ? 'cash' : 'credit' })); };

  const setQty = (product, patch) => setQtys((m) => ({ ...m, [product]: { qty: 0, condition: 'good', ...m[product], ...patch } }));

  // ---- computed values ----
  const customerLines = useMemo(() => (saleData?.items || []).map((i) => {
    const e = qtys[i.product] || { qty: 0, condition: 'good' };
    const qty = parseInt(e.qty, 10) || 0;
    return { ...i, qty, condition: e.condition, refund: qty > 0 ? lineShare(i.total, i.quantity, i.returnedQty, qty) : 0 };
  }), [saleData, qtys]);
  const customerSelected = customerLines.filter((l) => l.qty > 0);
  const maxValue = type === 'customer' ? sumMoney(customerSelected.map((l) => l.refund)) : sumMoney(lines.map((l) => (parseInt(l.quantity, 10) || 0) * (parseFloat(l.unitPrice) || 0)));
  const refund = refundEdit !== '' ? parseFloat(refundEdit) || 0 : maxValue;
  const refundTooHigh = Math.round(refund * 100) > Math.round(maxValue * 100);
  const customerOver = customerLines.some((l) => l.qty > l.remaining);
  const supplierOver = lines.some((l) => (parseInt(l.quantity, 10) || 0) > l.product.currentStock);

  const addProduct = (p) => {
    if (!p) return;
    if (p.currentStock <= 0) return toast.error(`"${p.name}" has no stock to send back`);
    setLines((ls) => (ls.some((l) => l.product._id === p._id) ? ls : [...ls, { product: p, quantity: '1', unitPrice: String(p.purchasePrice), condition: 'defective' }]));
  };
  const setLine = (i, patch) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const canSave = common.reason.trim() && !refundTooHigh && (type === 'customer' ? customerSelected.length > 0 && !customerOver : supplier && lines.length > 0 && !supplierOver && lines.every((l) => parseInt(l.quantity, 10) >= 1));

  const submit = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    setError(''); setSaving(true);
    try {
      const body = { type, reason: common.reason, notes: common.notes || undefined, refundMethod: common.refundMethod, refundAmount: refund };
      if (type === 'customer') {
        body.sale = saleData.sale._id;
        body.items = customerSelected.map((l) => ({ product: l.product, quantity: l.qty, condition: l.condition }));
      } else {
        body.supplier = supplier;
        body.items = lines.map((l) => ({ product: l.product._id, quantity: parseInt(l.quantity, 10), unitPrice: parseFloat(l.unitPrice) || 0, condition: l.condition }));
      }
      const res = await api.post('/returns', body);
      toast.success(`Return ${res.data.data.returnNo} saved`);
      navigate(`/returns/${res.data.data._id}`);
    } catch (err) { setError(getErrorMessage(err)); window.scrollTo({ top: 0, behavior: 'smooth' }); } finally { setSaving(false); }
  };

  const methods = type === 'customer' ? [['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card'], ['other', 'Other']] : [['credit', 'Credit note'], ['cash', 'Cash'], ['upi', 'UPI'], ['bank', 'Bank transfer'], ['other', 'Other']];

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/returns" className="rounded-lg p-2 hover:bg-slate-200" aria-label="Back"><ArrowLeft size={20} /></Link>
        <h1 className="text-2xl font-semibold">New Return</h1>
      </div>
      {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => switchType('customer')} className={`flex items-center justify-center gap-2 rounded-xl border-2 p-4 text-sm font-medium ${type === 'customer' ? 'border-navy-800 bg-white' : 'border-slate-200 bg-white text-slate-500'}`}><Undo2 size={18} /> Customer returns goods to us</button>
        <button type="button" onClick={() => switchType('supplier')} className={`flex items-center justify-center gap-2 rounded-xl border-2 p-4 text-sm font-medium ${type === 'supplier' ? 'border-navy-800 bg-white' : 'border-slate-200 bg-white text-slate-500'}`}><Truck size={18} /> We send goods back to a supplier</button>
      </div>

      {type === 'customer' && (
        <div className="card space-y-4">
          {!saleData ? (
            <div className="relative">
              <Label required>Find the original sale (invoice number or customer name)</Label>
              <Search size={16} className="absolute left-3 top-[34px] text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. INV-00012" className={`${inputCls} pl-9`} />
              {found.length > 0 && (
                <div className="absolute z-10 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
                  {found.map((s) => (
                    <button type="button" key={s._id} onClick={() => pickSale(s)} className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50">
                      <span><b>{s.invoiceNo}</b> · {s.customerName}</span><span className="text-slate-500">{formatDate(s.date)} · {formatCurrency(s.totalAmount)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span><b>{saleData.sale.invoiceNo}</b> · {saleData.sale.customerName} · {formatDate(saleData.sale.date)} · {formatCurrency(saleData.sale.totalAmount)}</span>
                <button type="button" onClick={() => { setSaleData(null); setQtys({}); }} className="text-slate-400 hover:text-red-600" aria-label="Choose a different sale"><Trash2 size={16} /></button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Item</th><th className="text-right">Sold</th><th className="text-right">Returned</th><th className="w-24 pl-3">Return qty</th><th className="w-56 pl-3">Condition</th><th className="text-right">Refund</th></tr></thead>
                  <tbody>
                    {customerLines.map((l) => (
                      <tr key={l.product} className="border-t border-slate-100 align-top">
                        <td className="py-2 pr-2"><div className="font-medium">{l.name}</div><div className="text-xs text-slate-500">{l.sku}</div></td>
                        <td className="pt-3 text-right">{l.quantity}</td>
                        <td className="pt-3 text-right">{l.returnedQty}</td>
                        <td className="pl-3 pt-2">{l.remaining > 0 ? <input type="number" min="0" max={l.remaining} step="1" className={`${inputCls} ${l.qty > l.remaining ? 'border-red-500' : ''}`} value={qtys[l.product]?.qty ?? ''} placeholder="0" onChange={(e) => setQty(l.product, { qty: e.target.value })} aria-label={`Return quantity for ${l.name}`} /> : <span className="text-xs text-slate-400">all returned</span>}</td>
                        <td className="pl-3 pt-2"><select className={inputCls} value={l.condition} disabled={l.qty === 0} onChange={(e) => setQty(l.product, { condition: e.target.value })}>{CONDITIONS.map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}</select></td>
                        <td className="pt-3 text-right font-medium">{l.qty > 0 ? formatCurrency(l.refund) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {customerOver && <p className="text-sm text-red-600">A return quantity is more than what is left to return.</p>}
            </>
          )}
        </div>
      )}

      {type === 'supplier' && (
        <div className="card space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div><Label required>Supplier</Label><select className={inputCls} value={supplier} onChange={(e) => setSupplier(e.target.value)}><option value="">Select supplier</option>{suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select></div>
            <div><Label>Add products to send back</Label><ProductPicker value={null} onChange={addProduct} /></div>
          </div>
          {lines.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Product</th><th className="w-24">Qty</th><th className="w-32">Credit / unit ₹</th><th className="w-40">Condition</th><th className="w-28 text-right">Value</th><th className="w-10" /></tr></thead>
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={l.product._id} className="border-t border-slate-100 align-top">
                      <td className="py-2 pr-2"><div className="font-medium">{l.product.name}</div><div className="text-xs text-slate-500">{l.product.sku} · in stock {l.product.currentStock}</div></td>
                      <td className="pr-2 pt-2"><input type="number" min="1" max={l.product.currentStock} className={`${inputCls} ${(parseInt(l.quantity, 10) || 0) > l.product.currentStock ? 'border-red-500' : ''}`} value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} aria-label="Quantity" /></td>
                      <td className="pr-2 pt-2"><input type="number" min="0" step="0.01" className={inputCls} value={l.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value })} aria-label="Credit per unit" /></td>
                      <td className="pr-2 pt-2"><select className={inputCls} value={l.condition} onChange={(e) => setLine(i, { condition: e.target.value })}><option value="defective">Defective</option><option value="damaged">Damaged</option><option value="good">Good (excess)</option></select></td>
                      <td className="pt-4 text-right font-medium">{formatCurrency((parseInt(l.quantity, 10) || 0) * (parseFloat(l.unitPrice) || 0))}</td>
                      <td className="pt-3 text-right"><button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="p-1 text-slate-400 hover:text-red-600" aria-label="Remove"><Trash2 size={16} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-500">Only send back items that are still counted in your stock. If you already removed them as damaged, don't list them here again.</p>
            </div>
          )}
          {supplierOver && <p className="text-sm text-red-600">A quantity is more than the stock you have.</p>}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-4">
          <div><Label required>Reason for return</Label><input className={inputCls} maxLength={300} value={common.reason} onChange={(e) => setCommon({ ...common, reason: e.target.value })} placeholder={type === 'customer' ? 'e.g. Stopped working after 2 days' : 'e.g. Faulty batch'} /></div>
          <div><Label>Notes</Label><input className={inputCls} maxLength={500} value={common.notes} onChange={(e) => setCommon({ ...common, notes: e.target.value })} /></div>
        </div>
        <div className="card space-y-3 text-sm">
          <h2 className="font-medium">{type === 'customer' ? 'Refund' : 'Credit from supplier'}</h2>
          <div className="flex justify-between"><span className="text-slate-500">Value of returned items</span><span>{formatCurrency(maxValue)}</span></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label>{type === 'customer' ? 'Amount to refund ₹' : 'Amount credited ₹'}</Label>
              <input type="number" min="0" step="0.01" className={`${inputCls} ${refundTooHigh ? 'border-red-500' : ''}`} value={refundEdit !== '' ? refundEdit : maxValue || ''} onChange={(e) => setRefundEdit(e.target.value)} />
              {refundTooHigh && <p className="mt-1 text-xs text-red-600">Cannot be more than {formatCurrency(maxValue)}.</p>}</div>
            <div><Label>Method</Label><select className={inputCls} value={common.refundMethod} onChange={(e) => setCommon({ ...common, refundMethod: e.target.value })}>{methods.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          </div>
          {type === 'customer' && <p className="text-xs text-slate-500">You can refund less than the full value (for example, a deduction for wear). Items marked damaged or defective are refunded but not added back to stock.</p>}
          <button disabled={saving || !canSave} className="btn-primary w-full justify-center py-2.5 disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />} Save return</button>
        </div>
      </div>
    </form>
  );
}
