import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { REFRESH_COOKIE_NAME, getRefreshCookieOptions } from '../utils/tokens.js';

const getClientMeta = (req) => ({
  ip: req.ip || '',
  userAgent: req.get('user-agent') || '',
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, accessToken, refreshToken } = await authService.loginUser({
    email,
    password,
    ...getClientMeta(req),
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    message: 'Signed in successfully',
    data: { user, accessToken },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  const { user, accessToken, refreshToken } = await authService.refreshSession({
    rawRefreshToken,
    ...getClientMeta(req),
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    message: 'Session refreshed successfully',
    data: { user, accessToken },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logoutUser({ rawRefreshToken });

  const cookieOptions = getRefreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
    path: cookieOptions.path,
  });

  return sendSuccess(res, {
    message: 'Signed out successfully',
    data: null,
  });
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentProfile(req.user._id);
  return sendSuccess(res, {
    message: 'Authenticated user retrieved',
    data: { user },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const { user, accessToken, refreshToken } = await authService.changeUserPassword({
    userId: req.user._id,
    currentPassword,
    newPassword,
    ...getClientMeta(req),
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    message: 'Password updated successfully',
    data: { user, accessToken },
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset({ email: req.body.email });
  return sendSuccess(res, {
    message: 'If an account with that email exists, password reset instructions have been prepared.',
    data: null,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  await authService.resetUserPassword({ token, password });
  return sendSuccess(res, {
    message: 'Password reset completed. You may now sign in with your new password.',
    data: null,
  });
});
