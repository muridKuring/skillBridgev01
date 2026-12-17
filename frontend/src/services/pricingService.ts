import { DEFAULT_CHECKLIST, DEMO_PLAN } from '../data/businessPlanData';
import type { BusinessPlan, PlanLoadResult } from '../types/businessPlan';
import type { ServiceIdea } from '../types/opportunity';
import type { SkillProfile } from '../types/skill';
import { opportunityService } from './opportunityService';
import { skillService } from './skillService';

/* Mock: rencana disimpan di localStorage per user. Saat backend siap, ganti isi `load` dan `save`. */

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const key = (uid: string) => `sb_plan_${uid}`;

function read(uid: string): BusinessPlan | null {
  try {
    const raw = localStorage.getItem(key(uid));
    return raw ? (JSON.parse(raw) as BusinessPlan) : null;
  } catch {
    return null;
  }
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** Rencana awal dari ide yang dipilih. Dianggap v1 buatan agen. */
function buildPlanFromIdea(idea: ServiceIdea, profile: SkillProfile): BusinessPlan {
  const { priceMin: min, priceMax: max } = idea;
  return {
    title: idea.title,
    version: 1,
    target: idea.client,
    scope: `Pekerjaan inti: ${idea.title.toLowerCase()}.`,
    tiers: [
      { id: 'hemat', name: 'Hemat', price: min, desc: 'Versi dasar, 1 revisi.' },
      { id: 'standar', name: 'Standar', price: roundTo(min + (max - min) * 0.4, 50_000), desc: 'Paket utama, 2 revisi.' },
      { id: 'premium', name: 'Premium', price: max, desc: 'Paket lengkap, 3 revisi.' },
    ],
    selectedTier: 'standar',
    checklist: DEFAULT_CHECKLIST(),
    hoursPerWeek: Math.min(profile.hoursPerWeek, 40),
    clientsPerMonth: 2,
  };
}

export const pricingService = {
  async load(userId: string, isDemo: boolean): Promise<PlanLoadResult> {
    const { profile, analysis } = await skillService.load(userId, isDemo);
    const incomeTarget = profile.incomeTarget;

    const stored = read(userId);
    if (stored) return { status: 'ready', plan: stored, incomeTarget };
    if (isDemo) return { status: 'ready', plan: DEMO_PLAN, incomeTarget };
    if (!analysis) return { status: 'no-analysis' };

    const opp = await opportunityService.load(userId, isDemo);
    const idea = opp.ideas.find((i) => i.id === opp.selectedId);
    if (!idea) return { status: 'no-idea' };
    return { status: 'ready', plan: buildPlanFromIdea(idea, profile), incomeTarget };
  },

  async save(userId: string, plan: BusinessPlan): Promise<void> {
    await wait(400);
    try {
      localStorage.setItem(key(userId), JSON.stringify(plan));
    } catch {
      /* abaikan jika storage tidak tersedia */
    }
  },
};