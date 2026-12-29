import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ASSET_TYPE_LABELS } from '../../constants/labels';
import { 
  buildAiWorkspaceRevisionPath, 
  paths 
} from '../../routes/paths';
import ApprovalCard from '../../components/approval/ApprovalCard';
import ExecutionCard from '../../components/approval/ExecutionCard';
import ExecutionResultList from '../../components/approval/ExecutionResultList';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ApprovalModal from '../../components/ui/ApprovalModal';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icons';
import { CARD } from '../../components/ui/Styles';
import Toast from '../../components/ui/Toast';
import { useAuth } from '../../context/useAuth';
import { useApprovals } from '../../hooks/useApprovals';
import {
  getApprovalTargetLabel,
  isOutdatedAssetApproval,
} from '../../services/approvalService';
import type {
  AiWorkspaceRevisionState,
  ApprovalDecisionAction,
  ApprovalItem,
  AssetAiRevisionNotice,
  RevisionNotice,
  SendPitchOverrides,
} from '../../types/approval';
import type { ActionResult } from '../../types/skill';
import { triggerFileDownload } from '../../utils/triggerFileDownload';

interface ToastState {
  id: number;
  tone: 'success' | 'error';
  message: string;
}

type ConfirmState =
  | {
      kind: 'decide';
      item: ApprovalItem;
      decision: ApprovalDecisionAction;
      note: string;
    }
  | {
      kind: 'execute';
      item: ApprovalItem;
      overrides?: SendPitchOverrides;
    };

interface DownloadBannerState {
  url: string;
  format: 'pdf' | 'html';
  title: string;
  filename?: string;
}

function Skeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-2xl border-2 border-slate-900 bg-white"
          />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="h-72 animate-pulse rounded-2xl border-2 border-slate-900 bg-white"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl border-2 border-slate-900 bg-white" />
    </div>
  );
}

