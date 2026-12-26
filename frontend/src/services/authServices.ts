import { supabase } from '../lib/supabase';
import { API_ERROR_MESSAGES } from '../constants/labels';
import { api } from './api';

export interface RegisterPayload {
  fullName: string;
  email: string;
  educationStatus: string;
  whatsapp: string;
  password: string;
}

export interface BackendUser {
  id: string;
  name?: string | null;
  email: string;
  role_or_segment?: string | null;
  is_demo?: boolean;
  daily_email_limit?: number;
}

export const authService = {
  async loginWithEmail(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    return data;
  },

  async loginAsDemo() {
    const email = import.meta.env.VITE_DEMO_EMAIL?.trim();
    const password = import.meta.env.VITE_DEMO_PASSWORD;

    if (!email || !password) {
      throw new Error(API_ERROR_MESSAGES.DEMO_CONFIG_MISSING);
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    return data;
  },

  async registerWithEmail(payload: RegisterPayload) {
    const { data, error } = await supabase.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        data: {
          name: payload.fullName.trim(),
          full_name: payload.fullName.trim(),
          role_or_segment: payload.educationStatus,
          education_status: payload.educationStatus,
          whatsapp: payload.whatsapp.trim(),
        },
      },
    });
    if (error) throw error;
    return data;
  },

  async fetchMe(accessToken?: string): Promise<BackendUser> {
    const result = await api.get<{ user: BackendUser }>('/auth/me', {
      accessToken,
    });
    return result.user;
  },

  async logout() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};