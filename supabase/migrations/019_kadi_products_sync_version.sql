-- Add canonical_id and sync_version columns to Supabase `kadi_products`
-- Keeps Supabase and Cloudflare D1 schemas 100% aligned for Last-Write-Wins conflict resolution

ALTER TABLE public.kadi_products
  ADD COLUMN IF NOT EXISTS canonical_id TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS sync_version INT NOT NULL DEFAULT 1;

UPDATE public.kadi_products
  SET canonical_id = id
  WHERE canonical_id IS NULL OR btrim(canonical_id) = '';

UPDATE public.kadi_products
  SET sync_version = 1
  WHERE sync_version IS NULL OR sync_version < 1;

CREATE INDEX IF NOT EXISTS idx_kadi_products_canonical_id
  ON public.kadi_products (canonical_id);

CREATE INDEX IF NOT EXISTS idx_kadi_products_sync_stamp
  ON public.kadi_products (updated_at DESC, sync_version DESC);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'products'
  ) THEN
    EXECUTE 'ALTER TABLE public.products ADD COLUMN IF NOT EXISTS canonical_id TEXT DEFAULT '''', ADD COLUMN IF NOT EXISTS sync_version INT NOT NULL DEFAULT 1';
    EXECUTE 'UPDATE public.products SET canonical_id = id WHERE canonical_id IS NULL OR btrim(canonical_id) = ''''';
    EXECUTE 'UPDATE public.products SET sync_version = 1 WHERE sync_version IS NULL OR sync_version < 1';
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
