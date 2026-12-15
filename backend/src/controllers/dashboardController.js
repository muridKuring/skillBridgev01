// backend/src/controllers/dashboardController.js
import { dashboardService } from '../services/dashboardService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getDashboardSummary(req.user.id);

  return sendSuccess(res, {
    data: summary,
    message: 'Ringkasan dashboard berhasil dimuat',
  });
});

export const getSavedProjects = asyncHandler(async (req, res) => {
  const { include_all_versions, limit } = req.validated.query;

  const projects = await dashboardService.getSavedProjects(req.user.id, {
    includeAllVersions: include_all_versions,
    limit,
  });

  return sendSuccess(res, {
    data: projects,
    message: 'Data proyek tersimpan dan riwayat versi berhasil dimuat',
  });
});
