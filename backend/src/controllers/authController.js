import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signToken } from '../utils/token.js';
import { logAudit } from '../utils/audit.js';

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  // Same message for unknown email and wrong password (don't reveal which accounts exist)
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'This account is disabled. Contact the shop admin.');

  user.lastLogin = new Date();
  await user.save({ validateModifiedOnly: true });
  await logAudit(req, 'LOGIN', 'User', user._id, {}, user);

  res.json({ success: true, token: signToken(user._id), user });
});

// GET /api/auth/me
export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});

// POST /api/auth/logout  (JWT is stateless; this just records the event)
export const logout = asyncHandler(async (req, res) => {
  await logAudit(req, 'LOGOUT', 'User', req.user._id);
  res.json({ success: true, message: 'Logged out' });
});

// PUT /api/auth/change-password
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.comparePassword(currentPassword))) throw new ApiError(400, 'Current password is incorrect');
  if (currentPassword === newPassword) throw new ApiError(400, 'New password must be different');

  user.password = newPassword; // hashed by the pre-save hook
  await user.save();
  await logAudit(req, 'CHANGE_PASSWORD', 'User', user._id);
  res.json({ success: true, message: 'Password updated' });
});
