// backend/src/routes/authRoutes.js
import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

/**
 * GET /api/auth/me
 * Mengembalikan profil pengguna yang sedang login beserta flag is_demo & daily_email_limit.
 */
router.get('/me', requireAuth, (req, res) => {
  return sendSuccess(res, {
    data: {
      user: req.user,
    },
    message: 'Profil pengguna terautentikasi berhasil dimuat',
  });
});

export default router;
