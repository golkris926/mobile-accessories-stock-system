// Money is calculated in whole paise (integers) so 0.1 + 0.2 style errors can never creep into invoices.
export const toPaise = (rupees) => Math.round(Number(rupees) * 100);
export const toRupees = (paise) => paise / 100;
