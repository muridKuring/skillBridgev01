import type { IconName } from '../components/ui/Icons';
import type {
    ApprovalDecisionStatus,
    ApprovalTargetEntityType,
    ApprovalTier,
    ExternalActionDTO,
} from './approval';
import type { AssetApprovalActionType, BusinessAssetDTO } from './asset';
import type {
    ChecklistItemDTO,
    PlanConfidenceLevel,
    ServicePackageDTO,
    WorkflowItemStatus,
} from './businessPlan';

export interface Stat {
    value: number | null;
    label: string;
    icon: IconName;
    color: string;
    to: string;
}

export type WorkflowStageKey =
    | 'skill_profile'
    | 'skill_analysis'
    | 'opportunity_selection'
    | 'business_planning'
    | 'asset_generation'
    | 'external_execution'
    | 'completed';

export interface WorkflowProgressDTO {
    has_profile: boolean;
    has_skills: boolean;
    has_skill_analysis: boolean;
    has_selected_opportunity: boolean;
    has_business_plan: boolean;
    has_business_assets: boolean;
    has_completed_external_action: boolean;
    completed_steps: number;
    total_steps: number;
    completion_percentage: number;
    current_stage: WorkflowStageKey;
}

export interface DashboardProfileSummary {
    id: string;
    goal_statement: string | null;
    weekly_available_hours: number | null;
    income_target: number | null;
    skills_count: number;
}

export interface DashboardCounts {
    skills: number;
    skill_analyses: number;
    opportunities: number;
    business_plans_current: number;
    business_plans_total_versions: number;
    business_assets_current: number;
    business_assets_total_versions: number;
    pending_approvals: number;
    completed_external_actions: number;
}

export interface DashboardSkillAnalysisSummary {
    id: string;
    skill_profile_id: string | null;
    rationale: string | null;
    confidence_level: PlanConfidenceLevel | null;
    created_at: string;
}

export interface DashboardOpportunity {
    id: string;
    skill_analysis_id: string | null;
    title: string;
    target_client: string | null;
    client_problem?: string | null;
    fit_reason?: string | null;
    confidence_level: PlanConfidenceLevel | null;
    is_selected: boolean;
    created_at: string;
    updated_at?: string;
}

export interface DashboardPlanSummary {
    id: string;
    opportunity_id: string;
    version_number: number;
    is_current_version: boolean;
    status: WorkflowItemStatus;
    service_description: string;
    target_client: string;
    confidence_level: PlanConfidenceLevel;
    updated_at: string;
    created_at: string;
}

export interface DashboardAssetSummary {
    id: string;
    business_plan_id: string;
    asset_type: BusinessAssetDTO['asset_type'];
    title: string;
    version_number: number;
    is_current_version: boolean;
    status: WorkflowItemStatus;
    file_url: string | null;
    updated_at: string;
    created_at: string;
}

export interface DashboardSummaryResponse {
    profile_summary: DashboardProfileSummary | null;
    workflow_progress: WorkflowProgressDTO;
    counts: DashboardCounts;
    latest: {
        skill_analysis: DashboardSkillAnalysisSummary | null;
        selected_opportunity: DashboardOpportunity | null;
        current_business_plan: DashboardPlanSummary | null;
        current_business_assets: DashboardAssetSummary[];
        recent_external_actions: ExternalActionDTO[];
    };
}

export interface SavedSkillAnalysisDTO {
    id: string;
    skill_profile_id: string | null;
    rationale: string | null;
    strength_summary?: string | null;
    market_fit_summary?: string | null;
    confidence_level: PlanConfidenceLevel | null;
    created_at: string;
}

export interface SavedBusinessPlanDTO {
    id: string;
    opportunity_id: string;
    user_id: string;
    version_number: number;
    is_current_version: boolean;
    status: WorkflowItemStatus;
    service_description: string;
    target_client: string;
    scope_of_work: string;
    assumptions_and_estimates: string[];
    rationale: string;
    confidence_level: PlanConfidenceLevel;
    content_hash: string;
    created_at: string;
    updated_at: string;
    /** Nama relasi langsung dari GET /api/dashboard/saved-projects. */
    plan_checklist_items: ChecklistItemDTO[];
    service_packages: ServicePackageDTO[];
}

export interface SavedApprovalHistoryDTO {
    id: string;
    target_entity_type: ApprovalTargetEntityType;
    target_entity_id: string;
    approval_level: ApprovalTier;
    action_type: AssetApprovalActionType;
    payload_hash: string;
    decision: ApprovalDecisionStatus;
    revision_notes: string | null;
    decided_by_user_id: string | null;
    decided_at: string | null;
    created_at: string;
}

export interface SavedProjectsResponse {
    filters: {
        include_all_versions: boolean;
        limit: number;
    };
    skill_analyses: SavedSkillAnalysisDTO[];
    opportunities: DashboardOpportunity[];
    business_plans: SavedBusinessPlanDTO[];
    business_assets: BusinessAssetDTO[];
    approval_history: SavedApprovalHistoryDTO[];
    external_actions: ExternalActionDTO[];
}