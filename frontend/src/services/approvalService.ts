import {
  APPROVAL_ACTION_LABELS,
  APPROVAL_DECISION_LABELS,
  ASSET_TYPE_LABELS,
  EXECUTION_STATUS_LABELS,
  TARGET_ENTITY_TYPE_LABELS,
  formatLabel,
} from '../constants/labels';
import { APPROVALS_CHANGED_EVENT } from '../data/approvalsData';
import type {
  ApprovalData,
  ApprovalDecisionAction,
  ApprovalItem,
  ApprovalNotificationItem,
  ApprovalPayloadSnapshot,
  ApprovalRequestDTO,
  ApprovalStage,
  ApprovalTargetEntityType,
  ApprovalTier,
  DecideApprovalResponse,
  ExternalActionDTO,
} from '../types/approval';
import type { AssetApprovalActionType } from '../types/asset';
import { api } from './api';
import { countEmailsSentTodayUtc, executionService } from './executionService';

export interface ListApprovalsParams {
  decision?: ApprovalRequestDTO['decision'];
  targetEntityType?: ApprovalTargetEntityType;
  actionType?: AssetApprovalActionType;
  includeIntegrity?: boolean;
}

export interface DecideApprovalPayload {
  decision: ApprovalDecisionAction;
  revision_notes?: string;
}

