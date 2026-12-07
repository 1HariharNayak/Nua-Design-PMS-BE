import User from '../models/User.model.js';
import RefreshToken from '../models/RefreshToken.model.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import {
  REFRESH_TOKEN_TTL_MS,
  generateOpaqueToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

const issueSessionTokens = async (user, { ip = '', userAgent = '' } = {}) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const tokenHash = hashToken(refreshToken);

  await RefreshToken.create({
    user: user._id,
    tokenHash,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    createdByIp: ip,
    userAgent,
  });

  return { accessToken, refreshToken };
};

export const loginUser = async ({ email, password, ip, userAgent }) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  if (user.accountStatus !== 'Active') {
    throw new AppError('Your account is deactivated. Contact your Super Admin.', 403);
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const { accessToken, refreshToken } = await issueSessionTokens(user, { ip, userAgent });

  return {
    user: user.toSafeObject(),
    accessToken,
    refreshToken,
  };
};

export const refreshSession = async ({ rawRefreshToken, ip, userAgent }) => {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token missing', 401);
  }

  const decoded = verifyRefreshToken(rawRefreshToken);
  const tokenHash = hashToken(rawRefreshToken);
  const storedToken = await RefreshToken.findOne({ tokenHash });

  if (!storedToken || storedToken.revokedAt) {
    const targetUserId = storedToken?.user || decoded.sub;
    if (targetUserId) {
      await RefreshToken.updateMany(
        { user: targetUserId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
    throw new AppError('Session invalidated due to token reuse or revocation', 401);
  }

  if (storedToken.expiresAt <= new Date()) {
    throw new AppError('Refresh token expired', 401);
  }

  const user = await User.findById(storedToken.user);
  if (!user) {
    throw new AppError('User account not found', 401);
  }

  if (user.accountStatus !== 'Active') {
    throw new AppError('Your account is deactivated. Contact your Super Admin.', 403);
  }

  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  const newTokenHash = hashToken(newRefreshToken);

  storedToken.revokedAt = new Date();
  storedToken.replacedByTokenHash = newTokenHash;
  await storedToken.save();

  await RefreshToken.create({
    user: user._id,
    tokenHash: newTokenHash,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    createdByIp: ip || '',
    userAgent: userAgent || '',
  });

  return {
    user: user.toSafeObject(),
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

export const logoutUser = async ({ rawRefreshToken }) => {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};

export const getCurrentProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User account not found', 404);
  }
  return user.toSafeObject();
};

export const changeUserPassword = async ({
  userId,
  currentPassword,
  newPassword,
  ip,
  userAgent,
}) => {
  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new AppError('User account not found', 404);
  }

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    throw new AppError('Current password is incorrect', 400);
  }

  if (currentPassword === newPassword) {
    throw new AppError('New password must be different from your current password', 400);
  }

  user.password = newPassword;
  await user.save();

  await RefreshToken.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  const { accessToken, refreshToken } = await issueSessionTokens(user, { ip, userAgent });

  return {
    user: user.toSafeObject(),
    accessToken,
    refreshToken,
  };
};

export const requestPasswordReset = async ({ email }) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select(
    '+passwordResetTokenHash +passwordResetExpiresAt'
  );

  if (!user || user.accountStatus !== 'Active') {
    return { dispatched: false };
  }

  const rawResetToken = generateOpaqueToken(32);
  user.passwordResetTokenHash = hashToken(rawResetToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  if (env.nodeEnv === 'development') {
    console.log(
      `[NUA-PM DEV] Password reset requested for ${user.email}. Reset token: ${rawResetToken}`
    );
  }

  return { dispatched: true };
};

export const resetUserPassword = async ({ token, password }) => {
  const tokenHash = hashToken(String(token || '').trim());

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+password +passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new AppError('Invalid or expired password reset token', 400);
  }

  if (user.accountStatus !== 'Active') {
    throw new AppError('Cannot reset password for an inactive account', 403);
  }

  user.password = password;
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();

  await RefreshToken.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  return { reset: true };
};
