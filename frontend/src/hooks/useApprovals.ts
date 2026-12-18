import { useContext } from 'react';
import { ApprovalStateContext } from '../context/ApprovalStateContext';

/** Seluruh data dan aksi approval. Harus dipakai di dalam <ApprovalProvider>. */
export function useApprovals() {
  const ctx = useContext(ApprovalStateContext);
  if (!ctx) throw new Error('useApprovals harus dipakai di dalam <ApprovalProvider>.');
  return ctx;
}

/** Hanya jumlah yang menunggu. Mengembalikan 0 (tanpa error) jika provider belum terpasang. */
export function usePendingApprovals() {
  return useContext(ApprovalStateContext)?.pendingCount ?? 0;
}