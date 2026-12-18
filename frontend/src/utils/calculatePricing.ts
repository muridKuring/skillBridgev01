export const calculateIncome = (price: number, clients: number) => price * clients;

/** Perkiraan jam kerja per klien dalam sebulan (4 minggu) */
export const monthlyHoursPerClient = (hoursPerWeek: number, clients: number) =>
  Math.round((hoursPerWeek * 4) / Math.max(clients, 1));

export type CapacityLevel = 'tight' | 'ok' | 'loose';

export function assessCapacity(hoursPerClient: number): { level: CapacityLevel; text: string } {
  if (hoursPerClient < 8) {
    return { level: 'tight', text: `Hanya ±${hoursPerClient} jam per klien per bulan. Waktunya bisa terlalu sempit.` };
  }
  if (hoursPerClient > 40) {
    return { level: 'loose', text: `±${hoursPerClient} jam per klien per bulan. Kamu masih bisa menerima lebih banyak klien.` };
  }
  return { level: 'ok', text: `±${hoursPerClient} jam per klien per bulan. Cukup untuk menyelesaikan satu proyek.` };
}

export function compareToTarget(income: number, target: number) {
  return {
    percent: target > 0 ? Math.round((income / target) * 100) : 100,
    reached: income >= target,
    gap: Math.max(0, target - income),
  };
}