import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, PackageX, Info, CheckCheck, Loader2, CheckCircle2 } from 'lucide-react';
import api from '../api/axios';
import { useAlerts } from '../context/AlertsContext';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/getErrorMessage';
import { timeAgo } from '../utils/format';
import Pagination from '../components/ui/Pagination';

const ICON = {
  low_stock: { Icon: AlertTriangle, cls: 'bg-orange-100 text-orange-600' },
  out_of_stock: { Icon: PackageX, cls: 'bg-red-100 text-red-600' },
  system: { Icon: Info, cls: 'bg-blue-100 text-blue-600' },
};

export default function Notifications() {
  const toast = useToast();
  const { refresh: refreshBadges } = useAlerts();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => { setPage(1); }, [unreadOnly]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/notifications', { params: { page, limit: 15, unread: unreadOnly || undefined } });
      setRows(res.data.data); setPagination(res.data.pagination);
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }, [page, unreadOnly]);
  useEffect(() => { load(); }, [load]);

  const markRead = async (n) => {
    if (n.isRead) return;
    try {
      await api.put(`/notifications/${n._id}/read`);
      setRows((r) => r.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
      refreshBadges();
    } catch (err) { toast.error(getErrorMessage(err)); }
  };

  const markAll = async () => {
    try { await api.put('/notifications/read-all'); toast.success('All notifications marked as read'); refreshBadges(); load(); }
    catch (err) { toast.error(getErrorMessage(err)); }
  };

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Notifications</h1>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} /> Unread only</label>
          <button onClick={markAll} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"><CheckCheck size={15} /> Mark all read</button>
        </div>
      </div>

      <div className="card !p-0">
        {loading && <div className="py-10 text-center"><Loader2 className="mx-auto animate-spin text-slate-400" /></div>}
        {!loading && error && <p className="py-10 text-center text-red-600">{error}</p>}
        {!loading && !error && rows.length === 0 && <p className="py-10 text-center text-slate-500">{unreadOnly ? 'No unread notifications.' : 'No notifications yet. Stock alerts will appear here automatically.'}</p>}
        {!loading && rows.map((n) => {
          const { Icon, cls } = ICON[n.type] || ICON.system;
          return (
            <div key={n._id} onClick={() => markRead(n)} className={`flex cursor-pointer items-start gap-3 border-b border-slate-100 p-4 last:border-0 hover:bg-slate-50 ${n.isRead ? '' : 'bg-blue-50/40'}`}>
              <div className={`rounded-lg p-2 ${cls}`}><Icon size={18} /></div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{n.title}</span>
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-blue-600" aria-label="Unread" />}
                  {n.resolved && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700"><CheckCircle2 size={12} /> Resolved</span>}
                </div>
                <p className="text-sm text-slate-600">{n.message}</p>
                <div className="mt-1 flex items-center gap-3 text-xs text-slate-400">
                  <span>{timeAgo(n.createdAt)}</span>
                  {n.product && !n.resolved && <Link to={`/stock/in?product=${n.product._id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-navy-700 hover:underline">Restock →</Link>}
                </div>
              </div>
            </div>
          );
        })}
        <Pagination pagination={pagination} onPage={setPage} />
      </div>
    </div>
  );
}
