import { AGENT_GREETING, createBaseSteps, createBaseTasks } from '../data/agentData';
import type {
  ActivityLogRecord,
  AgentTask,
  AgentWorkflowSummary,
  ChatMessage,
  ExecutionStep,
  StepStatus,
} from '../types/agent';
import { ApiError, api } from './api';

type UnknownRecord = Record<string, unknown>;

const chatStorageKey = (userId: string) => `sb_agent_chat_${userId}`;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function asNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function summarizeValue(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? (trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed) : null;
  }
  const rec = asRecord(value);
  if (!rec) return null;
  const preferred =
    asString(rec.summary) ??
    asString(rec.message) ??
    asString(rec.title) ??
    asString(rec.note);
  if (preferred) return preferred.length > 140 ? `${preferred.slice(0, 137)}...` : preferred;
  try {
    const raw = JSON.stringify(rec);
    return raw.length > 140 ? `${raw.slice(0, 137)}...` : raw;
  } catch {
    return null;
  }
}

export function normalizeStepStatus(rawStatus: string | null | undefined): StepStatus {
  const s = (rawStatus ?? '').toLowerCase();
  if (/(completed|success|succeeded|done|approved|executed)/.test(s)) return 'completed';
  if (/(failed|error|rejected)/.test(s)) return 'failed';
  if (/(waiting_approval|pending_approval|waiting)/.test(s)) return 'waiting';
  if (/(running|in_progress|retrying|started|processing)/.test(s)) return 'running';
  return 'pending';
}

export function statusLabel(status: StepStatus, retryCount = 0): string {
  switch (status) {
    case 'completed':
      return 'Completed';
    case 'failed':
      return retryCount > 0 ? `Gagal · Retry ${retryCount}/3` : 'Gagal';
    case 'running':
      return retryCount > 0 ? `In Progress · Retry ${retryCount}/3` : 'In Progress';
    case 'waiting':
      return 'Menunggu Approval';
    default:
      return 'Pending';
  }
}

export function sortLogsDesc(logs: ActivityLogRecord[]): ActivityLogRecord[] {
  return [...logs].sort((a, b) => {
    const ta = a.created_at ? Date.parse(a.created_at) : 0;
    const tb = b.created_at ? Date.parse(b.created_at) : 0;
    if (Number.isNaN(tb) && Number.isNaN(ta)) return 0;
    if (Number.isNaN(tb)) return -1;
    if (Number.isNaN(ta)) return 1;
    return tb - ta;
  });
}

function mapToolToStepId(toolName: string): string | null {
  const t = toolName.toLowerCase();
  if (t.includes('get_user_skills') || t.includes('skill_profile')) return 's1';
  if (t.includes('save_skill_analysis') || t.includes('skill_analysis')) return 's2';
  if (t.includes('search_market') || t.includes('opportunit') || t.includes('market_data')) return 's3';
  if (
    t.includes('asset') ||
    t.includes('business_plan') ||
    t.includes('service_package') ||
    t.includes('checklist')
  ) {
    return 's4';
  }
  if (t.includes('publish') || t.includes('portfolio') || t.includes('export') || t.includes('pdf')) return 's5';
  if (t.includes('email') || t.includes('pitch') || t.includes('mail')) return 's6';
  return null;
}

function extractActivityLogs(raw: unknown): ActivityLogRecord[] {
  const list = Array.isArray(raw)
    ? raw
    : asArray(
        asRecord(raw)?.logs ??
          asRecord(raw)?.activity_logs ??
          asRecord(raw)?.items,
      );

  const parsed: ActivityLogRecord[] = [];
  list.forEach((item, index) => {
    const rec = asRecord(item);
    if (!rec) return;
    parsed.push({
      id: asString(rec.id) ?? `log-${index}`,
      user_id: asString(rec.user_id) ?? undefined,
      business_plan_id: asString(rec.business_plan_id),
      approval_request_id: asString(rec.approval_request_id),
      step_order: typeof rec.step_order === 'number' ? rec.step_order : null,
      tool_name: asString(rec.tool_name) ?? 'unknown_tool',
      approval_level: asString(rec.approval_level),
      status: asString(rec.status) ?? 'pending',
      retry_count: asNumber(rec.retry_count),
      model_used: asString(rec.model_used),
      input_summary: rec.input_summary,
      output_summary: rec.output_summary,
      error_detail: asString(rec.error_detail),
      created_at: asString(rec.created_at),
    });
  });

  return sortLogsDesc(parsed);
}

