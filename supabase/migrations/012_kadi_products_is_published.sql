-- Ensure kadi_products has is_published column for live website visibility counters & preview
ALTER TABLE public.kadi_products
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT true;

UPDATE public.kadi_products
  SET is_published = true
  WHERE is_published IS NULL;

NOTIFY pgrst, 'reload schema';
