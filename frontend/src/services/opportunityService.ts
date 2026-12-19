import { CONFIDENCE_LEVEL_LABELS } from '../constants/labels';
import type {
  MarketDataSource,
  OpportunityData,
  OpportunityRecord,
  ServiceIdea,
} from '../types/opportunity';
import type { ConfidenceLevel, SkillAnalysisRecord } from '../types/skill';
import { api } from './api';

interface SavedProjectsResponse {
  skill_analyses?: SkillAnalysisRecord[];
  opportunities?: OpportunityRecord[];
}

function normalizeConfidenceLevel(raw: unknown): ConfidenceLevel {
  if (raw === 'high' || raw === 'medium' || raw === 'low') return raw;
  return 'medium';
}

function getSafeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractReadableText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const primary = obj.title ?? obj.label ?? obj.assumption ?? obj.name ?? obj.point;
    const secondary = obj.description ?? obj.detail ?? obj.note ?? obj.reason ?? obj.validation;
    const parts: string[] = [];

    if (typeof primary === 'string' && primary.trim()) {
      parts.push(primary.trim());
    }
    if (
      typeof secondary === 'string' &&
      secondary.trim() &&
      secondary.trim() !== primary
    ) {
      parts.push(secondary.trim());
    }
    if (parts.length > 0) return parts.join(' — ');

    const stringValues = Object.values(obj)
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.trim());
    if (stringValues.length > 0) return stringValues.join(' — ');
  }
  return '';
}

function parseAssumptions(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map(extractReadableText).filter(Boolean);
  }
  const single = extractReadableText(raw);
  return single ? [single] : [];
}

function formatHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function parseMarketDataSources(raw: unknown): MarketDataSource[] {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const results: MarketDataSource[] = [];

  for (const item of list) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (!trimmed) continue;
      const safeUrl = getSafeHttpUrl(trimmed);
      results.push({
        label: safeUrl ? formatHostname(safeUrl) : trimmed,
        url: safeUrl,
        note: null,
      });
      continue;
    }

    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const safeUrl =
        getSafeHttpUrl(obj.url) ??
        getSafeHttpUrl(obj.link) ??
        getSafeHttpUrl(obj.source_url);
      const rawLabel = [obj.title, obj.source, obj.name, obj.label].find(
        (v): v is string => typeof v === 'string' && v.trim().length > 0,
      );
      const rawNote = [obj.note, obj.summary, obj.snippet, obj.price_range, obj.estimate].find(
        (v): v is string => typeof v === 'string' && v.trim().length > 0,
      );

      const label =
        rawLabel?.trim() ||
        (safeUrl ? formatHostname(safeUrl) : rawNote?.trim() || 'ESTIMASI');
      const note =
        rawNote?.trim() && rawNote.trim() !== label ? rawNote.trim() : null;

      if (label || safeUrl) {
        results.push({ label, url: safeUrl, note });
      }
    }
  }

  return results;
}

function extractOpportunityRecord(raw: unknown): OpportunityRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.opportunity && typeof obj.opportunity === 'object') {
    return obj.opportunity as OpportunityRecord;
  }
  if (typeof obj.id === 'string') {
    return obj as unknown as OpportunityRecord;
  }
  return null;
}

export function mapOpportunityRecord(record: OpportunityRecord): ServiceIdea {
  const confidenceLevel = normalizeConfidenceLevel(record.confidence_level);
  const assumptions = parseAssumptions(record.assumptions);
  const marketDataSources = parseMarketDataSources(record.market_data_sources);
  const hasVerifiedSources = marketDataSources.some((src) => Boolean(src.url));
  const fitReason = record.fit_reason?.trim() || '';
  const rationale = record.rationale?.trim() || '';
  const isSelected = Boolean(record.is_selected);

  const why: string[] = [];
  if (fitReason) why.push(`Kecocokan keahlian: ${fitReason}`);
  if (rationale && rationale !== fitReason) why.push(rationale);
  if (why.length === 0) {
    why.push('Alasan terperinci dari AI Agent belum tersedia untuk peluang ini.');
  }

  return {
    id: record.id,
    skillAnalysisId: record.skill_analysis_id ?? null,
    title: record.title?.trim() || 'Peluang Layanan',
    problem: record.client_problem?.trim() || 'Masalah klien belum dirinci.',
    client: record.target_client?.trim() || 'Target klien belum dirinci.',
    fitReason: fitReason || 'Belum ada rincian kecocokan keahlian.',
    assumption:
      assumptions[0] ||
      'Belum ada asumsi tercatat. Validasi langsung dengan calon klien pertama.',
    assumptions,
    marketDataSources,
    hasVerifiedSources,
    rationale: rationale || fitReason || 'Belum ada alasan analisis tercatat.',
    why,
    check:
      assumptions.length > 0
        ? assumptions.join('; ')
        : 'Validasi kebutuhan dan kesediaan bayar langsung ke 3–5 calon klien.',
    confidence: CONFIDENCE_LEVEL_LABELS[confidenceLevel],
    confidenceLevel,
    isSelected,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
    priceMin: 0,
    priceMax: 0,
    recommended: false,
  };
}

export const opportunityService = {
  async load(
    ...legacyArgs: [userId?: string, isDemo?: boolean]
  ): Promise<OpportunityData> {
    void legacyArgs;
    const saved = await api.get<SavedProjectsResponse>('/dashboard/saved-projects', {
      params: { include_all_versions: 'false' },
    });

    const latestAnalysis = saved.skill_analyses?.[0] ?? null;
    const allOpportunities = Array.isArray(saved.opportunities)
      ? saved.opportunities
      : [];

    if (!latestAnalysis) {
      return {
        hasAnalysis: false,
        analysisId: null,
        ideas: [],
        selectedId: null,
      };
    }

    const matched = allOpportunities.filter(
      (item) =>
        !item.skill_analysis_id || item.skill_analysis_id === latestAnalysis.id,
    );

    const ideas = matched.map(mapOpportunityRecord);
    const selectedId = ideas.find((item) => item.isSelected)?.id ?? null;

    return {
      hasAnalysis: true,
      analysisId: latestAnalysis.id,
      ideas,
      selectedId,
    };
  },

  async selectOpportunity(opportunityId: string): Promise<OpportunityRecord | null> {
    const raw = await api.patch<unknown>(
      `/agent/opportunities/${encodeURIComponent(opportunityId)}/select`,
    );
    return extractOpportunityRecord(raw);
  },

  /** @deprecated Sementara untuk kompatibilitas modul lama sebelum migrasi selesai. */
  async select(
    userIdOrId: string,
    opportunityId?: string | null,
  ): Promise<OpportunityRecord | null> {
    const targetId = opportunityId === undefined ? userIdOrId : opportunityId;
    if (!targetId) return null;
    return this.selectOpportunity(targetId);
  },
};