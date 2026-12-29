import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import {
    buildBusinessPlanHashPayload,
    buildBusinessAssetHashPayload,
    computeCanonicalHash,
} from './agentToolAdapter.js';
import { createPlanService } from './planService.js';
import { createAssetService } from './assetService.js';

const ACTION_POLICY = Object.freeze({
    finalize_version: {
        approvalLevel: 2,
        allowedEntityTypes: ['business_plan', 'business_asset'],
        allowedAssetTypes: null,
    },
    export_asset_file: {
        approvalLevel: 2,
        allowedEntityTypes: ['business_asset'],
        allowedAssetTypes: ['proposal_pdf', 'portfolio_html'],
    },
    publish_portfolio: {
        approvalLevel: 3,
        allowedEntityTypes: ['business_asset'],
        allowedAssetTypes: ['portfolio_html'],
    },
    send_pitch_email: {
        approvalLevel: 3,
        allowedEntityTypes: ['business_asset'],
        allowedAssetTypes: ['pitch_draft'],
    },
});

function shouldCheckIntegrity(row) {
    if (row.decision === 'pending') return true;
    if (row.decision === 'approved' && row.action_type !== 'finalize_version') {
        return true;
    }
    return (
        row.decision === 'revision_requested' &&
        row.target_entity_type === 'business_asset'
    );
}

const PORTFOLIO_PAIRED_ACTIONS = new Set([
    'export_asset_file',
    'publish_portfolio',
]);
const PRESERVED_PORTFOLIO_STATUSES = new Set([
    'approved',
    'finalized',
    'published',
]);
const ASSET_STATUS_RANK = Object.freeze({
    draft: 0,
    pending_approval: 1,
    approved: 2,
    finalized: 3,
    published: 4,
});

function isPortfolioPairedAction(entityType, assetType, actionType) {
    return (
        entityType === 'business_asset' &&
        assetType === 'portfolio_html' &&
        PORTFOLIO_PAIRED_ACTIONS.has(actionType)
    );
}

