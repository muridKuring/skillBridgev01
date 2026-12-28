import {
    runSkillAndOpportunityWorkflow,
    runBusinessPlanningWorkflow,
    runAssetGenerationWorkflow,
    runAssetRevisionWorkflow,
} from '@skillbridge/ai-agent';
import { supabaseAdmin } from '../config/supabase.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { createProfileService } from './profileService.js';
import { createAssetService } from './assetService.js';
import { createSupabaseActivityLogger } from './activityLogService.js';
import { createSupabaseToolContext } from './agentToolAdapter.js';

const ALLOWED_REVISION_STATUSES = new Set([
    'revision_requested',
    'approved',
    'finalized',
    'published',
]);

function validateProfileForWorkflow(profile) {
    const issues = [];
    const goal =
        typeof profile.goal_statement === 'string'
            ? profile.goal_statement.trim()
            : '';
    if (goal.length < 10) {
        issues.push('tujuan utama minimal 10 karakter');
    } else if (goal.length > 1000) {
        issues.push('tujuan utama maksimal 1000 karakter');
    }

    const hours = Number(profile.weekly_available_hours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
        issues.push('waktu luang mingguan harus bilangan bulat 1–168 jam');
    }

    const rawIncome = profile.income_target;
    const income = Number(rawIncome);
    if (
        rawIncome === null ||
        rawIncome === undefined ||
        rawIncome === '' ||
        !Number.isFinite(income) ||
        income < 0
    ) {
        issues.push('target penghasilan tidak valid');
    }

    if (
        typeof profile.summary_notes === 'string' &&
        profile.summary_notes.trim().length > 2000
    ) {
        issues.push('catatan ringkas maksimal 2000 karakter');
    }

    const skills = Array.isArray(profile.skills) ? profile.skills : [];
    if (skills.length === 0) {
        issues.push('minimal 1 keahlian wajib ditambahkan');
    } else {
        const hasInvalidSkill = skills.some((skill) => {
            const name =
                typeof skill?.skill_name === 'string' ? skill.skill_name.trim() : '';
            const category =
                typeof skill?.category === 'string' ? skill.category.trim() : '';
            return !name || name.length > 150 || !category || category.length > 100;
        });
        if (hasInvalidSkill) {
            issues.push('pastikan setiap keahlian memiliki nama dan kategori yang valid');
        }
    }

    return issues;
}

