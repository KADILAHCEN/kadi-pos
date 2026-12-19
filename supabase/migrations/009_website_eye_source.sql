-- Add traffic_source column to existing public.website_eye_events table
ALTER TABLE public.website_eye_events
  ADD COLUMN IF NOT EXISTS traffic_source TEXT NOT NULL DEFAULT 'direct';

NOTIFY pgrst, 'reload schema';
