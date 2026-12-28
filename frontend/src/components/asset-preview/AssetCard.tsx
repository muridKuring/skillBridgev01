import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { ApprovalStateContext } from '../../context/ApprovalStateContext';
import type { ApprovalItem } from '../../types/approval';
import {
    APPROVAL_ACTION_LABELS,
    ASSET_LOCK_REASON_MESSAGES,
    ASSET_TYPE_LABELS,
    WORKFLOW_ITEM_STATUS_LABELS,
} from '../../constants/labels';
import { paths } from '../../routes/paths';
import { assetService } from '../../services/assetService';
import {
    canCreateAssetRevision,
    canReviseAssetWithAi,
    isAssetEditLocked,
    type AssetApprovalActionType,
    type AssetStatus,
    type BusinessAssetDTO,
    type BusinessAssetType,
} from '../../types/asset';
import { cn } from '../../utils/cn';
import Button from '../ui/Button';
import Card from '../ui/Card';

const CARD_TONE: Record<BusinessAssetType, 'blue' | 'yellow' | undefined> = {
    portfolio_html: 'blue',
    proposal_pdf: undefined,
    pitch_draft: 'yellow',
};

const STATUS_STYLE: Record<AssetStatus, string> = {
    draft: 'bg-white text-slate-900',
    pending_approval: 'bg-[#FFF7CC] text-slate-950',
    approved: 'bg-emerald-200 text-slate-950',
    revision_requested: 'bg-orange-200 text-slate-950',
    rejected: 'bg-[#FF2D20] text-white',
    finalized: 'bg-slate-900 text-white',
    published: 'bg-[#0A84FF] text-white',
};

function stripLightMarkdown(raw: string): string {
    return raw
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/^\s*[-*]\s+/gm, '• ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength).trimEnd()}…`;
}

function getHtmlSummary(contentBody: string) {
    const bytes = new Blob([contentBody]).size;
    const sizeLabel =
        bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
    const isFullDocument =
        /<!doctype\s+html/i.test(contentBody) || /<html[\s>]/i.test(contentBody);
    return {
        sizeLabel,
        kindLabel: isFullDocument ? 'Dokumen HTML utuh' : 'Potongan HTML',
    };
}

type PortfolioActionState = 'none' | 'pending' | 'approved' | 'completed';

function resolvePortfolioActionState(
    asset: BusinessAssetDTO,
    actionType: 'export_asset_file' | 'publish_portfolio',
    approvalItems: ApprovalItem[],
    pendingActions: AssetApprovalActionType[],
): PortfolioActionState {
    if (actionType === 'publish_portfolio' && asset.status === 'published') {
        return 'completed';
    }

    const relevant = approvalItems.filter(
        (item) =>
            item.request.target_entity_type === 'business_asset' &&
            item.request.target_entity_id === asset.id &&
            item.request.action_type === actionType,
    );

    if (
        relevant.some(
            (item) =>
                item.request.decision === 'approved' &&
                item.execution?.execution_status === 'success',
        )
    ) {
        return 'completed';
    }

    if (
        pendingActions.includes(actionType) ||
        relevant.some((item) => item.request.decision === 'pending')
    ) {
        return 'pending';
    }

    if (relevant.some((item) => item.request.decision === 'approved')) {
        return 'approved';
    }

    return 'none';
}

interface AssetCardProps {
    asset: BusinessAssetDTO;
    index: number;
    pendingActions: AssetApprovalActionType[];
    revising: boolean;
    downloading: boolean;
    submittingActionKey: string | null;
    latestRevisionNote?: string | null;
    onReviseWithAi: (asset: BusinessAssetDTO) => void;
    onPreview: (asset: BusinessAssetDTO) => void;
    onEdit: (asset: BusinessAssetDTO) => void;
    onViewVersions: (asset: BusinessAssetDTO) => void;
    onRequestRevision: (asset: BusinessAssetDTO) => void;
    onDownload: (asset: BusinessAssetDTO) => void;
    onSubmitExport: (asset: BusinessAssetDTO) => void;
    onSubmitPublish: (asset: BusinessAssetDTO) => void;
    onOpenPitchSubmit: (asset: BusinessAssetDTO) => void;
    onSubmitExportAndPublish?: (asset: BusinessAssetDTO) => void;
}

