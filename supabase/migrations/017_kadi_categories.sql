-- Create table `public.kadi_categories` to store product categories and their photos
-- so categories created or edited in the POS app (with image, Arabic & French names, color)
-- sync cleanly to Supabase and appear on the public storefront website.

CREATE TABLE IF NOT EXISTS public.kadi_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_fr TEXT,
  name_en TEXT,
  color TEXT,
  image_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kadi_categories_updated_at
  ON public.kadi_categories (updated_at DESC);

-- Enable RLS matching existing app policies (`003_anon_rls_policies.sql` / `016_kadi_product_images.sql`)
ALTER TABLE public.kadi_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kadi_categories FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.kadi_categories TO anon, authenticated;

DROP POLICY IF EXISTS kadi_categories_anon_read ON public.kadi_categories;
DROP POLICY IF EXISTS kadi_categories_anon_insert ON public.kadi_categories;
DROP POLICY IF EXISTS kadi_categories_anon_update ON public.kadi_categories;
DROP POLICY IF EXISTS kadi_categories_anon_delete ON public.kadi_categories;

CREATE POLICY kadi_categories_anon_read
  ON public.kadi_categories
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY kadi_categories_anon_insert
  ON public.kadi_categories
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(id)) > 0 AND char_length(trim(name)) > 0);

CREATE POLICY kadi_categories_anon_update
  ON public.kadi_categories
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(trim(id)) > 0 AND char_length(trim(name)) > 0);

CREATE POLICY kadi_categories_anon_delete
  ON public.kadi_categories
  FOR DELETE
  TO anon, authenticated
  USING (true);

NOTIFY pgrst, 'reload schema';
