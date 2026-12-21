import type { SimulatedPackageResult } from '../types/businessPlan';

export const calculateIncome = (price: number, clients: number) => price * clients;

/** Perkiraan jam kerja per klien dalam sebulan (4 minggu) */
export const monthlyHoursPerClient = (hoursPerWeek: number, clients: number) =>
  Math.round((hoursPerWeek * 4) / Math.max(clients, 1));

export type CapacityLevel = 'tight' | 'ok' | 'loose';

/**
 * Menilai kecukupan jam kerja per klien. Jika estimasi jam paket tersedia dari DB,
 * ambang batas dibandingkan langsung dengan estimated_hours paket tersebut.
 */
export function assessCapacity(
  hoursPerClient: number,
  estimatedHours?: number,
): { level: CapacityLevel; text: string } {
  if (typeof estimatedHours === 'number' && Number.isFinite(estimatedHours) && estimatedHours > 0) {
    const roundedEst = Math.round(estimatedHours * 10) / 10;
    if (hoursPerClient < estimatedHours) {
      return {
        level: 'tight',
        text: `Hanya ±${hoursPerClient} jam per klien/bulan, sedangkan estimasi paket ini ±${roundedEst} jam. Waktunya berisiko terlalu sempit.`,
      };
    }
    if (hoursPerClient > Math.max(estimatedHours * 2.5, 40)) {
      return {
        level: 'loose',
        text: `±${hoursPerClient} jam per klien/bulan (estimasi paket ±${roundedEst} jam). Masih ada ruang untuk menerima lebih banyak klien.`,
      };
    }
    return {
      level: 'ok',
      text: `±${hoursPerClient} jam per klien/bulan, sebanding dengan estimasi paket ±${roundedEst} jam.`,
    };
  }

  if (hoursPerClient < 8) {
    return {
      level: 'tight',
      text: `Hanya ±${hoursPerClient} jam per klien per bulan. Waktunya bisa terlalu sempit.`,
    };
  }
  if (hoursPerClient > 40) {
    return {
      level: 'loose',
      text: `±${hoursPerClient} jam per klien per bulan. Kamu masih bisa menerima lebih banyak klien.`,
    };
  }
  return {
    level: 'ok',
    text: `±${hoursPerClient} jam per klien per bulan. Cukup untuk menyelesaikan satu proyek.`,
  };
}

export function compareToTarget(income: number, target: number) {
  return {
    percent: target > 0 ? Math.round((income / target) * 100) : 100,
    reached: income >= target,
    gap: Math.max(0, target - income),
  };
}

export function clampSimulatorValue(
  value: number,
  limits: { min: number; max: number },
): number {
  const safe = Number.isFinite(value) ? Math.round(value) : limits.min;
  return Math.min(limits.max, Math.max(limits.min, safe));
}

export function sortChecklistItems<T extends { sort_order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

export function sortServicePackages<T extends { price_amount: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.price_amount ?? 0) - (b.price_amount ?? 0));
}

/** Memilih paket default (utamakan paket Standar, lalu posisi tengah, lalu pertama). */
export function pickDefaultPackageId(
  packages: Array<{ id: string; tier_name: string }>,
): string | null {
  if (packages.length === 0) return null;
  const standard = packages.find((pkg) => {
    const name = pkg.tier_name.trim().toLowerCase();
    return name.includes('standar') || name.includes('standard') || name.includes('reguler');
  });
  if (standard) return standard.id;
  if (packages.length >= 3) return packages[Math.floor(packages.length / 2)].id;
  return packages[0].id;
}

/** Mencocokkan paket tersimpan dengan hasil rekomendasi server (nama dulu, fallback indeks). */
export function findSimulatedPackageMatch(
  tierName: string,
  simulatedPackages: SimulatedPackageResult[],
  fallbackIndex: number,
): SimulatedPackageResult | null {
  const normalized = tierName.trim().toLowerCase();
  const byName = simulatedPackages.find(
    (item) => item.tier_name.trim().toLowerCase() === normalized,
  );
  return byName ?? simulatedPackages[fallbackIndex] ?? null;
}