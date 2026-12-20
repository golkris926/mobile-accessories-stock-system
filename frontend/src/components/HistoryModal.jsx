import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from './ui/Modal';
import api from '../api/axios';
import { formatCurrency, formatDate } from '../utils/format';
import { getErrorMessage } from '../utils/getErrorMessage';

// Transaction history of a customer (sales) or supplier (purchases)
export default function HistoryModal({ endpoint, record, onClose }) {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    api.get(`${endpoint}/${record._id}/history`)
      .then((res) => setState({ ...res.data.data }))
      .catch((err) => setState({ error: getErrorMessage(err) }));
  }, [endpoint, record._id]);

  return (
    <Modal title={`${record.name} – transactions`} onClose={onClose} wide>
      {state.loading && <Loader2 className="mx-auto animate-spin text-slate-400" />}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.records && (
        <>
          <div className="mb-4 flex gap-6 text-sm">
            <div><span className="text-slate-500">Transactions</span><p className="text-lg font-semibold">{state.count}</p></div>
            <div><span className="text-slate-500">Total value</span><p className="text-lg font-semibold">{formatCurrency(state.totalAmount)}</p></div>
          </div>
          {state.records.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No transactions yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Invoice</th><th>Date</th><th className="text-right">Amount</th></tr></thead>
                <tbody>
                  {state.records.map((r) => (
                    <tr key={r._id} className="border-t border-slate-100">
                      <td className="py-2 font-medium">{r.invoiceNo}</td>
                      <td>{formatDate(r.date)}</td>
                      <td className="text-right">{formatCurrency(r.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
