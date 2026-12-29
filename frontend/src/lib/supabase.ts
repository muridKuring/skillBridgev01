import { createClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(rawUrl && rawAnonKey);

if (!isSupabaseConfigured) {
    console.warn(
        '[SkillBridge] VITE_SUPABASE_URL atau VITE_SUPABASE_ANON_KEY belum diisi di frontend/.env. Autentikasi nyata tidak akan berjalan.',
    );
}

const supabaseUrl = rawUrl || 'https://placeholder.supabase.co';
const supabaseAnonKey = rawAnonKey || 'placeholder-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);