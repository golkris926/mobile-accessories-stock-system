import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Wallet, Ban } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency, formatDate } from '../utils/format';
import Modal from '../components/ui/Modal';
import PaymentBadge from '../components/ui/PaymentBadge';
import { inputCls, Label } from '../components/StockFormShell';

export default function PurchaseDetail() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // 'pay' | 'cancel'
  const [form, setForm] = useState({ amount: '', method: 'cash', note: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(() => {
    api.get(`/purchases/${id}`).then((r) => setP(r.data.data)).catch((e) => setError(getErrorMessage(e)));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const open = (m) => { setFormError(''); setForm({ amount: m === 'pay' ? String(p.dueAmount) : '', method: 'cash', note: '', reason: '' }); setModal(m); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setFormError('');
    try {
      if (modal === 'pay') {
        await api.post(`/purchases/${id}/payments`, { amount: Number(form.amount), method: form.method, note: form.note || undefined });
        toast.success('Payment recorded');
      } else {
        await api.post(`/purchases/${id}/cancel`, { reason: form.reason });
        toast.success('Purchase cancelled and stock reversed');
      }
      setModal(null); load();
    } catch (err) { setFormError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  if (error) return <div className="card max-w-md text-red-600">{error}</div>;
  if (!p) return <Loader2 className="mx-auto mt-20 animate-spin text-slate-400" />;
  const cancelled = p.status === 'cancelled';

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/purchases" className="rounded-lg p-2 hover:bg-slate-200" aria-label="Back"><ArrowLeft size={20} /></Link>
          <h1 className="text-2xl font-semibold">{p.invoiceNo}</h1>
          <PaymentBadge status={p.paymentStatus} />
        </div>
        <div className="flex gap-2">
          {!cancelled && p.dueAmount > 0 && <button onClick={() => open('pay')} className="btn-primary"><Wallet size={16} /> Record payment</button>}
          {!cancelled && isAdmin && <button onClick={() => open('cancel')} className="inline-flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50"><Ban size={16} /> Cancel purchase</button>}
        </div>
      </div>

      {cancelled && (
        <div className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-700">
          Cancelled on {formatDate(p.cancelledAt)}{p.cancelledBy ? ` by ${p.cancelledBy.name}` : ''}. Reason: {p.cancelReason}. The stock added by this purchase was removed again.
        </div>
      )}

      <div className="card grid gap-4 text-sm sm:grid-cols-3">
        <div><div className="text-slate-500">Supplier</div><div className="font-medium">{p.supplier?.name}</div>{p.supplier?.phone && <div className="text-slate-500">{p.supplier.phone}</div>}</div>
        <div><div className="text-slate-500">Date</div><div className="font-medium">{formatDate(p.date)}</div>{p.supplierInvoiceNo && <div className="text-slate-500">Supplier ref: {p.supplierInvoiceNo}</div>}</div>
        <div><div className="text-slate-500">Entered by</div><div className="font-medium">{p.createdBy?.name || '-'}</div></div>
        {p.notes && <div className="sm:col-span-3"><div className="text-slate-500">Notes</div><div>{p.notes}</div></div>}
      </div>

      <div className="card !p-0 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3 text-right">Qty</th><th className="px-4 py-3 text-right">Unit price</th><th className="px-4 py-3 text-right">GST</th><th className="px-4 py-3 text-right">Total</th></tr></thead>
          <tbody>
            {p.items.map((i) => (
              <tr key={i.product} className="border-t border-slate-100">
                <td className="px-4 py-2.5"><div className="font-medium">{i.name}</div><div className="text-xs text-slate-500">{i.sku}</div></td>
                <td className="px-4 py-2.5 text-right">{i.quantity}</td>
                <td className="px-4 py-2.5 text-right">{formatCurrency(i.unitPrice)}</td>
                <td className="px-4 py-2.5 text-right">{formatCurrency(i.gstAmount)} <span className="text-xs text-slate-400">({i.gstPercent}%)</span></td>
                <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(i.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto w-full max-w-xs space-y-1 border-t border-slate-200 p-4 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{formatCurrency(p.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">GST</span><span>{formatCurrency(p.gstAmount)}</span></div>
          <div className="flex justify-between text-base font-semibold"><span>Total</span><span>{formatCurrency(p.totalAmount)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Paid</span><span>{formatCurrency(p.paidAmount)}</span></div>
          {!cancelled && <div className={`flex justify-between font-medium ${p.dueAmount > 0 ? 'text-red-600' : 'text-emerald-600'}`}><span>Balance due</span><span>{formatCurrency(p.dueAmount)}</span></div>}
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 font-medium">Payments</h2>
        {p.payments.length === 0 ? <p className="text-sm text-slate-500">No payments recorded yet.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {p.payments.map((pm) => (
              <li key={pm._id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{formatDate(pm.date)} · <span className="uppercase">{pm.method}</span>{pm.note ? ` · ${pm.note}` : ''}{pm.createdBy ? ` · ${pm.createdBy.name}` : ''}</span>
                <b>{formatCurrency(pm.amount)}</b>
              </li>
            ))}
          </ul>
        )}
      </div>

      {modal && (
        <Modal title={modal === 'pay' ? 'Record payment' : 'Cancel this purchase?'} onClose={() => setModal(null)}>
          <form onSubmit={submit} className="space-y-4">
            {formError && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</div>}
            {modal === 'pay' ? (
              <>
                <div className="text-sm text-slate-500">Balance due: <b>{formatCurrency(p.dueAmount)}</b></div>
                <div><Label required>Amount (₹)</Label><input required type="number" min="0.01" step="0.01" max={p.dueAmount} className={inputCls} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
                <div><Label>Method</Label><select className={inputCls} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank">Bank transfer</option><option value="other">Other</option></select></div>
                <div><Label>Note</Label><input className={inputCls} maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-600">This removes the stock that this purchase added. If some of it has already been sold, cancelling is not possible. Use a supplier return instead.</p>
                <div><Label required>Reason</Label><input required className={inputCls} maxLength={300} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
              </>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Close</button>
              <button disabled={busy} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60 ${modal === 'pay' ? 'bg-navy-800 hover:bg-navy-700' : 'bg-red-600 hover:bg-red-700'}`}>{busy && <Loader2 size={16} className="animate-spin" />}{modal === 'pay' ? 'Save payment' : 'Cancel purchase'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
