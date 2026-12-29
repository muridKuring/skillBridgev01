import type { ReactNode } from 'react';
import Button from './Button';
import Modal from './Modal';

interface ApprovalModalProps {
  open: boolean;
  title: string;
  description: ReactNode;
  warning?: string;
  cancelLabel?: string;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Dialog konfirmasi untuk keputusan yang berdampak (kirim email, tolak). */
export default function ApprovalModal({
  open,
  title,
  description,
  warning,
  cancelLabel = 'Batal',
  confirmLabel,
  tone = 'primary',
  busy = false,
  onConfirm,
  onClose,
}: ApprovalModalProps) {
  return (
    <Modal
      open={open}
      title={title}
      tone={tone === 'danger' ? 'red' : 'yellow'}
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p>{description}</p>
      {warning && (
        <p className="mt-3 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
          {warning}
        </p>
      )}
    </Modal>
  );
}