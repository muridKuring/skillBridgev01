export const STEP_STATUS = Object.freeze({
    RUNNING: 'running',
    RETRY: 'retry',
    SUCCESS: 'success',
    FAILED: 'failed',
});

export const APPROVAL_LEVELS = Object.freeze({
    AUTO_DRAFT: 1,
    FINALIZE_EXPORT: 2,
    PUBLISH_SEND: 3,
});

const MAX_STRING_PREVIEW = 300;
const MAX_ARRAY_PREVIEW = 5;

/**
* Meringkas dan membatasi ukuran payload JSON sebelum disimpan ke log
* agar tabel agent_activity_logs dan payload Supabase Realtime tetap ringan.
*/
export function sanitizeLogPayload(payload, depth = 0) {
    if (payload === null || payload === undefined) {
        return {};
    }

    if (typeof payload === 'string') {
        return payload.length > MAX_STRING_PREVIEW
            ? `${payload.slice(0, MAX_STRING_PREVIEW)}... [truncated ${payload.length} chars]`
            : payload;
    }

    if (typeof payload === 'number' || typeof payload === 'boolean') {
        return payload;
    }

    if (depth >= 2) {
        return Array.isArray(payload) ? `[Array(${payload.length})]` : '[Object]';
    }

    if (Array.isArray(payload)) {
        const sliced = payload
            .slice(0, MAX_ARRAY_PREVIEW)
            .map((item) => sanitizeLogPayload(item, depth + 1));
        if (payload.length > MAX_ARRAY_PREVIEW) {
            sliced.push(`... +${payload.length - MAX_ARRAY_PREVIEW} more items`);
        }
        return sliced;
    }

    if (typeof payload === 'object') {
        const summary = {};
        for (const [key, value] of Object.entries(payload)) {
            summary[key] = sanitizeLogPayload(value, depth + 1);
        }
        return summary;
    }

    return String(payload);
}

const MAX_ERROR_PREVIEW = 300;

function truncateErrorText(text) {
    const normalized = String(text ?? '').replace(/\s+/g, ' ').trim();
    if (!normalized) return '';
    return normalized.length > MAX_ERROR_PREVIEW
        ? `${normalized.slice(0, MAX_ERROR_PREVIEW - 1)}…`
        : normalized;
}

