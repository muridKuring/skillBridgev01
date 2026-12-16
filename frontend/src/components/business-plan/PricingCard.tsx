import { TIER_BADGE } from '../../constants/tiers';
import type { PricingTier } from '../../types/businessPlan';
import { cn } from '../../utils/cn';
import { formatRupiahCompact } from '../../utils/formatCurrency';
import Badge from '../ui/Badge';
import { CARD, riseStyle } from '../ui/Styles';

interface PricingCardProps {
  tier: PricingTier;
  selected: boolean;
  index: number;
  onSelect: () => void;
}

/** Kartu paket harga. Dipakai sebagai radio: pilih satu untuk simulasi. */
export default function PricingCard({ tier, selected, index, onSelect }: PricingCardProps) {
  const badge = TIER_BADGE[tier.id];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      style={riseStyle(index)}
      className={cn(
        CARD,
        'sb-rise flex w-full cursor-pointer flex-col overflow-hidden text-left transition-all duration-200',
        'hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_#0f172a]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2',
        selected ? '-translate-y-0.5 bg-[#FFD600] shadow-[5px_5px_0px_#0f172a]' : 'bg-white',
      )}
    >
      <span className="flex items-center justify-between gap-2 border-b-2 border-slate-900 px-5 py-3.5">
        <span className="text-lg font-extrabold tracking-tight text-slate-950">{tier.name}</span>
        {badge && <Badge tone={badge.tone}>{badge.label}</Badge>}
      </span>
      <span className="flex flex-col px-5 py-4">
        <span className="text-4xl font-extrabold leading-none tracking-tight text-slate-950">
          {formatRupiahCompact(tier.price)}
        </span>
        <span className="mt-1.5 text-[11px] font-extrabold tracking-wide text-slate-950">ESTIMASI</span>
        <span className="mt-3 text-sm text-slate-800">{tier.desc}</span>
      </span>
    </button>
  );
}