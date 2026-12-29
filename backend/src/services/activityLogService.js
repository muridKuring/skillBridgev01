import { createActivityLogger } from '@skillbridge/ai-agent';
import { supabaseAdmin } from '../config/supabase.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
* Menyimpan baris log baru ke Supabase (otomatis memicu Supabase Realtime INSERT).
*/
export async function createActivityLogEntry(payload) {
    const { data, error } = await supabaseAdmin
        .from('agent_activity_logs')
        .insert(payload)
        .select('*')
        .single();

    if (error) {
        // Kegagalan penulisan log dicatat ke stderr tanpa mematikan alur utama agen
        console.error('[ActivityLog] Gagal membuat log:', error.message);
        return null;
    }

    return data;
}

/**
* Memperbarui status/output log yang sudah ada (otomatis memicu Supabase Realtime UPDATE).
*/
export async function updateActivityLogEntry(logId, updates) {
    const { data, error } = await supabaseAdmin
        .from('agent_activity_logs')
        .update(updates)
        .eq('id', logId)
        .select('*')
        .single();

    if (error) {
        console.error('[ActivityLog] Gagal memperbarui log:', error.message);
        return null;
    }

    return data;
}

/**
* Membuat instance Activity Logger yang terhubung langsung ke Supabase untuk satu sesi user.
*/
export function createSupabaseActivityLogger({
    userId,
    businessPlanId = null,
    approvalRequestId = null,
    defaultModel = env.GEMINI_PRIMARY_MODEL,
}) {
    return createActivityLogger({
        userId,
        defaultModel,
        businessPlanId,
        approvalRequestId,
        onCreateLog: createActivityLogEntry,
        onUpdateLog: updateActivityLogEntry,
    });
}

/**
* Mengambil riwayat log aktivitas agen milik user (untuk initial load REST API).
*/
export async function getUserActivityLogs(
    userId,
    { businessPlanId, status, limit = 50 } = {},
    dbClient = supabaseAdmin
) {
    let query = dbClient
        .from('agent_activity_logs')
        .select(
        'id, user_id, business_plan_id, approval_request_id, step_order, tool_name, approval_level, status, retry_count, model_used, input_summary, output_summary, error_detail, created_at'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('step_order', { ascending: false })
        .limit(limit);

    if (businessPlanId) {
        query = query.eq('business_plan_id', businessPlanId);
    }

    if (status) {
        query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
        throw new AppError('Gagal mengambil riwayat aktivitas AI Agent', {
            statusCode: 500,
            code: 'ACTIVITY_LOG_FETCH_ERROR',
            details: error.message,
        });
    }

    return data ?? [];
}

/**
* Menulis satu baris log aktivitas secara aman (tidak melempar error ke alur utama).
*/
export async function recordActivityLog(payload, dbClient = supabaseAdmin) {
    try {
        const { data, error } = await dbClient
            .from('agent_activity_logs')
            .insert(payload)
            .select('*')
            .single();

        if (error) {
            console.error('[ActivityLog] Gagal membuat log:', error.message);
            return null;
        }

        return data;
    } catch (err) {
        console.error('[ActivityLog] Gagal membuat log:', err?.message ?? err);
        return null;
    }
}