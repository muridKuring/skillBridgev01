import { createContext } from 'react';
import type { Approval, ApprovalDecision, EmailQuota, ExecutionResult } from '../types/approval';
import type { AssetBundle } from '../types/asset';
import type { ActionResult } from '../types/skill';

export interface ApprovalContextType {
  loading: boolean;
  error: boolean;
  approvals: Approval[];
  assets: AssetBundle | null;
  results: ExecutionResult[];
  quota: EmailQuota;
  /** Jumlah permintaan yang menunggu keputusan. Dipakai badge sidebar, header, dan dashboard. */
  pendingCount: number;
  /** Keputusan yang sedang diproses (satu per satu) */
  busy: { id: string; decision: ApprovalDecision } | null;
  decide: (approval: Approval, decision: ApprovalDecision, note: string) => Promise<ActionResult>;
  /** Muat ulang dari awal (menampilkan loading) */
  reload: () => void;
}

export const ApprovalStateContext = createContext<ApprovalContextType | undefined>(undefined);