export function createAgentWorkflowService({
    db = supabaseAdmin,
    apiKey = env.GEMINI_API_KEY,
    primaryModel = env.GEMINI_PRIMARY_MODEL,
    fallbackModel = env.GEMINI_FALLBACK_MODEL,
    tavilyApiKey = env.TAVILY_API_KEY,
    loggerFactory = createSupabaseActivityLogger,
    toolContextFactory = createSupabaseToolContext,
    skillOpportunityRunner = runSkillAndOpportunityWorkflow,
    businessPlanningRunner = runBusinessPlanningWorkflow,
    assetGenerationRunner = runAssetGenerationWorkflow,
    assetRevisionRunner = runAssetRevisionWorkflow,
    assetSvc = createAssetService({ db }),
} = {}) {
    const profileSvc = createProfileService({ db });
    const modelConfig = { primaryModel, fallbackModel };

    /**
    * Memilih 1 ide peluang dari hasil riset agen (F3).
    * Otomatis membatalkan pilihan peluang lain dalam analisis yang sama agar hanya 1 yang terpilih.
    */
    async function selectOpportunity(userId, opportunityId) {
        const { data: targetOpp, error: fetchErr } = await db
            .from('opportunities')
            .select('*')
            .eq('id', opportunityId)
            .eq('user_id', userId)
            .maybeSingle();

        if (fetchErr) {
            throw new AppError('Gagal mengambil data peluang', {
                statusCode: 500,
                code: 'OPPORTUNITY_FETCH_ERROR',
                details: fetchErr.message,
            });
        }

        if (!targetOpp) {
            throw new AppError('Peluang tidak ditemukan atau bukan milik Anda', {
                statusCode: 404,
                code: 'OPPORTUNITY_NOT_FOUND',
            });
        }

        // Reset seluruh peluang pada skill_analysis yang sama menjadi false terlebih dahulu
        await db
            .from('opportunities')
            .update({ is_selected: false })
            .eq('skill_analysis_id', targetOpp.skill_analysis_id)
            .eq('user_id', userId);

        const { data: selectedOpp, error: updateErr } = await db
            .from('opportunities')
            .update({ is_selected: true })
            .eq('id', opportunityId)
            .eq('user_id', userId)
            .select('*')
            .single();

        if (updateErr) {
            throw new AppError('Gagal menyimpan pilihan peluang', {
                statusCode: 500,
                code: 'OPPORTUNITY_SELECT_ERROR',
                details: updateErr.message,
            });
        }

        return selectedOpp;
    }

    /**
    * Menjalankan Workflow 1: Analisis Skill & Riset Peluang (F2 & F3).
    */
    async function triggerSkillAndOpportunity(userId, { userGoalNote } = {}) {
        const profile = await profileSvc.getSkillProfileWithSkills(userId);
        if (!profile) {
            throw new AppError(
                'Silakan lengkapi Skill Profile terlebih dahulu sebelum menjalankan AI Agent',
                {
                    statusCode: 400,
                    code: 'PROFILE_REQUIRED',
                }
            );
        }

        const profileIssues = validateProfileForWorkflow(profile);
        if (profileIssues.length > 0) {
            throw new AppError(
                `Profil Skill belum lengkap: ${profileIssues.join(', ')}.`,
                {
                    statusCode: 400,
                    code: 'PROFILE_INCOMPLETE',
                    details: profileIssues,
                }
            );
        }

        const logger = loggerFactory({
            userId,
            defaultModel: primaryModel,
        });

        const toolContext = toolContextFactory({
            userId,
            dbClient: db,
            tavilyApiKey,
        });

        const agentResult = await skillOpportunityRunner({
            toolContext,
            logger,
            apiKey,
            userGoalNote,
            config: modelConfig,
        });

        // Ambil hasil analisis terbaru dan daftar peluang yang baru dibuat dari database
        const { data: latestAnalysis } = await db
            .from('skill_analyses')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        let opportunities = [];
        if (latestAnalysis?.id) {
            const { data: opps } = await db
                .from('opportunities')
                .select('*')
                .eq('skill_analysis_id', latestAnalysis.id)
                .eq('user_id', userId)
                .order('created_at', { ascending: true });
            opportunities = opps ?? [];
        }

        return {
            agent: agentResult,
            skill_analysis: latestAnalysis ?? null,
            opportunities,
        };
    }

    /**
    * Menjalankan Workflow 2: Penyusunan Rencana Bisnis & Paket Harga (F4).
    */
    async function triggerBusinessPlanning(userId, { opportunityId, customNotes } = {}) {
        let opportunityQuery = db
        .from('opportunities')
        .select('*')
        .eq('user_id', userId);

        if (opportunityId) {
            opportunityQuery = opportunityQuery.eq('id', opportunityId);
        } else {
            opportunityQuery = opportunityQuery
                .eq('is_selected', true)
                .order('updated_at', { ascending: false })
                .limit(1);
        }

        const { data: selectedOpportunity, error: oppErr } =
            await opportunityQuery.maybeSingle();

        if (oppErr) {
            throw new AppError('Gagal mengambil data peluang terpilih', {
                statusCode: 500,
                code: 'OPPORTUNITY_FETCH_ERROR',
                details: oppErr.message,
            });
        }

        if (!selectedOpportunity) {
            throw new AppError(
                'Belum ada peluang yang dipilih. Silakan pilih 1 peluang terlebih dahulu sebelum menyusun rencana bisnis.',
                {
                statusCode: 400,
                code: 'OPPORTUNITY_NOT_SELECTED',
                }
            );
        }

        const profile = await profileSvc.getSkillProfileWithSkills(userId);

        const logger = loggerFactory({
            userId,
            defaultModel: primaryModel,
        });

        const toolContext = toolContextFactory({
            userId,
            dbClient: db,
            tavilyApiKey,
        });

        const agentResult = await businessPlanningRunner({
            selectedOpportunity,
            skillProfile: profile,
            toolContext,
            logger,
            apiKey,
            customNotes,
            config: modelConfig,
        });

        // Ambil rencana bisnis versi aktif terbaru beserta checklist & paket layanannya
        const { data: latestPlan } = await db
            .from('business_plans')
            .select('*')
            .eq('opportunity_id', selectedOpportunity.id)
            .eq('user_id', userId)
            .eq('is_current_version', true)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        let checklistItems = [];
        let servicePackages = [];

        if (latestPlan?.id) {
            const [{ data: checklists }, { data: packages }] = await Promise.all([
                db
                    .from('plan_checklist_items')
                    .select('*')
                    .eq('business_plan_id', latestPlan.id)
                    .order('sort_order', { ascending: true }),
                db
                    .from('service_packages')
                    .select('*')
                    .eq('business_plan_id', latestPlan.id)
                    .order('price_amount', { ascending: true }),
            ]);
            checklistItems = checklists ?? [];
            servicePackages = packages ?? [];
        }

        return {
            agent: agentResult,
            business_plan: latestPlan
                ? {
                    ...latestPlan,
                    checklist_items: checklistItems,
                    service_packages: servicePackages,
                }
                : null,
        };
    }

    /**
    * Menjalankan Workflow 3: Pembuatan Draf Aset Bisnis (F5) -> Berhenti di Gerbang HITL.
    */
    async function triggerAssetGeneration(userId, { businessPlanId, customNotes } = {}) {
        let planQuery = db
            .from('business_plans')
            .select('*')
            .eq('user_id', userId);

        if (businessPlanId) {
            planQuery = planQuery.eq('id', businessPlanId);
        } else {
            planQuery = planQuery
                .eq('is_current_version', true)
                .order('created_at', { ascending: false })
                .limit(1);
        }

        const { data: targetPlan, error: planErr } = await planQuery.maybeSingle();

        if (planErr) {
            throw new AppError('Gagal mengambil data rencana bisnis', {
                statusCode: 500,
                code: 'BUSINESS_PLAN_FETCH_ERROR',
                details: planErr.message,
            });
        }

        if (!targetPlan) {
            throw new AppError(
                'Rencana bisnis belum tersedia. Susun rencana bisnis terlebih dahulu sebelum membuat aset.',
                {
                statusCode: 400,
                code: 'BUSINESS_PLAN_REQUIRED',
                }
            );
        }

        const [{ data: checklists }, { data: packages }, profile] = await Promise.all([
            db
                .from('plan_checklist_items')
                .select('*')
                .eq('business_plan_id', targetPlan.id)
                .order('sort_order', { ascending: true }),
            db
                .from('service_packages')
                .select('*')
                .eq('business_plan_id', targetPlan.id)
                .order('price_amount', { ascending: true }),
            profileSvc.getSkillProfileWithSkills(userId),
        ]);

        const logger = loggerFactory({
            userId,
            businessPlanId: targetPlan.id,
            defaultModel: primaryModel,
        });

        const toolContext = toolContextFactory({
            userId,
            dbClient: db,
            tavilyApiKey,
        });

        const agentResult = await assetGenerationRunner({
            businessPlan: targetPlan,
            servicePackages: packages ?? [],
            checklistItems: checklists ?? [],
            skillProfile: profile,
            ownerName: profile?.owner_name ?? '',
            toolContext,
            logger,
            apiKey,
            customNotes,
            config: modelConfig,
        });

        const { data: assets } = await db
            .from('business_assets')
            .select('*')
            .eq('business_plan_id', targetPlan.id)
            .eq('user_id', userId)
            .eq('is_current_version', true)
            .order('created_at', { ascending: true });

        return {
            agent: agentResult,
            business_plan_id: targetPlan.id,
            assets: assets ?? [],
        };
    }

    /**
    * Menjalankan Workflow 4: Revisi 1 Aset Bisnis dengan AI (F1) -> Berhenti di Gerbang HITL.
    */
    async function triggerAssetRevision(userId, { assetId, revisionNotes }) {
        const sourceAsset = await assetSvc.getAssetById(userId, assetId);

        if (sourceAsset.is_current_version === false) {
            throw new AppError(
                'Aset yang dipilih bukan versi aktif terbaru. Silakan revisi versi terbaru dari aset ini.',
                {
                    statusCode: 409,
                    code: 'ASSET_VERSION_OUTDATED',
                }
            );
        }

        if (!ALLOWED_REVISION_STATUSES.has(sourceAsset.status)) {
            throw new AppError(
                `Revisi AI hanya dapat dijalankan untuk aset berstatus revision_requested, approved, finalized, atau published (status saat ini: "${sourceAsset.status}").`,
                {
                    statusCode: 400,
                    code: 'ASSET_REVISION_STATUS_INVALID',
                }
            );
        }

        if (
            typeof sourceAsset.content_body !== 'string' ||
            !sourceAsset.content_body.trim()
        ) {
            throw new AppError(
                'Konten aset sumber kosong sehingga tidak dapat direvisi oleh AI.',
                {
                    statusCode: 400,
                    code: 'ASSET_CONTENT_EMPTY',
                }
            );
        }

        const hasContentBody =
            typeof sourceAsset.content_body === 'string' &&
            sourceAsset.content_body.trim().length > 0;
        const hasContentJson =
            Boolean(sourceAsset.content_json) &&
            typeof sourceAsset.content_json === 'object' &&
            !Array.isArray(sourceAsset.content_json);

        if (!hasContentBody && !hasContentJson) {
            throw new AppError(
                'Konten aset sumber kosong sehingga tidak dapat direvisi oleh AI.',
                {
                    statusCode: 400,
                    code: 'ASSET_CONTENT_EMPTY',
                }
            );
        }

        const [
            { data: targetPlan, error: planErr },
            { data: checklists },
            { data: packages },
            profile,
        ] = await Promise.all([
            db
                .from('business_plans')
                .select('*')
                .eq('id', sourceAsset.business_plan_id)
                .eq('user_id', userId)
                .maybeSingle(),
            db
                .from('plan_checklist_items')
                .select('*')
                .eq('business_plan_id', sourceAsset.business_plan_id)
                .order('sort_order', { ascending: true }),
            db
                .from('service_packages')
                .select('*')
                .eq('business_plan_id', sourceAsset.business_plan_id)
                .order('price_amount', { ascending: true }),
            profileSvc.getSkillProfileWithSkills(userId),
        ]);

        if (planErr) {
            throw new AppError('Gagal mengambil data rencana bisnis acuan', {
                statusCode: 500,
                code: 'BUSINESS_PLAN_FETCH_ERROR',
                details: planErr.message,
            });
        }

        if (!targetPlan) {
            throw new AppError('Rencana bisnis acuan untuk aset ini tidak ditemukan', {
                statusCode: 404,
                code: 'BUSINESS_PLAN_NOT_FOUND',
            });
        }

        const logger = loggerFactory({
            userId,
            businessPlanId: targetPlan.id,
            defaultModel: primaryModel,
        });

        const toolContext = toolContextFactory({
            userId,
            dbClient: db,
            tavilyApiKey,
        });

        const agentResult = await assetRevisionRunner({
            sourceAsset,
            revisionNotes,
            businessPlan: targetPlan,
            servicePackages: packages ?? [],
            checklistItems: checklists ?? [],
            skillProfile: profile,
            ownerName: profile?.owner_name ?? '',
            toolContext,
            logger,
            apiKey,
            config: modelConfig,
        });

        // Pastikan AI benar-benar memanggil save_business_asset dan membuat versi baru
        const { data: latestAsset, error: latestAssetErr } = await db
            .from('business_assets')
            .select('*')
            .eq('business_plan_id', sourceAsset.business_plan_id)
            .eq('user_id', userId)
            .eq('asset_type', sourceAsset.asset_type)
            .eq('is_current_version', true)
            .order('version_number', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (latestAssetErr) {
            throw new AppError('Gagal memverifikasi versi baru aset hasil revisi', {
                statusCode: 500,
                code: 'ASSET_REVISION_VERIFY_ERROR',
                details: latestAssetErr.message,
            });
        }

        if (
            !latestAsset ||
            latestAsset.id === sourceAsset.id ||
            Number(latestAsset.version_number) <= Number(sourceAsset.version_number)
        ) {
            throw new AppError(
                'AI Agent selesai berjalan tetapi belum menyimpan versi revisi baru. Silakan coba lagi dengan catatan revisi yang lebih jelas.',
                {
                    statusCode: 502,
                    code: 'ASSET_REVISION_NOT_SAVED',
                }
            );
        }

        return {
            agent: agentResult,
            business_plan_id: targetPlan.id,
            previous_asset_id: sourceAsset.id,
            asset: latestAsset,
        };
    }

    return {
        selectOpportunity,
        triggerSkillAndOpportunity,
        triggerBusinessPlanning,
        triggerAssetGeneration,
        triggerAssetRevision,
    };
}

export const agentWorkflowService = createAgentWorkflowService();