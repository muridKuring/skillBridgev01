import { useState } from 'react';
import {
  APPROVAL_ACTION_LABELS,
  TARGET_ENTITY_TYPE_LABELS,
  formatLabel,
} from '../../constants/labels';
import { useAuth } from '../../context/useAuth';
import { paths } from '../../routes/paths';
import {
  getApprovalHeading,
  isOutdatedAssetApproval,
} from '../../services/approvalService';
import type {
  ApprovalDecisionAction,
  ApprovalItem,
  BusinessPlanApprovalSnapshot,
  EmailQuota,
} from '../../types/approval';
import { formatStamp } from '../../utils/formatDate';
import AssetPreviewModal, {
  type PreviewableAsset,
} from '../asset-preview/AssetPreviewModal';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Modal from '../ui/Modal';
import ApprovalActions from './ApprovalActions';
import EmailPitchPreview from './EmailPitchPreview';
import FinalConfirmCheckbox from './FinalConfirmCheckbox';

interface ApprovalCardProps {
  item: ApprovalItem;
  quota: EmailQuota;
  index: number;
  busyDecision: ApprovalDecisionAction | null;
  locked: boolean;
  onDecide: (decision: ApprovalDecisionAction, note: string) => void;
}

const MIN_REVISION_NOTE = 5;
const MAX_REVISION_NOTE = 1000;

function formatIdr(value: number | string): string {
  const num = Number(value);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
}

