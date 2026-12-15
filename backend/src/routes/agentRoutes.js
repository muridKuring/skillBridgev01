import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import {
    opportunityIdParamSchema,
    skillOpportunityWorkflowSchema,
    businessPlanningWorkflowSchema,
    assetGenerationWorkflowSchema,
} from '../validators/agentValidator.js';
import {
    selectOpportunity,
    runSkillOpportunityWorkflowHandler,
    runBusinessPlanningWorkflowHandler,
    runAssetGenerationWorkflowHandler,
} from '../controllers/agentController.js';

const router = Router();

router.use(requireAuth);

router.patch(
    '/opportunities/:opportunityId/select',
    validateRequest({ params: opportunityIdParamSchema }),
    selectOpportunity
);

router.post(
    '/workflows/skill-opportunity',
    validateRequest({ body: skillOpportunityWorkflowSchema }),
    runSkillOpportunityWorkflowHandler
);

router.post(
    '/workflows/business-plan',
    validateRequest({ body: businessPlanningWorkflowSchema }),
    runBusinessPlanningWorkflowHandler
);

router.post(
    '/workflows/business-assets',
    validateRequest({ body: assetGenerationWorkflowSchema }),
    runAssetGenerationWorkflowHandler
);

export default router;