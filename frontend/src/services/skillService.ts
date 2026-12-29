import {
  CONFIDENCE_LEVEL_LABELS,
  INTEREST_LEVEL_LABELS,
  PROFICIENCY_LEVEL_LABELS,
} from '../constants/labels';
import type {
  Confidence,
  ConfidenceLevel,
  DraftPublicContact,
  DraftSampleProject,
  DraftSkillItem,
  InterestLevel,
  ProficiencyLevel,
  ProfileErrors,
  PublicContactErrors,
  PublicContactItem,
  SampleProject,
  SkillAnalysis,
  SkillAnalysisRecord,
  SkillItemErrors,
  SkillProfileDraft,
  SkillProfileRecord,
  SkillProjectErrors,
  UserSkillRecord,
} from '../types/skill';
import { formatRupiah } from '../utils/formatCurrency';
import { api } from './api';

export const MAX_SKILLS = 12;
export const MAX_PROJECTS_PER_SKILL = 20;
export const MAX_PUBLIC_CONTACTS = 10;

export const SKILL_CATEGORIES = [
  'Programming / Web Development',
  'UI/UX Design',
  'Digital Marketing',
  'Desain Grafis',
  'Penulisan & Konten',
  'Video & Multimedia',
  'Data & Administrasi',
] as const;

export const EMPTY_SKILL_PROFILE: SkillProfileDraft = {
  goal_statement: '',
  weekly_available_hours: 10,
  income_target: 0,
  summary_notes: '',
  public_email: '',
  photo_url: '',
  public_contacts: [],
  skills: [],
};

const EMAIL_REGEX =
  /^[a-zA-Z0-9._%+-]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

export function isValidEmailAddress(raw: string): boolean {
  if (typeof raw !== 'string' || raw.length < 5 || raw.length > 254) return false;
  if (/[\s\r\n\0]/.test(raw) || raw.includes('..')) return false;
  const [localPart] = raw.split('@');
  if (!localPart || localPart.startsWith('.') || localPart.endsWith('.')) return false;
  return EMAIL_REGEX.test(raw);
}

export function isValidHttpsUrl(raw: string): boolean {
  if (typeof raw !== 'string' || !raw || /[\s\r\n\0]/.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === 'https:' &&
      Boolean(parsed.hostname) &&
      parsed.hostname.includes('.') &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

export function isValidMailtoUrl(raw: string): boolean {
  if (typeof raw !== 'string' || !raw || /[\s\r\n\0]/.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol !== 'mailto:' ||
      parsed.hostname ||
      parsed.username ||
      parsed.password
    ) {
      return false;
    }
    if (parsed.search || parsed.hash) return false;
    return isValidEmailAddress(decodeURIComponent(parsed.pathname || ''));
  } catch {
    return false;
  }
}

export function isValidContactUrl(raw: string): boolean {
  return isValidHttpsUrl(raw) || isValidMailtoUrl(raw);
}

export function createLocalKey(prefix = 'skill'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptySkillItem(): DraftSkillItem {
  return {
    localKey: createLocalKey(),
    skill_name: '',
    category: SKILL_CATEGORIES[0],
    proficiency_level: 'beginner',
    interest_level: 'high',
    sample_projects: [],
  };
}

export function createEmptySampleProject(): DraftSampleProject {
  return {
    title: '',
    description: '',
    role: '',
    year: '',
    image: '',
    link: '',
    url: '',
  };
}

export function createEmptyPublicContact(): DraftPublicContact {
  return {
    label: '',
    url: '',
  };
}

function extractReadableText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const preferredKeys = [
      'title',
      'name',
      'label',
      'area',
      'skill',
      'overlap',
      'summary',
      'description',
      'detail',
      'reason',
      'recommendation',
      'note',
    ];
    const parts: string[] = [];
    const primary = obj.title ?? obj.name ?? obj.area ?? obj.label;
    const secondary = obj.description ?? obj.detail ?? obj.summary ?? obj.reason;

    if (typeof primary === 'string' && primary.trim()) {
      parts.push(primary.trim());
    }
    if (
      typeof secondary === 'string' &&
      secondary.trim() &&
      secondary.trim() !== primary
    ) {
      parts.push(secondary.trim());
    }
    if (parts.length > 0) return parts.join(' — ');

    for (const key of preferredKeys) {
      if (typeof obj[key] === 'string' && (obj[key] as string).trim()) {
        return (obj[key] as string).trim();
      }
    }

    const stringValues = Object.values(obj)
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.trim());
    if (stringValues.length > 0) return stringValues.join(' — ');
  }
  return '';
}

function toStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(extractReadableText).filter(Boolean);
  }
  const single = extractReadableText(value);
  return single ? [single] : [];
}

function normalizeConfidenceLevel(raw: unknown): ConfidenceLevel {
  if (raw === 'high' || raw === 'medium' || raw === 'low') return raw;
  return 'medium';
}

function toIndonesianConfidence(level: ConfidenceLevel): Confidence {
  return CONFIDENCE_LEVEL_LABELS[level];
}

function normalizeProficiency(raw: unknown): ProficiencyLevel {
  if (raw === 'beginner' || raw === 'intermediate' || raw === 'advanced') {
    return raw;
  }
  return 'beginner';
}

function normalizeInterest(raw: unknown): InterestLevel {
  if (raw === 'low' || raw === 'medium' || raw === 'high') return raw;
  return 'medium';
}

function normalizePublicContacts(raw: unknown): DraftPublicContact[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      label: typeof item.label === 'string' ? item.label : '',
      url: typeof item.url === 'string' ? item.url : '',
    }));
}

function normalizeSampleProjects(raw: unknown): DraftSampleProject[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const rawLink =
        typeof item.link === 'string' && item.link.trim()
          ? item.link
          : typeof item.url === 'string'
            ? item.url
            : '';
      const rawYear =
        typeof item.year === 'number' && Number.isInteger(item.year)
          ? String(item.year)
          : typeof item.year === 'string'
            ? item.year
            : '';

      return {
        title: typeof item.title === 'string' ? item.title : '',
        description: typeof item.description === 'string' ? item.description : '',
        role: typeof item.role === 'string' ? item.role : '',
        year: rawYear,
        image: typeof item.image === 'string' ? item.image : '',
        link: rawLink,
        url: rawLink,
      };
    });
}

function buildPublicContactsPayload(contacts: DraftPublicContact[]): PublicContactItem[] {
  return contacts
    .map((c) => ({
      label: c.label.trim(),
      url: c.url.trim(),
    }))
    .filter((c) => c.label.length > 0 || c.url.length > 0);
}

function buildSkillPayload(item: DraftSkillItem) {
  const sample_projects: SampleProject[] = item.sample_projects.map((p) => {
    const cleanRole = p.role.trim();
    const cleanYear = p.year.trim();
    const cleanImage = p.image.trim();
    const cleanLink = (p.link || p.url).trim();
    const project: SampleProject = {
      title: p.title.trim(),
      description: p.description.trim(),
    };
    if (cleanRole) project.role = cleanRole;
    if (cleanYear) project.year = cleanYear;
    if (cleanImage) project.image = cleanImage;
    if (cleanLink) {
      project.link = cleanLink;
      project.url = cleanLink;
    }
    return project;
  });

  return {
    skill_name: item.skill_name.trim(),
    category: item.category.trim(),
    proficiency_level: item.proficiency_level,
    interest_level: item.interest_level,
    sample_projects,
  };
}

export function serializeSkillDraft(draft: SkillProfileDraft): string {
  return JSON.stringify({
    goal_statement: draft.goal_statement.trim(),
    weekly_available_hours: Math.round(Number(draft.weekly_available_hours) || 0),
    income_target: Math.max(0, Number(draft.income_target) || 0),
    summary_notes: draft.summary_notes.trim(),
    public_email: draft.public_email.trim(),
    photo_url: draft.photo_url.trim(),
    public_contacts: buildPublicContactsPayload(draft.public_contacts),
    skills: draft.skills.map((s) => ({
      id: s.id ?? null,
      ...buildSkillPayload(s),
    })),
  });
}

function serializeSkillPayload(item: DraftSkillItem): string {
  return JSON.stringify(buildSkillPayload(item));
}

function extractProfileRecord(raw: unknown): (SkillProfileRecord & { skills?: UserSkillRecord[] }) | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if ('profile' in obj) {
    return (obj.profile as (SkillProfileRecord & { skills?: UserSkillRecord[] }) | null) ?? null;
  }
  if (typeof obj.id === 'string' || typeof obj.goal_statement === 'string') {
    return obj as unknown as SkillProfileRecord & { skills?: UserSkillRecord[] };
  }
  return null;
}

function extractSkillList(raw: unknown): UserSkillRecord[] {
  if (Array.isArray(raw)) return raw as UserSkillRecord[];
  if (raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).skills)) {
    return (raw as Record<string, unknown>).skills as UserSkillRecord[];
  }
  return [];
}

