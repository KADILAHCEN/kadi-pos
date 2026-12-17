-- Add Hijri Hawl start date columns to public.store_settings for Trade Zakat tracking
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS hawl_start_hijri TEXT NOT NULL DEFAULT '';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS hawl_start_date TEXT NOT NULL DEFAULT '';

NOTIFY pgrst, 'reload schema';
