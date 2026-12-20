import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { User, Setting, Category, Brand } from '../src/models/index.js';

const run = async () => {
  await connectDB();

  const email = (process.env.ADMIN_EMAIL || 'admin@shop.com').toLowerCase();
  if (!(await User.findOne({ email }))) {
    await User.create({ name: 'Shop Admin', email, password: process.env.ADMIN_PASSWORD || 'Admin@123', role: 'admin' });
    console.log(`Admin created: ${email}`);
  } else console.log('Admin already exists');

  await Setting.getSingleton();

  for (const name of ['Chargers', 'Cables', 'Earphones', 'Phone Cases', 'Screen Guards', 'Power Banks', 'Speakers']) {
    await Category.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
  }
  for (const name of ['Samsung', 'Apple', 'Mi', 'boAt', 'Anker', 'Generic']) {
    await Brand.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
  }
  console.log('Seed complete');
  await mongoose.disconnect();
};

run().catch((e) => { console.error(e); process.exit(1); });
