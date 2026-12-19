-- public.ear_requests for Shop Ear (ودن الحانوت) customer missing item searches
-- Project: bievmhnziumddtwmmgyz

BEGIN;

CREATE TABLE IF NOT EXISTS public.ear_requests (
  id BIGSERIAL PRIMARY KEY,
  search_term TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.ear_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ear_requests TO anon, authenticated;

DROP POLICY IF EXISTS ear_requests_anon_read ON public.ear_requests;
DROP POLICY IF EXISTS ear_requests_anon_insert ON public.ear_requests;
DROP POLICY IF EXISTS ear_requests_anon_update ON public.ear_requests;
DROP POLICY IF EXISTS ear_requests_anon_delete ON public.ear_requests;

CREATE POLICY ear_requests_anon_read
  ON public.ear_requests
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY ear_requests_anon_insert
  ON public.ear_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(search_term)) > 0);

CREATE POLICY ear_requests_anon_update
  ON public.ear_requests
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(trim(search_term)) > 0);

CREATE POLICY ear_requests_anon_delete
  ON public.ear_requests
  FOR DELETE
  TO anon, authenticated
  USING (true);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ear_requests;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;
