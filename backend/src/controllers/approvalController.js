import { asyncHandler } from '../utils/asyncHandler.js';
import { approvalService } from '../services/approvalService.js';

export const submitApprovalRequest = asyncHandler(async (req, res) => {
    const body = req.validated?.body ?? req.body;
    const created = await approvalService.createApprovalRequest(req.user.id, body);

    res.status(201).json({
        success: true,
        data: created,
        message: 'Permintaan persetujuan berhasil dikirim ke Approval Center',
    });
});

export const listApprovals = asyncHandler(async (req, res) => {
    const query = req.validated?.query ?? req.query ?? {};
    const list = await approvalService.listApprovalRequests(req.user.id, {
        decision: query.decision,
        targetEntityType: query.target_entity_type,
        actionType: query.action_type,
        includeIntegrity: query.include_integrity === 'true',
    });

    res.status(200).json({
        success: true,
        data: list,
        message: 'Daftar permintaan persetujuan berhasil diambil',
    });
});

export const getApprovalDetail = asyncHandler(async (req, res) => {
    const { approvalId } = req.validated?.params ?? req.params;
    const detail = await approvalService.getApprovalRequestById(
        req.user.id,
        approvalId
    );

    res.status(200).json({
        success: true,
        data: detail,
        message: 'Detail permintaan persetujuan berhasil diambil',
    });
});

export const decideApproval = asyncHandler(async (req, res) => {
    const { approvalId } = req.validated?.params ?? req.params;
    const body = req.validated?.body ?? req.body;
    const result = await approvalService.decideApprovalRequest(
        req.user.id,
        approvalId,
        body
    );

    res.status(200).json({
        success: true,
        data: result,
        message: `Keputusan "${body.decision}" berhasil diproses`,
    });
});