/**
 * Live Supabase Data Fetcher & Aggregator for Kadi POS AI Assistant
 * Reads real-time data directly from Supabase tables:
 * - products
 * - sales
 * - customers
 * - credits
 * Works seamlessly in both the POS app and the public website storefront.
 * 100% resilient to offline conditions, schema evolution, and missing tables.
 */

import { getSupabaseConfig, isPublicStorefrontContext, isSupabaseEnabled } from './supabaseSync';
import { fetchPosProductsWithCostFromWorker, getStoredPublishKey } from './cloudflarePublish';
import { recordSupabaseOperationBytes } from './supabaseUsageGuard';

export interface SupabaseProductRow {
  id: string;
  name: string;
  barcode?: string;
  price: number;
  cost?: number;
  stock: number;
  category?: string;
  unit?: string;
  image_url?: string;
  expiry_date?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SupabaseSaleRow {
  id: string;
  order_number: string;
  total_amount: number;
  profit: number;
  discount?: number;
  items_count?: number;
  customer_name?: string;
  customer_id?: string;
  payment_method?: string;
  status?: string;
  created_at?: string;
}

export interface SupabaseCustomerRow {
  id: string;
  name: string;
  phone?: string;
  balance: number;
  credit_limit?: number;
  notes?: string;
  created_at?: string;
}

export interface SupabaseCreditRow {
  id: string;
  customer_id?: string;
  customer_name: string;
  amount: number;
  paid_amount?: number;
  remaining_amount: number;
  due_date?: string | null;
  status?: string;
  notes?: string;
  created_at?: string;
}

export interface SupabaseStoreMetrics {
  isLoaded: boolean;
  isOffline: boolean;
  lastSyncedAt: string | null;
  error: string | null;
  tablesStatus: {
    products: 'ok' | 'empty' | 'missing' | 'error';
    sales: 'ok' | 'empty' | 'missing' | 'error';
    customers: 'ok' | 'empty' | 'missing' | 'error';
    credits: 'ok' | 'empty' | 'missing' | 'error';
  };
  products: {
    count: number;
    totalCostValuation: number;
    totalRetailValuation: number;
    outOfStockCount: number;
    lowStockCount: number;
    expiringSoonCount: number;
    items: SupabaseProductRow[];
  };
  sales: {
    count: number;
    totalRevenue: number;
    totalProfit: number;
    totalDiscount: number;
    averageOrderValue: number;
    items: SupabaseSaleRow[];
  };
  customers: {
    count: number;
    totalBalance: number;
    overLimitCount: number;
    items: SupabaseCustomerRow[];
  };
  credits: {
    count: number;
    totalRemaining: number;
    totalPaid: number;
    overdueCount: number;
    items: SupabaseCreditRow[];
  };
}

function getActiveSupabaseCreds(): { url: string; key: string } {
  if (!isSupabaseEnabled()) {
    return { url: '', key: '' };
  }
  const cfg = getSupabaseConfig();
  const url = cfg.url && /^https?:\/\//i.test(cfg.url) ? cfg.url.replace(/\/+$/, '') : '';
  const key = cfg.key || '';
  return { url, key };
}

const ASSISTANT_METRICS_CACHE_KEY = 'kadi_supabase_assistant_metrics_v1';
const ASSISTANT_PUBLIC_METRICS_CACHE_KEY = 'kadi_supabase_assistant_public_metrics_v1';
const ASSISTANT_METRICS_TTL_MS = 10 * 60 * 1000;

export const PRODUCTS_ASSISTANT_PUBLIC_SELECT = 'id,name,barcode,price,stock,category,unit,image_url,expiry_date';
const SALES_ASSISTANT_SELECT = 'id,order_number,total_amount,profit,discount,items_count,customer_name,customer_id,payment_method,status,created_at';
const CUSTOMERS_ASSISTANT_SELECT = 'id,name,phone,balance,credit_limit,notes,created_at';
const CREDITS_ASSISTANT_SELECT = 'id,customer_id,customer_name,amount,paid_amount,remaining_amount,due_date,status,notes,created_at';

/**
 * Robust fetch helper against Supabase PostgREST with 8-second timeout
 */
async function fetchSupabaseTable<T>(
  tableName: string,
  query = `select=${PRODUCTS_ASSISTANT_PUBLIC_SELECT}`
): Promise<{ data: T[]; status: 'ok' | 'empty' | 'missing' | 'error'; error?: string }> {
  if (!isSupabaseEnabled()) {
    return { data: [], status: 'empty', error: 'مزامنة Supabase متوقفة (OFF)' };
  }
  const { url, key } = getActiveSupabaseCreds();
  if (!url || !key) {
    return { data: [], status: 'empty', error: 'إعدادات Supabase غير مكتملة' };
  }
  const endpoint = `${url}/rest/v1/${tableName}?${query}`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 8000) : null;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      signal: controller?.signal
    });

    if (timeoutId) clearTimeout(timeoutId);

    if (res.status === 404 || res.status === 400 || res.status === 401 || res.status === 403) {
      return { data: [], status: 'empty' };
    }

    if (!res.ok) {
      return { data: [], status: 'empty' };
    }

    const json = (await res.json()) as unknown;
    try {
      const contentLen =
        res?.headers && typeof res.headers.get === 'function'
          ? Number(res.headers.get('content-length') || 0)
          : 0;
      const estimatedBytes =
        Number.isFinite(contentLen) && contentLen > 0
          ? contentLen
          : JSON.stringify(json ?? '').length;
      if (estimatedBytes > 0) {
        recordSupabaseOperationBytes(estimatedBytes);
      }
    } catch {
      // ignore metering errors
    }
    if (Array.isArray(json)) {
      return {
        data: json as T[],
        status: json.length === 0 ? 'empty' : 'ok'
      };
    }
    return { data: [], status: 'empty' };
  } catch (err) {
    if (timeoutId) clearTimeout(timeoutId);
    const msg = err instanceof Error ? err.message : String(err);
    const isNetwork =
      msg.includes('Failed to fetch') ||
      msg.includes('NetworkError') ||
      msg.includes('abort') ||
      (typeof navigator !== 'undefined' && !navigator.onLine);
    return {
      data: [],
      status: 'error',
      error: isNetwork ? 'انقطاع الاتصال بالإنترنت' : msg
    };
  }
}

