import { useState } from 'react';
import type {
    BusinessAssetDTO,
    SubmitAssetApprovalPayload,
} from '../../types/asset';
import type { ActionResult } from '../../types/skill';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Modal from '../ui/Modal';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface PitchSubmitFormProps {
    asset: BusinessAssetDTO;
    submitting: boolean;
    onSubmit: (payload: SubmitAssetApprovalPayload) => Promise<ActionResult>;
    onClose: () => void;
}

function PitchSubmitForm({
    asset,
    submitting,
    onSubmit,
    onClose,
}: PitchSubmitFormProps) {
    const [recipientEmail, setRecipientEmail] = useState('');
    const [recipientName, setRecipientName] = useState('');
    const [emailSubject, setEmailSubject] = useState(asset.title);
    const [errors, setErrors] = useState<{
        recipient_email?: string;
        recipient_name?: string;
        email_subject?: string;
        submit?: string;
    }>({});

    const handleSubmit = async () => {
        const email = recipientEmail.trim();
        const name = recipientName.trim();
        const subject = emailSubject.trim();

        const nextErrors: typeof errors = {};
        if (!EMAIL_RE.test(email)) {
            nextErrors.recipient_email = 'Masukkan alamat email penerima yang valid.';
        }
        if (name.length > 120) {
            nextErrors.recipient_name = 'Nama penerima maksimal 120 karakter.';
        }
        if (subject.length > 0 && (subject.length < 3 || subject.length > 200)) {
            nextErrors.email_subject = 'Subjek email harus 3–200 karakter.';
        }

        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        const payload: SubmitAssetApprovalPayload = {
            target_entity_type: 'business_asset',
            target_entity_id: asset.id,
            action_type: 'send_pitch_email',
            action_metadata: {
                recipient_email: email,
                ...(name ? { recipient_name: name } : {}),
                ...(subject ? { email_subject: subject } : {}),
            },
        };

        const res = await onSubmit(payload);
        if (res.ok) {
            onClose();
        } else {
            setErrors({ submit: res.message });
        }
    };

    return (
        <Modal
            open
            tone="yellow"
            title="Ajukan Kirim Email Pitch"
            onClose={() => {
                if (!submitting) onClose();
            }}
            footer={
                <>
                    <Button disabled={submitting} onClick={onClose}>
                        Batal
                    </Button>
                    <Button variant="primary" loading={submitting} onClick={handleSubmit}>
                        Kirim ke Pusat Persetujuan
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <p className="rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs leading-relaxed text-slate-900">
                    <strong>Aksi Tingkat 3 (Eksternal):</strong> pengajuan ini{' '}
                    <strong>belum mengirim email</strong>. Kamu tetap perlu menyetujui dan
                    mengeksekusinya di Pusat Persetujuan.
                </p>

                {errors.submit && (
                    <p
                        role="alert"
                        className="rounded-lg border-2 border-slate-900 bg-[#FF2D20] px-3 py-2 text-xs font-bold text-white"
                    >
                        {errors.submit}
                    </p>
                )}

                <Input
                    label="Email Penerima *"
                    type="email"
                    placeholder="nama@usaha.com"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    error={errors.recipient_email}
                />

                <Input
                    label="Nama Penerima (Opsional)"
                    placeholder="Contoh: Ibu Yoyoh / Pemilik Warung Es Tebu"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    error={errors.recipient_name}
                />

                <Input
                    label="Subjek Email (Opsional)"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    error={errors.email_subject}
                    hint="Bawaan mengikuti judul draf (3–200 karakter)."
                />
            </div>
        </Modal>
    );
}

interface PitchSubmitModalProps {
    asset: BusinessAssetDTO | null;
    submitting: boolean;
    onSubmit: (payload: SubmitAssetApprovalPayload) => Promise<ActionResult>;
    onClose: () => void;
}

export default function PitchSubmitModal({
    asset,
    submitting,
    onSubmit,
    onClose,
}: PitchSubmitModalProps) {
    if (!asset) return null;

    return (
        <PitchSubmitForm
            key={asset.id}
            asset={asset}
            submitting={submitting}
            onSubmit={onSubmit}
            onClose={onClose}
        />
    );
}