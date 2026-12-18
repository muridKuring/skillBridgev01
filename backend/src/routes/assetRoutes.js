import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import {
    assetIdParamSchema,
    listAssetsQuerySchema,
    updateAssetBodySchema,
} from '../validators/assetValidator.js';
import {
    listAssets,
    getAssetDetail,
    updateAssetDetail,
    getAssetVersions,
    createAssetRevisionHandler,
} from '../controllers/assetController.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateRequest({ query: listAssetsQuerySchema }), listAssets);

router.get('/:assetId', validateRequest({ params: assetIdParamSchema }), getAssetDetail);

router.patch(
    '/:assetId',
    validateRequest({ params: assetIdParamSchema, body: updateAssetBodySchema }),
    updateAssetDetail
);

router.get(
    '/:assetId/versions',
    validateRequest({ params: assetIdParamSchema }),
    getAssetVersions
);

router.post(
    '/:assetId/revisions',
    validateRequest({ params: assetIdParamSchema }),
    createAssetRevisionHandler
);

export default router;