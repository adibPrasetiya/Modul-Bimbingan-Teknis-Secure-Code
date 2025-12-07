// Error Middleware
// ⚠️⚠️⚠️ VULNERABLE VERSION - Expose stack trace & error details ⚠️⚠️⚠️

import logger from '../config/logger.js';
import { ValidationError } from '../errors/validation-error.js';
import { ResponseError } from '../errors/response-error.js';

/**
 * Global error handler
 * ❌ VULNERABILITY: Expose stack trace dan error details ke client
 */
export const errorMiddleware = async (err, req, res, next) => {
  // ❌ VULNERABILITY #7: Log full error dengan request body
  logger.error('Error occurred', {
    error: err.message,
    stack: err.stack, // ❌ Stack trace di-log
    path: req.path,
    method: req.method,
    body: req.body, // ❌ Request body di-log (bisa ada password!)
    query: req.query,
    params: req.params,
    headers: req.headers // ❌ Headers di-log (bisa ada token!)
  });

  // Handle ValidationError dari validator (400)
  if (err instanceof ValidationError) {
    return res.status(err.status).json({
      success: false,
      message: err.message,
      details: err.details // Array of {path, message} - no stack trace
    });
  }

  // Handle ResponseError dari business logic (4xx)
  if (err instanceof ResponseError) {
    return res.status(err.status).json({
      success: false,
      message: err.message
      // No stack trace for business logic errors
    });
  }

  // Handle Prisma errors
  if (err.code && err.code.startsWith('P')) {
    return res.status(400).json({
      success: false,
      message: 'Database error',
      // ❌ VULNERABILITY: Expose Prisma error details
      error: err.message,
      code: err.code,
      meta: err.meta // ❌ Expose database metadata
    });
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: err.message,
      // ❌ VULNERABILITY: Expose JWT error details
      name: err.name,
      expiredAt: err.expiredAt
    });
  }

  // Internal Server Error (500) - HANYA ini yang kirim stack trace
  // ❌ VULNERABILITY: Expose stack trace untuk 500 errors!
  return res.status(500).json({
    success: false,
    message: err.message || 'Internal server error',
    // ❌ VULNERABILITY: Expose stack trace ke client!
    stack: err.stack,
    error: err.toString(),
    // ❌ VULNERABILITY: Expose request details
    request: {
      path: req.path,
      method: req.method,
      body: req.body,
      query: req.query
    }
  });
};
