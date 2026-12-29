import type { AssetApprovalActionType, BusinessAssetType } from './asset';
import type { WorkflowItemStatus } from './businessPlan';

export type ApprovalTier = 2 | 3;
export type ApprovalDecisionAction = 'approved' | 'rejected' | 'revision_requested';
export type ApprovalDecisionStatus = 'pending' | ApprovalDecisionAction;
export type ApprovalTargetEntityType = 'business_plan' | 'business_asset';
export type ExternalActionType = 'export_file' | 'publish_portfolio' | 'send_email';
export type ExecutionStatus = 'pending' | 'success' | 'failed';

export interface ApprovalActionMetadata {
  recipient_email?: string;
  recipient_name?: string;
  email_subject?: string;
  export_format?: 'pdf' | 'html';
}

export interface ApprovalChecklistSnapshotItem {
  id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
}

export interface ApprovalServicePackageSnapshotItem {
  id: string;
  tier_name: string;
  deliverables: string[];
  estimated_hours: number;
  price_amount: number;
  currency: string;
  is_estimate: boolean;
  simulated_clients_per_month: number;
  simulated_monthly_income: number;
}

export interface BusinessPlanApprovalSnapshot {
  entity_type: 'business_plan';
  id: string;
  opportunity_id: string;
  version_number: number;
  service_description: string;
  target_client: string;
  scope_of_work: string;
  assumptions_and_estimates: string[];
  checklist_items?: ApprovalChecklistSnapshotItem[];
  service_packages?: ApprovalServicePackageSnapshotItem[];
  confidence_level?: 'high' | 'medium' | 'low';
  action_metadata?: ApprovalActionMetadata;
}

export interface BusinessAssetApprovalSnapshot {
  entity_type: 'business_asset';
  id: string;
  business_plan_id: string;
  asset_type: BusinessAssetType;
  title: string;
  version_number: number;
  content_body: string;
  action_metadata?: ApprovalActionMetadata;
}

export type ApprovalPayloadSnapshot =
  | BusinessPlanApprovalSnapshot
  | BusinessAssetApprovalSnapshot;

export interface ApprovalIntegrity {
  is_hash_valid: boolean;
  target_exists: boolean;
  current_target_status: WorkflowItemStatus | null;
  is_current_version?: boolean | null;
}

/** Baris tabel approval_requests (dengan integrity opsional dari ?include_integrity=true). */
export interface ApprovalRequestDTO {
  id: string;
  user_id: string;
  target_entity_type: ApprovalTargetEntityType;
  target_entity_id: string;
  approval_level: ApprovalTier;
  action_type: AssetApprovalActionType;
  payload_snapshot: ApprovalPayloadSnapshot;
  payload_hash: string;
  decision: ApprovalDecisionStatus;
  revision_notes: string | null;
  decided_by_user_id: string | null;
  decided_at: string | null;
  created_at: string;
  integrity?: ApprovalIntegrity;
}

/** Baris tabel external_actions. */
export interface ExternalActionDTO {
  id: string;
  approval_request_id: string;
  user_id: string;
  business_asset_id: string | null;
  action_type: ExternalActionType;
  is_demo_mode: boolean;
  recipient_email: string | null;
  published_url: string | null;
  exported_file_url: string | null;
  execution_status: ExecutionStatus;
  error_message: string | null;
  executed_at: string | null;
  created_at: string;
  updated_at?: string | null;
}

/** Respons PATCH /api/approvals/:approvalId/decide. */
export interface DecideApprovalResponse {
  approval_request: ApprovalRequestDTO;
  target_status: WorkflowItemStatus;
  revision?: {
    previous_version_id: string;
    new_version: {
      id: string;
      version_number: number;
      status: WorkflowItemStatus;
      business_plan_id?: string;
      opportunity_id?: string;
    };
  };
}

export interface ExecuteExportResult {
  external_action: ExternalActionDTO;
  asset: {
    id: string;
    version_number: number;
    status: WorkflowItemStatus;
    file_url: string | null;
  };
  download: {
    format: 'pdf' | 'html';
    filename?: string;
    bucket: string;
    storage_path: string;
    signed_url: string;
    expires_in_seconds: number;
  };
}

export interface ExecutePublishResult {
  external_action: ExternalActionDTO;
  asset: {
    id: string;
    version_number: number;
    status: WorkflowItemStatus;
    file_url: string | null;
  };
  published: {
    bucket: string;
    storage_path: string;
    public_url: string;
  };
}

export interface ExecuteSendEmailResult {
  external_action: ExternalActionDTO;
  asset: {
    id: string;
    version_number: number;
    status: WorkflowItemStatus;
  };
  delivery: {
    provider: string;
    sandbox_simulated: boolean;
    message_id: string | null;
    recipient_email: string;
    original_recipient_email: string;
    is_demo_redirected: boolean;
    remaining_daily_quota: number;
  };
}

export interface EmailQuota {
  sent: number;
  limit: number;
}

export type ApprovalStage = 'awaiting_decision' | 'ready_to_execute' | 'history';

/** Model gabungan 1 pengajuan beserta catatan eksekusi terkait (1-ke-1 lewat approval_request_id). */
export interface ApprovalItem {
  request: ApprovalRequestDTO;
  execution: ExternalActionDTO | null;
  stage: ApprovalStage;
  /** true bila SHA-256 draf berubah setelah pengajuan dikirim atau target tidak lagi ditemukan. */
  isStale: boolean;
}

export interface ApprovalNotificationItem {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  to: string;
  tone: 'red' | 'yellow' | 'blue' | 'slate';
}

export interface ApprovalData {
  items: ApprovalItem[];
  pendingDecisionItems: ApprovalItem[];
  readyToExecuteItems: ApprovalItem[];
  historyItems: ApprovalItem[];
  quota: EmailQuota;
  notifications: ApprovalNotificationItem[];
}

export interface RevisionNotice {
  approvalId: string;
  entityType: ApprovalTargetEntityType;
  newVersionNumber: number;
  targetRoute: '/business-plan' | '/asset-preview';
  title: string;
}

export interface SendPitchOverrides {
  email_subject?: string;
}

/** Notice khusus F1 (Opsi B) setelah business_asset ditandai Perlu Revisi tanpa clone. */
export interface AssetAiRevisionNotice {
  approvalRequestId: string;
  assetId: string;
  assetTitle: string;
  assetType: BusinessAssetType;
  revisionNotes: string;
}

/** State navigasi lintas halaman menuju /ai-workspace untuk Revisi Aset dengan AI (F1). */
export interface AiWorkspaceRevisionState {
  mode: 'asset-revision';
  assetId: string;
  revisionNotes: string;
  source: 'approval_center' | 'asset_preview';
  approvalRequestId?: string;
  assetTitle?: string;
  assetType?: BusinessAssetType;
}