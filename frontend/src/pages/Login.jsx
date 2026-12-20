import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Smartphone, Loader2, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/getErrorMessage';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email.trim(), form.password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-900 p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-navy-800 text-emerald-400">
            <Smartphone />
          </div>
          <h1 className="text-xl font-semibold">Stock Manager</h1>
          <p className="text-sm text-slate-500">Sign in to your shop account</p>
        </div>

        {error && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</div>}

        <label className="mb-1 block text-sm font-medium">Email</label>
        <input
          type="email" required autoFocus autoComplete="username"
          className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20"
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
        />

        <label className="mb-1 block text-sm font-medium">Password</label>
        <div className="relative mb-6">
          <input
            type={show ? 'text' : 'password'} required autoComplete="current-password"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20"
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-2 text-slate-400" aria-label="Toggle password visibility">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <button disabled={busy} className="btn-primary w-full justify-center disabled:opacity-60">
          {busy && <Loader2 size={16} className="animate-spin" />} Sign in
        </button>
      </form>
    </div>
  );
}
