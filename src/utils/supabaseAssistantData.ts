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

import { getSupabaseConfig, EXPECTED_SUPABASE_PROJECT_REF } from './supabaseSync';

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

const SUPABASE_REST_FALLBACK_URL = `https://${EXPECTED_SUPABASE_PROJECT_REF}.supabase.co`;
const SUPABASE_REST_FALLBACK_KEY = 'sb_publishable_SrG37MIjMRJj3ENUSrpk7Q_P1yu1U4J';

function getActiveSupabaseCreds(): { url: string; key: string } {
  const cfg = getSupabaseConfig();
  const url = (cfg.url && /^https?:\/\//i.test(cfg.url) ? cfg.url : SUPABASE_REST_FALLBACK_URL).replace(/\/+$/, '');
  const key = cfg.key || SUPABASE_REST_FALLBACK_KEY;
  return { url, key };
}

/**
 * Robust fetch helper against Supabase PostgREST with 8-second timeout
 */
async function fetchSupabaseTable<T>(
  tableName: string,
  query = 'select=*'
): Promise<{ data: T[]; status: 'ok' | 'empty' | 'missing' | 'error'; error?: string }> {
  const { url, key } = getActiveSupabaseCreds();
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

    if (res.status === 404) {
      return { data: [], status: 'missing', error: `Table '${tableName}' not found in Supabase schema` };
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { data: [], status: 'error', error: `Supabase error (${res.status}): ${errText.slice(0, 100)}` };
    }

    const json = (await res.json()) as unknown;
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
 * Fetch and compute real store numbers from Supabase tables: products, sales, customers, credits.
 * Never throws — always returns a safe, structured metrics object.
 */
export async function fetchLiveSupabaseStoreMetrics(): Promise<SupabaseStoreMetrics> {
  const isOnline = typeof navigator === 'undefined' || navigator.onLine;

  // 1. Fetch Products (try 'products', fallback to 'kadi_products' if missing)
  let productsRes = await fetchSupabaseTable<SupabaseProductRow>('products', 'select=*&limit=300');
  if (productsRes.status === 'missing' || (productsRes.status === 'error' && productsRes.data.length === 0)) {
    const fallbackProducts = await fetchSupabaseTable<SupabaseProductRow>('kadi_products', 'select=*&limit=300');
    if (fallbackProducts.data.length > 0) {
      productsRes = fallbackProducts;
    }
  }

  // 2. Fetch Sales
  const salesRes = await fetchSupabaseTable<SupabaseSaleRow>('sales', 'select=*&order=created_at.desc&limit=200');

  // 3. Fetch Customers
  const customersRes = await fetchSupabaseTable<SupabaseCustomerRow>('customers', 'select=*&order=balance.desc&limit=200');

  // 4. Fetch Credits
  const creditsRes = await fetchSupabaseTable<SupabaseCreditRow>('credits', 'select=*&order=remaining_amount.desc&limit=200');

  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 3600 * 1000;

  // Aggregate Products
  const rawProducts = productsRes.data;
  let totalCostValuation = 0;
  let totalRetailValuation = 0;
  let outOfStockCount = 0;
  let lowStockCount = 0;
  let expiringSoonCount = 0;

  rawProducts.forEach((p) => {
    const stock = Number(p.stock) || 0;
    const price = Number(p.price) || 0;
    const cost = Number(p.cost) || 0;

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

  return {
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
