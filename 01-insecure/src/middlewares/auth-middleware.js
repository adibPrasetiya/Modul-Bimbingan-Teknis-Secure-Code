// Auth Middleware
// JWT verification middleware + Session check
// ⚠️ VULNERABILITY #3: Session check tidak dilakukan (session.isValid tidak dicek)

import { verifyToken } from '../config/jwt.js';
import { prisma } from '../config/database.js';
import { errorResponse } from '../utils/response.js';
import logger from '../config/logger.js';

/**
 * Middleware untuk verify JWT token dan session
 * Extract token dari Authorization header (Bearer token)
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

    // ❌ VULNERABILITY #7: Log token dan decoded data
    logger.debug('Token verified', {
      userId: decoded.userId,
      username: decoded.username,
      sessionId: decoded.sessionId,
      token // ❌ Token di-log!
    });

    // ⚠️⚠️⚠️ VULNERABILITY #3: Session check TIDAK dilakukan! ⚠️⚠️⚠️
    // Seharusnya check apakah session masih valid:
    //
    // const session = await prisma.session.findUnique({
    //   where: { id: decoded.sessionId }
    // });
    //
    // if (!session || !session.isValid) {
    //   return errorResponse(res, 'Session tidak valid atau sudah logout', 401);
    // }
    //
    // if (new Date() > session.expiresAt) {
    //   return errorResponse(res, 'Session sudah kadaluarsa', 401);
    // }
    //
    // Tapi di sini TIDAK dilakukan, jadi token yang sudah di-logout masih bisa dipakai!

    // Attach user data to request object
    req.user = {
      userId: decoded.userId,
      username: decoded.username,
      role: decoded.role,
      sessionId: decoded.sessionId
    };

    next();
  } catch (error) {
    logger.warn('Token verification failed', {
      error: error.message,
      token: req.headers.authorization // ❌ Log token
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
