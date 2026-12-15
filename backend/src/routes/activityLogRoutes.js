import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import { activityLogsQuerySchema } from '../validators/activityLogValidator.js';
import { listActivityLogs } from '../controllers/activityLogController.js';

const router = Router();

router.use(requireAuth);

router.get(
    '/',
    validateRequest({ query: activityLogsQuerySchema }),
    listActivityLogs
);

export default router;