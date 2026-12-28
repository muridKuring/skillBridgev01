import { supabaseAdmin } from '../config/supabase.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
    buildBusinessPlanHashPayload,
    buildBusinessAssetHashPayload,
    computeCanonicalHash,
} from './agentToolAdapter.js';
import { createPlanService } from './planService.js';
import { createAssetService } from './assetService.js';

export const STALE_PENDING_THRESHOLD_MS = 3 * 60 * 1000; // 3 menit

/**
* Menentukan sumber timestamp terbaru untuk pengecekan stale-pending.
* Memprioritaskan updated_at (Opsi X) agar retry tidak menimpa created_at,
* dan jatuh ke created_at bila updated_at belum terisi.
*/
export function getActionTimestampInfo(action) {
    if (!action) return { field: null, value: null, ms: NaN };
    if (
        action.updated_at !== null &&
        action.updated_at !== undefined &&
        action.updated_at !== ''
    ) {
        return {
            field: 'updated_at',
            value: action.updated_at,
            ms: Date.parse(action.updated_at),
        };
    }
    if (
        action.created_at !== null &&
        action.created_at !== undefined &&
        action.created_at !== ''
    ) {
        return {
            field: 'created_at',
            value: action.created_at,
            ms: Date.parse(action.created_at),
        };
    }
    return { field: null, value: null, ms: NaN };
}

/**
* Mengembalikan true hanya jika baris berstatus 'pending' dan umurnya >= thresholdMs.
* Fail-closed (false) bila timestamp hilang atau tidak valid agar aksi eksternal tak terduplikasi.
*/
export function isStalePendingAction(
    action,
    { nowMs = Date.now(), thresholdMs = STALE_PENDING_THRESHOLD_MS } = {}
) {
    if (!action || action.execution_status !== 'pending') return false;
    const { ms } = getActionTimestampInfo(action);
    if (!Number.isFinite(ms)) return false;
    return nowMs - ms >= thresholdMs;
}

