// backend/src/validators/profileValidator.js
import { z } from 'zod';

/**
 * Validasi struktur item pada kolom JSONB user_skills.sample_projects.
 * Selaras dengan format data di seed.sql ({ title, description, url? }).
 */
export const sampleProjectSchema = z.object({
  title: z.string().trim().min(1, 'Judul proyek wajib diisi').max(200),
  description: z.string().trim().min(1, 'Deskripsi proyek wajib diisi').max(1000),
  url: z.string().trim().url('URL proyek tidak valid').optional(),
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
  summary_notes: z.string().trim().max(2000).nullable().optional(),
});

/**
 * Skema untuk POST /api/skills (tambah keterampilan baru).
 */
export const createSkillSchema = z.object({
  skill_name: z.string().trim().min(1, 'Nama keterampilan wajib diisi').max(150),
  category: z.string().trim().min(1, 'Kategori keterampilan wajib diisi').max(100),
  proficiency_level: z.enum(['beginner', 'intermediate', 'advanced'], {
    errorMap: () => ({
      message: 'proficiency_level harus salah satu dari: beginner, intermediate, advanced',
    }),
  }),
  interest_level: z.enum(['low', 'medium', 'high'], {
    errorMap: () => ({
      message: 'interest_level harus salah satu dari: low, medium, high',
    }),
  }),
  sample_projects: z.array(sampleProjectSchema).max(20).default([]),
});

/**
 * Skema untuk PATCH /api/skills/:skillId (ubah sebagian field).
 * .partial() membuat semua field opsional, lalu .refine() mencegah request kosong {}.
 */
export const updateSkillSchema = createSkillSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus dikirim untuk memperbarui keterampilan',
  });

/**
 * Validasi parameter URL :skillId agar pasti UUID valid sebelum menyentuh PostgreSQL.
 */
export const skillIdParamSchema = z.object({
  skillId: z.string().uuid('Parameter skillId harus berupa UUID yang valid'),
});