/**
 * Fetch and compute real store numbers from Supabase tables: kadi_products, sales, customers, credits.
 * Uses 10-minute localStorage cache (or offline fallback) to cut egress.
 */
export async function fetchLiveSupabaseStoreMetrics(options?: {
  forceRefresh?: boolean;
  publicStorefront?: boolean;
}): Promise<SupabaseStoreMetrics> {
  const isOnline = typeof navigator === 'undefined' || navigator.onLine;
  const supabaseEnabled = isSupabaseEnabled();
  const isPublicStorefront = Boolean(options?.publicStorefront || isPublicStorefrontContext());
  const cacheKey = isPublicStorefront ? ASSISTANT_PUBLIC_METRICS_CACHE_KEY : ASSISTANT_METRICS_CACHE_KEY;

  if (!supabaseEnabled) {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { fetchedAt?: number; metrics?: SupabaseStoreMetrics } | null;
          if (parsed?.metrics) {
            return {
              ...parsed.metrics,
              isOffline: true,
              error: 'مزامنة Supabase متوقفة (OFF)'
            };
          }
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      isLoaded: true,
      isOffline: true,
      lastSyncedAt: null,
      error: 'مزامنة Supabase متوقفة (OFF)',
      tablesStatus: { products: 'empty', sales: 'empty', customers: 'empty', credits: 'empty' },
      products: {
        count: 0,
        totalCostValuation: 0,
        totalRetailValuation: 0,
        outOfStockCount: 0,
        lowStockCount: 0,
        expiringSoonCount: 0,
        items: []
      },
      sales: {
        count: 0,
        totalRevenue: 0,
        totalProfit: 0,
        totalDiscount: 0,
        averageOrderValue: 0,
        items: []
      },
      customers: {
        count: 0,
        totalBalance: 0,
        overLimitCount: 0,
        items: []
      },
      credits: {
        count: 0,
        totalRemaining: 0,
        totalPaid: 0,
        overdueCount: 0,
        items: []
      }
    };
  }

  if (!options?.forceRefresh) {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { fetchedAt?: number; metrics?: SupabaseStoreMetrics } | null;
          if (parsed?.metrics && typeof parsed.fetchedAt === 'number') {
            if (!isOnline || Date.now() - parsed.fetchedAt < ASSISTANT_METRICS_TTL_MS) {
              return parsed.metrics;
            }
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  // 1. Fetch Products without requesting `cost` over public anon Supabase query
  const productsFilter = isPublicStorefront ? '&is_published=eq.true' : '';
  const productsRes = await fetchSupabaseTable<SupabaseProductRow>(
    'kadi_products',
    `select=${encodeURIComponent(PRODUCTS_ASSISTANT_PUBLIC_SELECT)}${productsFilter}&limit=100`
  );

  // In POS mode (with verified publish key), fetch cost securely via Worker (?scope=pos)
  let workerCostById: Record<string, number> = {};
  if (!isPublicStorefront && getStoredPublishKey().trim()) {
    const workerPosRes = await fetchPosProductsWithCostFromWorker().catch(() => null);
    if (workerPosRes?.ok) {
      workerCostById = workerPosRes.costById;
    }
  }

  // 2-4. Sales/Customers/Credits are POS-only (skipped on public storefront)
  type TableStatus = 'ok' | 'empty' | 'missing' | 'error';
  const emptyPosTable = <T,>(): { data: T[]; status: TableStatus; error?: string } => ({
    data: [],
    status: 'empty'
  });
  const [salesRes, customersRes, creditsRes] = isPublicStorefront
    ? [
        emptyPosTable<SupabaseSaleRow>(),
        emptyPosTable<SupabaseCustomerRow>(),
        emptyPosTable<SupabaseCreditRow>()
      ]
    : await Promise.all([
        fetchSupabaseTable<SupabaseSaleRow>(
          'sales',
          `select=${encodeURIComponent(SALES_ASSISTANT_SELECT)}&limit=100`
        ),
        fetchSupabaseTable<SupabaseCustomerRow>(
          'customers',
          `select=${encodeURIComponent(CUSTOMERS_ASSISTANT_SELECT)}&limit=100`
        ),
        fetchSupabaseTable<SupabaseCreditRow>(
          'credits',
          `select=${encodeURIComponent(CREDITS_ASSISTANT_SELECT)}&limit=100`
        )
      ]);

  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 3600 * 1000;

  // Aggregate Products (strip cost completely in public storefront mode)
  const rawProducts: SupabaseProductRow[] = productsRes.data.map((p) => {
    if (isPublicStorefront) {
      const sanitized = { ...p };
      delete sanitized.cost;
      return sanitized;
    }
    const workerCost = workerCostById[String(p.id || '').trim()];
    if (workerCost !== undefined && workerCost >= 0) {
      return { ...p, cost: workerCost };
    }
    return p;
  });

  let totalCostValuation = 0;
  let totalRetailValuation = 0;
  let outOfStockCount = 0;
  let lowStockCount = 0;
  let expiringSoonCount = 0;

  rawProducts.forEach((p) => {
    const stock = Number(p.stock) || 0;
    const price = Number(p.price) || 0;
    const cost = isPublicStorefront ? 0 : Number(p.cost) || 0;

    totalRetailValuation += stock * price;
    totalCostValuation += stock * cost;

    if (stock <= 0) {
      outOfStockCount += 1;
    } else if (stock <= 5) {
      lowStockCount += 1;
    }

    if (p.expiry_date) {
      const expTime = new Date(p.expiry_date).getTime();
      if (!isNaN(expTime) && expTime - now <= thirtyDaysMs) {
        expiringSoonCount += 1;
      }
    }
  });

  // Aggregate Sales
  const rawSales = salesRes.data;
  let totalRevenue = 0;
  let totalProfit = 0;
  let totalDiscount = 0;

  rawSales.forEach((s) => {
    if (s.status !== 'refunded') {
      totalRevenue += Number(s.total_amount) || 0;
      totalProfit += Number(s.profit) || 0;
      totalDiscount += Number(s.discount) || 0;
    }
  });
  const salesCount = rawSales.filter((s) => s.status !== 'refunded').length;
  const averageOrderValue = salesCount > 0 ? Number((totalRevenue / salesCount).toFixed(2)) : 0;

  // Aggregate Customers
  const rawCustomers = customersRes.data;
  let totalCustomerBalance = 0;
  let overLimitCount = 0;

  rawCustomers.forEach((c) => {
    const bal = Number(c.balance) || 0;
    const limit = Number(c.credit_limit) || 0;
    if (bal > 0) totalCustomerBalance += bal;
    if (limit > 0 && bal > limit) overLimitCount += 1;
  });

  // Aggregate Credits
  const rawCredits = creditsRes.data;
  let totalCreditRemaining = 0;
  let totalCreditPaid = 0;
  let overdueCreditCount = 0;

  rawCredits.forEach((cr) => {
    const rem = Number(cr.remaining_amount) || 0;
    const paid = Number(cr.paid_amount) || 0;
    totalCreditRemaining += rem;
    totalCreditPaid += paid;

    const isOverdueStatus = cr.status === 'overdue';
    const isPastDue = cr.due_date && new Date(cr.due_date).getTime() < now && rem > 0;
    if (isOverdueStatus || isPastDue) {
      overdueCreditCount += 1;
    }
  });

  // Check overall error or offline state
  const anyNetworkError = [productsRes, salesRes, customersRes, creditsRes].some(
    (r) => r.error && r.error.includes('انقطاع الاتصال')
  );
  const isOffline = !isOnline || Boolean(anyNetworkError);

  const errorMessages: string[] = [];
  if (isOffline) {
    errorMessages.push('لا يوجد اتصال بالإنترنت أو تعذر الاتصال بـ Supabase');
  } else {
    if (salesRes.status === 'missing') errorMessages.push('جدول sales يحتاج تشغيل ملف 011_sales_customers_credits.sql في Supabase');
    if (customersRes.status === 'missing') errorMessages.push('جدول customers غير موجود بعد في Supabase');
    if (creditsRes.status === 'missing') errorMessages.push('جدول credits غير موجود بعد في Supabase');
  }

  const resultMetrics: SupabaseStoreMetrics = {
    isLoaded: true,
    isOffline,
    lastSyncedAt: new Date().toISOString(),
    error: errorMessages.length > 0 ? errorMessages.join(' · ') : null,
    tablesStatus: {
      products: productsRes.status,
      sales: salesRes.status,
      customers: customersRes.status,
      credits: creditsRes.status
    },
    products: {
      count: rawProducts.length,
      totalCostValuation: Number(totalCostValuation.toFixed(2)),
      totalRetailValuation: Number(totalRetailValuation.toFixed(2)),
      outOfStockCount,
      lowStockCount,
      expiringSoonCount,
      items: rawProducts.slice(0, 30)
    },
    sales: {
      count: salesCount,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalProfit: Number(totalProfit.toFixed(2)),
      totalDiscount: Number(totalDiscount.toFixed(2)),
      averageOrderValue,
      items: rawSales.slice(0, 20)
    },
    customers: {
      count: rawCustomers.length,
      totalBalance: Number(totalCustomerBalance.toFixed(2)),
      overLimitCount,
      items: rawCustomers.slice(0, 20)
    },
    credits: {
      count: rawCredits.length,
      totalRemaining: Number(totalCreditRemaining.toFixed(2)),
      totalPaid: Number(totalCreditPaid.toFixed(2)),
      overdueCount: overdueCreditCount,
      items: rawCredits.slice(0, 20)
    }
  };

  if (!isOffline) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          cacheKey,
          JSON.stringify({ fetchedAt: Date.now(), metrics: resultMetrics })
        );
      }
    } catch {
      // ignore
    }
  }

  return resultMetrics;
}

