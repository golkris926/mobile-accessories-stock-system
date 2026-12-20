import mongoose from 'mongoose';

export const EXPENSE_CATEGORIES = ['rent', 'salary', 'electricity', 'transport', 'maintenance', 'marketing', 'other'];

const schema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true },
    category: { type: String, enum: EXPENSE_CATEGORIES, default: 'other' },
    amount: { type: Number, required: true, min: [0.01, 'Amount must be greater than 0'] },
    paymentMethod: { type: String, enum: ['cash', 'upi', 'card', 'bank', 'other'], default: 'cash' },
    date: { type: Date, default: Date.now },
    notes: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

schema.index({ date: -1 });
schema.index({ category: 1, date: -1 });

export default mongoose.model('Expense', schema);
