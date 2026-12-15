import { asyncHandler } from '../utils/asyncHandler.js';
import { assetService } from '../services/assetService.js';

export const listAssets = asyncHandler(async (req, res) => {
    const query = req.validated?.query ?? req.query ?? {};
    const assets = await assetService.listUserAssets(req.user.id, {
        businessPlanId: query.business_plan_id,
        currentOnly: query.current_only ?? true,
    });

    res.status(200).json({
        success: true,
        data: assets,
        message: 'Daftar aset bisnis berhasil diambil',
    });
});

export const getAssetDetail = asyncHandler(async (req, res) => {
    const { assetId } = req.validated?.params ?? req.params;
    const asset = await assetService.getAssetById(req.user.id, assetId);

    res.status(200).json({
        success: true,
        data: asset,
        message: 'Detail aset bisnis berhasil diambil',
    });
});

export const updateAssetDetail = asyncHandler(async (req, res) => {
    const { assetId } = req.validated?.params ?? req.params;
    const body = req.validated?.body ?? req.body;
    const updated = await assetService.updateAsset(req.user.id, assetId, body);

    res.status(200).json({
        success: true,
        data: updated,
        message: 'Draf aset bisnis berhasil diperbarui dan content_hash disinkronkan',
    });
});

export const getAssetVersions = asyncHandler(async (req, res) => {
    const { assetId } = req.validated?.params ?? req.params;
    const versions = await assetService.listAssetVersions(req.user.id, assetId);

    res.status(200).json({
        success: true,
        data: versions,
        message: 'Riwayat versi aset bisnis berhasil diambil',
    });
});

export const createAssetRevisionHandler = asyncHandler(async (req, res) => {
    const { assetId } = req.validated?.params ?? req.params;
    const revision = await assetService.createAssetRevision(req.user.id, assetId);

    res.status(201).json({
        success: true,
        data: revision,
        message: 'Versi revisi baru aset bisnis berhasil dibuat',
    });
});