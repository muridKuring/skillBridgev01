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
        idea ? 'sb-rise sticky bottom-3 bg-[#FFF7CC]' : 'bg-white',
      )}
    >
      {idea ? (
        <>
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-widest text-slate-700">
              IDE TERPILIH
            </p>
            <p className="text-base font-extrabold text-slate-950">
              {idea.title}{' '}
              <span className="text-xs font-bold text-slate-600">
                · Keyakinan {idea.confidence} ·{' '}
                {idea.hasVerifiedSources ? 'Sumber terlampir' : 'ESTIMASI'}
              </span>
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
        <p className="text-sm text-slate-700">
          Pilih satu ide di atas untuk lanjut menyusun rencana bisnis dan paket harga.
        </p>
      )}
    </div>
  );
}