import { useState } from 'react';
import {
    WORKFLOW_ITEM_STATUS_LABELS,
    formatLabel,
} from '../../constants/labels';
import type {
    PlanVersionDTO,
    WorkflowItemStatus,
} from '../../types/businessPlan';
import { cn } from '../../utils/cn';
import { formatRupiah } from '../../utils/formatCurrency';
import { formatStamp } from '../../utils/formatDate';
import Badge, { type BadgeTone } from '../ui/Badge';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

interface PlanVersionModalProps {
    open: boolean;
    onClose: () => void;
    currentPlanId: string;
    nextVersionNumber: number;
    versions: PlanVersionDTO[] | null;
    loading: boolean;
    error: string | null;
    creatingRevision: boolean;
    onRetryLoad: () => void;
    onRequestRevision: () => void;
}

function statusBadgeTone(status: WorkflowItemStatus): BadgeTone {
    if (status === 'approved' || status === 'finalized' || status === 'published') {
        return 'yellow';
    }
    if (status === 'pending_approval') return 'blue';
    if (status === 'rejected' || status === 'revision_requested') return 'red';
    return 'neutral';
}

function formatPackagePrice(amount: number, currency: string): string {
    const code = (currency || 'IDR').toUpperCase();
    if (code === 'IDR') return formatRupiah(amount);
    try {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: code,
            maximumFractionDigits: 2,
        }).format(amount);
    } catch {
        return `${code} ${amount.toLocaleString('id-ID')}`;
    }
}

/** Modal Riwayat Versi Rencana Bisnis (F10) bergaya neo-brutal Tailwind. */
export default function PlanVersionModal({
    open,
    onClose,
    currentPlanId,
    nextVersionNumber,
    versions,
    loading,
    error,
    creatingRevision,
    onRetryLoad,
    onRequestRevision,
}: PlanVersionModalProps) {
    const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);

    const resolvedList = versions ?? [];
    const activePreview =
        resolvedList.find((ver) => ver.id === selectedVersionId) ??
        resolvedList.find((ver) => ver.id === currentPlanId) ??
        resolvedList[0] ??
        null;

    return (
        <Modal
            open={open}
            onClose={onClose}
            title="Riwayat Versi Rencana Bisnis"
            footer={
                <>
                    <Button
                        variant="primary"
                        loading={creatingRevision}
                        onClick={onRequestRevision}
                    >
                        Buat Versi Revisi Baru (v{nextVersionNumber})
                    </Button>
                    <Button variant="secondary" onClick={onClose} disabled={creatingRevision}>
                        Tutup
                    </Button>
                </>
            }
        >
            {loading ? (
                <div className="space-y-2.5" aria-busy="true">
                    {[0, 1].map((i) => (
                        <div
                            key={i}
                            className="h-14 animate-pulse rounded-xl border-2 border-slate-900 bg-slate-100"
                        />
                    ))}
                </div>
            ) : error ? (
                <div className="space-y-3 rounded-xl border-2 border-slate-900 bg-red-50 p-4 text-xs text-red-900">
                    <p className="font-bold">{error}</p>
                    <Button size="sm" variant="secondary" onClick={onRetryLoad}>
                        Coba Muat Ulang
                    </Button>
                </div>
            ) : resolvedList.length === 0 ? (
                <p className="text-sm text-slate-600">
                    Belum ada catatan riwayat versi untuk rencana bisnis ini.
                </p>
            ) : (
                <div className="space-y-4">
                    <ol className="space-y-2">
                        {resolvedList.map((ver) => {
                            const isSelected = activePreview?.id === ver.id;
                            return (
                                <li key={ver.id}>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedVersionId(ver.id)}
                                        className={cn(
                                            'flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-slate-900 px-3.5 py-2.5 text-left transition-all',
                                            isSelected
                                                ? 'bg-[#FAF6EE] shadow-[3px_3px_0px_#0f172a]'
                                                : 'bg-white hover:bg-slate-50',
                                        )}
                                    >
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-extrabold text-slate-950">
                                                v{ver.version_number}
                                            </span>
                                            {ver.is_current_version && (
                                                <Badge tone="yellow">Aktif</Badge>
                                            )}
                                            <Badge tone={statusBadgeTone(ver.status)}>
                                                {formatLabel(WORKFLOW_ITEM_STATUS_LABELS, ver.status)}
                                            </Badge>
                                        </div>
                                        <span className="text-xs text-slate-600">
                                            {formatStamp(ver.updated_at || ver.created_at)}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>

                    {activePreview && (
                        <div className="space-y-3 rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-4 text-xs text-slate-800">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-sm font-extrabold text-slate-950">
                                    Ringkasan v{activePreview.version_number} (hanya baca)
                                </h3>
                                <span className="text-[11px] text-slate-600">
                                    Checklist selesai:{' '}
                                    <strong className="text-slate-950">
                                        {
                                            activePreview.checklist_items.filter(
                                                (item) => item.is_completed,
                                            ).length
                                        }
                                        /{activePreview.checklist_items.length}
                                    </strong>
                                </span>
                            </div>

                            <div>
                                <p className="font-bold text-slate-950">Deskripsi layanan</p>
                                <p className="mt-0.5">{activePreview.service_description}</p>
                            </div>

                            <div className="grid gap-2 sm:grid-cols-2">
                                <div>
                                    <p className="font-bold text-slate-950">Target klien</p>
                                    <p className="mt-0.5">{activePreview.target_client}</p>
                                </div>
                                <div>
                                    <p className="font-bold text-slate-950">Ruang lingkup</p>
                                    <p className="mt-0.5">{activePreview.scope_of_work}</p>
                                </div>
                            </div>

                            {activePreview.service_packages.length > 0 && (
                                <div>
                                    <p className="mb-1.5 font-bold text-slate-950">Paket layanan</p>
                                    <ul className="space-y-1">
                                        {activePreview.service_packages.map((pkg) => (
                                            <li
                                                key={pkg.id}
                                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                            >
                                                <span className="font-bold text-slate-950">
                                                    {pkg.tier_name}{' '}
                                                    <span className="font-normal text-slate-600">
                                                        (±{Math.round(pkg.estimated_hours * 10) / 10} jam)
                                                    </span>
                                                </span>
                                                <span className="font-extrabold text-slate-950">
                                                    {formatPackagePrice(pkg.price_amount, pkg.currency)}
                                                    {pkg.is_estimate ? ' · ESTIMASI' : ''}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}

                    <p className="text-[11px] text-slate-600">
                        Membuat versi revisi baru akan menyalin rencana aktif saat ini menjadi versi{' '}
                        <strong className="text-slate-950">v{nextVersionNumber}</strong> berstatus
                        Draf, tanpa menghapus catatan versi sebelumnya.
                    </p>
                </div>
            )}
        </Modal>
    );
}