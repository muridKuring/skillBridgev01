import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(5000),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),

    // Supabase wajib valid sejak awal karena dipakai di seluruh lapisan backend
    SUPABASE_URL: z.string().url({ message: 'SUPABASE_URL harus berupa URL valid' }),
    SUPABASE_ANON_KEY: z.string().min(1, 'SUPABASE_ANON_KEY wajib diisi'),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY wajib diisi'),

    // Konfigurasi AI Model (default sesuai kunci arsitektur di AGENT.md)
    GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY wajib diisi'),
    GEMINI_PRIMARY_MODEL: z.string().default('gemini-3.5-flash'),
    GEMINI_FALLBACK_MODEL: z.string().default('gemini-3.5-flash-lite'),

    // Integrasi Eksternal
    TAVILY_API_KEY: z.string().min(1, 'TAVILY_API_KEY wajib diisi'),
    BREVO_API_KEY: z.string().min(1, 'BREVO_API_KEY wajib diisi'),
    EMAIL_SENDER_ADDRESS: z.string().email('EMAIL_SENDER_ADDRESS harus format email valid'),
    EMAIL_SENDER_NAME: z.string().min(1).default('SkillBridge'),
    DEMO_TEST_EMAIL: z.string().email('DEMO_TEST_EMAIL harus format email valid'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error('❌ Konfigurasi environment (.env) tidak valid:');
    console.error(parsed.error.flatten().fieldErrors);
    process.exit(1);
}

export const env = Object.freeze(parsed.data);