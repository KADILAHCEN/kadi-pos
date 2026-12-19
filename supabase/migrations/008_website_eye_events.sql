-- public.website_eye_events for "عين الموقع" inside Market Trends Radar (رادار اتجاهات السوق)
-- Project: bievmhnziumddtwmmgyz (same Supabase project & connection)

BEGIN;

CREATE TABLE IF NOT EXISTS public.website_eye_events (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL CHECK (event_type IN ('visit', 'cart', 'search')),
  session_id TEXT NOT NULL,
  device_type TEXT NOT NULL DEFAULT 'pc' CHECK (device_type IN ('mobile', 'pc')),
  traffic_source TEXT NOT NULL DEFAULT 'direct',
  search_term TEXT NOT NULL DEFAULT '',
  cart_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_price >= 0),
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS website_eye_events_type_created_idx
  ON public.website_eye_events (event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS website_eye_events_session_idx
  ON public.website_eye_events (session_id, event_type);

ALTER TABLE public.website_eye_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.website_eye_events TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.website_eye_events_id_seq TO anon, authenticated;

DROP POLICY IF EXISTS website_eye_anon_read ON public.website_eye_events;
DROP POLICY IF EXISTS website_eye_anon_insert ON public.website_eye_events;
DROP POLICY IF EXISTS website_eye_anon_update ON public.website_eye_events;
DROP POLICY IF EXISTS website_eye_anon_delete ON public.website_eye_events;

CREATE POLICY website_eye_anon_read
  ON public.website_eye_events
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY website_eye_anon_insert
  ON public.website_eye_events
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(session_id)) > 0);

CREATE POLICY website_eye_anon_update
  ON public.website_eye_events
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(trim(session_id)) > 0);

CREATE POLICY website_eye_anon_delete
  ON public.website_eye_events
  FOR DELETE
  TO anon, authenticated
  USING (true);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.website_eye_events;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;
