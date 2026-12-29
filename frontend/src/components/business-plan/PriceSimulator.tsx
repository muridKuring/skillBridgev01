import { SIMULATOR_LIMITS } from '../../constants/tiers';
import { TOOL } from '../../constants/toolNames';
import type {
  PricingSimulationResult,
  ServicePackageDTO,
  ToolChipStatus,
} from '../../types/businessPlan';
import {
  assessCapacity,
  compareToTarget,
  findSimulatedPackageMatch,
} from '../../utils/calculatePricing';
import { cn } from '../../utils/cn';
import { formatRupiah, formatRupiahCompact } from '../../utils/formatCurrency';
import Button from '../ui/Button';
import Card from '../ui/Card';
import ProgressBar from '../ui/ProgressBar';
import Slider from '../ui/Slider';
import ToolResultChip from './ToolResultChip';

interface PriceSimulatorProps {
  selectedPackage: ServicePackageDTO;
  packages: ServicePackageDTO[];
  hours: number;
  clients: number;
  income: number;
  incomeTarget: number;
  hoursPerClient: number;
  disabled: boolean;
  saving: boolean;
  simulation: PricingSimulationResult | null;
  simulationStatus: ToolChipStatus;
  simulationError: string | null;
  onHours: (n: number) => void;
  onClients: (n: number) => void;
  onApplyRecommended: () => void;
}

