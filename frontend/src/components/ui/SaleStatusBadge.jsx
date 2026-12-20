const STYLE = {
  completed: 'bg-emerald-100 text-emerald-700',
  partially_returned: 'bg-orange-100 text-orange-700',
  returned: 'bg-purple-100 text-purple-700',
  cancelled: 'bg-slate-200 text-slate-600',
};
const LABEL = { completed: 'Completed', partially_returned: 'Part returned', returned: 'Returned', cancelled: 'Cancelled' };

export default function SaleStatusBadge({ status }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLE[status]}`}>{LABEL[status]}</span>;
}
