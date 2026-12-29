ALTER TABLE public.business_assets
  ADD COLUMN IF NOT EXISTS public_slug text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_business_assets_public_slug
  ON public.business_assets (public_slug)
  WHERE public_slug IS NOT NULL;

COMMENT ON COLUMN public.business_assets.public_slug IS
  'Slug unik untuk URL pendek portofolio publik.';