function extractWorkflowSummary(raw: unknown, hasSkills: boolean): AgentWorkflowSummary {
  const root = asRecord(raw) ?? {};
  const analyses = asArray(root.skill_analyses);
  const opportunities = asArray(root.opportunities);
  const businessPlans = asArray(root.business_plans);
  const businessAssets = asArray(root.business_assets);
  const approvals = asArray(root.approval_requests);

  const latestAnalysis = asRecord(analyses[0]);
  const selectedOpp =
    opportunities.map(asRecord).find((o) => o?.is_selected === true) ?? null;

  const activePlan =
    businessPlans.map(asRecord).find((p) => p?.is_current_version === true) ??
    asRecord(businessPlans[0]);

  const activeAssets = businessAssets
    .map(asRecord)
    .filter((a) => a && a.is_current_version !== false);

  let pendingApprovalsCount = 0;
  let hasPendingPublishApproval = false;
  let hasExecutedPublishApproval = false;
  let hasPendingEmailApproval = false;
  let hasExecutedEmailApproval = false;

  for (const item of approvals) {
    const rec = asRecord(item);
    if (!rec) continue;
    const status = (asString(rec.status) ?? '').toLowerCase();
    const action = (asString(rec.action_type) ?? asString(rec.target_entity_type) ?? '').toLowerCase();
    const isPending = status === 'pending' || status === 'pending_approval' || status === 'waiting';
    const isExecuted = status === 'approved' || status === 'executed' || status === 'completed';

    if (isPending) pendingApprovalsCount += 1;

    if (/(email|pitch|mail)/.test(action)) {
      if (isPending) hasPendingEmailApproval = true;
      if (isExecuted) hasExecutedEmailApproval = true;
    } else if (/(publish|portfolio|export|pdf|asset)/.test(action)) {
      if (isPending) hasPendingPublishApproval = true;
      if (isExecuted) hasExecutedPublishApproval = true;
    }
  }

  return {
    hasSkills,
    latestAnalysisId: asString(latestAnalysis?.id),
    opportunitiesCount: opportunities.length,
    selectedOpportunityId: asString(selectedOpp?.id),
    selectedOpportunityTitle:
      asString(selectedOpp?.title) ??
      asString(selectedOpp?.service_title) ??
      (selectedOpp ? 'Peluang terpilih' : null),
    latestBusinessPlanId: asString(activePlan?.id),
    latestBusinessPlanTitle:
      asString(activePlan?.title) ??
      asString(activePlan?.business_name) ??
      asString(activePlan?.value_proposition) ??
      (activePlan ? 'Rencana Bisnis Aktif' : null),
    assetsCount: activeAssets.length,
    pendingApprovalsCount,
    hasPendingPublishApproval,
    hasExecutedPublishApproval,
    hasPendingEmailApproval,
    hasExecutedEmailApproval,
  };
}

export function buildStepsFromBackend(
  summary: AgentWorkflowSummary | null,
  logs: ActivityLogRecord[],
): ExecutionStep[] {
  const steps = createBaseSteps();
  const latestByStep = new Map<string, ActivityLogRecord>();

  for (const log of sortLogsDesc(logs)) {
    const stepId = mapToolToStepId(log.tool_name);
    if (stepId && !latestByStep.has(stepId)) {
      latestByStep.set(stepId, log);
    }
  }

  return steps.map((step) => {
    const log = latestByStep.get(step.id);
    let status: StepStatus = step.status;
    let tool = step.tool;
    let retryCount = 0;

    if (log) {
      status = normalizeStepStatus(log.status);
      tool = log.tool_name;
      retryCount = asNumber(log.retry_count);
    }

    if (summary) {
      if (step.id === 's1' && summary.hasSkills && status === 'pending') {
        status = 'completed';
      }
      if (step.id === 's2' && summary.latestAnalysisId && status !== 'failed') {
        status = 'completed';
      }
      if (step.id === 's3' && summary.opportunitiesCount > 0 && status !== 'failed') {
        status = 'completed';
      }
      if (step.id === 's4' && summary.assetsCount > 0 && status !== 'failed') {
        status = 'completed';
      }
      if (step.id === 's5') {
        if (summary.hasPendingPublishApproval) status = 'waiting';
        else if (summary.hasExecutedPublishApproval && status !== 'failed') status = 'completed';
      }
      if (step.id === 's6') {
        if (summary.hasPendingEmailApproval) status = 'waiting';
        else if (summary.hasExecutedEmailApproval && status !== 'failed') status = 'completed';
      }
    }

    return {
      ...step,
      tool,
      status,
      label: statusLabel(status, retryCount),
      modelUsed: log?.model_used ?? null,
      retryCount,
      errorDetail: log?.error_detail ?? null,
      createdAt: log?.created_at ?? null,
      approvalLevel: log?.approval_level ?? null,
      summary: summarizeValue(log?.output_summary),
    };
  });
}

export function buildTasksFromSummary(summary: AgentWorkflowSummary | null): AgentTask[] {
  const tasks = createBaseTasks();
  if (!summary) return tasks;
  return [
    { ...tasks[0], done: summary.latestAnalysisId !== null },
    { ...tasks[1], done: summary.opportunitiesCount > 0 },
    { ...tasks[2], done: summary.latestBusinessPlanId !== null },
    { ...tasks[3], done: summary.assetsCount > 0 },
  ];
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Terjadi kendala saat menghubungi server.';
}

