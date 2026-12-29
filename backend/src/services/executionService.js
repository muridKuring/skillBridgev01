import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { createPdfService } from './pdfService.js';
import { buildExportFilename, createStorageService } from './storageService.js';
import { createPlanService } from './planService.js';
import { createEmailService } from './emailService.js';
import { 
    createApprovalGuard, 
    getActionTimestampInfo,
} from './approvalGuard.js';
import { recordActivityLog } from './activityLogService.js';

function createPublicPortfolioSlug(userName, assetId) {
    const nameSlug = String(userName ?? '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32)
        .replace(/-+$/g, '');
    const assetToken = String(assetId).replace(/-/g, '').slice(0, 12).toLowerCase();

    return `${nameSlug || 'portfolio'}-${assetToken}`;
}

export function createExecutionService({
    db = supabaseAdmin,
    pdfSvc = createPdfService(),
    storageSvc = createStorageService({ db }),
    planSvc = createPlanService({ db }),
    emailSvc = createEmailService(),
    guardSvc = createApprovalGuard({ db, planSvc }),
    activityLogWriter = (payload) => recordActivityLog(payload, db),
} = {}) {
    async function writeExecutionActivityLog({
        userId,
        approval,
        asset,
        stepOrder,
        toolName,
        defaultApprovalLevel,
        status,
        inputSummary = null,
        outputSummary = null,
        errorDetail = null,
    }) {
        try {
            await activityLogWriter({
                user_id: userId,
                business_plan_id: asset?.business_plan_id ?? null,
                approval_request_id: approval?.id ?? null,
                step_order: stepOrder,
                tool_name: toolName,
                approval_level: approval?.approval_level ?? defaultApprovalLevel,
                status,
                retry_count: 0,
                model_used: null,
                input_summary: inputSummary,
                output_summary: outputSummary,
                error_detail: errorDetail,
            });
        } catch (logErr) {
            console.error('[ActivityLog] Gagal mencatat log eksekusi:', logErr?.message ?? logErr);
        }
    }

    /**
    * Helper internal: membuat baris external_actions berstatus 'pending'
    * atau mengambil alih baris 'failed' / stale-'pending' secara bersyarat (anti race condition).
    */
    async function beginExternalActionLog({
        userId,
        approval,
        externalActionType,
        isDemoMode = false,
        recipientEmail = null,
        previousFailedAction = null,
    }) {
        const businessAssetId =
            approval.target_entity_type === 'business_asset'
                ? approval.target_entity_id
                : null;

        if (previousFailedAction) {
            let query = db
                .from('external_actions')
                .update({
                    business_asset_id: businessAssetId,
                    is_demo_mode: Boolean(isDemoMode),
                    execution_status: 'pending',
                    recipient_email: recipientEmail,
                    published_url: null,
                    exported_file_url: null,
                    error_message: null,
                    executed_at: null,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', previousFailedAction.id)
                .eq('user_id', userId);

            if (previousFailedAction.execution_status === 'pending') {
                const tsInfo = getActionTimestampInfo(previousFailedAction);
                if (!tsInfo.field || !Number.isFinite(tsInfo.ms)) {
                    throw new AppError(
                        'Eksekusi untuk permintaan persetujuan ini sedang berlangsung',
                        {
                            statusCode: 409,
                            code: 'ACTION_IN_PROGRESS',
                        }
                    );
                }

                query = query.eq('execution_status', 'pending');
                if (tsInfo.field === 'updated_at') {
                    query = query.eq('updated_at', tsInfo.value);
                } else {
                    query = query
                        .is('updated_at', null)
                        .eq('created_at', tsInfo.value);
                }
            } else {
                query = query.eq('execution_status', 'failed');
            }

            const { data, error } = await query.select('*').maybeSingle();

            if (error) {
                throw new AppError('Gagal memperbarui log percobaan ulang aksi eksternal', {
                    statusCode: 500,
                    code: 'EXTERNAL_ACTION_RETRY_INIT_ERROR',
                    details: error.message,
                });
            }

            if (!data) {
                throw new AppError(
                    'Eksekusi untuk permintaan persetujuan ini sedang berlangsung atau statusnya sudah berubah',
                    {
                        statusCode: 409,
                        code: 'ACTION_IN_PROGRESS',
                    }
                );
            }

            return data;
        }

        const { data, error } = await db
            .from('external_actions')
            .insert({
                user_id: userId,
                approval_request_id: approval.id,
                business_asset_id: businessAssetId,
                action_type: externalActionType,
                is_demo_mode: Boolean(isDemoMode),
                execution_status: 'pending',
                recipient_email: recipientEmail,
            })
            .select('*')
            .single();

        if (error) {
            if (error.code === '23505') {
                throw new AppError(
                    'Eksekusi untuk permintaan persetujuan ini sedang berlangsung atau sudah tercatat',
                    {
                        statusCode: 409,
                        code: 'ACTION_IN_PROGRESS',
                        details: error.message,
                    }
                );
            }
            throw new AppError('Gagal mencatat inisialisasi aksi eksternal', {
                statusCode: 500,
                code: 'EXTERNAL_ACTION_INSERT_ERROR',
                details: error.message,
            });
        }

        return data;
    }

    /**
    * Helper internal: menandai external_actions sebagai 'success' atau 'failed'
    * beserta URL hasil eksekusi (published_url / exported_file_url).
    */
    async function finalizeExternalActionLog(
        actionLogId,
        userId,
        {
            status,
            publishedUrl = null,
            exportedFileUrl = null,
            errorMessage = null,
        }
    ) {
        const { data, error } = await db
            .from('external_actions')
            .update({
                execution_status: status,
                ...(publishedUrl !== null ? { published_url: publishedUrl } : {}),
                ...(exportedFileUrl !== null ? { exported_file_url: exportedFileUrl } : {}),
                error_message: errorMessage,
                executed_at: new Date().toISOString(),
            })
            .eq('id', actionLogId)
            .eq('user_id', userId)
            .select('*')
            .single();

        if (error) {
            throw new AppError('Gagal memperbarui status akhir aksi eksternal', {
                statusCode: 500,
                code: 'EXTERNAL_ACTION_FINALIZE_ERROR',
                details: error.message,
            });
        }

        return data;
    }

    /**
    * Eksekusi Tingkat 2: export_asset_file
    * Merender proposal_pdf menjadi PDF atau portfolio_html menjadi file HTML,
    * mengunggahnya ke bucket privat 'exported-assets', dan menghasilkan Signed URL.
    */
    async function executeExportAssetFile({ user, verifiedApproval }) {
        const { approval, target: asset, previousFailedAction } = verifiedApproval;

        if (!['proposal_pdf', 'portfolio_html'].includes(asset.asset_type)) {
            throw new AppError(
                `Tipe aset "${asset.asset_type}" tidak mendukung ekspor berkas`,
                {
                    statusCode: 400,
                    code: 'UNSUPPORTED_EXPORT_ASSET_TYPE',
                }
            );
        }

        const actionLog = await beginExternalActionLog({
            userId: user.id,
            approval,
            externalActionType: 'export_file',
            isDemoMode: Boolean(user.is_demo),
            previousFailedAction,
        });

        try {
            let fileBuffer;
            let extension;
            let contentType;

            if (asset.asset_type === 'proposal_pdf') {
                let linkedPlan = null;
                if (asset.business_plan_id) {
                    try {
                        linkedPlan = await planSvc.getPlanById(user.id, asset.business_plan_id);
                    } catch {
                        linkedPlan = null;
                    }
                }

                fileBuffer = await pdfSvc.renderProposalPdfBuffer({
                    asset,
                    businessPlan: linkedPlan,
                    userProfile: user,
                });
                extension = 'pdf';
                contentType = 'application/pdf';
            } else {
                fileBuffer = pdfSvc.renderHtmlExportBuffer({ asset });
                extension = 'html';
                contentType = 'text/html; charset=utf-8';
            }

            const downloadFilename = buildExportFilename({
                format: extension,
                assetType: asset.asset_type,
                versionNumber: asset.version_number ?? 1,
            });

            const uploadResult = await storageSvc.uploadPrivateExport({
                userId: user.id,
                assetId: asset.id,
                versionNumber: asset.version_number ?? 1,
                fileBuffer,
                extension,
                contentType,
                downloadFilename,
            });

            const nextAssetStatus =
                asset.status === 'approved' ? 'finalized' : asset.status;

            const assetUpdatePayload = {
                status: nextAssetStatus,
                ...(asset.status === 'published'
                    ? {}
                    : { file_url: uploadResult.path }),
            };

            const { data: updatedAsset, error: assetUpdateErr } = await db
                .from('business_assets')
                .update(assetUpdatePayload)
                .eq('id', asset.id)
                .eq('user_id', user.id)
                .select('*')
                .single();

            if (assetUpdateErr) {
                throw new AppError('Gagal memperbarui metadata berkas pada aset bisnis', {
                    statusCode: 500,
                    code: 'ASSET_FILE_URL_UPDATE_ERROR',
                    details: assetUpdateErr.message,
                });
            }

            const completedLog = await finalizeExternalActionLog(actionLog.id, user.id, {
                status: 'success',
                exportedFileUrl: uploadResult.path,
            });

            await writeExecutionActivityLog({
                userId: user.id,
                approval,
                asset: updatedAsset,
                stepOrder: 6,
                toolName: 'export_asset_file',
                defaultApprovalLevel: 2,
                status: 'success',
                inputSummary: {
                    asset_id: asset.id,
                    asset_type: asset.asset_type,
                    version_number: asset.version_number ?? 1,
                },
                outputSummary: {
                    summary:
                        asset.asset_type === 'proposal_pdf'
                            ? 'Proposal PDF berhasil diekspor ke penyimpanan privat.'
                            : 'Portofolio HTML berhasil diekspor ke penyimpanan privat.',
                    format: extension,
                    bucket: uploadResult.bucket,
                },
            });

            return {
                external_action: completedLog,
                asset: updatedAsset,
                download: {
                    format: extension,
                    filename: uploadResult.filename ?? downloadFilename,
                    bucket: uploadResult.bucket,
                    storage_path: uploadResult.path,
                    signed_url: uploadResult.signedUrl,
                    expires_in_seconds: uploadResult.expiresInSeconds,
                },
            };
        } catch (err) {
            await finalizeExternalActionLog(actionLog.id, user.id, {
                status: 'failed',
                errorMessage: err.message,
            }).catch(() => {});

            await writeExecutionActivityLog({
                userId: user.id,
                approval,
                asset,
                stepOrder: 6,
                toolName: 'export_asset_file',
                defaultApprovalLevel: 2,
                status: 'failed',
                inputSummary: {
                    asset_id: asset.id,
                    asset_type: asset.asset_type,
                    version_number: asset.version_number ?? 1,
                },
                errorDetail: err.message,
            });

            throw err;
        }
    }

    /**
    * Eksekusi Tingkat 3: publish_portfolio
    * Mengunggah HTML portofolio ke bucket publik 'published-portfolios',
    * mengubah status business_assets menjadi 'published', dan mencatat external_actions.
    */
    async function executePublishPortfolio({ 
        user, 
        verifiedApproval,
        publicBaseUrl = null, 
    }) {
        const { approval, target: asset, previousFailedAction } = verifiedApproval;

        if (asset.asset_type !== 'portfolio_html') {
            throw new AppError(
                `Hanya aset bertipe "portfolio_html" yang dapat dipublikasikan (ditemukan "${asset.asset_type}")`,
                {
                statusCode: 400,
                code: 'UNSUPPORTED_PUBLISH_ASSET_TYPE',
                }
            );
        }

        const actionLog = await beginExternalActionLog({
            userId: user.id,
            approval,
            externalActionType: 'publish_portfolio',
            isDemoMode: Boolean(user.is_demo),
            previousFailedAction,
        });

        try {
            const wrappedHtmlBuffer = pdfSvc.renderHtmlExportBuffer({ asset });

            const uploadResult = await storageSvc.uploadPublicPortfolio({
                userId: user.id,
                assetId: asset.id,
                versionNumber: asset.version_number ?? 1,
                htmlContent: wrappedHtmlBuffer,
            });

            const normalizedBaseUrl = publicBaseUrl
                ? String(publicBaseUrl).replace(/\/+$/, '')
                : null;
            const publicSlug = createPublicPortfolioSlug(user.name, asset.id);
            const viewerUrl = normalizedBaseUrl
                ? `${normalizedBaseUrl}/portofolio/${publicSlug}`
                : `/portofolio/${publicSlug}`;

            const { data: updatedAsset, error: assetUpdateErr } = await db
                .from('business_assets')
                .update({
                    status: 'published',
                    file_url: viewerUrl,
                    public_slug: publicSlug,
                })
                .eq('id', asset.id)
                .eq('user_id', user.id)
                .select('*')
                .single();

            if (assetUpdateErr) {
                throw new AppError('Gagal memperbarui status publikasi aset portofolio', {
                    statusCode: 500,
                    code: 'PORTFOLIO_STATUS_UPDATE_ERROR',
                    details: assetUpdateErr.message,
                });
            }

            const completedLog = await finalizeExternalActionLog(actionLog.id, user.id, {
                status: 'success',
                publishedUrl: viewerUrl,
            });

            await writeExecutionActivityLog({
                userId: user.id,
                approval,
                asset: updatedAsset,
                stepOrder: 7,
                toolName: 'publish_portfolio',
                defaultApprovalLevel: 3,
                status: 'success',
                inputSummary: {
                    asset_id: asset.id,
                    asset_type: asset.asset_type,
                    version_number: asset.version_number ?? 1,
                },
                outputSummary: {
                    summary: 'Halaman portofolio berhasil dipublikasikan.',
                    public_url: viewerUrl,
                },
            });

            return {
                external_action: completedLog,
                asset: updatedAsset,
                published: {
                    bucket: uploadResult.bucket,
                    storage_path: uploadResult.path,
                    public_url: viewerUrl,
                },
            };
        } catch (err) {
            await finalizeExternalActionLog(actionLog.id, user.id, {
                status: 'failed',
                errorMessage: err.message,
            }).catch(() => {});

            await writeExecutionActivityLog({
                userId: user.id,
                approval,
                asset,
                stepOrder: 7,
                toolName: 'publish_portfolio',
                defaultApprovalLevel: 3,
                status: 'failed',
                inputSummary: {
                    asset_id: asset.id,
                    asset_type: asset.asset_type,
                    version_number: asset.version_number ?? 1,
                },
                errorDetail: err.message,
            });

            throw err;
        }
    }

    /**
    * Eksekusi Tingkat 3: send_pitch_email
    * Memeriksa kuota harian (429), membelokkan penerima ke DEMO_TEST_EMAIL jika is_demo=true,
    * mengirim email via Brevo API, dan mencatat ke external_actions.
    */
    async function executeSendPitchEmail({ user, verifiedApproval, overrides = {} }) {
        const { approval, target: asset, previousFailedAction } = verifiedApproval;

        if (asset.asset_type !== 'pitch_draft') {
            throw new AppError(
                `Hanya aset bertipe "pitch_draft" yang dapat dikirim sebagai email penawaran (ditemukan "${asset.asset_type}")`,
                {
                    statusCode: 400,
                    code: 'UNSUPPORTED_EMAIL_ASSET_TYPE',
                }
            );
        }

        const approvedMeta = approval.payload_snapshot?.action_metadata ?? {};
        const approvedRecipient = approvedMeta.recipient_email;

        if (!approvedRecipient) {
            throw new AppError(
                'Metadata alamat penerima (recipient_email) tidak ditemukan pada snapshot persetujuan',
                {
                    statusCode: 400,
                    code: 'MISSING_APPROVED_RECIPIENT',
                }
            );
        }

        if (
            overrides.recipient_email &&
            overrides.recipient_email.toLowerCase() !== approvedRecipient.toLowerCase()
        ) {
            throw new AppError(
                'Alamat penerima eksekusi tidak boleh berbeda dari alamat yang telah disetujui di Approval Center',
                {
                    statusCode: 409,
                    code: 'RECIPIENT_MISMATCH_WITH_APPROVAL',
                }
            );
        }

        // Cek kuota email harian & belokkan ke DEMO_TEST_EMAIL jika akun demo
        const recipientInfo = await guardSvc.verifyEmailQuotaAndResolveRecipient({
            user,
            requestedRecipientEmail: approvedRecipient,
        });

        const emailSubject =
            overrides.email_subject ||
            approvedMeta.email_subject ||
            asset.title ||
            'Penawaran Layanan Digital';

        const actionLog = await beginExternalActionLog({
            userId: user.id,
            approval,
            externalActionType: 'send_email',
            isDemoMode: recipientInfo.isDemoMode,
            recipientEmail: recipientInfo.resolvedRecipientEmail,
            previousFailedAction,
        });

        try {
            const sendResult = await emailSvc.sendPitchEmail({
                toEmail: recipientInfo.resolvedRecipientEmail,
                toName: approvedMeta.recipient_name,
                subject: emailSubject,
                contentBody: asset.content_body,
                replyToEmail: user.email,
                replyToName: user.name,
                isDemoMode: recipientInfo.isDemoMode,
                originalRecipientEmail: recipientInfo.originalRecipientEmail,
            });

            const nextAssetStatus =
                asset.status === 'approved' ? 'finalized' : asset.status;

            const { data: updatedAsset, error: assetUpdateErr } = await db
                .from('business_assets')
                .update({ status: nextAssetStatus })
                .eq('id', asset.id)
                .eq('user_id', user.id)
                .select('*')
                .single();

            if (assetUpdateErr) {
                throw new AppError('Gagal memperbarui status aset setelah email terkirim', {
                    statusCode: 500,
                    code: 'PITCH_ASSET_STATUS_UPDATE_ERROR',
                    details: assetUpdateErr.message,
                });
            }

            const completedLog = await finalizeExternalActionLog(actionLog.id, user.id, {
                status: 'success',
            });

            await writeExecutionActivityLog({
                userId: user.id,
                approval,
                asset: updatedAsset,
                stepOrder: 8,
                toolName: 'send_pitch_email',
                defaultApprovalLevel: 3,
                status: 'success',
                inputSummary: {
                    asset_id: asset.id,
                    asset_type: asset.asset_type,
                    version_number: asset.version_number ?? 1,
                    is_demo_redirected: recipientInfo.isDemoMode,
                },
                outputSummary: {
                    summary: 'Email penawaran berhasil dikirim.',
                    provider: sendResult.provider,
                    sandbox_simulated: sendResult.sandboxSimulated,
                    is_demo_redirected: recipientInfo.isDemoMode,
                },
            });

            return {
                external_action: completedLog,
                asset: updatedAsset,
                delivery: {
                    provider: sendResult.provider,
                    sandbox_simulated: sendResult.sandboxSimulated,
                    message_id: sendResult.messageId,
                    recipient_email: recipientInfo.resolvedRecipientEmail,
                    original_recipient_email: recipientInfo.originalRecipientEmail,
                    is_demo_redirected: recipientInfo.isDemoMode,
                    remaining_daily_quota: Math.max(
                        0,
                        recipientInfo.dailyLimit - (recipientInfo.sentTodayCount + 1)
                    ),
                },
            };
        } catch (err) {
            await finalizeExternalActionLog(actionLog.id, user.id, {
                status: 'failed',
                errorMessage: err.message,
            }).catch(() => {});

            await writeExecutionActivityLog({
                userId: user.id,
                approval,
                asset,
                stepOrder: 8,
                toolName: 'send_pitch_email',
                defaultApprovalLevel: 3,
                status: 'failed',
                inputSummary: {
                    asset_id: asset.id,
                    asset_type: asset.asset_type,
                    version_number: asset.version_number ?? 1,
                    is_demo_redirected: recipientInfo.isDemoMode,
                },
                errorDetail: err.message,
            });

            throw err;
        }
    }

    /**
    * Mengambil riwayat eksekusi aksi eksternal milik user (GET /api/executions).
    */
    async function listExternalActions(userId, { actionType, executionStatus } = {}) {
        let query = db
            .from('external_actions')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (actionType) {
            query = query.eq('action_type', actionType);
        }
        if (executionStatus) {
            query = query.eq('execution_status', executionStatus);
        }

        const { data, error } = await query;

        if (error) {
            throw new AppError('Gagal mengambil riwayat aksi eksternal', {
                statusCode: 500,
                code: 'EXTERNAL_ACTIONS_LIST_ERROR',
                details: error.message,
            });
        }

        return data ?? [];
    }

    return {
        beginExternalActionLog,
        finalizeExternalActionLog,
        executeExportAssetFile,
        executePublishPortfolio,
        executeSendPitchEmail,
        listExternalActions,
    };
}

export const executionService = createExecutionService();