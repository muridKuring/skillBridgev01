import { asyncHandler } from '../utils/asyncHandler.js';
import { getUserActivityLogs } from '../services/activityLogService.js';

export const listActivityLogs = asyncHandler(async (req, res) => {
    const query = req.validated?.query ?? req.query;

    const logs = await getUserActivityLogs(req.user.id, {
        businessPlanId: query.business_plan_id,
        status: query.status,
        limit: query.limit ?? 50,
    });

    res.status(200).json({
        success: true,
        data: logs,
        message: 'Riwayat aktivitas AI Agent berhasil diambil',
    });
});
