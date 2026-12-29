import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import {
    buildBusinessAssetHashPayload,
    bumpTrailingVersionInTitle,
    computeCanonicalHash,
} from './agentToolAdapter.js';
import { parsePortfolioContentJson } from '../validators/portfolioSchema.js';
import { renderPortfolioHtml } from './portfolioRenderer.js';
import { buildExportFilename, createStorageService } from './storageService.js';

export { bumpTrailingVersionInTitle };

const LOCKED_STATUSES = new Set(['finalized', 'published']);
const EXPORTABLE_ASSET_TYPES = new Set(['proposal_pdf', 'portfolio_html']);

function normalizeSafePrivatePath(candidate, userId) {
    if (typeof candidate !== 'string') return null;
    const trimmed = candidate.trim();
    if (!trimmed) return null;

    if (
        /^https?:\/\//i.test(trimmed) ||
        trimmed.startsWith('/') ||
        trimmed.includes('..') ||
        trimmed.includes('\\')
    ) {
        return null;
    }

    const safeUserId = String(userId || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '');

    if (!safeUserId || !trimmed.startsWith(`${safeUserId}/`)) {
        return null;
    }

    return trimmed;
}

function detectExportFormat(storagePath, assetType) {
    const lower = storagePath.toLowerCase();
    if (lower.endsWith('.pdf')) return 'pdf';
    if (lower.endsWith('.html')) return 'html';
    return assetType === 'proposal_pdf' ? 'pdf' : 'html';
}

