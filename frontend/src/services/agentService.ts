import { ASSET_TYPE_LABELS, STEP_STATUS_LABELS, formatLabel } from '../constants/labels';
import { AGENT_GREETING, createBaseSteps, createBaseTasks } from '../data/agentData';
import type {
  ActivityLogRecord,
  AgentTask,
  AgentWorkflowSummary,
  ChatMessage,
  ExecutionStep,
  ExternalActionStepInfo,
  StepStatus,
  WorkflowKind,
} from '../types/agent';
import type { BusinessAssetDTO } from '../types';
import { ApiError, api } from './api';

type UnknownRecord = Record<string, unknown>;

const CHAT_STORAGE_PREFIX = 'sb_agent_chat_';
const chatStorageKey = (userId: string) => `${CHAT_STORAGE_PREFIX}${userId}`;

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

function parseTimestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function clipText(text: string, maxLen = 120): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 3).trimEnd()}...`;
}

function summarizeValue(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? clipText(trimmed, 130) : null;
  }

  const rec = asRecord(value);
  if (!rec) return null;

  const preferred =
    asString(rec.summary) ??
    asString(rec.message) ??
    asString(rec.title) ??
    asString(rec.note);
  if (preferred) return clipText(preferred, 130);

  if (Array.isArray(rec.skills)) {
    return `${rec.skills.length} keahlian dimuat dari profil.`;
  }

  if (typeof rec.saved_count === 'number' && Number.isFinite(rec.saved_count)) {
    return `${rec.saved_count} peluang layanan berhasil disimpan.`;
  }

  if (Array.isArray(rec.opportunities)) {
    return `${rec.opportunities.length} peluang layanan diproses.`;
  }

  if (Array.isArray(rec.service_packages) || Array.isArray(rec.packages)) {
    const pkgCount = asArray(rec.service_packages ?? rec.packages).length;
    return `${pkgCount} paket layanan dihitung.`;
  }

  const assetType = asString(rec.asset_type);
  if (assetType) {
    const assetLabel = formatLabel(ASSET_TYPE_LABELS, assetType, 'aset bisnis');
    return `Aset ${assetLabel} diproses.`;
  }

  const description = asString(rec.service_description);
  if (description) return clipText(description, 120);

  const rationale = asString(rec.rationale);
  if (rationale) return clipText(rationale, 120);

  return null;
}

function buildPlanDisplayTitle(plan: UnknownRecord | null, opportunities: UnknownRecord[]): string | null {
  if (!plan) return null;
  const version = asNumber(plan.version_number);
  const versionSuffix = version > 0 ? ` (v${version})` : '';

  const description = asString(plan.service_description);
  if (description) {
    const firstSentence = description.split(/[.!?\n]/)[0]?.trim() || description;
    return `${clipText(firstSentence, 52)}${versionSuffix}`;
  }

  const targetClient = asString(plan.target_client);
  if (targetClient) {
    return `Layanan untuk ${clipText(targetClient, 40)}${versionSuffix}`;
  }

  const oppId = asString(plan.opportunity_id);
  const linkedOpp = oppId ? opportunities.find((o) => asString(o.id) === oppId) : undefined;
  const oppTitle = asString(linkedOpp?.title);
  if (oppTitle) {
    return `${clipText(oppTitle, 46)}${versionSuffix}`;
  }

  return `Rencana Bisnis Aktif${versionSuffix}`;
}

export function normalizeStepStatus(rawStatus: string | null | undefined): StepStatus {
  const s = (rawStatus ?? '').toLowerCase();
  if (/(completed|success|succeeded|done|approved|executed)/.test(s)) return 'completed';
  if (/(failed|error|rejected)/.test(s)) return 'failed';
  if (/(waiting_approval|pending_approval|waiting|revision_requested)/.test(s)) return 'waiting';
  if (/(running|in_progress|retry|retrying|started|processing)/.test(s)) return 'running';
  return 'pending';
}

export function statusLabel(status: StepStatus, retryCount = 0): string {
  const base = STEP_STATUS_LABELS[status];
  if ((status === 'failed' || status === 'running') && retryCount > 0) {
    return `${base} · Percobaan ${retryCount}/3`;
  }
  return base;
}

export function sortLogsDesc(logs: ActivityLogRecord[]): ActivityLogRecord[] {
  return [...logs].sort((a, b) => {
    const diff = parseTimestamp(b.created_at) - parseTimestamp(a.created_at);
    if (diff !== 0) return diff;
    return (b.step_order ?? 0) - (a.step_order ?? 0);
  });
}

function mapToolToStepId(toolName: string): string | null {
  const t = toolName.toLowerCase();
  if (t.includes('export_asset_file') || t.includes('export_file') || t.includes('export') || t.includes('pdf')) {
    return 's6';
  }
  if (t.includes('publish_portfolio') || t.includes('publish')) {
    return 's7';
  }
  if (t.includes('send_pitch_email') || t.includes('send_email') || t.includes('pitch') || t.includes('email') || t.includes('mail')) {
    return 's8';
  }
  if (t.includes('get_user_skills') || t.includes('skill_profile')) return 's1';
  if (t.includes('save_skill_analysis') || t.includes('skill_analysis')) return 's2';
  if (t.includes('search_market') || t.includes('opportunit') || t.includes('market_data')) return 's3';
  if (
    t.includes('calculate_service_pricing') ||
    t.includes('business_plan') ||
    t.includes('service_package') ||
    t.includes('checklist')
  ) {
    return 's4';
  }
  if (t.includes('save_business_asset') || t.includes('generate_business_asset') || t.includes('business_asset')) {
    return 's5';
  }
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
    const rawLevel = rec.approval_level;
    const approvalLevel =
      typeof rawLevel === 'number' || typeof rawLevel === 'string' ? rawLevel : null;
    parsed.push({
      id: asString(rec.id) ?? `log-${index}`,
      user_id: asString(rec.user_id) ?? undefined,
      business_plan_id: asString(rec.business_plan_id),
      approval_request_id: asString(rec.approval_request_id),
      step_order: typeof rec.step_order === 'number' ? rec.step_order : null,
      tool_name: asString(rec.tool_name) ?? 'unknown_tool',
      approval_level: approvalLevel,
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

function computeExternalStepInfo(
  approvalsForAction: UnknownRecord[],
  actionsForAction: UnknownRecord[],
  actionsByApprovalId: Map<string, UnknownRecord>,
): ExternalActionStepInfo {
  const sortedApprovals = [...approvalsForAction].sort(
    (a, b) =>
      parseTimestamp(asString(b.decided_at) ?? asString(b.created_at)) -
      parseTimestamp(asString(a.decided_at) ?? asString(a.created_at)),
  );

  const sortedActions = [...actionsForAction].sort(
    (a, b) =>
      parseTimestamp(asString(b.executed_at) ?? asString(b.created_at)) -
      parseTimestamp(asString(a.executed_at) ?? asString(a.created_at)),
  );

  const pendingApproval = sortedApprovals.find(
    (rec) => (asString(rec.decision) ?? '').toLowerCase() === 'pending',
  );
  if (pendingApproval) {
    return {
      state: 'pending_decision',
      timestamp: asString(pendingApproval.created_at),
      errorMessage: null,
    };
  }

  const approvedApprovals = sortedApprovals.filter(
    (rec) => (asString(rec.decision) ?? '').toLowerCase() === 'approved',
  );

  const processingApprovalAction = approvedApprovals
    .map((rec) => actionsByApprovalId.get(asString(rec.id) ?? ''))
    .find((act) => (asString(act?.execution_status) ?? '').toLowerCase() === 'pending');

  if (processingApprovalAction) {
    return {
      state: 'processing',
      timestamp: asString(processingApprovalAction.created_at),
      errorMessage: null,
    };
  }

  const unexecutedApproved = approvedApprovals.find((rec) => {
    const id = asString(rec.id);
    return id ? !actionsByApprovalId.has(id) : false;
  });
  if (unexecutedApproved) {
    return {
      state: 'ready_to_execute',
      timestamp: asString(unexecutedApproved.decided_at) ?? asString(unexecutedApproved.created_at),
      errorMessage: null,
    };
  }

  const latestAction = sortedActions[0];
  const latestApproval = sortedApprovals[0];
  const latestActionTs = parseTimestamp(
    asString(latestAction?.executed_at) ?? asString(latestAction?.created_at),
  );
  const latestApprovalTs = parseTimestamp(
    asString(latestApproval?.decided_at) ?? asString(latestApproval?.created_at),
  );
  const latestDecision = (asString(latestApproval?.decision) ?? '').toLowerCase();

  if (
    latestApproval &&
    latestApprovalTs > latestActionTs &&
    (latestDecision === 'revision_requested' || latestDecision === 'rejected')
  ) {
    return {
      state: latestDecision,
      timestamp: asString(latestApproval.decided_at) ?? asString(latestApproval.created_at),
      errorMessage: asString(latestApproval.revision_notes),
    };
  }

  if (latestAction) {
    const execStatus = (asString(latestAction.execution_status) ?? '').toLowerCase();
    const actionTs = asString(latestAction.executed_at) ?? asString(latestAction.created_at);
    if (execStatus === 'pending') {
      return { state: 'processing', timestamp: actionTs, errorMessage: null };
    }
    if (execStatus === 'success') {
      return { state: 'succeeded', timestamp: actionTs, errorMessage: null };
    }
    if (execStatus === 'failed') {
      return {
        state: 'failed',
        timestamp: actionTs,
        errorMessage: asString(latestAction.error_message),
      };
    }
  }

  if (latestApproval && (latestDecision === 'revision_requested' || latestDecision === 'rejected')) {
    return {
      state: latestDecision,
      timestamp: asString(latestApproval.decided_at) ?? asString(latestApproval.created_at),
      errorMessage: asString(latestApproval.revision_notes),
    };
  }

  return { state: 'none', timestamp: null, errorMessage: null };
}

function filterRecordsByActiveAssets(
  records: UnknownRecord[],
  idField: 'target_entity_id' | 'business_asset_id',
  activeAssetIds: Set<string>,
): UnknownRecord[] {
  const hasIdField = records.some((rec) => asString(rec[idField]) !== null);
  // Jika respons server tidak menyertakan field id target, biarkan daftar apa adanya
  if (!hasIdField) return records;
  if (activeAssetIds.size === 0) return [];
  return records.filter((rec) => {
    const id = asString(rec[idField]);
    return id !== null && activeAssetIds.has(id);
  });
}

function computeActionInfoForActiveAssets(
  rawApprovals: UnknownRecord[],
  rawActions: UnknownRecord[],
  actionsByApprovalId: Map<string, UnknownRecord>,
  activeAssetIds: Set<string>,
  hasMatchingActiveAsset: boolean,
): ExternalActionStepInfo {
  const scopedApprovals = filterRecordsByActiveAssets(
    rawApprovals,
    'target_entity_id',
    activeAssetIds,
  );
  const scopedActions = filterRecordsByActiveAssets(
    rawActions,
    'business_asset_id',
    activeAssetIds,
  );

  if (
    scopedApprovals.length === 0 &&
    scopedActions.length === 0 &&
    hasMatchingActiveAsset &&
    (rawApprovals.length > 0 || rawActions.length > 0)
  ) {
    return { state: 'superseded', timestamp: null, errorMessage: null };
  }

  return computeExternalStepInfo(
    scopedApprovals,
    scopedActions,
    actionsByApprovalId,
  );
}

function extractWorkflowSummary(raw: unknown): AgentWorkflowSummary {
  const root = asRecord(raw) ?? {};
  const analyses = asArray(root.skill_analyses).map(asRecord).filter((v): v is UnknownRecord => v !== null);
  const opportunities = asArray(root.opportunities).map(asRecord).filter((v): v is UnknownRecord => v !== null);
  const businessPlans = asArray(root.business_plans).map(asRecord).filter((v): v is UnknownRecord => v !== null);
  const businessAssets = asArray(root.business_assets).map(asRecord).filter((v): v is UnknownRecord => v !== null);
  const approvalHistory = asArray(root.approval_history).map(asRecord).filter((v): v is UnknownRecord => v !== null);
  const externalActions = asArray(root.external_actions).map(asRecord).filter((v): v is UnknownRecord => v !== null);

  const latestAnalysis = analyses[0] ?? null;
  const selectedOpp =
    [...opportunities]
      .filter((o) => o.is_selected === true)
      .sort(
        (a, b) =>
          parseTimestamp(asString(b.updated_at) ?? asString(b.created_at)) -
          parseTimestamp(asString(a.updated_at) ?? asString(a.created_at)),
      )[0] ?? null;

  const selectedOpportunityId = asString(selectedOpp?.id);

  const currentPlans = [...businessPlans]
    .filter((p) => p.is_current_version === true)
    .sort((a, b) => {
      const timeDiff =
        parseTimestamp(asString(b.updated_at) ?? asString(b.created_at)) -
        parseTimestamp(asString(a.updated_at) ?? asString(a.created_at));
      if (timeDiff !== 0) return timeDiff;
      return asNumber(b.version_number) - asNumber(a.version_number);
    });

  const selectedOppPlan = selectedOpportunityId
    ? currentPlans.find((p) => asString(p.opportunity_id) === selectedOpportunityId) ??
      null
    : null;

  const activePlan =
    selectedOppPlan ??
    (!selectedOpportunityId ? (currentPlans[0] ?? businessPlans[0] ?? null) : null);
  const activePlanId = asString(activePlan?.id);

  const activeAssets = businessAssets.filter((a) => a.is_current_version !== false);
  const relevantActiveAssets = activePlanId
    ? activeAssets.filter((a) => asString(a.business_plan_id) === activePlanId)
    : activeAssets;
  const activeAssetIds = new Set(
    relevantActiveAssets
      .map((a) => asString(a.id))
      .filter((id): id is string => id !== null),
  );
  const activeAssetTypes = new Set(
    relevantActiveAssets
      .map((a) => asString(a.asset_type))
      .filter((t): t is string => t !== null),
  );
  const assetsForActivePlanCount = activePlanId
    ? relevantActiveAssets.length
    : 0;

  const actionsByApprovalId = new Map<string, UnknownRecord>();
  for (const act of externalActions) {
    const reqId = asString(act.approval_request_id);
    if (reqId && !actionsByApprovalId.has(reqId)) {
      actionsByApprovalId.set(reqId, act);
    }
  }

  let pendingApprovalsCount = 0;
  let readyToExecuteCount = 0;

  for (const req of approvalHistory) {
    const decision = (asString(req.decision) ?? '').toLowerCase();
    const reqId = asString(req.id);
    if (decision === 'pending') {
      pendingApprovalsCount += 1;
    } else if (decision === 'approved' && reqId && !actionsByApprovalId.has(reqId)) {
      readyToExecuteCount += 1;
    }
  }

  const exportApprovals = approvalHistory.filter(
    (r) => (asString(r.action_type) ?? '').toLowerCase() === 'export_asset_file',
  );
  const publishApprovals = approvalHistory.filter(
    (r) => (asString(r.action_type) ?? '').toLowerCase() === 'publish_portfolio',
  );
  const emailApprovals = approvalHistory.filter(
    (r) => (asString(r.action_type) ?? '').toLowerCase() === 'send_pitch_email',
  );

  const exportActions = externalActions.filter(
    (a) => (asString(a.action_type) ?? '').toLowerCase() === 'export_file',
  );
  const publishActions = externalActions.filter(
    (a) => (asString(a.action_type) ?? '').toLowerCase() === 'publish_portfolio',
  );
  const emailActions = externalActions.filter(
    (a) => (asString(a.action_type) ?? '').toLowerCase() === 'send_email',
  );

  const activeExportActions = filterRecordsByActiveAssets(
    exportActions,
    'business_asset_id',
    activeAssetIds,
  );

  const assetTypeById = new Map<string, string>();
  for (const asset of businessAssets) {
    const id = asString(asset.id);
    const assetType = asString(asset.asset_type);
    if (id && assetType) assetTypeById.set(id, assetType);
  }

  const exportedFormatsSet = new Set<'pdf' | 'html'>();
  for (const act of activeExportActions) {
    if ((asString(act.execution_status) ?? '').toLowerCase() !== 'success') continue;
    const url = (asString(act.exported_file_url) ?? '').toLowerCase();
    const assetId = asString(act.business_asset_id);
    const assetType = assetId ? assetTypeById.get(assetId) : undefined;
    if (url.endsWith('.pdf') || assetType === 'proposal_pdf') exportedFormatsSet.add('pdf');
    if (url.endsWith('.html') || url.endsWith('.htm') || assetType === 'portfolio_html') {
      exportedFormatsSet.add('html');
    }
  }

  const latestVersion = asNumber(activePlan?.version_number);

  return {
    latestAnalysisId: asString(latestAnalysis?.id),
    opportunitiesCount: opportunities.length,
    selectedOpportunityId,
    selectedOpportunityTitle:
      asString(selectedOpp?.title) ??
      (selectedOpp ? 'Peluang terpilih' : null),
    latestBusinessPlanId: activePlanId,
    latestBusinessPlanTitle: buildPlanDisplayTitle(activePlan, opportunities),
    latestBusinessPlanVersion: latestVersion > 0 ? latestVersion : null,
    hasAnyBusinessPlan: currentPlans.length > 0,
    assetsCount: activeAssets.length,
    assetsForActivePlanCount,
    pendingApprovalsCount,
    readyToExecuteCount,
    exportAction: computeActionInfoForActiveAssets(
      exportApprovals,
      exportActions,
      actionsByApprovalId,
      activeAssetIds,
      activeAssetTypes.has('proposal_pdf') || activeAssetTypes.has('portfolio_html'),
    ),
    exportedFormats: [...exportedFormatsSet],
    publishAction: computeActionInfoForActiveAssets(
      publishApprovals,
      publishActions,
      actionsByApprovalId,
      activeAssetIds,
      activeAssetTypes.has('portfolio_html'),
    ),
    emailAction: computeActionInfoForActiveAssets(
      emailApprovals,
      emailActions,
      actionsByApprovalId,
      activeAssetIds,
      activeAssetTypes.has('pitch_draft'),
    ),
  };
}

function buildExportSuccessSummary(formats: ('pdf' | 'html')[]): string {
  const hasPdf = formats.includes('pdf');
  const hasHtml = formats.includes('html');
  if (hasPdf && hasHtml) {
    return 'Proposal PDF dan Portofolio HTML sudah diekspor ke penyimpanan privat.';
  }
  if (hasPdf) {
    return 'Proposal PDF sudah diekspor ke penyimpanan privat.';
  }
  if (hasHtml) {
    return 'Portofolio HTML sudah diekspor ke penyimpanan privat.';
  }
  return 'Berkas aset sudah diekspor ke penyimpanan privat.';
}

function applyExternalStepState(
  info: ExternalActionStepInfo,
  successSummary: string,
  defaultTool: string,
  defaultLevel: number,
  log: ActivityLogRecord | undefined,
): Pick<ExecutionStep, 'status' | 'label' | 'retryCount' | 'errorDetail' | 'createdAt' | 'approvalLevel' | 'summary' | 'tool'> | null {
  if (info.state === 'none') return null;

  const base = {
    tool: defaultTool,
    approvalLevel: log?.approval_level ?? defaultLevel,
    createdAt: info.timestamp ?? log?.created_at ?? null,
    retryCount: 0,
  };

  switch (info.state) {
    case 'pending_decision':
      return {
        ...base,
        status: 'waiting',
        label: 'Menunggu Persetujuan',
        errorDetail: null,
        summary: 'Pengajuan sudah dikirim dan menunggu keputusan di halaman Persetujuan.',
      };
    case 'superseded':
      return {
        ...base,
        status: 'pending',
        label: 'Belum Diajukan',
        createdAt: null,
        errorDetail: null,
        summary:
          'Versi aktif terbaru belum diajukan. Ajukan melalui Pratinjau Aset.',
      };
    case 'ready_to_execute':
      return {
        ...base,
        status: 'waiting',
        label: 'Siap Dieksekusi',
        errorDetail: null,
        summary: 'Sudah disetujui. Jalankan eksekusi melalui halaman Persetujuan.',
      };
    case 'processing':
      return {
        ...base,
        status: 'running',
        label: 'Sedang Diproses',
        errorDetail: null,
        summary: 'Aksi eksternal sedang diproses oleh server.',
      };
    case 'succeeded':
      return {
        ...base,
        status: 'completed',
        label: 'Selesai',
        errorDetail: null,
        summary: successSummary,
      };
    case 'failed':
      return {
        ...base,
        status: 'failed',
        label: 'Gagal',
        errorDetail: info.errorMessage ?? log?.error_detail ?? 'Eksekusi aksi eksternal gagal.',
        summary: null,
      };
    case 'revision_requested':
      return {
        ...base,
        status: 'waiting',
        label: 'Perlu Revisi',
        errorDetail: null,
        summary: info.errorMessage
          ? `Catatan revisi: ${clipText(info.errorMessage, 110)}`
          : 'Pengajuan meminta revisi sebelum dapat dieksekusi.',
      };
    case 'rejected':
      return {
        ...base,
        status: 'failed',
        label: 'Ditolak',
        errorDetail: info.errorMessage ?? 'Pengajuan ditolak di halaman Persetujuan.',
        summary: null,
      };
    default:
      return null;
  }
}

export function buildStepsFromBackend(
  summary: AgentWorkflowSummary | null,
  logs: ActivityLogRecord[],
  hasSkills = false,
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
    let label = step.label;
    let tool = step.tool;
    let retryCount = 0;
    let errorDetail: string | null = log?.error_detail ?? null;
    let createdAt: string | null = log?.created_at ?? null;
    let approvalLevel: number | string | null = log?.approval_level ?? step.approvalLevel ?? null;
    let summaryText: string | null = summarizeValue(log?.output_summary);

    if (log) {
      status = normalizeStepStatus(log.status);
      tool = log.tool_name;
      retryCount = asNumber(log.retry_count);
      label = statusLabel(status, retryCount);
    }

    if (step.id === 's1' && hasSkills && status === 'pending') {
      status = 'completed';
      label = statusLabel(status);
    }

    if (summary) {
      if (step.id === 's2' && summary.latestAnalysisId && status !== 'failed') {
        status = 'completed';
        label = statusLabel(status);
      }
      if (step.id === 's3' && summary.opportunitiesCount > 0 && status !== 'failed') {
        status = 'completed';
        label = statusLabel(status);
      }
      if (step.id === 's4' && summary.latestBusinessPlanId && status !== 'failed') {
        status = 'completed';
        label = statusLabel(status);
      }
      const activePlanAssets = summary.assetsForActivePlanCount ?? summary.assetsCount;
      if (step.id === 's5' && activePlanAssets > 0 && status !== 'failed') {
        status = 'completed';
        label = statusLabel(status);
      }

      const externalPatch =
        step.id === 's6'
          ? applyExternalStepState(
              summary.exportAction,
              buildExportSuccessSummary(summary.exportedFormats),
              step.tool,
              2,
              log,
            )
          : step.id === 's7'
            ? applyExternalStepState(
                summary.publishAction,
                'Halaman portofolio berhasil dipublikasikan.',
                step.tool,
                3,
                log,
              )
            : step.id === 's8'
              ? applyExternalStepState(
                  summary.emailAction,
                  'Email penawaran berhasil dikirim.',
                  step.tool,
                  3,
                  log,
                )
              : null;

      if (externalPatch) {
        status = externalPatch.status;
        label = externalPatch.label;
        tool = externalPatch.tool;
        retryCount = externalPatch.retryCount ?? 0;
        errorDetail = externalPatch.errorDetail ?? null;
        createdAt = externalPatch.createdAt ?? null;
        approvalLevel = externalPatch.approvalLevel ?? null;
        summaryText = externalPatch.summary ?? null;
      }
    }

    return {
      ...step,
      tool,
      status,
      label,
      modelUsed: log?.model_used ?? null,
      retryCount,
      errorDetail,
      createdAt,
      approvalLevel,
      summary: summaryText,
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
    { ...tasks[3], done: (summary.assetsForActivePlanCount ?? summary.assetsCount) > 0 },
  ];
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Terjadi kendala saat menghubungi server.';
}

export function extractRevisedAsset(raw: unknown): BusinessAssetDTO | null {
  const asset = asRecord(asRecord(raw)?.asset);
  if (!asset) return null;

  const id = asString(asset.id);
  const assetType = asString(asset.asset_type);
  const versionNumber = asNumber(asset.version_number);
  if (
    !id ||
    versionNumber <= 0 ||
    (assetType !== 'portfolio_html' &&
      assetType !== 'proposal_pdf' &&
      assetType !== 'pitch_draft')
  ) {
    return null;
  }

  return asset as unknown as BusinessAssetDTO;
}

export function summarizeWorkflowResult(
  kind: WorkflowKind,
  raw: unknown,
): string {
  const rec = asRecord(raw) ?? {};

  if (kind === 'skill_opportunity') {
    const opps = asArray(rec.opportunities);
    return opps.length > 0
      ? `Analisis skill & riset peluang selesai! ${opps.length} peluang layanan baru sudah disimpan. Buka halaman Peluang untuk memilih satu.`
      : 'Analisis skill selesai dijalankan dan hasilnya telah disimpan.';
  }

  if (kind === 'business_plan') {
    const plan = asRecord(rec.business_plan);
    const packages = asArray(plan?.service_packages);
    const checklists = asArray(plan?.checklist_items);
    const title = buildPlanDisplayTitle(plan, []);
    const label = title ? `"${title}"` : 'Rencana bisnis baru';
    return `${label} berhasil disusun (${packages.length} paket layanan, ${checklists.length} langkah kerja). Buka halaman Rencana Bisnis untuk meninjaunya.`;
  }

  if (kind === 'asset_revision') {
    const asset = asRecord(rec.asset);
    const title = asString(asset?.title);
    const version = asNumber(asset?.version_number);
    const assetType = asString(asset?.asset_type);
    const typeLabel = assetType
      ? formatLabel(ASSET_TYPE_LABELS, assetType, 'Aset Bisnis')
      : 'Aset Bisnis';
    if (title && version > 0) {
      return `Revisi selesai! ${typeLabel} "${title}" (v${version}) berhasil disimpan sebagai draf baru. Tinjau di Pratinjau Aset sebelum mengajukan persetujuan di Pusat Persetujuan.`;
    }
    return 'Revisi aset bisnis selesai dan disimpan sebagai draf versi baru. Tinjau hasilnya di Pratinjau Aset sebelum mengajukan persetujuan.';
  }

  const assets = asArray(rec.assets);
  return assets.length > 0
    ? `${assets.length} draf aset bisnis selesai dibuat dan disimpan sebagai versi draf. Langkah ekspor, publikasi, dan pengiriman email menunggu persetujuanmu di halaman Persetujuan.`
    : 'Pembuatan draf aset selesai dijalankan. Periksa halaman Pratinjau Aset dan halaman Persetujuan.';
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
    if (!userId || userId === 'guest') return;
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

  clearAllChats() {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key?.startsWith(CHAT_STORAGE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => localStorage.removeItem(key));
    } catch {
      // Abaikan bila storage tidak tersedia
    }
  },

  async fetchSnapshot(): Promise<AgentWorkflowSummary> {
    const raw = await api.get<unknown>('/dashboard/saved-projects?include_all_versions=false');
    return extractWorkflowSummary(raw);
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
    return api.post<unknown>('/agent/workflows/business-assets', body);
  },

  async runAssetRevision(params: {
    assetId: string;
    revisionNotes: string;
  }): Promise<unknown> {
    return api.post<unknown>('/agent/workflows/asset-revision', {
      asset_id: params.assetId,
      revision_notes: params.revisionNotes.trim(),
    });
  },
};