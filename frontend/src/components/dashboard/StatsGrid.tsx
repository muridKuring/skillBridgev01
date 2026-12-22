import { Link } from 'react-router-dom';
import { useCountUp } from '../../hooks/useCountUp';
import type { Stat } from '../../types/dashboard';
import { Icon } from '../ui/Icons';
import { CARD, CARD_HOVER, riseStyle } from '../ui/Styles';

function StatCard({ stat, index }: { stat: Stat; index: number }) {
  const animated = useCountUp(stat.value ?? 0);
  const displayValue = stat.value === null ? '—' : animated;
  const ariaLabel =
    stat.value === null
      ? `${stat.label} belum tersedia`
      : `${stat.value} ${stat.label}`;

  return (
    <Link
      to={stat.to}
      className={`${CARD} ${CARD_HOVER} sb-rise group flex items-center gap-4 p-4`}
      style={riseStyle(index)}
      aria-label={ariaLabel}
    >
      <span
        className={`w-12 h-12 shrink-0 rounded-xl border-2 border-slate-900 flex items-center justify-center text-slate-950 ${stat.color}`}
      >
        <Icon
          name={stat.icon}
          className="w-6 h-6 transition-transform group-hover:scale-110 group-hover:-rotate-6"
        />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-3xl font-extrabold leading-none text-slate-950 tabular-nums">
          {displayValue}
        </p>
        <p className="mt-1 text-xs font-bold text-slate-900">{stat.label}</p>
      </div>
      <span
        className="text-lg font-bold text-slate-900 opacity-0 -translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0"
        aria-hidden="true"
      >
        →
      </span>
    </Link>
  );
}

export default function StatsGrid({ stats }: { stats: Stat[] }) {
  return (
    <section className="grid gap-4 sm:grid-cols-3" aria-label="Ringkasan">
      {stats.map((s, i) => (
        <StatCard key={s.label} stat={s} index={i + 1} />
      ))}
    </section>
  );
}