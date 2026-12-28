import { asyncHandler } from '../utils/asyncHandler.js';
import { agentWorkflowService } from '../services/agentWorkflowService.js';

export const selectOpportunity = asyncHandler(async (req, res) => {
    const { opportunityId } = req.validated?.params ?? req.params;
    const selected = await agentWorkflowService.selectOpportunity(
        req.user.id,
        opportunityId
    );

    res.status(200).json({
        success: true,
        data: selected,
        message: 'Peluang berhasil dipilih untuk tahap perencanaan bisnis',
    });
});

export const runSkillOpportunityWorkflowHandler = asyncHandler(async (req, res) => {
    const body = req.validated?.body ?? req.body ?? {};
    const result = await agentWorkflowService.triggerSkillAndOpportunity(
        req.user.id,
        { userGoalNote: body.user_goal_note }
    );

    res.status(200).json({
        success: true,
        data: result,
        message: 'Analisis skill dan riset peluang selesai dijalankan oleh AI Agent',
    });
});

export const runBusinessPlanningWorkflowHandler = asyncHandler(async (req, res) => {
    const body = req.validated?.body ?? req.body ?? {};
    const result = await agentWorkflowService.triggerBusinessPlanning(
        req.user.id,
        {
            opportunityId: body.opportunity_id,
            customNotes: body.custom_notes,
        }
    );

    res.status(200).json({
        success: true,
        data: result,
        message: 'Draf rencana bisnis dan paket layanan berhasil disusun oleh AI Agent',
    });
});

export const runAssetGenerationWorkflowHandler = asyncHandler(async (req, res) => {
    const body = req.validated?.body ?? req.body ?? {};
    const result = await agentWorkflowService.triggerAssetGeneration(
        req.user.id,
        {
            businessPlanId: body.business_plan_id,
            customNotes: body.custom_notes,
        }
    );

    res.status(200).json({
        success: true,
        data: result,
        message: 'Draf aset bisnis berhasil dibuat dan siap ditinjau di Approval Center',
    });
});

export const runAssetRevisionWorkflowHandler = asyncHandler(async (req, res) => {
    const body = req.validated?.body ?? req.body ?? {};
    const result = await agentWorkflowService.triggerAssetRevision(
        req.user.id,
        {
            assetId: body.asset_id,
            revisionNotes: body.revision_notes,
        }
    );

    res.status(200).json({
        success: true,
        data: result,
        message: 'Versi revisi aset bisnis berhasil dibuat oleh AI Agent dan disimpan sebagai draf baru',
    });
});
