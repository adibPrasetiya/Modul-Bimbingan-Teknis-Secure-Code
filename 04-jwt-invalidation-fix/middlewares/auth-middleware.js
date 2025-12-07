// Auth Middleware
// ✅ SECURE VERSION - JWT verification + Session validation

import { verifyToken } from '../config/jwt.js';
import { prisma } from '../config/database.js';
import { errorResponse } from '../utils/response.js';
import logger from '../config/logger.js';

/**
 * Middleware untuk verify JWT token dan validate session
 * Extract token dari Authorization header (Bearer token)
 * ✅ FIXED: Session validation untuk prevent penggunaan token setelah logout
 */
export const authMiddleware = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return errorResponse(res, 'Token tidak ditemukan', 401);
    }

    // Check if Bearer token
    if (!authHeader.startsWith('Bearer ')) {
      return errorResponse(res, 'Format token tidak valid', 401);
    }

    // Extract token
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    if (!token) {
      return errorResponse(res, 'Token tidak ditemukan', 401);
    }

    // Verify JWT token
    const decoded = verifyToken(token);

    // ✅ Safe logging - no token
    logger.debug('Token verified', {
      userId: decoded.userId,
      username: decoded.username,
      sessionId: decoded.sessionId
      // ✅ Token NOT logged
    });

    // ✅✅✅ FIX: Validate session in database ✅✅✅
    const session = await prisma.session.findUnique({
      where: { id: decoded.sessionId }
    });

    // ✅ Check 1: Session must exist
    if (!session) {
      logger.warn('Session not found', {
        userId: decoded.userId,
        sessionId: decoded.sessionId
      });
      return errorResponse(res, 'Session tidak ditemukan. Silakan login kembali.', 401);
    }

    // ✅ Check 2: Session must be active (not logged out)
    if (!session.isActive) {
      logger.warn('Session already logged out', {
        userId: decoded.userId,
        sessionId: decoded.sessionId,
        loggedOutAt: session.loggedOutAt
      });
      return errorResponse(res, 'Session sudah tidak aktif. Silakan login kembali.', 401);
    }

    // ✅ Check 3: Session must not be expired
    if (new Date() > session.expiresAt) {
      logger.warn('Session expired', {
        userId: decoded.userId,
        sessionId: decoded.sessionId,
        expiresAt: session.expiresAt
      });

      // ✅ Auto-invalidate expired session
      await prisma.session.update({
        where: { id: session.id },
        data: {
          isActive: false,
          loggedOutAt: new Date()
        }
      });

      return errorResponse(res, 'Session sudah kadaluarsa. Silakan login kembali.', 401);
    }

    // ✅ Check 4: User ID in token must match session user ID
    if (session.userId !== decoded.userId) {
      logger.error('Session user mismatch - possible token tampering', {
        tokenUserId: decoded.userId,
        sessionUserId: session.userId,
        sessionId: decoded.sessionId
      });
      return errorResponse(res, 'Token tidak valid', 401);
    }

    // ✅ All checks passed - attach user data to request
    req.user = {
      userId: decoded.userId,
      username: decoded.username,
      role: decoded.role,
      sessionId: decoded.sessionId
    };

    next();
  } catch (error) {
    // ✅ Safe logging - no token
    logger.warn('Token verification failed', {
      error: error.message
      // ✅ Token NOT logged
    });

    if (error.message === 'Token has expired') {
      return errorResponse(res, 'Token sudah kadaluarsa', 401);
    }

    if (error.message === 'Invalid token') {
      return errorResponse(res, 'Token tidak valid', 401);
    }

    return errorResponse(res, 'Unauthorized', 401);
  }
};