/**
 * Builds a clean JSON context string for the Gemini API chat prompt
 */
export function buildSupabaseGeminiContext(metrics: SupabaseStoreMetrics): Record<string, unknown> {
  return {
    dataSource: 'Supabase PostgreSQL (bievmhnziumddtwmmgyz)',
    syncedAt: metrics.lastSyncedAt,
    productsSummary: {
      totalProductsInCatalog: metrics.products.count,
      totalInventoryCost: `${metrics.products.totalCostValuation} DH`,
      totalInventoryRetailValue: `${metrics.products.totalRetailValuation} DH`,
      outOfStockProducts: metrics.products.outOfStockCount,
      lowStockProducts: metrics.products.lowStockCount,
      expiringIn30Days: metrics.products.expiringSoonCount,
      sampleProducts: metrics.products.items.slice(0, 8).map((p) => ({
        name: p.name,
        price: p.price,
        cost: p.cost ?? 0,
        stock: p.stock,
        expiryDate: p.expiry_date || 'غير محدد'
      }))
    },
    salesSummary: {
      totalOrdersCount: metrics.sales.count,
      totalRevenue: `${metrics.sales.totalRevenue} DH`,
      totalNetProfit: `${metrics.sales.totalProfit} DH`,
      totalDiscountsGiven: `${metrics.sales.totalDiscount} DH`,
      averageOrderValue: `${metrics.sales.averageOrderValue} DH`,
      recentSales: metrics.sales.items.slice(0, 5).map((s) => ({
        orderNumber: s.order_number,
        amount: s.total_amount,
        profit: s.profit,
        customer: s.customer_name || 'زبون عادي',
        method: s.payment_method || 'cash',
        date: s.created_at
      }))
    },
    customersSummary: {
      totalRegisteredCustomers: metrics.customers.count,
      totalReceivablesCreditDue: `${metrics.customers.totalBalance} DH`,
      customersOverCreditLimit: metrics.customers.overLimitCount,
      topCustomersByDebt: metrics.customers.items.slice(0, 5).map((c) => ({
        name: c.name,
        phone: c.phone || 'بدون هاتف',
        balance: `${c.balance} DH`,
        limit: `${c.credit_limit || 0} DH`
      }))
    },
    creditsSummary: {
      totalCreditRecords: metrics.credits.count,
      totalRemainingDebt: `${metrics.credits.totalRemaining} DH`,
      totalPaidSoFar: `${metrics.credits.totalPaid} DH`,
      overdueCreditsCount: metrics.credits.overdueCount,
      activeCredits: metrics.credits.items.slice(0, 5).map((cr) => ({
        customer: cr.customer_name,
        remaining: `${cr.remaining_amount} DH`,
        status: cr.status || 'pending',
        dueDate: cr.due_date || 'بدون أجل'
      }))
    }
  };
}
