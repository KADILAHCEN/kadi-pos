import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAssistantDbCache,
  executeReadOnlyDatabaseTool,
  type AssistantLocalRecordsPayload
} from '../../../server/assistantDbTools';

function mockSupabaseTables(tables: Record<string, Array<Record<string, unknown>>>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      // Strictly verify every request is READ-ONLY GET
      expect((init?.method || 'GET').toUpperCase()).toBe('GET');

      const rawUrl = String(input);
      const match = rawUrl.match(/\/rest\/v1\/([^?]+)/);
      const table = match ? decodeURIComponent(match[1]) : '';
      const rows = tables[table] ?? [];
      return new Response(JSON.stringify(rows), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}`
        }
      });
    })
  );
}

describe('assistantDbTools (strictly read-only database search)', () => {
  beforeEach(() => {
    clearAssistantDbCache();
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-test-key';
    vi.restoreAllMocks();
  });

  const sampleSbProducts = [
    {
      id: 'p1',
      name: 'زيت لوسيور 1 لتر',
      barcode: '611100000001',
      price: 22,
      cost: 0,
      stock: 15,
      category: 'c1',
      unit: 'liter',
      image_url: 'https://cdn.example.com/oil.jpg',
      is_published: true
    },
    {
      id: 'p2',
      name: 'سكر قالب 2 كيلو',
      barcode: '',
      price: 12,
      cost: null,
      stock: 0,
      category: 'c1',
      unit: 'piece',
      image_url: '',
      is_published: false
    },
    {
      id: 'p3',
      name: 'حليب سنطرال',
      barcode: '611100000003',
      price: 4,
      cost: 4.5,
      stock: 10,
      category: 'c2',
      unit: 'liter',
      image_url: null,
      is_published: false
    },
    {
      id: 'p4',
      name: 'أتاي سلطان',
      barcode: '611100000004',
      price: 15,
      cost: 12,
      stock: 8,
      category: 'c1',
      unit: 'box',
      image_url: 'https://cdn.example.com/tea.jpg',
      is_published: true
    }
  ];

  const sampleGallery = [
    { id: 'img1', product_id: 'p3', image_url: 'https://cdn.example.com/milk-gallery.jpg', position: 0 }
  ];

  const sampleCategories = [
    { id: 'c1', name: 'مواد غذائية' },
    { id: 'c2', name: 'مشتقات الحليب' }
  ];

  const localFallback: AssistantLocalRecordsPayload = {
    orders: [
      { id: 'o1', orderNumber: 'ORD-1', grandTotal: 150, profitTotal: 35, paymentMethod: 'cash', status: 'completed', date: '2026-12-20T10:00:00Z' },
      { id: 'o2', orderNumber: 'ORD-2', grandTotal: 80, profitTotal: 15, paymentMethod: 'credit', customerName: 'محمد', status: 'completed', date: '2026-12-21T11:00:00Z' }
    ],
    customers: [
      { id: 'cu1', name: 'محمد بنعلي', phone: '0600000001', balance: 250, creditLimit: 200 },
      { id: 'cu2', name: 'فاطمة', phone: '0600000002', balance: 0, creditLimit: 500 }
    ],
    suppliers: [
      { id: 's1', name: 'موزع فاس', phone: '0500000001', balance: 600 }
    ],
    expenses: [
      { id: 'e1', name: 'الكراء', amount: 1500, date: '2026-12-01' }
    ],
    users: [
      { id: 'u1', name: 'أحمد', role: 'cashier', active: true, pin: '1234', pinHash: 'secret-hash', password: 'pw' }
    ]
  };

  it('finds products with missing cost (0 or NULL) and returns required Arabic details', async () => {
    mockSupabaseTables({
      kadi_products: sampleSbProducts,
      kadi_product_images: sampleGallery,
      kadi_categories: sampleCategories
    });

    const res = await executeReadOnlyDatabaseTool('search_products', { missing_cost: true }, localFallback);
    expect(res.output.source).toBe('Supabase:kadi_products');
    expect(res.output.total_scanned).toBe(4);
    expect(res.output.total_matched).toBe(2);

    const items = res.output.items as Array<Record<string, unknown>>;
    expect(items.map((i) => i.name).sort()).toEqual(['زيت لوسيور 1 لتر', 'سكر قالب 2 كيلو'].sort());
    const sugar = items.find((i) => i.name === 'سكر قالب 2 كيلو')!;
    expect(sugar.barcode).toBe('بدون باركود');
    expect(sugar.cost_price).toBeNull();
    expect(sugar.selling_price).toBe(12);
    expect(sugar.stock).toBe(0);
    expect(sugar.has_image).toBe(false);
    expect(sugar.image_status).toBe('ما كايناش');
  });

  it('counts gallery images from kadi_product_images when checking missing_image', async () => {
    mockSupabaseTables({
      kadi_products: sampleSbProducts,
      kadi_product_images: sampleGallery,
      kadi_categories: sampleCategories
    });

    const res = await executeReadOnlyDatabaseTool('search_products', { missing_image: true }, localFallback);
    expect(res.output.total_matched).toBe(1);
    const items = res.output.items as Array<Record<string, unknown>>;
    expect(items[0].name).toBe('سكر قالب 2 كيلو');
    expect(items[0].image_status).toBe('ما كايناش');
  });

  it('filters missing_barcode, zero_stock, and selling_below_cost accurately', async () => {
    mockSupabaseTables({
      kadi_products: sampleSbProducts,
      kadi_product_images: sampleGallery,
      kadi_categories: sampleCategories
    });

    const noBarcode = await executeReadOnlyDatabaseTool('search_products', { missing_barcode: true }, localFallback);
    expect(noBarcode.output.total_matched).toBe(1);

    const zeroStock = await executeReadOnlyDatabaseTool('search_products', { zero_stock: true }, localFallback);
    expect(zeroStock.output.total_matched).toBe(1);

    const belowCost = await executeReadOnlyDatabaseTool('search_products', { selling_below_cost: true }, localFallback);
    expect(belowCost.output.total_matched).toBe(1);
    expect((belowCost.output.items as Array<Record<string, unknown>>)[0].name).toBe('حليب سنطرال');
  });

  it('returns explicit Arabic empty message and criteria_used when 0 rows match', async () => {
    mockSupabaseTables({
      kadi_products: sampleSbProducts,
      kadi_product_images: sampleGallery,
      kadi_categories: sampleCategories
    });

    const res = await executeReadOnlyDatabaseTool('search_products', { query: 'سلعة-غير-موجودة-999' }, localFallback);
    expect(res.output.total_matched).toBe(0);
    expect(res.output.message).toBe('قلبت في قاعدة البيانات وما لقيت حتى نتيجة');
    expect(res.output.criteria_used).toEqual({ query: 'سلعة-غير-موجودة-999' });
  });

  it('falls back transparently to local sales, customers, suppliers, and expenses when Supabase tables are empty', async () => {
    mockSupabaseTables({ sales: [], customers: [] });

    const salesRes = await executeReadOnlyDatabaseTool('search_sales', { payment_method: 'credit' }, localFallback);
    expect(salesRes.output.source).toBe('LocalAppDB:orders');
    expect(salesRes.output.total_matched).toBe(1);
    expect(salesRes.output.sum_revenue).toBe(80);

    const custRes = await executeReadOnlyDatabaseTool('search_customers_and_credits', { over_credit_limit: true }, localFallback);
    expect(custRes.output.source).toBe('LocalAppDB:customers');
    expect(custRes.output.total_matched).toBe(1);
    expect(custRes.output.total_balance).toBe(250);

    const expRes = await executeReadOnlyDatabaseTool('search_suppliers_and_expenses', { entity: 'expenses' }, localFallback);
    expect(expRes.output.total_matched).toBe(1);
    expect(expRes.output.total_amount).toBe(1500);
  });

  it('never leaks PINs, pinHash, or passwords when searching staff records', async () => {
    const res = await executeReadOnlyDatabaseTool('search_other_app_records', { table: 'staff' }, localFallback);
    const staff = (res.output.items as Array<Record<string, unknown>>)[0];
    expect(staff.name).toBe('أحمد');
    expect(staff.pin).toBeUndefined();
    expect(staff.pinHash).toBeUndefined();
    expect(staff.password).toBeUndefined();
  });
});
