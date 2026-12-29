import { getTierBadge } from '../../constants/tiers';
import type { ServicePackageDTO } from '../../types/businessPlan';
import { cn } from '../../utils/cn';
import { formatRupiahCompact } from '../../utils/formatCurrency';
import Badge from '../ui/Badge';
import { CARD, riseStyle } from '../ui/Styles';

interface PricingCardProps {
  pkg: ServicePackageDTO;
  selected: boolean;
  index: number;
  onSelect: () => void;
}

function formatPackageCompact(amount: number, currency: string): string {
  const code = (currency || 'IDR').toUpperCase();
  if (code === 'IDR') return formatRupiahCompact(amount);
  try {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${code} ${amount.toLocaleString('id-ID')}`;
  }
}

/** Kartu paket layanan dari database. Dipakai sebagai radio untuk memilih paket simulasi. */
export default function PricingCard({
  pkg,
  selected,
  index,
  onSelect,
}: PricingCardProps) {
  const badge = getTierBadge(pkg.tier_name);
  const roundedHours = Math.round(pkg.estimated_hours * 10) / 10;
  const visibleDeliverables = pkg.deliverables.slice(0, 3);
  const hiddenCount = Math.max(0, pkg.deliverables.length - visibleDeliverables.length);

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
        selected
          ? '-translate-y-0.5 bg-[#FFD600] shadow-[5px_5px_0px_#0f172a]'
          : 'bg-white',
      )}
    >
      <span className="flex items-center justify-between gap-2 border-b-2 border-slate-900 px-5 py-3.5">
        <span className="text-lg font-extrabold tracking-tight text-slate-950">
          {pkg.tier_name}
        </span>
        <span className="flex flex-wrap items-center justify-end gap-1.5">
          {selected && <Badge tone="neutral">Dipilih</Badge>}
          {badge && <Badge tone={badge.tone}>{badge.label}</Badge>}
        </span>
      </span>

      <span className="flex flex-1 flex-col px-5 py-4">
        <span className="text-[clamp(1.5rem,3vw,2.25rem)] font-extrabold leading-none tracking-tight text-slate-950">
          {formatPackageCompact(pkg.price_amount, pkg.currency)}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-extrabold tracking-wide text-slate-950">
          <span>{pkg.is_estimate ? 'ESTIMASI' : 'TETAP'}</span>
          <span className="font-semibold text-slate-700">· ±{roundedHours} jam</span>
        </span>

        {visibleDeliverables.length > 0 ? (
          <ul className="mt-4 space-y-2 text-sm leading-relaxed text-slate-800">
            {visibleDeliverables.map((item, idx) => (
              <li key={`${pkg.id}-del-${idx}`} className="flex gap-2">
                <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-900" />
                <span>{item}</span>
              </li>
            ))}
            {hiddenCount > 0 && (
              <li className="text-xs font-bold text-slate-700">+{hiddenCount} cakupan lainnya</li>
            )}
          </ul>
        ) : (
          <span className="mt-3 text-sm text-slate-700">
            Belum ada rincian hasil kerja.
          </span>
        )}
      </span>
    </button>
  );
}