import { Loader2, CheckCircle2 } from 'lucide-react';
import StockBadge from './ui/StockBadge';

export const inputCls = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20';

export function Label({ children, required }) {
  return <label className="mb-1 block text-sm font-medium">{children}{required && <span className="text-red-500"> *</span>}</label>;
}

// Info strip shown once a product is selected
export function ProductInfo({ product }) {
  return (
    <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-4">
      <div><span className="text-slate-500">Current stock</span><div className="mt-0.5"><StockBadge status={product.stockStatus} quantity={product.currentStock} /></div></div>
      <div><span className="text-slate-500">Minimum level</span><div className="font-medium">{product.minStockLevel}</div></div>
      <div><span className="text-slate-500">Purchase price</span><div className="font-medium">₹{product.purchasePrice}</div></div>
      <div><span className="text-slate-500">Selling price</span><div className="font-medium">₹{product.sellingPrice}</div></div>
    </div>
  );
}

export function SuccessPanel({ result }) {
  if (!result) return null;
  return (
    <div className="flex items-start gap-3 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
      <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
      <div>
        <div className="font-medium">{result.name}</div>
        <div>Stock {result.previous} → <b>{result.updated}</b></div>
      </div>
    </div>
  );
}

export function SubmitButton({ busy, children, disabled }) {
  return <button disabled={busy || disabled} className="btn-primary disabled:opacity-60">{busy && <Loader2 size={16} className="animate-spin" />}{children}</button>;
}

// Apply API response to the selected product so the screen shows the new stock immediately
export const applyResult = (product, data) => {
  const updated = data.product.currentStock;
  const status = updated <= 0 ? 'out' : updated <= product.minStockLevel ? 'low' : 'ok';
  return { ...product, currentStock: updated, stockStatus: status, ...(data.product.purchasePrice !== undefined ? { purchasePrice: data.product.purchasePrice } : {}) };
};
