-- ============================================================================
-- SkillBridge — Tahap 0 Integrasi: Lockdown Bucket published-portfolios
-- Alasan:
--   Viewer publik kini menyajikan HTML aman lewat backend Express
--   (GET /api/public/portfolios/:assetId) menggunakan service_role + CSP sandbox.
--   Policy SELECT terbuka pada bucket tidak lagi diperlukan agar tidak membuka
--   potensi directory listing / enumerasi path file antar pengguna.
-- ============================================================================

-- 1. Hapus policy baca publik jika ada
DROP POLICY IF EXISTS "Public read access for published-portfolios" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read on published-portfolios" ON storage.objects;
DROP POLICY IF EXISTS "published_portfolios_public_read" ON storage.objects;

-- 2. Jadikan bucket bersifat private (hanya dapat diakses oleh backend service_role)
UPDATE storage.buckets
SET public = false
WHERE id = 'published-portfolios';