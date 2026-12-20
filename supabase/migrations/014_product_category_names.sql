-- Add Arabic and French category name columns to `kadi_products` (and `products` if present)
-- Ensures public storefront / website displays full category names (e.g. "مستلزمات طبية" / "Fournitures médicales")
-- instead of raw internal `cat-...` IDs across all customer devices.

ALTER TABLE public.kadi_products
  ADD COLUMN IF NOT EXISTS category_name TEXT,
  ADD COLUMN IF NOT EXISTS category_name_fr TEXT,
  ADD COLUMN IF NOT EXISTS category_name_en TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'products'
  ) THEN
    EXECUTE 'ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category_name TEXT, ADD COLUMN IF NOT EXISTS category_name_fr TEXT, ADD COLUMN IF NOT EXISTS category_name_en TEXT';
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
