import { Link } from 'react-router-dom';
import { Menu, Bell, LogOut, UserCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAlerts } from '../../context/AlertsContext';

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
  const { unread } = useAlerts();
  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4">
      <button className="lg:hidden" onClick={onMenu} aria-label="Open menu"><Menu size={22} /></button>
      <div className="hidden text-sm text-slate-500 lg:block">Mobile Accessories Shop</div>
      <div className="flex items-center gap-2">
        <Link to="/notifications" className="relative rounded-full p-2 hover:bg-slate-100" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
          <Bell size={20} />
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">{unread > 99 ? '99+' : unread}</span>}
        </Link>
        <Link to="/profile" className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-100">
          <UserCircle size={22} className="text-slate-500" />
          <span className="hidden sm:block">
            <span className="block leading-4">{user.name}</span>
            <span className="block text-xs capitalize text-slate-400">{user.role}</span>
          </span>
        </Link>
        <button onClick={logout} className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-red-600" aria-label="Log out" title="Log out">
          <LogOut size={20} />
        </button>
      </div>
    </header>
  );
}
