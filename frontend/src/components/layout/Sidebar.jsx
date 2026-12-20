import { NavLink } from 'react-router-dom';
import { Smartphone, X } from 'lucide-react';
import { navItems } from '../../utils/navigation';
import { useAuth } from '../../context/AuthContext';
import { useAlerts } from '../../context/AlertsContext';

export default function Sidebar({ open, onClose }) {
  const { isAdmin } = useAuth();
  const { lowStock, outOfStock } = useAlerts();
  const alertCount = lowStock + outOfStock;
  const items = navItems.filter((n) => !n.adminOnly || isAdmin);
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 text-slate-300 transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5 text-white">
          <div className="flex items-center gap-2 font-semibold">
            <Smartphone size={22} className="text-emerald-400" /> Stock Manager
          </div>
          <button className="lg:hidden" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-6">
          {items.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                  isActive ? 'bg-navy-700 text-white' : 'hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              <Icon size={18} /> <span className="flex-1">{label}</span>
              {path === '/stock/alerts' && alertCount > 0 && (
                <span className={`rounded-full px-1.5 text-[11px] font-semibold text-white ${outOfStock > 0 ? 'bg-red-600' : 'bg-orange-500'}`}>{alertCount}</span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
