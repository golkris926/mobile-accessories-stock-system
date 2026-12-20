import { useLocation } from 'react-router-dom';
import { navItems } from '../utils/navigation';

export default function ComingSoon() {
  const { pathname } = useLocation();
  const item = navItems.find((n) => n.path === pathname);
  return (
    <div className="card max-w-lg">
      <h1 className="text-xl font-semibold">{item?.label || 'Page'}</h1>
      <p className="mt-2 text-sm text-slate-500">This module will be built in an upcoming step.</p>
    </div>
  );
}
