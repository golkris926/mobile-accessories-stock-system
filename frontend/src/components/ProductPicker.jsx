import { useEffect, useRef, useState } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import api from '../api/axios';
import useDebounce from '../hooks/useDebounce';
import StockBadge from './ui/StockBadge';

// Search-as-you-type product selector. value = selected product object (or null).
export default function ProductPicker({ value, onChange, disabled }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(query, 300);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setBusy(true);
    api.get('/products', { params: { search: debounced || undefined, limit: 8, isActive: true, sortBy: 'name', order: 'asc' } })
      .then((res) => !cancelled && setResults(res.data.data))
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setBusy(false));
    return () => { cancelled = true; };
  }, [debounced, open]);

  useEffect(() => {
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
        <div>
          <div className="text-sm font-medium">{value.name}</div>
          <div className="text-xs text-slate-500">{value.sku}</div>
        </div>
        {!disabled && <button type="button" onClick={() => onChange(null)} className="text-slate-400 hover:text-red-600" aria-label="Change product"><X size={18} /></button>}
      </div>
    );
  }

  return (
    <div ref={box} className="relative">
      <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
      <input
        value={query} placeholder="Search product name or SKU…" autoComplete="off"
        onFocus={() => setOpen(true)} onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20"
      />
      {open && (
        <div className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {busy && <div className="p-3 text-center"><Loader2 size={16} className="mx-auto animate-spin text-slate-400" /></div>}
          {!busy && results.length === 0 && <div className="p-3 text-center text-sm text-slate-500">No products found</div>}
          {!busy && results.map((p) => (
            <button type="button" key={p._id} onClick={() => { onChange(p); setOpen(false); setQuery(''); }}
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-slate-50">
              <span><span className="block text-sm font-medium">{p.name}</span><span className="block text-xs text-slate-500">{p.sku}</span></span>
              <StockBadge status={p.stockStatus} quantity={p.currentStock} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
