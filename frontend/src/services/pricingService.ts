import { api } from './api';
import type {
  BusinessPlan,
  BusinessPlanDTO,
  BusinessPlanRecord,
  ChecklistItemDTO,
  CreatePlanRevisionResponse,
  LegacyPlanLoadResult,
  PlanLoadResult,
  PlanVersionDTO,
  PricingSimulationResult,
  ServicePackageDTO,
  SimulatePricingPayload,
  TierId,
  UpdateChecklistItemPayload,
  UpdateChecklistItemResponse,
  UpdatePlanPayload,
} from '../types/businessPlan';
import {
  pickDefaultPackageId,
  sortChecklistItems,
  sortServicePackages,
} from '../utils/calculatePricing';

interface DashboardSummaryResponse {
  profile_summary: {
    id: string;
    goal_statement: string;
    weekly_available_hours: number;
    income_target: number;
    skills_count: number;
  } | null;
  workflow_progress: {
    has_profile: boolean;
    has_skills: boolean;
    has_skill_analysis: boolean;
    has_selected_opportunity: boolean;
    has_business_plan: boolean;
  };
  counts: {
    pending_approvals: number;
  };
  latest: {
    selected_opportunity: {
      id: string;
      title: string;
    } | null;
  };
}

interface SavedProjectsResponse {
  opportunities: Array<{
    id: string;
    title: string;
    is_selected: boolean;
  }>;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function normalizeChecklistItem(raw: ChecklistItemDTO): ChecklistItemDTO {
  return {
    ...raw,
    title: String(raw.title ?? ''),
    is_completed: Boolean(raw.is_completed),
    sort_order: toSafeNumber(raw.sort_order, 0),
  };
}

function normalizeServicePackage(raw: ServicePackageDTO): ServicePackageDTO {
  return {
    ...raw,
    tier_name: String(raw.tier_name ?? ''),
    deliverables: toStringArray(raw.deliverables),
    estimated_hours: toSafeNumber(raw.estimated_hours, 1),
    price_amount: toSafeNumber(raw.price_amount, 0),
    currency: String(raw.currency || 'IDR').toUpperCase(),
    is_estimate: Boolean(raw.is_estimate),
    simulated_clients_per_month: toSafeNumber(raw.simulated_clients_per_month, 1),
    simulated_monthly_income: toSafeNumber(raw.simulated_monthly_income, 0),
  };
}

function normalizePlan(raw: BusinessPlanDTO): BusinessPlanDTO {
  return {
    ...raw,
    version_number: toSafeNumber(raw.version_number, 1),
    is_current_version: Boolean(raw.is_current_version),
    assumptions_and_estimates: toStringArray(raw.assumptions_and_estimates),
    checklist_items: sortChecklistItems(
      Array.isArray(raw.checklist_items)
        ? raw.checklist_items.map(normalizeChecklistItem)
        : [],
    ),
    service_packages: sortServicePackages(
      Array.isArray(raw.service_packages)
        ? raw.service_packages.map(normalizeServicePackage)
        : [],
    ),
  };
}

function resolvePlanTitle(
  opportunityTitleMap: Map<string, string>,
  opportunityId: string,
  fallbackDescription: string,
): string {
  const fromOpportunity = opportunityTitleMap.get(opportunityId)?.trim();
  if (fromOpportunity) return fromOpportunity;
  const trimmedDesc = fallbackDescription.trim();
  if (trimmedDesc.length <= 72) return trimmedDesc || 'Rencana Bisnis Aktif';
  return `${trimmedDesc.slice(0, 69).trimEnd()}…`;
}

function inferLegacyTierId(tierName: string, index: number): TierId {
  const normalized = tierName.trim().toLowerCase();
  if (
    normalized.includes('hemat') ||
    normalized.includes('starter') ||
    normalized.includes('basic')
  ) {
    return 'hemat';
  }
  if (
    normalized.includes('premium') ||
    normalized.includes('pro') ||
    normalized.includes('lengkap')
  ) {
    return 'premium';
  }
  if (
    normalized.includes('standar') ||
    normalized.includes('standard') ||
    normalized.includes('reguler')
  ) {
    return 'standar';
  }
  const fallbackOrder: readonly TierId[] = ['hemat', 'standar', 'premium'];
  return fallbackOrder[index] ?? 'standar';
}

export const pricingService = {
  /**
   * Memuat konteks lengkap halaman Rencana Bisnis dari backend:
   * - ringkasan profil & hitungan persetujuan riil (/dashboard/summary)
   * - daftar peluang untuk judul rencana (/dashboard/saved-projects)
   * - rencana aktif (/plans?current_only=true -> /plans/:planId)
   */
  async loadContext(): Promise<PlanLoadResult> {
    const [summary, savedProjects, currentPlans] = await Promise.all([
      api.get<DashboardSummaryResponse>('/dashboard/summary'),
      api.get<SavedProjectsResponse>('/dashboard/saved-projects', {
        params: { include_all_versions: 'false' },
      }),
      api.get<BusinessPlanRecord[]>('/plans', {
        params: { current_only: 'true' },
      }),
    ]);

    const pendingApprovals = toSafeNumber(summary?.counts?.pending_approvals, 0);
    const opportunities = Array.isArray(savedProjects?.opportunities)
      ? savedProjects.opportunities
      : [];
    const opportunityTitleMap = new Map<string, string>();
    for (const opp of opportunities) {
      if (opp?.id && opp?.title) {
        opportunityTitleMap.set(opp.id, opp.title);
      }
    }

    const selectedOpportunity =
      opportunities.find((opp) => opp.is_selected) ??
      summary?.latest?.selected_opportunity ??
      null;

    const plans = Array.isArray(currentPlans) ? currentPlans : [];
    const matchedPlan = selectedOpportunity
      ? plans.find((plan) => plan.opportunity_id === selectedOpportunity.id) ?? null
      : null;
    const targetPlanSummary = matchedPlan ?? plans[0] ?? null;

    if (!targetPlanSummary) {
      if (!summary?.workflow_progress?.has_skill_analysis) {
        return { status: 'no-analysis', pendingApprovals };
      }
      if (!selectedOpportunity) {
        return { status: 'no-idea', pendingApprovals };
      }
      return {
        status: 'no-plan',
        selectedOpportunityTitle: selectedOpportunity.title ?? null,
        pendingApprovals,
      };
    }

    const detail = await this.getPlanDetail(targetPlanSummary.id);
    const hasOtherOpportunityPlan = Boolean(
      selectedOpportunity && detail.opportunity_id !== selectedOpportunity.id,
    );

    return {
      status: 'ready',
      plan: detail,
      opportunityTitle: resolvePlanTitle(
        opportunityTitleMap,
        detail.opportunity_id,
        detail.service_description,
      ),
      selectedOpportunityTitle: selectedOpportunity?.title ?? null,
      hasOtherOpportunityPlan,
      weeklyAvailableHours: toSafeNumber(
        summary?.profile_summary?.weekly_available_hours,
        10,
      ),
      incomeTarget: toSafeNumber(summary?.profile_summary?.income_target, 0),
      pendingApprovals,
    };
  },

  async getPlanDetail(planId: string): Promise<BusinessPlanDTO> {
    const data = await api.get<BusinessPlanDTO>(`/plans/${planId}`);
    return normalizePlan(data);
  },

  async updatePlan(
    planId: string,
    payload: UpdatePlanPayload,
  ): Promise<BusinessPlanDTO> {
    const data = await api.patch<BusinessPlanDTO>(`/plans/${planId}`, payload);
    return normalizePlan(data);
  },

  async updateChecklistItem(
    planId: string,
    itemId: string,
    payload: UpdateChecklistItemPayload,
  ): Promise<UpdateChecklistItemResponse> {
    const data = await api.patch<UpdateChecklistItemResponse>(
      `/plans/${planId}/checklist/${itemId}`,
      payload,
    );
    return {
      ...data,
      item: normalizeChecklistItem(data.item),
    };
  },

  async simulatePricing(
    payload: SimulatePricingPayload,
    signal?: AbortSignal,
  ): Promise<PricingSimulationResult> {
    return api.post<PricingSimulationResult>('/plans/simulate-pricing', payload, {
      signal,
    });
  },

  async listVersions(planId: string): Promise<PlanVersionDTO[]> {
    const data = await api.get<PlanVersionDTO[]>(`/plans/${planId}/versions`);
    return Array.isArray(data) ? data.map(normalizePlan) : [];
  },

  async createRevision(planId: string): Promise<CreatePlanRevisionResponse> {
    const data = await api.post<CreatePlanRevisionResponse>(
      `/plans/${planId}/revisions`,
    );
    return {
      previous_version_id: data.previous_version_id,
      new_version: normalizePlan(data.new_version),
    };
  },

  /**
   * @deprecated Jembatan sementara khusus src/services/assetService.ts hingga Tahap 5.
   * Tetap membaca data real dari loadContext() tanpa menghidupkan kembali mock localStorage.
   */
  async load(userId: string, isDemo: boolean): Promise<LegacyPlanLoadResult> {
    // Parameter dipertahankan agar cocok dengan signature pemanggil lama di Tahap 5
    void userId;
    void isDemo;

    const ctx = await pricingService.loadContext();
    if (ctx.status === 'no-analysis') return { status: 'no-analysis' };
    if (ctx.status !== 'ready') return { status: 'no-idea' };

    const { plan } = ctx;
    const defaultPkgId = pickDefaultPackageId(plan.service_packages);
    const defaultIdx = Math.max(
      0,
      plan.service_packages.findIndex((pkg) => pkg.id === defaultPkgId),
    );
    const defaultPkg = plan.service_packages[defaultIdx] ?? null;

    const legacyPlan: BusinessPlan = {
      title: ctx.opportunityTitle,
      version: plan.version_number,
      target: plan.target_client,
      scope: plan.scope_of_work,
      tiers: plan.service_packages.map((pkg, idx) => ({
        id: inferLegacyTierId(pkg.tier_name, idx),
        name: pkg.tier_name,
        price: pkg.price_amount,
        desc: pkg.deliverables.join(' · '),
      })),
      selectedTier: defaultPkg
        ? inferLegacyTierId(defaultPkg.tier_name, defaultIdx)
        : 'standar',
      checklist: plan.checklist_items.map((item) => ({
        id: item.id,
        label: item.title,
        done: item.is_completed,
      })),
      hoursPerWeek: ctx.weeklyAvailableHours,
      clientsPerMonth: defaultPkg?.simulated_clients_per_month || 1,
    };

    return {
      status: 'ready',
      plan: legacyPlan,
      incomeTarget: ctx.incomeTarget,
    };
  },
};