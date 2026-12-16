import { cn } from '../../utils/cn';

interface CheckboxProps {
  checked: boolean;
  label: string;
  onChange?: (checked: boolean) => void;
  /** true: tampil normal tetapi tidak bisa diubah */
  readOnly?: boolean;
  className?: string;
}

export default function Checkbox({ checked, label, onChange, readOnly = false, className }: CheckboxProps) {
  return (
    <label
      className={cn(
        'flex items-center gap-3 text-sm font-semibold text-slate-950',
        readOnly ? 'cursor-default' : 'cursor-pointer',
        className,
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={readOnly}
        onChange={(e) => onChange?.(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-2 border-slate-900 text-xs font-extrabold leading-none transition-colors',
          'peer-focus-visible:ring-2 peer-focus-visible:ring-[#0A84FF] peer-focus-visible:ring-offset-2',
          checked ? 'bg-[#FFD600]' : 'bg-white',
          !readOnly && 'hover:bg-[#FFF7CC]',
        )}
      >
        {checked ? '✓' : ''}
      </span>
      {label}
    </label>
  );
}