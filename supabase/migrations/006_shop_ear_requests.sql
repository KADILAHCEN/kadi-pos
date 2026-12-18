-- Create public.shop_ear_requests for Shop Ear (ودن الحانوت) customer missing item searches
-- Enables RLS and grants SELECT/INSERT/UPDATE/DELETE to anon & authenticated users.

BEGIN;

CREATE TABLE IF NOT EXISTS public.shop_ear_requests (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  item_name TEXT NOT NULL,
  normalized_name TEXT NOT NULL DEFAULT '',
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  date_key TEXT NOT NULL DEFAULT to_char(CURRENT_DATE, 'YYYY-MM-DD'),
  input_source TEXT NOT NULL DEFAULT 'catalog',
  status TEXT NOT NULL DEFAULT 'pending',
  shop_id TEXT NOT NULL DEFAULT 'default-shop',
  customer_name TEXT,
  customer_phone TEXT,
  estimated_unit_price NUMERIC(12, 2),
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.shop_ear_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_ear_requests FORCE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.shop_ear_requests TO anon, authenticated;

DROP POLICY IF EXISTS shop_ear_requests_anon_read ON public.shop_ear_requests;
DROP POLICY IF EXISTS shop_ear_requests_anon_insert ON public.shop_ear_requests;
DROP POLICY IF EXISTS shop_ear_requests_anon_update ON public.shop_ear_requests;
DROP POLICY IF EXISTS shop_ear_requests_anon_delete ON public.shop_ear_requests;

CREATE POLICY shop_ear_requests_anon_read
  ON public.shop_ear_requests
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY shop_ear_requests_anon_insert
  ON public.shop_ear_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(item_name)) > 0);

CREATE POLICY shop_ear_requests_anon_update
  ON public.shop_ear_requests
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(trim(item_name)) > 0);

CREATE POLICY shop_ear_requests_anon_delete
  ON public.shop_ear_requests
  FOR DELETE
  TO anon, authenticated
  USING (true);

-- Enable publication on shop_ear_requests for Supabase Realtime
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_ear_requests;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;
