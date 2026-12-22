import { useState } from 'react';
import {
    EXECUTION_STATUS_LABELS,
    formatLabel,
} from '../../constants/labels';
import { useAuth } from '../../context/useAuth';
import { getApprovalHeading } from '../../services/approvalService';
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

    const isTier3 = request.approval_level === 3;
    const isExport = request.action_type === 'export_asset_file';
    const isPublish = request.action_type === 'publish_portfolio';
    const isEmail = request.action_type === 'send_pitch_email';

    const execStatus = execution?.execution_status ?? null;
    const isFailed = execStatus === 'failed';
    const isInProgress = execStatus === 'pending';
    const quotaFull = isEmail && quota.sent >= quota.limit;

    const executeDisabled =
        locked || busy || isStale || isInProgress || quotaFull;

    const actionButtonLabel = isFailed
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

    const handleRunClick = () => {
        if (isEmail) {
            const trimmed = subjectOverride.trim();
            if (trimmed.length > 0 && (trimmed.length < 3 || trimmed.length > 200)) {
                setSubjectError('Subjek email harus antara 3 hingga 200 karakter.');
                return;
            }
            setSubjectError('');
            const hasOverride =
                trimmed.length > 0 && trimmed !== initialSubject.trim();
            onExecute(hasOverride ? { email_subject: trimmed } : undefined);
            return;
        }
        onExecute();
    };

    return (
        <Card
            title={`Tingkat ${request.approval_level} · ${getApprovalHeading(request)}`}
            tone={isFailed || isTier3 ? 'red' : 'yellow'}
            index={index}
            className="h-full"
        >
            <div className="mb-3 flex flex-wrap items-center gap-2">
                <Badge mono className="bg-white">
                    {request.action_type}
                </Badge>
                {isFailed ? (
                    <Badge tone="red">
                        {formatLabel(EXECUTION_STATUS_LABELS, 'failed')} · Bisa Coba Lagi
                    </Badge>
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

            {isStale && (
                <div
                    role="alert"
                    className="mb-3 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs text-slate-950 space-y-2"
                >
                    <p className="font-extrabold">Eksekusi dikunci (integritas gagal)</p>
                    <p>
                        Isi draf berubah setelah disetujui atau target tidak ditemukan.
                        Ajukan ulang dari halaman Pratinjau Aset agar validasi server lolos.
                    </p>
                    <Button to="/asset-preview" className="text-xs">
                        Buka Pratinjau Aset →
                    </Button>
                </div>
            )}

            {isFailed && execution?.error_message && (
                <div
                    role="alert"
                    className="mb-3 rounded-lg border-2 border-slate-900 bg-red-50 p-3 text-xs text-red-900"
                >
                    <p className="font-extrabold">Percobaan sebelumnya gagal:</p>
                    <p className="mt-0.5 break-words">{execution.error_message}</p>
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
                                ? 'Mengunggah portofolio HTML dan mengaktifkan URL publik di viewer SkillBridge.'
                                : 'Siap dijalankan.'}
                    </p>
                    {isPublish && (
                        <p className="rounded-lg border border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-semibold text-slate-900">
                            Pengingat privasi (PII): setelah dipublikasikan, halaman ini dapat 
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

                <div className="flex flex-wrap items-center justify-between gap-3">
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
                    snapshotNotice={`Snapshot disetujui · v${snapshot.version_number} · Klik "${actionButtonLabel}" untuk menjalankan.`}
                    onClose={() => setPreviewOpen(false)}
                />
            )}
        </Card>
    );
}