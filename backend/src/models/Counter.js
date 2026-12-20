import mongoose from 'mongoose';

const schema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });

// Atomic, gap-free-enough sequence for invoice numbers. Pass a session to roll back with a failed transaction.
schema.statics.next = async function (name, session) {
  const doc = await this.findByIdAndUpdate(name, { $inc: { seq: 1 } }, { new: true, upsert: true, session });
  return doc.seq;
};

export default mongoose.model('Counter', schema);
