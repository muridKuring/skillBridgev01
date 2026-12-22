-- Migrasi Tahap 7 (Opsi X): tambahkan updated_at + trigger handle_updated_at()
-- Pastikan fungsi public.handle_updated_at() sudah ada (dipakai tabel lain).

ALTER TABLE public.external_actions
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

-- Pertahankan riwayat waktu asli pada baris lama (baris sukses/gagal pakai executed_at,
-- baris pending yang masih NULL di executed_at jatuh ke created_at).
UPDATE public.external_actions
SET updated_at = COALESCE(executed_at, created_at, NOW())
WHERE updated_at IS NULL;

ALTER TABLE public.external_actions
  ALTER COLUMN updated_at SET DEFAULT NOW(),
  ALTER COLUMN updated_at SET NOT NULL;

DROP TRIGGER IF EXISTS set_external_actions_updated_at ON public.external_actions;

CREATE TRIGGER set_external_actions_updated_at
  BEFORE UPDATE ON public.external_actions
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Segarkan schema cache PostgREST agar kolom updated_at langsung terbaca
NOTIFY pgrst, 'reload schema';