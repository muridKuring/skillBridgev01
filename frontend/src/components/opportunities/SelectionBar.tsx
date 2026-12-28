import type { ServiceIdea } from '../../types/opportunity';
import { cn } from '../../utils/cn';
import Button from '../ui/Button';
import { CARD } from '../ui/Styles';

/** Bar di bawah daftar ide: menampilkan ide terpilih dan jalan ke langkah berikutnya. */
export default function SelectionBar({ idea }: { idea: ServiceIdea | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        CARD,
        'z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-3',
        idea
          ? 'sb-rise sticky bottom-3 border-l-[6px] border-l-[#FFD600] bg-[#FFF7CC]'
          : 'bg-slate-50',
      )}
    >
      {idea ? (
        <>
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-widest text-slate-700">
              Fokus Rencana Bisnis
            </p>
            <p className="mt-0.5 truncate text-sm font-extrabold text-slate-950 sm:text-base">
              {idea.title}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Keyakinan {idea.confidence} ·{' '}
              {idea.hasVerifiedSources ? 'Sumber riset terlampir' : 'Masih berupa estimasi'}
            </p>
          </div>
          <Button
            variant="primary"
            to="/business-plan"
            className="w-full sm:w-auto"
          >
            Lanjut ke Rencana Bisnis →
          </Button>
        </>
      ) : (
        <p className="text-sm leading-relaxed text-slate-600">
          Pilih satu peluang untuk menjadikannya fokus rencana bisnis dan paket harga.
        </p>
      )}
    </div>
  );
}