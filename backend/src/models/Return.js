import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String,
    sku: String,
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },   // customer return: original selling price; supplier return: credit per unit
    // good -> goes back to stock; damaged/defective -> NOT restocked (customer returns)
    condition: { type: String, enum: ['good', 'damaged', 'defective'], default: 'good' },
    restocked: { type: Boolean, default: false },
    refund: { type: Number, default: 0 },                   // value of this line, incl. GST for customer returns
    gstAmount: { type: Number, default: 0 },                // GST inside that refund (customer returns)
    costPrice: { type: Number, default: 0 },                // cost snapshot, so reports can reverse profit correctly
  },
  { _id: false }
);

const schema = new mongoose.Schema(
  {
    returnNo: { type: String, required: true, unique: true },
    type: { type: String, enum: ['customer', 'supplier'], required: true },
    sale: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale' },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase' },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    customerName: String,
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
    items: { type: [itemSchema], validate: [(v) => v.length > 0, 'At least one item is required'] },
    reason: { type: String, required: [true, 'Return reason is required'], trim: true },
    totalValue: { type: Number, default: 0 },               // most that could be refunded
    refundAmount: { type: Number, default: 0, min: 0 },     // actually refunded (customer) / credited by supplier
    refundMethod: { type: String, enum: ['cash', 'upi', 'card', 'bank', 'credit', 'other'], default: 'cash' },
    date: { type: Date, default: Date.now },
    notes: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

schema.index({ date: -1 });
schema.index({ type: 1, date: -1 });
schema.index({ sale: 1 });
schema.index({ supplier: 1, date: -1 });

export default mongoose.model('Return', schema);
