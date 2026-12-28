import { Link } from 'react-router-dom';
import { formatApprovalLevel, formatToolName } from '../../constants/labels';
import { paths } from '../../routes/paths';
import type { ExecutionStep, StepStatus } from '../../types/agent';
import { cn } from '../../utils/cn';
import Badge, { type BadgeTone } from '../ui/Badge';
import Button from '../ui/Button';
import { formatActivityError } from '../../utils/formatActivityError';

const ICON: Record<StepStatus, { bg: string; glyph: string }> = {
  completed: { bg: 'bg-[#FFD600]', glyph: '✓' },
  failed: { bg: 'bg-[#FF2D20]', glyph: '!' },
  running: { bg: 'bg-[#0A84FF]', glyph: '↻' },
  waiting: { bg: 'bg-[#FF2D20]', glyph: '!' },
  pending: { bg: 'bg-[#FAF6EE]', glyph: '–' },
};

const TONE: Record<StepStatus, BadgeTone> = {
  completed: 'yellow',
  failed: 'red',
  running: 'blue',
  waiting: 'red',
  pending: 'neutral',
};

function levelTone(level: number | string | null | undefined): BadgeTone {
  const key = String(level ?? '').trim();
  if (key === '2') return 'blue';
  if (key === '3') return 'red';
  return 'neutral';
}

function formatTime(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(date);
  } catch {
    return null;
  }
}

interface ExecutionItemProps {
  step: ExecutionStep;
  retrying?: boolean;
  onRetry?: (id: string) => void;
}

export default function ExecutionItem({ step, retrying = false, onRetry }: ExecutionItemProps) {
  const icon = ICON[step.status];
  const timestamp = formatTime(step.createdAt);
  const approvalLevelLabel = formatApprovalLevel(step.approvalLevel);
  const formattedError = formatActivityError(step.errorDetail);

  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-2 border-b border-slate-300 py-3 last:border-b-0">
      <span
        aria-hidden="true"
        className={cn(
          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-2 border-slate-900 text-sm font-extrabold text-slate-950',
          icon.bg,
        )}
      >
        <span className={step.status === 'running' ? 'inline-block animate-spin' : undefined}>{icon.glyph}</span>
      </span>

      <div className="min-w-[9rem] flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-sm font-bold text-slate-950">{step.title}</p>
          {approvalLevelLabel && (
            <Badge tone={levelTone(step.approvalLevel)} className="text-[10px]">
              {approvalLevelLabel}
            </Badge>
          )}
        </div>
        <p className="font-mono text-[11px] text-slate-600">
          {formatToolName(step.tool)}
        </p>
        {(step.modelUsed || (step.retryCount ?? 0) > 0 || timestamp) && (
          <p className="mt-0.5 font-mono text-[10px] text-slate-500">
            {[
              step.modelUsed ? `model: ${step.modelUsed}` : null,
              (step.retryCount ?? 0) > 0 ? `percobaan: ${step.retryCount}` : null,
              timestamp ? `tercatat: ${timestamp}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        {step.status === 'failed' && formattedError && (
          <p className="mt-1 rounded border border-[#FF2D20] bg-red-50 px-2 py-1 text-[11px] text-red-800">
            {formattedError}
          </p>
        )}
        {step.status !== 'failed' && step.summary && (
          <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">{step.summary}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {step.status === 'failed' && onRetry && (
          <Button size="sm" loading={retrying} disabled={retrying} onClick={() => onRetry(step.id)}>
            {retrying ? 'Mencoba…' : 'Coba lagi'}
          </Button>
        )}
        {(step.status === 'waiting' || (step.status === 'failed' && !onRetry)) && (
          <Link
            to={paths.approvalCenter}
            className="text-xs font-extrabold text-slate-900 underline underline-offset-4 hover:text-[#0A84FF]"
          >
            Tinjau →
          </Link>
        )}
        <Badge tone={TONE[step.status]} className="whitespace-nowrap">
          {step.label}
        </Badge>
      </div>
    </li>
  );
}