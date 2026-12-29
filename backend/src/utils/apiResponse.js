// backend/src/utils/apiResponse.js

/**
 * Helper standar untuk mengirim respons sukses ke frontend.
 */
export function sendSuccess(res, { data = null, message = 'OK', statusCode = 200 } = {}) {
  return res.status(statusCode).json({
    success: true,
    data,
    message,
  });
}
