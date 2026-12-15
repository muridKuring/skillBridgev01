// backend/src/config/supabase.js
import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

// Konfigurasi wajib untuk lingkungan server/backend (stateless)
const serverClientOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
};

/**
 * Client dengan hak akses Service Role (bypass RLS).
 * HANYA digunakan di sisi server/backend, jangan pernah diekspos ke frontend.
 */
export const supabaseAdmin = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  serverClientOptions
);

/**
 * Client dengan Anon Key untuk memverifikasi JWT token user ke Supabase Auth.
 */
export const supabaseAuth = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_ANON_KEY,
  serverClientOptions
);
