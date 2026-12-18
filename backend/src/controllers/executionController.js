import { asyncHandler } from '../utils/asyncHandler.js';
import { executionService } from '../services/executionService.js';

export function createExecutionController({ execSvc = executionService } = {}) {
    const exportAssetHandler = asyncHandler(async (req, res) => {
        const result = await execSvc.executeExportAssetFile({
            user: req.user,
            verifiedApproval: req.verifiedApproval,
        });

        res.status(200).json({
            success: true,
            data: result,
            message: 'Berkas aset berhasil diekspor dan tautan unduhan siap digunakan',
        });
    });

    const publishPortfolioHandler = asyncHandler(async (req, res) => {
        const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
        const protocol = forwardedProto || req.protocol || 'http';
        const host = req.get('host');
        const publicBaseUrl =
            process.env.PUBLIC_BASE_URL || (host ? `${protocol}://${host}` : null);

        const result = await execSvc.executePublishPortfolio({
            user: req.user,
            verifiedApproval: req.verifiedApproval,
            publicBaseUrl,
        });

        res.status(200).json({
            success: true,
            data: result,
            message: 'Halaman portofolio berhasil dipublikasikan ke URL publik',
        });
    });

    const sendPitchEmailHandler = asyncHandler(async (req, res) => {
        const body = req.validated?.body ?? req.body ?? {};
        const result = await execSvc.executeSendPitchEmail({
            user: req.user,
            verifiedApproval: req.verifiedApproval,
            overrides: {
                recipient_email: body.recipient_email,
                email_subject: body.email_subject,
            },
        });

        res.status(200).json({
            success: true,
            data: result,
            message: 'Email penawaran berhasil dikirim dan dicatat ke log eksekusi',
        });
    });

    const listExecutionsHandler = asyncHandler(async (req, res) => {
        const query = req.validated?.query ?? req.query ?? {};
        const actions = await execSvc.listExternalActions(req.user.id, {
            actionType: query.action_type,
            executionStatus: query.execution_status,
        });

        res.status(200).json({
            success: true,
            data: actions,
            message: 'Riwayat eksekusi aksi eksternal berhasil diambil',
        });
    });

    return {
        exportAssetHandler,
        publishPortfolioHandler,
        sendPitchEmailHandler,
        listExecutionsHandler,
    };
}

export const {
    exportAssetHandler,
    publishPortfolioHandler,
    sendPitchEmailHandler,
    listExecutionsHandler,
} = createExecutionController();