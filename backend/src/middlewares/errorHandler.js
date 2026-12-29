// backend/src/middlewares/errorHandler.js

/**
 * Middleware untuk menangani endpoint yang tidak terdaftar (404).
 * Daftarkan tepat setelah semua route, sebelum errorHandler.
 */
export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
      details: null,
    },
  });
}

/**
 * Centralized Error Handler.
 * Menangkap semua error yang diteruskan lewat next(err) maupun exception tak terduga.
 */
export function errorHandler(err, _req, res, _next) {
  const isProd = process.env.NODE_ENV === 'production';

  // 1. Tangani JSON body rusak dari express.json() (misal koma berlebih di Postman)
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Format JSON pada request body tidak valid',
        details: null,
      },
    });
  }

  // 2. Tangani error operasional yang memang kita lempar via AppError
  if (err?.isOperational) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details ?? null,
      },
    });
  }

  // 3. Bug / error tak terduga: catat lengkap di log server, sembunyikan detail di production
  console.error('[UNHANDLED ERROR]', err);

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isProd ? 'Terjadi kesalahan internal pada server' : err?.message || 'Internal Server Error',
      details: isProd ? null : { stack: err?.stack },
    },
  });
}
