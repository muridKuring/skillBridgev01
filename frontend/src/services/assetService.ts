import { APPROVALS_CHANGED_EVENT } from '../data/approvalsData';
import type {
  AssetApprovalRequestDTO,
  AssetContextResult,
  AssetDownloadUrlDTO,
  AssetVersionDTO,
  BusinessAssetDTO,
  BusinessAssetType,
  CreateAssetRevisionResponse,
  PendingAssetApprovalMap,
  PortfolioContentJson,
  SubmitAssetApprovalPayload,
  UpdateAssetPayload,
} from '../types/asset';
import type { BusinessPlanRecord } from '../types/businessPlan';
import { API_BASE_URL, api } from './api';

interface DashboardSummaryResponse {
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

const ASSET_TYPE_ORDER: Record<BusinessAssetType, number> = {
  portfolio_html: 0,
  proposal_pdf: 1,
  pitch_draft: 2,
};

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function normalizePortfolioContentJson(
  raw: unknown,
): PortfolioContentJson | null {
  if (!isPlainObject(raw)) return null;

  const toStr = (v: unknown) =>
    typeof v === 'string'
      ? v
      : typeof v === 'number' && Number.isFinite(v)
        ? String(v)
        : '';

  return {
    name: toStr(raw.name),
    role: toStr(raw.role),
    photo: toStr(raw.photo),
    email: toStr(raw.email),
    headline: toStr(raw.headline),
    about: toStr(raw.about),
    contacts: Array.isArray(raw.contacts)
      ? raw.contacts
          .filter(isPlainObject)
          .map((c) => ({ label: toStr(c.label), url: toStr(c.url) }))
      : [],
    projects: Array.isArray(raw.projects)
      ? raw.projects.filter(isPlainObject).map((p) => ({
          title: toStr(p.title),
          role: toStr(p.role),
          year: toStr(p.year),
          image: toStr(p.image),
          link: toStr(p.link),
          description: toStr(p.description),
        }))
      : [],
    services: Array.isArray(raw.services)
      ? raw.services.filter(isPlainObject).map((s) => ({
          name: toStr(s.name),
          detail: toStr(s.detail),
          price: toStr(s.price),
        }))
      : [],
    skills: Array.isArray(raw.skills)
      ? raw.skills.filter((s): s is string => typeof s === 'string')
      : [],
  };
}

function normalizeAsset(raw: BusinessAssetDTO): BusinessAssetDTO {
  return {
    ...raw,
    title: String(raw.title ?? ''),
    content_body: String(raw.content_body ?? ''),
    content_json:
      raw.asset_type === 'portfolio_html'
        ? normalizePortfolioContentJson(raw.content_json)
        : null,
    version_number: toSafeNumber(raw.version_number, 1),
    is_current_version: Boolean(raw.is_current_version),
    file_url: raw.file_url ?? null,
  };
}

function sortAssets(items: BusinessAssetDTO[]): BusinessAssetDTO[] {
  return [...items].sort((a, b) => {
    const orderDiff =
      (ASSET_TYPE_ORDER[a.asset_type] ?? 99) -
      (ASSET_TYPE_ORDER[b.asset_type] ?? 99);
    if (orderDiff !== 0) return orderDiff;
    return b.version_number - a.version_number;
  });
}

function resolvePlanTitle(
  opportunityTitleMap: Map<string, string>,
  opportunityId: string,
  fallbackDescription: string,
): string {
  const fromOpportunity = opportunityTitleMap.get(opportunityId)?.trim();
  if (fromOpportunity) return fromOpportunity;
  const trimmed = fallbackDescription.trim();
  if (trimmed.length <= 72) return trimmed || 'Rencana Bisnis Aktif';
  return `${trimmed.slice(0, 69).trimEnd()}…`;
}

function groupPendingAssetApprovals(
  approvals: AssetApprovalRequestDTO[],
): PendingAssetApprovalMap {
  const grouped: PendingAssetApprovalMap = {};
  for (const req of approvals) {
    if (req.decision !== 'pending' || req.target_entity_type !== 'business_asset') {
      continue;
    }
    const existing = grouped[req.target_entity_id] ?? [];
    if (!existing.includes(req.action_type)) {
      grouped[req.target_entity_id] = [...existing, req.action_type];
    }
  }
  return grouped;
}

export const assetService = {
  /**
   * Memuat konteks halaman Pratinjau Aset dari backend:
   * 1) Cari rencana bisnis aktif (utamakan peluang terpilih, fallback plans[0])
   * 2) Ambil aset current_only milik business_plan_id aktif + pengajuan pending
   */
  async loadContext(): Promise<AssetContextResult> {
    const [summary, savedProjects, currentPlans] = await Promise.all([
      api.get<DashboardSummaryResponse>('/dashboard/summary'),
      api.get<SavedProjectsResponse>('/dashboard/saved-projects', {
        params: { include_all_versions: 'false' },
      }),
      api.get<BusinessPlanRecord[]>('/plans', {
        params: { current_only: 'true' },
      }),
    ]);

    const pendingApprovalsCount = toSafeNumber(
      summary?.counts?.pending_approvals,
      0,
    );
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
      ? plans.find((plan) => plan.opportunity_id === selectedOpportunity.id) ??
        null
      : null;
    const targetPlan = matchedPlan ?? plans[0] ?? null;

    if (!targetPlan) {
      return { status: 'no-plan', pendingApprovalsCount };
    }

    const opportunityTitle = resolvePlanTitle(
      opportunityTitleMap,
      targetPlan.opportunity_id,
      targetPlan.service_description,
    );

    const [rawAssets, rawPendingApprovals] = await Promise.all([
      api.get<BusinessAssetDTO[]>('/assets', {
        params: {
          business_plan_id: targetPlan.id,
          current_only: 'true',
        },
      }),
      api.get<AssetApprovalRequestDTO[]>('/approvals', {
        params: {
          decision: 'pending',
          target_entity_type: 'business_asset',
        },
      }),
    ]);

    const assets = sortAssets(
      Array.isArray(rawAssets) ? rawAssets.map(normalizeAsset) : [],
    );

    const pendingApprovalsByAsset = groupPendingAssetApprovals(
      Array.isArray(rawPendingApprovals) ? rawPendingApprovals : [],
    );

    const activePlanVersion = toSafeNumber(targetPlan.version_number, 1);

    if (assets.length > 0) {
      return {
        status: 'ready',
        businessPlanId: targetPlan.id,
        activePlanVersion,
        assetsPlanId: targetPlan.id,
        assetsPlanVersion: activePlanVersion,
        isFromPreviousPlanVersion: false,
        opportunityTitle,
        assets,
        pendingApprovalsByAsset,
        pendingApprovalsCount,
      };
    }

    // Fallback: jika rencana aktif baru direvisi (mis. v2 -> v3),
    // tampilkan aset dari versi rencana sebelumnya pada opportunity yang sama.
    const allCurrentAssetsRaw = await api.get<BusinessAssetDTO[]>('/assets', {
      params: { current_only: 'true' },
    });
    const allCurrentAssets = Array.isArray(allCurrentAssetsRaw)
      ? allCurrentAssetsRaw.map(normalizeAsset)
      : [];

    const uniqueOtherPlanIds = Array.from(
      new Set(
        allCurrentAssets
          .map((item) => item.business_plan_id)
          .filter((id) => Boolean(id) && id !== targetPlan.id),
      ),
    );

    if (uniqueOtherPlanIds.length > 0) {
      const planLookups = await Promise.allSettled(
        uniqueOtherPlanIds.map((planId) =>
          api.get<BusinessPlanRecord>(`/plans/${planId}`),
        ),
      );

      const matchingPreviousPlans: BusinessPlanRecord[] = [];
      for (const lookup of planLookups) {
        if (
          lookup.status === 'fulfilled' &&
          lookup.value?.id &&
          lookup.value.opportunity_id === targetPlan.opportunity_id
        ) {
          matchingPreviousPlans.push(lookup.value);
        }
      }

      matchingPreviousPlans.sort(
        (a, b) =>
          toSafeNumber(b.version_number, 0) - toSafeNumber(a.version_number, 0),
      );

      const latestMatchingPlan = matchingPreviousPlans[0] ?? null;
      if (latestMatchingPlan) {
        const previousAssets = sortAssets(
          allCurrentAssets.filter(
            (item) => item.business_plan_id === latestMatchingPlan.id,
          ),
        );

        if (previousAssets.length > 0) {
          return {
            status: 'ready',
            businessPlanId: targetPlan.id,
            activePlanVersion,
            assetsPlanId: latestMatchingPlan.id,
            assetsPlanVersion: toSafeNumber(
              latestMatchingPlan.version_number,
              1,
            ),
            isFromPreviousPlanVersion: true,
            opportunityTitle,
            assets: previousAssets,
            pendingApprovalsByAsset,
            pendingApprovalsCount,
          };
        }
      }
    }

    return {
      status: 'no-assets',
      businessPlanId: targetPlan.id,
      opportunityTitle,
      pendingApprovalsCount,
    };
  },

  async getAssetDetail(assetId: string): Promise<BusinessAssetDTO> {
    const data = await api.get<BusinessAssetDTO>(`/assets/${assetId}`);
    return normalizeAsset(data);
  },

  async updateAsset(
    assetId: string,
    payload: UpdateAssetPayload,
  ): Promise<BusinessAssetDTO> {
    const data = await api.patch<BusinessAssetDTO>(`/assets/${assetId}`, payload);
    return normalizeAsset(data);
  },

  async listVersions(assetId: string): Promise<AssetVersionDTO[]> {
    const data = await api.get<AssetVersionDTO[]>(`/assets/${assetId}/versions`);
    return Array.isArray(data)
      ? data.map(normalizeAsset).sort((a, b) => b.version_number - a.version_number)
      : [];
  },

  async createRevision(assetId: string): Promise<CreateAssetRevisionResponse> {
    const data = await api.post<CreateAssetRevisionResponse>(
      `/assets/${assetId}/revisions`,
    );
    return {
      previous_version_id: data.previous_version_id,
      new_version: normalizeAsset(data.new_version),
    };
  },

  /** Selalu meminta Signed URL baru dari server (header no-store). */
  async getDownloadUrl(assetId: string): Promise<AssetDownloadUrlDTO> {
    return api.get<AssetDownloadUrlDTO>(`/assets/${assetId}/download-url`);
  },

  async listPendingAssetApprovals(): Promise<{
    byAsset: PendingAssetApprovalMap;
    totalPending: number;
  }> {
    const [pendingAssets, summary] = await Promise.all([
      api.get<AssetApprovalRequestDTO[]>('/approvals', {
        params: {
          decision: 'pending',
          target_entity_type: 'business_asset',
        },
      }),
      api.get<DashboardSummaryResponse>('/dashboard/summary'),
    ]);

    return {
      byAsset: groupPendingAssetApprovals(
        Array.isArray(pendingAssets) ? pendingAssets : [],
      ),
      totalPending: toSafeNumber(summary?.counts?.pending_approvals, 0),
    };
  },

  async submitApproval(
    payload: SubmitAssetApprovalPayload,
  ): Promise<AssetApprovalRequestDTO> {
    const data = await api.post<AssetApprovalRequestDTO>('/approvals', payload);
    window.dispatchEvent(new CustomEvent(APPROVALS_CHANGED_EVENT));
    return data;
  },

  /** URL viewer publik aman (CSP sandbox) khusus aset portfolio_html berstatus published. */
  getPublicPortfolioUrl(assetId: string): string {
    return `${API_BASE_URL}/public/portfolios/${assetId}`;
  },
};