function parsePositiveStatusCode(code) {
    if (code === null || code === undefined || code === '') return null;
    const parsed = Number(code);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function mapStructuredError({ code, status, message }) {
    const numericCode = parsePositiveStatusCode(code);
    const upperStatus = typeof status === 'string' ? status.trim().toUpperCase() : '';
    const cleanMsg = typeof message === 'string' ? truncateErrorText(message) : '';
    const combined = `${upperStatus} ${cleanMsg}`.toLowerCase();

    if (
        numericCode === 401 ||
        numericCode === 403 ||
        upperStatus === 'UNAUTHENTICATED' ||
        upperStatus === 'PERMISSION_DENIED' ||
        /api\s*key|unauthenticated|permission denied/.test(combined)
    ) {
        return 'Autentikasi ke layanan AI ditolak. Periksa konfigurasi API key di server.';
    }

    if (
        numericCode === 429 ||
        upperStatus === 'RESOURCE_EXHAUSTED' ||
        /quota|rate limit|resource exhausted|too many requests/.test(combined)
    ) {
        return 'Batas kuota atau laju permintaan AI tercapai sementara (429). Silakan tunggu sebentar lalu coba lagi.';
    }

    if (
        numericCode === 503 ||
        upperStatus === 'UNAVAILABLE' ||
        /overloaded|high demand|temporarily unavailable|service unavailable/.test(combined)
    ) {
        return 'Layanan AI sedang sibuk sementara (503). Silakan coba beberapa saat lagi.';
    }

    if (
        numericCode === 504 ||
        upperStatus === 'DEADLINE_EXCEEDED' ||
        /timeout|timed out|deadline exceeded/.test(combined)
    ) {
        return 'Waktu tunggu ke layanan AI habis (504). Silakan coba lagi.';
    }

    if (numericCode === 404 || upperStatus === 'NOT_FOUND') {
        return 'Model atau layanan AI tidak ditemukan (404).';
    }

    if (numericCode === 500 || upperStatus === 'INTERNAL') {
        return 'Terjadi gangguan internal pada layanan AI (500). Silakan coba beberapa saat lagi.';
    }

    if (numericCode === 400 || upperStatus === 'INVALID_ARGUMENT') {
        return cleanMsg
            ? `Permintaan ke layanan AI tidak valid (400): ${cleanMsg}`
            : 'Permintaan ke layanan AI tidak valid (400).';
    }

    if (cleanMsg) {
        return numericCode ? `Gagal (${numericCode}): ${cleanMsg}` : cleanMsg;
    }

    if (numericCode || upperStatus) {
        const tag = [numericCode, upperStatus].filter(Boolean).join(' ');
        return `Terjadi gangguan pada layanan AI (${tag}). Silakan coba lagi.`;
    }

    return 'Terjadi gangguan saat menjalankan langkah agen. Silakan coba lagi.';
}

function tryParseJson(candidate) {
    try {
        return JSON.parse(candidate);
    } catch {
        return null;
    }
}

function parseStructuredErrorValue(parsed, depth = 0) {
    if (depth > 2 || parsed === null || parsed === undefined) return null;

    if (Array.isArray(parsed)) {
        const issues = parsed
            .filter(
                (item) =>
                    item &&
                    typeof item === 'object' &&
                    typeof item.message === 'string'
            )
            .map((item) => {
                const path =
                    Array.isArray(item.path) && item.path.length > 0
                        ? item.path.join('.')
                        : '';
                const msg = truncateErrorText(item.message);
                return path ? `${path}: ${msg}` : msg;
            })
            .filter(Boolean);

        if (issues.length === 0) return null;
        return truncateErrorText(`Validasi data tidak sesuai: ${issues.join('; ')}`);
    }

    if (typeof parsed !== 'object') return null;

    const inner =
        parsed.error && typeof parsed.error === 'object' ? parsed.error : parsed;

    const hasErrorShape =
        Boolean(parsed.error) ||
        'message' in inner ||
        'status' in inner ||
        'code' in inner ||
        'detail' in inner ||
        'error_description' in inner;

    if (!hasErrorShape) return null;

    const rawMessage =
        typeof inner.message === 'string'
            ? inner.message
            : typeof parsed.error === 'string'
                ? parsed.error
                : typeof inner.detail === 'string'
                    ? inner.detail
                    : typeof inner.error_description === 'string'
                        ? inner.error_description
                        : '';

    const trimmedMsg = rawMessage.trim();
    if (trimmedMsg.startsWith('{') || trimmedMsg.startsWith('[')) {
        const nested = tryParseJson(trimmedMsg);
        if (nested !== null) {
            const unwrapped = parseStructuredErrorValue(nested, depth + 1);
            if (unwrapped) return unwrapped;
        }
    }

    return mapStructuredError({
        code: inner.code ?? parsed.code ?? parsed.statusCode,
        status: inner.status ?? parsed.status,
        message: rawMessage,
    });
}

/**
 * Mengubah detail error (termasuk JSON mentah Gemini API atau array ZodError)
 * menjadi pesan Bahasa Indonesia yang ringkas dan mudah dibaca.
 */
export function formatErrorDetail(errorDetail) {
    if (errorDetail === null || errorDetail === undefined) return null;

    const raw =
        errorDetail instanceof Error
            ? errorDetail.message
            : typeof errorDetail === 'string'
                ? errorDetail
                : typeof errorDetail === 'object'
                    ? (parseStructuredErrorValue(errorDetail) ??
                        'Terjadi gangguan saat menjalankan langkah agen. Silakan coba lagi.')
                    : String(errorDetail);

    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return null;

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        const parsed = tryParseJson(trimmed);
        if (parsed !== null) {
            return (
                parseStructuredErrorValue(parsed) ??
                'Terjadi gangguan saat menjalankan langkah agen. Silakan coba lagi.'
            );
        }
    }

    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
        const parsed = tryParseJson(trimmed.slice(firstBrace, lastBrace + 1));
        if (parsed !== null) {
            const formatted = parseStructuredErrorValue(parsed);
            if (formatted) return formatted;
        }
    }

    const firstBracket = trimmed.indexOf('[');
    const lastBracket = trimmed.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
        const parsed = tryParseJson(trimmed.slice(firstBracket, lastBracket + 1));
        if (parsed !== null) {
            const formatted = parseStructuredErrorValue(parsed);
            if (formatted) return formatted;
        }
    }

    if (trimmed.startsWith('{') || /\{\s*"error"\s*:/.test(trimmed)) {
        const codeMatch = trimmed.match(/"code"\s*:\s*(\d{3})/);
        const statusMatch = trimmed.match(/"status"\s*:\s*"([A-Z_]+)"/);
        const messageMatch = trimmed.match(/"message"\s*:\s*"((?:\\.|[^"\\])*)"/);
        if (codeMatch || statusMatch || messageMatch) {
            return mapStructuredError({
                code: codeMatch ? Number(codeMatch[1]) : undefined,
                status: statusMatch ? statusMatch[1] : undefined,
                message: messageMatch ? messageMatch[1].replace(/\\"/g, '"') : '',
            });
        }
    }

    return truncateErrorText(trimmed);
}

