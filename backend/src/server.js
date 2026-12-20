import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { rebuildAlerts } from './services/notificationService.js';

const PORT = process.env.PORT || 5000;

const start = async () => {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
      throw new Error('JWT_SECRET is missing or too short (use at least 16 random characters) in .env');
    }
    if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.startsWith('change_this')) {
      throw new Error('Replace the default JWT_SECRET before running in production');
    }
    await connectDB();
    // Catch up on any stock alerts missed while the server was off
    rebuildAlerts().then((r) => console.log(`Stock alerts checked: ${r.active} need attention`)).catch((e) => console.error('Alert scan failed:', e.message));
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
};

start();
