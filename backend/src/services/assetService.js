import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import {
    buildBusinessAssetHashPayload,
    computeCanonicalHash,
} from './agentToolAdapter.js';

const LOCKED_STATUSES = new Set(['finalized', 'published']);

export function createAssetService({ db = supabaseAdmin } = {}) {
    /**
    * Daftar aset bisnis milik user (bisa difilter berdasarkan businessPlanId).
    */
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

    /**
    * Mengambil 1 aset bisnis milik user.
    */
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

    /**
    * Memperbarui judul atau isi draf aset bisnis, menghitung ulang SHA-256 content_hash,
    * dan mereset status ke 'draft'.
    */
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

        const mergedFields = {
            business_plan_id: existing.business_plan_id,
            asset_type: existing.asset_type,
            title: payload.title ?? existing.title,
            content_body: payload.content_body ?? existing.content_body,
        };

        const nextHash = computeCanonicalHash(
            buildBusinessAssetHashPayload(mergedFields)
        );

        const { data: updatedAsset, error: updateErr } = await db
            .from('business_assets')
            .update({
                title: mergedFields.title,
                content_body: mergedFields.content_body,
                status: 'draft',
                content_hash: nextHash,
            })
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

    /**
    * Mengambil seluruh riwayat versi aset (vN .. v1) dengan business_plan_id dan asset_type yang sama.
    */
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

    /**
    * Clone-on-Revision untuk aset bisnis:
    * Menyalin judul dan konten ke versi baru (version_number + 1) berstatus 'draft',
    * mereset file_url ke null, dan menonaktifkan is_current_version pada versi lama.
    */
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

        // 1. Nonaktifkan is_current_version pada seluruh versi lama di lineage ini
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

        // 2. Jika dipicu oleh keputusan revision_requested di Approval Center, tandai status versi asal
        if (markSourceStatus) {
            await db
                .from('business_assets')
                .update({
                    status: markSourceStatus,
                    is_current_version: false,
                })
                .eq('id', sourceAsset.id)
                .eq('user_id', userId);
        }

        // 3. Hitung ulang SHA-256 content_hash kanonikal untuk versi baru
        const nextHash = computeCanonicalHash(
            buildBusinessAssetHashPayload({
                business_plan_id: sourceAsset.business_plan_id,
                asset_type: sourceAsset.asset_type,
                title: sourceAsset.title,
                content_body: sourceAsset.content_body,
            })
        );

        // 4. Sisipkan baris business_assets baru berstatus 'draft'
        const { data: createdAsset, error: createErr } = await db
            .from('business_assets')
            .insert({
                business_plan_id: sourceAsset.business_plan_id,
                user_id: userId,
                asset_type: sourceAsset.asset_type,
                title: sourceAsset.title,
                version_number: nextVersionNumber,
                is_current_version: true,
                status: 'draft',
                content_body: sourceAsset.content_body,
                file_url: null,
                content_hash: nextHash,
            })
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

    /**
    * Mengambil aset portofolio HTML berstatus 'published' untuk viewer publik.
    */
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

    return {
        listUserAssets,
        getAssetById,
        updateAsset,
        listAssetVersions,
        createAssetRevision,
        getPublishedPortfolioById,
    };
}

export const assetService = createAssetService();