import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/useAuth';
import { ApiError } from '../services/api';
import { ApprovalStateContext } from '../context/ApprovalStateContext';
import { assetService } from '../services/assetService';
import { approvalService } from '../services/approvalService';
import type { ApprovalRequestDTO } from '../types/approval';
import {
  isAssetEditLocked,
  canSubmitAssetAction,
  type AssetApprovalActionType,
  type AssetContextResult,
  type AssetDownloadUrlDTO,
  type AssetVersionDTO,
  type BusinessAssetDTO,
  type LatestAssetRevisionNote,
  type SubmitAssetApprovalPayload,
  type UpdateAssetPayload,
  type PendingAssetApprovalMap,
} from '../types/asset';
import type { ActionResult } from '../types';

export type DownloadAssetResult =
  | { ok: true; message: string; download: AssetDownloadUrlDTO }
  | { ok: false; message: string };

export type CreateAssetRevisionResult =
  | { ok: true; message: string; newVersion: BusinessAssetDTO }
  | { ok: false; message: string };

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

const SUBMIT_SUCCESS_MESSAGES: Record<
  SubmitAssetApprovalPayload['action_type'],
  string
> = {
  export_asset_file:
    'Permintaan ekspor berkas diajukan. Buka Pusat Persetujuan untuk menyetujui dan menjalankan ekspor.',
  publish_portfolio:
    'Permintaan publikasi portofolio diajukan. Halaman baru terbuka untuk publik setelah kamu menyetujuinya.',
  send_pitch_email:
    'Permintaan kirim email pitch diajukan. Email baru terkirim setelah kamu menyetujuinya di Pusat Persetujuan.',
};

const EMPTY_PENDING_APPROVALS: PendingAssetApprovalMap = {};

function buildLatestRevisionNotesMap(
  rows: ApprovalRequestDTO[],
): Record<string, LatestAssetRevisionNote> {
  const sorted = [...rows].sort((a, b) => {
    const tA = Date.parse(a.decided_at ?? a.created_at) || 0;
    const tB = Date.parse(b.decided_at ?? b.created_at) || 0;
    return tB - tA;
  });

  const map: Record<string, LatestAssetRevisionNote> = {};
  for (const row of sorted) {
    const note = row.revision_notes?.trim() ?? '';
    if (!note || map[row.target_entity_id]) continue;
    map[row.target_entity_id] = {
      approvalRequestId: row.id,
      revisionNotes: note,
      decidedAt: row.decided_at ?? row.created_at ?? null,
    };
  }
  return map;
}

/**
 * Pusat logika halaman Pratinjau Aset:
 * - Memuat aset bisnis aktif dari DB (tanpa mock localStorage)
 * - Edit detail via PATCH /api/assets/:assetId (terkunci untuk status 3A)
 * - Clone-on-Revision via POST /api/assets/:assetId/revisions
 * - Signed URL segar via GET /api/assets/:assetId/download-url
 * - Pengajuan approval nyata via POST /api/approvals (termasuk opsi ganda 2A)
 */
