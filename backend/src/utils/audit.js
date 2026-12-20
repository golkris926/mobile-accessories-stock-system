import { AuditLog } from '../models/index.js';

/**
 * Record an important operation. Never throws: a logging failure must not break the real operation.
 * @param {object} req      Express request (req.user is used when present)
 * @param {string} action   e.g. LOGIN, CREATE, UPDATE, DELETE, STOCK_IN
 * @param {string} entity   e.g. User, Product
 * @param {*} entityId
 * @param {object} details  any extra info
 * @param {object} [actor]  override user (used at login, before req.user exists)
 */
export const logAudit = async (req, action, entity, entityId, details = {}, actor = null) => {
  try {
    const user = actor || req.user;
    await AuditLog.create({
      user: user?._id,
      userName: user?.name,
      action,
      entity,
      entityId,
      details,
      ip: req.ip,
    });
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
};
