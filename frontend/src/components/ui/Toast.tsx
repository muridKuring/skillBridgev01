import { useEffect } from 'react';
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

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="sb-rise fixed inset-x-4 bottom-4 z-[60] flex items-center gap-3 rounded-xl border-2 border-slate-900 bg-white p-3 shadow-[4px_4px_0px_#0f172a] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-w-sm"
    >
      <span
        aria-hidden="true"
        className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 text-sm font-extrabold', STYLE[tone].bg)}
      >
        {STYLE[tone].glyph}
      </span>
      <p className="flex-1 text-sm font-bold text-slate-900">{message}</p>
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup notifikasi"
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-lg leading-none hover:bg-slate-100"
      >
        ×
      </button>
    </div>
  );
}