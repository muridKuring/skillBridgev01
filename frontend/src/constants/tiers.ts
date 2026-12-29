export interface TierBadgeInfo {
  label: string;
  tone: 'neutral' | 'blue';
}

/**
 * Menentukan badge tampilan berdasarkan kata kunci nama paket dari AI/user,
 * mengikuti pola inferMultiplier() di ai-agent/src/tools/pricingTool.js.
 */
export function getTierBadge(tierName: string): TierBadgeInfo | null {
  const normalized = tierName.trim().toLowerCase();
  if (
    normalized.includes('standar') ||
    normalized.includes('standard') ||
    normalized.includes('reguler')
  ) {
    return { label: 'Populer', tone: 'neutral' };
  }
  if (
    normalized.includes('premium') ||
    normalized.includes('pro') ||
    normalized.includes('lengkap')
  ) {
    return { label: 'Paket lengkap', tone: 'blue' };
  }
  return null;
}

export const SIMULATOR_LIMITS = {
  hours: { min: 1, max: 40 },
  clients: { min: 1, max: 10 },
} as const;