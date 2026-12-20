import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName: String,
    action: { type: String, required: true }, // e.g. CREATE, UPDATE, DELETE, LOGIN, STOCK_IN
    entity: { type: String, required: true }, // e.g. Product, Sale
    entityId: mongoose.Schema.Types.ObjectId,
    details: mongoose.Schema.Types.Mixed,
    ip: String,
  },
  { timestamps: true }
);

schema.index({ createdAt: -1 });
schema.index({ entity: 1, entityId: 1 });

export default mongoose.model('AuditLog', schema);
