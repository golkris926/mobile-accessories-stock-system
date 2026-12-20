import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true },
    sku: { type: String, required: [true, 'SKU is required'], unique: true, uppercase: true, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: [true, 'Category is required'] },
    brand: { type: mongoose.Schema.Types.ObjectId, ref: 'Brand' },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
    purchasePrice: { type: Number, required: true, min: [0, 'Purchase price cannot be negative'] },
    sellingPrice: { type: Number, required: true, min: [0, 'Selling price cannot be negative'] },
    mrp: { type: Number, required: true, min: [0, 'MRP cannot be negative'] },
    discount: { type: Number, default: 0, min: 0, max: 100 }, // percent, applied on selling price
    gstPercent: { type: Number, default: 18, min: 0, max: 100 },
    currentStock: { type: Number, default: 0, min: [0, 'Stock cannot be negative'] },
    minStockLevel: { type: Number, default: 5, min: 0 },
    image: { type: String },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.virtual('stockStatus').get(function () {
  if (this.currentStock <= 0) return 'out';
  if (this.currentStock <= this.minStockLevel) return 'low';
  return 'ok';
});
// Profit per unit after discount, before GST (GST is collected for the government, not profit)
productSchema.virtual('profitPerUnit').get(function () {
  const net = this.sellingPrice * (1 - (this.discount || 0) / 100);
  return +(net - this.purchasePrice).toFixed(2);
});

productSchema.index({ name: 'text', sku: 'text' });
productSchema.index({ category: 1 });
productSchema.index({ brand: 1 });
productSchema.index({ currentStock: 1 });

export default mongoose.model('Product', productSchema);
