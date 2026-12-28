import { useEffect, useRef, useState } from 'react';
import {
    ASSET_TYPE_LABELS,
    WORKFLOW_ITEM_STATUS_LABELS,
} from '../../constants/labels';
import type { RunAssetRevisionResult } from '../../hooks/useAgentExecution';
import { paths } from '../../routes/paths';
import { ApiError } from '../../services/api';
import { approvalService } from '../../services/approvalService';
import { assetService } from '../../services/assetService';
import type {
    AiWorkspaceRevisionState,
    ApprovalRequestDTO,
} from '../../types/approval';
import {
    canReviseAssetWithAi,
    type BusinessAssetDTO,
} from '../../types/asset';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { CARD, riseStyle } from '../ui/Styles';

const MIN_REVISION_NOTE = 5;
const MAX_REVISION_NOTE = 1000;

interface AssetRevisionPanelProps {
    assetId: string;
    initialNavState: AiWorkspaceRevisionState | null;
    busy: boolean;
    runningRevision: boolean;
    onRunRevision: (params: {
        assetId: string;
        revisionNotes: string;
    }) => Promise<RunAssetRevisionResult>;
    onClose: () => void;
}

export default function AssetRevisionPanel({
    assetId,
    initialNavState,
    busy,
    runningRevision,
    onRunRevision,
    onClose,
}: AssetRevisionPanelProps) {
    const [initialNote] = useState(
        () => initialNavState?.revisionNotes?.trim() ?? '',
    );
    const [notes, setNotes] = useState(initialNote);
    const [notesError, setNotesError] = useState('');
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);

    const [asset, setAsset] = useState<BusinessAssetDTO | null>(null);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [revisedAsset, setRevisedAsset] = useState<BusinessAssetDTO | null>(
        null,
    );

    const aliveRef = useRef(true);
    useEffect(() => {
        aliveRef.current = true;
        return () => {
            aliveRef.current = false;
        };
    }, []);

    useEffect(() => {
        let active = true;

        async function loadAssetDetail() {
            try {
                const fetched = await assetService.getAssetDetail(assetId);
                let fallbackNote = '';

                // Pulihkan catatan dari riwayat persetujuan jika halaman di-refresh (location.state hilang)
                if (!initialNote && fetched.status === 'revision_requested') {
                    const revApprovals = await approvalService
                        .listApprovals({
                            decision: 'revision_requested',
                            targetEntityType: 'business_asset',
                        })
                        .catch(() => [] as ApprovalRequestDTO[]);

                    const latest = revApprovals
                        .filter((row) => row.target_entity_id === fetched.id)
                        .sort(
                            (a, b) =>
                                (Date.parse(b.decided_at ?? b.created_at) || 0) -
                                (Date.parse(a.decided_at ?? a.created_at) || 0),
                        )[0];
                    fallbackNote = latest?.revision_notes?.trim() ?? '';
                }

                if (!active) return;
                setAsset(fetched);
                if (!initialNote && fallbackNote) {
                    setNotes(fallbackNote);
                }
                setFetchError(null);
            } catch (err) {
                if (!active) return;
                setAsset(null);
                setFetchError(
                    err instanceof ApiError
                        ? err.message
                        : 'Gagal memuat detail aset yang akan direvisi. Coba muat ulang.',
                );
            } finally {
                if (active) setLoading(false);
            }
        }

        void loadAssetDetail();

        return () => {
            active = false;
        };
    }, [assetId, initialNote, loadAttempt]);

    const handleRetryLoad = () => {
        setLoading(true);
        setFetchError(null);
        setLoadAttempt((prev) => prev + 1);
    };

    const handleSubmit = async () => {
        if (!asset || busy) return;

        const trimmed = notes.trim();
        if (trimmed.length < MIN_REVISION_NOTE) {
            setNotesError(
                `Tulis catatan revisi minimal ${MIN_REVISION_NOTE} karakter agar AI tahu bagian yang perlu diubah.`,
            );
            return;
        }
        if (trimmed.length > MAX_REVISION_NOTE) {
            setNotesError(`Catatan revisi maksimal ${MAX_REVISION_NOTE} karakter.`);
            return;
        }

        setNotesError('');
        setSubmitError(null);

        setConfirmOpen(true);
    };

    const handleConfirmRevision = async () => {
        if (!asset || busy) return;
        setConfirmOpen(false);

        const res = await onRunRevision({
            assetId: asset.id,
            revisionNotes: notes.trim(),
        });

        if (!aliveRef.current) return;

        if (res.ok) {
            setRevisedAsset(res.asset);
            return;
        }

        setSubmitError(res.message);
    };

    const isOutdated = asset ? asset.is_current_version === false : false;
    const isStatusAllowed = asset ? canReviseAssetWithAi(asset.status) : false;
    const isContentEmpty = asset
        ? typeof asset.content_body !== 'string' || !asset.content_body.trim()
        : false;
    const canExecute =
        Boolean(asset) && !isOutdated && isStatusAllowed && !isContentEmpty;

    return (
        <section
            aria-labelledby="heading-revisi-aset-ai"
            className={`${CARD} sb-rise space-y-4 bg-[#FFFDF7] p-4 sm:p-5`}
            style={riseStyle(0)}
        >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-900 pb-3">
                <div className="min-w-0 space-y-1">
                    <h2
                        id="heading-revisi-aset-ai"
                        className="text-lg font-extrabold tracking-tight text-slate-950"
                    >
                        Revisi Aset dengan AI
                    </h2>
                    <p className="text-xs text-slate-700">
                        Perbaiki 1 aset bisnis menjadi draf versi baru berdasarkan catatan
                        revisi. Proses baru berjalan setelah kamu menekan tombol di bawah.
                    </p>
                </div>
                <Button size="sm" disabled={busy} onClick={onClose}>
                    Tutup Panel
                </Button>
            </div>

            {loading ? (
                <div className="space-y-2.5" aria-busy="true">
                    <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
                    <div className="h-24 animate-pulse rounded-lg border-2 border-slate-900 bg-white" />
                </div>
            ) : fetchError ? (
                <div
                    role="alert"
                    className="space-y-3 rounded-xl border-2 border-slate-900 bg-red-50 p-4 text-sm text-red-900"
                >
                    <p className="font-extrabold">Gagal memuat detail aset</p>
                    <p className="text-xs">{fetchError}</p>
                    <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="primary" onClick={handleRetryLoad}>
                            Coba Lagi
                        </Button>
                        <Button size="sm" to={paths.assetPreview}>
                            Kembali ke Pratinjau Aset
                        </Button>
                    </div>
                </div>
            ) : revisedAsset ? (
                <div
                    role="status"
                    className="space-y-3 rounded-xl border-2 border-slate-900 bg-emerald-50 p-4 text-sm text-slate-950"
                >
                    <p className="font-extrabold">
                        Versi revisi baru (v{revisedAsset.version_number}) berhasil dibuat!
                    </p>
                    <p className="text-xs text-slate-800">
                        <strong>{ASSET_TYPE_LABELS[revisedAsset.asset_type]}</strong> ·{' '}
                        {revisedAsset.title} kini tersimpan berstatus{' '}
                        <strong>{WORKFLOW_ITEM_STATUS_LABELS[revisedAsset.status]}</strong>.
                        Tinjau hasilnya terlebih dahulu sebelum mengajukan persetujuan.
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                        <Button variant="primary" to={paths.assetPreview}>
                            Lihat di Pratinjau Aset →
                        </Button>
                        <Button to={paths.approvalCenter}>Buka Pusat Persetujuan</Button>
                        <Button onClick={onClose}>Selesai &amp; Tutup Panel</Button>
                    </div>
                </div>
            ) : asset ? (
                <div className="space-y-4">
                    <div className="rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-3 text-xs text-slate-900">
                        <p className="font-extrabold text-slate-950">
                            {ASSET_TYPE_LABELS[asset.asset_type]} · {asset.title} (v
                            {asset.version_number})
                        </p>
                        <p className="mt-1 text-slate-700">
                            Status saat ini:{' '}
                            <strong>{WORKFLOW_ITEM_STATUS_LABELS[asset.status]}</strong>
                            {asset.is_current_version ? ' · Versi aktif' : ' · Versi usang'}
                        </p>
                    </div>

                    {isOutdated && (
                        <div
                            role="alert"
                            className="space-y-2 rounded-xl border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs text-slate-950"
                        >
                            <p className="font-extrabold">Versi aset ini sudah usang</p>
                            <p>
                                Sudah ada versi terbaru untuk aset ini sehingga revisi AI pada
                                versi lama diblokir. Buka Pratinjau Aset untuk memilih versi
                                aktif terbaru.
                            </p>
                            <Button size="sm" to={paths.assetPreview}>
                                Buka Pratinjau Aset →
                            </Button>
                        </div>
                    )}

                    {!isOutdated && !isStatusAllowed && (
                        <div
                            role="alert"
                            className="space-y-2 rounded-xl border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs text-slate-950"
                        >
                            <p className="font-extrabold">
                                Status aset belum memenuhi syarat revisi AI
                            </p>
                            <p>
                                Revisi dengan AI hanya dapat dijalankan untuk aset berstatus
                                Perlu Revisi, Disetujui, Difinalisasi, atau Dipublikasikan.
                                Status saat ini:{' '}
                                <strong>{WORKFLOW_ITEM_STATUS_LABELS[asset.status]}</strong>.
                            </p>
                            <Button size="sm" to={paths.assetPreview}>
                                Buka Pratinjau Aset →
                            </Button>
                        </div>
                    )}

                    {!isOutdated && isStatusAllowed && isContentEmpty && (
                        <div
                            role="alert"
                            className="rounded-xl border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs text-slate-950"
                        >
                            <p className="font-extrabold">Isi aset sumber kosong</p>
                            <p className="mt-0.5">
                                Lengkapi isi aset terlebih dahulu di Pratinjau Aset sebelum
                                menjalankan revisi dengan AI.
                            </p>
                        </div>
                    )}

                    {canExecute && asset.status !== 'revision_requested' && (
                        <div
                            role="note"
                            className="rounded-xl border-2 border-slate-900 bg-[#FFF7CC] p-3 text-xs leading-relaxed text-slate-950"
                        >
                            {asset.status === 'published' ? (
                                <>
                                    <strong>Peringatan:</strong> Portofolio{' '}
                                    <strong>v{asset.version_number}</strong> yang sudah{' '}
                                    <strong>Dipublikasikan</strong> tetap aktif selama proses
                                    revisi berlangsung hingga versi baru selesai dan kamu setujui
                                    kembali di Pusat Persetujuan.
                                </>
                            ) : (
                                <>
                                    <strong>Catatan:</strong> Aset{' '}
                                    <strong>v{asset.version_number}</strong> berstatus{' '}
                                    <strong>{WORKFLOW_ITEM_STATUS_LABELS[asset.status]}</strong>{' '}
                                    tidak akan ditimpa. AI akan membuat draf versi baru untuk kamu
                                    tinjau terlebih dahulu.
                                </>
                            )}
                        </div>
                    )}

                    <div>
                        <label
                            htmlFor="workspace-asset-revision-notes"
                            className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-slate-950"
                        >
                            <span>Catatan revisi untuk AI (wajib 5–1000 karakter)</span>
                            <span className="font-mono font-normal text-slate-600">
                                {notes.length}/{MAX_REVISION_NOTE}
                            </span>
                        </label>
                        <textarea
                            id="workspace-asset-revision-notes"
                            rows={4}
                            maxLength={MAX_REVISION_NOTE}
                            disabled={!canExecute || busy}
                            value={notes}
                            onChange={(e) => {
                                setNotes(e.target.value);
                                if (notesError) setNotesError('');
                                if (submitError) setSubmitError(null);
                            }}
                            placeholder="Contoh: Perhalus kalimat pembuka agar lebih ramah untuk pemilik UMKM dan tonjolkan estimasi waktu pengerjaan."
                            className="w-full resize-y rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-[#0A84FF] focus:outline-none disabled:bg-slate-100"
                        />
                        {notesError && (
                            <p role="alert" className="mt-1 text-xs font-bold text-red-700">
                                {notesError}
                            </p>
                        )}
                    </div>

                    {submitError && (
                        <div
                            role="alert"
                            className="rounded-xl border-2 border-[#FF2D20] bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-900"
                        >
                            {submitError}
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-300 pt-3">
                        <Button to={paths.assetPreview} disabled={busy}>
                            Batal &amp; Kembali
                        </Button>
                        <Button
                            variant="primary"
                            loading={runningRevision}
                            disabled={!canExecute || busy}
                            onClick={() => void handleSubmit()}
                        >
                            {runningRevision
                                ? 'Menjalankan Revisi…'
                                : 'Jalankan Revisi dengan AI →'}
                        </Button>
                    </div>
                </div>
            ) : null}

            <Modal
                open={confirmOpen && Boolean(asset)}
                title="Jalankan revisi aset?"
                onClose={() => setConfirmOpen(false)}
                footer={
                    <>
                        <Button onClick={() => setConfirmOpen(false)}>Batal</Button>
                        <Button variant="primary" onClick={() => void handleConfirmRevision()}>
                            Konfirmasi &amp; Jalankan
                        </Button>
                    </>
                }
            >
                <p className="text-sm leading-relaxed text-slate-800">
                    AI akan membuat draf versi baru untuk{' '}
                    <strong className="text-slate-950">{asset?.title}</strong>. Versi sumber
                    tidak akan ditimpa. Proses ini dapat memakan waktu beberapa menit.
                </p>
            </Modal>
        </section>
    );
}