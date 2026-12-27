-- Cloudflare D1 Schema for existing Worker `souk-publish`
-- Matches Supabase `public.kadi_products` columns + dual-sync conflict metadata
-- Images store Cloudinary HTTPS URLs ONLY (no base64 / data:image blobs)

CREATE TABLE IF NOT EXISTS kadi_products (
  id TEXT PRIMARY KEY,
  canonical_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  sku TEXT NOT NULL DEFAULT '',
  barcode TEXT NOT NULL DEFAULT '',
  price REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
  cost REAL NOT NULL DEFAULT 0 CHECK (cost >= 0),
  stock REAL NOT NULL DEFAULT 0 CHECK (stock >= 0),
  low_stock_threshold REAL NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  category TEXT NOT NULL DEFAULT 'general',
  category_name TEXT NOT NULL DEFAULT '',
  category_name_fr TEXT NOT NULL DEFAULT '',
  category_name_en TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT 'piece',
  image_url TEXT NOT NULL DEFAULT '',
  image_2 TEXT NOT NULL DEFAULT '',
  image_3 TEXT NOT NULL DEFAULT '',
  publish_slot INTEGER,
  sold_count INTEGER NOT NULL DEFAULT 0,
  is_bestseller INTEGER NOT NULL DEFAULT 0 CHECK (is_bestseller IN (0, 1)),
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  expiry_date TEXT,
  sync_version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  updated_at_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_d1_kadi_products_published
  ON kadi_products (is_published, deleted, updated_at_ms DESC);

CREATE INDEX IF NOT EXISTS idx_d1_kadi_products_canonical
  ON kadi_products (canonical_id);

CREATE INDEX IF NOT EXISTS idx_d1_kadi_products_barcode
  ON kadi_products (barcode);

CREATE INDEX IF NOT EXISTS idx_d1_kadi_products_category
  ON kadi_products (category);
