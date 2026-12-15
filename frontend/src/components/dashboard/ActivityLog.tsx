import { Link } from 'react-router-dom';
import type { Activity } from '../../data/dashboardData';
import { Icon } from '../ui/Icons';
import { CARD, riseStyle } from '../ui/styles';

export default function ActivityLog({ activities }: { activities: Activity[] }) {
  const live = activities.some((a) => a.status === 'Diproses');

  return (
    <section className={`${CARD} sb-rise p-5 flex flex-col`} style={riseStyle(5)}>
      <div className="flex items-center justify-between pb-3 border-b-2 border-slate-900">
        <h2 className="text-lg font-extrabold text-slate-950">Agent Activity Log</h2>
        {live && (
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-900">
            <span className="relative flex w-2.5 h-2.5">
              <span className="absolute inline-flex w-full h-full rounded-full bg-[#0A84FF] opacity-75 animate-ping" />
              <span className="relative inline-flex w-2.5 h-2.5 rounded-full border border-slate-900 bg-[#0A84FF]" />
            </span>
            Live
          </span>
        )}
      </div>

      <ul className="mt-1 divide-y divide-slate-200">
        {activities.map((a) => {
          const running = a.status === 'Diproses';
          return (
            <li key={a.tool} className="flex items-center gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-[#FAF6EE] transition-colors">
              <span
                className={`w-9 h-9 shrink-0 rounded-lg border-2 border-slate-900 flex items-center justify-center text-slate-900 ${
                  running ? 'bg-[#0A84FF] animate-pulse' : 'bg-[#FAF6EE]'
                }`}
              >
                <Icon name={a.icon} className="w-[18px] h-[18px]" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-mono text-sm font-bold text-slate-950 truncate">{a.tool}</p>
                <p className="text-xs text-slate-600">
                  {a.desc} · {a.time}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full border-2 border-slate-900 px-3 py-0.5 text-[11px] font-bold text-slate-950 ${
                  running ? 'bg-[#0A84FF]' : 'bg-white'
                }`}
              >
                {a.status}
              </span>
            </li>
          );
        })}
      </ul>

      <Link to="/ai-workspace" className="mt-auto pt-4 text-xs font-extrabold text-slate-900 hover:underline underline-offset-4">
        Buka AI Workspace →
      </Link>
    </section>
  );
}