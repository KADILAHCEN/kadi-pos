-- Add sold_count and is_bestseller columns to `kadi_products` (and `products` if present)
-- Ensures newly published items never appear in Bestsellers unless sold_count > 0 or is_bestseller = true.

ALTER TABLE public.kadi_products
  ADD COLUMN IF NOT EXISTS sold_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_bestseller BOOLEAN NOT NULL DEFAULT false;

UPDATE public.kadi_products
  SET sold_count = 0
  WHERE sold_count IS NULL;

UPDATE public.kadi_products
  SET is_bestseller = false
  WHERE is_bestseller IS NULL;

CREATE INDEX IF NOT EXISTS idx_kadi_products_bestseller_sold
  ON public.kadi_products (is_published, is_bestseller, sold_count DESC);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'products'
  ) THEN
    EXECUTE 'ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sold_count INT NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS is_bestseller BOOLEAN NOT NULL DEFAULT false';
    EXECUTE 'UPDATE public.products SET sold_count = 0 WHERE sold_count IS NULL';
    EXECUTE 'UPDATE public.products SET is_bestseller = false WHERE is_bestseller IS NULL';
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
