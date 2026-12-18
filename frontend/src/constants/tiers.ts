import type { TierId } from '../types/businessPlan';

export const TIER_BADGE: Partial<Record<TierId, { label: string; tone: 'neutral' | 'blue' }>> = {
  standar: { label: 'Populer', tone: 'neutral' },
  premium: { label: 'Paket lengkap', tone: 'blue' },
};

export const SIMULATOR_LIMITS = {
  hours: { min: 1, max: 40 },
  clients: { min: 1, max: 10 },
} as const;