function extractSkillRecord(raw: unknown): UserSkillRecord {
  if (raw && typeof raw === 'object' && 'skill' in (raw as Record<string, unknown>)) {
    return (raw as Record<string, unknown>).skill as UserSkillRecord;
  }
  return raw as UserSkillRecord;
}

export function mapSkillRecordToDraft(record: UserSkillRecord): DraftSkillItem {
  return {
    localKey: record.id,
    id: record.id,
    skill_name: record.skill_name ?? '',
    category: record.category ?? SKILL_CATEGORIES[0],
    proficiency_level: normalizeProficiency(record.proficiency_level),
    interest_level: normalizeInterest(record.interest_level),
    sample_projects: normalizeSampleProjects(record.sample_projects),
  };
}

export function mapProfileToDraft(
  profile: SkillProfileRecord | null,
  skills: UserSkillRecord[],
): SkillProfileDraft {
  if (!profile) {
    return { ...EMPTY_SKILL_PROFILE, public_contacts: [], skills: [] };
  }
  return {
    goal_statement: profile.goal_statement ?? '',
    weekly_available_hours: Number(profile.weekly_available_hours) || 1,
    income_target: Number(profile.income_target) || 0,
    summary_notes: profile.summary_notes ?? '',
    public_email: profile.public_email ?? '',
    photo_url: profile.photo_url ?? '',
    public_contacts: normalizePublicContacts(profile.public_contacts),
    skills: skills.map(mapSkillRecordToDraft),
  };
}

export function mapAnalysisRecord(
  record: SkillAnalysisRecord | null,
  draft?: SkillProfileDraft,
): SkillAnalysis | null {
  if (!record) return null;

  const strengths = toStringList(record.strengths);
  const overlaps = toStringList(record.skill_overlaps);
  const growthAreas = toStringList(record.growth_areas);
  const confidenceLevel = normalizeConfidenceLevel(record.confidence_level);
  const confidence = toIndonesianConfidence(confidenceLevel);
  const reason = record.rationale?.trim() || 'Alasan analisis belum tersedia.';

  const reasons: string[] = [reason];
  if (draft && draft.skills.length > 0) {
    const summarySkills = draft.skills
      .map(
        (s) =>
          `${s.skill_name} (${PROFICIENCY_LEVEL_LABELS[s.proficiency_level]}, minat ${INTEREST_LEVEL_LABELS[s.interest_level].toLowerCase()})`,
      )
      .join(', ');
    reasons.push(`Keahlian yang dibaca agen: ${summarySkills}.`);
    reasons.push(
      `Waktu luang ${draft.weekly_available_hours} jam/minggu dengan target ${formatRupiah(draft.income_target)}/bulan.`,
    );
  }

  return {
    id: record.id,
    skillProfileId: record.skill_profile_id,
    strengths,
    overlaps,
    growthAreas,
    strength: strengths.join('; ') || 'Belum ada rincian kekuatan.',
    overlap: overlaps.join('; ') || 'Belum ada rincian irisan keahlian.',
    growth: growthAreas.join('; ') || 'Belum ada rincian area pengembangan.',
    confidence,
    confidenceLevel,
    reason,
    reasons,
    createdAt: record.created_at,
  };
}

