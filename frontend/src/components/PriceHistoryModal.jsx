import { useEffect, useState } from 'react';
import { Loader2, ArrowRight } from 'lucide-react';
import Modal from './ui/Modal';
import api from '../api/axios';
import { formatCurrency } from '../utils/format';
import { getErrorMessage } from '../utils/getErrorMessage';

const LABELS = { purchasePrice: 'Purchase', sellingPrice: 'Selling', mrp: 'MRP', discount: 'Discount %', gstPercent: 'GST %' };
const isMoney = (k) => ['purchasePrice', 'sellingPrice', 'mrp'].includes(k);
const show = (k, v) => (isMoney(k) ? formatCurrency(v) : `${v}%`);

export default function PriceHistoryModal({ product, onClose }) {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    api.get(`/products/${product._id}/price-history`)
      .then((res) => setState({ rows: res.data.data }))
      .catch((err) => setState({ error: getErrorMessage(err) }));
  }, [product._id]);

  return (
    <Modal title={`Price history – ${product.name}`} onClose={onClose} wide>
      {state.loading && <Loader2 className="mx-auto animate-spin text-slate-400" />}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.rows?.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No price changes recorded yet.</p>}
      <div className="space-y-3">
        {state.rows?.map((r) => (
          <div key={r._id} className="rounded-lg border border-slate-200 p-3 text-sm">
            <div className="mb-2 text-xs text-slate-500">
              {new Date(r.createdAt).toLocaleString('en-IN')} · by {r.changedBy?.name || 'unknown'}
            </div>
            <ul className="space-y-1">
              {Object.keys(LABELS).filter((k) => r.oldPrices?.[k] !== r.newPrices?.[k]).map((k) => (
                <li key={k} className="flex items-center gap-2">
                  <span className="w-24 text-slate-500">{LABELS[k]}</span>
                  <span>{show(k, r.oldPrices[k])}</span><ArrowRight size={14} className="text-slate-400" /><b>{show(k, r.newPrices[k])}</b>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