function toTimestamp(iso: string | null | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeApprovalRequest(raw: ApprovalRequestDTO): ApprovalRequestDTO {
  const level: ApprovalTier = Number(raw.approval_level) === 3 ? 3 : 2;
  return {
    ...raw,
    approval_level: level,
    payload_snapshot: raw.payload_snapshot as ApprovalPayloadSnapshot,
    revision_notes: raw.revision_notes ?? null,
    decided_by_user_id: raw.decided_by_user_id ?? null,
    decided_at: raw.decided_at ?? null,
  };
}

export function isExternalExecutableAction(
  actionType: AssetApprovalActionType,
): boolean {
  return (
    actionType === 'export_asset_file' ||
    actionType === 'publish_portfolio' ||
    actionType === 'send_pitch_email'
  );
}

export function getApprovalStage(
  request: ApprovalRequestDTO,
  execution: ExternalActionDTO | null,
): ApprovalStage {
  if (request.decision === 'pending') return 'awaiting_decision';
  if (
    request.decision === 'approved' &&
    isExternalExecutableAction(request.action_type) &&
    execution?.execution_status !== 'success'
  ) {
    return 'ready_to_execute';
  }
  return 'history';
}

export function getApprovalTargetLabel(request: ApprovalRequestDTO): string {
  const snapshot = request.payload_snapshot;
  const versionText = `v${snapshot?.version_number ?? 1}`;

  if (snapshot?.entity_type === 'business_asset') {
    const typeLabel = formatLabel(
      ASSET_TYPE_LABELS,
      snapshot.asset_type,
      TARGET_ENTITY_TYPE_LABELS.business_asset,
    );
    return `${typeLabel} · ${versionText}`;
  }

  return `${TARGET_ENTITY_TYPE_LABELS.business_plan} · ${versionText}`;
}

export function getApprovalHeading(request: ApprovalRequestDTO): string {
  const actionLabel = formatLabel(
    APPROVAL_ACTION_LABELS,
    request.action_type,
    request.action_type,
  );
  return `${actionLabel} · ${getApprovalTargetLabel(request)}`;
}

export function isOutdatedAssetApproval(request: ApprovalRequestDTO): boolean {
  return (
    request.target_entity_type === 'business_asset' &&
    request.integrity?.is_current_version === false
  );
}

export function isAssetRevisionPendingApproval(
  request: ApprovalRequestDTO,
): boolean {
  return (
    request.target_entity_type === 'business_asset' &&
    request.integrity?.current_target_status === 'revision_requested'
  );
}

/** Tombol Revisi dengan AI di Riwayat hanya tampil bila aset masih aktif dan menunggu revisi. */
export function canReviseAssetWithAiFromHistory(item: ApprovalItem): boolean {
  const { request } = item;
  return (
    request.decision === 'revision_requested' &&
    request.target_entity_type === 'business_asset' &&
    request.integrity?.target_exists === true &&
    request.integrity?.is_current_version === true &&
    request.integrity?.current_target_status === 'revision_requested'
  );
}

function buildNotifications(
  pendingDecisionItems: ApprovalItem[],
  readyToExecuteItems: ApprovalItem[],
  historyItems: ApprovalItem[],
): ApprovalNotificationItem[] {
  const items: ApprovalNotificationItem[] = [];

  for (const item of pendingDecisionItems.slice(0, 3)) {
    const outdated = isOutdatedAssetApproval(item.request);
    items.push({
      id: `pending-${item.request.id}`,
      title: formatLabel(APPROVAL_ACTION_LABELS, item.request.action_type),
      subtitle: outdated
        ? `Versi aset usang · ${getApprovalTargetLabel(item.request)}`
        : item.isStale
          ? `Perlu ajukan ulang · ${getApprovalTargetLabel(item.request)}`
          : `Menunggu keputusan · ${getApprovalTargetLabel(item.request)}`,
      time: item.request.created_at,
      to: '/approval-center',
      tone: outdated || item.isStale ? 'yellow' : 'red',
    });
  }

  for (const item of readyToExecuteItems.slice(0, 2)) {
    const outdated = isOutdatedAssetApproval(item.request);
    const status = item.execution?.execution_status;
    const statusText = outdated
      ? 'Versi aset usang'
      : status === 'failed'
        ? 'Eksekusi gagal · coba lagi'
        : status === 'pending'
          ? 'Sedang diproses'
          : 'Disetujui · siap dieksekusi';

    items.push({
      id: `ready-${item.request.id}`,
      title: formatLabel(APPROVAL_ACTION_LABELS, item.request.action_type),
      subtitle: `${statusText} · ${getApprovalTargetLabel(item.request)}`,
      time: item.request.decided_at ?? item.request.created_at,
      to: '/approval-center',
      tone: status === 'failed' ? 'red' : outdated ? 'yellow' : 'blue',
    });
  }

  const remainingSlots = Math.max(0, 5 - items.length);
  for (const item of historyItems.slice(0, remainingSlots)) {
    const outcome = item.execution
      ? formatLabel(EXECUTION_STATUS_LABELS, item.execution.execution_status)
      : item.request.decision === 'approved' &&
          item.request.action_type === 'finalize_version'
        ? 'Difinalisasi'
        : formatLabel(APPROVAL_DECISION_LABELS, item.request.decision);

    items.push({
      id: `history-${item.request.id}`,
      title: formatLabel(APPROVAL_ACTION_LABELS, item.request.action_type),
      subtitle: `${outcome} · ${getApprovalTargetLabel(item.request)}`,
      time:
        item.execution?.executed_at ??
        item.request.decided_at ??
        item.request.created_at,
      to: '/approval-center',
      tone: item.execution?.execution_status === 'failed' ? 'red' : 'slate',
    });
  }

  return items;
}

function buildApprovalData(
  requests: ApprovalRequestDTO[],
  executions: ExternalActionDTO[],
  dailyEmailLimit: number,
): ApprovalData {
  const executionByApprovalId = new Map<string, ExternalActionDTO>();
  for (const exec of executions) {
    if (exec.approval_request_id) {
      executionByApprovalId.set(exec.approval_request_id, exec);
    }
  }

  const pendingDecisionItems: ApprovalItem[] = [];
  const readyToExecuteItems: ApprovalItem[] = [];
  const historyItems: ApprovalItem[] = [];

  for (const request of requests) {
    const execution = executionByApprovalId.get(request.id) ?? null;
    const stage = getApprovalStage(request, execution);
    const isStale = request.integrity ? !request.integrity.is_hash_valid : false;

    const item: ApprovalItem = {
      request,
      execution,
      stage,
      isStale,
    };

    if (stage === 'awaiting_decision') {
      pendingDecisionItems.push(item);
    } else if (stage === 'ready_to_execute') {
      readyToExecuteItems.push(item);
    } else {
      historyItems.push(item);
    }
  }

  pendingDecisionItems.sort(
    (a, b) => toTimestamp(b.request.created_at) - toTimestamp(a.request.created_at),
  );
  readyToExecuteItems.sort(
    (a, b) =>
      toTimestamp(b.request.decided_at ?? b.request.created_at) -
      toTimestamp(a.request.decided_at ?? a.request.created_at),
  );
  historyItems.sort(
    (a, b) =>
      toTimestamp(
        b.execution?.executed_at ?? b.request.decided_at ?? b.request.created_at,
      ) -
      toTimestamp(
        a.execution?.executed_at ?? a.request.decided_at ?? a.request.created_at,
      ),
  );

  const parsedLimit = Number(dailyEmailLimit);
  const safeLimit = Number.isFinite(parsedLimit) && parsedLimit >= 0 ? parsedLimit : 5;

  return {
    items: [...pendingDecisionItems, ...readyToExecuteItems, ...historyItems],
    pendingDecisionItems,
    readyToExecuteItems,
    historyItems,
    quota: {
      sent: countEmailsSentTodayUtc(executions),
      limit: safeLimit,
    },
    notifications: buildNotifications(
      pendingDecisionItems,
      readyToExecuteItems,
      historyItems,
    ),
  };
}

export const approvalService = {
  async listApprovals(
    params: ListApprovalsParams = {},
  ): Promise<ApprovalRequestDTO[]> {
    const data = await api.get<ApprovalRequestDTO[]>('/approvals', {
      params: {
        decision: params.decision,
        target_entity_type: params.targetEntityType,
        action_type: params.actionType,
        include_integrity: params.includeIntegrity ? 'true' : undefined,
      },
    });
    return Array.isArray(data) ? data.map(normalizeApprovalRequest) : [];
  },

  async getApprovalDetail(approvalId: string): Promise<ApprovalRequestDTO> {
    const data = await api.get<ApprovalRequestDTO>(`/approvals/${approvalId}`);
    return normalizeApprovalRequest(data);
  },

  async loadApprovalCenter(dailyEmailLimit = 5): Promise<ApprovalData> {
    const [requests, executions] = await Promise.all([
      this.listApprovals({ includeIntegrity: true }),
      executionService.listExecutions(),
    ]);
    return buildApprovalData(requests, executions, dailyEmailLimit);
  },

  async decideApproval(
    approvalId: string,
    payload: DecideApprovalPayload,
  ): Promise<DecideApprovalResponse> {
    const cleanNotes = payload.revision_notes?.trim();
    const body: DecideApprovalPayload = {
      decision: payload.decision,
      ...(cleanNotes ? { revision_notes: cleanNotes } : {}),
    };

    const data = await api.patch<DecideApprovalResponse>(
      `/approvals/${approvalId}/decide`,
      body,
    );
    window.dispatchEvent(new CustomEvent(APPROVALS_CHANGED_EVENT));
    return {
      ...data,
      approval_request: normalizeApprovalRequest(data.approval_request),
    };
  },
};