import { supabase } from '../lib/supabase';

export interface RegisterPayload {
  fullName: string;
  email: string;
  educationStatus: string;
  whatsapp: string;
  password: string;
}

export function getAuthErrorMessage(error: unknown, action: 'login' | 'register'): string {
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  if (message.includes('invalid login credentials')) return 'Email atau kata sandi tidak sesuai.';
  if (message.includes('email not confirmed')) return 'Konfirmasi email terlebih dahulu sebelum masuk.';
  if (message.includes('user already registered')) return 'Email ini sudah terdaftar. Silakan masuk.';
  if (message.includes('rate limit')) return 'Terlalu banyak percobaan. Coba lagi beberapa saat.';
  return action === 'login'
    ? 'Gagal masuk. Periksa koneksi, email, dan kata sandi, lalu coba lagi.'
    : 'Gagal mendaftarkan akun. Periksa koneksi dan data yang diisi, lalu coba lagi.';
}

export const authService = {
  async loginWithEmail(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    return data;
  },

  async registerWithEmail(payload: RegisterPayload) {
    const { data, error } = await supabase.auth.signUp({
      email: payload.email,
      password: payload.password,
      options: {
        data: {
          full_name: payload.fullName,
          education_status: payload.educationStatus,
          whatsapp: payload.whatsapp,
        },
      },
    });
    if (error) throw error;
    return data;
  },

  async logout() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};