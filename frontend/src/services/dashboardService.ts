import type {
    DashboardSummaryResponse,
    SavedProjectsResponse,
} from '../types/dashboard';
import { api } from './api';

export interface FetchSavedProjectsOptions {
    includeAllVersions?: boolean;
    limit?: number;
}

export const dashboardService = {
    async fetchSummary(): Promise<DashboardSummaryResponse> {
        return api.get<DashboardSummaryResponse>('/dashboard/summary');
    },

    async fetchSavedProjects(
        options: FetchSavedProjectsOptions = {},
    ): Promise<SavedProjectsResponse> {
        const { includeAllVersions = true, limit = 50 } = options;
        return api.get<SavedProjectsResponse>('/dashboard/saved-projects', {
            params: {
                include_all_versions: includeAllVersions ? 'true' : 'false',
                limit,
            },
        });
    },
};