function BusinessPlanSnapshotModal({
  snapshot,
  onClose,
}: {
  snapshot: BusinessPlanApprovalSnapshot | null;
  onClose: () => void;
}) {
  if (!snapshot) return null;
  const packages = Array.isArray(snapshot.service_packages)
    ? snapshot.service_packages
    : [];
  const checklist = Array.isArray(snapshot.checklist_items)
    ? snapshot.checklist_items
    : [];
  const assumptions = Array.isArray(snapshot.assumptions_and_estimates)
    ? snapshot.assumptions_and_estimates
    : [];

  return (
    <Modal
      open
      size="lg"
      tone="yellow"
      title={`Pratinjau Rencana Bisnis · v${snapshot.version_number}`}
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      <div className="space-y-4 text-sm text-slate-900">
        <div className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-4 space-y-2">
          <p>
            <strong>Deskripsi Layanan:</strong> {snapshot.service_description}
          </p>
          <p>
            <strong>Target Klien:</strong> {snapshot.target_client}
          </p>
          <p>
            <strong>Ruang Lingkup:</strong> {snapshot.scope_of_work}
          </p>
        </div>

        {packages.length > 0 && (
          <div>
            <h4 className="mb-2 font-extrabold text-slate-950">
              Paket Layanan ({packages.length})
            </h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="rounded-lg border-2 border-slate-900 bg-white p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-extrabold">{pkg.tier_name}</p>
                    {pkg.is_estimate && <Badge tone="yellow">ESTIMASI</Badge>}
                  </div>
                  <p className="font-bold text-slate-950">
                    {formatIdr(pkg.price_amount)} · {Number(pkg.estimated_hours)}{' '}
                    jam
                  </p>
                  {Array.isArray(pkg.deliverables) && pkg.deliverables.length > 0 && (
                    <ul className="list-disc pl-4 text-xs text-slate-700 space-y-0.5">
                      {pkg.deliverables.map((d, idx) => (
                        <li key={idx}>{d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {checklist.length > 0 && (
          <div>
            <h4 className="mb-2 font-extrabold text-slate-950">
              Daftar Periksa Rencana ({checklist.length} langkah)
            </h4>
            <ul className="space-y-1.5 rounded-lg border-2 border-slate-900 bg-white p-3 text-xs">
              {checklist.map((step) => (
                <li key={step.id} className="flex items-start gap-2">
                  <span className="font-extrabold">
                    {step.is_completed ? '✓' : '○'}
                  </span>
                  <span>{step.title}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {assumptions.length > 0 && (
          <div>
            <h4 className="mb-2 font-extrabold text-slate-950">
              Asumsi &amp; Estimasi
            </h4>
            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
              {assumptions.map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function ApprovalCard({
  item,
  quota,
  index,
  busyDecision,
  locked,
  onDecide,
}: ApprovalCardProps) {
  const { user } = useAuth();
  const isDemoMode = Boolean(user?.isDemo);

  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  const { request, isStale } = item;
  const snapshot = request.payload_snapshot;
  const isAsset = snapshot.entity_type === 'business_asset';
  const isPlan = snapshot.entity_type === 'business_plan';
  const isTier3 = request.approval_level === 3;
  const isPublish = request.action_type === 'publish_portfolio';
  const isEmail = request.action_type === 'send_pitch_email';
  const isPitchAsset = isAsset && snapshot.asset_type === 'pitch_draft';
  const quotaFull = isEmail && quota.sent >= quota.limit;

  const emailMeta = isAsset ? snapshot.action_metadata : undefined;
  const isOutdatedVersion = isOutdatedAssetApproval(request);
  const approveDisabled = isStale || isOutdatedVersion || (isTier3 && !confirmed);

  const hint = isOutdatedVersion
  ? 'Versi aset ini sudah usang. Tombol Setuju dan Minta Revisi dikunci; gunakan Tolak untuk merapikan antrean.'
  : isStale
    ? 'Tombol Setuju dikunci karena draf berubah atau target tidak lagi ditemukan.'
    : isTier3 && !confirmed
      ? 'Centang konfirmasi akhir untuk mengaktifkan tombol Setuju.'
      : quotaFull
        ? `Info: kuota email harian UTC sudah penuh (${quota.sent}/${quota.limit}). Kamu tetap dapat menyetujui sekarang, lalu mengirim besok.`
        : undefined;

  const previewableAsset: PreviewableAsset | null = isAsset
    ? {
        id: snapshot.id,
        asset_type: snapshot.asset_type,
        title: snapshot.title,
        version_number: snapshot.version_number,
        status: request.integrity?.current_target_status ?? 'pending_approval',
        content_body: snapshot.content_body,
        file_url: null,
      }
    : null;

  const handleRevise = () => {
    if (isOutdatedVersion) {
      setError(
        'Versi aset ini sudah usang karena ada versi terbaru. Tolak pengajuan ini untuk merapikan antrean.',
      );
      return;
    }
    const trimmed = note.trim();
    if (trimmed.length < MIN_REVISION_NOTE) {
      setError(
        `Tulis catatan revisi minimal ${MIN_REVISION_NOTE} karakter agar jelas bagian yang perlu diubah.`,
      );
      return;
    }
    if (trimmed.length > MAX_REVISION_NOTE) {
      setError(`Catatan revisi maksimal ${MAX_REVISION_NOTE} karakter.`);
      return;
    }
    setError('');
    onDecide('revision_requested', trimmed);
  };

  const formatHint =
    isAsset && request.action_type === 'export_asset_file'
      ? snapshot.asset_type === 'proposal_pdf'
        ? 'PDF (disimpan di penyimpanan privat)'
        : 'HTML (disimpan di penyimpanan privat)'
      : null;

  return (
    <Card
      title={`Tingkat ${request.approval_level} · ${getApprovalHeading(request)}`}
      tone={isTier3 ? 'red' : 'yellow'}
      index={index}
      className="h-full"
    >
      {(isStale || isOutdatedVersion) && (
        <div
          role="alert"
          className="mb-3 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs text-slate-950 space-y-2"
        >
          <p className="font-extrabold">
            {isOutdatedVersion
              ? 'Versi aset ini sudah usang'
              : request.integrity?.target_exists === false
                ? 'Target tidak lagi ditemukan'
                : 'Draf berubah setelah diajukan (usang)'}
          </p>
          <p>
            {isOutdatedVersion
              ? 'Sudah ada versi terbaru untuk aset ini. Kamu tetap bisa menekan Tolak untuk merapikan antrean tanpa mengubah status historis versi lama.'
              : request.integrity?.target_exists === false
                ? 'Item asal tidak dapat diverifikasi oleh server. Tolak pengajuan ini atau periksa kembali halaman terkait.'
                : 'Sidik jari konten (SHA-256) tidak lagi cocok dengan salinan pengajuan ini. Tolak pengajuan lalu ajukan ulang versi terbaru agar isi yang disetujui akurat.'}
          </p>
          <Button
            to={isPlan ? paths.businessPlan : paths.assetPreview}
            className="text-xs"
          >
            Buka {formatLabel(TARGET_ENTITY_TYPE_LABELS, request.target_entity_type)} →
          </Button>
        </div>
      )}

      {isPitchAsset ? (
        <EmailPitchPreview
          recipientEmail={emailMeta?.recipient_email ?? '-'}
          recipientName={emailMeta?.recipient_name}
          subject={emailMeta?.email_subject || snapshot.title}
          body={snapshot.content_body}
          quota={quota}
          isDemoMode={isDemoMode}
        />
      ) : isAsset ? (
        <div className="space-y-1.5 text-sm text-slate-800">
          <p className="font-extrabold text-slate-950">{snapshot.title}</p>
          <p className="text-xs text-slate-700">
            {isPublish
              ? 'Halaman portofolio ini akan dipublikasikan ke tautan publik SkillBridge setelah disetujui dan dieksekusi.'
              : formatHint
                ? `Format ekspor: ${formatHint}.`
                : `Versi v${snapshot.version_number} akan ditandai final.`}
          </p>
        </div>
      ) : (
        <div className="space-y-1.5 text-sm text-slate-800">
          <p className="font-extrabold text-slate-950">
            {snapshot.service_description}
          </p>
          <p className="text-xs text-slate-700">
            Target klien: {snapshot.target_client} ·{' '}
            {snapshot.checklist_items?.length ?? 0} daftar periksa ·{' '}
            {snapshot.service_packages?.length ?? 0} paket layanan.
          </p>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge mono className="bg-white">
          {formatLabel(APPROVAL_ACTION_LABELS, request.action_type)}
        </Badge>
        <Badge tone="blue">Menunggu Keputusan</Badge>
        <span className="text-[11px] text-slate-600">
          Diajukan {formatStamp(request.created_at)}
        </span>
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]"
        >
          Pratinjau penuh
        </button>
      </div>

      {isTier3 && (
        <div className="mt-4">
          <FinalConfirmCheckbox
            checked={confirmed}
            onChange={setConfirmed}
            onPreview={() => setPreviewOpen(true)}
            label={
              isPublish
                ? 'Saya sudah memeriksa pratinjau penuh dan memastikan tidak ada data pribadi sensitif'
                : 'Konfirmasi akhir: saya sudah memeriksa penerima, subjek, dan isi email'
            }
            helperNote={
              isPublish
                ? 'Pengingat privasi (data pribadi sensitif): jangan cantumkan NIK, kata sandi, alamat rumah lengkap, atau nomor pribadi sensitif di halaman portofolio publik.'
                : `Aksi "${formatLabel(APPROVAL_ACTION_LABELS, request.action_type)}" bersifat eksternal dan dijalankan pada langkah berikutnya setelah disetujui.`
            }
          />
        </div>
      )}

      <div className="mt-4">
        <label
          htmlFor={`note-${request.id}`}
          className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-slate-950"
        >
          <span>Catatan revisi / alasan penolakan</span>
          <span className="font-mono font-normal text-slate-600">
            {note.length}/{MAX_REVISION_NOTE}
          </span>
        </label>
        <textarea
          id={`note-${request.id}`}
          rows={3}
          maxLength={MAX_REVISION_NOTE}
          value={note}
          disabled={locked || busyDecision !== null}
          onChange={(e) => {
            setNote(e.target.value);
            if (error) setError('');
          }}
          placeholder={`Wajib minimal ${MIN_REVISION_NOTE} karakter bila memilih Revisi (opsional untuk Setuju/Tolak).`}
          className="w-full resize-y rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-[#0A84FF] focus:outline-none disabled:bg-slate-100"
        />
        {error && (
          <p role="alert" className="mt-1 text-xs font-bold text-red-700">
            {error}
          </p>
        )}
      </div>

      <div className="mt-auto">
        <ApprovalActions
          busyDecision={busyDecision}
          locked={locked}
          approveDisabled={approveDisabled}
          hint={hint}
          onApprove={() => onDecide('approved', note.trim())}
          onRevise={handleRevise}
          onReject={() => onDecide('rejected', note.trim())}
        />
      </div>

      {isAsset && (
        <AssetPreviewModal
          asset={previewOpen ? previewableAsset : null}
          emailMeta={emailMeta}
          isDemoMode={isDemoMode}
          allowPublicLink={false}
          snapshotNotice={`Salinan pengajuan · v${snapshot.version_number} · Belum dieksekusi ke layanan eksternal.`}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {isPlan && (
        <BusinessPlanSnapshotModal
          snapshot={previewOpen ? snapshot : null}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </Card>
  );
}