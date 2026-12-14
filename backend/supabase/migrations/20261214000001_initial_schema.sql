-- ============================================================================
-- SkillBridge — Initial Database Schema, Enums, Triggers, RLS, Realtime & Storage
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. POSTGRESQL ENUMS (Identik dengan konstanta validasi Zod di Backend)
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.confidence_level AS ENUM ('high', 'medium', 'low');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.workflow_item_status AS ENUM (
    'draft',
    'pending_approval',
    'approved',
    'revision_requested',
    'rejected',
    'finalized',
    'published'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.asset_type AS ENUM ('portfolio_html', 'proposal_pdf', 'pitch_draft');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.target_entity_type AS ENUM ('business_plan', 'business_asset');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.approval_action_type AS ENUM (
    'finalize_version',
    'export_asset_file',
    'publish_portfolio',
    'send_pitch_email'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.approval_decision AS ENUM (
    'pending',
    'approved',
    'rejected',
    'revision_requested'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.external_action_type AS ENUM (
    'export_file',
    'publish_portfolio',
    'send_email'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.execution_status AS ENUM ('pending', 'success', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.agent_step_status AS ENUM ('running', 'success', 'failed', 'retry');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 2. TABEL INTI (12 Tabel)
-- ----------------------------------------------------------------------------

-- 2.1 Users (Sinkron dengan Supabase Auth; tanpa password_hash)
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  role_or_segment text,
  is_demo boolean NOT NULL DEFAULT false,
  daily_email_limit integer NOT NULL DEFAULT 5 CHECK (daily_email_limit >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.2 Skill Profiles (F1)
CREATE TABLE IF NOT EXISTS public.skill_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  goal_statement text NOT NULL,
  weekly_available_hours integer NOT NULL CHECK (weekly_available_hours > 0 AND weekly_available_hours <= 168),
  income_target numeric(15, 2) NOT NULL DEFAULT 0 CHECK (income_target >= 0),
  summary_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.3 User Skills (F1)
CREATE TABLE IF NOT EXISTS public.user_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  skill_profile_id uuid NOT NULL REFERENCES public.skill_profiles(id) ON DELETE CASCADE,
  skill_name text NOT NULL,
  category text NOT NULL,
  proficiency_level text NOT NULL,
  interest_level text NOT NULL,
  sample_projects jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.4 Skill Analyses (F2 & F9)
CREATE TABLE IF NOT EXISTS public.skill_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  skill_profile_id uuid NOT NULL REFERENCES public.skill_profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  strengths jsonb NOT NULL DEFAULT '[]'::jsonb,
  skill_overlaps jsonb NOT NULL DEFAULT '[]'::jsonb,
  growth_areas jsonb NOT NULL DEFAULT '[]'::jsonb,
  rationale text NOT NULL,
  confidence_level public.confidence_level NOT NULL DEFAULT 'medium',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.5 Opportunities (F3 & F9)
CREATE TABLE IF NOT EXISTS public.opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  skill_analysis_id uuid NOT NULL REFERENCES public.skill_analyses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  client_problem text NOT NULL,
  target_client text NOT NULL,
  fit_reason text NOT NULL,
  assumptions jsonb NOT NULL DEFAULT '[]'::jsonb,
  market_data_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  rationale text NOT NULL,
  confidence_level public.confidence_level NOT NULL DEFAULT 'medium',
  is_selected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.6 Business Plans (F4, F9, F10)
CREATE TABLE IF NOT EXISTS public.business_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  version_number integer NOT NULL DEFAULT 1 CHECK (version_number >= 1),
  is_current_version boolean NOT NULL DEFAULT true,
  status public.workflow_item_status NOT NULL DEFAULT 'draft',
  service_description text NOT NULL,
  target_client text NOT NULL,
  scope_of_work text NOT NULL,
  assumptions_and_estimates jsonb NOT NULL DEFAULT '[]'::jsonb,
  rationale text NOT NULL,
  confidence_level public.confidence_level NOT NULL DEFAULT 'medium',
  content_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.7 Plan Checklist Items (F4)
CREATE TABLE IF NOT EXISTS public.plan_checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_plan_id uuid NOT NULL REFERENCES public.business_plans(id) ON DELETE CASCADE,
  title text NOT NULL,
  is_completed boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.8 Service Packages & Pricing Simulator (F4)
CREATE TABLE IF NOT EXISTS public.service_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_plan_id uuid NOT NULL REFERENCES public.business_plans(id) ON DELETE CASCADE,
  tier_name text NOT NULL,
  deliverables jsonb NOT NULL DEFAULT '[]'::jsonb,
  estimated_hours numeric(8, 2) NOT NULL CHECK (estimated_hours >= 0),
  price_amount numeric(15, 2) NOT NULL CHECK (price_amount >= 0),
  currency text NOT NULL DEFAULT 'IDR',
  is_estimate boolean NOT NULL DEFAULT true,
  simulated_clients_per_month integer NOT NULL DEFAULT 1 CHECK (simulated_clients_per_month >= 0),
  simulated_monthly_income numeric(15, 2) NOT NULL DEFAULT 0 CHECK (simulated_monthly_income >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.9 Business Assets (F5 & F10)
CREATE TABLE IF NOT EXISTS public.business_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_plan_id uuid NOT NULL REFERENCES public.business_plans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  asset_type public.asset_type NOT NULL,
  title text NOT NULL,
  version_number integer NOT NULL DEFAULT 1 CHECK (version_number >= 1),
  is_current_version boolean NOT NULL DEFAULT true,
  status public.workflow_item_status NOT NULL DEFAULT 'draft',
  content_body text NOT NULL,
  file_url text,
  content_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.10 Approval Requests (F6 — Polimorfik dengan SHA-256 payload_hash)
CREATE TABLE IF NOT EXISTS public.approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  target_entity_type public.target_entity_type NOT NULL,
  target_entity_id uuid NOT NULL,
  approval_level integer NOT NULL CHECK (approval_level IN (2, 3)),
  action_type public.approval_action_type NOT NULL,
  payload_snapshot jsonb NOT NULL,
  payload_hash text NOT NULL,
  decision public.approval_decision NOT NULL DEFAULT 'pending',
  revision_notes text,
  decided_by_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.11 External Actions (F7 — Idempotensi melalui UNIQUE approval_request_id)
CREATE TABLE IF NOT EXISTS public.external_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_request_id uuid NOT NULL UNIQUE REFERENCES public.approval_requests(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  business_asset_id uuid REFERENCES public.business_assets(id) ON DELETE SET NULL,
  action_type public.external_action_type NOT NULL,
  is_demo_mode boolean NOT NULL DEFAULT false,
  recipient_email text,
  published_url text,
  exported_file_url text,
  execution_status public.execution_status NOT NULL DEFAULT 'pending',
  error_message text,
  executed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.12 Agent Activity Logs (F8 — Live CCTV Agent)
CREATE TABLE IF NOT EXISTS public.agent_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  business_plan_id uuid REFERENCES public.business_plans(id) ON DELETE SET NULL,
  approval_request_id uuid REFERENCES public.approval_requests(id) ON DELETE SET NULL,
  step_order integer NOT NULL DEFAULT 1,
  tool_name text NOT NULL,
  approval_level integer NOT NULL DEFAULT 1 CHECK (approval_level IN (1, 2, 3)),
  status public.agent_step_status NOT NULL DEFAULT 'running',
  retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  model_used text NOT NULL,
  input_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  output_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_detail text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. INDEXES UNTUK PERFORMA QUERY
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_user_skills_profile ON public.user_skills(skill_profile_id);
CREATE INDEX IF NOT EXISTS idx_skill_analyses_user ON public.skill_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_user ON public.opportunities(user_id);
CREATE INDEX IF NOT EXISTS idx_business_plans_user ON public.business_plans(user_id);
CREATE INDEX IF NOT EXISTS idx_plan_checklist_plan ON public.plan_checklist_items(business_plan_id);
CREATE INDEX IF NOT EXISTS idx_service_packages_plan ON public.service_packages(business_plan_id);
CREATE INDEX IF NOT EXISTS idx_business_assets_user ON public.business_assets(user_id);
CREATE INDEX IF NOT EXISTS idx_approval_requests_user ON public.approval_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_approval_requests_target ON public.approval_requests(target_entity_type, target_entity_id);
CREATE INDEX IF NOT EXISTS idx_external_actions_rate_limit ON public.external_actions(user_id, action_type, execution_status, executed_at);
CREATE INDEX IF NOT EXISTS idx_agent_logs_user_created ON public.agent_activity_logs(user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. TRIGGERS (Auto-sync Auth User & Auto-update updated_at)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_skill_profiles_updated_at ON public.skill_profiles;
CREATE TRIGGER trg_skill_profiles_updated_at BEFORE UPDATE ON public.skill_profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_user_skills_updated_at ON public.user_skills;
CREATE TRIGGER trg_user_skills_updated_at BEFORE UPDATE ON public.user_skills
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_opportunities_updated_at ON public.opportunities;
CREATE TRIGGER trg_opportunities_updated_at BEFORE UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_business_plans_updated_at ON public.business_plans;
CREATE TRIGGER trg_business_plans_updated_at BEFORE UPDATE ON public.business_plans
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_plan_checklist_updated_at ON public.plan_checklist_items;
CREATE TRIGGER trg_plan_checklist_updated_at BEFORE UPDATE ON public.plan_checklist_items
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_service_packages_updated_at ON public.service_packages;
CREATE TRIGGER trg_service_packages_updated_at BEFORE UPDATE ON public.service_packages
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_business_assets_updated_at ON public.business_assets;
CREATE TRIGGER trg_business_assets_updated_at BEFORE UPDATE ON public.business_assets
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Trigger sinkronisasi otomatis saat user mendaftar di Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, name, email, role_or_segment, is_demo, daily_email_limit)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
      SPLIT_PART(NEW.email, '@', 1)
    ),
    NEW.email,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'role_or_segment'), ''), 'Mahasiswa'),
    COALESCE((NEW.raw_user_meta_data->>'is_demo')::boolean, false),
    5
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) & HAK AKSES EKSPLISIT
-- ----------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_activity_logs ENABLE ROW LEVEL SECURITY;

-- Izinkan role authenticated mengakses schema public dan membaca tabel sesuai RLS
-- (Mutasi data tetap dikontrol ketat oleh Backend Express via service_role)
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;

-- Policy kepemilikan data per user
DROP POLICY IF EXISTS "users_select_own" ON public.users;
CREATE POLICY "users_select_own" ON public.users
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "skill_profiles_select_own" ON public.skill_profiles;
CREATE POLICY "skill_profiles_select_own" ON public.skill_profiles
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_skills_select_own" ON public.user_skills;
CREATE POLICY "user_skills_select_own" ON public.user_skills
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.skill_profiles sp
      WHERE sp.id = user_skills.skill_profile_id AND sp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "skill_analyses_select_own" ON public.skill_analyses;
CREATE POLICY "skill_analyses_select_own" ON public.skill_analyses
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "opportunities_select_own" ON public.opportunities;
CREATE POLICY "opportunities_select_own" ON public.opportunities
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "business_plans_select_own" ON public.business_plans;
CREATE POLICY "business_plans_select_own" ON public.business_plans
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "plan_checklist_select_own" ON public.plan_checklist_items;
CREATE POLICY "plan_checklist_select_own" ON public.plan_checklist_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.business_plans bp
      WHERE bp.id = plan_checklist_items.business_plan_id AND bp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "service_packages_select_own" ON public.service_packages;
CREATE POLICY "service_packages_select_own" ON public.service_packages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.business_plans bp
      WHERE bp.id = service_packages.business_plan_id AND bp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "business_assets_select_own" ON public.business_assets;
CREATE POLICY "business_assets_select_own" ON public.business_assets
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "approval_requests_select_own" ON public.approval_requests;
CREATE POLICY "approval_requests_select_own" ON public.approval_requests
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "external_actions_select_own" ON public.external_actions;
CREATE POLICY "external_actions_select_own" ON public.external_actions
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "agent_activity_logs_select_own" ON public.agent_activity_logs;
CREATE POLICY "agent_activity_logs_select_own" ON public.agent_activity_logs
  FOR SELECT USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. AKTIFKAN SUPABASE REALTIME PADA AGENT ACTIVITY LOGS
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'agent_activity_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_activity_logs;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 7. SUPABASE STORAGE BUCKETS (Proposals Private & Portfolios Public)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('proposals', 'proposals', false),
  ('portfolios', 'portfolios', true)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

-- Portofolio publik dapat dilihat siapa saja melalui published_url
DROP POLICY IF EXISTS "portfolios_public_read" ON storage.objects;
CREATE POLICY "portfolios_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'portfolios');

-- Proposal PDF private hanya dapat diakses oleh pemilik foldernya (<user_id>/filename.pdf)
DROP POLICY IF EXISTS "proposals_owner_read" ON storage.objects;
CREATE POLICY "proposals_owner_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'proposals'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );