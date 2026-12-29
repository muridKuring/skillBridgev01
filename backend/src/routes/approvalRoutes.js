import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import {
    approvalIdParamSchema,
    createApprovalBodySchema,
    listApprovalsQuerySchema,
    decideApprovalBodySchema,
} from '../validators/approvalValidator.js';
import {
    submitApprovalRequest,
    listApprovals,
    getApprovalDetail,
    decideApproval,
} from '../controllers/approvalController.js';

const router = Router();

router.use(requireAuth);

router.post(
    '/',
    validateRequest({ body: createApprovalBodySchema }),
    submitApprovalRequest
);

router.get(
    '/',
    validateRequest({ query: listApprovalsQuerySchema }),
    listApprovals
);

router.get(
    '/:approvalId',
    validateRequest({ params: approvalIdParamSchema }),
    getApprovalDetail
);

router.patch(
    '/:approvalId/decide',
    validateRequest({
        params: approvalIdParamSchema,
        body: decideApprovalBodySchema,
    }),
    decideApproval
);

export default router;