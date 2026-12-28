import { useEffect } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/cn';

type Tone = 'success' | 'error' | 'info';

const STYLE: Record<Tone, { bg: string; glyph: string }> = {
  success: { bg: 'bg-[#FFD600]', glyph: '✓' },
  error: { bg: 'bg-[#FF2D20]', glyph: '!' },
  info: { bg: 'bg-[#0A84FF]', glyph: 'i' },
};

interface ToastProps {
  message: string;
  tone?: Tone;
  onClose: () => void;
  duration?: number;
}

/** Notifikasi singkat. Beri `key` unik per pesan agar timer mulai ulang. */
export default function Toast({ message, tone = 'success', onClose, duration = 3500 }: ToastProps) {
  useEffect(() => {
    const t = setTimeout(onClose, duration);
    return () => clearTimeout(t);
  }, [onClose, duration]);

  return createPortal(
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className="sb-rise fixed inset-x-4 top-[calc(1.5rem+env(safe-area-inset-top,0px))] z-[70] mx-auto flex w-auto max-w-md items-start gap-3 overflow-hidden rounded-xl border-2 border-slate-900 bg-white p-3.5 pb-4 shadow-[5px_5px_0px_#0f172a] sm:inset-x-auto sm:left-auto sm:right-6 sm:top-[calc(6rem+env(safe-area-inset-top,0px))] sm:mx-0 sm:w-[min(24rem,calc(100vw-3rem))]"
    >
      <span
        aria-hidden="true"
        className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 text-sm font-extrabold', STYLE[tone].bg)}
      >
        {STYLE[tone].glyph}
      </span>
      <p className="flex-1 py-1 text-sm font-bold leading-5 text-slate-900">{message}</p>
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup notifikasi"
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-xl leading-none text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
      >
        ×
      </button>
      <span
        aria-hidden="true"
        className={cn('toast-progress absolute bottom-0 left-0 h-1', STYLE[tone].bg)}
        style={{ '--toast-duration': `${duration}ms` } as CSSProperties}
      />
    </div>,
    document.body,
  );
}