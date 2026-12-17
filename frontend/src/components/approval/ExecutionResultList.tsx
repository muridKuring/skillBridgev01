import type { ExecutionResult } from '../../types/approval';
import { formatStamp } from '../../utils/formatDate';
import Badge from '../ui/Badge';
import Card from '../ui/Card';

interface ExecutionResultListProps {
  results: ExecutionResult[];
  index?: number;
}

export default function ExecutionResultList({ results, index = 4 }: ExecutionResultListProps) {
  return (
    <Card title="Hasil Eksekusi" index={index}>
      {results.length === 0 ? (
        <p className="text-sm text-slate-600">Belum ada aksi yang dijalankan.</p>
      ) : (
        <ul className="space-y-3" aria-live="polite">
          {results.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-slate-950">{r.title}</p>
                <p className="break-words text-xs text-slate-600">
                  <span className="font-mono">{r.tool}</span> · {r.note}
                  {r.at && ` · ${formatStamp(r.at)}`}
                </p>
              </div>
              <Badge tone={r.tone} className="whitespace-nowrap px-3 py-1">
                {r.outcome}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}