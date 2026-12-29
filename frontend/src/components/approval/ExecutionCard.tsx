import { useEffect, useState } from 'react';
import { useAuth } from '../../context/useAuth';
import {
    APPROVAL_ACTION_LABELS,
    EXECUTION_STATUS_LABELS,
    formatLabel,
} from '../../constants/labels';
import { paths } from '../../routes/paths';
import {
    getApprovalHeading,
    isAssetRevisionPendingApproval,
    isOutdatedAssetApproval,
} from '../../services/approvalService';
import {
    STALE_PENDING_THRESHOLD_MS,
    isStalePendingAction,
} from '../../services/executionService';
import type {
    ApprovalItem,
    EmailQuota,
    SendPitchOverrides,
} from '../../types/approval';
import { formatStamp } from '../../utils/formatDate';
import AssetPreviewModal, {
    type PreviewableAsset,
} from '../asset-preview/AssetPreviewModal';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Modal from '../ui/Modal';
import EmailPitchPreview from './EmailPitchPreview';

interface ExecutionCardProps {
    item: ApprovalItem;
    quota: EmailQuota;
    index: number;
    busy: boolean;
    locked: boolean;
    onExecute: (overrides?: SendPitchOverrides) => void;
}

export default function ExecutionCard({
    item,
    quota,
    index,
    busy,
    locked,
    onExecute,
}: ExecutionCardProps) {
    const { user } = useAuth();
    const isDemoMode = Boolean(user?.isDemo);

    const { request, execution, isStale } = item;
    const snapshot = request.payload_snapshot;
    const isAsset = snapshot.entity_type === 'business_asset';
    const emailMeta = isAsset ? snapshot.action_metadata : undefined;
    const initialSubject =
        emailMeta?.email_subject || (isAsset ? snapshot.title : '');

    const [subjectOverride, setSubjectOverride] = useState(initialSubject);
    const [subjectError, setSubjectError] = useState('');
    const [previewOpen, setPreviewOpen] = useState(false);
    const [confirmRetryOpen, setConfirmRetryOpen] = useState(false);
    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    const isTier3 = request.approval_level === 3;
    const isExport = request.action_type === 'export_asset_file';
    const isPublish = request.action_type === 'publish_portfolio';
    const isEmail = request.action_type === 'send_pitch_email';

    const execStatus = execution?.execution_status ?? null;
    const isFailed = execStatus === 'failed';
    const isStalePending = isStalePendingAction(execution, nowMs);
    const isInProgress = execStatus === 'pending' && !isStalePending;
    const canRetry = isFailed || isStalePending;
    const quotaFull = isEmail && quota.sent >= quota.limit;

    useEffect(() => {
        if (execStatus !== 'pending') return;
        const rawTs =
            execution?.updated_at?.trim() || execution?.created_at?.trim() || '';
        if (!rawTs) return;
        const startedMs = Date.parse(rawTs);
        if (!Number.isFinite(startedMs)) return;

        const remainingMs = startedMs + STALE_PENDING_THRESHOLD_MS - Date.now();
        const delayMs = remainingMs <= 0 ? 0 : remainingMs + 250;
        const timer = window.setTimeout(() => setNowMs(Date.now()), delayMs);
        return () => window.clearTimeout(timer);
    }, [execStatus, execution?.updated_at, execution?.created_at]);

    const isOutdatedVersion = isOutdatedAssetApproval(request);
    const isRevisionPending = isAssetRevisionPendingApproval(request);
    const executeDisabled =
        locked ||
        busy ||
        isStale ||
        isOutdatedVersion ||
        isRevisionPending ||
        isInProgress ||
        quotaFull;

    const actionButtonLabel = canRetry
        ? 'Coba Lagi Eksekusi'
        : isExport
            ? 'Ekspor Berkas Sekarang'
            : isPublish
                ? 'Publikasikan Portofolio'
                : 'Kirim Email Penawaran';

    const previewableAsset: PreviewableAsset | null = isAsset
        ? {
            id: snapshot.id,
            asset_type: snapshot.asset_type,
            title: snapshot.title,
            version_number: snapshot.version_number,
            status: request.integrity?.current_target_status ?? 'approved',
            content_body: snapshot.content_body,
            file_url: null,
        }
        : null;

    const resolveEmailOverrides = (): {
        valid: boolean;
        overrides?: SendPitchOverrides;
    } => {
        const trimmed = subjectOverride.trim();
        if (trimmed.length > 0 && (trimmed.length < 3 || trimmed.length > 200)) {
            setSubjectError('Subjek email harus antara 3 hingga 200 karakter.');
            return { valid: false };
        }
        setSubjectError('');
        const hasOverride =
            trimmed.length > 0 && trimmed !== initialSubject.trim();
        return {
            valid: true,
            overrides: hasOverride ? { email_subject: trimmed } : undefined,
        };
    };

    const handleRunClick = () => {
        if (isEmail) {
            const result = resolveEmailOverrides();
            if (!result.valid) return;
            if (canRetry) {
                setConfirmRetryOpen(true);
                return;
            }
            onExecute(result.overrides);
            return;
        }
        onExecute();
    };

    const handleConfirmRetry = () => {
        if (executeDisabled) return;
        const result = resolveEmailOverrides();
        setConfirmRetryOpen(false);
        if (!result.valid) return;
        onExecute(result.overrides);
    };

    return (
        <Card
            title={`Tingkat ${request.approval_level} · ${getApprovalHeading(request)}`}
            tone={canRetry || isTier3 ? 'red' : 'yellow'}
            index={index}
            className="h-full"
        >
            <div className="mb-3 flex flex-wrap items-center gap-2">
                <Badge mono className="bg-white">
                    {formatLabel(APPROVAL_ACTION_LABELS, request.action_type)}
                </Badge>
                {isFailed ? (
                    <Badge tone="red">
                        {formatLabel(EXECUTION_STATUS_LABELS, 'failed')} · Bisa Coba Lagi
                    </Badge>
                ) : isStalePending ? (
                    <Badge tone="red">Tertahan (&gt;3 mnt) · Bisa Coba Lagi</Badge>
                ) : isInProgress ? (
                    <Badge tone="yellow">
                        {formatLabel(EXECUTION_STATUS_LABELS, 'pending')}
                    </Badge>
                ) : (
                    <Badge tone="blue">Siap Dieksekusi</Badge>
                )}
                {request.decided_at && (
                    <span className="text-[11px] text-slate-600">
                        Disetujui {formatStamp(request.decided_at)}
                    </span>
                )}
            </div>

            {isOutdatedVersion ? (
                <div
                    role="alert"
                    className="mb-3 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs text-slate-950 space-y-2"
                >
                    <p className="font-extrabold">Eksekusi dikunci (versi aset usang)</p>
                    <p>
                        Aset ini sudah digantikan versi terbaru sehingga eksekusi pada versi
                        lama diblokir. Tinjau versi aktif terbaru di halaman Pratinjau Aset.
                    </p>
                    <Button to={paths.assetPreview} className="text-xs">
                        Buka Pratinjau Aset →
                    </Button>
                </div>
            ) : isRevisionPending ? (
                <div
                    role="alert"
                    className="mb-3 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs text-slate-950 space-y-2"
                >
                    <p className="font-extrabold">Eksekusi dikunci (menunggu revisi)</p>
                    <p>
                        Aset ini sedang berstatus Perlu Revisi. Selesaikan revisi terlebih
                        dahulu, lalu ajukan persetujuan ulang sebelum menjalankan aksi
                        eksternal.
                    </p>
                    <Button to={paths.assetPreview} className="text-xs">
                        Buka Pratinjau Aset →
                    </Button>
                </div>
            ) : isStale ? (
                <div
                    role="alert"
                    className="mb-3 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs text-slate-950 space-y-2"
                >
                    <p className="font-extrabold">Eksekusi dikunci (integritas gagal)</p>
                    <p>
                        Isi draf berubah setelah disetujui atau target tidak ditemukan.
                        Ajukan ulang dari halaman Pratinjau Aset agar validasi server lolos.
                    </p>
                    <Button to={paths.assetPreview} className="text-xs">
                        Buka Pratinjau Aset →
                    </Button>
                </div>
            ) : null}

            {isFailed && execution?.error_message && (
                <div
                    role="alert"
                    className="mb-3 rounded-lg border-2 border-slate-900 bg-red-50 p-3 text-xs text-red-900"
                >
                    <p className="font-extrabold">Percobaan sebelumnya gagal:</p>
                    <p className="mt-0.5 break-words">{execution.error_message}</p>
                </div>
            )}

            {isStalePending && (
                <div
                    role="alert"
                    className="mb-3 space-y-1 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs text-slate-950"
                >
                    <p className="font-extrabold">
                        Eksekusi terlihat tertahan lebih dari 3 menit
                    </p>
                    <p>
                        Proses sebelumnya kemungkinan terputus di server. Kamu bisa
                        mencoba ulang sekarang.
                        {isEmail &&
                            ' Periksa kotak masuk terlebih dahulu agar email tidak terkirim dua kali.'}
                    </p>
                </div>
            )}

            {isEmail && isAsset ? (
                <div className="space-y-3">
                    <EmailPitchPreview
                        recipientEmail={emailMeta?.recipient_email ?? '-'}
                        recipientName={emailMeta?.recipient_name}
                        subject={subjectOverride.trim() || initialSubject}
                        body={snapshot.content_body}
                        quota={quota}
                        isDemoMode={isDemoMode}
                    />
                    <div>
                        <Input
                            label="Ubah subjek email (opsional)"
                            placeholder="Biarkan sesuai persetujuan bila tidak ingin diubah"
                            value={subjectOverride}
                            onChange={(e) => {
                                setSubjectOverride(e.target.value);
                                if (subjectError) setSubjectError('');
                            }}
                            error={subjectError}
                            maxLength={200}
                            autoComplete="off"
                            disabled={busy || locked || isInProgress}
                        />
                        <p className="mt-1 text-[11px] text-slate-600">
                            Alamat penerima terkunci sesuai persetujuan agar lolos validasi 
                            keamanan server.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="space-y-2 text-sm text-slate-800">
                    {isAsset && (
                        <p className="font-extrabold text-slate-950">{snapshot.title}</p>
                    )}
                    <p className="text-xs text-slate-700">
                        {isExport && isAsset
                            ? `Menghasilkan berkas ${
                                snapshot.asset_type === 'proposal_pdf' ? 'PDF' : 'HTML'
                            } ke penyimpanan privat beserta tautan unduhan sementara.`
                            : isPublish
                                ? 'Mengunggah portofolio HTML dan mengaktifkan tautan publik SkillBridge.'
                                : 'Siap dijalankan.'}
                    </p>
                    {isPublish && (
                        <p className="rounded-lg border border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-semibold text-slate-900">
                            Pengingat privasi (data pribadi sensitif): setelah dipublikasikan, halaman ini dapat 
                            diakses siapa pun yang memiliki tautannya.
                        </p>
                    )}
                </div>
            )}

            <div className="mt-auto border-t border-slate-300 pt-4">
                {quotaFull && (
                    <p role="status" className="mb-2 text-xs font-bold text-red-700">
                        Batas email harian UTC ({quota.sent}/{quota.limit}) tercapai. Coba
                        lagi setelah 00:00 UTC.
                    </p>
                )}
                {isInProgress && (
                    <p role="status" className="mb-2 text-xs font-bold text-slate-700">
                        Eksekusi sedang diproses di server. Tunggu hingga selesai.
                    </p>
                )}

                <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                    {isAsset && (
                        <button
                            type="button"
                            onClick={() => setPreviewOpen(true)}
                            className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]"
                        >
                            Pratinjau penuh
                        </button>
                    )}
                    <Button
                        variant={isTier3 ? 'danger' : 'primary'}
                        loading={busy}
                        disabled={executeDisabled}
                        onClick={handleRunClick}
                        className="w-full sm:w-auto"
                    >
                        {actionButtonLabel}
                    </Button>
                </div>
            </div>

            {isAsset && (
                <AssetPreviewModal
                    asset={previewOpen ? previewableAsset : null}
                    emailMeta={
                        isEmail
                            ? {
                                ...emailMeta,
                                email_subject: subjectOverride.trim() || initialSubject,
                            }
                            : emailMeta
                    }
                    isDemoMode={isDemoMode}
                    allowPublicLink={false}
                    snapshotNotice={`Salinan yang disetujui · v${snapshot.version_number} · Klik "${actionButtonLabel}" untuk menjalankan.`}
                    onClose={() => setPreviewOpen(false)}
                />
            )}

            {isEmail && isAsset && (
                <Modal
                    open={confirmRetryOpen}
                    tone="red"
                    title="Konfirmasi Coba Kirim Ulang Email"
                    onClose={() => setConfirmRetryOpen(false)}
                    footer={
                        <>
                            <Button onClick={() => setConfirmRetryOpen(false)}>
                                Batal
                            </Button>
                            <Button
                                variant="danger"
                                loading={busy}
                                disabled={executeDisabled}
                                onClick={handleConfirmRetry}
                            >
                                Ya, Coba Kirim Ulang
                            </Button>
                        </>
                    }
                >
                    <div className="space-y-3">
                        <p>
                            {isStalePending
                                ? 'Percobaan pengiriman sebelumnya tertahan lebih dari 3 menit di server.'
                                : 'Percobaan pengiriman sebelumnya tercatat gagal.'}{' '}
                            Pastikan email belum masuk ke kotak masuk sebelum mencoba
                            lagi agar tidak terkirim dua kali.
                        </p>
                        <div className="space-y-1 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-3 text-xs">
                            <p>
                                <strong>Penerima:</strong>{' '}
                                {isDemoMode
                                    ? 'Dialihkan ke email uji (Mode Demo)'
                                    : (emailMeta?.recipient_email ?? '-')}
                            </p>
                            <p>
                                <strong>Subjek:</strong>{' '}
                                {subjectOverride.trim() || initialSubject || '-'}
                            </p>
                            <p>
                                <strong>Kuota email hari ini (UTC):</strong>{' '}
                                {quota.sent}/{quota.limit}
                            </p>
                        </div>
                    </div>
                </Modal>
            )}
        </Card>
    );
}