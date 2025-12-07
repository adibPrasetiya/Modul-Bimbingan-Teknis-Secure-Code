// Request Logger Middleware
// ⚠️⚠️⚠️ VULNERABILITY #7: SENSITIVE DATA IN LOGGING ⚠️⚠️⚠️
// Log semua request termasuk body, query, headers

import logger from '../config/logger.js';

/**
 * Middleware untuk log semua incoming request
 * ❌ VULNERABILITY: Log request body (bisa ada password, token, dll)
 */
export const requestLoggerMiddleware = (req, res, next) => {
  // ❌ VULNERABILITY #7: Log semua data request tanpa filtering
  logger.info('Incoming request', {
    method: req.method,
    path: req.path,
    body: req.body, // ❌ Log request body (bisa ada password!)
    query: req.query,
    params: req.params,
    headers: req.headers, // ❌ Log headers (bisa ada Authorization token!)
    ip: req.ip || req.connection?.remoteAddress,
    userAgent: req.get('User-Agent')
  });

  next();
};
