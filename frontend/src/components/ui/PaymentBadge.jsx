const STYLE = {
  paid: 'bg-emerald-100 text-emerald-700',
  partial: 'bg-orange-100 text-orange-700',
  unpaid: 'bg-red-100 text-red-700',
  cancelled: 'bg-slate-200 text-slate-600',
};
const LABEL = { paid: 'Paid', partial: 'Partly paid', unpaid: 'Unpaid', cancelled: 'Cancelled' };

export default function PaymentBadge({ status }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLE[status]}`}>{LABEL[status]}</span>;
}
