-- Add secondary product photo columns (image_2 = product alone, image_3 = usage/worn)
-- Slot 1 remains `image_url` (box / packaging main photo) for full backward compatibility.

ALTER TABLE public.kadi_products
  ADD COLUMN IF NOT EXISTS image_2 TEXT,
  ADD COLUMN IF NOT EXISTS image_3 TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'products'
  ) THEN
    EXECUTE 'ALTER TABLE public.products ADD COLUMN IF NOT EXISTS image_2 TEXT, ADD COLUMN IF NOT EXISTS image_3 TEXT';
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
