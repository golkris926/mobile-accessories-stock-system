import api from '../api/axios';

// The invoice endpoint needs the login token, so fetch it as a file and save it from the browser
export const downloadInvoice = async (id, invoiceNo) => {
  const res = await api.get(`/sales/${id}/invoice`, { responseType: 'blob' });
  const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoiceNo}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
