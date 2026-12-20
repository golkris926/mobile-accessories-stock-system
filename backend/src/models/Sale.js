import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String,
    sku: String,
    quantity: { type: Number, required: true, min: [1, 'Quantity must be at least 1'] },
    unitPrice: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, required: true, min: 0 }, // snapshot so profit stays correct if prices change later
    discount: { type: Number, default: 0, min: 0 },       // rupees off this whole line
    gstPercent: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0 },
    total: { type: Number, required: true, min: 0 },      // what the customer pays for this line
    returnedQty: { type: Number, default: 0, min: 0 },    // how many of this line the customer has returned
  },
  { _id: false }
);

const schema = new mongoose.Schema(
  {
    invoiceNo: { type: String, required: true, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    customerName: { type: String, default: 'Walk-in Customer', trim: true },
    items: { type: [itemSchema], validate: [(v) => v.length > 0, 'At least one item is required'] },
    subtotal: { type: Number, required: true },        // sum of quantity x price, before discount
    discountTotal: { type: Number, default: 0 },
    gstAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    profit: { type: Number, default: 0 },              // excludes GST
    pricesIncludeGst: { type: Boolean, default: false }, // how this invoice was calculated
    paymentMethod: { type: String, enum: ['cash', 'upi', 'card', 'other'], default: 'cash' },
    status: { type: String, enum: ['completed', 'returned', 'partially_returned', 'cancelled'], default: 'completed' },
    cancelledAt: Date,
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cancelReason: String,
    date: { type: Date, default: Date.now },
    notes: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

schema.index({ date: -1 });
schema.index({ customer: 1, date: -1 });
schema.index({ status: 1, date: -1 });
schema.index({ 'items.product': 1 });

export default mongoose.model('Sale', schema);
