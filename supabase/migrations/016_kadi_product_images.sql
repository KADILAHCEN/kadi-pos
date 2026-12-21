-- Create table `public.kadi_product_images` to store all additional product photos (slot 2, 3, 4+)
-- Primary image (slot 1) remains in `public.kadi_products.image_url`.
-- Each additional image is linked to its product via `product_id`.

CREATE TABLE IF NOT EXISTS public.kadi_product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL,
  image_url TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  slot TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kadi_product_images_product_sort
  ON public.kadi_product_images (product_id, sort_order ASC, created_at ASC);

-- Safely add ON DELETE CASCADE foreign key when `kadi_products.id` is TEXT
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'kadi_products'
      AND column_name = 'id'
      AND data_type IN ('text', 'character varying')
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE table_schema = 'public'
      AND table_name = 'kadi_product_images'
      AND constraint_name = 'fk_kadi_product_images_product_id'
  ) THEN
    ALTER TABLE public.kadi_product_images
      ADD CONSTRAINT fk_kadi_product_images_product_id
      FOREIGN KEY (product_id) REFERENCES public.kadi_products(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Enable RLS matching existing app policies (`003_anon_rls_policies.sql`)
ALTER TABLE public.kadi_product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kadi_product_images FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.kadi_product_images TO anon, authenticated;

DROP POLICY IF EXISTS kadi_product_images_anon_read ON public.kadi_product_images;
DROP POLICY IF EXISTS kadi_product_images_anon_insert ON public.kadi_product_images;
DROP POLICY IF EXISTS kadi_product_images_anon_update ON public.kadi_product_images;
DROP POLICY IF EXISTS kadi_product_images_anon_delete ON public.kadi_product_images;

CREATE POLICY kadi_product_images_anon_read
  ON public.kadi_product_images
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY kadi_product_images_anon_insert
  ON public.kadi_product_images
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(product_id)) > 0 AND char_length(trim(image_url)) > 0);

CREATE POLICY kadi_product_images_anon_update
  ON public.kadi_product_images
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(trim(product_id)) > 0 AND char_length(trim(image_url)) > 0);

CREATE POLICY kadi_product_images_anon_delete
  ON public.kadi_product_images
  FOR DELETE
  TO anon, authenticated
  USING (true);

-- Backfill existing image_2 / image_3 URLs from kadi_products when those columns exist
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'kadi_products' AND column_name = 'image_2'
  ) THEN
    INSERT INTO public.kadi_product_images (product_id, image_url, sort_order, slot)
    SELECT p.id::text, p.image_2, 1, 'product'
    FROM public.kadi_products p
    WHERE p.image_2 IS NOT NULL
      AND char_length(trim(p.image_2)) > 0
      AND NOT EXISTS (
        SELECT 1 FROM public.kadi_product_images img
        WHERE img.product_id = p.id::text AND img.image_url = p.image_2
      );
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'kadi_products' AND column_name = 'image_3'
  ) THEN
    INSERT INTO public.kadi_product_images (product_id, image_url, sort_order, slot)
    SELECT p.id::text, p.image_3, 2, 'usage'
    FROM public.kadi_products p
    WHERE p.image_3 IS NOT NULL
      AND char_length(trim(p.image_3)) > 0
      AND NOT EXISTS (
        SELECT 1 FROM public.kadi_product_images img
        WHERE img.product_id = p.id::text AND img.image_url = p.image_3
      );
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
