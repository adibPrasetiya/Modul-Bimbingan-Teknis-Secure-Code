// Auth Controller - Presentation Layer

import authService from "../services/auth-service.js";
import { successResponse } from "../utils/response.js";

/**
 * Register user baru
 * POST /api/auth/register
 */
const register = async (req, res, next) => {
  try {
    const userData = req.body;

    const user = await authService.register(userData);

    return successResponse(res, user, "Registrasi berhasil", 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Login user
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const credentials = req.body;

    // Get IP address and user agent
    const ipAddress = req.ip || req.connection.remoteAddress || "unknown";
    const userAgent = req.get("User-Agent") || "unknown";

    const result = await authService.login(credentials, ipAddress, userAgent);

    return successResponse(res, result, "Login berhasil");
  } catch (error) {
    next(error);
  }
};

/**
 * Logout user
 * POST /api/auth/logout
 * ⚠️ VULNERABILITY #3: Session tidak di-invalidate
 */
const logout = async (req, res, next) => {
  try {
    const userId = req.user.userId; // Dari auth middleware
    const sessionId = req.user.sessionId; // Dari auth middleware

    // Get IP address and user agent
    const ipAddress = req.ip || req.connection.remoteAddress || "unknown";
    const userAgent = req.get("User-Agent") || "unknown";

    const result = await authService.logout(
      userId,
      sessionId,
      ipAddress,
      userAgent
    );

    return successResponse(res, null, result.message);
  } catch (error) {
    next(error);
  }
};

/**
 * Get current user info
 * GET /api/auth/me
 */
const getCurrentUser = async (req, res, next) => {
  try {
    const userId = req.user.userId; // Dari auth middleware

    const user = await authService.getCurrentUser(userId);

    return successResponse(res, user, "Data user berhasil diambil");
  } catch (error) {
    next(error);
  }
};

export default {
  register,
  login,
  logout,
  getCurrentUser,
};
