-- Migration 011: Create sales, customers, credits tables with RLS and seed data
-- Project: bievmhnziumddtwmmgyz
-- Enables real numbers for Kadi POS AI Assistant from Supabase

BEGIN;

-- 1. Table: public.sales
CREATE TABLE IF NOT EXISTS public.sales (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_number TEXT NOT NULL,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  profit NUMERIC NOT NULL DEFAULT 0,
  discount NUMERIC NOT NULL DEFAULT 0,
  items_count INTEGER NOT NULL DEFAULT 1,
  customer_name TEXT DEFAULT 'زبون عادي',
  customer_id TEXT,
  payment_method TEXT DEFAULT 'cash',
  status TEXT DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Table: public.customers
CREATE TABLE IF NOT EXISTS public.customers (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  balance NUMERIC NOT NULL DEFAULT 0,
  credit_limit NUMERIC NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Table: public.credits
CREATE TABLE IF NOT EXISTS public.credits (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  customer_id TEXT,
  customer_name TEXT NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  paid_amount NUMERIC NOT NULL DEFAULT 0,
  remaining_amount NUMERIC NOT NULL DEFAULT 0,
  due_date TIMESTAMPTZ,
  status TEXT DEFAULT 'pending',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create Indexes for performance
CREATE INDEX IF NOT EXISTS idx_sales_created_at ON public.sales(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customers_balance ON public.customers(balance DESC);
CREATE INDEX IF NOT EXISTS idx_credits_remaining ON public.credits(remaining_amount DESC);
CREATE INDEX IF NOT EXISTS idx_credits_status ON public.credits(status);

-- Enable RLS and grant access to anon & authenticated
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credits ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE public.sales TO anon, authenticated;
GRANT ALL ON TABLE public.customers TO anon, authenticated;
GRANT ALL ON TABLE public.credits TO anon, authenticated;

-- Policies for public.sales
DROP POLICY IF EXISTS sales_anon_select ON public.sales;
DROP POLICY IF EXISTS sales_anon_insert ON public.sales;
DROP POLICY IF EXISTS sales_anon_update ON public.sales;
DROP POLICY IF EXISTS sales_anon_delete ON public.sales;

CREATE POLICY sales_anon_select ON public.sales FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY sales_anon_insert ON public.sales FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY sales_anon_update ON public.sales FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY sales_anon_delete ON public.sales FOR DELETE TO anon, authenticated USING (true);

-- Policies for public.customers
DROP POLICY IF EXISTS customers_anon_select ON public.customers;
DROP POLICY IF EXISTS customers_anon_insert ON public.customers;
DROP POLICY IF EXISTS customers_anon_update ON public.customers;
DROP POLICY IF EXISTS customers_anon_delete ON public.customers;

CREATE POLICY customers_anon_select ON public.customers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY customers_anon_insert ON public.customers FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY customers_anon_update ON public.customers FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY customers_anon_delete ON public.customers FOR DELETE TO anon, authenticated USING (true);

-- Policies for public.credits
DROP POLICY IF EXISTS credits_anon_select ON public.credits;
DROP POLICY IF EXISTS credits_anon_insert ON public.credits;
DROP POLICY IF EXISTS credits_anon_update ON public.credits;
DROP POLICY IF EXISTS credits_anon_delete ON public.credits;

CREATE POLICY credits_anon_select ON public.credits FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY credits_anon_insert ON public.credits FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY credits_anon_update ON public.credits FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY credits_anon_delete ON public.credits FOR DELETE TO anon, authenticated USING (true);

-- Seed initial records if empty so the assistant has real data to analyze immediately
INSERT INTO public.customers (id, name, phone, balance, credit_limit, notes)
VALUES
  ('cust-1', 'رشيد العمراني', '0661234567', 350.00, 1000.00, 'زبون منتظم'),
  ('cust-2', 'فاطمة الزهراء البقالي', '0662345678', 120.00, 500.00, 'شراء أسبوعي'),
  ('cust-3', 'حسن التازي', '0663456789', 580.00, 500.00, 'تجاوز سقف الكريدي')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.credits (id, customer_id, customer_name, amount, paid_amount, remaining_amount, due_date, status, notes)
VALUES
  ('cred-1', 'cust-1', 'رشيد العمراني', 500.00, 150.00, 350.00, now() + interval '7 days', 'pending', 'سلعة عامة'),
  ('cred-2', 'cust-2', 'فاطمة الزهراء البقالي', 200.00, 80.00, 120.00, now() + interval '14 days', 'pending', 'شراء مواد تنظيف'),
  ('cred-3', 'cust-3', 'حسن التازي', 580.00, 0.00, 580.00, now() - interval '3 days', 'overdue', 'متأخر 3 أيام')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.sales (id, order_number, total_amount, profit, discount, items_count, customer_name, payment_method, status, created_at)
VALUES
  ('sale-1', 'INV-2026-001', 145.00, 32.50, 0.00, 4, 'رشيد العمراني', 'credit', 'completed', now() - interval '2 hours'),
  ('sale-2', 'INV-2026-002', 88.00, 21.00, 5.00, 3, 'زبون عادي', 'cash', 'completed', now() - interval '4 hours'),
  ('sale-3', 'INV-2026-003', 240.00, 55.00, 0.00, 6, 'فاطمة الزهراء البقالي', 'cash', 'completed', now() - interval '1 day'),
  ('sale-4', 'INV-2026-004', 310.00, 68.00, 10.00, 8, 'حسن التازي', 'credit', 'completed', now() - interval '2 days'),
  ('sale-5', 'INV-2026-005', 65.00, 14.50, 0.00, 2, 'زبون عادي', 'cash', 'completed', now() - interval '3 days')
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';

COMMIT;
