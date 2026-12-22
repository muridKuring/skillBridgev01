import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  APPROVAL_ACTION_LABELS,
  formatLabel,
} from '../constants/labels';
import { APPROVALS_CHANGED_EVENT } from '../data/approvalsData';
import { api } from '../services/api';
import {
  approvalService,
  getApprovalTargetLabel,
} from '../services/approvalService';
import { assetService } from '../services/assetService';
import {
  executionService,
  resolvePublicPortfolioUrl,
} from '../services/executionService';
import type {
  ApprovalData,
  ApprovalDecisionAction,
  ApprovalItem,
  ApprovalNotificationItem,
  EmailQuota,
  RevisionNotice,
  SendPitchOverrides,
} from '../types/approval';
import {
  ApprovalStateContext,
  type ApprovalBusyState,
  type DecideActionResult,
  type ExecuteActionResult,
} from './ApprovalStateContext';
import { useAuth } from './useAuth';

const DEFAULT_DAILY_EMAIL_LIMIT = 5;
const EMPTY_ITEMS: ApprovalItem[] = [];
const EMPTY_NOTIFICATIONS: ApprovalNotificationItem[] = [];
const EMPTY_QUOTA: EmailQuota = { sent: 0, limit: DEFAULT_DAILY_EMAIL_LIMIT };

