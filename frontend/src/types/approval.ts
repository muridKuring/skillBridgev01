import type { ToolName } from '../constants/toolNames';
import type { AssetBundle, AssetKind } from './asset';

export type ApprovalTier = 2 | 3;
export type ApprovalDecision = 'approve' | 'revise' | 'reject';

export interface Approval {
  /** Sama dengan jenis aset: satu permintaan aktif per aset */
  id: AssetKind;
  kind: AssetKind;
  tier: ApprovalTier;
  title: string;
  short: string;
  detail: string;
  tool: ToolName;
  assetVersion: number;
  requestedAt: string; // ISO
}

export interface ExecutionResult {
  id: string;
  title: string;
  tool: string;
  note: string;
  outcome: string;
  tone: 'yellow' | 'red' | 'blue';
  at?: string; // ISO; kosong untuk aksi otomatis Tingkat 1
}

export interface EmailQuota {
  sent: number;
  limit: number;
}

export interface ApprovalData {
  approvals: Approval[];
  assets: AssetBundle | null;
  results: ExecutionResult[];
  quota: EmailQuota;
}