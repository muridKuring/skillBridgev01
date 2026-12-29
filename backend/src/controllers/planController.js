import { asyncHandler } from '../utils/asyncHandler.js';
import { planService } from '../services/planService.js';

export const listPlans = asyncHandler(async (req, res) => {
    const query = req.validated?.query ?? req.query ?? {};
    const plans = await planService.listUserPlans(req.user.id, {
        currentOnly: query.current_only ?? true,
    });

    res.status(200).json({
        success: true,
        data: plans,
        message: 'Daftar rencana bisnis berhasil diambil',
    });
});

export const getPlanDetail = asyncHandler(async (req, res) => {
    const { planId } = req.validated?.params ?? req.params;
    const plan = await planService.getPlanById(req.user.id, planId);

    res.status(200).json({
        success: true,
        data: plan,
        message: 'Detail rencana bisnis berhasil diambil',
    });
});

export const updatePlanDetail = asyncHandler(async (req, res) => {
    const { planId } = req.validated?.params ?? req.params;
    const body = req.validated?.body ?? req.body;
    const updated = await planService.updatePlan(req.user.id, planId, body);

    res.status(200).json({
        success: true,
        data: updated,
        message: 'Draf rencana bisnis berhasil diperbarui dan content_hash disinkronkan',
    });
});

export const patchChecklistItem = asyncHandler(async (req, res) => {
    const { planId, itemId } = req.validated?.params ?? req.params;
    const body = req.validated?.body ?? req.body;
    const result = await planService.updateChecklistItem(
        req.user.id,
        planId,
        itemId,
        body
    );

    res.status(200).json({
        success: true,
        data: result,
        message: 'Item checklist berhasil diperbarui',
    });
});

export const simulateServicePricing = asyncHandler(async (req, res) => {
    const body = req.validated?.body ?? req.body;
    const simulation = planService.simulatePricing(body);

    res.status(200).json({
        success: true,
        data: simulation,
        message: 'Simulasi harga paket layanan berhasil dihitung',
    });
});

export const getPlanVersions = asyncHandler(async (req, res) => {
    const { planId } = req.validated?.params ?? req.params;
    const versions = await planService.listPlanVersions(req.user.id, planId);

    res.status(200).json({
        success: true,
        data: versions,
        message: 'Riwayat versi rencana bisnis berhasil diambil',
    });
});

export const createPlanRevisionHandler = asyncHandler(async (req, res) => {
    const { planId } = req.validated?.params ?? req.params;
    const revision = await planService.createPlanRevision(req.user.id, planId);

    res.status(201).json({
        success: true,
        data: revision,
        message: 'Versi revisi baru rencana bisnis berhasil dibuat',
    });
});