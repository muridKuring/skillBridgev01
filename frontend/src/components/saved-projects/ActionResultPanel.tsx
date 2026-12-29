import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EXECUTION_STATUS_LABELS, formatLabel } from '../../constants/labels';
import { usePendingApprovals } from '../../hooks/useApprovals';
import { paths } from '../../routes/paths';
import {
  STALE_PENDING_THRESHOLD_MS,
  isLegacyPublishedPortfolioUrl,
  isStalePendingAction,
  resolvePublicPortfolioUrl,
} from '../../services/executionService';
import type { ExternalActionDTO } from '../../types/approval';
import { formatStamp } from '../../utils/formatDate';
import Button from '../ui/Button';
import { useToast } from '../../context/ToastContext.tsx';
import { CARD, riseStyle } from '../ui/Styles';
import { triggerFileDownload } from '../../utils/triggerFileDownload';

export interface AssetDownloadTarget {
  url: string;
  filename?: string;
  format?: 'pdf' | 'html';
}

interface ActionResultPanelProps {
  actions: ExternalActionDTO[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** Callback opsional untuk mengambil Signed URL segar dari backend (bucket privat). */
  onDownloadAsset?: (assetId: string) => Promise<AssetDownloadTarget>;
}

const ACTION_TYPE_LABELS: Record<string, string> = {
  export_file: 'Ekspor Berkas Aset',
  publish_portfolio: 'Publikasi Portofolio',
  send_email: 'Pengiriman Email Penawaran',
};

function isSafeOpenableUrl(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return false;
}

export default function ActionResultPanel({
  actions,
  loading = false,
  error = null,
  onRetry,
  onDownloadAsset,
}: ActionResultPanelProps) {
  const pendingApprovals = usePendingApprovals();
  const showToast = useToast();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<
    Record<
      string,
      { url?: string; filename?: string; format?: 'pdf' | 'html'; error?: string }
    >
  >({});

  // Jadwalkan satu timer ke baris pending paling cepat mendekati ambang 3 menit (tanpa loop).
  useEffect(() => {
    let nearestDelay: number | null = null;
    for (const action of actions) {
      if (action.execution_status !== 'pending') continue;
      const rawTs = action.updated_at?.trim() || action.created_at?.trim() || '';
      if (!rawTs) continue;
      const startedMs = Date.parse(rawTs);
      if (!Number.isFinite(startedMs)) continue;

      const unlockAt = startedMs + STALE_PENDING_THRESHOLD_MS;
      if (unlockAt <= nowMs) continue;

      const delayMs = Math.max(250, unlockAt - Date.now() + 250);
      if (nearestDelay === null || delayMs < nearestDelay) {
        nearestDelay = delayMs;
      }
    }

    if (nearestDelay === null) return;
    const timer = window.setTimeout(() => setNowMs(Date.now()), nearestDelay);
    return () => window.clearTimeout(timer);
  }, [actions, nowMs]);

  const handleDownload = async (action: ExternalActionDTO) => {
    if (!onDownloadAsset || !action.business_asset_id) return;
    setDownloadingId(action.id);
    setDownloadFeedback((prev) => ({ ...prev, [action.id]: {} }));

    try {
      const target = await onDownloadAsset(action.business_asset_id);
      if (!triggerFileDownload(target.url, target.filename)) {
        throw new Error('Tautan unduhan yang diterima tidak valid.');
      }
      setDownloadFeedback((prev) => ({
        ...prev,
        [action.id]: {
          url: target.url,
          filename: target.filename,
          format: target.format,
        },
      }));
      showToast(
        `Unduhan ${target.filename || 'berkas'} berhasil dimulai.`,
        'success',
      );
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Gagal membuat tautan unduhan segar.';
      setDownloadFeedback((prev) => ({
        ...prev,
        [action.id]: { error: message },
      }));
      showToast(message, 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section
      className={`${CARD} sb-rise flex flex-col p-5`}
      style={riseStyle(5)}
      aria-label="Hasil Aksi Eksternal"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-900 pb-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-950">
            Hasil Aksi Eksternal
          </h2>
          <p className="text-xs text-slate-600">
            Ekspor PDF/HTML, publikasi portofolio, dan pengiriman email.
          </p>
        </div>
        <Link
          to={paths.approvalCenter}
          className={`shrink-0 rounded-full border-2 border-slate-900 px-3 py-1 text-[11px] font-extrabold transition-colors ${
            pendingApprovals > 0
              ? 'bg-[#FF2D20] text-white hover:opacity-90'
              : 'bg-emerald-100 text-emerald-950 hover:bg-emerald-200'
          }`}
        >
          {pendingApprovals > 0
            ? `${pendingApprovals} perlu tindakan`
            : 'Tidak ada antrean'}
        </Link>
      </div>

      <div className="mt-4 flex-1">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-xl border-2 border-slate-900 bg-slate-100"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="space-y-3 rounded-xl border-2 border-slate-900 bg-red-50 p-4 text-xs text-red-900"
          >
            <p className="font-extrabold">Hasil aksi eksternal belum bisa dimuat</p>
            <p>{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="rounded-lg border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-[#FFF7CC] cursor-pointer"
              >
                Coba lagi
              </button>
            )}
          </div>
        ) : actions.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-slate-300 bg-[#FAF6EE] p-5 text-center">
            <p className="text-sm font-extrabold text-slate-950">
              Belum ada aksi eksternal
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Setujui dan jalankan ekspor berkas, publikasi portofolio, atau email
              penawaran lewat Pusat Persetujuan.
            </p>
            <Link
              to={paths.approvalCenter}
              className="mt-3 inline-block rounded-lg border-2 border-slate-900 bg-[#FFD600] px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-[2px_2px_0px_#0f172a] hover:bg-yellow-400"
            >
              Buka Pusat Persetujuan →
            </Link>
          </div>
        ) : (
          <ul className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {actions.map((action) => {
              const status = action.execution_status;
              const isSuccess = status === 'success';
              const isFailed = status === 'failed';
              const isStalePending = isStalePendingAction(action, nowMs);
              const title =
                ACTION_TYPE_LABELS[action.action_type] ?? action.action_type;
              const ts =
                action.executed_at || action.updated_at || action.created_at;
              const stamp = ts ? formatStamp(ts) : null;
              const legacyPublished =
                action.action_type === 'publish_portfolio' &&
                Boolean(action.published_url) &&
                isLegacyPublishedPortfolioUrl(action.published_url);
              const resolvedPublishedUrl =
                action.action_type === 'publish_portfolio' && isSuccess && !legacyPublished
                  ? resolvePublicPortfolioUrl(action.published_url, action.business_asset_id)
                  : null;
              const canOpenPublished = isSafeOpenableUrl(resolvedPublishedUrl);
              const feedback = downloadFeedback[action.id];

              const statusBadgeClass = isSuccess
                ? 'bg-emerald-100 text-emerald-950'
                : isFailed || isStalePending
                  ? 'bg-red-100 text-red-950'
                  : 'bg-[#FFF7CC] text-slate-950';

              const statusBadgeLabel = isStalePending
                ? 'Tertahan (>3 mnt)'
                : formatLabel(EXECUTION_STATUS_LABELS, status);

              return (
                <li
                  key={action.id}
                  className="rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-3.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full border-2 border-slate-900 px-2.5 py-0.5 text-[10px] font-bold ${statusBadgeClass}`}
                    >
                      {statusBadgeLabel}
                    </span>
                    {action.is_demo_mode && (
                      <span className="rounded-full border-2 border-slate-900 bg-[#0A84FF] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        Mode Demo
                      </span>
                    )}
                    <span className="font-mono text-[10px] font-semibold text-slate-600">
                      {action.action_type}
                    </span>
                  </div>

                  <p className="mt-1.5 text-sm font-extrabold text-slate-950">
                    {title}
                  </p>

                  {action.action_type === 'send_email' && (
                    <p className="mt-1 text-xs text-slate-700">
                      Penerima:{' '}
                      <span className="font-semibold">
                        {action.is_demo_mode
                          ? 'Dialihkan ke email uji (Mode Demo)'
                          : (action.recipient_email ?? '-')}
                      </span>
                    </p>
                  )}

                  {isFailed && action.error_message && (
                    <p
                      role="alert"
                      className="mt-2 rounded-lg border-2 border-red-600 bg-red-50 px-2.5 py-1.5 text-xs text-red-900"
                    >
                      {action.error_message}
                    </p>
                  )}

                  {isStalePending && (
                    <p
                      role="alert"
                      className="mt-2 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-2.5 py-1.5 text-xs text-slate-950"
                    >
                      Eksekusi tertahan lebih dari 3 menit. Buka Pusat Persetujuan
                      untuk mencoba ulang.
                    </p>
                  )}

                  {legacyPublished && (
                    <p className="mt-2 rounded-lg border border-slate-400 bg-white px-2.5 py-1.5 text-[11px] text-slate-700">
                      Tautan publik lama disembunyikan karena memakai format bucket
                      arsip. Publikasikan ulang versi terbaru bila diperlukan.
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {canOpenPublished && resolvedPublishedUrl && (
                        <a
                          href={resolvedPublishedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border-2 border-slate-900 bg-[#FFD600] px-3 py-1 text-[11px] font-extrabold text-slate-950 shadow-[2px_2px_0px_#0f172a] hover:bg-yellow-400"
                        >
                          Buka Portofolio Publik ↗
                        </a>
                      )}

                      {action.action_type === 'export_file' &&
                        isSuccess &&
                        action.business_asset_id &&
                        (onDownloadAsset ? (
                          <Button
                            loading={downloadingId === action.id}
                            disabled={downloadingId !== null}
                            onClick={() => void handleDownload(action)}
                          >
                            Unduh Ulang (Signed URL)
                          </Button>
                        ) : (
                          <Link
                            to={paths.assetPreview}
                            className="rounded-lg border-2 border-slate-900 bg-white px-3 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-[#FFF7CC]"
                          >
                            Unduh di Pratinjau Aset →
                          </Link>
                        ))}

                      {(isFailed || isStalePending) && (
                        <Link
                          to={paths.approvalCenter}
                          className="rounded-lg border-2 border-slate-900 bg-white px-3 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-[#FFF7CC]"
                        >
                          Tinjau di Persetujuan →
                        </Link>
                      )}
                    </div>

                    {stamp && (
                      <span className="text-[11px] font-semibold text-slate-600">
                        {stamp}
                      </span>
                    )}
                  </div>

                  {feedback?.url && (
                    <p className="mt-2 text-[11px] text-emerald-900">
                      Unduhan{' '}
                      <span className="font-mono font-bold">
                        {feedback.filename ??
                          feedback.format?.toUpperCase() ??
                          'berkas'}
                      </span>{' '}
                      dimulai. Bila belum otomatis tersimpan:{' '}
                      <a
                        href={feedback.url}
                        download={feedback.filename ?? ''}
                        rel="noopener noreferrer"
                        onClick={() =>
                          showToast(
                            `Unduhan ${feedback.filename || 'berkas'} berhasil dimulai.`,
                            'success',
                          )
                        }
                        className="font-extrabold underline"
                      >
                        Unduh ulang
                      </a>
                    </p>
                  )}

                  {feedback?.error && (
                    <p role="alert" className="mt-2 text-[11px] font-semibold text-red-700">
                      {feedback.error}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-4 border-t-2 border-slate-200 pt-3">
        <Link
          to={paths.approvalCenter}
          className="text-xs font-extrabold text-slate-900 underline-offset-4 hover:underline"
        >
          Kelola semua di Pusat Persetujuan →
        </Link>
      </div>
    </section>
  );
}