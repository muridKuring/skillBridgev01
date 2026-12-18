import { useEffect, useRef, useState } from 'react';
import type { ExecutionStep } from '../../types/agent';
import ProgressBar from '../ui/ProgressBar';
import ExecutionItem from './ExecutionItem';

interface ExecutionProgressProps {
  steps: ExecutionStep[];
  onRetry: (id: string) => void;
}

export default function ExecutionProgress({ steps, onRetry }: ExecutionProgressProps) {
  const [retrying, setRetrying] = useState<string | null>(null);
  const retryTimer = useRef<number | undefined>(undefined);
  const done = steps.filter((s) => s.status === 'completed').length;
  useEffect(() => () => window.clearTimeout(retryTimer.current), []);

  return (
    <section
      aria-label="Progres langkah agen"
      className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-[3px_3px_0px_#0f172a] sm:p-5"
    >
      <header className="flex items-center justify-between gap-3 border-b-2 border-slate-900 pb-3">
        <h3 className="text-lg font-extrabold tracking-tight text-slate-950">Progres Langkah Agen</h3>
      </header>

      <ProgressBar
        className="mt-3"
        label={`${done} dari ${steps.length} langkah selesai`}
        value={(done / steps.length) * 100}
        tone="blue"
      />

      <ul className="mt-1" aria-live="polite">
        {steps.map((s) => (
          <ExecutionItem
            key={s.id}
            step={s}
            retrying={retrying === s.id}
            onRetry={(id) => {
              setRetrying(id);
              onRetry(id);
              window.clearTimeout(retryTimer.current);
              retryTimer.current = window.setTimeout(() => setRetrying(null), 2000);
            }}
          />
        ))}
      </ul>
    </section>
  );
}