import { OPPORTUNITY_IDEAS } from '../data/opportunitiesData';
import type { OpportunityData } from '../types/opportunity';
import { skillService } from './skillService';

/* Mock: ide berasal dari data contoh, pilihan user disimpan di localStorage.
   Saat backend riset pasar siap, ganti isi `load` dengan panggilan API. */

const key = (uid: string) => `sb_opportunity_selected_${uid}`;

function readSelected(uid: string): string | null {
  try {
    return localStorage.getItem(key(uid));
  } catch {
    return null;
  }
}

export const opportunityService = {
  async load(userId: string, isDemo: boolean): Promise<OpportunityData> {
    // Riset pasar baru ada setelah user punya analisis skill
    const { analysis } = await skillService.load(userId, isDemo);
    const ideas = analysis ? OPPORTUNITY_IDEAS : [];
    const saved = readSelected(userId);
    return {
      hasAnalysis: !!analysis,
      ideas,
      selectedId: ideas.some((i) => i.id === saved) ? saved : null,
    };
  },

  select(userId: string, id: string | null) {
    try {
      if (id) localStorage.setItem(key(userId), id);
      else localStorage.removeItem(key(userId));
    } catch {
      /* abaikan jika storage tidak tersedia */
    }
  },
};