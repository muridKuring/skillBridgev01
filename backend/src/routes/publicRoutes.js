import { Router } from 'express';
import { validateRequest } from '../middlewares/zodValidator.js';
import {
    assetIdParamSchema,
    publicPortfolioSlugParamSchema,
} from '../validators/assetValidator.js';
import { assetService } from '../services/assetService.js';
import { pdfService } from '../services/pdfService.js';
import { createPublicController } from '../controllers/publicController.js';

export function createPublicRouter({
    assetSvc = assetService,
    pdfSvc = pdfService,
} = {}) {
    const router = Router();
    const controller = createPublicController({ assetSvc, pdfSvc });

    // Sengaja tanpa requireAuth agar URL dapat dibuka langsung oleh calon klien di browser
    router.get(
        '/portfolios/:assetId',
        validateRequest({ params: assetIdParamSchema }),
        controller.viewPublishedPortfolio
    );

    return router;
}

export function createPublicPortfolioSlugRouter({
    assetSvc = assetService,
    pdfSvc = pdfService,
} = {}) {
    const router = Router();
    const controller = createPublicController({ assetSvc, pdfSvc });

    router.get(
        '/:slug',
        validateRequest({ params: publicPortfolioSlugParamSchema }),
        controller.viewPublishedPortfolioBySlug
    );

    return router;
}

export default createPublicRouter();