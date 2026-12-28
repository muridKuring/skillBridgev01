import type { ReactNode } from 'react';
import Button from './Button';
import Modal from './Modal';

interface WhyReasoningModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  reasons: string[];
  /** Mis. <ConfidenceBadge /> */
  badge?: ReactNode;
  caveat?: string;
  /** Tombol aksi tambahan di footer, mis. "Pilih Ide Ini" */
  action?: ReactNode;
}

/** Penjelasan "Kenapa?" di balik hasil agen. */
export default function WhyReasoningModal({ open, onClose, title, reasons, badge, caveat, action }: WhyReasoningModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      scrollMode="overlay"
      compactMobile
      footer={
        <>
          {action}
          <Button variant={action ? 'secondary' : 'primary'} onClick={onClose}>
            Mengerti
          </Button>
        </>
      }
    >
      {badge && <div className="mb-3">{badge}</div>}
      <ul className="space-y-2.5">
        {reasons.map((r) => (
          <li key={r} className="flex gap-2.5">
            <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-sm border-2 border-slate-900 bg-[#FFD600]" />
            <span>{r}</span>
          </li>
        ))}
      </ul>
      {caveat && (
        <p className="mt-4 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-3 text-xs text-slate-700">{caveat}</p>
      )}
    </Modal>
  );
}