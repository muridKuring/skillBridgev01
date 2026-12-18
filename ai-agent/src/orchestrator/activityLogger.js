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

/**
* Factory untuk membuat logger aktivitas agen yang terisolasi per sesi eksekusi.
* Mendukung persistence adapter (Supabase) maupun fallback in-memory untuk unit test.
*/
export function createActivityLogger({
    userId,
    defaultModel = 'gemini-3.5-flash',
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
                        error_detail: errorDetail ? String(errorDetail) : null,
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
                        error_detail: errorDetail ? String(errorDetail) : 'Unknown execution error',
                    });
                },
            };
        },

        getEntries() {
            return [...memoryEntries];
        },
    };
}