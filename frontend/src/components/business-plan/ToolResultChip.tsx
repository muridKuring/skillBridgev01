import { TOOL_CHIP_STATUS_LABELS } from '../../constants/labels';
import type { ToolChipStatus } from '../../types/businessPlan';
import { cn } from '../../utils/cn';

interface ToolResultChipProps {
  tool: string;
  status: ToolChipStatus;
}

const DOT_CLASS: Record<ToolChipStatus, string> = {
  idle: 'bg-slate-300',
  running: 'animate-pulse bg-[#0A84FF]',
  success: 'bg-green-400',
  error: 'bg-[#FF2D20]',
};

/** Menunjukkan status eksekusi nyata dari tool kalkulasi harga di server. */
export default function ToolResultChip({ tool, status }: ToolResultChipProps) {
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-2 rounded-full border-2 border-slate-900 px-3 py-1 font-mono text-[11px] font-bold text-slate-950',
        status === 'error' ? 'bg-red-50' : 'bg-white',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('h-2 w-2 rounded-full border border-slate-900', DOT_CLASS[status])}
      />
      {tool} · {TOOL_CHIP_STATUS_LABELS[status]}
    </span>
  );
}