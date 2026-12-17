import { TOOL, type ToolName } from '../constants/toolNames';
import type { ApprovalTier } from '../types/approval';
import type { AssetKind } from '../types/asset';

/** Batas email per hari. Nilai sebenarnya nanti dari kolom users.daily_email_limit di backend. */
export const DAILY_EMAIL_LIMIT = 5;

/** Waktu pengajuan contoh untuk permintaan awal akun demo */
export const DEMO_SEED_AT = '2026-12-10T09:12:00';

/** Urutan tampil: proposal, portofolio, lalu pitch */
export const APPROVAL_ORDER: AssetKind[] = ['proposal', 'portfolio', 'pitch'];

export const APPROVAL_META: Record<AssetKind, { tier: ApprovalTier; title: string; short: string; tool: ToolName }> = {
  proposal: { tier: 2, title: 'Ekspor Proposal PDF', short: 'Proposal PDF', tool: TOOL.EXPORT_ASSET_FILE },
  portfolio: { tier: 2, title: 'Ekspor Portofolio HTML', short: 'Portofolio HTML', tool: TOOL.EXPORT_ASSET_FILE },
  pitch: { tier: 3, title: 'Kirim Email Pitch (Tidak Bisa Ditarik)', short: 'Email pitch', tool: TOOL.SEND_PITCH_EMAIL },
};

/** Dikirim setiap permintaan approval berubah, agar ApprovalContext memuat ulang diam-diam */
export const APPROVALS_CHANGED_EVENT = 'sb:approvals-changed';