/* ---------- logika validasi murni (selaras dengan profileValidator.js) ---------- */
export function validateProfile(draft: SkillProfileDraft): ProfileErrors {
  const errors: ProfileErrors = {};
  const goal = draft.goal_statement.trim();

  if (goal.length < 10) {
    errors.goal_statement = 'Tujuan minimal 10 karakter agar agen memahami konteks Anda.';
  } else if (goal.length > 1000) {
    errors.goal_statement = 'Tujuan maksimal 1000 karakter.';
  }

  if (
    !Number.isInteger(draft.weekly_available_hours) ||
    draft.weekly_available_hours < 1 ||
    draft.weekly_available_hours > 168
  ) {
    errors.weekly_available_hours = 'Isi bilangan bulat antara 1 dan 168 jam.';
  }

  if (!Number.isFinite(draft.income_target) || draft.income_target < 0) {
    errors.income_target = 'Target penghasilan tidak boleh negatif.';
  }

  if (draft.summary_notes.trim().length > 2000) {
    errors.summary_notes = 'Catatan ringkas maksimal 2000 karakter.';
  }

  const publicEmail = draft.public_email.trim();
  if (publicEmail) {
    if (publicEmail.length > 254 || !isValidEmailAddress(publicEmail)) {
      errors.public_email = 'Format email publik tidak valid (contoh: nama@domain.com).';
    }
  }

  const photoUrl = draft.photo_url.trim();
  if (photoUrl) {
    if (photoUrl.length > 1000 || !isValidHttpsUrl(photoUrl)) {
      errors.photo_url = 'URL foto profil wajib menggunakan https:// yang valid.';
    }
  }

  if (draft.public_contacts.length > MAX_PUBLIC_CONTACTS) {
    errors.public_contacts = `Maksimal ${MAX_PUBLIC_CONTACTS} kontak publik.`;
  }

  const publicContactItems: Record<number, PublicContactErrors> = {};
  draft.public_contacts.forEach((contact, idx) => {
    const cErr: PublicContactErrors = {};
    const label = contact.label.trim();
    const url = contact.url.trim();

    if (!label) cErr.label = 'Label kontak wajib diisi.';
    else if (label.length > 50) cErr.label = 'Maksimal 50 karakter.';

    if (!url) cErr.url = 'URL kontak wajib diisi.';
    else if (url.length > 500) cErr.url = 'Maksimal 500 karakter.';
    else if (!isValidContactUrl(url)) {
      cErr.url = 'Gunakan tautan https:// atau mailto: yang valid.';
    }

    if (Object.keys(cErr).length > 0) {
      publicContactItems[idx] = cErr;
    }
  });
  if (Object.keys(publicContactItems).length > 0) {
    errors.publicContactItems = publicContactItems;
  }

  if (draft.skills.length === 0) {
    errors.skills = 'Tambahkan minimal satu keahlian utama.';
  }

  const skillItems: Record<string, SkillItemErrors> = {};
  for (const skill of draft.skills) {
    const itemErr: SkillItemErrors = {};
    const name = skill.skill_name.trim();
    const category = skill.category.trim();

    if (!name) itemErr.skill_name = 'Nama keahlian wajib diisi.';
    else if (name.length > 150) itemErr.skill_name = 'Maksimal 150 karakter.';

    if (!category) itemErr.category = 'Kategori wajib diisi.';
    else if (category.length > 100) itemErr.category = 'Maksimal 100 karakter.';

    const projectErrors: Record<number, SkillProjectErrors> = {};
    skill.sample_projects.forEach((proj, idx) => {
      const pErr: SkillProjectErrors = {};
      if (!proj.title.trim()) pErr.title = 'Judul proyek wajib diisi.';
      else if (proj.title.trim().length > 200) pErr.title = 'Maksimal 200 karakter.';

      if (!proj.description.trim()) pErr.description = 'Deskripsi proyek wajib diisi.';
      else if (proj.description.trim().length > 1000) pErr.description = 'Maksimal 1000 karakter.';

      if (proj.role.trim().length > 100) {
        pErr.role = 'Peran maksimal 100 karakter.';
      }
      if (proj.year.trim().length > 20) {
        pErr.year = 'Tahun maksimal 20 karakter.';
      }

      const image = proj.image.trim();
      if (image && (image.length > 1000 || !isValidHttpsUrl(image))) {
        pErr.image = 'URL gambar wajib menggunakan https:// yang valid.';
      }

      const link = (proj.link || proj.url).trim();
      if (link && (link.length > 500 || !isValidHttpsUrl(link))) {
        pErr.link = 'Tautan proyek wajib menggunakan https:// yang valid.';
      }

      if (Object.keys(pErr).length > 0) {
        projectErrors[idx] = pErr;
      }
    });

    if (Object.keys(projectErrors).length > 0) {
      itemErr.sample_projects = projectErrors;
    }

    if (Object.keys(itemErr).length > 0) {
      skillItems[skill.localKey] = itemErr;
    }
  }

  if (Object.keys(skillItems).length > 0) {
    errors.skillItems = skillItems;
  }

  return errors;
}

