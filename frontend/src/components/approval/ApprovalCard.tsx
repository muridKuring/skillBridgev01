import { useState } from 'react';
import { useAuth } from '../../context/useAuth';
import type { Approval, ApprovalDecision, EmailQuota } from '../../types/approval';
import type { Asset } from '../../types/asset';
import { formatStamp } from '../../utils/formatDate';
import AssetPreviewModal from '../asset-preview/AssetPreviewModal';
import Badge from '../ui/Badge';
import Card from '../ui/Card';
import Input from '../ui/Input';
import ApprovalActions from './ApprovalActions';
import EmailPitchPreview from './EmailPitchPreview';
import FinalConfirmCheckbox from './FinalConfirmCheckbox';

interface ApprovalCardProps {
  approval: Approval;
  asset: Asset;
  quota: EmailQuota;
  index: number;
  busyDecision: ApprovalDecision | null;
  locked: boolean;
  onDecide: (decision: ApprovalDecision, note: string) => void;
}

export default function ApprovalCard({ approval, asset, quota, index, busyDecision, locked, onDecide }: ApprovalCardProps) {
  const { user } = useAuth();
  const noteKey = `sb_approval_note_${user?.id ?? 'guest'}_${approval.id}`;
  const [note, setNote] = useState(() => {
    try {
      return localStorage.getItem(noteKey) ?? '';
    } catch {
      return '';
    }
  });
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  const tier3 = approval.tier === 3;
  const quotaFull = tier3 && quota.sent >= quota.limit;
  const approveDisabled = tier3 && (!confirmed || quotaFull);
  const hint = quotaFull
    ? `Batas email harian tercapai (${quota.sent}/${quota.limit}). Coba lagi besok.`
    : tier3 && !confirmed
      ? 'Centang konfirmasi akhir untuk mengaktifkan Setuju.'
      : undefined;

  const revise = () => {
    if (!note.trim()) {
      setError('Tulis catatan revisi dulu agar agen tahu apa yang perlu diubah.');
      return;
    }
    onDecide('revise', note);
  };

  return (
    <Card
      title={`Tingkat ${approval.tier} · ${approval.title}`}
      tone={tier3 ? 'red' : 'yellow'}
      index={index}
      className="h-full"
    >
      {asset.kind === 'pitch' ? (
        <EmailPitchPreview pitch={asset} quota={quota} />
      ) : (
        <p className="text-sm text-slate-800">{approval.detail}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge mono className="bg-white">
          {approval.tool}
        </Badge>
        <Badge tone="blue">Menunggu Approval</Badge>
        <span className="text-[11px] text-slate-600">Diajukan {formatStamp(approval.requestedAt)}</span>
        {!tier3 && (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="cursor-pointer text-xs font-extrabold text-slate-950 underline underline-offset-4 hover:text-[#0A84FF]"
          >
            Pratinjau penuh
          </button>
        )}
      </div>

      {tier3 && (
        <div className="mt-4">
          <FinalConfirmCheckbox checked={confirmed} onChange={setConfirmed} onPreview={() => setPreviewOpen(true)} />
        </div>
      )}

      <div className="mt-4">
        <Input
          label="Catatan revisi"
          placeholder="Opsional…"
          value={note}
          onChange={(e) => {
            const next = e.target.value;
            setNote(next);
            try {
              if (next) localStorage.setItem(noteKey, next);
              else localStorage.removeItem(noteKey);
            } catch {
              // Keep the note editable in the current page if storage is unavailable.
            }
            setError('');
          }}
          error={error}
          maxLength={200}
          autoComplete="off"
        />
      </div>

      <div className="mt-auto">
        <ApprovalActions
          busyDecision={busyDecision}
          locked={locked}
          approveDisabled={approveDisabled}
          hint={hint}
          onApprove={() => onDecide('approve', note)}
          onRevise={revise}
          onReject={() => onDecide('reject', note)}
        />
      </div>

      <AssetPreviewModal asset={previewOpen ? asset : null} onClose={() => setPreviewOpen(false)} />
    </Card>
  );
}