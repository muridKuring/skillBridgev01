import { APPROVALS_CHANGED_EVENT } from '../data/approvalsData';
import type {
    ExecuteExportResult,
    ExecutePublishResult,
    ExecuteSendEmailResult,
    ExecutionStatus,
    ExternalActionDTO,
    ExternalActionType,
    SendPitchOverrides,
} from '../types/approval';
import { API_BASE_URL, api } from './api';

const LEGACY_PUBLIC_BUCKET_SEGMENT =
    '/storage/v1/object/public/published-portfolios/';
export const STALE_PENDING_THRESHOLD_MS = 3 * 60 * 1000; // 3 menit (selaras dengan backend approvalGuard.js)

export interface ListExecutionsParams {
    actionType?: ExternalActionType;
    executionStatus?: ExecutionStatus;
}

function normalizeExternalAction(raw: ExternalActionDTO): ExternalActionDTO {
    return {
        ...raw,
        is_demo_mode: Boolean(raw.is_demo_mode),
        recipient_email: raw.recipient_email ?? null,
        published_url: raw.published_url ?? null,
        exported_file_url: raw.exported_file_url ?? null,
        error_message: raw.error_message ?? null,
        executed_at: raw.executed_at ?? null,
        updated_at: raw.updated_at ?? null,
    };
}

function getApiOrigin(): string {
    try {
        return new URL(API_BASE_URL).origin;
    } catch {
        return '';
    }
}

function dispatchApprovalsChanged() {
    window.dispatchEvent(new CustomEvent(APPROVALS_CHANGED_EVENT));
}

/**
 * Menghitung jumlah email penawaran yang BERHASIL terkirim pada hari UTC berjalan.
 * Selaras dengan perhitungan kuota di backend/src/services/approvalGuard.js.
 */
export function countEmailsSentTodayUtc(
    actions: ExternalActionDTO[],
    now: Date = new Date(),
): number {
    const startOfUtcDayMs = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        0,
        0,
        0,
        0,
    );

    let count = 0;
    for (const action of actions) {
        if (action.action_type !== 'send_email' || action.execution_status !== 'success') {
            continue;
        }
        if (!action.executed_at) continue;
        const executedMs = Date.parse(action.executed_at);
        if (Number.isFinite(executedMs) && executedMs >= startOfUtcDayMs) {
            count += 1;
        }
    }
    return count;
}

/**
 * Mendeteksi URL bucket publik lama Supabase yang sudah tidak dipakai
 * (sebelum beralih ke endpoint viewer publik /api/public/portfolios/:assetId).
 */
export function isLegacyPublishedPortfolioUrl(
    publishedUrl: string | null | undefined,
): boolean {
    if (!publishedUrl) return false;
    return publishedUrl.includes(LEGACY_PUBLIC_BUCKET_SEGMENT);
}

/**
 * Mengutamakan external_actions.published_url (aman meski file_url aset tertimpa ekspor HTML/PDF),
 * menormalisasi path relatif /api/... terhadap origin API_BASE_URL,
 * dan mengembalikan null bila masih mengarah ke bucket publik lama.
 */
export function resolvePublicPortfolioUrl(
    publishedUrl: string | null | undefined,
    assetId: string | null | undefined,
): string | null {
    const trimmed = publishedUrl?.trim();
    if (trimmed) {
        if (isLegacyPublishedPortfolioUrl(trimmed)) return null;
        if (/^https?:\/\//i.test(trimmed)) return trimmed;
        if (trimmed.startsWith('/')) {
            const origin = getApiOrigin();
            return origin ? `${origin}${trimmed}` : trimmed;
        }
    }
    if (assetId) {
        return `${API_BASE_URL}/public/portfolios/${assetId}`;
    }
    return null;
}

/**
 * Mengecek apakah baris external_actions berstatus 'pending' sudah melewati ambang stale (>= 3 menit).
 * Memprioritaskan updated_at (Opsi X), fallback ke created_at, dan fail-closed (false)
 * bila keduanya kosong atau tidak valid.
 */
export function isStalePendingAction(
    action: Pick<ExternalActionDTO, 'execution_status' | 'created_at' | 'updated_at'> | null | undefined,
    nowMs: number = Date.now(),
    thresholdMs: number = STALE_PENDING_THRESHOLD_MS,
): boolean {
    if (!action || action.execution_status !== 'pending') return false;
    const rawTs = action.updated_at?.trim() || action.created_at?.trim() || '';
    if (!rawTs) return false;
    const parsedMs = Date.parse(rawTs);
    if (!Number.isFinite(parsedMs)) return false;
    return nowMs - parsedMs >= thresholdMs;
}

export const executionService = {
    async listExecutions(
        params: ListExecutionsParams = {},
    ): Promise<ExternalActionDTO[]> {
        const data = await api.get<ExternalActionDTO[]>('/executions', {
            params: {
                action_type: params.actionType,
                execution_status: params.executionStatus,
            },
        });
        return Array.isArray(data) ? data.map(normalizeExternalAction) : [];
    },

    async exportAsset(approvalRequestId: string): Promise<ExecuteExportResult> {
        const data = await api.post<ExecuteExportResult>('/executions/export-asset', {
            approval_request_id: approvalRequestId,
        });
        dispatchApprovalsChanged();
        return {
            ...data,
            external_action: normalizeExternalAction(data.external_action),
        };
    },

    async publishPortfolio(
        approvalRequestId: string,
    ): Promise<ExecutePublishResult> {
        const data = await api.post<ExecutePublishResult>(
            '/executions/publish-portfolio',
            {
                approval_request_id: approvalRequestId,
            },
        );
        dispatchApprovalsChanged();
        return {
            ...data,
            external_action: normalizeExternalAction(data.external_action),
        };
    },

    async sendPitchEmail(
        approvalRequestId: string,
        overrides: SendPitchOverrides = {},
    ): Promise<ExecuteSendEmailResult> {
        const cleanSubject = overrides.email_subject?.trim();
        const body: { approval_request_id: string; email_subject?: string } = {
            approval_request_id: approvalRequestId,
        };
        if (cleanSubject) {
            body.email_subject = cleanSubject;
        }

        const data = await api.post<ExecuteSendEmailResult>(
            '/executions/send-pitch-email',
            body,
        );
        dispatchApprovalsChanged();
        return {
            ...data,
            external_action: normalizeExternalAction(data.external_action),
        };
    },
};