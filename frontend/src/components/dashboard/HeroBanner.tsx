import { Link } from 'react-router-dom';
import { CARD, riseStyle } from '../ui/styles';
import HeroIllustration from './HeroIllustration';

export default function HeroBanner() {
  return (
    <section className={`${CARD} sb-rise overflow-hidden grid lg:grid-cols-[1.35fr_1fr]`} style={riseStyle(0)}>
      <div className="p-6 sm:p-8 flex flex-col justify-center">
        <h2 className="text-4xl sm:text-5xl font-extrabold leading-[1.05] tracking-tight text-slate-950">
          Ubah skill-mu jadi
          <br />
          peluang nyata
        </h2>
        <p className="mt-4 text-sm text-slate-600">Temukan peluang layanan yang cocok dengan skill-mu.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/ai-workspace"
            className="rounded-lg border-2 border-slate-900 bg-[#FFD600] px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-[3px_3px_0px_#0f172a] hover:bg-yellow-400 hover:-translate-y-0.5 active:translate-y-0 active:shadow-none transition-all"
          >
            Buka AI Workspace →
          </Link>
          <Link
            to="/opportunities"
            className="rounded-lg border-2 border-slate-900 bg-white px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-[#FFF7CC] transition-colors"
          >
            Lihat Peluang
          </Link>
        </div>
      </div>

      <div className="relative min-h-[220px] flex items-center justify-center p-6 border-t-2 lg:border-t-0 lg:border-l-2 border-slate-900 bg-[#0A84FF] bg-[linear-gradient(to_right,rgba(15,23,42,0.3)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.3)_1px,transparent_1px)] bg-[size:28px_28px]">
        <HeroIllustration />
        <span className="absolute bottom-3 right-4 font-mono text-[10px] tracking-widest text-slate-950">
          FIG. 01 / SKILL → PELUANG
        </span>
      </div>
    </section>
  );
}