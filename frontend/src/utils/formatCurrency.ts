/** 1500000 -> Rp1.500.000 */
export const formatRupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;

export const formatCurrency = formatRupiah;

/** 900000 -> Rp900rb, 1500000 -> Rp1,5jt */
export function formatRupiahCompact(n: number) {
  if (n >= 1_000_000) {
    return `Rp${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}jt`;
  }
  return `Rp${Math.round(n / 1000).toLocaleString('id-ID')}rb`;
}

/** "Rp1.500.000" -> 1500000 */
export const parseRupiah = (s: string) => Number(s.replace(/\D/g, '')) || 0;