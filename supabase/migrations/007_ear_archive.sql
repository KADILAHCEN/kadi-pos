-- public.ear_archive for monthly archived Shop Ear (ودن الحانوت) search requests
-- Project: bievmhnziumddtwmmgyz

BEGIN;

CREATE TABLE IF NOT EXISTS public.ear_archive (
  id BIGSERIAL PRIMARY KEY,
  month TEXT NOT NULL,
  year INTEGER NOT NULL,
  search_term TEXT NOT NULL,
  total_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ear_archive_year_month_idx
  ON public.ear_archive (year DESC, month, total_count DESC);

ALTER TABLE public.ear_archive ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ear_archive TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.ear_archive_id_seq TO anon, authenticated;

-- Ensure anon/authenticated can also DELETE from ear_requests after archiving
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ear_requests TO anon, authenticated;

DROP POLICY IF EXISTS ear_archive_anon_read ON public.ear_archive;
DROP POLICY IF EXISTS ear_archive_anon_insert ON public.ear_archive;
DROP POLICY IF EXISTS ear_archive_anon_update ON public.ear_archive;
DROP POLICY IF EXISTS ear_archive_anon_delete ON public.ear_archive;

CREATE POLICY ear_archive_anon_read
  ON public.ear_archive
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY ear_archive_anon_insert
  ON public.ear_archive
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(search_term)) > 0 AND char_length(trim(month)) > 0);

CREATE POLICY ear_archive_anon_update
  ON public.ear_archive
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(trim(search_term)) > 0);

CREATE POLICY ear_archive_anon_delete
  ON public.ear_archive
  FOR DELETE
  TO anon, authenticated
  USING (true);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ear_archive;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;
