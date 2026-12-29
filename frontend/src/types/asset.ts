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
* Status yang tidak boleh diajukan ulang langsung:
* - approved/finalized/published: agar status/tautan publik tidak tertimpa ke pending_approval
* - revision_requested: wajib direvisi dulu (dengan AI atau edit manual) sebelum diajukan ulang
*/
export const ASSET_SUBMIT_LOCKED_STATUSES: ReadonlySet<AssetStatus> = new Set([
  'revision_requested',
  'approved',
  'finalized',
  'published',
]);

/** Status yang boleh disalin menjadi draf versi baru secara manual (createRevision). */
export const ASSET_MANUAL_REVISION_STATUSES: ReadonlySet<AssetStatus> = new Set([
  'approved',
  'finalized',
  'published',
]);

/** Status yang diizinkan backend (agentWorkflowService) untuk alur Revisi dengan AI (F1). */
export const ASSET_AI_REVISION_STATUSES: ReadonlySet<AssetStatus> = new Set([
  'revision_requested',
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

/** Tombol sekunder Salin Draf Manual (hanya untuk approved, finalized, published). */
export function canCreateAssetRevision(status: AssetStatus): boolean {
  return ASSET_MANUAL_REVISION_STATUSES.has(status);
}

/** Tombol utama Revisi dengan AI (selaras dengan ALLOWED_REVISION_STATUSES backend). */
export function canReviseAssetWithAi(status: AssetStatus): boolean {
  return ASSET_AI_REVISION_STATUSES.has(status);
}

/**
 * Pemeriksaan izin pengajuan persetujuan per aksi:
 * - revision_requested selalu dikunci (wajib revisi terlebih dahulu)
 * - portfolio_html mendukung Ekspor HTML dan Publikasi secara independen (Opsi C)
 * - aset lainnya mengikuti ASSET_SUBMIT_LOCKED_STATUSES
 */
export function canSubmitAssetAction(
  asset: Pick<BusinessAssetDTO, 'asset_type' | 'status'>,
  actionType: AssetApprovalActionType,
): boolean {
  if (asset.status === 'revision_requested') return false;
  if (
    asset.asset_type === 'portfolio_html' &&
    (actionType === 'export_asset_file' || actionType === 'publish_portfolio')
  ) {
    return true;
  }
  return !isAssetSubmitLocked(asset.status);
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
  content_json?: PortfolioContentJson | null;
}

export type AssetVersionDTO = BusinessAssetDTO;

/** Input partial untuk PATCH /api/assets/:assetId */
export interface UpdateAssetPayload {
  title?: string;
  content_body?: string;
  content_json?: PortfolioContentJson;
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
  filename?: string;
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
    
export interface LatestAssetRevisionNote {
  approvalRequestId: string;
  revisionNotes: string;
  decidedAt: string | null;
}

export interface PortfolioContact {
  label: string;
  url: string;
}

export interface PortfolioProject {
  title: string;
  role: string;
  year: string;
  image: string;
  link: string;
  description: string;
}

export interface PortfolioService {
  name: string;
  detail: string;
  price: string;
}

export interface PortfolioContentJson {
  name: string;
  role: string;
  photo: string;
  email: string;
  headline: string;
  about: string;
  contacts: PortfolioContact[];
  projects: PortfolioProject[];
  services: PortfolioService[];
  skills: string[];
}
