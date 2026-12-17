import { useId, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

export default function Textarea({ label, hint, error, id, className, rows = 4, ...rest }: TextareaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const descId = `${fieldId}-desc`;

  return (
    <div>
      <label htmlFor={fieldId} className="mb-1.5 block text-xs font-bold text-slate-900">
        {label}
      </label>
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={!!error || undefined}
        aria-describedby={error || hint ? descId : undefined}
        className={cn(
          'w-full resize-y rounded-lg border-2 bg-[#FAF6EE] px-3.5 py-2.5 text-sm text-slate-950',
          'placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0A84FF]',
          error ? 'border-red-600' : 'border-slate-900',
          className,
        )}
        {...rest}
      />
      {(error || hint) && (
        <p id={descId} className={cn('mt-1.5 text-xs', error ? 'font-bold text-red-700' : 'text-slate-600')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}