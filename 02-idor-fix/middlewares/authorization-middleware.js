// Authorization Middleware
// ✅ SECURE VERSION - Check ownership & role-based access

import { ResponseError } from '../errors/response-error.js';

/**
 * Middleware untuk check ownership
 * User hanya bisa akses resource miliknya sendiri, kecuali ADMIN
 *
 * @param {string} paramName - Nama parameter yang berisi userId (default: 'userId')
 */
export const checkOwnership = (paramName = 'userId') => {
  return (req, res, next) => {
    const requestUserId = req.user.userId; // Dari auth middleware
    const requestUserRole = req.user.role;
    const targetUserId = parseInt(req.params[paramName]);

    // ✅ ADMIN bisa akses semua resource
    if (requestUserRole === 'ADMIN') {
      return next();
    }

    // ✅ User biasa hanya bisa akses resource miliknya sendiri
    if (requestUserId !== targetUserId) {
      throw new ResponseError(
        403,
        'Anda tidak memiliki akses ke resource ini'
      );
    }

    // ✅ Ownership verified
    next();
  };
};

/**
 * Middleware untuk check apakah user adalah ADMIN
 */
export const checkAdmin = (req, res, next) => {
  try {
    const requestUserRole = req.user.role;

    if (requestUserRole !== 'ADMIN') {
      logger.warn('Non-admin access attempt to admin endpoint', {
        userId: req.user.userId,
        role: requestUserRole,
        path: req.path
      });

      return errorResponse(
        res,
        'Akses ditolak. Hanya admin yang bisa mengakses endpoint ini',
        403
      );
    }

    next();
  } catch (error) {
    logger.error('Admin check error', { error: error.message });
    return errorResponse(res, 'Authorization failed', 403);
  }
};
