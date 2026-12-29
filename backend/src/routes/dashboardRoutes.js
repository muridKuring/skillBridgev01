// backend/src/routes/dashboardRoutes.js
import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import { savedProjectsQuerySchema } from '../validators/dashboardValidator.js';
import {
  getDashboardSummary,
  getSavedProjects,
} from '../controllers/dashboardController.js';

const router = Router();

// Seluruh endpoint dashboard wajib terautentikasi
router.use(requireAuth);

router.get('/summary', getDashboardSummary);
router.get(
  '/saved-projects',
  validateRequest({ query: savedProjectsQuerySchema }),
  getSavedProjects
);

export default router;
