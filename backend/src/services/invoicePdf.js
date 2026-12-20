import PDFDocument from 'pdfkit';

// Built-in PDF fonts have no rupee glyph, so amounts are printed as "Rs."
const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateStr = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const COLS = [ // x positions and widths on an A4 page with 40pt margins
  { key: 'n', label: '#', x: 40, w: 22, align: 'left' },
  { key: 'name', label: 'Item', x: 64, w: 190, align: 'left' },
  { key: 'qty', label: 'Qty', x: 256, w: 34, align: 'right' },
  { key: 'rate', label: 'Rate', x: 292, w: 70, align: 'right' },
  { key: 'disc', label: 'Discount', x: 364, w: 62, align: 'right' },
  { key: 'gst', label: 'GST', x: 428, w: 50, align: 'right' },
  { key: 'amount', label: 'Amount', x: 480, w: 75, align: 'right' },
];

export const buildInvoicePdf = ({ sale, shop }) => {
  const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true, info: { Title: `Invoice ${sale.invoiceNo}` } });

  // ----- header -----
  doc.fontSize(20).font('Helvetica-Bold').text(shop.shopName || 'Shop', 40, 40);
  doc.fontSize(9).font('Helvetica').fillColor('#475569');
  if (shop.address) doc.text(shop.address, { width: 300 });
  if (shop.phone) doc.text(`Phone: ${shop.phone}`);
  if (shop.gstin) doc.text(`GSTIN: ${shop.gstin}`);
  doc.fillColor('#000').fontSize(16).font('Helvetica-Bold').text('INVOICE', 380, 40, { width: 175, align: 'right' });
  doc.fontSize(9).font('Helvetica').text(`No: ${sale.invoiceNo}`, 380, 62, { width: 175, align: 'right' });
  doc.text(`Date: ${dateStr(sale.date)}`, 380, 76, { width: 175, align: 'right' });
  doc.text(`Payment: ${String(sale.paymentMethod).toUpperCase()}`, 380, 90, { width: 175, align: 'right' });

  let y = Math.max(doc.y, 110) + 10;
  doc.moveTo(40, y).lineTo(555, y).strokeColor('#cbd5e1').stroke();
  y += 10;
  doc.fontSize(9).fillColor('#64748b').text('BILLED TO', 40, y);
  doc.fontSize(11).fillColor('#000').font('Helvetica-Bold').text(sale.customerName || 'Walk-in Customer', 40, y + 12);
  y += 40;

  const header = () => {
    doc.rect(40, y, 515, 20).fill('#0f172a');
    doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9);
    COLS.forEach((c) => doc.text(c.label, c.x + 2, y + 6, { width: c.w - 4, align: c.align }));
    y += 24;
    doc.font('Helvetica').fillColor('#000');
  };
  header();

  sale.items.forEach((it, i) => {
    const cells = {
      n: String(i + 1), name: `${it.name}${it.sku ? ` (${it.sku})` : ''}`, qty: String(it.quantity), rate: money(it.unitPrice),
      disc: it.discount ? money(it.discount) : '-', gst: `${it.gstPercent}%`, amount: money(it.total),
    };
    doc.fontSize(9);
    // Long names wrap onto extra lines (never cut off); the row grows to fit
    const nameH = doc.heightOfString(cells.name, { width: COLS[1].w - 4 });
    const rowH = Math.max(16, nameH + 6);
    if (y + rowH > 740) { doc.addPage(); y = 40; header(); }
    COLS.forEach((c) => doc.text(cells[c.key], c.x + 2, y, { width: c.w - 4, align: c.align, lineBreak: c.key === 'name' }));
    y += rowH;
    doc.moveTo(40, y - 3).lineTo(555, y - 3).strokeColor('#e2e8f0').stroke();
  });

  // ----- totals -----
  if (y > 640) { doc.addPage(); y = 40; }
  y += 8;
  const row = (label, value, bold = false) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 12 : 10).fillColor('#000');
    doc.text(label, 330, y, { width: 120 });
    doc.text(value, 440, y, { width: 115, align: 'right' });
    y += bold ? 20 : 16;
  };
  row('Subtotal', money(sale.subtotal));
  if (sale.discountTotal > 0) row('Discount', `- ${money(sale.discountTotal)}`);
  row(sale.pricesIncludeGst ? 'GST (included)' : 'GST', money(sale.gstAmount));
  doc.moveTo(330, y).lineTo(555, y).strokeColor('#0f172a').stroke(); y += 6;
  row('Total', money(sale.totalAmount), true);

  if (sale.notes) { y += 6; doc.font('Helvetica').fontSize(9).fillColor('#475569').text(`Note: ${sale.notes}`, 40, y, { width: 280 }); }
  doc.font('Helvetica').fillColor('#475569').fontSize(9).text(shop.invoiceFooter || 'Thank you for shopping with us!', 40, 790, { width: 515, align: 'center' });

  if (sale.status === 'cancelled') {
    doc.save().rotate(-30, { origin: [297, 420] }).font('Helvetica-Bold').fontSize(64).fillColor('#dc2626').opacity(0.18)
      .text('CANCELLED', 40, 390, { width: 515, align: 'center', lineBreak: false }).restore();
  }
  doc.end();
  return doc;
};
