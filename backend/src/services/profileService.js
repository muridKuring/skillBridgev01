import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';

const OPTIONAL_PROFILE_FIELDS = [
  'summary_notes',
  'public_email',
  'photo_url',
  'public_contacts',
];

export function createProfileService({ db = supabaseAdmin } = {}) {
  /**
   * Helper internal: ambil baris skill_profiles milik user tertentu.
   */
  async function findProfileByUserId(userId) {
    const { data, error } = await db
      .from('skill_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw new AppError('Gagal mengambil data profil keterampilan', {
        statusCode: 500,
        code: 'PROFILE_FETCH_ERROR',
      });
    }

    return data;
  }

  /**
   * Ambil profil keterampilan lengkap beserta daftar user_skills dan owner_name dari public.users.
   * Fungsi ini juga dipanggil langsung oleh tool AI Agent `get_user_skills`.
   */
  async function getSkillProfileWithSkills(userId) {
    const profile = await findProfileByUserId(userId);
    if (!profile) {
      return null;
    }

    const [skillsResult, userResult] = await Promise.all([
      db
        .from('user_skills')
        .select('*')
        .eq('skill_profile_id', profile.id)
        .order('created_at', { ascending: true }),
      db
        .from('users')
        .select('name')
        .eq('id', userId)
        .maybeSingle(),
    ]);

    if (skillsResult.error) {
      throw new AppError('Gagal mengambil daftar keterampilan pengguna', {
        statusCode: 500,
        code: 'SKILLS_FETCH_ERROR',
      });
    }

    if (userResult.error) {
      throw new AppError('Gagal mengambil nama pemilik profil', {
        statusCode: 500,
        code: 'PROFILE_OWNER_FETCH_ERROR',
      });
    }

    const rawOwnerName = userResult.data?.name;
    const ownerName =
      typeof rawOwnerName === 'string' && rawOwnerName.trim().length > 0
        ? rawOwnerName.trim()
        : null;

    return {
      ...profile,
      owner_name: ownerName,
      skills: skillsResult.data ?? [],
    };
  }

  /**
   * Buat atau perbarui profil keterampilan user (1 user = 1 skill_profile).
   * Field opsional hanya ikut ditulis jika !== undefined agar pemanggilan parsial
   * tidak menimpa data yang sudah tersimpan.
   */
  async function upsertSkillProfile(userId, payload) {
    const record = {
      user_id: userId,
      goal_statement: payload.goal_statement,
      weekly_available_hours: payload.weekly_available_hours,
      income_target: payload.income_target,
    };

    for (const field of OPTIONAL_PROFILE_FIELDS) {
      if (payload[field] !== undefined) {
        record[field] = payload[field];
      }
    }

    const { data, error } = await db
      .from('skill_profiles')
      .upsert(record, { onConflict: 'user_id' })
      .select('*')
      .single();

    if (error) {
      throw new AppError('Gagal menyimpan profil keterampilan', {
        statusCode: 500,
        code: 'PROFILE_SAVE_ERROR',
      });
    }

    return data;
  }

  /**
   * Ambil semua keterampilan milik user. Mengembalikan array kosong jika belum punya profil.
   */
  async function listUserSkills(userId) {
    const profile = await findProfileByUserId(userId);
    if (!profile) {
      return [];
    }

    const { data, error } = await db
      .from('user_skills')
      .select('*')
      .eq('skill_profile_id', profile.id)
      .order('created_at', { ascending: true });

    if (error) {
      throw new AppError('Gagal mengambil daftar keterampilan', {
        statusCode: 500,
        code: 'SKILLS_FETCH_ERROR',
      });
    }

    return data ?? [];
  }

  /**
   * Tambah keterampilan baru ke dalam profil user.
   */
  async function createUserSkill(userId, payload) {
    const profile = await findProfileByUserId(userId);
    if (!profile) {
      throw new AppError(
        'Silakan lengkapi Skill Profile terlebih dahulu sebelum menambahkan keterampilan',
        {
          statusCode: 400,
          code: 'PROFILE_REQUIRED',
        }
      );
    }

    const { data, error } = await db
      .from('user_skills')
      .insert({
        skill_profile_id: profile.id,
        skill_name: payload.skill_name,
        category: payload.category,
        proficiency_level: payload.proficiency_level,
        interest_level: payload.interest_level,
        sample_projects: payload.sample_projects ?? [],
      })
      .select('*')
      .single();

    if (error) {
      throw new AppError('Gagal menambahkan keterampilan baru', {
        statusCode: 500,
        code: 'SKILL_CREATE_ERROR',
      });
    }

    return data;
  }

  /**
   * Perbarui satu keterampilan milik user (dengan proteksi kepemilikan / anti-IDOR).
   */
  async function updateUserSkill(userId, skillId, payload) {
    const profile = await findProfileByUserId(userId);
    if (!profile) {
      throw new AppError('Keterampilan tidak ditemukan', {
        statusCode: 404,
        code: 'SKILL_NOT_FOUND',
      });
    }

    // Filter ganda (id DAN skill_profile_id) memastikan user tidak bisa mengubah skill milik orang lain
    const { data, error } = await db
      .from('user_skills')
      .update(payload)
      .eq('id', skillId)
      .eq('skill_profile_id', profile.id)
      .select('*')
      .maybeSingle();

    if (error) {
      throw new AppError('Gagal memperbarui keterampilan', {
        statusCode: 500,
        code: 'SKILL_UPDATE_ERROR',
      });
    }

    if (!data) {
      throw new AppError('Keterampilan tidak ditemukan atau bukan milik Anda', {
        statusCode: 404,
        code: 'SKILL_NOT_FOUND',
      });
    }

    return data;
  }

  /**
   * Hapus satu keterampilan milik user (dengan proteksi kepemilikan / anti-IDOR).
   */
  async function deleteUserSkill(userId, skillId) {
    const profile = await findProfileByUserId(userId);
    if (!profile) {
      throw new AppError('Keterampilan tidak ditemukan', {
        statusCode: 404,
        code: 'SKILL_NOT_FOUND',
      });
    }

    const { data, error } = await db
      .from('user_skills')
      .delete()
      .eq('id', skillId)
      .eq('skill_profile_id', profile.id)
      .select('id')
      .maybeSingle();

    if (error) {
      throw new AppError('Gagal menghapus keterampilan', {
        statusCode: 500,
        code: 'SKILL_DELETE_ERROR',
      });
    }

    if (!data) {
      throw new AppError('Keterampilan tidak ditemukan atau bukan milik Anda', {
        statusCode: 404,
        code: 'SKILL_NOT_FOUND',
      });
    }

    return { deleted_id: data.id };
  }

  return {
    getSkillProfileWithSkills,
    upsertSkillProfile,
    listUserSkills,
    createUserSkill,
    updateUserSkill,
    deleteUserSkill,
  };
}

export const profileService = createProfileService();