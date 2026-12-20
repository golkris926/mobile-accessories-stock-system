// Same whole-paise maths as the server, so the on-screen preview always matches the saved invoice.
const toPaise = (n) => Math.round((Number(n) || 0) * 100);
const toRupees = (p) => p / 100;

export const calcLines = (lines) => {
  let sub = 0; let gst = 0;
  const out = lines.map((l) => {
    const qty = parseInt(l.quantity, 10) || 0;
    const lineSub = qty * toPaise(l.unitPrice);
    const lineGst = Math.round((lineSub * (parseFloat(l.gstPercent) || 0)) / 100);
    sub += lineSub; gst += lineGst;
    return { subtotal: toRupees(lineSub), gst: toRupees(lineGst), total: toRupees(lineSub + lineGst) };
  });
  return { lines: out, subtotal: toRupees(sub), gst: toRupees(gst), total: toRupees(sub + gst) };
};

// Mirrors the server's invoice maths (see backend saleService.calculateSale)
export const calcSale = (lines, gstInclusive) => {
  let gross = 0, disc = 0, gst = 0, total = 0;
  const out = lines.map((l) => {
    const lineGross = (parseInt(l.quantity, 10) || 0) * toPaise(l.product.sellingPrice);
    const lineDisc = toPaise(l.discount);
    const net = lineGross - Math.min(lineDisc, lineGross);
    const g = l.product.gstPercent || 0;
    const lineGst = gstInclusive ? net - Math.round((net * 100) / (100 + g)) : Math.round((net * g) / 100);
    const lineTotal = gstInclusive ? net : net + lineGst;
    gross += lineGross; disc += Math.min(lineDisc, lineGross); gst += lineGst; total += lineTotal;
    return { gross: toRupees(lineGross), gst: toRupees(lineGst), total: toRupees(lineTotal), discountTooBig: lineDisc > lineGross };
  });
  return { lines: out, subtotal: toRupees(gross), discount: toRupees(disc), gst: toRupees(gst), total: toRupees(total) };
};

// Refund for `qty` more units of a sale line, given `done` already returned. Same cumulative rounding as the server,
// so partial returns always add up to exactly the line total. Returns rupees.
export const lineShare = (totalRupees, lineQty, done, qty) => {
  const t = toPaise(totalRupees);
  return toRupees(Math.round((t * (done + qty)) / lineQty) - Math.round((t * done) / lineQty));
};
export const sumMoney = (nums) => toRupees(nums.reduce((a, n) => a + toPaise(n), 0));
