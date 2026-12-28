import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export default function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('mx-auto flex flex-col items-center gap-2 py-8 text-center sm:py-10', className)}>
      {icon && (
        <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-xl border-2 border-slate-900 bg-[#FFD600] shadow-[3px_3px_0px_#0f172a]">
          {icon}
        </span>
      )}
      <p className="text-base font-extrabold text-slate-950">{title}</p>
      {description && <p className="max-w-md text-sm leading-relaxed text-slate-600">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}