import mongoose from 'mongoose';

// Singleton document: always fetch with Setting.getSingleton()
const schema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    shopName: { type: String, default: 'My Mobile Accessories Shop' },
    address: String,
    phone: String,
    email: String,
    gstin: String,
    currency: { type: String, default: '₹' },
    pricesIncludeGst: { type: Boolean, default: false }, // true = selling prices already contain GST (MRP style)
    defaultMinStock: { type: Number, default: 5, min: 0 },
    saleInvoicePrefix: { type: String, default: 'INV' },
    purchaseInvoicePrefix: { type: String, default: 'PUR' },
    invoiceFooter: { type: String, default: 'Thank you for shopping with us!' },
  },
  { timestamps: true }
);

schema.statics.getSingleton = async function () {
  return this.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { new: true, upsert: true });
};

export default mongoose.model('Setting', schema);
