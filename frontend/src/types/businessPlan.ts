export type TierId = 'hemat' | 'standar' | 'premium';

export interface PricingTier {
  id: TierId;
  name: string;
  price: number;
  desc: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface BusinessPlan {
  title: string;
  version: number;
  target: string;
  scope: string;
  tiers: PricingTier[];
  selectedTier: TierId;
  checklist: ChecklistItem[];
  hoursPerWeek: number;
  clientsPerMonth: number;
}

/** Bagian rencana yang bisa diedit user sebelum disimpan */
export type PlanDraft = Pick<BusinessPlan, 'selectedTier' | 'checklist' | 'hoursPerWeek' | 'clientsPerMonth'>;

export type PlanLoadResult =
  | { status: 'ready'; plan: BusinessPlan; incomeTarget: number }
  | { status: 'no-analysis' }
  | { status: 'no-idea' };