export function createApprovalGuard({
    db = supabaseAdmin,
    planSvc = createPlanService({ db }),
    assetSvc = createAssetService({ db }),
    demoTestEmail = env.DEMO_TEST_EMAIL,
    now = () => Date.now(),
    stalePendingThresholdMs = STALE_PENDING_THRESHOLD_MS,
} = {}) {
    /**
    * Validasi 4-Lapis sebelum eksekusi aksi Tingkat 2 & Tingkat 3:
    * 1. Eksistensi & kepemilikan approval_request
    * 2. Keputusan wajib 'approved' (403 jika belum)
    * 3. Resolusi polimorfik target (business_plan / business_asset) + kecocokan SHA-256 hash (409 jika berubah)
    * 4. Idempotensi pada external_actions (409 jika sudah sukses / sedang berjalan)
    */
    async function verifyApprovalForExecution({
        userId,
        approvalRequestId,
        expectedActionType,
        nowMs = now(),
    }) {
        // Lapis 1: Cek eksistensi & kepemilikan approval_request
        const { data: approval, error: approvalErr } = await db
            .from('approval_requests')
            .select('*')
            .eq('id', approvalRequestId)
            .eq('user_id', userId)
            .maybeSingle();

        if (approvalErr) {
            throw new AppError('Gagal memverifikasi data permintaan persetujuan', {
                statusCode: 500,
                code: 'APPROVAL_GUARD_DB_ERROR',
                details: approvalErr.message,
            });
        }

        if (!approval) {
            throw new AppError(
                'Permintaan persetujuan tidak ditemukan atau bukan milik Anda',
                {
                    statusCode: 404,
                    code: 'APPROVAL_NOT_FOUND',
                }
            );
        }

        if (expectedActionType && approval.action_type !== expectedActionType) {
            throw new AppError(
                `Jenis aksi persetujuan tidak sesuai (diharapkan "${expectedActionType}", ditemukan "${approval.action_type}")`,
                {
                    statusCode: 400,
                    code: 'ACTION_TYPE_MISMATCH',
                }
            );
        }

        // Lapis 2: Cek keputusan persetujuan manusia
        if (approval.decision !== 'approved') {
            throw new AppError(
                `Eksekusi ditolak: status permintaan persetujuan saat ini adalah "${approval.decision}", bukan "approved"`,
                {
                    statusCode: 403,
                    code: 'APPROVAL_NOT_APPROVED',
                }
            );
        }

        // Lapis 3: Resolusi polimorfik target & verifikasi integritas SHA-256
        let target = null;
        let currentCanonicalHash = null;

        if (approval.target_entity_type === 'business_plan') {
            target = await planSvc.getPlanById(userId, approval.target_entity_id);
            currentCanonicalHash = computeCanonicalHash(
                buildBusinessPlanHashPayload(target)
            );
        } else if (approval.target_entity_type === 'business_asset') {
            target = await assetSvc.getAssetById(userId, approval.target_entity_id);

            if (target.is_current_version === false) {
                throw new AppError(
                    'Versi aset bisnis ini sudah usang karena versi terbaru telah dibuat. Silakan ajukan persetujuan ulang pada versi terbaru.',
                    {
                        statusCode: 409,
                        code: 'ASSET_VERSION_OUTDATED',
                    }
                );
            }

            if (target.status === 'revision_requested') {
                throw new AppError(
                    'Aset bisnis ini sedang menunggu revisi AI. Selesaikan revisi dan ajukan persetujuan ulang sebelum menjalankan aksi eksternal.',
                    {
                        statusCode: 409,
                        code: 'ASSET_REVISION_REQUESTED',
                    }
                );
            }

            currentCanonicalHash = computeCanonicalHash(
                buildBusinessAssetHashPayload(target)
            );
        } else {
            throw new AppError('Tipe entitas target polimorfik tidak valid', {
                statusCode: 400,
                code: 'INVALID_TARGET_ENTITY_TYPE',
            });
        }

        const storedHashMatches =
            !target.content_hash || approval.payload_hash === target.content_hash;
            const canonicalHashMatches = approval.payload_hash === currentCanonicalHash;

        if (!storedHashMatches || !canonicalHashMatches) {
            throw new AppError(
                'Integritas konten gagal diverifikasi: draf telah berubah setelah disetujui. Silakan ajukan persetujuan ulang.',
                {
                    statusCode: 409,
                    code: 'CONTENT_HASH_MISMATCH',
                }
            );
        }

        // Lapis 4: Cek idempotensi di external_actions (cegah eksekusi ganda)
        const { data: existingAction, error: actionErr } = await db
            .from('external_actions')
            .select('*')
            .eq('approval_request_id', approvalRequestId)
            .maybeSingle();

        if (actionErr) {
            throw new AppError('Gagal memeriksa riwayat eksekusi aksi eksternal', {
                statusCode: 500,
                code: 'EXTERNAL_ACTION_CHECK_ERROR',
                details: actionErr.message,
            });
        }

        if (existingAction?.execution_status === 'success') {
            throw new AppError(
                'Permintaan persetujuan ini sudah pernah dieksekusi sebelumnya',
                {
                    statusCode: 409,
                    code: 'DUPLICATE_EXTERNAL_ACTION',
                }
            );
        }

        const isStalePending = isStalePendingAction(existingAction, {
            nowMs,
            thresholdMs: stalePendingThresholdMs,
        });

        if (existingAction?.execution_status === 'pending' && !isStalePending) {
            throw new AppError(
                'Eksekusi untuk permintaan persetujuan ini sedang berlangsung',
                {
                    statusCode: 409,
                    code: 'ACTION_IN_PROGRESS',
                }
            );
        }

        const canRetryAction = 
            existingAction?.execution_status === 'failed' || isStalePending;
        
        return {
            approval,
            target,
            targetEntityType: approval.target_entity_type,
            previousFailedAction: canRetryAction ? existingAction : null,
            isStalePendingRetry: isStalePending,
        };
    }

    /**
    * Penjagaan khusus Tingkat 3 (send_pitch_email):
    * - Menghitung kuota pengiriman email sukses harian user (429 jika melebihi daily_email_limit)
    * - Membelokkan penerima ke DEMO_TEST_EMAIL jika user.is_demo === true
    */
    async function verifyEmailQuotaAndResolveRecipient({
        user,
        requestedRecipientEmail,
        now = new Date(),
    }) {
        const startOfUtcDay = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
        ).toISOString();

        const { count, error: countErr } = await db
            .from('external_actions')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', user.id)
            .eq('action_type', 'send_email')
            .eq('execution_status', 'success')
            .gte('executed_at', startOfUtcDay);

        if (countErr) {
            throw new AppError('Gagal memeriksa kuota pengiriman email harian', {
                statusCode: 500,
                code: 'EMAIL_QUOTA_CHECK_ERROR',
                details: countErr.message,
            });
        }

        const sentTodayCount = Number(count ?? 0);
        const dailyLimit = Number(user.daily_email_limit ?? 5);

        if (sentTodayCount >= dailyLimit) {
            throw new AppError(
                `Batas pengiriman email harian (${dailyLimit} email/hari) telah tercapai`,
                {
                statusCode: 429,
                code: 'DAILY_EMAIL_LIMIT_EXCEEDED',
                }
            );
        }

        const isDemoMode = Boolean(user.is_demo);
        if (isDemoMode) {
            if (!demoTestEmail) {
                throw new AppError(
                    'DEMO_TEST_EMAIL belum dikonfigurasi pada server untuk akun demo',
                    {
                        statusCode: 500,
                        code: 'DEMO_EMAIL_NOT_CONFIGURED',
                    }
                );
            }

            return {
                isDemoMode: true,
                resolvedRecipientEmail: demoTestEmail,
                originalRecipientEmail: requestedRecipientEmail,
                sentTodayCount,
                dailyLimit,
            };
        }

        return {
            isDemoMode: false,
            resolvedRecipientEmail: requestedRecipientEmail,
            originalRecipientEmail: requestedRecipientEmail,
            sentTodayCount,
            dailyLimit,
        };
    }

    /**
    * Express middleware pembungkus agar route eksekusi di Fase 5 cukup mendeklarasikan
    * `requireApprovedAction('send_pitch_email')` sebelum controller.
    */
    function requireApprovedAction(expectedActionType) {
        return asyncHandler(async (req, _res, next) => {
            const approvalRequestId =
                req.validated?.params?.approvalId ??
                req.params?.approvalId ??
                req.validated?.body?.approval_request_id ??
                req.body?.approval_request_id;

            if (!approvalRequestId) {
                throw new AppError('approval_request_id wajib disertakan untuk eksekusi', {
                    statusCode: 400,
                    code: 'APPROVAL_ID_REQUIRED',
                });
            }

            req.verifiedApproval = await verifyApprovalForExecution({
                userId: req.user.id,
                approvalRequestId,
                expectedActionType,
            });

            return next();
        });
    }

    return {
        verifyApprovalForExecution,
        verifyEmailQuotaAndResolveRecipient,
        requireApprovedAction,
    };
}

export const approvalGuard = createApprovalGuard();