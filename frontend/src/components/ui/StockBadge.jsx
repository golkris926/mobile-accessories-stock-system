const styles = {
  ok: 'bg-emerald-100 text-emerald-700',
  low: 'bg-orange-100 text-orange-700',
  out: 'bg-red-100 text-red-700',
};
const labels = { ok: 'In stock', low: 'Low stock', out: 'Out of stock' };

// Green = available, orange = low, red = out of stock
export default function StockBadge({ status, quantity }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      {quantity !== undefined && <b>{quantity}</b>} {labels[status]}
    </span>
  );
}
