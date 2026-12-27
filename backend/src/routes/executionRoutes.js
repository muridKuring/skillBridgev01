import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import {
    externalActionRateLimiter,
    pollingRateLimiter,
} from '../middlewares/rateLimiter.js';
import {
    createConcurrencyGuard,
    defaultConcurrencyStore,
} from '../middlewares/concurrencyGuard.js';
import { approvalGuard } from '../services/approvalGuard.js';
import { executionService } from '../services/executionService.js';
import {
    executeActionBodySchema,
    executePitchEmailBodySchema,
    listExecutionsQuerySchema,
} from '../validators/executionValidator.js';
import { createExecutionController } from '../controllers/executionController.js';

export function createExecutionRouter({
    authMiddleware = requireAuth,
    guard = approvalGuard,
    execSvc = executionService,
    actionRateLimiter = externalActionRateLimiter,
    readRateLimiter = pollingRateLimiter,
    concurrencyStore = defaultConcurrencyStore,
} = {}) {
    const router = Router();
    const controller = createExecutionController({ execSvc });
    const executionConcurrency = createConcurrencyGuard({
        store: concurrencyStore,
    });

    router.use(authMiddleware);

    router.get(
        '/',
        readRateLimiter,
        validateRequest({ query: listExecutionsQuerySchema }),
        controller.listExecutionsHandler
    );

    router.post(
        '/export-asset',
        actionRateLimiter,
        validateRequest({ body: executeActionBodySchema }),
        executionConcurrency,
        guard.requireApprovedAction('export_asset_file'),
        controller.exportAssetHandler
    );

    router.post(
        '/publish-portfolio',
        actionRateLimiter,
        validateRequest({ body: executeActionBodySchema }),
        executionConcurrency,
        guard.requireApprovedAction('publish_portfolio'),
        controller.publishPortfolioHandler
    );

    router.post(
        '/send-pitch-email',
        actionRateLimiter,
        validateRequest({ body: executePitchEmailBodySchema }),
        executionConcurrency,
        guard.requireApprovedAction('send_pitch_email'),
        controller.sendPitchEmailHandler
    );

    return router;
}

export default createExecutionRouter();