/**
* Factory untuk membuat logger aktivitas agen yang terisolasi per sesi eksekusi.
* Mendukung persistence adapter (Supabase) maupun fallback in-memory untuk unit test.
*/
export function createActivityLogger({
    userId,
    defaultModel = 'gemini-3.5-flash-lite',
    businessPlanId = null,
    approvalRequestId = null,
    onCreateLog = null,
    onUpdateLog = null,
} = {}) {
    let stepCounter = 0;
    const memoryEntries = [];

    async function persistCreate(entry) {
        if (typeof onCreateLog === 'function') {
            return await onCreateLog(entry);
        }
        const created = {
            id: `mem-log-${entry.step_order}-${Date.now()}`,
            ...entry,
            created_at: new Date().toISOString(),
        };
        memoryEntries.push(created);
        return created;
    }

    async function persistUpdate(logId, updates) {
        if (typeof onUpdateLog === 'function') {
            return await onUpdateLog(logId, updates);
        }
        const target = memoryEntries.find((item) => item.id === logId);
        if (target) {
            Object.assign(target, updates);
        }
        return target || null;
    }

    return {
        /**
        * Memulai langkah baru dengan status 'running' dan mengembalikan Step Handle.
        */
        async startStep({
            toolName,
            approvalLevel = APPROVAL_LEVELS.AUTO_DRAFT,
            modelUsed = defaultModel,
            inputSummary = {},
            businessPlanId: stepPlanId = businessPlanId,
            approvalRequestId: stepApprovalId = approvalRequestId,
        }) {
            stepCounter += 1;
            const currentStepOrder = stepCounter;

            const initialRecord = {
                user_id: userId,
                business_plan_id: stepPlanId,
                approval_request_id: stepApprovalId,
                step_order: currentStepOrder,
                tool_name: toolName,
                approval_level: approvalLevel,
                status: STEP_STATUS.RUNNING,
                retry_count: 0,
                model_used: modelUsed,
                input_summary: sanitizeLogPayload(inputSummary),
                output_summary: {},
                error_detail: null,
            };

            const savedRecord = await persistCreate(initialRecord);
            const logId = savedRecord?.id;

            return {
                id: logId,
                stepOrder: currentStepOrder,

                async markRetry({ retryCount, modelUsed: retryModel, errorDetail }) {
                    if (!logId) return null;
                    return persistUpdate(logId, {
                        status: STEP_STATUS.RETRY,
                        retry_count: retryCount,
                        ...(retryModel ? { model_used: retryModel } : {}),
                        error_detail: formatErrorDetail(errorDetail),
                    });
                },

                async markSuccess({ outputSummary = {}, modelUsed: finalModel } = {}) {
                    if (!logId) return null;
                    return persistUpdate(logId, {
                        status: STEP_STATUS.SUCCESS,
                        ...(finalModel ? { model_used: finalModel } : {}),
                        output_summary: sanitizeLogPayload(outputSummary),
                        error_detail: null,
                    });
                },

                async markFailed({ errorDetail, retryCount, modelUsed: failedModel } = {}) {
                    if (!logId) return null;
                    return persistUpdate(logId, {
                        status: STEP_STATUS.FAILED,
                        ...(typeof retryCount === 'number' ? { retry_count: retryCount } : {}),
                        ...(failedModel ? { model_used: failedModel } : {}),
                        error_detail:
                            formatErrorDetail(errorDetail) ?? 'Unknown execution error',
                    });
                },
            };
        },

        getEntries() {
            return [...memoryEntries];
        },
    };
}