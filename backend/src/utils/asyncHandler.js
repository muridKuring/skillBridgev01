// backend/src/utils/asyncHandler.js

/**
 * Membungkus handler Express async agar error/rejection otomatis
 * diteruskan ke centralized errorHandler melalui next(err).
 * Mengembalikan Promise agar bisa di-await dengan benar saat unit testing.
 */
export function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    return Promise.resolve(fn(req, res, next)).catch(next);
  };
}
