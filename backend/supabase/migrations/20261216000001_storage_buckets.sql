-- 1. Bucket privat untuk ekspor file (PDF proposal & HTML unduhan)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'exported-assets',
  'exported-assets',
  false,
  10485760, -- Maksimal 10 MB
  ARRAY['application/pdf', 'text/html']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Bucket publik untuk halaman portofolio HTML yang telah dipublikasikan
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'published-portfolios',
  'published-portfolios',
  true,
  5242880, -- Maksimal 5 MB
  ARRAY['text/html']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Policy baca publik pada bucket published-portfolios agar URL portofolio dapat diakses siapa saja
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read access for published portfolios'
  ) THEN
    CREATE POLICY "Public read access for published portfolios"
      ON storage.objects
      FOR SELECT
      USING (bucket_id = 'published-portfolios');
  END IF;
END $$;