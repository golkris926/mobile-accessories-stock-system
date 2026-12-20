import mongoose from 'mongoose';

const priceSnapshot = { purchasePrice: Number, sellingPrice: Number, mrp: Number, discount: Number, gstPercent: Number };

const schema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    oldPrices: priceSnapshot,
    newPrices: priceSnapshot,
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    note: String,
  },
  { timestamps: true }
);

export default mongoose.model('PriceHistory', schema);
