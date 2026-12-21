import type { WorkflowItemStatus } from './businessPlan';

export type BusinessAssetType = 'portfolio_html' | 'proposal_pdf' | 'pitch_draft';

export type AssetStatus = WorkflowItemStatus;

export type AssetApprovalActionType =
  | 'finalize_version'
  | 'export_asset_file'
  | 'publish_portfolio'
  | 'send_pitch_email';

/**
 * Keputusan 3A:
 * Status yang dikunci dari edit langsung di UI agar content_hash pengajuan aktif
 * tidak ikut berubah. Untuk mengedit, arahkan user membuat versi revisi baru.
 */
export const ASSET_EDIT_LOCKED_STATUSES: ReadonlySet<AssetStatus> = new Set([
  'pending_approval',
  'approved',
  'finalized',
  'published',
]);

/**
 * Status yang tidak boleh diajukan ulang tanpa membuat versi revisi baru,
 * karena POST /api/approvals backend akan menimpa status target ke pending_approval
 * (berisiko mematikan URL viewer publik jika aset sudah published).
 */
export const ASSET_SUBMIT_LOCKED_STATUSES: ReadonlySet<AssetStatus> = new Set([
  'approved',
  'finalized',
  'published',
]);

export function isAssetEditLocked(status: AssetStatus): boolean {
  return ASSET_EDIT_LOCKED_STATUSES.has(status);
}

export function isAssetSubmitLocked(status: AssetStatus): boolean {
  return ASSET_SUBMIT_LOCKED_STATUSES.has(status);
}

/** Baris tabel business_assets */
export interface BusinessAssetDTO {
  id: string;
  business_plan_id: string;
  user_id: string;
  asset_type: BusinessAssetType;
  title: string;
  version_number: number;
  is_current_version: boolean;
  status: AssetStatus;
  content_body: string;
  file_url: string | null;
  content_hash: string;
  created_at: string;
  updated_at: string;
}

export type AssetVersionDTO = BusinessAssetDTO;

/** Input partial untuk PATCH /api/assets/:assetId */
export interface UpdateAssetPayload {
  title?: string;
  content_body?: string;
}

export interface CreateAssetRevisionResponse {
  previous_version_id: string;
  new_version: BusinessAssetDTO;
}

/** Respons GET /api/assets/:assetId/download-url */
export interface AssetDownloadUrlDTO {
  asset_id: string;
  title: string;
  asset_type: BusinessAssetType;
  version_number: number;
  format: 'pdf' | 'html';
  bucket: string;
  storage_path: string;
  signed_url: string;
  expires_in_seconds: number;
}

/** Baris tabel approval_requests (khusus konteks pengajuan dari halaman Pratinjau Aset) */
export interface AssetApprovalRequestDTO {
  id: string;
  user_id: string;
  target_entity_type: 'business_plan' | 'business_asset';
  target_entity_id: string;
  approval_level: number;
  action_type: AssetApprovalActionType;
  payload_snapshot: Record<string, unknown>;
  payload_hash: string;
  decision: 'pending' | 'approved' | 'rejected' | 'revision_requested';
  revision_notes?: string | null;
  decided_by_user_id?: string | null;
  decided_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface SubmitAssetApprovalMetadata {
  recipient_email?: string;
  recipient_name?: string;
  email_subject?: string;
  export_format?: 'pdf' | 'html';
}

export interface SubmitAssetApprovalPayload {
  target_entity_type: 'business_asset';
  target_entity_id: string;
  action_type: Exclude<AssetApprovalActionType, 'finalize_version'>;
  action_metadata?: SubmitAssetApprovalMetadata;
}

/** Peta assetId -> daftar action_type yang masih pending */
export type PendingAssetApprovalMap = Record<string, AssetApprovalActionType[]>;

export type AssetContextStatus = 'ready' | 'no-plan' | 'no-assets';

export type AssetContextResult =
  | {
      status: 'ready';
      businessPlanId: string;
      activePlanVersion: number;
      assetsPlanId: string;
      assetsPlanVersion: number | null;
      isFromPreviousPlanVersion: boolean;
      opportunityTitle: string;
      assets: BusinessAssetDTO[];
      pendingApprovalsByAsset: PendingAssetApprovalMap;
      pendingApprovalsCount: number;
    }
  | {
      status: 'no-plan';
      pendingApprovalsCount: number;
    }
  | {
      status: 'no-assets';
      businessPlanId: string;
      opportunityTitle: string;
      pendingApprovalsCount: number;
    };

/* -------------------------------------------------------------------------- */
/* Kompatibilitas sementara untuk modul Tahap 6 (approval) & komponen lama    */
/* -------------------------------------------------------------------------- */
/** @deprecated Akan dihapus bersama pembersihan Tahap 6/7. */
export type AssetKind = 'portfolio' | 'proposal' | 'pitch';

/** @deprecated Gunakan BusinessAssetDTO. */
export interface PortfolioAsset {
  kind: 'portfolio';
  version: number;
  name: string;
  tagline: string;
  projects: string;
}

/** @deprecated Gunakan BusinessAssetDTO. */
export interface ProposalAsset {
  kind: 'proposal';
  version: number;
  title: string;
  summary: string;
}

/** @deprecated Gunakan BusinessAssetDTO. */
export interface PitchAsset {
  kind: 'pitch';
  version: number;
  to: string;
  subject: string;
  message: string;
}

/** @deprecated Gunakan BusinessAssetDTO. */
export type Asset = PortfolioAsset | ProposalAsset | PitchAsset;

/** @deprecated Akan dihapus bersama approvalService mock di Tahap 6. */
export interface AssetBundle {
  portfolio: PortfolioAsset;
  proposal: ProposalAsset;
  pitch: PitchAsset;
}

/** @deprecated Akan dihapus bersama approvalService mock di Tahap 6. */
export interface AssetRequest {
  kind: AssetKind;
  version: number;
  requestedAt: string;
}

/** @deprecated Akan dihapus bersama approvalService mock di Tahap 6. */
export type AssetRequests = Partial<Record<AssetKind, AssetRequest>>;

/** @deprecated Gunakan AssetStatus. */
export type RequestStatus = 'none' | 'pending' | 'stale';

/** @deprecated Gunakan AssetContextResult. */
export type AssetLoadResult =
  | { status: 'ready'; assets: AssetBundle; requests: AssetRequests }
  | { status: 'no-plan' };