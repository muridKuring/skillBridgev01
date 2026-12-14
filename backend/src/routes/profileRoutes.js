// backend/src/routes/profileRoutes.js
import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import { upsertProfileSchema } from '../validators/profileValidator.js';
import { getMyProfile, upsertMyProfile } from '../controllers/profileController.js';

const router = Router();

// Seluruh endpoint profil wajib terautentikasi
router.use(requireAuth);

router.get('/me', getMyProfile);
router.put('/me', validateRequest({ body: upsertProfileSchema }), upsertMyProfile);

export default router;
