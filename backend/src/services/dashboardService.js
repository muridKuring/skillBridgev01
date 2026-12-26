// backend/src/services/dashboardService.js
import { supabaseAdmin } from '../config/supabase.js';
import { profileService } from './profileService.js';
import { AppError } from '../utils/AppError.js';

/**
 * Helper murni untuk menghitung progres 6 tahapan Skill-to-Service Workflow.
 */
function calculateWorkflowProgress({
  profile,
  analyses,
  opportunities,
  businessPlans,
  businessAssets,
  externalActions,
}) {
  const hasProfile = Boolean(profile);
  const hasSkills = Array.isArray(profile?.skills) && profile.skills.length > 0;
  const hasSkillAnalysis = analyses.length > 0;
  const hasSelectedOpportunity = opportunities.some((item) => item.is_selected === true);
  const hasBusinessPlan = businessPlans.length > 0;
  const hasBusinessAssets = businessAssets.length > 0;
  const hasCompletedExternalAction = externalActions.some(
    (action) => action.execution_status === 'success'
  );

  const steps = [
    { key: 'skill_profile', completed: hasProfile && hasSkills },
    { key: 'skill_analysis', completed: hasSkillAnalysis },
    { key: 'opportunity_selection', completed: hasSelectedOpportunity },
    { key: 'business_planning', completed: hasBusinessPlan },
    { key: 'asset_generation', completed: hasBusinessAssets },
    { key: 'external_execution', completed: hasCompletedExternalAction },
  ];

  const completedSteps = steps.filter((step) => step.completed).length;
  const totalSteps = steps.length;
  const nextIncomplete = steps.find((step) => !step.completed);

  return {
    has_profile: hasProfile,
    has_skills: hasSkills,
    has_skill_analysis: hasSkillAnalysis,
    has_selected_opportunity: hasSelectedOpportunity,
    has_business_plan: hasBusinessPlan,
    has_business_assets: hasBusinessAssets,
    has_completed_external_action: hasCompletedExternalAction,
    completed_steps: completedSteps,
    total_steps: totalSteps,
    completion_percentage: Math.round((completedSteps / totalSteps) * 100),
    current_stage: nextIncomplete ? nextIncomplete.key : 'completed',
  };
}

/**
 * Menyaring peluang agar konsisten dengan analisis skill terbaru (selaras dengan halaman Peluang).
 * Peluang tanpa skill_analysis_id tetap disertakan agar data lama/mock minimal tidak hilang.
 */
function filterOpportunitiesForLatestAnalysis(analyses, opportunities) {
  const latestAnalysis = analyses[0] ?? null;
  if (!latestAnalysis) {
    return opportunities.filter((item) => !item.skill_analysis_id);
  }
  return opportunities.filter(
    (item) =>
      !item.skill_analysis_id ||
      item.skill_analysis_id === latestAnalysis.id
  );
}

