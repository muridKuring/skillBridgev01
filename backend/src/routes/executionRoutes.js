import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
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
} = {}) {
    const router = Router();
    const controller = createExecutionController({ execSvc });

    router.use(authMiddleware);

    router.get(
        '/',
        validateRequest({ query: listExecutionsQuerySchema }),
        controller.listExecutionsHandler
    );

    router.post(
        '/export-asset',
        validateRequest({ body: executeActionBodySchema }),
        guard.requireApprovedAction('export_asset_file'),
        controller.exportAssetHandler
    );

    router.post(
        '/publish-portfolio',
        validateRequest({ body: executeActionBodySchema }),
        guard.requireApprovedAction('publish_portfolio'),
        controller.publishPortfolioHandler
    );

    router.post(
        '/send-pitch-email',
        validateRequest({ body: executePitchEmailBodySchema }),
        guard.requireApprovedAction('send_pitch_email'),
        controller.sendPitchEmailHandler
    );

    return router;
}

export default createExecutionRouter();