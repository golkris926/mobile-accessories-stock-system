import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    type: { type: String, enum: ['low_stock', 'out_of_stock', 'system'], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    isRead: { type: Boolean, default: false },
    resolved: { type: Boolean, default: false }, // true once the stock problem is fixed
  },
  { timestamps: true }
);

schema.index({ isRead: 1, createdAt: -1 });
schema.index({ product: 1, resolved: 1, type: 1 });

export default mongoose.model('Notification', schema);
