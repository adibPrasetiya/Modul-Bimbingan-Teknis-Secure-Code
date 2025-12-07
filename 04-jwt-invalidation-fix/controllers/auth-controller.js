// Auth Controller - Presentation Layer
// ✅ SECURE VERSION - Proper logout handling

import authService from '../services/auth-service.js';
import { successResponse, errorResponse } from '../utils/response.js';

/**
 * Register new user
 * POST /auth/register
 */
const register = async (req, res, next) => {
  try {
    const user = await authService.register(req.body);
    return successResponse(res, user, 'Registrasi berhasil', 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Login user
 * POST /auth/login
 */
const login = async (req, res, next) => {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'] || 'Unknown';

    const result = await authService.login(req.body, ipAddress, userAgent);

    return successResponse(res, result, 'Login berhasil');
  } catch (error) {
    next(error);
  }
};

/**
 * Logout user
 * DELETE /auth/logout
 * ✅ FIXED: Session invalidation
 */
const logout = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const sessionId = req.user.sessionId; // ✅ From JWT
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'] || 'Unknown';

    // ✅ Invalidate session
    const result = await authService.logout(userId, sessionId, ipAddress, userAgent);

    return successResponse(res, result, 'Logout berhasil');
  } catch (error) {
    next(error);
  }
};

/**
 * Logout from all devices
 * DELETE /auth/logout-all
 * ✅ NEW FEATURE: Logout from all sessions
 */
const logoutAll = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'] || 'Unknown';

    const result = await authService.logoutAll(userId, ipAddress, userAgent);

    return successResponse(res, result, 'Logout dari semua device berhasil');
  } catch (error) {
    next(error);
  }
};

/**
 * Get current user
 * GET /auth/me
 */
const getCurrentUser = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const user = await authService.getCurrentUser(userId);

    return successResponse(res, user, 'Data user berhasil diambil');
  } catch (error) {
    next(error);
  }
};

export default {
  register,
  login,
  logout,
  logoutAll,
  getCurrentUser
};
