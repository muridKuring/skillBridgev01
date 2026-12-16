import type { ExecutionStep } from '../../types/agent';
import ProgressBar from '../ui/ProgressBar';
import ExecutionItem from './ExecutionItem';

interface ExecutionProgressProps {
  steps: ExecutionStep[];
  onRetry: (id: string) => void;
}

export default function ExecutionProgress({ steps, onRetry }: ExecutionProgressProps) {
  const done = steps.filter((s) => s.status === 'completed').length;
  return (
    <section
      aria-label="Agent Execution Progress"
      className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-[3px_3px_0px_#0f172a] sm:p-5"
    >
      <header className="flex items-center justify-between gap-3 border-b-2 border-slate-900 pb-3">
        <h3 className="text-lg font-extrabold tracking-tight text-slate-950">Agent Execution Progress</h3>
      </header>

      <ProgressBar
        className="mt-3"
        label={`${done} dari ${steps.length} langkah selesai`}
        value={(done / steps.length) * 100}
        tone="blue"
      />

      <ul className="mt-1" aria-live="polite">
        {steps.map((s) => (
          <ExecutionItem key={s.id} step={s} onRetry={onRetry} />
        ))}
      </ul>
    </section>
  );
}