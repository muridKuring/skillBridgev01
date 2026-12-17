import { useId, type ReactNode } from 'react';
import type { ServiceIdea } from '../../types/opportunity';
import { cn } from '../../utils/cn';
import { formatRupiahRange } from '../../utils/formatCurrency';
import ConfidenceBadge from '../skill-profile/ConfidenceBadge';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { CARD, riseStyle } from '../ui/Styles';

const HEADER = ['bg-[#FFD600] text-slate-950', 'bg-[#0A84FF] text-white', 'bg-white text-slate-950'];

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
  /** true: tombol pilih berwarna kuning (rekomendasi atau yang sedang dipilih) */
  primary: boolean;
  onSelect: () => void;
  onWhy: () => void;
}

export default function OpportunityCard({ idea, index, selected, primary, onSelect, onWhy }: OpportunityCardProps) {
  const titleId = useId();
  const number = String(index + 1).padStart(2, '0');
  const tagged = index === 2; // kartu ketiga memakai penanda nomor kuning, seperti desain

  return (
    <article
      aria-labelledby={titleId}
      style={riseStyle(index)}
      className={cn(
        CARD,
        'sb-rise flex h-full flex-col overflow-hidden transition-all duration-200',
        selected && '-translate-y-0.5 shadow-[5px_5px_0px_#0f172a] ring-4 ring-[#0A84FF] ring-offset-2 ring-offset-[#FAF6EE]',
      )}
    >
      <header className={cn('flex items-start justify-between gap-3 border-b-2 border-slate-900 px-5 py-4', HEADER[index % 3])}>
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2">
            <span
              className={cn(
                'font-mono text-[10px] tracking-widest',
                tagged && 'rounded border border-slate-900 bg-[#FFD600] px-1.5 py-0.5 text-slate-950',
              )}
            >
              {number}
            </span>
            {idea.recommended && <Badge className="bg-white">Rekomendasi Utama</Badge>}
          </div>
          <h2 id={titleId} className="text-xl font-extrabold leading-tight tracking-tight">
            {idea.title}
          </h2>
        </div>
        {selected && <Badge className="shrink-0">✓ Dipilih</Badge>}
      </header>

      <div className="flex flex-1 flex-col p-5">
        <dl>
          <Row label="Masalah">{idea.problem}</Row>
          <Row label="Target Klien">{idea.client}</Row>
          <Row label="Asumsi">{idea.assumption}</Row>
        </dl>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge className="bg-[#FAF6EE] px-3 py-1">ESTIMASI: {formatRupiahRange(idea.priceMin, idea.priceMax)}</Badge>
          <ConfidenceBadge confidence={idea.confidence} />
        </div>

        <div className="mt-auto grid grid-cols-2 gap-3 border-t-2 border-slate-900 pt-4">
          <Button
            variant={primary ? 'primary' : 'secondary'}
            onClick={onSelect}
            aria-pressed={selected}
            aria-label={`${selected ? 'Batalkan pilihan' : 'Pilih'} ${idea.title}`}
          >
            {selected ? 'Dipilih ✓' : primary ? 'Pilih Ide Ini →' : 'Pilih Ide Ini'}
          </Button>
          <Button onClick={onWhy} aria-label={`Kenapa ${idea.title}?`}>
            Kenapa?
          </Button>
        </div>
      </div>
    </article>
  );
}