import { z } from 'zod';

const EMAIL_REGEX =
  /^[a-zA-Z0-9._%+-]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

/**
 * Validasi alamat email sederhana & aman (tanpa spasi, CRLF, atau titik ganda).
 */
export function isValidEmailAddress(value) {
  if (typeof value !== 'string') return false;
  if (value.length < 5 || value.length > 254) return false;
  if (/[\s\r\n\0]/.test(value) || value.includes('..')) return false;

  const [localPart] = value.split('@');
  if (!localPart || localPart.startsWith('.') || localPart.endsWith('.')) {
    return false;
  }

  return EMAIL_REGEX.test(value);
}

/**
 * Validasi URL ketat: hanya mengizinkan skema https:// tanpa kredensial tertanam
 * dan tanpa karakter whitespace/kontrol (mencegah XSS & phishing URL).
 */
export function isValidHttpsUrl(raw) {
  if (typeof raw !== 'string' || !raw || /[\s\r\n\0]/.test(raw)) {
    return false;
  }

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

/**
 * Validasi URL mailto: ketat (tanpa query string seperti ?bcc= atau karakter CRLF).
 */
export function isValidMailtoUrl(raw) {
  if (typeof raw !== 'string' || !raw || /[\s\r\n\0]/.test(raw)) {
    return false;
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'mailto:') return false;
    if (parsed.hostname || parsed.username || parsed.password) return false;
    if (parsed.search || parsed.hash) return false;

    const address = decodeURIComponent(parsed.pathname || '');
    return isValidEmailAddress(address);
  } catch {
    return false;
  }
}

/**
 * Validasi URL kontak publik: wajib https:// atau mailto: yang valid.
 */
export function isValidContactUrl(raw) {
  return isValidHttpsUrl(raw) || isValidMailtoUrl(raw);
}

function emptyStringToNull(val) {
  if (typeof val === 'string' && val.trim() === '') return null;
  return val;
}

function emptyStringToUndefined(val) {
  if (val === null) return undefined;
  if (typeof val === 'string' && val.trim() === '') return undefined;
  return val;
}

function normalizeOptionalYear(val) {
  if (val === null || val === undefined) return undefined;
  if (typeof val === 'number' && Number.isInteger(val)) return String(val);
  if (typeof val === 'string' && val.trim() === '') return undefined;
  return val;
}

function makeOptionalHttpsUrlSchema(label, maxLength = 1000) {
  return z
    .preprocess(
      emptyStringToUndefined,
      z
        .string({ error: `${label} harus berupa teks` })
        .trim()
        .max(maxLength, `${label} maksimal ${maxLength} karakter`)
        .refine(isValidHttpsUrl, `${label} wajib menggunakan skema https:// yang valid`)
        .optional()
    )
    .optional();
}

const nullableSummaryNotesSchema = z
  .preprocess(
    emptyStringToNull,
    z
      .string({ error: 'Catatan ringkas harus berupa teks' })
      .trim()
      .max(2000, 'Catatan ringkas maksimal 2000 karakter')
      .nullable()
  )
  .optional();

const nullablePublicEmailSchema = z
  .preprocess(
    emptyStringToNull,
    z
      .string({ error: 'Email publik harus berupa teks' })
      .trim()
      .max(254, 'Email publik maksimal 254 karakter')
      .refine(isValidEmailAddress, 'Format email publik tidak valid')
      .nullable()
  )
  .optional();

const nullablePhotoUrlSchema = z
  .preprocess(
    emptyStringToNull,
    z
      .string({ error: 'URL foto profil harus berupa teks' })
      .trim()
      .max(1000, 'URL foto profil maksimal 1000 karakter')
      .refine(
        isValidHttpsUrl,
        'URL foto profil wajib menggunakan skema https:// yang valid'
      )
      .nullable()
  )
  .optional();

/**
 * Item kontak publik dinamis pada skill_profiles.public_contacts.
 */
