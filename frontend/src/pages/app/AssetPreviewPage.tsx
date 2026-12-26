import { useState } from 'react';
import { Link } from 'react-router-dom';
import AssetCard from '../../components/asset-preview/AssetCard';
import AssetEditModal from '../../components/asset-preview/AssetEditModal';
import AssetPreviewModal from '../../components/asset-preview/AssetPreviewModal';
import AssetVersionModal from '../../components/asset-preview/AssetVersionModal';
import PitchSubmitModal from '../../components/asset-preview/PitchSubmitModal';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { ASSET_TYPE_LABELS } from '../../constants/labels';
import { useAssets } from '../../hooks/useAssets';
import { paths } from '../../routes/paths';
import type { BusinessAssetDTO } from '../../types/asset';
import { cn } from '../../utils/cn';
import { triggerFileDownload } from '../../utils/triggerFileDownload';

interface FeedbackState {
  ok: boolean;
  message: string;
  linkUrl?: string;
  linkLabel?: string;
  downloadFilename?: string;
}

export default function AssetPreviewPage() {
  const {
    loading,
    errorMessage,
    status,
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
    pendingActionsOf,
    updateAsset,
    loadVersions,
    createRevision,
    requestDownloadUrl,
    submitAssetApproval,
    reload,
  } = useAssets();

  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [previewAsset, setPreviewAsset] = useState<BusinessAssetDTO | null>(null);
  const [editingAsset, setEditingAsset] = useState<BusinessAssetDTO | null>(null);
  const [pitchSubmitAsset, setPitchSubmitAsset] =
    useState<BusinessAssetDTO | null>(null);
  const [versionAsset, setVersionAsset] = useState<BusinessAssetDTO | null>(null);
  const [confirmRevisionAsset, setConfirmRevisionAsset] =
    useState<BusinessAssetDTO | null>(null);

  const handleOpenVersions = (asset: BusinessAssetDTO) => {
    setVersionAsset(asset);
    if (!versionsByAssetId[asset.id]) {
      void loadVersions(asset.id);
    }
  };

  const handleSaveAsset = async (
    assetId: string,
    payload: Parameters<typeof updateAsset>[1],
  ) => {
    const res = await updateAsset(assetId, payload);
    setFeedback({ ok: res.ok, message: res.message });
    return res;
  };

  const handleDownload = async (asset: BusinessAssetDTO) => {
    const res = await requestDownloadUrl(asset.id);
    if (!res.ok) {
      setFeedback({ ok: false, message: res.message });
      return;
    }

    const { signed_url, format, filename, version_number } = res.download;
    const resolvedFilename =
      filename ||
      `${format === 'html' ? 'portofolio' : 'proposal'}-v${version_number || 1}.${format}`;

    if (!triggerFileDownload(signed_url, resolvedFilename)) {
      setFeedback({
        ok: false,
        message: 'Tautan unduhan dari server tidak valid.',
      });
      return;
    }

    setFeedback({
      ok: true,
      message: `Unduhan ${resolvedFilename} telah dimulai. Bila belum otomatis tersimpan, gunakan tautan di samping.`,
      linkUrl: signed_url,
      linkLabel: `Unduh ${format.toUpperCase()}`,
      downloadFilename: resolvedFilename,
    });
  };

  const handleSubmitExport = async (asset: BusinessAssetDTO) => {
    const res = await submitAssetApproval({
      target_entity_type: 'business_asset',
      target_entity_id: asset.id,
      action_type: 'export_asset_file',
      action_metadata: {
        export_format: asset.asset_type === 'portfolio_html' ? 'html' : 'pdf',
      },
    });
    setFeedback({ ok: res.ok, message: res.message });
  };

  const handleSubmitPublish = async (asset: BusinessAssetDTO) => {
    const res = await submitAssetApproval({
      target_entity_type: 'business_asset',
      target_entity_id: asset.id,
      action_type: 'publish_portfolio',
    });
    setFeedback({ ok: res.ok, message: res.message });
  };

  const handleSubmitPitch = async (
    payload: Parameters<typeof submitAssetApproval>[0],
  ) => {
    const res = await submitAssetApproval(payload);
    setFeedback({ ok: res.ok, message: res.message });
    return res;
  };

  const handleConfirmRevision = async () => {
    if (!confirmRevisionAsset) return;
    const targetId = confirmRevisionAsset.id;
    const res = await createRevision(targetId);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setConfirmRevisionAsset(null);
      if (versionAsset?.id === targetId) setVersionAsset(null);
      if (previewAsset?.id === targetId) setPreviewAsset(null);
    }
  };

  return (
    <DashboardLayout
      title="Pratinjau Aset"
      pendingApprovals={pendingApprovalsCount}
    >
      <div className="space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
              Pratinjau Aset
            </h1>
            <p className="mt-1 text-sm text-slate-700">
              {opportunityTitle
                ? `Aset untuk rencana bisnis: ${opportunityTitle}`
                : 'Tinjau, edit, simpan versi revisi, dan ajukan aset bisnismu ke Pusat Persetujuan.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {pendingApprovalsCount > 0 && (
              <Link
                to={paths.approvalCenter}
                className="inline-flex items-center rounded-xl border-2 border-slate-900 bg-[#FFD600] px-4 py-2 text-xs font-extrabold text-slate-950 shadow-[3px_3px_0px_#0f172a]"
              >
                Pusat Persetujuan ({pendingApprovalsCount})
              </Link>
            )}
            <Button onClick={reload}>Muat Ulang</Button>
          </div>
        </header>

        {feedback && (
          <div
            role={feedback.ok ? 'status' : 'alert'}
            className={cn(
              'flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-900 px-4 py-3 text-sm font-bold shadow-[3px_3px_0px_#0f172a]',
              feedback.ok
                ? 'bg-[#FFF7CC] text-slate-950'
                : 'bg-[#FF2D20] text-white',
            )}
          >
            <div className="flex flex-wrap items-center gap-3">
              <span>{feedback.message}</span>
              {feedback.linkUrl && feedback.linkLabel && (
                <a
                  href={feedback.linkUrl}
                  download={feedback.downloadFilename ?? ''}
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  {feedback.linkLabel}
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="cursor-pointer text-xs font-extrabold underline underline-offset-4"
            >
              Tutup
            </button>
          </div>
        )}

        {loading ? (
          <div
            className="grid gap-6 lg:grid-cols-3"
            aria-busy="true"
            aria-label="Memuat aset bisnis"
          >
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-2xl border-2 border-slate-900 bg-white p-5 shadow-[4px_4px_0px_#0f172a]"
              />
            ))}
          </div>
        ) : errorMessage ? (
          <div className="space-y-4 rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-[4px_4px_0px_#0f172a]">
            <h2 className="text-lg font-extrabold text-[#FF2D20]">
              Gagal memuat Pratinjau Aset
            </h2>
            <p className="text-sm text-slate-700">{errorMessage}</p>
            <Button variant="primary" onClick={reload}>
              Coba Lagi
            </Button>
          </div>
        ) : status === 'no-plan' ? (
          <div className="space-y-4 rounded-2xl border-2 border-slate-900 bg-[#FAF6EE] p-6 shadow-[4px_4px_0px_#0f172a]">
            <h2 className="text-xl font-extrabold text-slate-950">
              Belum ada Rencana Bisnis aktif
            </h2>
            <p className="max-w-xl text-sm text-slate-700">
              Susun rencana bisnismu terlebih dahulu agar agen bisa membuat
              portofolio HTML, proposal PDF, dan draf email pitch.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to={paths.businessPlan}
                className="inline-flex items-center rounded-xl border-2 border-slate-900 bg-[#FFD600] px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-[3px_3px_0px_#0f172a]"
              >
                Buka Rencana Bisnis →
              </Link>
              <Link
                to={paths.aiWorkspace}
                className="inline-flex items-center rounded-xl border-2 border-slate-900 bg-white px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-[3px_3px_0px_#0f172a]"
              >
                Buka AI Workspace
              </Link>
            </div>
          </div>
        ) : status === 'no-assets' ? (
          <div className="space-y-4 rounded-2xl border-2 border-slate-900 bg-[#FAF6EE] p-6 shadow-[4px_4px_0px_#0f172a]">
            <h2 className="text-xl font-extrabold text-slate-950">
              Aset bisnis belum dibuat
            </h2>
            <p className="max-w-xl text-sm text-slate-700">
              Rencana bisnis <strong>{opportunityTitle}</strong> sudah siap,
              tetapi draf portofolio HTML, proposal PDF, dan email pitch belum
              dibuat. Jalankan Workflow pembuatan aset di AI Workspace.
            </p>
            <Link
              to={paths.aiWorkspace}
              className="inline-flex items-center rounded-xl border-2 border-slate-900 bg-[#FFD600] px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-[3px_3px_0px_#0f172a]"
            >
              Generate Aset di AI Workspace →
            </Link>
          </div>
        ) : (
          <>
            {isFromPreviousPlanVersion && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-900 bg-[#FFF7CC] px-4 py-3 text-sm text-slate-950 shadow-[3px_3px_0px_#0f172a]"
              >
                <p className="max-w-3xl leading-relaxed">
                  <strong>Catatan versi rencana:</strong> Aset di bawah masih
                  terhubung ke rencana bisnis{' '}
                  <strong>v{assetsPlanVersion ?? 'sebelumnya'}</strong>,
                  sedangkan rencana aktifmu sekarang{' '}
                  <strong>v{activePlanVersion ?? '-'}</strong>. Kamu tetap bisa
                  meninjau, mengedit, atau mengajukan aset ini—namun rincian
                  paket layanan saat ekspor PDF akan mengikuti rencana{' '}
                  <strong>v{assetsPlanVersion ?? 'sebelumnya'}</strong>.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={paths.businessPlan}
                    className="inline-flex items-center rounded-lg border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-950"
                  >
                    Lihat Rencana Bisnis
                  </Link>
                  <Link
                    to={paths.aiWorkspace}
                    className="inline-flex items-center rounded-lg border-2 border-slate-900 bg-[#FFD600] px-3 py-1.5 text-xs font-extrabold text-slate-950"
                  >
                    Buat Ulang untuk v{activePlanVersion ?? 'Baru'} →
                  </Link>
                </div>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              {(assets ?? []).map((asset, index) => (
                <AssetCard
                  key={asset.id}
                  asset={asset}
                  index={index}
                  pendingActions={pendingActionsOf(asset.id)}
                  revising={revisingAssetId === asset.id}
                  downloading={downloadingAssetId === asset.id}
                  submittingActionKey={submittingActionKey}
                  onPreview={setPreviewAsset}
                  onEdit={setEditingAsset}
                  onViewVersions={handleOpenVersions}
                  onRequestRevision={setConfirmRevisionAsset}
                  onDownload={handleDownload}
                  onSubmitExport={handleSubmitExport}
                  onSubmitPublish={handleSubmitPublish}
                  onOpenPitchSubmit={setPitchSubmitAsset}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <AssetPreviewModal
        asset={previewAsset}
        downloading={
          previewAsset !== null && downloadingAssetId === previewAsset.id
        }
        onDownload={handleDownload}
        onClose={() => setPreviewAsset(null)}
      />

      <AssetEditModal
        asset={editingAsset}
        saving={editingAsset !== null && savingAssetId === editingAsset.id}
        onSave={handleSaveAsset}
        onClose={() => setEditingAsset(null)}
      />

      <PitchSubmitModal
        asset={pitchSubmitAsset}
        submitting={
          pitchSubmitAsset !== null &&
          submittingActionKey === `${pitchSubmitAsset.id}:send_pitch_email`
        }
        onSubmit={handleSubmitPitch}
        onClose={() => setPitchSubmitAsset(null)}
      />

      <AssetVersionModal
        asset={versionAsset}
        versions={versionAsset ? (versionsByAssetId[versionAsset.id] ?? []) : []}
        loading={
          versionAsset !== null && versionsLoadingId === versionAsset.id
        }
        errorMessage={
          versionAsset
            ? (versionsErrorByAssetId[versionAsset.id] ?? null)
            : null
        }
        revising={
          versionAsset !== null && revisingAssetId === versionAsset.id
        }
        onRetry={() => {
          if (versionAsset) void loadVersions(versionAsset.id);
        }}
        onRequestRevision={setConfirmRevisionAsset}
        onClose={() => setVersionAsset(null)}
      />

      <Modal
        open={confirmRevisionAsset !== null}
        tone="yellow"
        title="Buat versi revisi baru?"
        onClose={() => {
          if (!revisingAssetId) setConfirmRevisionAsset(null);
        }}
        footer={
          <>
            <Button
              disabled={revisingAssetId !== null}
              onClick={() => setConfirmRevisionAsset(null)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              loading={
                confirmRevisionAsset !== null &&
                revisingAssetId === confirmRevisionAsset.id
              }
              onClick={handleConfirmRevision}
            >
              Buat Revisi Baru
            </Button>
          </>
        }
      >
        {confirmRevisionAsset && (
          <p className="text-sm leading-relaxed text-slate-800">
            Sistem akan menyalin{' '}
            <strong>
              {ASSET_TYPE_LABELS[confirmRevisionAsset.asset_type]} v
              {confirmRevisionAsset.version_number}
            </strong>{' '}
            menjadi versi baru{' '}
            <strong>v{confirmRevisionAsset.version_number + 1}</strong> berstatus{' '}
            <strong>Draf</strong>. Versi lama tetap tersimpan di Riwayat Versi,
            dan berkas ekspor pada versi baru perlu diajukan ulang.
          </p>
        )}
      </Modal>
    </DashboardLayout>
  );
}