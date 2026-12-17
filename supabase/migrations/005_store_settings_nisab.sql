-- Add Zakat Nisab type (gold/silver) and background gold/silver gram prices to public.store_settings
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS nisab_type TEXT NOT NULL DEFAULT 'gold';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS gold_price NUMERIC(12, 2) NOT NULL DEFAULT 750;

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS silver_price NUMERIC(12, 2) NOT NULL DEFAULT 12;

NOTIFY pgrst, 'reload schema';
