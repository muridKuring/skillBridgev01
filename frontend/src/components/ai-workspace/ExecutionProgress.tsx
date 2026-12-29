import { useState } from 'react';
import {
  formatActivityLogStatus,
  formatApprovalLevel,
  formatToolName,
} from '../../constants/labels';
import { normalizeStepStatus } from '../../services/agentService';
import type { ActivityLogRecord, ExecutionStep, StepStatus } from '../../types/agent';
import Badge, { type BadgeTone } from '../ui/Badge';
import Button from '../ui/Button';
import ProgressBar from '../ui/ProgressBar';
import ExecutionItem from './ExecutionItem';
import { formatActivityError } from '../../utils/formatActivityError';

const LOG_TONE: Record<StepStatus, BadgeTone> = {
  completed: 'yellow',
  failed: 'red',
  running: 'blue',
  waiting: 'red',
  pending: 'neutral',
};

const TIER_1_STEP_IDS = new Set(['s1', 's2', 's3', 's4', 's5']);

function formatLogTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(date);
  } catch {
    return '—';
  }
}

interface ExecutionProgressProps {
  steps: ExecutionStep[];
  onRetry: (id: string) => void;
  retryingStepId?: string | null;
  busy?: boolean;
  logs?: ActivityLogRecord[];
  loadingLogs?: boolean;
  logsError?: string | null;
  onRefreshLogs?: () => void;
}

export default function ExecutionProgress({
  steps,
  onRetry,
  retryingStepId = null,
  busy = false,
  logs = [],
  loadingLogs = false,
  logsError = null,
  onRefreshLogs,
}: ExecutionProgressProps) {
  const [showSteps, setShowSteps] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const done = steps.filter((s) => s.status === 'completed').length;
  const pct = steps.length > 0 ? (done / steps.length) * 100 : 0;
  const currentStep = steps.find((step) => step.status === 'running');
  const failedStep = steps.find((step) => step.status === 'failed');

  return (
    <section
      aria-label="Progres langkah agen"
      className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-[3px_3px_0px_#0f172a] sm:p-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold tracking-tight text-slate-950">
            Progres agen
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {currentStep
              ? `Sedang dikerjakan: ${currentStep.title}`
              : failedStep
                ? `Perlu ditinjau: ${failedStep.title}`
                : `${done} dari ${steps.length} langkah selesai`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={showSteps}
            aria-controls="agent-execution-steps"
            onClick={() => setShowSteps((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-2.5 py-2 text-xs font-extrabold text-slate-800 shadow-[2px_2px_0px_#0f172a] transition-all hover:-translate-y-0.5 hover:bg-[#FFF7CC] hover:shadow-[3px_3px_0px_#0f172a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF]"
          >
            {showSteps ? 'Sembunyikan' : `Lihat langkah (${steps.length})`}
            <span className={showSteps ? 'rotate-180 transition-transform' : 'transition-transform'}>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
                <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
          {onRefreshLogs && (
            <Button
              size="sm"
              disabled={loadingLogs || busy}
              loading={loadingLogs}
              onClick={onRefreshLogs}
            >
              Segarkan
            </Button>
          )}
        </div>
      </header>

      <ProgressBar
        className="mt-3"
        label={`${done} dari ${steps.length} langkah selesai`}
        value={pct}
        tone="blue"
      />

      {showSteps && (
        <ul id="agent-execution-steps" className="mt-2" aria-live="polite">
          {steps.map((s) => {
            const canRetry = TIER_1_STEP_IDS.has(s.id) && (!busy || retryingStepId === s.id);
            return (
              <ExecutionItem
                key={s.id}
                step={s}
                retrying={retryingStepId === s.id}
                onRetry={canRetry ? onRetry : undefined}
              />
            );
          })}
        </ul>
      )}

      <div className="mt-4 border-t-2 border-slate-900 pt-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
            Log Aktivitas Server ({logs.length})
          </h4>
          <button
            type="button"
            onClick={() => setShowLogs((prev) => !prev)}
            className="rounded-md border-2 border-slate-900 bg-[#FAF6EE] px-2.5 py-1.5 text-xs font-extrabold text-slate-800 shadow-[2px_2px_0px_#0f172a] transition-colors hover:bg-[#FFF7CC]"
          >
            {showLogs ? 'Sembunyikan' : 'Tampilkan'}
          </button>
        </div>

        {showLogs && (
          <div className="mt-2">
            {logsError && (
              <p className="rounded-md border-2 border-[#FF2D20] bg-red-50 px-3 py-2 text-xs text-red-800">
                Gagal memuat log aktivitas: {logsError}
              </p>
            )}

            {!logsError && loadingLogs && logs.length === 0 && (
              <p className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-2 text-xs text-slate-700">Memuat riwayat eksekusi dari server…</p>
            )}

            {!logsError && !loadingLogs && logs.length === 0 && (
              <p className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-2 text-xs text-slate-700">Belum ada log aktivitas agen dari server.</p>
            )}

            {logs.length > 0 && (
              <ul className="mt-1 max-h-56 divide-y divide-slate-300 overflow-y-auto rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-1">
                {logs.map((log) => {
                  const mappedStatus = normalizeStepStatus(log.status);
                  const levelLabel = formatApprovalLevel(log.approval_level);
                  const errorText = formatActivityError(log.error_detail);
                  return (
                    <li key={log.id} className="py-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-slate-950">
                        {formatToolName(log.tool_name)}
                      </span>
                        <div className="flex items-center gap-1.5">
                          {levelLabel && (
                            <Badge tone="neutral" className="text-[10px]">
                              {levelLabel}
                            </Badge>
                          )}
                          <Badge tone={LOG_TONE[mappedStatus]} className="text-[10px]">
                            {formatActivityLogStatus(log.status)}
                          </Badge>
                        </div>
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-600">
                        {[
                          formatLogTime(log.created_at),
                          log.model_used ? `model: ${log.model_used}` : null,
                          (log.retry_count ?? 0) > 0 ? `percobaan: ${log.retry_count}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {errorText && (
                        <p
                          className={`mt-1 text-[11px] font-medium ${
                            mappedStatus === 'failed' ? 'text-red-700' : 'text-amber-800'
                          }`}
                        >
                          {errorText}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}