-- Create tables for invoice photo scanning workflow (`scan-invoice` Edge Function + Cloudinary)
-- Stores scanned invoice metadata and individual extracted lines (`name`, `barcode`, `qty`, `price`).

BEGIN;

CREATE TABLE IF NOT EXISTS public.scanned_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url TEXT NOT NULL DEFAULT '',
  supplier_name TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL DEFAULT '',
  delivery_person TEXT NOT NULL DEFAULT '',
  invoice_number TEXT NOT NULL DEFAULT '',
  invoice_date TEXT NOT NULL DEFAULT '',
  total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scanned_invoices_created_at
  ON public.scanned_invoices (created_at DESC);

CREATE TABLE IF NOT EXISTS public.scanned_invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.scanned_invoices(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  barcode TEXT NOT NULL DEFAULT '',
  qty NUMERIC(12, 3) NOT NULL DEFAULT 1 CHECK (qty > 0),
  price NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scanned_invoice_items_invoice_id
  ON public.scanned_invoice_items (invoice_id);

CREATE INDEX IF NOT EXISTS idx_scanned_invoice_items_barcode
  ON public.scanned_invoice_items (barcode)
  WHERE char_length(barcode) > 0;

-- Enable RLS matching existing repository conventions (`003_anon_rls_policies.sql`, `016_kadi_product_images.sql`)
ALTER TABLE public.scanned_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scanned_invoices FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.scanned_invoices TO anon, authenticated;

DROP POLICY IF EXISTS scanned_invoices_anon_read ON public.scanned_invoices;
DROP POLICY IF EXISTS scanned_invoices_anon_insert ON public.scanned_invoices;
DROP POLICY IF EXISTS scanned_invoices_anon_update ON public.scanned_invoices;
DROP POLICY IF EXISTS scanned_invoices_anon_delete ON public.scanned_invoices;

CREATE POLICY scanned_invoices_anon_read
  ON public.scanned_invoices
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY scanned_invoices_anon_insert
  ON public.scanned_invoices
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (total_amount >= 0);

CREATE POLICY scanned_invoices_anon_update
  ON public.scanned_invoices
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (total_amount >= 0);

CREATE POLICY scanned_invoices_anon_delete
  ON public.scanned_invoices
  FOR DELETE
  TO anon, authenticated
  USING (true);

ALTER TABLE public.scanned_invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scanned_invoice_items FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.scanned_invoice_items TO anon, authenticated;

DROP POLICY IF EXISTS scanned_invoice_items_anon_read ON public.scanned_invoice_items;
DROP POLICY IF EXISTS scanned_invoice_items_anon_insert ON public.scanned_invoice_items;
DROP POLICY IF EXISTS scanned_invoice_items_anon_update ON public.scanned_invoice_items;
DROP POLICY IF EXISTS scanned_invoice_items_anon_delete ON public.scanned_invoice_items;

CREATE POLICY scanned_invoice_items_anon_read
  ON public.scanned_invoice_items
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY scanned_invoice_items_anon_insert
  ON public.scanned_invoice_items
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(name)) > 0 AND qty > 0 AND price >= 0);

CREATE POLICY scanned_invoice_items_anon_update
  ON public.scanned_invoice_items
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (char_length(trim(name)) > 0 AND qty > 0 AND price >= 0);

CREATE POLICY scanned_invoice_items_anon_delete
  ON public.scanned_invoice_items
  FOR DELETE
  TO anon, authenticated
  USING (true);

NOTIFY pgrst, 'reload schema';

COMMIT;
