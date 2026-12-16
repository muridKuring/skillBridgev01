import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn';

type Variant = 'primary' | 'secondary' | 'danger' | 'info';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-[#FFD600] hover:bg-yellow-400',
  secondary: 'bg-white hover:bg-[#FFF7CC]',
  danger: 'bg-[#FF2D20] hover:bg-red-600',
  info: 'bg-[#0A84FF] hover:bg-blue-600',
};

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: Variant;
  size?: 'sm' | 'md';
  loading?: boolean;
  /** Jika diisi, tombol dirender sebagai link internal */
  to?: string;
  children: ReactNode;
}

export default function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  to,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  const cls = cn(
    'inline-flex items-center justify-center gap-2 rounded-lg border-2 border-slate-900 font-extrabold text-slate-950',
    'shadow-[3px_3px_0px_#0f172a] transition-all hover:-translate-y-0.5 active:translate-y-0 active:shadow-none',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2',
    'disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0',
    size === 'sm' ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm',
    VARIANTS[variant],
    className,
  );

  if (to) {
    return (
      <Link to={to} className={cls}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={cn(cls, 'cursor-pointer')}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-slate-900 border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}