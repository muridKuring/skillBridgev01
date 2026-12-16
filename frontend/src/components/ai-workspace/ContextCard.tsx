import Card from '../ui/Card';
import ProgressBar from '../ui/ProgressBar';

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || 'U';

interface ContextCardProps {
  name: string;
  meta: string;
  skills: string[];
  done: number;
  total: number;
  currentTask: string;
}

export default function ContextCard({ name, meta, skills, done, total, currentTask }: ContextCardProps) {
  return (
    <Card title="Context" eyebrow="01" eyebrowInline index={2}>
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-slate-900 bg-[#FFD600] text-sm font-extrabold text-slate-950"
        >
          {initials(name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-base font-extrabold text-slate-950">{name}</p>
          <p className="text-xs text-slate-600">{meta}</p>
        </div>
      </div>

      {skills.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Skill utama">
          {skills.map((s) => (
            <li key={s} className="rounded-full border-2 border-slate-900 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
              {s}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-slate-600">Belum ada skill. Isi dulu di Skill Profile.</p>
      )}

      <div className="mt-4">
        <div className="mb-1 flex justify-between text-xs font-bold text-slate-950">
          <span>Current Task</span>
          <span className="font-mono">
            {done} / {total}
          </span>
        </div>
        <ProgressBar value={(done / total) * 100} label="Progres tugas" showValue={false} tone="blue" />
        <p className="mt-1.5 text-xs text-slate-600" aria-live="polite">
          {currentTask}
        </p>
      </div>
    </Card>
  );
}