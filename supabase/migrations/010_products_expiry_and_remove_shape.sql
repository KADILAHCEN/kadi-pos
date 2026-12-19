-- Add expiry_date column to products (and kadi_products) and completely remove shape/color columns
-- Project: bievmhnziumddtwmmgyz

BEGIN;

-- 1. public.products: add expiry_date, remove shape & color
ALTER TABLE IF EXISTS public.products
  ADD COLUMN IF NOT EXISTS expiry_date TEXT;

ALTER TABLE IF EXISTS public.products
  DROP COLUMN IF EXISTS shape;

ALTER TABLE IF EXISTS public.products
  DROP COLUMN IF EXISTS color;

-- Ensure anon / authenticated can SELECT, INSERT, UPDATE, DELETE on public.products
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'products'
  ) THEN
    EXECUTE 'ALTER TABLE public.products ENABLE ROW LEVEL SECURITY';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.products TO anon, authenticated';

    EXECUTE 'DROP POLICY IF EXISTS products_anon_select ON public.products';
    EXECUTE 'DROP POLICY IF EXISTS products_anon_insert ON public.products';
    EXECUTE 'DROP POLICY IF EXISTS products_anon_update ON public.products';
    EXECUTE 'DROP POLICY IF EXISTS products_anon_delete ON public.products';

    EXECUTE 'CREATE POLICY products_anon_select ON public.products FOR SELECT TO anon, authenticated USING (true)';
    EXECUTE 'CREATE POLICY products_anon_insert ON public.products FOR INSERT TO anon, authenticated WITH CHECK (true)';
    EXECUTE 'CREATE POLICY products_anon_update ON public.products FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY products_anon_delete ON public.products FOR DELETE TO anon, authenticated USING (true)';
  END IF;
END
$$;

-- 2. public.kadi_products: keep expiry_date aligned and remove shape & color if present
ALTER TABLE IF EXISTS public.kadi_products
  ADD COLUMN IF NOT EXISTS expiry_date TEXT;

ALTER TABLE IF EXISTS public.kadi_products
  DROP COLUMN IF EXISTS shape;

ALTER TABLE IF EXISTS public.kadi_products
  DROP COLUMN IF EXISTS color;

NOTIFY pgrst, 'reload schema';

COMMIT;
