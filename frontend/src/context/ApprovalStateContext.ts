import { createContext } from 'react';
import type {
  ApprovalDecisionAction,
  ApprovalItem,
  ApprovalNotificationItem,
  EmailQuota,
  RevisionNotice,
  SendPitchOverrides,
} from '../types/approval';
import type { ActionResult } from '../types/skill';

export type ApprovalBusyState = {
  id: string;
  kind: ApprovalDecisionAction | 'execute' | 'download';
} | null;

export interface DecideActionResult extends ActionResult {
  revision?: RevisionNotice;
}

export interface ExecuteActionResult extends ActionResult {
  download?: {
    url: string;
    format: 'pdf' | 'html';
    title: string;
    filename?: string;
  };
  publishedUrl?: string | null;
}

export interface ApprovalContextType {
  loading: boolean;
  error: boolean;
  items: ApprovalItem[];
  pendingDecisionItems: ApprovalItem[];
  readyToExecuteItems: ApprovalItem[];
  historyItems: ApprovalItem[];
  quota: EmailQuota;
  notifications: ApprovalNotificationItem[];
  /** Total item yang membutuhkan aksi user (Menunggu Keputusan + Siap Dieksekusi). */
  pendingCount: number;
  /** Satu aksi aktif pada satu waktu agar tidak terjadi race condition atau klik ganda. */
  busy: ApprovalBusyState;
  decide: (
    item: ApprovalItem,
    decision: ApprovalDecisionAction,
    note: string,
  ) => Promise<DecideActionResult>;
  execute: (
    item: ApprovalItem,
    overrides?: SendPitchOverrides,
  ) => Promise<ExecuteActionResult>;
  downloadExport: (
    assetId: string,
    title: string,
    fallbackFormat: 'pdf' | 'html',
  ) => Promise<ExecuteActionResult>;
  /** Muat ulang penuh (menampilkan skeleton loading). */
  reload: () => void;
}

export const ApprovalStateContext = createContext<ApprovalContextType | undefined>(
  undefined,
);