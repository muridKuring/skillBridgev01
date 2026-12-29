import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import {
    planIdParamSchema,
    checklistItemParamSchema,
    listPlansQuerySchema,
    updatePlanBodySchema,
    updateChecklistItemBodySchema,
    simulatePricingBodySchema,
} from '../validators/planValidator.js';
import {
    listPlans,
    getPlanDetail,
    updatePlanDetail,
    patchChecklistItem,
    simulateServicePricing,
    getPlanVersions,
    createPlanRevisionHandler,
} from '../controllers/planController.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateRequest({ query: listPlansQuerySchema }), listPlans);

// Route statis diletakkan sebelum route berparameter /:planId
router.post(
    '/simulate-pricing',
    validateRequest({ body: simulatePricingBodySchema }),
    simulateServicePricing
);

router.get('/:planId', validateRequest({ params: planIdParamSchema }), getPlanDetail);

router.patch(
    '/:planId',
    validateRequest({ params: planIdParamSchema, body: updatePlanBodySchema }),
    updatePlanDetail
);

router.patch(
    '/:planId/checklist/:itemId',
    validateRequest({
        params: checklistItemParamSchema,
        body: updateChecklistItemBodySchema,
    }),
    patchChecklistItem
);

router.get(
    '/:planId/versions',
    validateRequest({ params: planIdParamSchema }),
    getPlanVersions
);

router.post(
    '/:planId/revisions',
    validateRequest({ params: planIdParamSchema }),
    createPlanRevisionHandler
);

export default router;