export function createDashboardService({
  db = supabaseAdmin,
  profileSvc = profileService,
} = {}) {
  /**
   * Mengambil ringkasan Dashboard: profil, progres workflow, statistik hitungan, dan item terbaru.
   */
  async function getDashboardSummary(userId) {
    const [
      profile,
      analysesRes,
      opportunitiesRes,
      plansRes,
      assetsRes,
      approvalsRes,
      actionsRes,
    ] = await Promise.all([
      profileSvc.getSkillProfileWithSkills(userId),
      db
        .from('skill_analyses')
        .select('id, skill_profile_id, rationale, confidence_level, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      db
        .from('opportunities')
        .select(
          'id, skill_analysis_id, title, target_client, confidence_level, is_selected, created_at, updated_at'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      db
        .from('business_plans')
        .select(
          'id, opportunity_id, version_number, is_current_version, status, service_description, target_client, confidence_level, updated_at, created_at'
        )
        .eq('user_id', userId)
        .order('updated_at', { ascending: false }),
      db
        .from('business_assets')
        .select(
          'id, business_plan_id, asset_type, title, version_number, is_current_version, status, file_url, updated_at, created_at'
        )
        .eq('user_id', userId)
        .order('updated_at', { ascending: false }),
      db
        .from('approval_requests')
        .select(
          'id, target_entity_type, target_entity_id, approval_level, action_type, decision, decided_at, created_at'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      db
        .from('external_actions')
        .select(
          'id, approval_request_id, business_asset_id, action_type, is_demo_mode, published_url, exported_file_url, execution_status, executed_at, created_at'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
    ]);

    const failedResult = [
      analysesRes,
      opportunitiesRes,
      plansRes,
      assetsRes,
      approvalsRes,
      actionsRes,
    ].find((res) => res?.error);

    if (failedResult) {
      throw new AppError('Gagal memuat ringkasan data dashboard', {
        statusCode: 500,
        code: 'DASHBOARD_FETCH_ERROR',
      });
    }

    const analyses = analysesRes.data ?? [];
    const opportunities = opportunitiesRes.data ?? [];
    const businessPlans = plansRes.data ?? [];
    const businessAssets = assetsRes.data ?? [];
    const approvalRequests = approvalsRes.data ?? [];
    const externalActions = actionsRes.data ?? [];

    const currentPlans = businessPlans.filter((plan) => plan.is_current_version);
    const currentAssets = businessAssets.filter((asset) => asset.is_current_version);
    const currentOpportunities = filterOpportunitiesForLatestAnalysis(
      analyses,
      opportunities
    );
    const selectedOpportunity =
      currentOpportunities.find((opp) => opp.is_selected) ??
      opportunities.find((opp) => opp.is_selected) ??
      null;
    const pendingApprovals = approvalRequests.filter((req) => req.decision === 'pending');
    const successfulActions = externalActions.filter(
      (act) => act.execution_status === 'success'
    );

    const workflowProgress = calculateWorkflowProgress({
      profile,
      analyses,
      opportunities,
      businessPlans,
      businessAssets,
      externalActions,
    });

    return {
      profile_summary: profile
        ? {
            id: profile.id,
            goal_statement: profile.goal_statement,
            weekly_available_hours: profile.weekly_available_hours,
            income_target: profile.income_target,
            skills_count: profile.skills.length,
          }
        : null,
      workflow_progress: workflowProgress,
      counts: {
        skills: profile?.skills?.length ?? 0,
        skill_analyses: analyses.length,
        opportunities: currentOpportunities.length,
        business_plans_current: currentPlans.length,
        business_plans_total_versions: businessPlans.length,
        business_assets_current: currentAssets.length,
        business_assets_total_versions: businessAssets.length,
        pending_approvals: pendingApprovals.length,
        completed_external_actions: successfulActions.length,
      },
      latest: {
        skill_analysis: analyses[0] ?? null,
        selected_opportunity: selectedOpportunity,
        current_business_plan: currentPlans[0] ?? null,
        current_business_assets: currentAssets.slice(0, 5),
        recent_external_actions: externalActions.slice(0, 5),
      },
    };
  }

  /**
   * Mengambil seluruh artefak tersimpan untuk halaman Saved Projects & Audit Log (F10):
   * analisis, peluang, rencana bisnis (+ checklist & paket), aset bisnis, riwayat versi,
   * audit persetujuan, dan riwayat aksi eksternal.
   */
  async function getSavedProjects(
    userId,
    { includeAllVersions = true, limit = 50 } = {}
  ) {
    let plansQuery = db
      .from('business_plans')
      .select('*, plan_checklist_items(*), service_packages(*)')
      .eq('user_id', userId);

    if (!includeAllVersions) {
      plansQuery = plansQuery.eq('is_current_version', true);
    }
    plansQuery = plansQuery.order('version_number', { ascending: false });

    let assetsQuery = db
      .from('business_assets')
      .select('*')
      .eq('user_id', userId);

    if (!includeAllVersions) {
      assetsQuery = assetsQuery.eq('is_current_version', true);
    }
    assetsQuery = assetsQuery.order('version_number', { ascending: false });

    const [
      analysesRes,
      opportunitiesRes,
      plansRes,
      assetsRes,
      approvalsRes,
      actionsRes,
    ] = await Promise.all([
      db
        .from('skill_analyses')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      db
        .from('opportunities')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      plansQuery,
      assetsQuery,
      db
        .from('approval_requests')
        .select(
          'id, target_entity_type, target_entity_id, approval_level, action_type, payload_hash, decision, revision_notes, decided_by_user_id, decided_at, created_at'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit),
      db
        .from('external_actions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit),
    ]);

    const failedResult = [
      analysesRes,
      opportunitiesRes,
      plansRes,
      assetsRes,
      approvalsRes,
      actionsRes,
    ].find((res) => res?.error);

    if (failedResult) {
      throw new AppError('Gagal memuat daftar proyek tersimpan', {
        statusCode: 500,
        code: 'SAVED_PROJECTS_FETCH_ERROR',
      });
    }

    // Pastikan checklist items di dalam setiap business_plan selalu terurut rapi berdasarkan sort_order
    const businessPlans = (plansRes.data ?? []).map((plan) => ({
      ...plan,
      plan_checklist_items: Array.isArray(plan.plan_checklist_items)
        ? [...plan.plan_checklist_items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        : [],
      service_packages: Array.isArray(plan.service_packages)
        ? plan.service_packages
        : [],
    }));

    const analyses = analysesRes.data ?? [];
    const rawOpportunities = opportunitiesRes.data ?? [];
    const opportunities = includeAllVersions
      ? rawOpportunities
      : filterOpportunitiesForLatestAnalysis(analyses, rawOpportunities);

    return {
      filters: {
        include_all_versions: includeAllVersions,
        limit,
      },
      skill_analyses: analyses,
      opportunities,
      business_plans: businessPlans,
      business_assets: assetsRes.data ?? [],
      approval_history: approvalsRes.data ?? [],
      external_actions: actionsRes.data ?? [],
    };
  }

  return {
    getDashboardSummary,
    getSavedProjects,
  };
}

export const dashboardService = createDashboardService();