export const publicContactSchema = z.object({
  label: z
    .string({ error: 'Label kontak harus berupa teks' })
    .trim()
    .min(1, 'Label kontak wajib diisi')
    .max(50, 'Label kontak maksimal 50 karakter'),
  url: z
    .string({ error: 'URL kontak harus berupa teks' })
    .trim()
    .max(500, 'URL kontak maksimal 500 karakter')
    .refine(
      isValidContactUrl,
      'URL kontak wajib menggunakan skema https:// atau mailto: yang valid'
    ),
});

const publicContactsFieldSchema = z
  .preprocess(
    (val) => (val === null ? [] : val),
    z.array(publicContactSchema).max(10, 'Maksimal 10 kontak publik')
  )
  .optional();

/**
 * Validasi struktur item pada kolom JSONB user_skills.sample_projects.
 * Field `url` tetap dipertahankan untuk kompatibilitas mundur.
 */
export const sampleProjectSchema = z.object({
  title: z.string().trim().min(1, 'Judul proyek wajib diisi').max(200),
  description: z.string().trim().min(1, 'Deskripsi proyek wajib diisi').max(1000),
  url: makeOptionalHttpsUrlSchema('URL proyek', 500),
  role: z
    .preprocess(
      emptyStringToUndefined,
      z
        .string({ error: 'Peran proyek harus berupa teks' })
        .trim()
        .max(100, 'Peran proyek maksimal 100 karakter')
        .optional()
    )
    .optional(),
  year: z
    .preprocess(
      normalizeOptionalYear,
      z
        .string({ error: 'Tahun proyek harus berupa teks singkat atau bilangan bulat' })
        .trim()
        .max(20, 'Tahun proyek maksimal 20 karakter')
        .optional()
    )
    .optional(),
  image: makeOptionalHttpsUrlSchema('URL gambar proyek', 1000),
  link: makeOptionalHttpsUrlSchema('URL tautan proyek', 500),
});

/**
 * Skema untuk PUT /api/profiles/me (buat atau perbarui Skill Profile).
 */
export const upsertProfileSchema = z.object({
  goal_statement: z
    .string()
    .trim()
    .min(10, 'Tujuan (goal_statement) minimal 10 karakter agar AI Agent punya konteks jelas')
    .max(1000),
  weekly_available_hours: z.coerce
    .number()
    .int('Jam luang per minggu harus berupa bilangan bulat')
    .min(1, 'Minimal 1 jam per minggu')
    .max(168, 'Maksimal 168 jam per minggu'),
  income_target: z.coerce
    .number()
    .min(0, 'Target penghasilan tidak boleh negatif')
    .max(1_000_000_000_000, 'Target penghasilan melebihi batas wajar')
    .default(0),
  summary_notes: nullableSummaryNotesSchema,
  public_email: nullablePublicEmailSchema,
  photo_url: nullablePhotoUrlSchema,
  public_contacts: publicContactsFieldSchema,
});

/**
 * Skema untuk POST /api/skills (tambah keterampilan baru).
 */
export const createSkillSchema = z.object({
  skill_name: z.string().trim().min(1, 'Nama keterampilan wajib diisi').max(150),
  category: z.string().trim().min(1, 'Kategori keterampilan wajib diisi').max(100),
  proficiency_level: z.enum(['beginner', 'intermediate', 'advanced'], {
    error: 'proficiency_level harus salah satu dari: beginner, intermediate, advanced',
  }),
  interest_level: z.enum(['low', 'medium', 'high'], {
    error: 'interest_level harus salah satu dari: low, medium, high',
  }),
  sample_projects: z.array(sampleProjectSchema).max(20).default([]),
});

/**
 * Skema untuk PATCH /api/skills/:skillId (ubah sebagian field).
 * sample_projects dioverride tanpa .default([]) agar update parsial tidak menghapus proyek lama.
 */
export const updateSkillSchema = createSkillSchema
  .partial()
  .extend({
    sample_projects: z.array(sampleProjectSchema).max(20).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus dikirim untuk memperbarui keterampilan',
  });

/**
 * Validasi parameter URL :skillId agar pasti UUID valid sebelum menyentuh PostgreSQL.
 */
export const skillIdParamSchema = z.object({
  skillId: z.string().uuid('Parameter skillId harus berupa UUID yang valid'),
});