function extractDailyEmailLimit(payload: unknown): number | null {
  if (!payload || typeof payload !== 'object') return null;

  const direct =
    'daily_email_limit' in payload
      ? (payload as { daily_email_limit?: unknown }).daily_email_limit
      : 'user' in payload &&
          payload.user &&
          typeof payload.user === 'object' &&
          'daily_email_limit' in payload.user
        ? (payload.user as { daily_email_limit?: unknown }).daily_email_limit
        : undefined;

  const parsed = Number(direct);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function getDecisionSuccessMessage(
  item: ApprovalItem,
  decision: ApprovalDecisionAction,
  revision?: RevisionNotice,
): string {
  const targetLabel = getApprovalTargetLabel(item.request);
  if (decision === 'approved') {
    return item.request.action_type === 'finalize_version'
      ? `${targetLabel} disetujui dan resmi difinalisasi.`
      : `${targetLabel} disetujui. Lanjutkan eksekusi di bagian "Siap Dieksekusi".`;
  }
  if (decision === 'revision_requested') {
    return revision
      ? `Permintaan revisi dicatat. Versi baru v${revision.newVersionNumber} siap diedit.`
      : `Permintaan revisi untuk ${targetLabel} berhasil dicatat.`;
  }
  return `Pengajuan untuk ${targetLabel} ditolak.`;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim().length > 0
    ? error.message
    : fallback;
}

/** Memegang state persetujuan & eksekusi untuk seluruh aplikasi. Pasang di dalam <AuthProvider>. */
export function ApprovalProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;

  const [snapshot, setSnapshot] = useState<{ uid: string; data: ApprovalData } | null>(
    null,
  );
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<ApprovalBusyState>(null);

  const loadedForRef = useRef<string | null>(null);
  const emailLimitRef = useRef<{ uid: string; limit: number } | null>(null);

  const data = userId && snapshot?.uid === userId ? snapshot.data : null;

  useEffect(() => {
    if (!userId) return;
    let alive = true;

    const load = async () => {
      let dailyLimit =
        emailLimitRef.current?.uid === userId
          ? emailLimitRef.current.limit
          : null;

      if (dailyLimit === null) {
        try {
          const me = await api.get<unknown>('/auth/me');
          dailyLimit = extractDailyEmailLimit(me) ?? DEFAULT_DAILY_EMAIL_LIMIT;
        } catch {
          dailyLimit = DEFAULT_DAILY_EMAIL_LIMIT;
        }
        emailLimitRef.current = { uid: userId, limit: dailyLimit };
      }

      const nextData = await approvalService.loadApprovalCenter(dailyLimit);
      if (!alive) return;
      loadedForRef.current = userId;
      setSnapshot({ uid: userId, data: nextData });
      setError(false);
    };

    void load().catch(() => {
      // Pertahankan data lama bila gagal saat silent reload
      if (alive && loadedForRef.current !== userId) {
        setError(true);
      }
    });

    return () => {
      alive = false;
    };
  }, [userId, version]);

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    const onApprovalChanged = (event: Event) => {
      const changedUserId = (event as CustomEvent<{ userId?: string }>).detail
        ?.userId;
      if (!changedUserId || changedUserId === userId) {
        bump();
      }
    };

    window.addEventListener(
      APPROVALS_CHANGED_EVENT,
      onApprovalChanged as EventListener,
    );
    return () => {
      window.removeEventListener(
        APPROVALS_CHANGED_EVENT,
        onApprovalChanged as EventListener,
      );
    };
  }, [userId]);

  const reload = useCallback(() => {
    loadedForRef.current = null;
    emailLimitRef.current = null;
    setSnapshot(null);
    setError(false);
    setVersion((v) => v + 1);
  }, []);

  const decide = useCallback(
    async (
      item: ApprovalItem,
      decision: ApprovalDecisionAction,
      note: string,
    ): Promise<DecideActionResult> => {
      if (!userId) return { ok: false, message: 'Kamu perlu masuk dulu.' };
      if (busy) {
        return { ok: false, message: 'Masih memproses tindakan sebelumnya.' };
      }

      setBusy({ id: item.request.id, kind: decision });
      try {
        const response = await approvalService.decideApproval(item.request.id, {
          decision,
          ...(note.trim() ? { revision_notes: note.trim() } : {}),
        });

        let revision: RevisionNotice | undefined;
        if (decision === 'revision_requested' && response.revision?.new_version) {
          const isPlan = item.request.target_entity_type === 'business_plan';
          revision = {
            approvalId: item.request.id,
            entityType: item.request.target_entity_type,
            newVersionNumber: response.revision.new_version.version_number,
            targetRoute: isPlan ? '/business-plan' : '/asset-preview',
            title: getApprovalTargetLabel(item.request),
          };
        }

        return {
          ok: true,
          message: getDecisionSuccessMessage(item, decision, revision),
          revision,
        };
      } catch (err) {
        setVersion((v) => v + 1);
        return {
          ok: false,
          message: getErrorMessage(
            err,
            'Gagal memproses keputusan. Silakan coba lagi.',
          ),
        };
      } finally {
        setBusy(null);
      }
    },
    [busy, userId],
  );

  const execute = useCallback(
    async (
      item: ApprovalItem,
      overrides?: SendPitchOverrides,
    ): Promise<ExecuteActionResult> => {
      if (!userId) return { ok: false, message: 'Kamu perlu masuk dulu.' };
      if (busy) {
        return { ok: false, message: 'Masih memproses tindakan sebelumnya.' };
      }

      const { id, action_type, payload_snapshot, target_entity_id } = item.request;
      setBusy({ id, kind: 'execute' });

      try {
        if (action_type === 'export_asset_file') {
          const result = await executionService.exportAsset(id);
          const title =
            payload_snapshot.entity_type === 'business_asset'
              ? payload_snapshot.title
              : 'Berkas Aset';
          return {
            ok: true,
            message: `Berkas ${result.download.format.toUpperCase()} berhasil diekspor dan siap diunduh.`,
            download: {
              url: result.download.signed_url,
              format: result.download.format,
              title,
            },
          };
        }

        if (action_type === 'publish_portfolio') {
          const result = await executionService.publishPortfolio(id);
          const publishedUrl = resolvePublicPortfolioUrl(
            result.published?.public_url ?? result.external_action.published_url,
            target_entity_id,
          );
          return {
            ok: true,
            message: 'Portofolio berhasil dipublikasikan ke URL publik.',
            publishedUrl,
          };
        }

        if (action_type === 'send_pitch_email') {
          const result = await executionService.sendPitchEmail(id, overrides);
          const deliveryNote = result.delivery.is_demo_redirected
            ? ` (Mode Demo: dialihkan ke ${result.delivery.recipient_email})`
            : result.delivery.sandbox_simulated
              ? ' (simulasi sandbox)'
              : '';
          return {
            ok: true,
            message: `Email penawaran berhasil dikirim${deliveryNote}.`,
          };
        }

        return {
          ok: false,
          message: `Aksi ${formatLabel(APPROVAL_ACTION_LABELS, action_type)} tidak memerlukan eksekusi eksternal.`,
        };
      } catch (err) {
        // Segarkan state agar baris external_actions berstatus 'failed' langsung tampil
        setVersion((v) => v + 1);
        return {
          ok: false,
          message: getErrorMessage(
            err,
            'Gagal menjalankan eksekusi aksi. Silakan coba lagi.',
          ),
        };
      } finally {
        setBusy(null);
      }
    },
    [busy, userId],
  );

  const downloadExport = useCallback(
    async (
      assetId: string,
      title: string,
      fallbackFormat: 'pdf' | 'html',
    ): Promise<ExecuteActionResult> => {
      if (!userId) return { ok: false, message: 'Kamu perlu masuk dulu.' };
      if (busy) {
        return { ok: false, message: 'Masih memproses tindakan sebelumnya.' };
      }

      setBusy({ id: assetId, kind: 'download' });
      try {
        const dl = await assetService.getDownloadUrl(assetId);
        return {
          ok: true,
          message: `Tautan unduhan ${dl.format.toUpperCase()} segar siap dibuka.`,
          download: {
            url: dl.signed_url,
            format: dl.format || fallbackFormat,
            title: dl.title || title,
          },
        };
      } catch (err) {
        return {
          ok: false,
          message: getErrorMessage(
            err,
            'Gagal membuat tautan unduhan berkas. Silakan coba lagi.',
          ),
        };
      } finally {
        setBusy(null);
      }
    },
    [busy, userId],
  );

  const pendingDecisionItems = data?.pendingDecisionItems ?? EMPTY_ITEMS;
  const readyToExecuteItems = data?.readyToExecuteItems ?? EMPTY_ITEMS;
  const historyItems = data?.historyItems ?? EMPTY_ITEMS;

  return (
    <ApprovalStateContext.Provider
      value={{
        loading: !!userId && data === null && !error,
        error,
        items: data?.items ?? EMPTY_ITEMS,
        pendingDecisionItems,
        readyToExecuteItems,
        historyItems,
        quota: data?.quota ?? EMPTY_QUOTA,
        notifications: data?.notifications ?? EMPTY_NOTIFICATIONS,
        pendingCount: pendingDecisionItems.length + readyToExecuteItems.length,
        busy,
        decide,
        execute,
        downloadExport,
        reload,
      }}
    >
      {children}
    </ApprovalStateContext.Provider>
  );
}