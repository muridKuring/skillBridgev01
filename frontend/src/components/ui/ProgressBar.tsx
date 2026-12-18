import { cn } from '../../utils/cn';

const FILL = { yellow: 'bg-[#FFD600]', blue: 'bg-[#0A84FF]', red: 'bg-[#FF2D20]' } as const;

interface ProgressBarProps {
  value: number;
  label?: string;
  tone?: keyof typeof FILL;
  showValue?: boolean;
  className?: string;
}

export default function ProgressBar({ value, label, tone = 'yellow', showValue = true, className }: ProgressBarProps) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={className}>
      {(label || showValue) && (
        <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-900">
          <span>{label}</span>
          {showValue && <span>{v}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label ?? 'Progres'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
        className="h-3 overflow-hidden rounded-full border-2 border-slate-900 bg-white"
      >
        <div className={cn('h-full transition-[width] duration-500 ease-out', FILL[tone])} style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}