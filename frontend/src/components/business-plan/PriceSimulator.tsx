import { SIMULATOR_LIMITS } from '../../constants/tiers';
import type { PricingTier } from '../../types/businessPlan';
import { assessCapacity, compareToTarget } from '../../utils/calculatePricing';
import { cn } from '../../utils/cn';
import { formatRupiahCompact } from '../../utils/formatCurrency';
import Card from '../ui/Card';
import ProgressBar from '../ui/ProgressBar';
import Slider from '../ui/Slider';

interface PriceSimulatorProps {
  tier: PricingTier;
  hours: number;
  clients: number;
  income: number;
  incomeTarget: number;
  hoursPerClient: number;
  onHours: (n: number) => void;
  onClients: (n: number) => void;
}

function Hint({ tone, children }: { tone: 'good' | 'warn' | 'info'; children: string }) {
  const dot = { good: 'bg-[#FFD600]', warn: 'bg-[#FF2D20]', info: 'bg-[#0A84FF]' }[tone];
  return (
    <p className="flex gap-2 text-xs text-slate-800">
      <span aria-hidden="true" className={cn('mt-0.5 h-3 w-3 shrink-0 rounded-sm border-2 border-slate-900', dot)} />
      {children}
    </p>
  );
}

export default function PriceSimulator({
  tier,
  hours,
  clients,
  income,
  incomeTarget,
  hoursPerClient,
  onHours,
  onClients,
}: PriceSimulatorProps) {
  const target = compareToTarget(income, incomeTarget);
  const capacity = assessCapacity(hoursPerClient);

  return (
    <Card title="Simulasi Harga" index={4}>
      <div className="space-y-5">
        <Slider
          label="Jam kerja per minggu"
          unit="jam"
          value={hours}
          min={SIMULATOR_LIMITS.hours.min}
          max={SIMULATOR_LIMITS.hours.max}
          onChange={onHours}
        />
        <Slider
          label="Klien per bulan"
          unit="klien"
          value={clients}
          min={SIMULATOR_LIMITS.clients.min}
          max={SIMULATOR_LIMITS.clients.max}
          onChange={onClients}
        />
      </div>

      <hr className="my-5 border-t border-slate-300" />

      <div
        role="status"
        aria-live="polite"
        className="rounded-lg border-2 border-slate-900 bg-[#0A84FF] px-4 py-3.5 text-slate-950"
      >
        <p className="text-4xl font-extrabold leading-none tracking-tight">{formatRupiahCompact(income)}</p>
        <p className="mt-1.5 text-xs font-bold">ESTIMASI penghasilan/bulan</p>
        <p className="mt-0.5 text-[11px]">
          Paket {tier.name} × {clients} klien
        </p>
      </div>

      <div className="mt-4 space-y-3">
        {incomeTarget > 0 && (
          <>
            <ProgressBar
              label={`Target kamu ${formatRupiahCompact(incomeTarget)}/bulan`}
              value={Math.min(100, target.percent)}
              tone={target.reached ? 'yellow' : 'blue'}
            />
            <Hint tone={target.reached ? 'good' : 'info'}>
              {target.reached
                ? 'Estimasi ini sudah mencapai targetmu.'
                : `Masih kurang ${formatRupiahCompact(target.gap)} dari targetmu. Coba tambah klien atau pilih paket lebih tinggi.`}
            </Hint>
          </>
        )}
        <Hint tone={capacity.level === 'tight' ? 'warn' : 'info'}>{capacity.text}</Hint>
      </div>
    </Card>
  );
}