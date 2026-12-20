import mongoose from 'mongoose';
import { ApiError } from './ApiError.js';

/**
 * Runs fn(session) inside a MongoDB transaction: everything succeeds together or nothing is saved.
 * enabled=false runs fn(null) with no transaction (for operations that touch a single document).
 */
export const withTransaction = async (fn, enabled = true) => {
  if (!enabled) return fn(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => { result = await fn(session); });
    return result;
  } catch (err) {
    if (/replica set|Transaction numbers/i.test(err.message)) {
      throw new ApiError(500, 'MongoDB must run as a replica set for safe stock transactions. See the setup guide (Step 2).');
    }
    throw err;
  } finally {
    session.endSession();
  }
};
