-- Add missing columns to kadi_products and reload schema cache
ALTER TABLE kadi_products ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE kadi_products ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE kadi_products ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'MAD';
ALTER TABLE kadi_products ADD COLUMN IF NOT EXISTS deleted BOOLEAN DEFAULT false;
ALTER TABLE kadi_products ADD COLUMN IF NOT EXISTS store_address TEXT;

NOTIFY pgrst, 'reload schema';
