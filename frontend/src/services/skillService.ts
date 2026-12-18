import { DEMO_ANALYSIS, DEMO_PROFILE, EMPTY_PROFILE } from '../data/skillProfileData';
import type { ProfileErrors, SkillAnalysis, SkillProfile } from '../types/skill';
import { formatRupiah } from '../utils/formatCurrency';

/* Data disimpan di localStorage per user (mock). Saat tabel Supabase siap,
   ganti isi fungsi di `skillService` saja; halaman dan hook tidak perlu berubah. */

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const storageKey = (uid: string, part: 'profile' | 'analysis') => `sb_skill_${part}_${uid}`;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* abaikan jika storage tidak tersedia */
  }
}

/* ---------- logika murni ---------- */
export function validateProfile(p: SkillProfile): ProfileErrors {
  const errors: ProfileErrors = {};
  if (p.skills.length === 0) errors.skills = 'Tambahkan minimal satu skill utama.';
  if (!Number.isFinite(p.hoursPerWeek) || p.hoursPerWeek < 1 || p.hoursPerWeek > 80) {
    errors.hoursPerWeek = 'Isi antara 1 dan 80 jam.';
  }
  if (p.incomeTarget < 0) errors.incomeTarget = 'Target tidak boleh negatif.';
  return errors;
}

export function getCompleteness(p: SkillProfile) {
  const checks: [string, boolean][] = [
    ['Skill utama', p.skills.length > 0],
    ['Level', !!p.level],
    ['Proyek', p.projects.trim().length > 0],
    ['Minat', p.interest.trim().length > 0],
    ['Waktu luang', p.hoursPerWeek > 0],
    ['Target penghasilan', p.incomeTarget > 0],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter(([, ok]) => !ok).map(([name]) => name),
  };
}

function buildAnalysis(p: SkillProfile, version: number): SkillAnalysis {
  const projectCount = p.projects.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).length;
  const hasDesign = p.skills.some((s) => /design|desain|ui|ux|grafis/i.test(s));
  const hasCode = p.skills.some((s) => /front|back|web|code|develop|program/i.test(s));
  const both = hasDesign && hasCode;
  const target = /umkm/i.test(p.interest) ? 'UMKM' : p.interest.trim() || 'bisnis lokal';
  const confidence = projectCount >= 4 ? 'Tinggi' : projectCount >= 2 && p.skills.length >= 2 ? 'Sedang' : 'Rendah';

  return {
    strength: both ? 'Desain antarmuka dan implementasi frontend.' : `Kemampuan ${p.skills.slice(0, 2).join(' dan ')}.`,
    overlap: `${both ? 'Landing page' : 'Layanan digital'} untuk ${target}.`,
    growth: p.hoursPerWeek < 6 ? 'Manajemen waktu dan komunikasi klien.' : 'Komunikasi klien.',
    confidence,
    reason: `${projectCount} proyek tercatat${both ? ' dengan alur desain ke kode' : ''}. Pengalaman klien: data belum tersedia.`,
    reasons: [
      `Skill utama: ${p.skills.join(', ')} (level ${p.level}).`,
      `${projectCount} proyek yang kamu tulis dipakai sebagai bukti kemampuan.`,
      `Waktu luang ${p.hoursPerWeek} jam/minggu dibandingkan target ${formatRupiah(p.incomeTarget)}/bulan.`,
    ],
    version,
    saved: false,
  };
}

/* ---------- akses data ---------- */
export const skillService = {
  async load(userId: string, isDemo: boolean) {
    await wait(350);
    return {
      profile: read<SkillProfile>(storageKey(userId, 'profile')) ?? (isDemo ? DEMO_PROFILE : EMPTY_PROFILE),
      analysis: read<SkillAnalysis>(storageKey(userId, 'analysis')) ?? (isDemo ? DEMO_ANALYSIS : null),
    };
  },

  async saveProfile(userId: string, profile: SkillProfile) {
    await wait(400);
    write(storageKey(userId, 'profile'), profile);
  },

  async analyze(profile: SkillProfile, previous: SkillAnalysis | null): Promise<SkillAnalysis> {
    await wait(1500);
    const version = previous ? (previous.saved ? previous.version + 1 : previous.version) : 1;
    return buildAnalysis(profile, version);
  },

  async saveAnalysis(userId: string, analysis: SkillAnalysis): Promise<SkillAnalysis> {
    await wait(300);
    const saved = { ...analysis, saved: true };
    write(storageKey(userId, 'analysis'), saved);
    return saved;
  },
};