import { useState } from 'react';
import type { RerunWorkflowKind } from '../../types/agent';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

const MAX_NOTE_LENGTH = 500;

const RERUN_META: Record<
    RerunWorkflowKind,
    { title: string; detail: string; placeholder: string; confirmLabel: string }
> = {
    skill_opportunity: {
        title: 'Jalankan ulang Analisis & Riset?',
        detail:
            'Agen akan membaca ulang Profil Skill yang tersimpan saat ini, lalu menyusun analisis dan 3–5 peluang baru.',
        placeholder:
            'Contoh: Fokuskan riset peluang pada UMKM kuliner atau jasa lokal sekitar.',
        confirmLabel: 'Jalankan Ulang',
    },
    business_plan: {
        title: 'Susun ulang Rencana Bisnis?',
        detail:
            'Agen akan menyusun rencana bisnis, daftar periksa, dan paket layanan baru untuk peluang yang sedang dipilih.',
        placeholder:
            'Contoh: Utamakan paket harga terjangkau dengan pengerjaan maksimal 7 hari.',
        confirmLabel: 'Susun Ulang',
    },
    asset_generation: {
        title: 'Buat ulang Draf Aset Bisnis?',
        detail:
            'Agen akan membuat draf portofolio HTML, proposal PDF, dan email penawaran baru (eksekusi eksternal tetap menunggu persetujuanmu).',
        placeholder:
            'Contoh: Gunakan gaya bahasa formal-ramah dan tonjolkan portofolio responsif.',
        confirmLabel: 'Buat Ulang',
    },
};

interface WorkflowRerunModalProps {
    kind: RerunWorkflowKind;
    busy?: boolean;
    onConfirm: (note?: string) => void;
    onClose: () => void;
}

export default function WorkflowRerunModal({
    kind,
    busy = false,
    onConfirm,
    onClose,
}: WorkflowRerunModalProps) {
    const [note, setNote] = useState('');
    const meta = RERUN_META[kind];

    return (
        <Modal
            open
            tone="yellow"
            title={meta.title}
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
                        {meta.confirmLabel}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <p className="text-sm leading-relaxed text-slate-800">{meta.detail}</p>

                <p className="rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold leading-relaxed text-slate-900">
                    Hasil terbaru akan menggantikan tampilan aktif saat ini, sementara
                    riwayat analisis atau versi sebelumnya tetap tersimpan di database.
                    Proses ini memakan waktu beberapa menit dan menggunakan kuota AI.
                </p>

                <div>
                    <div className="mb-1.5 flex items-center justify-between">
                        <label
                            htmlFor={`rerun-note-${kind}`}
                            className="text-xs font-extrabold text-slate-950"
                        >
                            Catatan fokus untuk percobaan ulang ini (opsional)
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