import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// <ProtectedRoute /> = must be logged in;  <ProtectedRoute roles={['admin']} /> = must also have the role
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin text-slate-400" /></div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="card max-w-md">
        <h1 className="text-lg font-semibold text-red-600">Access denied</h1>
        <p className="mt-1 text-sm text-slate-500">Only {roles.join(' / ')} users can open this page.</p>
      </div>
    );
  }
  return <Outlet />;
}
