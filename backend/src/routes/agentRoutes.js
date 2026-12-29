import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import { aiWorkflowRateLimiter } from '../middlewares/rateLimiter.js';
import {
    createConcurrencyGuard,
    defaultConcurrencyStore,
} from '../middlewares/concurrencyGuard.js';
import {
    opportunityIdParamSchema,
    skillOpportunityWorkflowSchema,
    businessPlanningWorkflowSchema,
    assetGenerationWorkflowSchema,
    assetRevisionWorkflowSchema,
} from '../validators/agentValidator.js';
import {
    selectOpportunity,
    runSkillOpportunityWorkflowHandler,
    runBusinessPlanningWorkflowHandler,
    runAssetGenerationWorkflowHandler,
    runAssetRevisionWorkflowHandler,
} from '../controllers/agentController.js';

export function createAgentRouter({
    authMiddleware = requireAuth,
    workflowRateLimiter = aiWorkflowRateLimiter,
    concurrencyStore = defaultConcurrencyStore,
} = {}) {
    const router = Router();

    const skillOpportunityConcurrency = createConcurrencyGuard({
        store: concurrencyStore,
        getLockKey: () => 'workflow:skill-opportunity',
    });
    const businessPlanConcurrency = createConcurrencyGuard({
        store: concurrencyStore,
        getLockKey: () => 'workflow:business-plan',
    });
    const assetGenerationConcurrency = createConcurrencyGuard({
        store: concurrencyStore,
        getLockKey: () => 'workflow:business-assets',
    });

    router.use(authMiddleware);

    router.patch(
        '/opportunities/:opportunityId/select',
        validateRequest({ params: opportunityIdParamSchema }),
        selectOpportunity
    );

    router.post(
        '/workflows/skill-opportunity',
        workflowRateLimiter,
        validateRequest({ body: skillOpportunityWorkflowSchema }),
        skillOpportunityConcurrency,
        runSkillOpportunityWorkflowHandler
    );

    router.post(
        '/workflows/business-plan',
        workflowRateLimiter,
        validateRequest({ body: businessPlanningWorkflowSchema }),
        businessPlanConcurrency,
        runBusinessPlanningWorkflowHandler
    );

    router.post(
        '/workflows/business-assets',
        workflowRateLimiter,
        validateRequest({ body: assetGenerationWorkflowSchema }),
        assetGenerationConcurrency,
        runAssetGenerationWorkflowHandler
    );

    // Opsi Lock A: berbagi kunci 'workflow:business-assets' dengan generate 3 aset
    // agar akun demo (total concurrency 2) bebas race condition penomoran versi.
    router.post(
        '/workflows/asset-revision',
        workflowRateLimiter,
        validateRequest({ body: assetRevisionWorkflowSchema }),
        assetGenerationConcurrency,
        runAssetRevisionWorkflowHandler
    );

    return router;
}

export default createAgentRouter();