export default function AssetCard({
    asset,
    index,
    pendingActions,
    revising,
    downloading,
    submittingActionKey,
    latestRevisionNote,
    onReviseWithAi,
    onPreview,
    onEdit,
    onViewVersions,
    onRequestRevision,
    onDownload,
    onSubmitExport,
    onSubmitPublish,
    onOpenPitchSubmit,
    onSubmitExportAndPublish,
}: AssetCardProps) {
    const editLocked = isAssetEditLocked(asset.status);
    const allowAiRevision = canReviseAssetWithAi(asset.status);
    const allowManualRevision = canCreateAssetRevision(asset.status);
    const isRevisionRequested = asset.status === 'revision_requested';
    const isPortfolio = asset.asset_type === 'portfolio_html';
    const isProposal = asset.asset_type === 'proposal_pdf';
    const isPublishedPortfolio = isPortfolio && asset.status === 'published';
    const canDownload =
        (isPortfolio || isProposal) &&
        (Boolean(asset.file_url) || isPublishedPortfolio);

    const exportPending = pendingActions.includes('export_asset_file');
    const publishPending = pendingActions.includes('publish_portfolio');
    const emailPending = pendingActions.includes('send_pitch_email');

    const exportKey = `${asset.id}:export_asset_file`;
    const publishKey = `${asset.id}:publish_portfolio`;
    const emailKey = `${asset.id}:send_pitch_email`;
    const approvalCtx = useContext(ApprovalStateContext);
    const approvalItems = approvalCtx?.items ?? [];

    const exportState: PortfolioActionState = isPortfolio
        ? resolvePortfolioActionState(
              asset,
              'export_asset_file',
              approvalItems,
              pendingActions,
          )
        : 'none';
    const publishState: PortfolioActionState = isPortfolio
        ? resolvePortfolioActionState(
              asset,
              'publish_portfolio',
              approvalItems,
              pendingActions,
          )
        : 'none';

    const exportNeeded = isPortfolio && exportState === 'none';
    const publishNeeded = isPortfolio && publishState === 'none';
    const hasMissingPortfolioAction =
        isPortfolio && (exportNeeded || publishNeeded);
    const bundleKey = `${asset.id}:export_and_publish`;

    const hasApprovedUnexecutedPortfolioAction =
        isPortfolio &&
        pendingActions.length === 0 &&
        (exportState === 'approved' || publishState === 'approved');

    const lockMessage =
        isPortfolio && asset.status === 'finalized' && publishNeeded
            ? 'Aset ini sudah diekspor dan dikunci. Kamu masih bisa mengajukan Publikasi untuk versi ini, atau gunakan Revisi dengan AI / Salin Draf Manual untuk mengubah isi.'
            : isPortfolio && asset.status === 'published' && exportNeeded
                ? 'Portofolio ini sudah dipublikasikan dan tetap aktif. Kamu masih bisa mengajukan Ekspor HTML untuk versi ini, atau gunakan Revisi dengan AI / Salin Draf Manual untuk pembaruan.'
                : (ASSET_LOCK_REASON_MESSAGES[asset.status] ?? null);
                
    const cardBusySubmitting =
        submittingActionKey !== null &&
        submittingActionKey.startsWith(`${asset.id}:`);
        
    const renderPortfolioSubmitButton = (primary: boolean) => {
        if (exportNeeded && publishNeeded) {
            return (
                <Button
                    variant={primary ? 'primary' : undefined}
                    loading={submittingActionKey === bundleKey}
                    disabled={cardBusySubmitting}
                    onClick={() =>
                        onSubmitExportAndPublish
                            ? onSubmitExportAndPublish(asset)
                            : onSubmitPublish(asset)
                    }
                >
                    Ajukan Ekspor &amp; Publikasi →
                </Button>
            );
        }
        if (exportNeeded) {
            return (
                <Button
                    variant={primary ? 'primary' : undefined}
                    loading={submittingActionKey === exportKey}
                    disabled={exportPending || cardBusySubmitting}
                    onClick={() => onSubmitExport(asset)}
                >
                    Ajukan Ekspor HTML →
                </Button>
            );
        }
        if (publishNeeded) {
            return (
                <Button
                    variant={primary ? 'primary' : undefined}
                    loading={submittingActionKey === publishKey}
                    disabled={publishPending || cardBusySubmitting}
                    onClick={() => onSubmitPublish(asset)}
                >
                    Ajukan Publikasi →
                </Button>
            );
        }
        return null;
    };

    const htmlMeta = isPortfolio ? getHtmlSummary(asset.content_body) : null;
    const bodySnippet = !isPortfolio
        ? truncateText(
            isProposal
                ? stripLightMarkdown(asset.content_body)
                : asset.content_body.trim(),
            210,
        )
        : '';

    return (
        <Card
            title={ASSET_TYPE_LABELS[asset.asset_type]}
            tone={CARD_TONE[asset.asset_type]}
            index={index}
            className="flex h-full flex-col"
            badge={
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <span className="inline-flex items-center rounded-full border-2 border-slate-900 bg-white px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
                        v{asset.version_number}
                    </span>
                    <span
                        className={cn(
                            'inline-flex items-center rounded-full border-2 border-slate-900 px-2.5 py-0.5 text-[11px] font-extrabold',
                            STATUS_STYLE[asset.status],
                        )}
                    >
                        {WORKFLOW_ITEM_STATUS_LABELS[asset.status]}
                    </span>
                </div>
            }
        >
            <div className="mb-5 flex-1 space-y-3">
                <h3 className="text-xl font-extrabold leading-snug tracking-tight text-slate-950">
                    {asset.title}
                </h3>

                {isPortfolio && htmlMeta ? (
                    <div className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-3 text-xs text-slate-800">
                        <p className="font-bold text-slate-950">
                            {htmlMeta.kindLabel} · {htmlMeta.sizeLabel}
                        </p>
                        <p className="mt-1">
                            {isPublishedPortfolio
                                ? 'Halaman publik sudah aktif dan aman dibuka di tab baru.'
                                : 'Buka Pratinjau Penuh untuk melihat tampilan terisolasi. Tautan publik tab baru aktif setelah disetujui & dipublikasikan.'}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-2">
                        {asset.asset_type === 'pitch_draft' && (
                            <p className="text-xs font-bold text-slate-700">
                                Penerima email ditentukan saat kamu menekan Ajukan Kirim Email.
                            </p>
                        )}
                        <p className="whitespace-pre-line rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-3 text-sm leading-relaxed text-slate-900">
                            {bodySnippet || 'Belum ada isi draf.'}
                        </p>
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                    <button
                        type="button"
                        onClick={() => onPreview(asset)}
                        className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]"
                    >
                        Pratinjau Penuh
                    </button>
                    <button
                        type="button"
                        onClick={() => onViewVersions(asset)}
                        className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]"
                    >
                        Riwayat Versi
                    </button>
                    {canDownload && (
                        <button
                            type="button"
                            disabled={downloading}
                            onClick={() => onDownload(asset)}
                            className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {downloading
                                ? 'Menyiapkan tautan…'
                                : isPortfolio
                                ? 'Unduh HTML'
                                : 'Unduh PDF'}
                        </button>
                    )}
                </div>

                {isPublishedPortfolio && (
                    <a
                        href={assetService.getPublicPortfolioUrl(asset.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center rounded-xl border-2 border-slate-900 bg-[#0A84FF] px-4 py-2.5 text-sm font-extrabold text-white shadow-[3px_3px_0px_#0f172a] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                    >
                        Buka Portofolio Publik ↗
                    </a>
                )}
            </div>

            <div className="mt-auto space-y-3 border-t-2 border-slate-900 pt-4">
                {pendingActions.length > 0 && (
                    <p
                        role="status"
                        className="rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs text-slate-900"
                    >
                        Menunggu keputusan untuk{' '}
                        <span className="font-extrabold">
                            {pendingActions
                                .map((act) => APPROVAL_ACTION_LABELS[act])
                                .join(', ')}
                        </span>{' '}
                        di{' '}
                        <Link
                            to={paths.approvalCenter}
                            className="font-extrabold text-slate-950 underline underline-offset-4"
                        >
                            Pusat Persetujuan
                        </Link>
                        .
                    </p>
                )}

                {hasApprovedUnexecutedPortfolioAction && (
                    <p
                        role="status"
                        className="rounded-lg border-2 border-slate-900 bg-emerald-50 px-3 py-2 text-xs text-slate-900"
                    >
                        Pengajuan{' '}
                        <span className="font-extrabold">
                            {[
                                exportState === 'approved' ? 'Ekspor HTML' : null,
                                publishState === 'approved' ? 'Publikasi Portofolio' : null,
                            ]
                                .filter(Boolean)
                                .join(' dan ')}
                        </span>{' '}
                        sudah disetujui dan siap dieksekusi di{' '}
                        <Link
                            to={paths.approvalCenter}
                            className="font-extrabold text-slate-950 underline underline-offset-4"
                        >
                            Pusat Persetujuan
                        </Link>
                        .
                    </p>
                )}

                {lockMessage && (
                    <p className="text-xs leading-relaxed text-slate-700">{lockMessage}</p>
                )}

                {isRevisionRequested && (
                    <div className="space-y-1 rounded-lg border-2 border-slate-900 bg-orange-50 px-3 py-2 text-xs text-slate-900">
                        <p className="font-extrabold">
                            Catatan revisi dari Pusat Persetujuan:
                        </p>
                        {latestRevisionNote ? (
                            <p className="break-words leading-relaxed">
                                “{latestRevisionNote}”
                            </p>
                        ) : (
                            <p className="text-slate-700">
                                Belum ada catatan tersimpan. Kamu bisa menuliskan catatan
                                saat menekan Revisi dengan AI atau mengedit draf secara
                                manual.
                            </p>
                        )}
                    </div>
                )}

                {asset.status === 'rejected' && (
                    <p className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-2 text-xs font-bold text-slate-900">
                        Kamu bisa mengedit versi ini langsung (status kembali ke Draf saat disimpan).
                    </p>
                )}

                {allowManualRevision ? (
                    <div className="space-y-2">
                        <Button
                            variant="primary"
                            disabled={revising || cardBusySubmitting}
                            onClick={() => onReviseWithAi(asset)}
                        >
                            Revisi dengan AI →
                        </Button>
                        {hasMissingPortfolioAction &&
                            renderPortfolioSubmitButton(false)}
                        <Button
                            loading={revising}
                            disabled={revising || cardBusySubmitting}
                            onClick={() => onRequestRevision(asset)}
                        >
                            Salin Draf Manual (v{asset.version_number + 1})
                        </Button>
                    </div>
                ) : isRevisionRequested && allowAiRevision ? (
                    <div className="space-y-2">
                        <Button
                            variant="primary"
                            disabled={cardBusySubmitting}
                            onClick={() => onReviseWithAi(asset)}
                        >
                            Revisi dengan AI →
                        </Button>
                        <Button
                            disabled={editLocked || cardBusySubmitting}
                            onClick={() => onEdit(asset)}
                        >
                            Edit Manual
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {isPortfolio ? (
                            hasMissingPortfolioAction ? (
                                exportNeeded && publishNeeded ? (
                                    <div className="space-y-2">
                                        {renderPortfolioSubmitButton(true)}
                                        <p className="text-[11px] leading-snug text-slate-600">
                                            Mengirim 2 pengajuan sekaligus: Ekspor HTML (Tingkat 2) dan Publikasi Portofolio (Tingkat 3).
                                        </p>
                                        <Button
                                            disabled={editLocked || cardBusySubmitting}
                                            onClick={() => onEdit(asset)}
                                        >
                                            Edit
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <Button
                                            disabled={editLocked || cardBusySubmitting}
                                            onClick={() => onEdit(asset)}
                                        >
                                            Edit
                                        </Button>
                                        {renderPortfolioSubmitButton(true)}
                                    </div>
                                )
                            ) : (
                                <div className="grid grid-cols-2 gap-2.5">
                                    <Button
                                        disabled={editLocked || cardBusySubmitting}
                                        onClick={() => onEdit(asset)}
                                    >
                                        Edit
                                    </Button>
                                    <Button variant="primary" disabled>
                                        Ekspor &amp; Publikasi Diajukan ✓
                                    </Button>
                                </div>
                            )
                        ) : (
                            <div className="grid grid-cols-2 gap-2.5">
                                <Button
                                    disabled={editLocked || cardBusySubmitting}
                                    onClick={() => onEdit(asset)}
                                >
                                    Edit
                                </Button>
                                {isProposal ? (
                                    <Button
                                        variant="primary"
                                        loading={submittingActionKey === exportKey}
                                        disabled={exportPending || cardBusySubmitting}
                                        onClick={() => onSubmitExport(asset)}
                                    >
                                        {exportPending
                                            ? 'Ekspor Diajukan ✓'
                                            : 'Ajukan Ekspor PDF →'}
                                    </Button>
                                ) : (
                                    <Button
                                        variant="primary"
                                        loading={submittingActionKey === emailKey}
                                        disabled={emailPending || cardBusySubmitting}
                                        onClick={() => onOpenPitchSubmit(asset)}
                                    >
                                        {emailPending
                                            ? 'Email Diajukan ✓'
                                            : 'Ajukan Kirim Email →'}
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </Card>
    );
}