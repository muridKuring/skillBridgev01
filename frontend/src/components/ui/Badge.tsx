import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export type BadgeTone = 'neutral' | 'blue' | 'red' | 'yellow';

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-white',
  blue: 'bg-[#0A84FF]',
  red: 'bg-[#FF2D20]',
  yellow: 'bg-[#FFD600]',
};

interface BadgeProps {
  tone?: BadgeTone;
  mono?: boolean;
  className?: string;
  children: ReactNode;
}

export default function Badge({ tone = 'neutral', mono = false, className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border-2 border-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-slate-950',
        mono && 'font-mono',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}