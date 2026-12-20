import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String,
    sku: String,
    quantity: { type: Number, required: true, min: [1, 'Quantity must be at least 1'] },
    unitPrice: { type: Number, required: true, min: 0 },      // per unit, excluding GST
    gstPercent: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0 },
    total: { type: Number, required: true, min: 0 },           // line total including GST
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: ['cash', 'upi', 'card', 'bank', 'other'], default: 'cash' },
    date: { type: Date, default: Date.now },
    note: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: true }
);

const schema = new mongoose.Schema(
  {
    invoiceNo: { type: String, required: true, unique: true },
    supplierInvoiceNo: { type: String, trim: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: [true, 'Supplier is required'] },
    items: { type: [itemSchema], validate: [(v) => v.length > 0, 'At least one item is required'] },
    subtotal: { type: Number, required: true },               // before GST
    gstAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    paidAmount: { type: Number, default: 0, min: 0 },
    payments: [paymentSchema],
    paymentMethod: { type: String, enum: ['cash', 'upi', 'card', 'bank', 'credit', 'other'], default: 'cash' },
    status: { type: String, enum: ['received', 'cancelled'], default: 'received' },
    cancelledAt: Date,
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cancelReason: String,
    date: { type: Date, default: Date.now },
    notes: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

schema.virtual('dueAmount').get(function () {
  return Math.max(+(this.totalAmount - this.paidAmount).toFixed(2), 0);
});
schema.virtual('paymentStatus').get(function () {
  if (this.status === 'cancelled') return 'cancelled';
  if (this.dueAmount <= 0.005) return 'paid';
  return this.paidAmount > 0 ? 'partial' : 'unpaid';
});

schema.index({ date: -1 });
schema.index({ supplier: 1, date: -1 });
schema.index({ status: 1, date: -1 });

export default mongoose.model('Purchase', schema);
