import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/cn';

const HEAD = { yellow: 'bg-[#FFD600]', blue: 'bg-[#0A84FF] text-white', red: 'bg-[#FF2D20]' } as const;
const SIZE = { md: 'max-w-md', lg: 'max-w-2xl' } as const;

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  tone?: keyof typeof HEAD;
  size?: keyof typeof SIZE;
  footer?: ReactNode;
  children: ReactNode;
}

export default function Modal({ open, title, onClose, tone = 'yellow', size = 'md', footer, children }: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) {
        e.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Tutup dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-900/60"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'sb-rise relative max-h-[90vh] w-full overflow-y-auto rounded-2xl border-2 border-slate-900 bg-white shadow-[6px_6px_0px_#0f172a] outline-none',
          SIZE[size],
        )}
      >
        <header className={cn('rounded-t-2xl border-b-2 border-slate-900 px-5 py-3.5', HEAD[tone])}>
          <h2 id={titleId} className="text-lg font-extrabold tracking-tight">
            {title}
          </h2>
        </header>
        <div className="p-5 text-sm text-slate-800">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-3 px-5 pb-5">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}