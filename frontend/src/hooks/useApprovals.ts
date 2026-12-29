import { useContext } from 'react';
import { ApprovalStateContext } from '../context/ApprovalStateContext';
import type { ApprovalNotificationItem } from '../types/approval';

const EMPTY_NOTIFICATIONS: ApprovalNotificationItem[] = [];

/** Seluruh data dan aksi approval. Harus dipakai di dalam <ApprovalProvider>. */
export function useApprovals() {
  const ctx = useContext(ApprovalStateContext);
  if (!ctx) throw new Error('useApprovals harus dipakai di dalam <ApprovalProvider>.');
  return ctx;
}

/** Total item yang butuh aksi user (Menunggu Keputusan + Siap Dieksekusi). */
export function usePendingApprovals() {
  return useContext(ApprovalStateContext)?.pendingCount ?? 0;
}

/** Daftar notifikasi riil untuk lonceng Topbar. Mengembalikan [] jika provider belum terpasang. */
export function useApprovalNotifications() {
  return useContext(ApprovalStateContext)?.notifications ?? EMPTY_NOTIFICATIONS;
}