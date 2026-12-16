import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  /** Teks kecil di ujung kanan input, mis. "Jam" */
  suffix?: ReactNode;
}

export default function Input({ label, hint, error, suffix, id, className, ...rest }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const descId = `${inputId}-desc`;

  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-xs font-bold text-slate-900">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={!!error || undefined}
          aria-describedby={error || hint ? descId : undefined}
          className={cn(
            'w-full rounded-lg border-2 bg-[#FAF6EE] px-3.5 py-2.5 text-sm text-slate-950 transition-shadow',
            'placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0A84FF]',
            error ? 'border-red-600' : 'border-slate-900',
            Boolean(suffix) && 'pr-14',
            className,
          )}
          {...rest}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
            {suffix}
          </span>
        )}
      </div>
      {(error || hint) && (
        <p id={descId} className={cn('mt-1.5 text-xs', error ? 'font-bold text-red-700' : 'text-slate-600')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}