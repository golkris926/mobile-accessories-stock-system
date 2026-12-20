import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    type: { type: String, enum: ['IN', 'OUT', 'ADJUSTMENT'], required: true },
    previousQty: { type: Number, required: true, min: 0 },
    quantityChanged: { type: Number, required: true }, // signed: +5 or -3
    updatedQty: { type: Number, required: true, min: 0 },
    reasonCode: { type: String, enum: ['opening', 'purchase', 'sale', 'damaged', 'lost', 'other', 'adjustment', 'return'], default: 'other' },
    reason: { type: String, required: [true, 'Reason is required'], trim: true },
    unitPrice: Number,
    referenceType: { type: String, enum: ['Sale', 'Purchase', 'Return', 'Manual'], default: 'Manual' },
    referenceId: { type: mongoose.Schema.Types.ObjectId },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

schema.index({ product: 1, createdAt: -1 });
schema.index({ type: 1, createdAt: -1 });
schema.index({ reasonCode: 1, createdAt: -1 });
schema.index({ createdAt: -1 });

export default mongoose.model('StockMovement', schema);
