import { useState } from 'react';
import { ASSET_TYPE_LABELS } from '../../constants/labels';
import type { BusinessAssetDTO, UpdateAssetPayload } from '../../types/asset';
import type { ActionResult } from '../../types/skill';
import { cn } from '../../utils/cn';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Modal from '../ui/Modal';

interface AssetEditFormProps {
    asset: BusinessAssetDTO;
    saving: boolean;
    onSave: (assetId: string, payload: UpdateAssetPayload) => Promise<ActionResult>;
    onClose: () => void;
}

function AssetEditForm({ asset, saving, onSave, onClose }: AssetEditFormProps) {
    const [title, setTitle] = useState(asset.title);
    const [contentBody, setContentBody] = useState(asset.content_body);
    const [errors, setErrors] = useState<{
        title?: string;
        content_body?: string;
        submit?: string;
    }>({});
    const [confirmDiscard, setConfirmDiscard] = useState(false);

    const isPortfolio = asset.asset_type === 'portfolio_html';
    const isPitch = asset.asset_type === 'pitch_draft';
    const trimmedTitle = title.trim();
    const trimmedBody = contentBody.trim();
    const dirty =
        trimmedTitle !== asset.title.trim() ||
        contentBody !== asset.content_body;

    const handleCloseAttempt = () => {
        if (saving) return;
        if (dirty && !confirmDiscard) {
            setConfirmDiscard(true);
            return;
        }
        onClose();
    };

    const handleSubmit = async () => {
        const nextErrors: typeof errors = {};
        if (trimmedTitle.length < 3) {
            nextErrors.title = 'Judul minimal 3 karakter.';
        }
        if (trimmedBody.length < 10) {
            nextErrors.content_body = 'Isi aset minimal 10 karakter.';
        }
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        const payload: UpdateAssetPayload = {};
        if (trimmedTitle !== asset.title) payload.title = trimmedTitle;
        if (contentBody !== asset.content_body) payload.content_body = contentBody;

        if (Object.keys(payload).length === 0) {
            onClose();
            return;
        }

        const res = await onSave(asset.id, payload);
        if (res.ok) {
            onClose();
        } else {
            setErrors({ submit: res.message });
        }
    };

    return (
        <Modal
            open
            size="lg"
            tone={isPortfolio ? 'blue' : 'yellow'}
            title={`Edit ${ASSET_TYPE_LABELS[asset.asset_type]} (v${asset.version_number})`}
            onClose={handleCloseAttempt}
            footer={
                confirmDiscard ? (
                    <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2">
                        <p className="text-xs font-extrabold text-slate-950">
                            Buang perubahan yang belum disimpan?
                        </p>
                        <div className="flex gap-2">
                            <Button onClick={() => setConfirmDiscard(false)}>
                                Tetap Edit
                            </Button>
                            <Button variant="primary" onClick={onClose}>
                                Buang Perubahan
                            </Button>
                        </div>
                    </div>
                ) : (
                    <>
                        <Button disabled={saving} onClick={handleCloseAttempt}>
                            Batal
                        </Button>
                        <Button variant="primary" loading={saving} onClick={handleSubmit}>
                            Simpan Perubahan
                        </Button>
                    </>
                )
            }
        >
            <div className="space-y-4">
                {(asset.status === 'revision_requested' ||
                    asset.status === 'rejected') && (
                    <p className="rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
                        Menyimpan perubahan pada status ini akan mengembalikan status aset
                        ke <strong>Draf</strong> sehingga siap diajukan ulang.
                    </p>
                )}

                {errors.submit && (
                    <p
                        role="alert"
                        className="rounded-lg border-2 border-slate-900 bg-[#FF2D20] px-3 py-2 text-xs font-bold text-white"
                    >
                        {errors.submit}
                    </p>
                )}

                <Input
                    label={isPitch ? 'Subjek Default Email' : 'Judul Aset'}
                    value={title}
                    onChange={(e) => {
                        setTitle(e.target.value);
                        if (confirmDiscard) setConfirmDiscard(false);
                    }}
                    error={errors.title}
                    hint="Minimal 3 karakter."
                />

                <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                            htmlFor={`asset-content-${asset.id}`}
                            className="text-xs font-bold text-slate-950"
                        >
                            {isPortfolio
                                ? 'Kode HTML Portofolio'
                                : isPitch
                                ? 'Isi Pesan Pitch'
                                : 'Naskah Proposal (Markdown Ringan)'}
                        </label>
                        <span className="font-mono text-[11px] text-slate-600">
                            {trimmedBody.length} karakter
                        </span>
                    </div>
                    <textarea
                        id={`asset-content-${asset.id}`}
                        rows={isPortfolio ? 14 : 10}
                        value={contentBody}
                        disabled={saving}
                        onChange={(e) => {
                            setContentBody(e.target.value);
                            if (confirmDiscard) setConfirmDiscard(false);
                        }}
                        className={cn(
                            'w-full rounded-lg border-2 border-slate-900 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#0A84FF] disabled:opacity-60',
                            isPortfolio && 'font-mono text-xs',
                        )}
                    />
                    {errors.content_body ? (
                        <p className="mt-1 text-xs font-bold text-[#FF2D20]">
                            {errors.content_body}
                        </p>
                    ) : (
                        <p className="mt-1 text-xs text-slate-600">
                            {isPortfolio
                                ? 'Mendukung dokumen HTML utuh maupun potongan HTML. Minimal 10 karakter.'
                                : asset.asset_type === 'proposal_pdf'
                                    ? 'Mendukung heading (#, ##, ###), bullet (- atau *), dan teks tebal (**teks**). Minimal 10 karakter.'
                                    : 'Email penerima diisi saat kamu mengajukan kirim email. Minimal 10 karakter.'}
                        </p>
                    )}
                </div>
            </div>
        </Modal>
    );
}

interface AssetEditModalProps {
    asset: BusinessAssetDTO | null;
    saving: boolean;
    onSave: (assetId: string, payload: UpdateAssetPayload) => Promise<ActionResult>;
    onClose: () => void;
}

export default function AssetEditModal({
    asset,
    saving,
    onSave,
    onClose,
}: AssetEditModalProps) {
    if (!asset) return null;

    return (
        <AssetEditForm
            key={`${asset.id}:${asset.version_number}:${asset.updated_at}`}
            asset={asset}
            saving={saving}
            onSave={onSave}
            onClose={onClose}
        />
    );
}