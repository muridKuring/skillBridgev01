/* Tipe lama dipertahankan agar ConfidenceBadge & modul mock Tahap 3B+ tetap kompilasi. */
export type SkillLevel = 'Pemula' | 'Menengah' | 'Mahir';
export type Confidence = 'Rendah' | 'Sedang' | 'Tinggi';

/* Enum asli sesuai validator & skema PostgreSQL backend. */
export type ProficiencyLevel = 'beginner' | 'intermediate' | 'advanced';
export type InterestLevel = 'low' | 'medium' | 'high';
export type ConfidenceLevel = 'low' | 'medium' | 'high';

export interface PublicContactItem {
  label: string;
  url: string;
}

export interface DraftPublicContact {
  label: string;
  url: string;
}

export interface SampleProject {
  title: string;
  description: string;
  role?: string;
  year?: string;
  image?: string;
  link?: string;
  url?: string;
}

export interface DraftSampleProject {
  title: string;
  description: string;
  role: string;
  year: string;
  image: string;
  link: string;
  url: string;
}

export interface SkillProfileRecord {
  id: string;
  user_id?: string;
  owner_name?: string | null;
  goal_statement: string;
  weekly_available_hours: number;
  income_target: number;
  summary_notes: string | null;
  public_email?: string | null;
  photo_url?: string | null;
  public_contacts?: PublicContactItem[];
  created_at?: string;
  updated_at?: string;
}

export interface UserSkillRecord {
  id: string;
  skill_profile_id?: string;
  skill_name: string;
  category: string;
  proficiency_level: ProficiencyLevel;
  interest_level: InterestLevel;
  sample_projects: SampleProject[];
  created_at?: string;
  updated_at?: string;
}

export interface SkillAnalysisRecord {
  id: string;
  skill_profile_id?: string;
  strengths: unknown;
  skill_overlaps: unknown;
  growth_areas: unknown;
  rationale: string | null;
  confidence_level: ConfidenceLevel;
  created_at?: string;
}

export interface DraftSkillItem {
  localKey: string;
  id?: string;
  skill_name: string;
  category: string;
  proficiency_level: ProficiencyLevel;
  interest_level: InterestLevel;
  sample_projects: DraftSampleProject[];
}

export interface SkillProfileDraft {
  goal_statement: string;
  weekly_available_hours: number;
  income_target: number;
  summary_notes: string;
  public_email: string;
  photo_url: string;
  public_contacts: DraftPublicContact[];
  skills: DraftSkillItem[];
}

export interface SkillAnalysis {
  id: string;
  skillProfileId?: string;
  strengths: string[];
  overlaps: string[];
  growthAreas: string[];
  strength: string;
  overlap: string;
  growth: string;
  confidence: Confidence;
  confidenceLevel: ConfidenceLevel;
  reason: string;
  reasons: string[];
  createdAt?: string;
}

export interface PublicContactErrors {
  label?: string;
  url?: string;
}

export interface SkillProjectErrors {
  title?: string;
  description?: string;
  role?: string;
  year?: string;
  image?: string;
  link?: string;
  url?: string;
}

export interface SkillItemErrors {
  skill_name?: string;
  category?: string;
  sample_projects?: Record<number, SkillProjectErrors>;
}

export interface ProfileErrors {
  goal_statement?: string;
  weekly_available_hours?: string;
  income_target?: string;
  summary_notes?: string;
  public_email?: string;
  photo_url?: string;
  public_contacts?: string;
  publicContactItems?: Record<number, PublicContactErrors>;
  skills?: string;
  skillItems?: Record<string, SkillItemErrors>;
}

export interface ActionResult {
  ok: boolean;
  message: string;
}