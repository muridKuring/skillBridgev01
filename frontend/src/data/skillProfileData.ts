import type { SkillAnalysis, SkillLevel, SkillProfile } from '../types/skill';

export const SKILL_LEVELS: SkillLevel[] = ['Pemula', 'Menengah', 'Mahir'];

export const LEVEL_HINT: Record<SkillLevel, string> = {
  Pemula: 'Baru belajar dan belum banyak proyek.',
  Menengah: 'Sudah punya beberapa proyek nyata.',
  Mahir: 'Terbiasa menangani proyek yang kompleks.',
};

export const SKILL_SUGGESTIONS = [
  'UI/UX Design',
  'Frontend Development',
  'Graphic Design',
  'Copywriting',
  'Video Editing',
  'Social Media',
  'Data Analysis',
  'Fotografi',
];

export const INCOME_PRESETS = [500_000, 1_000_000, 1_500_000, 2_500_000];

export const MAX_SKILLS = 6;

export const EMPTY_PROFILE: SkillProfile = {
  skills: [],
  level: 'Pemula',
  projects: '',
  interest: '',
  hoursPerWeek: 5,
  incomeTarget: 1_000_000,
};

/** Profil contoh untuk akun demo (Alex Morgan) */
export const DEMO_PROFILE: SkillProfile = {
  skills: ['UI/UX Design', 'Frontend Development'],
  level: 'Menengah',
  projects: 'Redesign web portofolio, aplikasi kantin',
  interest: 'Membantu UMKM tampil digital',
  hoursPerWeek: 12,
  incomeTarget: 1_500_000,
};

export const DEMO_ANALYSIS: SkillAnalysis = {
  id: 'demo-analysis-legacy',
  strengths: ['Kekuatan utama skill (data demo legacy)'],
  overlaps: ['Irisan keahlian (data demo legacy)'],
  growthAreas: ['Area pengembangan (data demo legacy)'],
  confidenceLevel: 'medium',
  strength: 'Desain antarmuka dan implementasi frontend.',
  overlap: 'Landing page untuk UMKM.',
  growth: 'Komunikasi klien.',
  confidence: 'Sedang',
  reason: 'Dua proyek memakai alur desain ke kode. Pengalaman klien: data belum tersedia.',
  reasons: [
    'Skill utama: UI/UX Design, Frontend Development (level Menengah).',
    'Dua proyek yang kamu tulis memakai alur desain ke kode.',
    'Waktu luang 12 jam/minggu cukup untuk 1–2 klien kecil per bulan.',
  ],
  version: 1,
  saved: true,
};