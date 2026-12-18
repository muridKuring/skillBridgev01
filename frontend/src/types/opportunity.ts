import type { Confidence } from './skill';

export interface ServiceIdea {
  id: string;
  title: string;
  problem: string;
  client: string;
  assumption: string;
  priceMin: number;
  priceMax: number;
  confidence: Confidence;
  recommended: boolean;
  /** Alasan agen merekomendasikan ide ini (untuk tombol "Kenapa?") */
  why: string[];
  /** Cara menguji asumsi sebelum membuat penawaran */
  check: string;
}

export interface OpportunityData {
  /** false jika user belum punya analisis skill, jadi belum ada riset */
  hasAnalysis: boolean;
  ideas: ServiceIdea[];
  selectedId: string | null;
}