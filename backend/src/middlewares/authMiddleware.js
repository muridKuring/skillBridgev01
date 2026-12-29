// backend/src/middlewares/authMiddleware.js
import { supabaseAuth, supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Factory function untuk membuat middleware autentikasi.
 * Menggunakan dependency injection default agar mudah diuji (unit test)
 * tanpa harus memanggil server Supabase sungguhan.
 */
export function createAuthMiddleware({
  authClient = supabaseAuth,
  adminClient = supabaseAdmin,
} = {}) {
  return asyncHandler(async (req, _res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Header Authorization Bearer token wajib disertakan', {
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Token autentikasi tidak boleh kosong', {
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    }

    // 1. Verifikasi JWT ke Supabase Auth
    const { data: authData, error: authError } = await authClient.auth.getUser(token);

    if (authError || !authData?.user) {
      throw new AppError('Sesi tidak valid atau token sudah kedaluwarsa', {
        statusCode: 401,
        code: 'INVALID_TOKEN',
      });
    }

    // 2. Ambil metadata aplikasi user dari public.users (is_demo, daily_email_limit, dll.)
    const { data: userProfile, error: profileError } = await adminClient
      .from('users')
      .select('id, name, email, role_or_segment, is_demo, daily_email_limit')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (profileError) {
      throw new AppError('Gagal memverifikasi profil pengguna di database', {
        statusCode: 500,
        code: 'AUTH_DB_ERROR',
      });
    }

    if (!userProfile) {
      throw new AppError('Profil pengguna tidak ditemukan pada tabel users', {
        statusCode: 401,
        code: 'USER_PROFILE_NOT_FOUND',
      });
    }

    // 3. Tempelkan identitas user terverifikasi ke request
    req.user = {
      id: userProfile.id,
      name: userProfile.name,
      email: userProfile.email,
      role_or_segment: userProfile.role_or_segment,
      is_demo: Boolean(userProfile.is_demo),
      daily_email_limit: userProfile.daily_email_limit,
    };
    req.accessToken = token;

    return next();
  });
}

// Instance default yang langsung dipakai oleh route aplikasi
export const requireAuth = createAuthMiddleware();
