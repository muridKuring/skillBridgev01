import { asyncHandler } from '../utils/asyncHandler.js';
import { assetService } from '../services/assetService.js';

export function createAssetController({ assetSvc = assetService } = {}) {
    const listAssets = asyncHandler(async (req, res) => {
        const query = req.validated?.query ?? req.query ?? {};
        const assets = await assetSvc.listUserAssets(req.user.id, {
            businessPlanId: query.business_plan_id,
            currentOnly: query.current_only ?? true,
        });

        res.status(200).json({
            success: true,
            data: assets,
            message: 'Daftar aset bisnis berhasil diambil',
        });
    });

    const getAssetDetail = asyncHandler(async (req, res) => {
        const { assetId } = req.validated?.params ?? req.params;
        const asset = await assetSvc.getAssetById(req.user.id, assetId);

        res.status(200).json({
            success: true,
            data: asset,
            message: 'Detail aset bisnis berhasil diambil',
        });
    });

    const updateAssetDetail = asyncHandler(async (req, res) => {
        const { assetId } = req.validated?.params ?? req.params;
        const body = req.validated?.body ?? req.body;
        const updated = await assetSvc.updateAsset(req.user.id, assetId, body);

        res.status(200).json({
            success: true,
            data: updated,
            message: 'Draf aset bisnis berhasil diperbarui dan content_hash disinkronkan',
        });
    });

    const getAssetVersions = asyncHandler(async (req, res) => {
        const { assetId } = req.validated?.params ?? req.params;
        const versions = await assetSvc.listAssetVersions(req.user.id, assetId);

        res.status(200).json({
            success: true,
            data: versions,
            message: 'Riwayat versi aset bisnis berhasil diambil',
        });
    });

    const getAssetDownloadUrlHandler = asyncHandler(async (req, res) => {
        const { assetId } = req.validated?.params ?? req.params;
        const download = await assetSvc.getAssetDownloadUrl(req.user.id, assetId);

        // Mencegah browser mengembalikan Signed URL lama yang sudah kedaluwarsa lewat cache/304
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json({
            success: true,
            data: download,
            message: 'Tautan unduhan sementara berhasil dibuat',
        });
    });

    const createAssetRevisionHandler = asyncHandler(async (req, res) => {
        const { assetId } = req.validated?.params ?? req.params;
        const revision = await assetSvc.createAssetRevision(req.user.id, assetId);

        res.status(201).json({
            success: true,
            data: revision,
            message: 'Versi revisi baru aset bisnis berhasil dibuat',
        });
    });

    return {
        listAssets,
        getAssetDetail,
        updateAssetDetail,
        getAssetVersions,
        getAssetDownloadUrlHandler,
        createAssetRevisionHandler,
    };
}

export const {
    listAssets,
    getAssetDetail,
    updateAssetDetail,
    getAssetVersions,
    getAssetDownloadUrlHandler,
    createAssetRevisionHandler,
} = createAssetController();