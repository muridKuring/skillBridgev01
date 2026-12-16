import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { CARD, riseStyle } from './Styles';

type Tone = 'white' | 'yellow' | 'blue' | 'red';

const HEAD: Record<Tone, string> = {
  white: 'bg-white text-slate-950',
  yellow: 'bg-[#FFD600] text-slate-950',
  blue: 'bg-[#0A84FF] text-white',
  red: 'bg-[#FF2D20] text-slate-950',
};

interface CardProps {
  title: string;
  tone?: Tone;
  eyebrow?: ReactNode;
  /** true: eyebrow sejajar dengan judul; false: di atas judul */
  eyebrowInline?: boolean;
  badge?: ReactNode;
  /** Urutan untuk animasi masuk berurutan */
  index?: number;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/** Kartu neo-brutalism dengan header berwarna. */
export default function Card({
  title,
  tone = 'white',
  eyebrow,
  eyebrowInline = false,
  badge,
  index = 0,
  className,
  bodyClassName = 'p-5',
  children,
}: CardProps) {
  return (
    <section className={cn(CARD, 'sb-rise flex flex-col overflow-hidden', className)} style={riseStyle(index)}>
      <header className={cn('flex items-center justify-between gap-3 border-b-2 border-slate-900 px-5 py-3.5', HEAD[tone])}>
        <div className={cn('min-w-0', eyebrowInline && 'flex items-baseline gap-2.5')}>
          {eyebrow && <div className="font-mono text-[10px] tracking-widest opacity-80">{eyebrow}</div>}
          <h2 className="truncate text-lg font-extrabold tracking-tight">{title}</h2>
        </div>
        {badge && <div className="shrink-0">{badge}</div>}
      </header>
      <div className={cn('flex flex-1 flex-col', bodyClassName)}>{children}</div>
    </section>
  );
}