import { Link } from 'react-router-dom';
import type { Opportunity } from '../../data/dashboardData';
import { Icon } from '../ui/Icons';
import { CARD, CARD_HOVER, riseStyle } from '../ui/Styles';

export default function OpportunityList({ items }: { items: Opportunity[] }) {
  return (
    <section className={`${CARD} sb-rise p-5`} style={riseStyle(6)}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-slate-950">Rekomendasi Peluang Layanan</h2>
          <p className="text-xs text-slate-600">Ide layanan yang bisa kamu mulai dari skill yang sudah kamu punya.</p>
        </div>
        <Link to="/opportunities" className="text-xs font-extrabold text-slate-900 hover:underline underline-offset-4">
          Lihat semua →
        </Link>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {items.map((o) => (
          <Link
            key={o.title}
            to="/opportunities"
            className={`${CARD_HOVER} group flex items-start gap-3 rounded-xl border-2 border-slate-900 bg-white p-4 shadow-[3px_3px_0px_#0f172a]`}
          >
            <span className={`w-11 h-11 shrink-0 rounded-lg border-2 border-slate-900 flex items-center justify-center text-slate-950 ${o.color}`}>
              <Icon name={o.icon} className="w-5 h-5 transition-transform group-hover:scale-110" />
            </span>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-extrabold text-slate-950">{o.title}</h3>
              <p className="text-xs text-slate-600">{o.desc}</p>
              <span className="mt-2 inline-block rounded-full border-2 border-slate-900 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-900">
                {o.price}
              </span>

              <div className="mt-3" role="img" aria-label={`Kecocokan skill ${o.match} persen`}>
                <div className="flex justify-between text-[11px] font-bold text-slate-900">
                  <span>Kecocokan skill</span>
                  <span>{o.match}%</span>
                </div>
                <div className="mt-1 h-2.5 rounded-full border-2 border-slate-900 bg-white overflow-hidden">
                  <div className="sb-grow h-full bg-[#FFD600]" style={{ width: `${o.match}%` }} />
                </div>
              </div>
            </div>
            <span className="text-lg font-bold text-slate-900 transition-transform group-hover:translate-x-1" aria-hidden="true">
              →
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}