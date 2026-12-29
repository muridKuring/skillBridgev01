import { useId, type ReactNode } from 'react';
import type { ServiceIdea } from '../../types/opportunity';
import { cn } from '../../utils/cn';
import ConfidenceBadge from '../skill-profile/ConfidenceBadge';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { CARD, riseStyle } from '../ui/Styles';

const HEADER = [
  'bg-[#FFD600] text-slate-950',
  'bg-[#0A84FF] text-white',
  'bg-white text-slate-950',
];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-b border-slate-300 py-3 first:pt-0">
      <dt className="text-xs font-bold text-slate-950">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children}</dd>
    </div>
  );
}

interface OpportunityCardProps {
  idea: ServiceIdea;
  index: number;
  selected: boolean;
  selecting: boolean;
  busy: boolean;
  primary: boolean;
  onSelect: () => void;
  onWhy: () => void;
}

export default function OpportunityCard({
  idea,
  index,
  selected,
  selecting,
  busy,
  primary,
  onSelect,
  onWhy,
}: OpportunityCardProps) {
  const titleId = useId();
  const number = String(index + 1).padStart(2, '0');
  const tagged = index % 3 === 2;

  return (
    <article
      aria-labelledby={titleId}
      style={riseStyle(index)}
      className={cn(
        CARD,
        'sb-rise flex h-full flex-col overflow-hidden transition-all duration-200',
        selected &&
          '-translate-y-0.5 border-[#FFD600] shadow-[5px_5px_0px_#0f172a] ring-2 ring-[#FFD600] ring-offset-2 ring-offset-[#FAF6EE]',
      )}
    >
      <header
        className={cn(
          'flex items-start justify-between gap-3 border-b-2 border-slate-900 px-5 py-4',
          HEADER[index % 3],
        )}
      >
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'font-mono text-[10px] tracking-widest',
                tagged &&
                  'rounded border border-slate-900 bg-[#FFD600] px-1.5 py-0.5 text-slate-950',
              )}
            >
              {number}
            </span>
            {selected && (
              <Badge className="bg-white">Fokus Aktif</Badge>
            )}
          </div>
          <h2
            id={titleId}
            className="text-xl font-extrabold leading-tight tracking-tight"
          >
            {idea.title}
          </h2>
        </div>
        {selected && <Badge className="shrink-0">✓ Dipilih</Badge>}
      </header>

      <div className="flex flex-1 flex-col p-5">
        <dl>
          <Row label="Masalah Klien">{idea.problem}</Row>
          <Row label="Target Klien">{idea.client}</Row>
          <Row label="Kecocokan Keahlian">{idea.fitReason}</Row>
          <Row label="Asumsi untuk Diuji">
            {idea.assumptions.length <= 1 ? (
              idea.assumption
            ) : (
              <ul className="list-disc space-y-1 pl-4">
                {idea.assumptions.slice(0, 3).map((item, i) => (
                  <li key={`${idea.id}-asmp-${i}`}>{item}</li>
                ))}
              </ul>
            )}
          </Row>
          <Row label="Sumber Riset Pasar">
            {idea.marketDataSources.length === 0 ? (
              <span className="text-xs text-slate-600">
                Belum ada sumber eksternal terlampir (ESTIMASI).
              </span>
            ) : (
              <ul className="space-y-1 text-xs">
                {idea.marketDataSources.slice(0, 3).map((src, i) => (
                  <li key={`${idea.id}-src-${i}`}>
                    {src.url ? (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-[#0A5EC2] underline decoration-2 underline-offset-2 hover:text-slate-950"
                      >
                        {src.label} ↗
                      </a>
                    ) : (
                      <span className="text-slate-700">{src.label}</span>
                    )}
                    {src.note && (
                      <span className="text-slate-600"> — {src.note}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Row>
        </dl>

        <div className="mt-4 flex flex-wrap items-center gap-2 pb-4">
          <Badge className="bg-[#FAF6EE] px-3 py-1">
            {idea.hasVerifiedSources
              ? `${idea.marketDataSources.filter((s) => Boolean(s.url)).length} Sumber Valid`
              : 'ESTIMASI (Tanpa URL)'}
          </Badge>
          <ConfidenceBadge confidence={idea.confidence} />
        </div>

        <div className="mt-auto grid grid-cols-2 gap-3 border-t-2 border-slate-900 pt-4">
          <Button
            type="button"
            variant={primary ? 'primary' : 'secondary'}
            loading={selecting}
            disabled={selected || busy}
            onClick={onSelect}
            aria-pressed={selected}
            aria-label={
              selected ? `${idea.title} sudah dipilih` : `Pilih ${idea.title}`
            }
          >
            {selected
              ? 'Dipilih ✓'
              : selecting
                ? 'Menyimpan…'
                : primary
                  ? 'Pilih Ide Ini →'
                  : 'Pilih Ide Ini'}
          </Button>
          <Button
            type="button"
            disabled={selecting}
            onClick={onWhy}
            aria-label={`Kenapa ${idea.title}?`}
          >
            Kenapa?
          </Button>
        </div>
      </div>
    </article>
  );
}