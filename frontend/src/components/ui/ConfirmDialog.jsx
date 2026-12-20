import { Loader2 } from 'lucide-react';
import Modal from './Modal';

export default function ConfirmDialog({ title = 'Are you sure?', message, confirmText = 'Delete', busy, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancel</button>
        <button onClick={onConfirm} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
          {busy && <Loader2 size={16} className="animate-spin" />} {confirmText}
        </button>
      </div>
    </Modal>
  );
}
