import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import {
    assetIdParamSchema,
    listAssetsQuerySchema,
    updateAssetBodySchema,
} from '../validators/assetValidator.js';
import { assetService } from '../services/assetService.js';
import { createAssetController } from '../controllers/assetController.js';

export function createAssetRouter({
    assetSvc = assetService,
    authMiddleware = requireAuth,
} = {}) {
    const router = Router();
    const controller = createAssetController({ assetSvc });

    router.use(authMiddleware);

    router.get('/', validateRequest({ query: listAssetsQuerySchema }), controller.listAssets);

    router.get('/:assetId', validateRequest({ params: assetIdParamSchema }), controller.getAssetDetail);

    router.patch(
        '/:assetId',
        validateRequest({ params: assetIdParamSchema, body: updateAssetBodySchema }),
        controller.updateAssetDetail
    );

    router.get(
        '/:assetId/versions',
        validateRequest({ params: assetIdParamSchema }),
        controller.getAssetVersions
    );

    router.get(
        '/:assetId/download-url',
        validateRequest({ params: assetIdParamSchema }),
        controller.getAssetDownloadUrlHandler
    );

    router.post(
        '/:assetId/revisions',
        validateRequest({ params: assetIdParamSchema }),
        controller.createAssetRevisionHandler
    );

    return router;
}

export default createAssetRouter();