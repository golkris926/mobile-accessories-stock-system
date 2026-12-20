import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import api from '../api/axios';
import { getErrorMessage } from '../utils/getErrorMessage';
import { formatCurrency, formatDate } from '../utils/format';

const COND = { good: 'bg-emerald-100 text-emerald-700', damaged: 'bg-orange-100 text-orange-700', defective: 'bg-red-100 text-red-700' };

export default function ReturnDetail() {
  const { id } = useParams();
  const [r, setR] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get(`/returns/${id}`).then((x) => setR(x.data.data)).catch((e) => setError(getErrorMessage(e))); }, [id]);

  if (error) return <div className="card max-w-md text-red-600">{error}</div>;
  if (!r) return <Loader2 className="mx-auto mt-20 animate-spin text-slate-400" />;
  const customer = r.type === 'customer';

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/returns" className="rounded-lg p-2 hover:bg-slate-200" aria-label="Back"><ArrowLeft size={20} /></Link>
        <h1 className="text-2xl font-semibold">{r.returnNo}</h1>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${customer ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>{customer ? 'Customer return' : 'Supplier return'}</span>
      </div>

      <div className="card grid gap-4 text-sm sm:grid-cols-4">
        <div><div className="text-slate-500">{customer ? 'Customer' : 'Supplier'}</div><div className="font-medium">{customer ? r.customerName : r.supplier?.name}</div></div>
        {customer && <div><div className="text-slate-500">Original sale</div>{r.sale ? <Link className="font-medium text-navy-700 hover:underline" to={`/sales/${r.sale._id}`}>{r.sale.invoiceNo}</Link> : '-'}</div>}
        <div><div className="text-slate-500">Date</div><div className="font-medium">{formatDate(r.date)}</div></div>
        <div><div className="text-slate-500">Entered by</div><div className="font-medium">{r.createdBy?.name || '-'}</div></div>
        <div className="sm:col-span-4"><div className="text-slate-500">Reason</div><div>{r.reason}</div>{r.notes && <div className="mt-1 text-slate-500">{r.notes}</div>}</div>
      </div>

      <div className="card !p-0 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Item</th><th className="px-4 py-3 text-right">Qty</th><th className="px-4 py-3">Condition</th><th className="px-4 py-3">{customer ? 'Back in stock?' : 'Sent out of stock'}</th><th className="px-4 py-3 text-right">Value</th></tr></thead>
          <tbody>
            {r.items.map((i) => (
              <tr key={i.product} className="border-t border-slate-100">
                <td className="px-4 py-2.5"><div className="font-medium">{i.name}</div><div className="text-xs text-slate-500">{i.sku}</div></td>
                <td className="px-4 py-2.5 text-right">{i.quantity}</td>
                <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${COND[i.condition]}`}>{i.condition}</span></td>
                <td className="px-4 py-2.5">{customer ? (i.restocked ? 'Yes, restocked' : 'No') : 'Yes'}</td>
                <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(i.refund)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto w-full max-w-xs space-y-1 border-t border-slate-200 p-4 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Value of items</span><span>{formatCurrency(r.totalValue)}</span></div>
          <div className="flex justify-between text-lg font-semibold"><span>{customer ? 'Refunded' : 'Credited'}</span><span>{formatCurrency(r.refundAmount)}</span></div>
          <div className="flex justify-between text-slate-500"><span>Method</span><span className="uppercase">{r.refundMethod}</span></div>
        </div>
      </div>
    </div>
  );
}