function formatMoney(amount: number, currency: string, compact = false): string {
  const code = (currency || 'IDR').toUpperCase();
  if (code === 'IDR') {
    return compact ? formatRupiahCompact(amount) : formatRupiah(amount);
  }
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

function Hint({ tone, children }: { tone: 'good' | 'warn' | 'info'; children: string }) {
  const dot = { good: 'bg-[#FFD600]', warn: 'bg-[#FF2D20]', info: 'bg-[#0A84FF]' }[tone];
  return (
    <p className="flex gap-2 text-xs text-slate-800">
      <span
        aria-hidden="true"
        className={cn('mt-0.5 h-3 w-3 shrink-0 rounded-sm border-2 border-slate-900', dot)}
      />
      <span>{children}</span>
    </p>
  );
}

export default function PriceSimulator({
  selectedPackage,
  packages,
  hours,
  clients,
  income,
  incomeTarget,
  hoursPerClient,
  disabled,
  saving,
  simulation,
  simulationStatus,
  simulationError,
  onHours,
  onClients,
  onApplyRecommended,
}: PriceSimulatorProps) {
  const currency = (selectedPackage.currency || 'IDR').toUpperCase();
  const isIdr = currency === 'IDR';
  const target = compareToTarget(income, incomeTarget);
  const capacity = assessCapacity(hoursPerClient, selectedPackage.estimated_hours);

  const selectedIndex = Math.max(
    0,
    packages.findIndex((pkg) => pkg.id === selectedPackage.id),
  );
  const matchedServerPkg = simulation
    ? findSimulatedPackageMatch(
        selectedPackage.tier_name,
        simulation.packages,
        selectedIndex,
      )
    : null;

  const hasRecommendationDiff = Boolean(
    simulation &&
      packages.some((pkg, idx) => {
        const match = findSimulatedPackageMatch(pkg.tier_name, simulation.packages, idx);
        if (!match) return false;
        return (
          Math.round(pkg.price_amount) !== Math.round(match.recommended_price) ||
          pkg.simulated_clients_per_month !== match.simulated_clients_per_month ||
          (pkg.currency || 'IDR').toUpperCase() !== match.currency.toUpperCase()
        );
      }),
  );

  return (
    <Card title="Simulasi Harga" index={4}>
      <div className="mb-4">
        <ToolResultChip tool={TOOL.CALCULATE_SERVICE_PRICING} status={simulationStatus} />
      </div>

      <div className="space-y-5">
        <div>
          <Slider
            label="Jam kerja per minggu"
            unit="jam"
            value={hours}
            min={SIMULATOR_LIMITS.hours.min}
            max={SIMULATOR_LIMITS.hours.max}
            disabled={disabled}
            onChange={onHours}
          />
          <p className="mt-1 text-[11px] text-slate-600">
            Hanya untuk simulasi lokal dan perhitungan rekomendasi server; tidak mengubah Profil Skill.
          </p>
        </div>

        <Slider
          label="Klien per bulan"
          unit="klien"
          value={clients}
          min={SIMULATOR_LIMITS.clients.min}
          max={SIMULATOR_LIMITS.clients.max}
          disabled={disabled}
          onChange={onClients}
        />
      </div>

      <hr className="my-5 border-t border-slate-300" />

      <div
        role="status"
        aria-live="polite"
        className="rounded-lg border-2 border-slate-900 bg-[#0A84FF] px-4 py-3.5 text-slate-950"
      >
        <p className="text-4xl font-extrabold leading-none tracking-tight">
          {formatMoney(income, currency, true)}
        </p>
        <p className="mt-1.5 text-xs font-bold">
          ESTIMASI penghasilan/bulan (proyeksi harga tersimpan)
        </p>
        <p className="mt-0.5 text-[11px]">
          {selectedPackage.tier_name} ({formatMoney(selectedPackage.price_amount, currency)}) ×{' '}
          {clients} klien
        </p>
      </div>

      <div className="mt-4 space-y-3">
        {incomeTarget > 0 && isIdr && (
          <>
            <ProgressBar
              label={`Target kamu ${formatRupiahCompact(incomeTarget)}/bulan`}
              value={Math.min(100, target.percent)}
              tone={target.reached ? 'yellow' : 'blue'}
            />
            <Hint tone={target.reached ? 'good' : 'info'}>
              {target.reached
                ? 'Proyeksi ini sudah mencapai targetmu.'
                : `Masih kurang ${formatRupiahCompact(target.gap)} dari targetmu. Coba tambah klien, atur jam kerja, atau pilih paket lebih tinggi.`}
            </Hint>
          </>
        )}
        {incomeTarget > 0 && !isIdr && (
          <Hint tone="info">
            Perbandingan otomatis terhadap target Profil Skill hanya tersedia untuk paket bermata uang IDR.
          </Hint>
        )}
        <Hint tone={capacity.level === 'tight' ? 'warn' : 'info'}>{capacity.text}</Hint>
      </div>

      <hr className="my-5 border-t border-slate-300" />

      <div className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-950">
            Rekomendasi Harga Server
          </h3>
          {simulation && (
            <span className="rounded-full border border-slate-900 bg-white px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
              ESTIMASI
            </span>
          )}
        </div>

        {simulationStatus === 'error' ? (
          <p className="mt-2 text-xs font-semibold text-red-700">
            {simulationError || 'Rekomendasi server gagal dihitung. Silakan geser ulang slider untuk mencoba lagi.'}
          </p>
        ) : simulation && matchedServerPkg ? (
          <div className="mt-3 space-y-3 text-xs text-slate-800">
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="font-semibold text-slate-600">Tarif dasar/jam</dt>
                <dd className="mt-0.5 text-sm font-extrabold text-slate-950">
                  {formatMoney(simulation.effective_hourly_rate, simulation.currency)}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">Kapasitas jam/bulan</dt>
                <dd className="mt-0.5 text-sm font-extrabold text-slate-950">
                  {simulation.monthly_available_hours} jam
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">
                  Harga {matchedServerPkg.tier_name}
                </dt>
                <dd className="mt-0.5 text-sm font-extrabold text-slate-950">
                  {formatMoney(matchedServerPkg.recommended_price, matchedServerPkg.currency)}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">Kapasitas klien realistis</dt>
                <dd className="mt-0.5 text-sm font-extrabold text-slate-950">
                  {matchedServerPkg.simulated_clients_per_month} klien/bulan
                </dd>
              </div>
            </dl>
            <p className="text-[11px] text-slate-600">
              Potensi paket terpilih versi server:{' '}
              <strong className="text-slate-950">
                {formatMoney(
                  matchedServerPkg.simulated_monthly_income,
                  matchedServerPkg.currency,
                )}
                /bulan
              </strong>{' '}
              (berdasarkan ~60% kapasitas jam kerja).
            </p>

            {!disabled && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={saving}
                  disabled={!hasRecommendationDiff || saving}
                  onClick={onApplyRecommended}
                >
                  Terapkan Rekomendasi Server
                </Button>
                {!hasRecommendationDiff && (
                  <span className="text-[11px] font-semibold text-slate-600">
                    Seluruh paket sudah sesuai rekomendasi saat ini.
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-600">
            Menghitung rekomendasi tarif dan kapasitas berdasarkan parameter saat ini…
          </p>
        )}
      </div>
    </Card>
  );
}