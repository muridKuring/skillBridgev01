import {
    ASSET_TYPE_LABELS,
    WORKFLOW_ITEM_STATUS_LABELS,
} from '../../constants/labels';
import {
    canCreateAssetRevision,
    canReviseAssetWithAi,
    type AssetVersionDTO,
    type BusinessAssetDTO,
} from '../../types/asset';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

const DATE_FORMATTER = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

function formatTimestamp(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '-';
    return DATE_FORMATTER.format(date);
}

interface AssetVersionModalProps {
    asset: BusinessAssetDTO | null;
    versions: AssetVersionDTO[];
    loading: boolean;
    errorMessage: string | null;
    revising: boolean;
    onRetry: () => void;
    onRequestRevision: (asset: BusinessAssetDTO) => void;
    onReviseWithAi: (asset: BusinessAssetDTO) => void;
    onClose: () => void;
}

export default function AssetVersionModal({
    asset,
    versions,
    loading,
    errorMessage,
    revising,
    onRetry,
    onRequestRevision,
    onReviseWithAi,
    onClose,
}: AssetVersionModalProps) {
    if (!asset) return null;

    return (
        <Modal
            open
            size="lg"
            tone={asset.asset_type === 'portfolio_html' ? 'blue' : 'yellow'}
            title={`Riwayat Versi · ${ASSET_TYPE_LABELS[asset.asset_type]}`}
            onClose={onClose}
            footer={
                <>
                    {canReviseAssetWithAi(asset.status) && (
                        <Button
                            variant="primary"
                            disabled={revising}
                            onClick={() => onReviseWithAi(asset)}
                        >
                            Revisi dengan AI →
                        </Button>
                    )}
                    {canCreateAssetRevision(asset.status) && (
                        <Button
                            loading={revising}
                            disabled={revising}
                            onClick={() => onRequestRevision(asset)}
                        >
                            Salin Draf Manual (v{asset.version_number + 1})
                        </Button>
                    )}
                    <Button
                        variant={canReviseAssetWithAi(asset.status) ? undefined : 'primary'}
                        onClick={onClose}
                    >
                        Tutup
                    </Button>
                </>
            }
        >
            {loading ? (
                <div className="space-y-3 py-4">
                    {[0, 1].map((idx) => (
                        <div
                            key={idx}
                            className="h-20 animate-pulse rounded-xl border-2 border-slate-900 bg-[#FAF6EE]"
                        />
                    ))}
                </div>
            ) : errorMessage ? (
                <div className="space-y-3 rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-4">
                    <p className="text-sm font-bold text-[#FF2D20]">{errorMessage}</p>
                    <Button onClick={onRetry}>Coba Lagi</Button>
                </div>
            ) : versions.length === 0 ? (
                <p className="py-4 text-sm text-slate-700">
                    Belum ada riwayat versi yang tercatat untuk aset ini.
                </p>
            ) : (
                <ul className="space-y-3">
                    {versions.map((ver) => (
                        <li
                            key={ver.id}
                            className="rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-4"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center rounded-full border-2 border-slate-900 bg-white px-2.5 py-0.5 text-xs font-extrabold text-slate-950">
                                        v{ver.version_number}
                                    </span>
                                    {ver.is_current_version && (
                                        <span className="inline-flex items-center rounded-full border-2 border-slate-900 bg-[#FFD600] px-2.5 py-0.5 text-xs font-extrabold text-slate-950">
                                            Aktif
                                        </span>
                                    )}
                                    <span className="inline-flex items-center rounded-full border-2 border-slate-900 bg-white px-2.5 py-0.5 text-xs font-bold text-slate-800">
                                        {WORKFLOW_ITEM_STATUS_LABELS[ver.status]}
                                    </span>
                                </div>
                                <span className="text-xs text-slate-600">
                                    {formatTimestamp(ver.updated_at || ver.created_at)}
                                </span>
                            </div>

                            <h4 className="mt-2 text-sm font-extrabold text-slate-950">
                                {ver.title}
                            </h4>

                            <details className="mt-2">
                                <summary className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]">
                                    Lihat isi versi ini (hanya-baca)
                                </summary>
                                <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border-2 border-slate-900 bg-white p-3 font-mono text-xs text-slate-900">
                                    {ver.content_body}
                                </pre>
                            </details>
                        </li>
                    ))}
                </ul>
            )}
        </Modal>
    );
}