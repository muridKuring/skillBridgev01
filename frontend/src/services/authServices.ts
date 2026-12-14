import { supabase } from '../lib/supabase';

export interface RegisterPayload {
  fullName: string;
  email: string;
  educationStatus: string;
  whatsapp: string;
  password: string;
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