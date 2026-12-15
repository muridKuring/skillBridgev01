import { Link } from 'react-router-dom';
import type { Workflow } from '../../data/dashboardData';
import { Icon } from '../ui/Icons';
import { CARD, riseStyle } from '../ui/Styles';

export default function WorkflowProgress({ workflow }: { workflow: Workflow }) {
  const { steps, current, note, cta } = workflow;
  const percent = Math.round(((current - 1) / steps.length) * 100);

  return (
    <section className={`${CARD} sb-rise p-5 flex flex-col`} style={riseStyle(4)}>
      <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-slate-900">
        <h2 className="text-lg font-extrabold text-slate-950">Progres Workflow</h2>
        <span className="rounded-full border-2 border-slate-900 bg-[#FFD600] px-2.5 py-0.5 text-[11px] font-bold text-slate-900">
          {current - 1} dari {steps.length} tahap
        </span>
      </div>

      <div
        className="mt-4"
        role="progressbar"
        aria-label="Progres workflow"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="flex justify-between text-[11px] font-bold text-slate-900 mb-1">
          <span>Progres keseluruhan</span>
          <span>{percent}%</span>
        </div>
        <div className="h-3 rounded-full border-2 border-slate-900 bg-white overflow-hidden">
          <div className="sb-grow h-full bg-[#FFD600]" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <ol className="mt-6 flex">
        {steps.map((label, i) => {
          const no = i + 1;
          const done = no < current;
          const isCurrent = no === current;
          return (
            <li key={label} className="relative flex-1 flex flex-col items-center gap-1.5">
              {no < steps.length && (
                <span
                  aria-hidden="true"
                  className={`absolute top-[17px] left-1/2 w-full h-0.5 ${done ? 'bg-slate-900' : 'bg-slate-300'}`}
                />
              )}
              <span
                aria-current={isCurrent ? 'step' : undefined}
                className={`relative z-10 w-9 h-9 rounded-full border-2 border-slate-900 flex items-center justify-center text-sm font-extrabold text-slate-900 ${
                  done ? 'bg-[#FFD600]' : isCurrent ? 'bg-[#0A84FF]' : 'bg-white'
                }`}
              >
                {isCurrent && <span className="absolute inset-0 rounded-full bg-[#0A84FF] opacity-40 animate-ping" />}
                <span className="relative">{done ? <Icon name="check" className="w-4 h-4" /> : no}</span>
              </span>
              <span className={`text-[11px] font-bold ${isCurrent ? 'text-slate-950' : 'text-slate-700'}`}>{label}</span>
            </li>
          );
        })}
      </ol>

      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-900 bg-[#FAF6EE] px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-950">Tahap saat ini: {steps[current - 1]}</p>
            <p className="text-xs text-slate-600">{note}</p>
          </div>
          <Link
            to={cta.to}
            className="shrink-0 rounded-lg border-2 border-slate-900 bg-[#FFD600] px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-[2px_2px_0px_#0f172a] hover:bg-yellow-400 hover:-translate-y-0.5 active:translate-y-0 active:shadow-none transition-all"
          >
            {cta.label} →
          </Link>
        </div>
      </div>
    </section>
  );
}