export function getCompleteness(draft: SkillProfileDraft) {
  const hasGoal = draft.goal_statement.trim().length >= 10;
  const hasSkills =
    draft.skills.length > 0 &&
    draft.skills.every((s) => s.skill_name.trim() && s.category.trim());
  const hasProject = draft.skills.some((s) =>
    s.sample_projects.some((p) => p.title.trim() && p.description.trim()),
  );
  const hasHours =
    Number.isInteger(draft.weekly_available_hours) &&
    draft.weekly_available_hours >= 1 &&
    draft.weekly_available_hours <= 168;
  const hasTarget = draft.income_target > 0;
  const hasNotes = draft.summary_notes.trim().length > 0;

  // Identitas publik portofolio (foto, email, kontak) tetap opsional agar akun tanpa foto tetap bisa 100%.
  const checks: [string, boolean][] = [
    ['Tujuan utama', hasGoal],
    ['Daftar keahlian', hasSkills],
    ['Contoh proyek', hasProject],
    ['Waktu luang', hasHours],
    ['Target penghasilan', hasTarget],
    ['Catatan ringkas', hasNotes],
  ];
  const done = checks.filter(([, ok]) => ok).length;

  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter(([, ok]) => !ok).map(([name]) => name),
  };
}

export function isAnalysisStale(
  profileRecord: SkillProfileRecord | null,
  skills: UserSkillRecord[],
  analysis: SkillAnalysis | null,
): boolean {
  if (!analysis?.createdAt) return false;
  const analysisTime = Date.parse(analysis.createdAt);
  if (Number.isNaN(analysisTime)) return false;

  const timestamps: number[] = [];
  if (profileRecord?.updated_at) {
    timestamps.push(Date.parse(profileRecord.updated_at));
  }
  for (const s of skills) {
    if (s.updated_at) timestamps.push(Date.parse(s.updated_at));
  }

  const latestEditTime = timestamps
    .filter((t) => !Number.isNaN(t))
    .reduce((max, t) => Math.max(max, t), 0);

  return latestEditTime - analysisTime > 2000;
}

export function summarizeProfileBlockReason(
  profileRecord: SkillProfileRecord | null,
  draft: SkillProfileDraft,
): string | null {
  if (!profileRecord) {
    return 'Lengkapi & simpan Profil Skill dulu untuk menjalankan analisis.';
  }
  const errs = validateProfile(draft);
  if (Object.keys(errs).length === 0) return null;

  if (errs.goal_statement) {
    return 'Tujuan utama minimal 10 karakter (maks. 1000). Lengkapi & simpan Profil Skill dulu.';
  }
  if (errs.weekly_available_hours) {
    return 'Waktu luang per minggu harus 1–168 jam. Perbaiki & simpan Profil Skill dulu.';
  }
  if (errs.income_target) {
    return 'Target penghasilan tidak valid. Perbaiki & simpan Profil Skill dulu.';
  }
  if (errs.summary_notes) {
    return 'Catatan ringkas melebihi 2000 karakter. Perbaiki & simpan Profil Skill dulu.';
  }
  if (errs.public_email) {
    return 'Email publik portofolio tidak valid. Perbaiki atau kosongkan lalu simpan profil.';
  }
  if (errs.photo_url) {
    return 'URL foto profil wajib https:// yang valid. Perbaiki atau kosongkan lalu simpan profil.';
  }
  if (errs.public_contacts || errs.publicContactItems) {
    return 'Periksa kembali daftar kontak publik (label & tautan https:// atau mailto:).';
  }
  if (errs.skills) {
    return 'Tambahkan minimal 1 keahlian dan simpan Profil Skill dulu.';
  }
  if (errs.skillItems) {
    return 'Lengkapi nama, kategori, atau detail proyek pada daftar keahlian lalu simpan profil.';
  }
  return 'Lengkapi & simpan Profil Skill dulu untuk menjalankan analisis.';
}

/* ---------- akses API backend ---------- */
export interface LoadedSkillWorkspace {
  profileRecord: SkillProfileRecord | null;
  skills: UserSkillRecord[];
  draft: SkillProfileDraft;
  analysis: SkillAnalysis | null;
  opportunitiesCount: number;
}

export interface Workflow1Result {
  analysis: SkillAnalysis | null;
  opportunitiesCount: number;
}

