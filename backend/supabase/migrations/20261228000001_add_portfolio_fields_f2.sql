-- ============================================================================
-- SkillBridge — F2: Kolom Opsional Profil Portofolio & content_json Aset
-- Bersifat idempotent dan kompatibel mundur untuk seluruh data lama.
-- Hak akses (authenticated SELECT + RLS & service_role ALL) otomatis
-- mengikuti tabel induknya dari migration initial_schema & grant_service_role.
-- ============================================================================

-- 1. Tambah kolom data publik opsional pada public.skill_profiles
ALTER TABLE public.skill_profiles
  ADD COLUMN IF NOT EXISTS public_email text,
  ADD COLUMN IF NOT EXISTS photo_url text,
  ADD COLUMN IF NOT EXISTS public_contacts jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Constraint: public_contacts harus berupa array JSON (format [{ label, url }])
DO $$ BEGIN
  ALTER TABLE public.skill_profiles
    ADD CONSTRAINT chk_skill_profiles_public_contacts_array
    CHECK (jsonb_typeof(public_contacts) = 'array');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Defense-in-depth: jika photo_url diisi, wajib berawalan https://
DO $$ BEGIN
  ALTER TABLE public.skill_profiles
    ADD CONSTRAINT chk_skill_profiles_photo_url_https
    CHECK (photo_url IS NULL OR photo_url ~* '^https://');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Tambah kolom data terstruktur opsional pada public.business_assets
ALTER TABLE public.business_assets
  ADD COLUMN IF NOT EXISTS content_json jsonb;

-- Constraint: jika content_json diisi, harus berupa objek JSON (bukan array/primitif)
DO $$ BEGIN
  ALTER TABLE public.business_assets
    ADD CONSTRAINT chk_business_assets_content_json_object
    CHECK (content_json IS NULL OR jsonb_typeof(content_json) = 'object');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

COMMENT ON COLUMN public.skill_profiles.public_email IS
  'Email kontak publik opsional untuk ditampilkan di portofolio HTML.';
COMMENT ON COLUMN public.skill_profiles.photo_url IS
  'URL foto profil opsional (wajib https://) untuk portofolio HTML.';
COMMENT ON COLUMN public.skill_profiles.public_contacts IS
  'Daftar kontak publik dinamis [{ label, url }] (skema https:// atau mailto:).';
COMMENT ON COLUMN public.business_assets.content_json IS
  'Representasi JSON terstruktur khusus aset portfolio_html untuk render deterministik dan edit per kolom.';