export default function ApprovalCenterPage() {
  const { user } = useAuth();
  const isDemoMode = Boolean(user?.isDemo);
  const ap = useApprovals();

  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const reloadPendingRef = useRef(false);
  const navigate = useNavigate();
  const [revisionNotice, setRevisionNotice] = useState<RevisionNotice | null>(
    null,
  );
  const [assetAiRevisionNotice, setAssetAiRevisionNotice] =
  useState<AssetAiRevisionNotice | null>(null);
  const [downloadBanner, setDownloadBanner] =
    useState<DownloadBannerState | null>(null);

  const notify = useCallback(
    (r: ActionResult) =>
      setToast({
        id: Date.now(),
        tone: r.ok ? 'success' : 'error',
        message: r.message,
      }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!reloadPendingRef.current || ap.loading) return;
    reloadPendingRef.current = false;
    notify({
      ok: !ap.error,
      message: ap.error
        ? 'Antrean persetujuan gagal dimuat ulang.'
        : 'Antrean persetujuan berhasil dimuat ulang.',
    });
  }, [ap.error, ap.loading, notify]);

  const startFileDownload = useCallback(
    (download: DownloadBannerState): boolean => {
      const triggered = triggerFileDownload(download.url, download.filename);
      if (!triggered) {
        setDownloadBanner(null);
        setToast({
          id: Date.now(),
          tone: 'error',
          message: 'Tautan unduhan dari server tidak valid.',
        });
        return false;
      }
      setDownloadBanner(download);
      return true;
    },
    [],
  );

  const runDecide = async (
    item: ApprovalItem,
    decision: ApprovalDecisionAction,
    note: string,
  ) => {
    const result = await ap.decide(item, decision, note);
    notify(result);
    if (result.revision) {
      setAssetAiRevisionNotice(null);
      setRevisionNotice(result.revision);
    } else if (
      result.ok &&
      decision === 'revision_requested' &&
      item.request.target_entity_type === 'business_asset'
    ) {
      const snapshot = item.request.payload_snapshot;
      if (snapshot.entity_type === 'business_asset') {
        setRevisionNotice(null);
        setAssetAiRevisionNotice({
          approvalRequestId: item.request.id,
          assetId: item.request.target_entity_id,
          assetTitle: snapshot.title,
          assetType: snapshot.asset_type,
          revisionNotes: note.trim(),
        });
      }
    }
    setConfirm(null);
  };

  const runExecute = async (
    item: ApprovalItem,
    overrides?: SendPitchOverrides,
  ) => {
    const result = await ap.execute(item, overrides);
    if (result.download) {
      const started = startFileDownload(result.download);
      if (started) notify(result);
    } else {
      notify(result);
    }
    setConfirm(null);
  };

  const handleDownload = async (
    assetId: string,
    title: string,
    fallbackFormat: 'pdf' | 'html',
  ) => {
    const result = await ap.downloadExport(assetId, title, fallbackFormat);
    if (result.download) {
      const started = startFileDownload(result.download);
      if (started) notify(result);
    } else {
      notify(result);
    }
  };

  const handleDecideRequest = (
    item: ApprovalItem,
    decision: ApprovalDecisionAction,
    note: string,
  ) => {
    const needsConfirm =
      decision === 'rejected' ||
      (decision === 'approved' && item.request.approval_level === 3);

    if (needsConfirm) {
      setConfirm({ kind: 'decide', item, decision, note });
      return;
    }
    void runDecide(item, decision, note);
  };

  const handleExecuteRequest = (
    item: ApprovalItem,
    overrides?: SendPitchOverrides,
  ) => {
    if (item.request.approval_level === 3) {
      setConfirm({ kind: 'execute', item, overrides });
      return;
    }
    void runExecute(item, overrides);
  };

  const pendingDecisionCount = ap.pendingDecisionItems.length;
  const readyCount = ap.readyToExecuteItems.length;
  const quotaFull = ap.quota.sent >= ap.quota.limit;
  const quotaUsagePercent =
    ap.quota.limit > 0
      ? Math.min(100, (ap.quota.sent / ap.quota.limit) * 100)
      : 0;
  const icon = <Icon name="shield" className="h-6 w-6 text-slate-950" />;
  const summaryItems = [
    {
      href: '#approval-pending',
      step: '01',
      label: 'Menunggu keputusan',
      value: pendingDecisionCount,
      detail: 'Perlu ditinjau',
      tone: 'bg-[#FFF7CC]',
    },
    {
      href: '#approval-ready',
      step: '02',
      label: 'Siap dieksekusi',
      value: readyCount,
      detail: 'Sudah disetujui',
      tone: 'bg-[#EAF3FF]',
    },
    {
      href: '#approval-history',
      step: '03',
      label: 'Riwayat & selesai',
      value: ap.historyItems.length,
      detail: 'Keputusan terdahulu',
      tone: 'bg-[#FAF6EE]',
    },
  ];

  const busyDecisionFor = (id: string): ApprovalDecisionAction | null => {
    if (!ap.busy || ap.busy.id !== id) return null;
    if (ap.busy.kind === 'execute' || ap.busy.kind === 'download') return null;
    return ap.busy.kind;
  };

  const downloadingAssetId =
    ap.busy?.kind === 'download' ? ap.busy.id : null;

  const confirmModalCopy = (() => {
    if (!confirm) return null;
    const { item } = confirm;
    const target = getApprovalTargetLabel(item.request);
    const isPublish = item.request.action_type === 'publish_portfolio';
    const isEmail = item.request.action_type === 'send_pitch_email';

    if (confirm.kind === 'execute') {
      const recipient =
        item.request.payload_snapshot.entity_type === 'business_asset'
          ? item.request.payload_snapshot.action_metadata?.recipient_email
          : undefined;
      return {
        title: isPublish
          ? 'Publikasikan portofolio sekarang?'
          : 'Kirim email penawaran sekarang?',
        description: isPublish
          ? `${target} akan dipublikasikan ke tautan publik yang dapat diakses siapa pun dengan tautan tersebut.`
          : isDemoMode
            ? `Email untuk ${recipient ?? 'penerima'} akan dijalankan dalam Mode Demo (dialihkan ke alamat uji server).`
            : `Email penawaran ke ${recipient ?? 'penerima'} akan dikirim dan tidak dapat ditarik kembali.`,
        warning: isPublish
          ? 'Pengingat privasi (data pribadi sensitif): pastikan tidak ada NIK, kata sandi, alamat rumah lengkap, atau data pribadi sensitif di dalam halaman.'
          : 'Pastikan penerima, subjek, dan isi pesan sudah benar sebelum melanjutkan.',
        confirmLabel: isPublish ? 'Ya, publikasikan' : 'Ya, kirim email',
      };
    }

    if (confirm.decision === 'approved') {
      return {
        title: isPublish
          ? 'Setujui publikasi portofolio?'
          : 'Setujui pengiriman email?',
        description: `Keputusan ini menyetujui ${target}. Aksi eksternal baru akan dijalankan setelah kamu menekan tombol eksekusi di bagian "Siap Dieksekusi".`,
        warning: isPublish
          ? 'Pengingat privasi (data pribadi sensitif): periksa kembali agar tidak ada data pribadi sensitif yang ikut terpublikasi.'
          : isEmail && isDemoMode
            ? 'Mode Demo aktif: saat dieksekusi nanti, email akan dialihkan ke alamat uji server.'
            : 'Pastikan seluruh isi sudah akurat sebelum menyetujui.',
        confirmLabel: 'Ya, setujui',
      };
    }

    const outdatedReject = isOutdatedAssetApproval(item.request);
    return {
      title: `Tolak ${target}?`,
      description: outdatedReject
        ? 'Versi aset ini sudah digantikan versi terbaru. Menolak pengajuan ini hanya merapikan antrean dan tidak mengubah status historis versi lama (misalnya status Dipublikasikan).'
        : 'Permintaan ini tidak akan dijalankan. Kamu bisa mengajukannya ulang nanti dari halaman terkait.',
      warning: undefined,
      confirmLabel: 'Ya, tolak',
    };
  })();

  return (
    <DashboardLayout
      title="Pusat Persetujuan"
      subtitle={
        ap.loading
          ? 'Memuat antrean persetujuan...'
          : 'Kelola keputusan, eksekusi, dan riwayat persetujuan.'
      }
    >
      {ap.loading ? (
        <Skeleton />
      ) : ap.error ? (
        <div className={CARD}>
          <EmptyState
            icon={icon}
            title="Pusat Persetujuan belum bisa dimuat"
            description="Koneksi ke server bermasalah. Coba muat ulang sebentar lagi."
            action={
              <Button
                variant="primary"
                onClick={() => {
                  reloadPendingRef.current = true;
                  ap.reload();
                }}
              >
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            {summaryItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`${CARD} ${item.tone} group p-4 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-bold tracking-widest text-slate-600">
                      {item.step} / ANTREAN
                    </span>
                    <p className="mt-1 text-sm font-extrabold text-slate-950">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">{item.detail}</p>
                  </div>
                  <span className="text-3xl font-extrabold leading-none text-slate-950">
                    {item.value}
                  </span>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-slate-950 underline decoration-slate-400 underline-offset-4 group-hover:decoration-slate-950">
                  Lihat bagian <span aria-hidden="true">↓</span>
                </span>
              </a>
            ))}

            <div
              className={`${CARD} flex flex-col justify-between bg-white p-4`}
              aria-label={`Kuota email hari ini: ${ap.quota.sent} dari ${ap.quota.limit}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-widest text-slate-600">
                    KUOTA HARIAN
                  </span>
                  <p className="mt-1 text-sm font-extrabold text-slate-950">
                    Email (UTC)
                  </p>
                </div>
                <p
                  className={`text-3xl font-extrabold leading-none ${
                    quotaFull ? 'text-red-700' : 'text-slate-950'
                  }`}
                >
                  {ap.quota.sent}
                  <span className="text-base text-slate-500">
                    /{ap.quota.limit}
                  </span>
                </p>
              </div>
              <div
                className="mt-4 h-2.5 overflow-hidden rounded-full border border-slate-900 bg-[#FAF6EE]"
                role="progressbar"
                aria-label="Penggunaan kuota email"
                aria-valuemin={0}
                aria-valuemax={ap.quota.limit}
                aria-valuenow={Math.min(ap.quota.sent, ap.quota.limit)}
              >
                <div
                  className={`h-full ${
                    quotaFull ? 'bg-[#FF2D20]' : 'bg-[#0A84FF]'
                  }`}
                  style={{ width: `${quotaUsagePercent}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-slate-600">
                {quotaFull
                  ? 'Batas tercapai. Coba kembali setelah 00:00 UTC.'
                  : `${Math.max(0, ap.quota.limit - ap.quota.sent)} email tersisa hari ini.`}
              </p>
            </div>
          </div>

          {revisionNotice && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-[#FFF7CC] p-4 shadow-[3px_3px_0px_#0f172a]"
            >
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-slate-950">
                  Versi revisi baru (v{revisionNotice.newVersionNumber}) siap
                  diedit
                </p>
                <p className="text-xs text-slate-700">
                  Dibuat otomatis dari {revisionNotice.title}. Silakan perbarui
                  draf lalu ajukan kembali ke Pusat Persetujuan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" to={revisionNotice.targetRoute}>
                  Edit Versi v{revisionNotice.newVersionNumber} →
                </Button>
                <Button onClick={() => setRevisionNotice(null)}>Tutup</Button>
              </div>
            </div>
          )}

          {assetAiRevisionNotice && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-[#FFF7CC] p-4 shadow-[3px_3px_0px_#0f172a]"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-extrabold text-slate-950">
                  Aset ditandai Perlu Revisi — siap diperbaiki di Ruang Kerja AI
                </p>
                <p className="text-xs text-slate-700">
                  {ASSET_TYPE_LABELS[assetAiRevisionNotice.assetType]} ·{' '}
                  {assetAiRevisionNotice.assetTitle}
                </p>
                {assetAiRevisionNotice.revisionNotes && (
                  <p className="break-words text-xs text-slate-800">
                    Catatan: “{assetAiRevisionNotice.revisionNotes}”
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  onClick={() => {
                    const state: AiWorkspaceRevisionState = {
                      mode: 'asset-revision',
                      assetId: assetAiRevisionNotice.assetId,
                      revisionNotes: assetAiRevisionNotice.revisionNotes,
                      source: 'approval_center',
                      approvalRequestId: assetAiRevisionNotice.approvalRequestId,
                      assetTitle: assetAiRevisionNotice.assetTitle,
                      assetType: assetAiRevisionNotice.assetType,
                    };
                    setAssetAiRevisionNotice(null);
                    navigate(
                      buildAiWorkspaceRevisionPath(assetAiRevisionNotice.assetId),
                      { state },
                    );
                  }}
                >
                  Revisi dengan AI →
                </Button>
                <Button onClick={() => setAssetAiRevisionNotice(null)}>
                  Tutup
                </Button>
              </div>
            </div>
          )}

          {downloadBanner && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-[3px_3px_0px_#0f172a]"
            >
              <p className="text-sm font-bold text-slate-950">
                Unduhan{' '}
                <span className="font-mono">
                  {downloadBanner.filename ??
                    `${downloadBanner.format.toUpperCase()} (${downloadBanner.title})`}
                </span>{' '}
                telah dimulai. Jika berkas belum otomatis tersimpan, gunakan
                tautan di samping.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={downloadBanner.url}
                  download={downloadBanner.filename ?? ''}
                  rel="noopener noreferrer"
                  onClick={() => setDownloadBanner(null)}
                  className="inline-flex items-center justify-center rounded-xl border-2 border-slate-900 bg-[#0A84FF] px-4 py-2 text-xs font-extrabold text-white shadow-[2px_2px_0px_#0f172a]"
                >
                  Unduh {downloadBanner.format.toUpperCase()}
                </a>
                <Button onClick={() => setDownloadBanner(null)}>Tutup</Button>
              </div>
            </div>
          )}

          {/* Tahap 1: Menunggu Keputusan */}
          <section
            id="approval-pending"
            aria-labelledby="heading-menunggu"
            className="scroll-mt-6 space-y-3"
          >
            <header className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 bg-[#FFD600] font-mono text-xs font-extrabold text-slate-950 shadow-[2px_2px_0px_#0f172a]">
                  01
                </span>
                <div>
                  <h2
                    id="heading-menunggu"
                    className="text-lg font-extrabold tracking-tight text-slate-950"
                  >
                    Menunggu Keputusan
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Tinjau isi dan tentukan langkah untuk setiap pengajuan.
                  </p>
                </div>
              </div>
              <Badge tone={pendingDecisionCount ? 'yellow' : 'neutral'}>
                {pendingDecisionCount} item
              </Badge>
            </header>
            {pendingDecisionCount === 0 ? (
              <div className={CARD}>
                <EmptyState
                  title="Tidak ada yang menunggu keputusan"
                  description="Rencana bisnis atau aset yang kamu ajukan akan muncul di sini sebelum dieksekusi."
                  action={
                    <Button variant="primary" to={paths.assetPreview}>
                      Buka Pratinjau Aset →
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {ap.pendingDecisionItems.map((item, i) => (
                  <div
                    key={item.request.id}
                    className={
                      pendingDecisionCount === 1 ||
                      item.request.action_type === 'send_pitch_email'
                        ? 'lg:col-span-2'
                        : undefined
                    }
                  >
                    <ApprovalCard
                      item={item}
                      quota={ap.quota}
                      index={i}
                      busyDecision={busyDecisionFor(item.request.id)}
                      locked={ap.busy !== null}
                      onDecide={(decision, note) =>
                        handleDecideRequest(item, decision, note)
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Tahap 2: Siap Dieksekusi */}
          <section
            id="approval-ready"
            aria-labelledby="heading-eksekusi"
            className="scroll-mt-6 space-y-3"
          >
            <header className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 bg-[#0A84FF] font-mono text-xs font-extrabold text-white shadow-[2px_2px_0px_#0f172a]">
                  02
                </span>
                <div>
                  <h2
                    id="heading-eksekusi"
                    className="text-lg font-extrabold tracking-tight text-slate-950"
                  >
                    Siap Dieksekusi
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Jalankan aksi eksternal yang sudah mendapat persetujuan.
                  </p>
                </div>
              </div>
              <Badge tone={readyCount ? 'blue' : 'neutral'}>
                {readyCount} item
              </Badge>
            </header>
            {readyCount === 0 ? (
              <div className={CARD}>
                <EmptyState
                  title="Belum ada aksi untuk dijalankan"
                  description="Aksi yang sudah disetujui akan muncul di sini agar bisa kamu eksekusi."
                />
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {ap.readyToExecuteItems.map((item, i) => (
                  <div
                    key={item.request.id}
                    className={
                      readyCount === 1 ||
                      item.request.action_type === 'send_pitch_email'
                        ? 'lg:col-span-2'
                        : undefined
                    }
                  >
                    <ExecutionCard
                      item={item}
                      quota={ap.quota}
                      index={i}
                      busy={
                        ap.busy?.kind === 'execute' &&
                        ap.busy.id === item.request.id
                      }
                      locked={ap.busy !== null}
                      onExecute={(overrides) =>
                        handleExecuteRequest(item, overrides)
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Tahap 3: Riwayat & Selesai */}
          <section
            id="approval-history"
            aria-labelledby="heading-riwayat"
            className="scroll-mt-6 space-y-3"
          >
            <header className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 bg-[#FAF6EE] font-mono text-xs font-extrabold text-slate-950 shadow-[2px_2px_0px_#0f172a]">
                  03
                </span>
                <div>
                  <h2
                    id="heading-riwayat"
                    className="text-lg font-extrabold tracking-tight text-slate-950"
                  >
                    Riwayat &amp; Selesai
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Lihat keputusan sebelumnya dan hasil setiap eksekusi.
                  </p>
                </div>
              </div>
              <Badge>{ap.historyItems.length} item</Badge>
            </header>
            <ExecutionResultList
              items={ap.historyItems}
              downloadingAssetId={downloadingAssetId}
              locked={ap.busy !== null}
              onDownload={handleDownload}
              index={pendingDecisionCount + readyCount}
            />
          </section>
        </>
      )}

      <ApprovalModal
        open={!!confirm && !!confirmModalCopy}
        tone="danger"
        busy={ap.busy !== null}
        title={confirmModalCopy?.title ?? ''}
        description={confirmModalCopy?.description ?? ''}
        warning={confirmModalCopy?.warning}
        confirmLabel={confirmModalCopy?.confirmLabel ?? 'Lanjutkan'}
        onConfirm={() => {
          if (!confirm) return;
          if (confirm.kind === 'decide') {
            void runDecide(confirm.item, confirm.decision, confirm.note);
          } else {
            void runExecute(confirm.item, confirm.overrides);
          }
        }}
        onClose={() => setConfirm(null)}
      />

      {toast && (
        <Toast
          key={toast.id}
          tone={toast.tone}
          message={toast.message}
          onClose={closeToast}
        />
      )}
    </DashboardLayout>
  );
}