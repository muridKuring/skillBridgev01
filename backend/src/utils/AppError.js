// backend/src/utils/AppError.js

/**
 * Error operasional yang sengaja dilempar oleh layer service/middleware
 * (misal: 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict).
 */
export class AppError extends Error {
  constructor(message, { statusCode = 500, code = 'INTERNAL_ERROR', details = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true; // Pembeda antara error bisnis vs bug tak terduga

    Error.captureStackTrace(this, this.constructor);
  }
}