export function summarizeWorkflowResult(
  kind: 'skill_opportunity' | 'business_plan' | 'asset_generation',
  raw: unknown,
): string {
  const rec = asRecord(raw) ?? {};

  if (kind === 'skill_opportunity') {
    const opps = asArray(rec.opportunities);
    return opps.length > 0
      ? `Analisis skill & riset peluang selesai! ${opps.length} peluang layanan baru sudah disimpan. Buka halaman Peluang & Riset Pasar untuk memilih satu.`
      : 'Analisis skill selesai dijalankan dan hasilnya telah disimpan.';
  }

  if (kind === 'business_plan') {
    const plan = asRecord(rec.business_plan);
    const packages = asArray(plan?.service_packages);
    const checklists = asArray(plan?.checklist_items);
    const title = asString(plan?.title) ?? asString(plan?.business_name);
    const label = title ? `"${title}"` : 'Rencana bisnis baru';
    return `${label} berhasil disusun (${packages.length} paket layanan, ${checklists.length} item checklist). Buka halaman Rencana Bisnis untuk meninjaunya.`;
  }

  const assets = asArray(rec.assets);
  return assets.length > 0
    ? `${assets.length} draf aset bisnis selesai dibuat dan disimpan sebagai versi draf. Langkah ekspor, publikasi, dan pengiriman email menunggu persetujuanmu di Pusat Persetujuan.`
    : 'Pembuatan draf aset selesai dijalankan. Periksa halaman Pratinjau Aset dan Pusat Persetujuan.';
}

export const agentService = {
  readChat(userId: string): ChatMessage[] {
    try {
      const raw = localStorage.getItem(chatStorageKey(userId));
      if (!raw) return [{ id: 'm0', role: 'agent', text: AGENT_GREETING }];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [{ id: 'm0', role: 'agent', text: AGENT_GREETING }];
      const valid = parsed
        .map(asRecord)
        .filter((item): item is UnknownRecord => item !== null)
        .map((item, idx) => ({
          id: asString(item.id) ?? `m-${idx}`,
          role: item.role === 'user' ? ('user' as const) : ('agent' as const),
          text: asString(item.text) ?? '',
        }))
        .filter((item) => item.text.length > 0);
      return valid.length > 0 ? valid : [{ id: 'm0', role: 'agent', text: AGENT_GREETING }];
    } catch {
      return [{ id: 'm0', role: 'agent', text: AGENT_GREETING }];
    }
  },

  saveChat(userId: string, messages: ChatMessage[]) {
    try {
      // Simpan maksimal 60 pesan terakhir agar ringan
      localStorage.setItem(chatStorageKey(userId), JSON.stringify(messages.slice(-60)));
    } catch {
      // Abaikan bila quota browser penuh
    }
  },

  clearChat(userId: string) {
    try {
      localStorage.removeItem(chatStorageKey(userId));
    } catch {
      // Abaikan
    }
  },

  async fetchSnapshot(hasSkills: boolean): Promise<AgentWorkflowSummary> {
    const raw = await api.get<unknown>('/dashboard/saved-projects?include_all_versions=false');
    return extractWorkflowSummary(raw, hasSkills);
  },

  async fetchActivityLogs(options?: {
    businessPlanId?: string;
    status?: string;
    limit?: number;
  }): Promise<ActivityLogRecord[]> {
    const params = new URLSearchParams();
    if (options?.businessPlanId) params.set('business_plan_id', options.businessPlanId);
    if (options?.status) params.set('status', options.status);
    params.set('limit', String(options?.limit ?? 30));
    const qs = params.toString();
    const raw = await api.get<unknown>(`/activity-logs${qs ? `?${qs}` : ''}`);
    return extractActivityLogs(raw);
  },

  async runSkillOpportunity(userGoalNote?: string): Promise<unknown> {
    const body: UnknownRecord = {};
    const trimmed = userGoalNote?.trim();
    if (trimmed) body.user_goal_note = trimmed;
    return api.post<unknown>('/agent/workflows/skill-opportunity', body);
  },

  async runBusinessPlan(params?: {
    opportunityId?: string;
    customNotes?: string;
  }): Promise<unknown> {
    const body: UnknownRecord = {};
    if (params?.opportunityId) body.opportunity_id = params.opportunityId;
    const trimmed = params?.customNotes?.trim();
    if (trimmed) body.custom_notes = trimmed;
    return api.post<unknown>('/agent/workflows/business-plan', body);
  },

  async runAssetGeneration(params?: {
    businessPlanId?: string;
    customNotes?: string;
  }): Promise<unknown> {
    const body: UnknownRecord = {};
    if (params?.businessPlanId) body.business_plan_id = params.businessPlanId;
    const trimmed = params?.customNotes?.trim();
    if (trimmed) body.custom_notes = trimmed;
    return api.post<unknown>('/agent/workflows/asset-generation', body);
  },
};