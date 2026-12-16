export type SkillLevel = 'Pemula' | 'Menengah' | 'Mahir';
export type Confidence = 'Rendah' | 'Sedang' | 'Tinggi';

export interface SkillProfile {
  skills: string[];
  level: SkillLevel;
  projects: string;
  interest: string;
  hoursPerWeek: number;
  incomeTarget: number;
}

export interface SkillAnalysis {
  strength: string;
  overlap: string;
  growth: string;
  confidence: Confidence;
  reason: string;
  reasons: string[];
  version: number;
  saved: boolean;
}

export type ProfileErrors = Partial<Record<'skills' | 'hoursPerWeek' | 'incomeTarget', string>>;

export interface ActionResult {
  ok: boolean;
  message: string;
}