export const skillService = {
  async loadProfileAndSkills(): Promise<{
    profileRecord: SkillProfileRecord | null;
    skills: UserSkillRecord[];
  }> {
    const rawProfile = await api.get<unknown>('/profiles/me');
    const profileRecord = extractProfileRecord(rawProfile);

    if (!profileRecord) {
      return { profileRecord: null, skills: [] };
    }

    if (Array.isArray(profileRecord.skills)) {
      return { profileRecord, skills: profileRecord.skills };
    }

    const rawSkills = await api.get<unknown>('/skills');
    return { profileRecord, skills: extractSkillList(rawSkills) };
  },

  async load(): Promise<LoadedSkillWorkspace> {
    const [{ profileRecord, skills }, savedProjects] = await Promise.all([
      this.loadProfileAndSkills(),
      api.get<{
        skill_analyses?: SkillAnalysisRecord[];
        opportunities?: { skill_analysis_id?: string }[];
      }>('/dashboard/saved-projects', {
        params: { include_all_versions: 'false', limit: 1 },
      }),
    ]);

    const draft = mapProfileToDraft(profileRecord, skills);
    const latestAnalysis = savedProjects.skill_analyses?.[0] ?? null;
    const analysis = mapAnalysisRecord(latestAnalysis, draft);
    const opportunitiesCount = latestAnalysis
      ? (savedProjects.opportunities ?? []).filter(
          (o) => !o.skill_analysis_id || o.skill_analysis_id === latestAnalysis.id,
        ).length
      : 0;

    return {
      profileRecord,
      skills,
      draft,
      analysis,
      opportunitiesCount,
    };
  },

  async saveProfileAndSkills(
    draft: SkillProfileDraft,
    previousSkills: UserSkillRecord[],
    onSkillSynced?: (localKey: string, record: UserSkillRecord) => void,
  ): Promise<{ profileRecord: SkillProfileRecord; skills: UserSkillRecord[] }> {
    const public_contacts = buildPublicContactsPayload(draft.public_contacts);

    // 1. Wajib PUT /api/profiles/me lebih dulu agar akun baru tidak terkena 400 PROFILE_REQUIRED.
    const rawSaved = await api.put<unknown>('/profiles/me', {
      goal_statement: draft.goal_statement.trim(),
      weekly_available_hours: Math.round(draft.weekly_available_hours),
      income_target: Math.max(0, Number(draft.income_target) || 0),
      summary_notes: draft.summary_notes.trim() || null,
      public_email: draft.public_email.trim() || null,
      photo_url: draft.photo_url.trim() || null,
      public_contacts,
    });

    const profileRecord =
      extractProfileRecord(rawSaved) ??
      ({
        id: '',
        goal_statement: draft.goal_statement.trim(),
        weekly_available_hours: Math.round(draft.weekly_available_hours),
        income_target: Math.max(0, Number(draft.income_target) || 0),
        summary_notes: draft.summary_notes.trim() || null,
        public_email: draft.public_email.trim() || null,
        photo_url: draft.photo_url.trim() || null,
        public_contacts,
      } as SkillProfileRecord);

    const prevById = new Map(previousSkills.map((s) => [s.id, s]));
    const keptIds = new Set(
      draft.skills.map((s) => s.id).filter((id): id is string => Boolean(id)),
    );

    // 2. Hapus keahlian yang dibuang dari daftar.
    for (const oldSkill of previousSkills) {
      if (!keptIds.has(oldSkill.id)) {
        await api.delete(`/skills/${oldSkill.id}`);
      }
    }

    // 3. Perbarui keahlian lama yang berubah & buat keahlian baru.
    const syncedSkills: UserSkillRecord[] = [];
    for (const item of draft.skills) {
      const payload = buildSkillPayload(item);

      if (item.id && prevById.has(item.id)) {
        const previousDraftShape = mapSkillRecordToDraft(prevById.get(item.id)!);
        if (serializeSkillPayload(previousDraftShape) !== serializeSkillPayload(item)) {
          const updatedRaw = await api.patch<unknown>(`/skills/${item.id}`, payload);
          const updated = extractSkillRecord(updatedRaw);
          syncedSkills.push(updated);
          onSkillSynced?.(item.localKey, updated);
        } else {
          syncedSkills.push(prevById.get(item.id)!);
        }
      } else {
        const createdRaw = await api.post<unknown>('/skills', payload);
        const created = extractSkillRecord(createdRaw);
        syncedSkills.push(created);
        onSkillSynced?.(item.localKey, created);
      }
    }

    return { profileRecord, skills: syncedSkills };
  },

  async runWorkflow1(
    draft: SkillProfileDraft,
    userGoalNote?: string,
  ): Promise<Workflow1Result> {
    const trimmedNote = userGoalNote?.trim();
    const body = trimmedNote ? { user_goal_note: trimmedNote.slice(0, 500) } : {};

    const result = await api.post<{
      skill_analysis: SkillAnalysisRecord | null;
      opportunities?: unknown[];
    }>('/agent/workflows/skill-opportunity', body);

    return {
      analysis: mapAnalysisRecord(result.skill_analysis, draft),
      opportunitiesCount: Array.isArray(result.opportunities)
        ? result.opportunities.length
        : 0,
    };
  },
};