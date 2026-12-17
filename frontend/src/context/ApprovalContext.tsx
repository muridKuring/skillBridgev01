import { useEffect, useRef, useState, type ReactNode } from 'react';
import { APPROVALS_CHANGED_EVENT } from '../data/approvalsData';
import { approvalService } from '../services/approvalService';
import type { Approval, ApprovalData, ApprovalDecision } from '../types/approval';
import type { ActionResult } from '../types/skill';
import { ApprovalStateContext, type ApprovalContextType } from './ApprovalStateContext';
import { useAuth } from './useAuth';

const EMPTY_QUOTA = { sent: 0, limit: 5 };

const successMessage = (a: Approval, d: ApprovalDecision) => {
  if (d === 'approve') return a.tier === 3 ? 'Email pitch disetujui dan dikirim.' : `${a.short} disetujui. Aksi dijalankan.`;
  if (d === 'revise') return 'Catatan revisimu dikirim ke agen.';
  return `${a.short} ditolak.`;
};

/** Memegang data approval untuk seluruh area aplikasi. Pasang tepat di dalam <AuthProvider>. */
export function ApprovalProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const isDemo = !!user?.isDemo;
  const ownerName = user?.fullName ?? 'Pengguna';

  const [snapshot, setSnapshot] = useState<{ uid: string; data: ApprovalData } | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<ApprovalContextType['busy']>(null);
  const loadedFor = useRef<string | null>(null);

  // Data milik user yang sedang login saja
  const data = userId && snapshot?.uid === userId ? snapshot.data : null;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    approvalService
      .load(userId, isDemo, ownerName)
      .then((d) => {
        if (!alive) return;
        loadedFor.current = userId;
        setSnapshot({ uid: userId, data: d });
        setError(false);
      })
      .catch(() => {
        // Gagal saat memuat ulang diam-diam: pertahankan data lama
        if (alive && loadedFor.current !== userId) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [userId, isDemo, ownerName, version]);

  // Halaman lain (mis. Asset Preview) mengubah permintaan -> muat ulang diam-diam
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    const onApprovalChanged = (event: Event) => {
      const changedUserId = (event as CustomEvent<{ userId?: string }>).detail?.userId;
      if (!changedUserId || changedUserId === userId) bump();
    };
    window.addEventListener(APPROVALS_CHANGED_EVENT, onApprovalChanged as EventListener);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(APPROVALS_CHANGED_EVENT, onApprovalChanged as EventListener);
      window.removeEventListener('storage', bump);
    };
  }, [userId]);

  const reload = () => {
    loadedFor.current = null;
    setSnapshot(null);
    setError(false);
    setVersion((v) => v + 1);
  };

  const decide = async (approval: Approval, decision: ApprovalDecision, note: string): Promise<ActionResult> => {
    if (!userId) return { ok: false, message: 'Kamu perlu masuk dulu.' };
    if (busy) return { ok: false, message: 'Masih memproses keputusan sebelumnya.' };
    setBusy({ id: approval.id, decision });
    try {
      const { result, quota } = await approvalService.decide(userId, approval, decision, note);
      setSnapshot((s) =>
        s && s.uid === userId
          ? {
              uid: s.uid,
              data: {
                ...s.data,
                approvals: s.data.approvals.filter((a) => a.id !== approval.id),
                results: [result, ...s.data.results],
                quota,
              },
            }
          : s,
      );
      return { ok: true, message: successMessage(approval, decision) };
    } catch (e) {
      return {
        ok: false,
        message:
          e instanceof Error && e.message === 'QUOTA'
            ? 'Batas email harian sudah tercapai. Coba lagi besok.'
            : 'Gagal memproses keputusan. Coba lagi.',
      };
    } finally {
      setBusy(null);
    }
  };

  const value: ApprovalContextType = {
    loading: !!userId && data === null && !error,
    error,
    approvals: data?.approvals ?? [],
    assets: data?.assets ?? null,
    results: data?.results ?? [],
    quota: data?.quota ?? EMPTY_QUOTA,
    pendingCount: data?.approvals.length ?? 0,
    busy,
    decide,
    reload,
  };

  return <ApprovalStateContext.Provider value={value}>{children}</ApprovalStateContext.Provider>;
}