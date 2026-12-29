import type { ApprovalDecisionAction } from '../../types/approval';
import Button from '../ui/Button';

interface ApprovalActionsProps {
  /** Keputusan yang sedang diproses untuk kartu ini */
  busyDecision: ApprovalDecisionAction | null;
  /** true jika ada kartu lain yang sedang diproses */
  locked: boolean;
  approveDisabled: boolean;
  hint?: string;
  onApprove: () => void;
  onRevise: () => void;
  onReject: () => void;
}

export default function ApprovalActions({
  busyDecision,
  locked,
  approveDisabled,
  hint,
  onApprove,
  onRevise,
  onReject,
}: ApprovalActionsProps) {
  const off = locked || busyDecision !== null;

  return (
    <div className="mt-4 border-t border-slate-300 pt-4">
      {hint && (
        <p role="status" className="mb-3 text-xs font-bold text-slate-700">
          {hint}
        </p>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        <Button
          variant="primary"
          onClick={onApprove}
          loading={busyDecision === 'approved'}
          disabled={off || approveDisabled}
          className="w-full"
        >
          Setuju
        </Button>
        <Button
          onClick={onRevise}
          loading={busyDecision === 'revision_requested'}
          disabled={off}
          className="w-full"
        >
          Revisi
        </Button>
        <Button
          variant="danger"
          onClick={onReject}
          loading={busyDecision === 'rejected'}
          disabled={off}
          className="w-full"
        >
          Tolak
        </Button>
      </div>
    </div>
  );
}