export function createAssetService({
    db = supabaseAdmin,
    storageSvc = createStorageService({ db }),
    portfolioRenderer = renderPortfolioHtml,
} = {}) {
    async function listUserAssets(userId, { businessPlanId, currentOnly = true } = {}) {
        let query = db
            .from('business_assets')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (businessPlanId) {
            query = query.eq('business_plan_id', businessPlanId);
        }

        if (currentOnly) {
            query = query.eq('is_current_version', true);
        }

        const { data, error } = await query;

        if (error) {
            throw new AppError('Gagal mengambil daftar aset bisnis', {
                statusCode: 500,
                code: 'ASSET_LIST_ERROR',
                details: error.message,
            });
        }

        return data ?? [];
    }

    async function getAssetById(userId, assetId) {
        const { data: asset, error } = await db
            .from('business_assets')
            .select('*')
            .eq('id', assetId)
            .eq('user_id', userId)
            .maybeSingle();

        if (error) {
            throw new AppError('Gagal mengambil detail aset bisnis', {
                statusCode: 500,
                code: 'ASSET_FETCH_ERROR',
                details: error.message,
            });
        }

        if (!asset) {
            throw new AppError('Aset bisnis tidak ditemukan atau bukan milik Anda', {
                statusCode: 404,
                code: 'BUSINESS_ASSET_NOT_FOUND',
            });
        }

        return asset;
    }

    async function updateAsset(userId, assetId, payload) {
        const existing = await getAssetById(userId, assetId);

        if (LOCKED_STATUSES.has(existing.status)) {
            throw new AppError(
                'Aset bisnis yang sudah difinalisasi atau dipublikasikan tidak dapat diedit langsung. Buat versi revisi baru terlebih dahulu.',
                {
                    statusCode: 400,
                    code: 'ITEM_LOCKED',
                }
            );
        }

        const hasContentJson = payload.content_json !== undefined;
        const nextTitle = payload.title ?? existing.title;
        let nextContentBody = payload.content_body ?? existing.content_body;
        let normalizedContentJson;

        if (hasContentJson) {
            if (existing.asset_type !== 'portfolio_html') {
                throw new AppError(
                    'Data terstruktur (content_json) hanya didukung untuk aset portofolio HTML',
                    {
                        statusCode: 400,
                        code: 'CONTENT_JSON_NOT_SUPPORTED',
                    }
                );
            }

            if (typeof portfolioRenderer !== 'function') {
                throw new AppError(
                    'Renderer portofolio terstruktur belum tersedia',
                    {
                        statusCode: 501,
                        code: 'PORTFOLIO_RENDERER_NOT_READY',
                    }
                );
            }

            normalizedContentJson = parsePortfolioContentJson(payload.content_json);
            const renderedHtml = portfolioRenderer(normalizedContentJson, {
                title: nextTitle,
            });

            if (typeof renderedHtml !== 'string' || renderedHtml.trim().length === 0) {
                throw new AppError(
                    'Gagal merender HTML portofolio dari data terstruktur',
                    {
                        statusCode: 500,
                        code: 'PORTFOLIO_RENDER_ERROR',
                    }
                );
            }

            nextContentBody = renderedHtml;
        }

        const mergedFields = {
            business_plan_id: existing.business_plan_id,
            asset_type: existing.asset_type,
            title: nextTitle,
            content_body: nextContentBody,
        };

        const nextHash = computeCanonicalHash(
            buildBusinessAssetHashPayload(mergedFields)
        );

        const updatePayload = {
            title: mergedFields.title,
            content_body: mergedFields.content_body,
            status: 'draft',
            content_hash: nextHash,
        };

        if (hasContentJson) {
            updatePayload.content_json = normalizedContentJson;
        }

        const { data: updatedAsset, error: updateErr } = await db
            .from('business_assets')
            .update(updatePayload)
            .eq('id', assetId)
            .eq('user_id', userId)
            .select('*')
            .single();

        if (updateErr) {
            throw new AppError('Gagal menyimpan perubahan aset bisnis', {
                statusCode: 500,
                code: 'ASSET_UPDATE_ERROR',
                details: updateErr.message,
            });
        }

        return updatedAsset;
    }

    async function listAssetVersions(userId, assetId) {
        const anchorAsset = await getAssetById(userId, assetId);

        const { data: versions, error } = await db
            .from('business_assets')
            .select('*')
            .eq('user_id', userId)
            .eq('business_plan_id', anchorAsset.business_plan_id)
            .eq('asset_type', anchorAsset.asset_type)
            .order('version_number', { ascending: false });

        if (error) {
            throw new AppError('Gagal mengambil riwayat versi aset bisnis', {
                statusCode: 500,
                code: 'ASSET_VERSIONS_FETCH_ERROR',
                details: error.message,
            });
        }

        return versions ?? [];
    }

    async function createAssetRevision(userId, assetId, { markSourceStatus } = {}) {
        const sourceAsset = await getAssetById(userId, assetId);

        const { data: existingVersions, error: verErr } = await db
            .from('business_assets')
            .select('id, version_number')
            .eq('user_id', userId)
            .eq('business_plan_id', sourceAsset.business_plan_id)
            .eq('asset_type', sourceAsset.asset_type)
            .order('version_number', { ascending: false });

        if (verErr) {
            throw new AppError('Gagal memeriksa nomor versi aset bisnis', {
                statusCode: 500,
                code: 'ASSET_VERSION_CHECK_ERROR',
                details: verErr.message,
            });
        }

        const highestVersion =
            existingVersions && existingVersions.length > 0
                ? existingVersions[0].version_number
                : sourceAsset.version_number;
        const nextVersionNumber = highestVersion + 1;

        const { error: deactivateErr } = await db
            .from('business_assets')
            .update({ is_current_version: false })
            .eq('user_id', userId)
            .eq('business_plan_id', sourceAsset.business_plan_id)
            .eq('asset_type', sourceAsset.asset_type);

        if (deactivateErr) {
            throw new AppError('Gagal memperbarui penanda versi aktif aset sebelumnya', {
                statusCode: 500,
                code: 'ASSET_DEACTIVATE_VERSION_ERROR',
                details: deactivateErr.message,
            });
        }

        if (markSourceStatus) {
            const markResult = await db
                .from('business_assets')
                .update({
                    status: markSourceStatus,
                    is_current_version: false,
                })
                .eq('id', sourceAsset.id)
                .eq('user_id', userId);

            if (markResult?.error) {
                throw new AppError('Gagal memperbarui status versi aset asal', {
                    statusCode: 500,
                    code: 'ASSET_SOURCE_STATUS_UPDATE_ERROR',
                    details: markResult.error.message,
                });
            }
        }

        const nextTitle = bumpTrailingVersionInTitle(
            sourceAsset.title,
            nextVersionNumber
        );

        const nextHash = computeCanonicalHash(
            buildBusinessAssetHashPayload({
                business_plan_id: sourceAsset.business_plan_id,
                asset_type: sourceAsset.asset_type,
                title: nextTitle,
                content_body: sourceAsset.content_body,
            })
        );

        const insertPayload = {
            business_plan_id: sourceAsset.business_plan_id,
            user_id: userId,
            asset_type: sourceAsset.asset_type,
            title: nextTitle,
            version_number: nextVersionNumber,
            is_current_version: true,
            status: 'draft',
            content_body: sourceAsset.content_body,
            file_url: null,
            content_hash: nextHash,
        };

        if (sourceAsset.content_json !== undefined) {
            insertPayload.content_json =
                sourceAsset.content_json === null
                    ? null
                    : structuredClone(sourceAsset.content_json);
        }

        const { data: createdAsset, error: createErr } = await db
            .from('business_assets')
            .insert(insertPayload)
            .select('*')
            .single();

        if (createErr) {
            throw new AppError('Gagal membuat versi revisi aset bisnis', {
                statusCode: 500,
                code: 'ASSET_REVISION_CREATE_ERROR',
                details: createErr.message,
            });
        }

        return {
            previous_version_id: sourceAsset.id,
            new_version: createdAsset,
        };
    }

    async function getPublishedPortfolioById(assetId) {
        const { data: asset, error } = await db
            .from('business_assets')
            .select('id, title, asset_type, status, version_number, content_body, file_url, updated_at')
            .eq('id', assetId)
            .eq('asset_type', 'portfolio_html')
            .eq('status', 'published')
            .maybeSingle();

        if (error) {
            throw new AppError('Gagal mengambil halaman portofolio publik', {
                statusCode: 500,
                code: 'PUBLIC_PORTFOLIO_FETCH_ERROR',
                details: error.message,
            });
        }

        if (!asset) {
            throw new AppError(
                'Halaman portofolio publik tidak ditemukan atau belum dipublikasikan',
                {
                    statusCode: 404,
                    code: 'PUBLISHED_PORTFOLIO_NOT_FOUND',
                }
            );
        }

        return asset;
    }

    async function getPublishedPortfolioBySlug(slug) {
        const { data: asset, error } = await db
            .from('business_assets')
            .select('id, title, asset_type, status, version_number, content_body, file_url, updated_at')
            .eq('public_slug', slug)
            .eq('asset_type', 'portfolio_html')
            .eq('status', 'published')
            .maybeSingle();

        if (error) {
            throw new AppError('Gagal mengambil halaman portofolio publik', {
                statusCode: 500,
                code: 'PUBLIC_PORTFOLIO_FETCH_ERROR',
                details: error.message,
            });
        }

        if (!asset) {
            throw new AppError(
                'Halaman portofolio publik tidak ditemukan atau belum dipublikasikan',
                {
                    statusCode: 404,
                    code: 'PUBLISHED_PORTFOLIO_NOT_FOUND',
                }
            );
        }

        return asset;
    }

    async function getAssetDownloadUrl(userId, assetId) {
        const asset = await getAssetById(userId, assetId);

        if (!EXPORTABLE_ASSET_TYPES.has(asset.asset_type)) {
            throw new AppError(
                'Jenis aset ini tidak mendukung unduhan berkas.',
                {
                    statusCode: 400,
                    code: 'UNSUPPORTED_EXPORT_ASSET_TYPE',
                }
            );
        }

        let storagePath = normalizeSafePrivatePath(asset.file_url, userId);

        if (!storagePath) {
            const { data: latestExportAction, error: actionErr } = await db
                .from('external_actions')
                .select('id, exported_file_url, executed_at')
                .eq('user_id', userId)
                .eq('business_asset_id', asset.id)
                .eq('action_type', 'export_file')
                .eq('execution_status', 'success')
                .not('exported_file_url', 'is', null)
                .order('executed_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (actionErr) {
                throw new AppError('Gagal memeriksa riwayat ekspor berkas aset', {
                    statusCode: 500,
                    code: 'ASSET_EXPORT_LOOKUP_ERROR',
                    details: actionErr.message,
                });
            }

            storagePath = normalizeSafePrivatePath(
                latestExportAction?.exported_file_url,
                userId
            );
        }

        if (!storagePath) {
            throw new AppError(
                'Berkas ekspor untuk aset ini belum tersedia. Silakan ekspor aset terlebih dahulu melalui halaman Persetujuan.',
                {
                    statusCode: 404,
                    code: 'EXPORTED_FILE_NOT_FOUND',
                }
            );
        }

        const format = detectExportFormat(storagePath, asset.asset_type);
        const filename = buildExportFilename({
            format,
            assetType: asset.asset_type,
            versionNumber: asset.version_number,
        });
        const signedInfo = await storageSvc.createPrivateSignedUrl(
            storagePath,
            undefined,
            { download: filename }
        );

        return {
            asset_id: asset.id,
            title: asset.title,
            asset_type: asset.asset_type,
            version_number: asset.version_number,
            format,
            filename,
            bucket: signedInfo.bucket,
            storage_path: signedInfo.path,
            signed_url: signedInfo.signedUrl,
            expires_in_seconds: signedInfo.expiresInSeconds,
        };
    }

    return {
        listUserAssets,
        getAssetById,
        updateAsset,
        listAssetVersions,
        createAssetRevision,
        getPublishedPortfolioById,
        getPublishedPortfolioBySlug,
        getAssetDownloadUrl,
    };
}

export const assetService = createAssetService();