export function createApprovalService({
    db = supabaseAdmin,
    planSvc = createPlanService({ db }),
    assetSvc = createAssetService({ db }),
} = {}) {
    /**
     * Helper polimorfik: ambil target entity dari business_plans atau business_assets,
     * verifikasi kepemilikan userId, dan hitung canonical content_hash terkini.
     */
    async function loadAndVerifyTarget(userId, targetEntityType, targetEntityId) {
        if (targetEntityType === 'business_plan') {
            const plan = await planSvc.getPlanById(userId, targetEntityId);
            const canonicalHash = computeCanonicalHash(
                buildBusinessPlanHashPayload(plan)
            );

            return {
                entity: plan,
                canonicalHash,
                snapshot: {
                    entity_type: 'business_plan',
                    id: plan.id,
                    opportunity_id: plan.opportunity_id,
                    version_number: plan.version_number,
                    service_description: plan.service_description,
                    target_client: plan.target_client,
                    scope_of_work: plan.scope_of_work,
                    assumptions_and_estimates: plan.assumptions_and_estimates,
                    checklist_items: plan.checklist_items,
                    service_packages: plan.service_packages,
                },
            };
        }

        if (targetEntityType === 'business_asset') {
            const asset = await assetSvc.getAssetById(userId, targetEntityId);
            const canonicalHash = computeCanonicalHash(
                buildBusinessAssetHashPayload(asset)
            );

            return {
                entity: asset,
                canonicalHash,
                snapshot: {
                    entity_type: 'business_asset',
                    id: asset.id,
                    business_plan_id: asset.business_plan_id,
                    asset_type: asset.asset_type,
                    title: asset.title,
                    version_number: asset.version_number,
                    content_body: asset.content_body,
                },
            };
        }

        throw new AppError('Jenis entitas target persetujuan tidak dikenali', {
            statusCode: 400,
            code: 'INVALID_TARGET_ENTITY_TYPE',
        });
    }

    /**
     * Menyisipkan metadata integrity secara efisien untuk baris aktif:
     * setiap pasangan (target_entity_type, target_entity_id) unik hanya diambil sekali.
     */
    async function attachIntegrityToApprovals(userId, approvals) {
        const uniqueTargets = new Map();
        for (const row of approvals) {
            if (!shouldCheckIntegrity(row)) continue;
            const key = `${row.target_entity_type}:${row.target_entity_id}`;
            if (!uniqueTargets.has(key)) {
                uniqueTargets.set(key, {
                    targetEntityType: row.target_entity_type,
                    targetEntityId: row.target_entity_id,
                });
            }
        }

        if (uniqueTargets.size === 0) return approvals;

        const targetEntries = await Promise.all(
            Array.from(uniqueTargets.entries()).map(async ([key, target]) => {
                try {
                    const info = await loadAndVerifyTarget(
                        userId,
                        target.targetEntityType,
                        target.targetEntityId
                    );
                    return [key, info];
                } catch {
                    return [key, null];
                }
            })
        );

        const targetMap = new Map(targetEntries);

        return approvals.map((row) => {
            if (!shouldCheckIntegrity(row)) return row;
            const key = `${row.target_entity_type}:${row.target_entity_id}`;
            const targetInfo = targetMap.get(key) ?? null;

            return {
                ...row,
                integrity: {
                    is_hash_valid: Boolean(
                        targetInfo && row.payload_hash === targetInfo.canonicalHash
                    ),
                    target_exists: Boolean(targetInfo?.entity),
                    current_target_status: targetInfo?.entity?.status ?? null,
                    is_current_version: targetInfo?.entity?.is_current_version ?? null,
                },
            };
        });
    }

    /**
     * Mengajukan permintaan persetujuan baru ke Approval Center (POST /api/approvals).
     */
    async function createApprovalRequest(
        userId,
        { target_entity_type, target_entity_id, action_type, action_metadata = {} }
    ) {
        const policy = ACTION_POLICY[action_type];
        if (!policy) {
            throw new AppError('Jenis aksi persetujuan tidak valid', {
                statusCode: 400,
                code: 'INVALID_ACTION_TYPE',
            });
        }

        if (!policy.allowedEntityTypes.includes(target_entity_type)) {
            throw new AppError(
                `Aksi "${action_type}" tidak dapat diterapkan pada target "${target_entity_type}"`,
                {
                    statusCode: 400,
                    code: 'INVALID_ACTION_TARGET',
                }
            );
        }

        const { entity, canonicalHash, snapshot } = await loadAndVerifyTarget(
            userId,
            target_entity_type,
            target_entity_id
        );

        if (
            policy.allowedAssetTypes &&
            !policy.allowedAssetTypes.includes(entity.asset_type)
        ) {
            throw new AppError(
                `Aksi "${action_type}" tidak mendukung tipe aset "${entity.asset_type}"`,
                {
                    statusCode: 400,
                    code: 'INVALID_ASSET_TYPE_FOR_ACTION',
                }
            );
        }

        if (
            target_entity_type === 'business_asset' &&
            entity.is_current_version === false
        ) {
            throw new AppError(
                'Versi aset bisnis ini sudah usang karena ada versi terbaru. Silakan ajukan persetujuan pada versi aktif terbaru.',
                {
                    statusCode: 409,
                    code: 'ASSET_VERSION_OUTDATED',
                }
            );
        }

        if (
            action_type === 'finalize_version' &&
            ['finalized', 'published'].includes(entity.status)
        ) {
            throw new AppError(
                'Versi item ini sudah berstatus final dan tidak perlu difinalisasi ulang',
                {
                    statusCode: 400,
                    code: 'ALREADY_FINALIZED',
                }
            );
        }

        // Cegah duplikasi request yang masih pending untuk target dan aksi yang sama
        const { data: existingPending } = await db
            .from('approval_requests')
            .select('id')
            .eq('user_id', userId)
            .eq('target_entity_type', target_entity_type)
            .eq('target_entity_id', target_entity_id)
            .eq('action_type', action_type)
            .eq('decision', 'pending')
            .maybeSingle();

        if (existingPending) {
            throw new AppError(
                'Sudah ada permintaan persetujuan yang masih menunggu tinjauan untuk item dan aksi ini',
                {
                    statusCode: 409,
                    code: 'ALREADY_PENDING_APPROVAL',
                }
            );
        }

        // Untuk pasangan Ekspor/Publikasi pada portofolio HTML yang sudah approved/finalized/published,
        // jangan turunkan status ke pending_approval agar tautan publik atau kunci final tidak rusak.
        const preservePortfolioStatus =
            isPortfolioPairedAction(
                target_entity_type,
                entity.asset_type,
                action_type
            ) && PRESERVED_PORTFOLIO_STATUSES.has(entity.status);

        const targetUpdatePayload = preservePortfolioStatus
            ? { content_hash: canonicalHash }
            : { status: 'pending_approval', content_hash: canonicalHash };

        const targetTable =
            target_entity_type === 'business_plan'
                ? 'business_plans'
                : 'business_assets';

        const { error: targetUpdateErr } = await db
            .from(targetTable)
            .update(targetUpdatePayload)
            .eq('id', target_entity_id)
            .eq('user_id', userId);

        if (targetUpdateErr) {
            throw new AppError('Gagal memperbarui status item menuju pending_approval', {
                statusCode: 500,
                code: 'TARGET_STATUS_UPDATE_ERROR',
                details: targetUpdateErr.message,
            });
        }

        const payloadSnapshot = {
            ...snapshot,
            ...(Object.keys(action_metadata).length > 0 ? { action_metadata } : {}),
        };

        const { data: createdRequest, error: insertErr } = await db
            .from('approval_requests')
            .insert({
                user_id: userId,
                target_entity_type,
                target_entity_id,
                approval_level: policy.approvalLevel,
                action_type,
                payload_snapshot: payloadSnapshot,
                payload_hash: canonicalHash,
                decision: 'pending',
            })
            .select('*')
            .single();

        if (insertErr) {
            throw new AppError('Gagal membuat permintaan persetujuan', {
                statusCode: 500,
                code: 'APPROVAL_CREATE_ERROR',
                details: insertErr.message,
            });
        }

        return createdRequest;
    }

    /**
     * Daftar antrean & riwayat Approval Center milik user.
     * Opsional: includeIntegrity=true melampirkan status integritas SHA-256 item aktif.
     */
    async function listApprovalRequests(
        userId,
        {
            decision,
            targetEntityType,
            actionType,
            includeIntegrity = false,
        } = {}
    ) {
        let query = db
            .from('approval_requests')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (decision) {
            query = query.eq('decision', decision);
        }
        if (targetEntityType) {
            query = query.eq('target_entity_type', targetEntityType);
        }
        if (actionType) {
            query = query.eq('action_type', actionType);
        }

        const { data, error } = await query;

        if (error) {
            throw new AppError('Gagal mengambil daftar permintaan persetujuan', {
                statusCode: 500,
                code: 'APPROVAL_LIST_ERROR',
                details: error.message,
            });
        }

        const rows = data ?? [];
        if (!includeIntegrity || rows.length === 0) {
            return rows;
        }

        return attachIntegrityToApprovals(userId, rows);
    }

    /**
     * Detail 1 permintaan persetujuan beserta status integritas hash terkini.
     */
    async function getApprovalRequestById(userId, approvalId) {
        const { data: approval, error } = await db
            .from('approval_requests')
            .select('*')
            .eq('id', approvalId)
            .eq('user_id', userId)
            .maybeSingle();

        if (error) {
            throw new AppError('Gagal mengambil detail permintaan persetujuan', {
                statusCode: 500,
                code: 'APPROVAL_FETCH_ERROR',
                details: error.message,
            });
        }

        if (!approval) {
            throw new AppError('Permintaan persetujuan tidak ditemukan atau bukan milik Anda', {
                statusCode: 404,
                code: 'APPROVAL_NOT_FOUND',
            });
        }

        let currentTarget = null;
        let isHashValid = false;

        try {
            const targetInfo = await loadAndVerifyTarget(
                userId,
                approval.target_entity_type,
                approval.target_entity_id
            );
            currentTarget = targetInfo.entity;
            isHashValid = approval.payload_hash === targetInfo.canonicalHash;
        } catch {
            currentTarget = null;
            isHashValid = false;
        }

        return {
            ...approval,
            integrity: {
                is_hash_valid: isHashValid,
                target_exists: Boolean(currentTarget),
                current_target_status: currentTarget?.status ?? null,
                is_current_version: currentTarget?.is_current_version ?? null,
            },
        };
    }

    /**
     * Memproses keputusan manusia (approved | rejected | revision_requested).
     */
    async function decideApprovalRequest(
        userId,
        approvalId,
        { decision, revision_notes }
    ) {
        const { data: approval, error: fetchErr } = await db
            .from('approval_requests')
            .select('*')
            .eq('id', approvalId)
            .eq('user_id', userId)
            .maybeSingle();

        if (fetchErr) {
            throw new AppError('Gagal mengambil data permintaan persetujuan', {
                statusCode: 500,
                code: 'APPROVAL_FETCH_ERROR',
                details: fetchErr.message,
            });
        }

        if (!approval) {
            throw new AppError('Permintaan persetujuan tidak ditemukan atau bukan milik Anda', {
                statusCode: 404,
                code: 'APPROVAL_NOT_FOUND',
            });
        }

        if (approval.decision !== 'pending') {
            throw new AppError(
                `Permintaan persetujuan ini sudah diputuskan sebelumnya dengan status "${approval.decision}"`,
                {
                    statusCode: 409,
                    code: 'APPROVAL_ALREADY_DECIDED',
                }
            );
        }

        const targetInfo = await loadAndVerifyTarget(
            userId,
            approval.target_entity_type,
            approval.target_entity_id
        );

        const targetTable =
            approval.target_entity_type === 'business_plan'
                ? 'business_plans'
                : 'business_assets';
        
        // Cegah keputusan approve/revisi pada versi aset lama yang sudah digantikan
        if (
            approval.target_entity_type === 'business_asset' &&
            decision !== 'rejected' &&
            targetInfo.entity.is_current_version === false
        ) {
            throw new AppError(
                'Versi aset bisnis ini sudah usang karena ada versi terbaru. Silakan ajukan ulang atau tinjau versi aktif terbaru.',
                {
                    statusCode: 409,
                    code: 'ASSET_VERSION_OUTDATED',
                }
            );
        }

        // Pastikan isi draf belum berubah sejak diajukan ketika user memilih 'approved'
        if (
            decision === 'approved' &&
            approval.payload_hash !== targetInfo.canonicalHash
        ) {
            throw new AppError(
                'Konten draf telah diubah setelah diajukan. Ajukan permintaan persetujuan baru untuk versi terbaru.',
                {
                    statusCode: 409,
                    code: 'CONTENT_HASH_MISMATCH',
                }
            );
        }

        const decidedAt = new Date().toISOString();

        const { data: updatedApproval, error: updateReqErr } = await db
            .from('approval_requests')
            .update({
                decision,
                revision_notes: revision_notes ?? null,
                decided_by_user_id: userId,
                decided_at: decidedAt,
            })
            .eq('id', approvalId)
            .eq('user_id', userId)
            .select('*')
            .single();

        if (updateReqErr) {
            throw new AppError('Gagal menyimpan keputusan persetujuan', {
                statusCode: 500,
                code: 'APPROVAL_DECIDE_ERROR',
                details: updateReqErr.message,
            });
        }

        // Cegah menyetujui pengajuan saudara bila versi aset ini sedang menunggu revisi
        if (
            approval.target_entity_type === 'business_asset' &&
            decision === 'approved' &&
            targetInfo.entity.status === 'revision_requested'
        ) {
            throw new AppError(
                'Aset bisnis ini sedang menunggu revisi. Selesaikan revisi atau tolak pengajuan ini agar tidak mengeksekusi draf yang belum diperbaiki.',
                {
                    statusCode: 409,
                    code: 'ASSET_REVISION_REQUESTED',
                }
            );
        }

        const isPortfolioPair = isPortfolioPairedAction(
            approval.target_entity_type,
            targetInfo.entity.asset_type,
            approval.action_type
        );

        // Cabang 1: Approved
        if (decision === 'approved') {
            let nextTargetStatus =
                approval.action_type === 'finalize_version'
                    ? 'finalized'
                    : 'approved';

            if (isPortfolioPair) {
                const currentRank =
                    ASSET_STATUS_RANK[targetInfo.entity.status] ?? -1;
                const nextRank = ASSET_STATUS_RANK[nextTargetStatus] ?? -1;
                if (currentRank > nextRank) {
                    nextTargetStatus = targetInfo.entity.status;
                }
            }

            const { error: targetErr } = await db
                .from(targetTable)
                .update({ status: nextTargetStatus })
                .eq('id', approval.target_entity_id)
                .eq('user_id', userId);

            if (targetErr) {
                throw new AppError(
                    'Gagal memperbarui status target setelah disetujui',
                    {
                        statusCode: 500,
                        code: 'TARGET_APPROVE_STATUS_ERROR',
                        details: targetErr.message,
                    }
                );
            }

            return {
                approval_request: updatedApproval,
                target_status: nextTargetStatus,
            };
        }

        // Cabang 2: Rejected
        if (decision === 'rejected') {
            const isOutdatedAsset =
                approval.target_entity_type === 'business_asset' &&
                targetInfo.entity.is_current_version === false;

            let preserveStatus = isOutdatedAsset;

            if (!preserveStatus && isPortfolioPair) {
                if (PRESERVED_PORTFOLIO_STATUSES.has(targetInfo.entity.status)) {
                    preserveStatus = true;
                } else {
                    const { data: pendingRows } = await db
                        .from('approval_requests')
                        .select('id')
                        .eq('user_id', userId)
                        .eq('target_entity_type', 'business_asset')
                        .eq('target_entity_id', approval.target_entity_id)
                        .eq('decision', 'pending');

                    const hasOtherPending = Array.isArray(pendingRows)
                        ? pendingRows.some((row) => row.id !== approvalId)
                        : false;

                    if (hasOtherPending) {
                        preserveStatus = true;
                    }
                }
            }

            if (!preserveStatus) {
                const { error: targetErr } = await db
                    .from(targetTable)
                    .update({ status: 'rejected' })
                    .eq('id', approval.target_entity_id)
                    .eq('user_id', userId);

                if (targetErr) {
                    throw new AppError(
                        'Gagal memperbarui status target setelah ditolak',
                        {
                            statusCode: 500,
                            code: 'TARGET_REJECT_STATUS_ERROR',
                            details: targetErr.message,
                        }
                    );
                }
            }

            return {
                approval_request: updatedApproval,
                target_status: preserveStatus
                    ? targetInfo.entity.status
                    : 'rejected',
            };
        }
        
        // Cabang 3: Revision Requested
        // business_plan tetap memakai Clone-on-Revision (tidak diubah).
        if (approval.target_entity_type === 'business_plan') {
            const revisionResult = await planSvc.createPlanRevision(
                userId,
                approval.target_entity_id,
                {
                    markSourceStatus: 'revision_requested',
                }
            );

            return {
                approval_request: updatedApproval,
                target_status: 'revision_requested',
                revision: revisionResult,
            };
        }

        // business_asset (F1 — Opsi B): tanpa clone ke v(N+1);
        // tandai status 'revision_requested' dan biarkan is_current_version tetap true.
        const { error: targetRevErr } = await db
            .from(targetTable)
            .update({ status: 'revision_requested' })
            .eq('id', approval.target_entity_id)
            .eq('user_id', userId);

        if (targetRevErr) {
            throw new AppError(
                'Gagal memperbarui status aset menjadi revision_requested',
                {
                    statusCode: 500,
                    code: 'TARGET_REVISION_STATUS_ERROR',
                    details: targetRevErr.message,
                }
            );
        }

        return {
            approval_request: updatedApproval,
            target_status: 'revision_requested',
        };
    }

    return {
        createApprovalRequest,
        listApprovalRequests,
        getApprovalRequestById,
        decideApprovalRequest,
    };
}

export const approvalService = createApprovalService();