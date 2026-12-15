// backend/src/middlewares/zodValidator.js
import { AppError } from '../utils/AppError.js';

/**
 * Middleware pabrik (factory) untuk memvalidasi req.body, req.params, dan/atau req.query.
 * Contoh pemakaian di route:
 *   router.post('/', validateRequest({ body: createProfileSchema }), controller.create);
 *
 * Hasil data yang sudah dibersihkan/di-coerce Zod tersedia di `req.validated`.
 * Untuk `body`, `req.body` juga ikut diperbarui dengan hasil parsing Zod.
 */
export function validateRequest(schemas = {}) {
  return (req, _res, next) => {
    const errors = [];
    req.validated = req.validated || {};

    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;

      const parsed = schema.safeParse(req[target]);

      if (!parsed.success) {
        // Gunakan .issues (kompatibel penuh dengan Zod v3 maupun Zod v4)
        for (const issue of parsed.error.issues) {
          errors.push({
            location: target,
            field: issue.path.join('.') || target,
            message: issue.message,
            code: issue.code,
          });
        }
      } else {
        req.validated[target] = parsed.data;
        // req.body aman ditimpa di Express 4 & 5; sedangkan req.query di Express 5 bersifat read-only
        if (target === 'body') {
          req.body = parsed.data;
        }
      }
    }

    if (errors.length > 0) {
      return next(
        new AppError('Validasi input gagal', {
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          details: errors,
        })
      );
    }

    return next();
  };
}
