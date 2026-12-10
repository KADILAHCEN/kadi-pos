-- Kadi POS Supabase Row Level Security (RLS) Hardening Migration
-- Ensures EVERY table in public schema has RLS enabled & forced, revokes anonymous public access,
-- enforces owner_uid isolation, and adds database-level integrity constraints on prices & stock.

BEGIN;

-- 1. Ensure primary table exists with owner_uid & non-negative price/stock constraints
CREATE TABLE IF NOT EXISTS public.kadi_products (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  name_en TEXT DEFAULT '',
  sku TEXT DEFAULT '',
  barcode TEXT DEFAULT '',
  category_id TEXT NOT NULL DEFAULT 'cat-1',
  price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  stock NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (stock >= 0),
  low_stock_threshold NUMERIC(12, 3) NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  unit_type TEXT NOT NULL DEFAULT 'piece' CHECK (unit_type IN ('piece', 'kg', 'gram', 'liter', 'box')),
  image TEXT,
  color TEXT,
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.kadi_products
  ADD COLUMN IF NOT EXISTS owner_uid TEXT;

CREATE INDEX IF NOT EXISTS idx_kadi_products_owner_uid
  ON public.kadi_products (owner_uid);

CREATE TABLE IF NOT EXISTS public.kadi_orders (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  order_number TEXT NOT NULL,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  tax_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  grand_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'card', 'apple_pay', 'split', 'credit')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.kadi_stores (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  store_name TEXT NOT NULL CHECK (char_length(trim(store_name)) > 0),
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.kadi_audit_logs (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Enable and FORCE Row Level Security across ALL tables in public schema
DO $$
DECLARE
  tbl RECORD;
BEGIN
  FOR tbl IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl.tablename);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', tbl.tablename);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, PUBLIC;', tbl.tablename);
  END LOOP;
END
$$;

-- 3. Strict owner-scoped RLS policies for kadi_products
DROP POLICY IF EXISTS kadi_products_select_own ON public.kadi_products;
DROP POLICY IF EXISTS kadi_products_insert_own ON public.kadi_products;
DROP POLICY IF EXISTS kadi_products_update_own ON public.kadi_products;
DROP POLICY IF EXISTS kadi_products_delete_own ON public.kadi_products;
DROP POLICY IF EXISTS kadi_products_service_role_all ON public.kadi_products;

CREATE POLICY kadi_products_select_own
  ON public.kadi_products
  FOR SELECT
  TO authenticated
  USING (owner_uid = auth.uid()::text);

CREATE POLICY kadi_products_insert_own
  ON public.kadi_products
  FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_uid = auth.uid()::text
    AND price >= 0
    AND cost_price >= 0
    AND stock >= 0
  );

CREATE POLICY kadi_products_update_own
  ON public.kadi_products
  FOR UPDATE
  TO authenticated
  USING (owner_uid = auth.uid()::text)
  WITH CHECK (
    owner_uid = auth.uid()::text
    AND price >= 0
    AND cost_price >= 0
    AND stock >= 0
  );

CREATE POLICY kadi_products_delete_own
  ON public.kadi_products
  FOR DELETE
  TO authenticated
  USING (owner_uid = auth.uid()::text);

CREATE POLICY kadi_products_service_role_all
  ON public.kadi_products
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 4. Strict owner-scoped RLS policies for kadi_orders
DROP POLICY IF EXISTS kadi_orders_owner_all ON public.kadi_orders;
DROP POLICY IF EXISTS kadi_orders_service_role_all ON public.kadi_orders;

CREATE POLICY kadi_orders_owner_all
  ON public.kadi_orders
  FOR ALL
  TO authenticated
  USING (owner_uid = auth.uid()::text)
  WITH CHECK (owner_uid = auth.uid()::text AND grand_total >= 0 AND subtotal >= 0);

CREATE POLICY kadi_orders_service_role_all
  ON public.kadi_orders
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 5. Strict owner-scoped RLS policies for kadi_stores
DROP POLICY IF EXISTS kadi_stores_owner_all ON public.kadi_stores;
DROP POLICY IF EXISTS kadi_stores_service_role_all ON public.kadi_stores;

CREATE POLICY kadi_stores_owner_all
  ON public.kadi_stores
  FOR ALL
  TO authenticated
  USING (owner_uid = auth.uid()::text)
  WITH CHECK (owner_uid = auth.uid()::text);

CREATE POLICY kadi_stores_service_role_all
  ON public.kadi_stores
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 6. Strict owner-scoped RLS policies for kadi_audit_logs
DROP POLICY IF EXISTS kadi_audit_logs_owner_select ON public.kadi_audit_logs;
DROP POLICY IF EXISTS kadi_audit_logs_owner_insert ON public.kadi_audit_logs;
DROP POLICY IF EXISTS kadi_audit_logs_service_role_all ON public.kadi_audit_logs;

CREATE POLICY kadi_audit_logs_owner_select
  ON public.kadi_audit_logs
  FOR SELECT
  TO authenticated
  USING (owner_uid = auth.uid()::text);

CREATE POLICY kadi_audit_logs_owner_insert
  ON public.kadi_audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_uid = auth.uid()::text);

CREATE POLICY kadi_audit_logs_service_role_all
  ON public.kadi_audit_logs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

COMMIT;
