/** 1500000 -> Rp1.500.000 */
export const formatRupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;

/** 900000 -> Rp900rb, 1500000 -> Rp1,5jt */
export function formatRupiahCompact(n: number) {
  if (n >= 1_000_000) {
    return `Rp${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}jt`;
  }
  return `Rp${Math.round(n / 1000).toLocaleString('id-ID')}rb`;
}

/** (500000, 1500000) -> Rp500rb–1,5jt · (1000000, 2500000) -> Rp1–2,5jt · (300000, 800000) -> Rp300–800rb */
export function formatRupiahRange(min: number, max: number) {
  const unit = (n: number) => (n >= 1_000_000 ? 'jt' : 'rb');
  const num = (n: number) =>
    n >= 1_000_000
      ? (n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })
      : Math.round(n / 1000).toLocaleString('id-ID');
  return unit(min) === unit(max)
    ? `Rp${num(min)}–${num(max)}${unit(max)}`
    : `Rp${num(min)}${unit(min)}–${num(max)}${unit(max)}`;
}

/** "Rp1.500.000" -> 1500000 */
export const parseRupiah = (s: string) => Number(s.replace(/\D/g, '')) || 0;