export function useAssets() {
  const approvalCtx = useContext(ApprovalStateContext);

  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [result, setResult] = useState<AssetContextResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const [savingAssetId, setSavingAssetId] = useState<string | null>(null);
  const [revisingAssetId, setRevisingAssetId] = useState<string | null>(null);
  const [downloadingAssetId, setDownloadingAssetId] = useState<string | null>(null);
  const [submittingActionKey, setSubmittingActionKey] = useState<string | null>(null);

  const [versionsByAssetId, setVersionsByAssetId] = useState<
    Record<string, AssetVersionDTO[]>
  >({});
  const [versionsLoadingId, setVersionsLoadingId] = useState<string | null>(null);
  const [versionsErrorByAssetId, setVersionsErrorByAssetId] = useState<
    Record<string, string | null>
  >({});

  const [latestRevisionNotesByAssetId, setLatestRevisionNotesByAssetId] =
    useState<Record<string, LatestAssetRevisionNote>>({});

  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    Promise.all([
      assetService.loadContext(),
      approvalService
        .listApprovals({
          decision: 'revision_requested',
          targetEntityType: 'business_asset',
        })
        .catch(() => [] as ApprovalRequestDTO[]),
    ])
      .then(([loaded, revisionApprovals]) => {
        if (!active || !aliveRef.current) return;
        setResult(loaded);
        setLatestRevisionNotesByAssetId(
          buildLatestRevisionNotesMap(revisionApprovals),
        );
        setErrorMessage(null);
      })
      .catch((err) => {
        if (!active || !aliveRef.current) return;
        setErrorMessage(
          getErrorMessage(err, 'Gagal memuat aset bisnis. Silakan coba lagi.'),
        );
      });

    return () => {
      active = false;
    };
  }, [userId, attempt]);

  const reload = useCallback(() => {
    setResult(null);
    setErrorMessage(null);
    setLatestRevisionNotesByAssetId({});
    setVersionsByAssetId({});
    setVersionsErrorByAssetId({});
    setAttempt((prev) => prev + 1);
  }, []);

  const assets = result?.status === 'ready' ? result.assets : null;
  const pendingApprovalsByAsset =
    result?.status === 'ready'
      ? result.pendingApprovalsByAsset
      : EMPTY_PENDING_APPROVALS;
  const pendingApprovalsCount = result?.pendingApprovalsCount ?? 0;
  const opportunityTitle =
    result?.status === 'ready' || result?.status === 'no-assets'
      ? result.opportunityTitle
      : '';
  const activePlanVersion =
    result?.status === 'ready' ? result.activePlanVersion : null;
  const assetsPlanVersion =
    result?.status === 'ready' ? result.assetsPlanVersion : null;
  const isFromPreviousPlanVersion =
    result?.status === 'ready' ? result.isFromPreviousPlanVersion : false;

  const invalidateVersionsCache = useCallback((assetIds: string[]) => {
    setVersionsByAssetId((prev) => {
      const next = { ...prev };
      for (const id of assetIds) delete next[id];
      return next;
    });
    setVersionsErrorByAssetId((prev) => {
      const next = { ...prev };
      for (const id of assetIds) delete next[id];
      return next;
    });
  }, []);

  const replaceAssetRow = useCallback(
    (targetAssetId: string, replacement: BusinessAssetDTO) => {
      setResult((prev) => {
        if (!prev || prev.status !== 'ready') return prev;
        return {
          ...prev,
          assets: prev.assets.map((item) =>
            item.id === targetAssetId ? replacement : item,
          ),
        };
      });
    },
    [],
  );

  const pendingActionsOf = useCallback(
    (assetId: string): AssetApprovalActionType[] => {
      return pendingApprovalsByAsset[assetId] ?? [];
    },
    [pendingApprovalsByAsset],
  );

  const updateAsset = useCallback(
    async (
      assetId: string,
      payload: UpdateAssetPayload,
    ): Promise<ActionResult> => {
      const target = assets?.find((item) => item.id === assetId) ?? null;
      if (!target) {
        return { ok: false, message: 'Aset bisnis tidak ditemukan.' };
      }
      if (isAssetEditLocked(target.status)) {
        return {
          ok: false,
          message:
            'Aset ini sedang dikunci. Buat versi revisi baru untuk melakukan perubahan.',
        };
      }
      if (Object.keys(payload).length === 0) {
        return { ok: true, message: 'Belum ada perubahan untuk disimpan.' };
      }

      setSavingAssetId(assetId);
      try {
        const updated = await assetService.updateAsset(assetId, payload);
        if (aliveRef.current) {
          replaceAssetRow(assetId, updated);
          invalidateVersionsCache([assetId]);
        }
        return {
          ok: true,
          message: `Draf "${updated.title}" (v${updated.version_number}) berhasil disimpan.`,
        };
      } catch (err) {
        return {
          ok: false,
          message: getErrorMessage(err, 'Gagal menyimpan perubahan aset bisnis.'),
        };
      } finally {
        if (aliveRef.current) setSavingAssetId(null);
      }
    },
    [assets, replaceAssetRow, invalidateVersionsCache],
  );

  const loadVersions = useCallback(async (assetId: string) => {
    setVersionsLoadingId(assetId);
    setVersionsErrorByAssetId((prev) => ({ ...prev, [assetId]: null }));
    try {
      const data = await assetService.listVersions(assetId);
      if (!aliveRef.current) return;
      setVersionsByAssetId((prev) => ({ ...prev, [assetId]: data }));
    } catch (err) {
      if (!aliveRef.current) return;
      setVersionsErrorByAssetId((prev) => ({
        ...prev,
        [assetId]: getErrorMessage(
          err,
          'Gagal memuat riwayat versi aset bisnis.',
        ),
      }));
    } finally {
      if (aliveRef.current) {
        setVersionsLoadingId((current) => (current === assetId ? null : current));
      }
    }
  }, []);

  const createRevision = useCallback(
    async (assetId: string): Promise<CreateAssetRevisionResult> => {
      const target = assets?.find((item) => item.id === assetId) ?? null;
      if (!target) {
        return { ok: false, message: 'Aset bisnis tidak ditemukan.' };
      }
      if (revisingAssetId) {
        return { ok: false, message: 'Versi revisi baru sedang dibuat.' };
      }

      setRevisingAssetId(assetId);
      try {
        const res = await assetService.createRevision(assetId);
        if (aliveRef.current) {
          replaceAssetRow(assetId, res.new_version);
          invalidateVersionsCache([assetId, res.new_version.id]);
        }
        return {
          ok: true,
          message: `Versi revisi baru (v${res.new_version.version_number}) berhasil dibuat sebagai Draf.`,
          newVersion: res.new_version,
        };
      } catch (err) {
        return {
          ok: false,
          message: getErrorMessage(err, 'Gagal membuat versi revisi baru.'),
        };
      } finally {
        if (aliveRef.current) setRevisingAssetId(null);
      }
    },
    [assets, revisingAssetId, replaceAssetRow, invalidateVersionsCache],
  );

  const requestDownloadUrl = useCallback(
    async (assetId: string): Promise<DownloadAssetResult> => {
      setDownloadingAssetId(assetId);
      try {
        const download = await assetService.getDownloadUrl(assetId);
        return {
          ok: true,
          message: `Tautan unduhan ${download.format.toUpperCase()} siap dibuka.`,
          download,
        };
      } catch (err) {
        return {
          ok: false,
          message: getErrorMessage(err, 'Gagal membuat tautan unduhan berkas.'),
        };
      } finally {
        if (aliveRef.current) setDownloadingAssetId(null);
      }
    },
    [],
  );

  const submitAssetApproval = useCallback(
    async (payload: SubmitAssetApprovalPayload): Promise<ActionResult> => {
      const targetId = payload.target_entity_id;
      const target = assets?.find((item) => item.id === targetId) ?? null;
      if (!target) {
        return { ok: false, message: 'Aset bisnis tidak ditemukan.' };
      }
      if (!canSubmitAssetAction(target, payload.action_type)) {
        return {
          ok: false,
          message:
            target.status === 'revision_requested'
              ? 'Aset ini sedang berstatus Perlu Revisi. Selesaikan revisi dengan AI atau edit draf secara manual terlebih dahulu sebelum mengajukan ulang.'
              : 'Aset pada status ini tidak dapat diajukan ulang langsung. Gunakan Revisi dengan AI atau Salin Draf Manual terlebih dahulu.',
        };
      }

      const existingActions = pendingApprovalsByAsset[targetId] ?? [];
      if (existingActions.includes(payload.action_type)) {
        return {
          ok: false,
          message:
            'Tindakan ini sudah menunggu keputusan di Pusat Persetujuan.',
        };
      }

      const key = `${targetId}:${payload.action_type}`;
      setSubmittingActionKey(key);
      try {
        await assetService.submitApproval(payload);

        if (aliveRef.current) {
          setResult((prev) => {
            if (!prev || prev.status !== 'ready') return prev;
            const prevActions = prev.pendingApprovalsByAsset[targetId] ?? [];
            const alreadyListed = prevActions.includes(payload.action_type);
            return {
              ...prev,
              assets: prev.assets.map((item) =>
                item.id === targetId
                  ? { ...item, status: 'pending_approval' }
                  : item,
              ),
              pendingApprovalsByAsset: {
                ...prev.pendingApprovalsByAsset,
                [targetId]: alreadyListed
                  ? prevActions
                  : [...prevActions, payload.action_type],
              },
              pendingApprovalsCount:
                prev.pendingApprovalsCount + (alreadyListed ? 0 : 1),
            };
          });
          invalidateVersionsCache([targetId]);
        }

        approvalCtx?.reload();

        return {
          ok: true,
          message: SUBMIT_SUCCESS_MESSAGES[payload.action_type],
        };
      } catch (err) {
        // Jika server mengembalikan 409 duplikat, sinkronkan ulang status pending dari backend
        if (err instanceof ApiError && err.code === 'ALREADY_PENDING_APPROVAL') {
          try {
            const [freshAsset, freshPending] = await Promise.all([
              assetService.getAssetDetail(targetId),
              assetService.listPendingAssetApprovals(),
            ]);
            if (aliveRef.current) {
              setResult((prev) => {
                if (!prev || prev.status !== 'ready') return prev;
                return {
                  ...prev,
                  assets: prev.assets.map((item) =>
                    item.id === targetId ? freshAsset : item,
                  ),
                  pendingApprovalsByAsset: freshPending.byAsset,
                  pendingApprovalsCount: freshPending.totalPending,
                };
              });
            }
          } catch {
            /* biarkan pesan error 409 tetap ditampilkan ke user */
          }
        }

        return {
          ok: false,
          message: getErrorMessage(err, 'Gagal mengajukan persetujuan.'),
        };
      } finally {
        if (aliveRef.current) {
          setSubmittingActionKey((current) => (current === key ? null : current));
        }
      }
    },
    [assets, pendingApprovalsByAsset, invalidateVersionsCache, approvalCtx],
  );

  const submitPortfolioExportAndPublish = useCallback(
    async (assetId: string): Promise<{ ok: boolean; message: string }> => {
      const target = assets?.find((a) => a.id === assetId) ?? null;
      if (!target || target.asset_type !== 'portfolio_html') {
        return { ok: false, message: 'Aset portofolio HTML tidak ditemukan.' };
      }
      if (target.status === 'revision_requested') {
        return {
          ok: false,
          message:
            'Aset ini sedang berstatus Perlu Revisi. Selesaikan revisi terlebih dahulu sebelum mengajukan ulang.',
        };
      }

      const bundleKey = `${assetId}:export_and_publish`;
      setSubmittingActionKey(bundleKey);
      let exportOk = false;
      let publishOk = false;
      let exportErr = '';
      let publishErr = '';

      try {
        try {
          await assetService.submitApproval({
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            action_type: 'export_asset_file',
            action_metadata: {
              export_format: 'html',
            },
          });
          exportOk = true;
        } catch (err) {
          exportErr = getErrorMessage(
            err,
            'Gagal mengajukan Ekspor HTML.',
          );
        }

        try {
          await assetService.submitApproval({
            target_entity_type: 'business_asset',
            target_entity_id: assetId,
            action_type: 'publish_portfolio',
          });
          publishOk = true;
        } catch (err) {
          publishErr = getErrorMessage(
            err,
            'Gagal mengajukan Publikasi Portofolio.',
          );
        }

        if (exportOk || publishOk) {
          const loaded = await assetService.loadContext().catch(() => null);
          if (aliveRef.current && loaded) {
            setResult(loaded);
          }
          invalidateVersionsCache([assetId]);
          approvalCtx?.reload();
        }

        if (exportOk && publishOk) {
          return {
            ok: true,
            message:
              'Pengajuan Ekspor HTML dan Publikasi Portofolio berhasil dikirim ke Pusat Persetujuan.',
          };
        }
        if (exportOk && !publishOk) {
          return {
            ok: false,
            message: `Ekspor HTML berhasil diajukan, tetapi Publikasi gagal: ${publishErr}`,
          };
        }
        if (!exportOk && publishOk) {
          return {
            ok: false,
            message: `Publikasi Portofolio berhasil diajukan, tetapi Ekspor HTML gagal: ${exportErr}`,
          };
        }
        return {
          ok: false,
          message: `Kedua pengajuan gagal dikirim. Ekspor: ${exportErr} · Publikasi: ${publishErr}`,
        };
      } finally {
        if (aliveRef.current) {
          setSubmittingActionKey(null);
        }
      }
    },
    [approvalCtx, assets, invalidateVersionsCache],
  );

  const authMissing = !userId;

  return {
    loading: !authMissing && result === null && errorMessage === null,
    errorMessage: authMissing
      ? 'Sesi Anda belum aktif. Silakan masuk terlebih dahulu.'
      : errorMessage,
    status: result?.status ?? null,
    assets,
    opportunityTitle,
    activePlanVersion,
    assetsPlanVersion,
    isFromPreviousPlanVersion,
    pendingApprovalsCount,
    savingAssetId,
    revisingAssetId,
    downloadingAssetId,
    submittingActionKey,
    versionsByAssetId,
    versionsLoadingId,
    versionsErrorByAssetId,
    latestRevisionNotesByAssetId,
    pendingActionsOf,
    updateAsset,
    loadVersions,
    createRevision,
    requestDownloadUrl,
    submitAssetApproval,
    submitPortfolioExportAndPublish,
    reload,
  };
} 