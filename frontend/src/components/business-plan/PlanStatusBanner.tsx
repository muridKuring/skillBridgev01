import {
    PLAN_LOCK_REASON_MESSAGES,
    WORKFLOW_ITEM_STATUS_LABELS,
    formatLabel,
} from '../../constants/labels';
import { paths } from '../../routes/paths';
import type { WorkflowItemStatus } from '../../types/businessPlan';
import Badge from '../ui/Badge';
import Button from '../ui/Button';

interface PlanStatusBannerProps {
    status: WorkflowItemStatus;
    versionNumber: number;
    nextVersionNumber: number;
    opportunityTitle: string;
    selectedOpportunityTitle: string | null;
    hasOtherOpportunityPlan: boolean;
    isLocked: boolean;
    creatingRevision: boolean;
    onRequestRevision: () => void;
}

export default function PlanStatusBanner({
    status,
    versionNumber,
    nextVersionNumber,
    opportunityTitle,
    selectedOpportunityTitle,
    hasOtherOpportunityPlan,
    isLocked,
    creatingRevision,
    onRequestRevision,
}: PlanStatusBannerProps) {
    const statusLabel = formatLabel(WORKFLOW_ITEM_STATUS_LABELS, status);
    const needsApprovalLink = status === 'pending_approval' || status === 'approved';
    const isReturnedForEdit = status === 'revision_requested' || status === 'rejected';

    if (!isLocked && !isReturnedForEdit && !hasOtherOpportunityPlan) {
        return null;
    }

    return (
        <div className="space-y-3">
            {hasOtherOpportunityPlan && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-[#E8F3FF] px-5 py-4 shadow-[4px_4px_0px_#0f172a]">
                    <div className="max-w-2xl text-sm text-slate-900">
                        <p className="font-extrabold text-slate-950">
                            Peluang aktif terbaru belum memiliki rencana bisnis
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-800">
                            Peluang terpilih saat ini adalah{' '}
                            <strong>{selectedOpportunityTitle || 'peluang baru'}</strong>. Halaman ini
                            sementara menampilkan rencana aktif terakhir untuk{' '}
                            <strong>{opportunityTitle}</strong>.
                        </p>
                    </div>
                    <Button variant="info" size="sm" to={paths.aiWorkspace}>
                        Susun di Ruang Kerja AI →
                    </Button>
                </div>
            )}

            {isLocked && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-[#FFF8D6] px-5 py-4 shadow-[4px_4px_0px_#0f172a]">
                    <div className="max-w-2xl text-sm text-slate-900">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={status === 'pending_approval' ? 'blue' : 'yellow'}>
                                {statusLabel}
                            </Badge>
                            <span className="font-extrabold text-slate-950">
                                Rencana v{versionNumber} sedang dikunci
                            </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
                            {PLAN_LOCK_REASON_MESSAGES[status] ??
                                'Rencana ini tidak dapat diubah langsung. Buat versi revisi baru untuk melanjutkan pengeditan.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {needsApprovalLink && (
                            <Button variant="info" size="sm" to={paths.approvalCenter}>
                                Buka Pusat Persetujuan →
                            </Button>
                        )}
                        <Button
                            variant="primary"
                            size="sm"
                            loading={creatingRevision}
                            onClick={onRequestRevision}
                        >
                            Buat Versi Revisi Baru (v{nextVersionNumber})
                        </Button>
                    </div>
                </div>
            )}

            {!isLocked && isReturnedForEdit && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-red-50 px-5 py-4 shadow-[4px_4px_0px_#0f172a]">
                    <div className="max-w-2xl text-sm text-slate-900">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="red">{statusLabel}</Badge>
                            <span className="font-extrabold text-slate-950">
                                Rencana v{versionNumber} siap diperbaiki
                            </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
                            Kamu dapat memperbarui detail, checklist, maupun paket layanan. Setiap
                            perubahan yang disimpan akan mengembalikan status rencana ke{' '}
                            <strong>Draf</strong> agar siap diajukan ulang.
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}