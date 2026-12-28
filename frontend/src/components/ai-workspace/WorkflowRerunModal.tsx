import { useState } from 'react';
import type { RerunWorkflowKind } from '../../types/agent';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

const MAX_NOTE_LENGTH = 500;

const RERUN_META: Record<
    RerunWorkflowKind,
    {
        runTitle: string;
        rerunTitle: string;
        runDetail: string;
        rerunDetail: string;
        placeholder: string;
        runConfirmLabel: string;
        rerunConfirmLabel: string;
    }
> = {
    skill_opportunity: {
        runTitle: 'Jalankan Analisis & Riset?',
        rerunTitle: 'Jalankan ulang Analisis & Riset?',
        runDetail:
            'Agen akan membaca Profil Skill tersimpan, menganalisis kekuatanmu, lalu meriset peluang yang relevan.',
        rerunDetail:
            'Agen akan membaca ulang Profil Skill yang tersimpan saat ini, lalu menyusun analisis dan 3–5 peluang baru.',
        placeholder:
            'Contoh: Fokuskan riset peluang pada UMKM kuliner atau jasa lokal sekitar.',
        runConfirmLabel: 'Jalankan Analisis',
        rerunConfirmLabel: 'Jalankan Ulang',
    },
    business_plan: {
        runTitle: 'Susun Rencana Bisnis?',
        rerunTitle: 'Susun ulang Rencana Bisnis?',
        runDetail:
            'Agen akan menyusun rencana bisnis, daftar periksa, dan paket layanan untuk peluang yang sedang dipilih.',
        rerunDetail:
            'Agen akan menyusun rencana bisnis, daftar periksa, dan paket layanan baru untuk peluang yang sedang dipilih.',
        placeholder:
            'Contoh: Utamakan paket harga terjangkau dengan pengerjaan maksimal 7 hari.',
        runConfirmLabel: 'Susun Rencana',
        rerunConfirmLabel: 'Susun Ulang',
    },
    asset_generation: {
        runTitle: 'Buat Draf Aset Bisnis?',
        rerunTitle: 'Buat ulang Draf Aset Bisnis?',
        runDetail:
            'Agen akan membuat draf portofolio HTML, proposal PDF, dan email penawaran berdasarkan rencana bisnis aktif.',
        rerunDetail:
            'Agen akan membuat draf portofolio HTML, proposal PDF, dan email penawaran baru (eksekusi eksternal tetap menunggu persetujuanmu).',
        placeholder:
            'Contoh: Gunakan gaya bahasa formal-ramah dan tonjolkan portofolio responsif.',
        runConfirmLabel: 'Buat Draf',
        rerunConfirmLabel: 'Buat Ulang',
    },
};

interface WorkflowRerunModalProps {
    kind: RerunWorkflowKind;
    rerun?: boolean;
    initialNote?: string;
    busy?: boolean;
    onConfirm: (note?: string) => void;
    onClose: () => void;
}

export default function WorkflowRerunModal({
    kind,
    rerun = true,
    initialNote = '',
    busy = false,
    onConfirm,
    onClose,
}: WorkflowRerunModalProps) {
    const [note, setNote] = useState(initialNote);
    const meta = RERUN_META[kind];

    return (
        <Modal
            open
            tone="yellow"
            title={rerun ? meta.rerunTitle : meta.runTitle}
            onClose={busy ? () => undefined : onClose}
            footer={
                <>
                    <Button onClick={onClose} disabled={busy}>
                        Batal
                    </Button>
                    <Button
                        variant="primary"
                        loading={busy}
                        disabled={busy}
                        onClick={() => onConfirm(note.trim() || undefined)}
                    >
                        {rerun ? meta.rerunConfirmLabel : meta.runConfirmLabel}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <p className="text-sm leading-relaxed text-slate-800">
                    {rerun ? meta.rerunDetail : meta.runDetail}
                </p>

                <p className="rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold leading-relaxed text-slate-900">
                    {rerun
                        ? 'Hasil baru akan memperbarui tampilan aktif; riwayat sebelumnya tetap tersimpan. '
                        : ''}
                    Proses ini dapat memakan waktu beberapa menit dan menggunakan kuota AI.
                    Ekspor, publikasi, dan email tetap menunggu persetujuanmu.
                </p>

                <div>
                    <div className="mb-1.5 flex items-center justify-between">
                        <label
                            htmlFor={`rerun-note-${kind}`}
                            className="text-xs font-extrabold text-slate-950"
                        >
                            Catatan tambahan untuk agen (opsional)
                        </label>
                        <span className="text-[11px] font-bold text-slate-500">
                            {note.trim().length}/{MAX_NOTE_LENGTH}
                        </span>
                    </div>
                    <textarea
                        id={`rerun-note-${kind}`}
                        rows={3}
                        maxLength={MAX_NOTE_LENGTH}
                        disabled={busy}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={meta.placeholder}
                        className="w-full rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-2 text-sm text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0A84FF] disabled:opacity-60"
                    />
                </div>
            </div>
        </Modal>
    );
}