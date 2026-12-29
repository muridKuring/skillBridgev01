import { Link } from 'react-router-dom';
import { CONFIDENCE_LEVEL_LABELS, formatLabel } from '../../constants/labels';
import type { PlanConfidenceLevel } from '../../types/businessPlan';
import { paths } from '../../routes/paths';
import type { DashboardOpportunity } from '../../types/dashboard';
import { Icon } from '../ui/Icons';
import { CARD, CARD_HOVER, riseStyle } from '../ui/Styles';

interface OpportunityListProps {
  items: DashboardOpportunity[];
  totalCount?: number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyCtaTo?: string;
  emptyCtaLabel?: string;
}

const CONFIDENCE_STYLE: Record<PlanConfidenceLevel, string> = {
  high: 'bg-emerald-100 text-emerald-950',
  medium: 'bg-[#FFF7CC] text-slate-950',
  low: 'bg-slate-100 text-slate-900',
};

export default function OpportunityList({
  items,
  totalCount,
  loading = false,
  error = null,
  onRetry,
  emptyCtaTo = paths.aiWorkspace,
  emptyCtaLabel = 'Mulai Analisis Skill',
}: OpportunityListProps) {
  const sorted = [...items].sort((a, b) => Number(b.is_selected) - Number(a.is_selected));
  const visible = sorted.slice(0, 4);

  return (
    <section className={`${CARD} sb-rise p-5`} style={riseStyle(6)}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-slate-950">
            Rekomendasi Peluang Layanan
          </h2>
          <p className="text-xs text-slate-600">
            {totalCount && totalCount > visible.length
              ? `Menampilkan ${visible.length} dari ${totalCount} ide layanan hasil analisis skill-mu.`
              : 'Ide layanan yang ditemukan dari analisis skill dan riset pasar.'}
          </p>
        </div>
        <Link
          to={paths.opportunities}
          className="text-xs font-extrabold text-slate-900 hover:underline underline-offset-4"
        >
          Lihat semua →
        </Link>
      </div>

      {loading ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2" aria-busy="true">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-xl border-2 border-slate-900 bg-slate-100"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-900 bg-red-50 p-4 text-xs text-red-900"
        >
          <div>
            <p className="font-extrabold">Daftar peluang belum bisa dimuat</p>
            <p className="mt-0.5">{error}</p>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="shrink-0 rounded-lg border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-[#FFF7CC] cursor-pointer"
            >
              Coba lagi
            </button>
          )}
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-[#FAF6EE] p-6 text-center">
          <div>
            <p className="text-sm font-extrabold text-slate-950">
              Belum ada peluang layanan
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Lengkapi profil skill dan jalankan analisis agar agen menemukan ide
              layanan yang relevan untukmu.
            </p>
          </div>
          <Link
            to={emptyCtaTo}
            className="rounded-lg border-2 border-slate-900 bg-[#FFD600] px-4 py-2 text-xs font-extrabold text-slate-950 shadow-[2px_2px_0px_#0f172a] hover:bg-yellow-400 transition-colors"
          >
            {emptyCtaLabel} →
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {visible.map((o) => {
            const description =
              o.client_problem?.trim() ||
              o.fit_reason?.trim() ||
              'Peluang layanan hasil riset berdasarkan profil skill-mu.';
            const confidence = o.confidence_level;
            return (
              <Link
                key={o.id}
                to={paths.opportunities}
                className={`${CARD_HOVER} group flex items-start gap-3 rounded-xl border-2 border-slate-900 bg-white p-4 shadow-[3px_3px_0px_#0f172a]`}
              >
                <span
                  className={`w-11 h-11 shrink-0 rounded-lg border-2 border-slate-900 flex items-center justify-center text-slate-950 ${
                    o.is_selected ? 'bg-[#FFD600]' : 'bg-[#0A84FF]'
                  }`}
                >
                  <Icon
                    name={o.is_selected ? 'trophy' : 'briefcase'}
                    className="w-5 h-5 transition-transform group-hover:scale-110"
                  />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-base font-extrabold text-slate-950">
                      {o.title}
                    </h3>
                    {o.is_selected && (
                      <span className="rounded-full border-2 border-slate-900 bg-[#FFD600] px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                        Terpilih
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                    {description}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {confidence && (
                      <span
                        className={`inline-block rounded-full border-2 border-slate-900 px-2.5 py-0.5 text-[11px] font-bold ${CONFIDENCE_STYLE[confidence]}`}
                      >
                        Keyakinan {formatLabel(CONFIDENCE_LEVEL_LABELS, confidence)}
                      </span>
                    )}
                    {o.target_client?.trim() && (
                      <span className="text-[11px] font-semibold text-slate-700 truncate">
                        Target: {o.target_client.trim()}
                      </span>
                    )}
                  </div>
                </div>
                <span
                  className="text-lg font-bold text-slate-900 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                >
                  →
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}