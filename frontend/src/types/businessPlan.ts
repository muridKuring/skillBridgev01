export type WorkflowItemStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'revision_requested'
  | 'rejected'
  | 'finalized'
  | 'published';

/** Diprefiks "Plan" agar tidak bentrok dengan ConfidenceLevel dari src/types/skill.ts. */
export type PlanConfidenceLevel = 'high' | 'medium' | 'low';

export type ToolChipStatus = 'idle' | 'running' | 'success' | 'error';

/**
 * Keputusan 3B:
 * Status yang dikunci di antarmuka agar integritas Approval Guard & audit trail
 * tetap terjaga. Untuk mengubah isi, user diarahkan membuat versi revisi baru.
 */
export const LOCKED_PLAN_UI_STATUSES: ReadonlySet<WorkflowItemStatus> = new Set([
  'pending_approval',
  'approved',
  'finalized',
  'published',
]);

export function isPlanLockedInUi(status: WorkflowItemStatus): boolean {
  return LOCKED_PLAN_UI_STATUSES.has(status);
}

/** Baris tabel plan_checklist_items */
export interface ChecklistItemDTO {
  id: string;
  business_plan_id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
  updated_at?: string;
}

/** Baris tabel service_packages */
export interface ServicePackageDTO {
  id: string;
  business_plan_id: string;
  tier_name: string;
  deliverables: string[];
  estimated_hours: number;
  price_amount: number;
  currency: string;
  is_estimate: boolean;
  simulated_clients_per_month: number;
  simulated_monthly_income: number;
  created_at?: string;
  updated_at?: string;
}

/** Baris induk tabel business_plans (tanpa child rows, mis. dari GET /api/plans) */
export interface BusinessPlanRecord {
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
}

/** Detail lengkap rencana bisnis (GET /api/plans/:planId & versi) */
export interface BusinessPlanDTO extends BusinessPlanRecord {
  checklist_items: ChecklistItemDTO[];
  service_packages: ServicePackageDTO[];
}

export type PlanVersionDTO = BusinessPlanDTO;

export interface CreatePlanRevisionResponse {
  previous_version_id: string;
  new_version: BusinessPlanDTO;
}

/** Input partial untuk PATCH /api/plans/:planId */
export interface UpdatePlanChecklistItemInput {
  title: string;
  is_completed?: boolean;
  sort_order?: number;
}

export interface UpdatePlanPackageInput {
  tier_name: string;
  deliverables: string[];
  estimated_hours: number;
  price_amount: number;
  currency?: string;
  is_estimate?: boolean;
  simulated_clients_per_month?: number;
  simulated_monthly_income?: number;
}

export interface UpdatePlanPayload {
  service_description?: string;
  target_client?: string;
  scope_of_work?: string;
  assumptions_and_estimates?: string[];
  checklist_items?: UpdatePlanChecklistItemInput[];
  service_packages?: UpdatePlanPackageInput[];
}

/** Input/output PATCH /api/plans/:planId/checklist/:itemId */
export interface UpdateChecklistItemPayload {
  title?: string;
  is_completed?: boolean;
}

export interface UpdateChecklistItemResponse {
  item: ChecklistItemDTO;
  business_plan_id: string;
  content_hash: string;
}

/** Input/output POST /api/plans/simulate-pricing */
export interface SimulatePricingPayload {
  weekly_available_hours: number;
  monthly_income_target: number;
  currency: string;
  packages?: Array<{
    tier_name: string;
    estimated_hours: number;
    complexity_multiplier?: number;
  }>;
}

export interface SimulatedPackageResult {
  tier_name: string;
  estimated_hours: number;
  multiplier_applied: number;
  recommended_price: number;
  currency: string;
  is_estimate: boolean;
  simulated_clients_per_month: number;
  simulated_monthly_income: number;
}

export interface PricingSimulationResult {
  weekly_available_hours: number;
  monthly_available_hours: number;
  monthly_income_target: number;
  effective_hourly_rate: number;
  currency: string; 
  is_estimate: boolean;
  packages: SimulatedPackageResult[];
}

export type PlanLoadStatus = 'ready' | 'no-analysis' | 'no-idea' | 'no-plan';

export type PlanLoadResult =
  | {
      status: 'ready';
      plan: BusinessPlanDTO;
      opportunityTitle: string;
      selectedOpportunityTitle: string | null;
      hasOtherOpportunityPlan: boolean;
      weeklyAvailableHours: number;
      incomeTarget: number;
      pendingApprovals: number;
    }
  | {
      status: 'no-analysis';
      pendingApprovals: number;
    }
  | {
      status: 'no-idea';
      pendingApprovals: number;
    }
  | {
      status: 'no-plan';
      selectedOpportunityTitle: string | null;
      pendingApprovals: number;
    };

/* -------------------------------------------------------------------------- */
/* Kompatibilitas sementara untuk src/data/businessPlanData.ts (Tahap 7)      */
/* -------------------------------------------------------------------------- */
/** @deprecated Akan dihapus bersama businessPlanData.ts saat pembersihan Tahap 7. */
export type TierId = 'hemat' | 'standar' | 'premium';

/** @deprecated Gunakan ServicePackageDTO. */
export interface PricingTier {
  id: TierId;
  name: string;
  price: number;
  desc: string;
}

/** @deprecated Gunakan ChecklistItemDTO. */
export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

/** @deprecated Gunakan BusinessPlanDTO. */
export interface BusinessPlan {
  title: string;
  version: number;
  target: string;
  scope: string;
  tiers: PricingTier[];
  selectedTier: TierId;
  checklist: ChecklistItem[];
  hoursPerWeek: number;
  clientsPerMonth: number;
}

/** @deprecated Kompatibilitas sementara untuk assetService.ts hingga Tahap 5. */
export type LegacyPlanLoadResult =
  | { status: 'ready'; plan: BusinessPlan; incomeTarget: number }
  | { status: 'no-analysis' }
  | { status: 'no-idea' };