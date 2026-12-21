import { APPROVALS_CHANGED_EVENT } from '../data/approvalsData';
import { DEMO_ASSETS } from '../data/assetsData';
import type {
  Asset,
  AssetApprovalRequestDTO,
  AssetBundle,
  AssetContextResult,
  AssetDownloadUrlDTO,
  AssetKind,
  AssetLoadResult,
  AssetRequests,
  AssetVersionDTO,
  BusinessAssetDTO,
  BusinessAssetType,
  CreateAssetRevisionResponse,
  PendingAssetApprovalMap,
  SubmitAssetApprovalPayload,
  UpdateAssetPayload,
} from '../types/asset';
import type { BusinessPlanDTO, BusinessPlanRecord } from '../types/businessPlan';
import { formatRupiahCompact } from '../utils/formatCurrency';
import { API_BASE_URL, api } from './api';
import { pricingService } from './pricingService';
import { skillService } from './skillService';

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

function normalizeAsset(raw: BusinessAssetDTO): BusinessAssetDTO {
  return {
    ...raw,
    title: String(raw.title ?? ''),
    content_body: String(raw.content_body ?? ''),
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

/* -------------------------------------------------------------------------- */
/* Helper jembatan sementara Tahap 6/7 (mock approvalService & 3 kartu lama)   */
/* -------------------------------------------------------------------------- */
const legacyKey = (uid: string, part: 'assets' | 'requests') =>
  `sb_asset_${part}_${uid}`;

function legacyRead<T>(k: string): T | null {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function legacyWrite(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* abaikan jika storage tidak tersedia */
  }
}

function buildLegacyAssets(
  plan: BusinessPlanDTO,
  planTitle: string,
  projects: string,
  ownerName: string,
): AssetBundle {
  const defaultPkg =
    plan.service_packages.find((p) =>
      p.tier_name.toLowerCase().includes('standar'),
    ) ??
    plan.service_packages[0] ??
    null;
  const first = ownerName.split(' ')[0] || ownerName;
  const idea = planTitle.toLowerCase();
  const priceText = defaultPkg
    ? `paket ${defaultPkg.tier_name} ${formatRupiahCompact(defaultPkg.price_amount)} (ESTIMASI)`
    : 'estimasi harga menyesuaikan ruang lingkup';

  return {
    portfolio: {
      kind: 'portfolio',
      version: plan.version_number,
      name: ownerName,
      tagline: `Layanan ${idea} untuk ${plan.target_client.replace(/\.$/, '')}`,
      projects:
        projects
          .split(/[,;]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .join(' · ') || 'Tambahkan proyekmu lewat tombol Edit',
    },
    proposal: {
      kind: 'proposal',
      version: plan.version_number,
      title: `Penawaran ${planTitle}`,
      summary: `Ruang lingkup, jadwal pengerjaan, ${priceText}`,
    },
    pitch: {
      kind: 'pitch',
      version: plan.version_number,
      to: '',
      subject: `Bantuan ${idea} untuk usaha Anda`,
      message: `Halo, saya ${first}. Saya bisa bantu ${idea} untuk usaha Anda.`,
    },
  };
}

/** @deprecated Dipakai oleh 3 komponen kartu lama hingga pembersihan Tahap 7. */
export const ASSET_LABEL: Record<AssetKind, string> = {
  portfolio: 'portofolio',
  proposal: 'proposal',
  pitch: 'pitch',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** @deprecated Dipakai oleh 3 komponen kartu lama hingga pembersihan Tahap 7. */
export function validateAsset(a: Asset): Record<string, string> {
  const e: Record<string, string> = {};
  const need = (field: string, value: string, msg: string) => {
    if (!value.trim()) e[field] = msg;
  };
  switch (a.kind) {
    case 'portfolio':
      need('name', a.name, 'Nama wajib diisi.');
      need('tagline', a.tagline, 'Tagline wajib diisi.');
      need('projects', a.projects, 'Isi minimal satu proyek.');
      break;
    case 'proposal':
      need('title', a.title, 'Judul wajib diisi.');
      need('summary', a.summary, 'Ringkasan wajib diisi.');
      break;
    case 'pitch':
      if (!EMAIL_RE.test(a.to.trim())) e.to = 'Isi email penerima yang valid.';
      need('subject', a.subject, 'Subjek wajib diisi.');
      need('message', a.message, 'Pesan wajib diisi.');
      break;
  }
  return e;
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

  /* ------------------------------------------------------------------------ */
  /* Jembatan sementara khusus approvalService.ts hingga Tahap 6              */
  /* ------------------------------------------------------------------------ */
  /** @deprecated Akan dihapus saat approvalService.ts diintegrasikan di Tahap 6. */
  async load(
    userId: string,
    isDemo: boolean,
    ownerName: string,
  ): Promise<AssetLoadResult> {
    const requests = legacyRead<AssetRequests>(legacyKey(userId, 'requests')) ?? {};
    const stored = legacyRead<AssetBundle>(legacyKey(userId, 'assets'));
    if (stored) {
      return { status: 'ready', assets: stored, requests };
    }
    if (isDemo) {
      return { status: 'ready', assets: DEMO_ASSETS, requests };
    }

    const [planCtx, { profile }] = await Promise.all([
      pricingService.loadContext(),
      skillService.load(userId, isDemo),
    ]);
    if (planCtx.status !== 'ready') return { status: 'no-plan' };

    return {
      status: 'ready',
      assets: buildLegacyAssets(
        planCtx.plan,
        planCtx.opportunityTitle,
        profile.projects,
        ownerName,
      ),
      requests,
    };
  },

  /** @deprecated Akan dihapus saat approvalService.ts diintegrasikan di Tahap 6. */
  removeRequest(userId: string, kind: AssetKind) {
    const current = legacyRead<AssetRequests>(legacyKey(userId, 'requests')) ?? {};
    delete current[kind];
    legacyWrite(legacyKey(userId, 'requests'), current);
    window.dispatchEvent(new Event(APPROVALS_CHANGED_EVENT));
  },
};