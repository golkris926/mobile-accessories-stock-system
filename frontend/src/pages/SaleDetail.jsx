import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, FileDown, Ban, Plus, CheckCircle2 } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/getErrorMessage';
import { downloadInvoice } from '../utils/downloadInvoice';
import { formatCurrency } from '../utils/format';
import Modal from '../components/ui/Modal';
import SaleStatusBadge from '../components/ui/SaleStatusBadge';
import { inputCls, Label } from '../components/StockFormShell';

export default function SaleDetail() {
  const { id } = useParams();
  const { state } = useLocation();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(() => { api.get(`/sales/${id}`).then((r) => setS(r.data.data)).catch((e) => setError(getErrorMessage(e))); }, [id]);
  useEffect(() => { load(); }, [load]);

  const pdf = async () => { try { await downloadInvoice(s._id, s.invoiceNo); } catch { toast.error('Could not download the invoice'); } };
  const cancel = async (e) => {
    e.preventDefault(); setBusy(true); setFormError('');
    try { await api.post(`/sales/${id}/cancel`, { reason }); toast.success('Sale cancelled and stock returned to the shelf'); setCancelOpen(false); load(); }
    catch (err) { setFormError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  if (error) return <div className="card max-w-md text-red-600">{error}</div>;
  if (!s) return <Loader2 className="mx-auto mt-20 animate-spin text-slate-400" />;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/sales" className="rounded-lg p-2 hover:bg-slate-200" aria-label="Back"><ArrowLeft size={20} /></Link>
          <h1 className="text-2xl font-semibold">{s.invoiceNo}</h1>
          <SaleStatusBadge status={s.status} />
        </div>
        <div className="flex gap-2">
          <button onClick={pdf} className="btn-primary"><FileDown size={16} /> Download invoice (PDF)</button>
          {isAdmin && s.status === 'completed' && <button onClick={() => { setFormError(''); setReason(''); setCancelOpen(true); }} className="inline-flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50"><Ban size={16} /> Cancel sale</button>}
        </div>
      </div>

      {state?.created && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="flex items-center gap-2"><CheckCircle2 size={18} /> Sale completed and stock updated.</span>
          <Link to="/sales/new" className="inline-flex items-center gap-1 font-medium underline"><Plus size={14} /> Start next sale</Link>
        </div>
      )}
      {s.status === 'cancelled' && (
        <div className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-700">Cancelled{s.cancelledBy ? ` by ${s.cancelledBy.name}` : ''}. Reason: {s.cancelReason}. The items were returned to stock.</div>
      )}

      <div className="card grid gap-4 text-sm sm:grid-cols-4">
        <div><div className="text-slate-500">Customer</div><div className="font-medium">{s.customerName}</div>{s.customer?.phone && <div className="text-slate-500">{s.customer.phone}</div>}</div>
        <div><div className="text-slate-500">Date</div><div className="font-medium">{new Date(s.date).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div></div>
        <div><div className="text-slate-500">Payment</div><div className="font-medium uppercase">{s.paymentMethod}</div></div>
        <div><div className="text-slate-500">Sold by</div><div className="font-medium">{s.createdBy?.name || '-'}</div></div>
        {s.notes && <div className="sm:col-span-4"><div className="text-slate-500">Notes</div><div>{s.notes}</div></div>}
      </div>

      <div className="card !p-0 overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Item</th><th className="px-4 py-3 text-right">Qty</th><th className="px-4 py-3 text-right">Price</th><th className="px-4 py-3 text-right">Discount</th><th className="px-4 py-3 text-right">GST</th><th className="px-4 py-3 text-right">Amount</th></tr></thead>
          <tbody>
            {s.items.map((i) => (
              <tr key={i.product} className="border-t border-slate-100">
                <td className="px-4 py-2.5"><div className="font-medium">{i.name}</div><div className="text-xs text-slate-500">{i.sku}</div></td>
                <td className="px-4 py-2.5 text-right">{i.quantity}</td>
                <td className="px-4 py-2.5 text-right">{formatCurrency(i.unitPrice)}</td>
                <td className="px-4 py-2.5 text-right">{i.discount ? formatCurrency(i.discount) : '-'}</td>
                <td className="px-4 py-2.5 text-right">{formatCurrency(i.gstAmount)} <span className="text-xs text-slate-400">({i.gstPercent}%)</span></td>
                <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(i.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto w-full max-w-xs space-y-1 border-t border-slate-200 p-4 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{formatCurrency(s.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Discount</span><span>- {formatCurrency(s.discountTotal)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">{s.pricesIncludeGst ? 'GST (included)' : 'GST'}</span><span>{formatCurrency(s.gstAmount)}</span></div>
          <div className="flex justify-between text-lg font-semibold"><span>Total</span><span>{formatCurrency(s.totalAmount)}</span></div>
          {s.profit !== undefined && s.status !== 'cancelled' && <div className="flex justify-between border-t border-slate-100 pt-2 text-emerald-700"><span>Profit (excl. GST)</span><b>{formatCurrency(s.profit)}</b></div>}
        </div>
      </div>

      {cancelOpen && (
        <Modal title="Cancel this sale?" onClose={() => setCancelOpen(false)}>
          <form onSubmit={cancel} className="space-y-4">
            {formError && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</div>}
            <p className="text-sm text-slate-600">All items go back into stock and the invoice is marked cancelled (the record is kept). For a customer returning goods later, use Returns instead.</p>
            <div><Label required>Reason</Label><input required className={inputCls} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Close</button>
              <button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">{busy && <Loader2 size={16} className="animate-spin" />} Cancel sale</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
