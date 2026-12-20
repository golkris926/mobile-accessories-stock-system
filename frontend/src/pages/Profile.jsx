import { useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/getErrorMessage';

export default function Profile() {
  const { user } = useAuth();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (form.newPassword !== form.confirm) return setMsg({ ok: false, text: 'New passwords do not match' });
    setBusy(true);
    try {
      await api.put('/auth/change-password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setMsg({ ok: true, text: 'Password updated successfully' });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setMsg({ ok: false, text: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const input = 'mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy-700';

  return (
    <div className="max-w-md space-y-4">
      <h1 className="text-2xl font-semibold">My Profile</h1>
      <div className="card text-sm">
        <p><span className="text-slate-500">Name:</span> {user.name}</p>
        <p><span className="text-slate-500">Email:</span> {user.email}</p>
        <p><span className="text-slate-500">Role:</span> <span className="capitalize">{user.role}</span></p>
      </div>
      <form onSubmit={submit} className="card">
        <h2 className="mb-4 font-medium">Change password</h2>
        {msg && <div className={`mb-4 rounded-lg px-3 py-2 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
        <input type="password" required placeholder="Current password" className={input} value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />
        <input type="password" required minLength={6} placeholder="New password" className={input} value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />
        <input type="password" required placeholder="Confirm new password" className={input} value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        <button disabled={busy} className="btn-primary disabled:opacity-60">Update password</button>
      </form>
    </div>
  );
}
