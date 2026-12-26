import { describe, expect, it, vi } from 'vitest';
import {
  formatLocalSearchProductsReply,
  parseOfflineProductQuery,
  searchProductsLocal
} from '../localSearchTools';
import {
  answerQuestionOfflineFromAppData,
  type LocalStoreSnapshot
} from '../offlineAssistantEngine';
import { executeReadOnlyDatabaseTool } from '../../../server/assistantDbTools';
import type { Category, Product } from '../../types';

const sampleCategories: Category[] = [
  { id: 'cat-food', name: 'مواد غذائية', nameEn: 'Food', color: '#10b981' },
  { id: 'cat-dairy', name: 'مشتقات الحليب', nameEn: 'Dairy', color: '#3b82f6' }
];

const sampleProducts: Array<Product & Record<string, unknown>> = [
  {
    id: 'p-1',
    name: 'اتاي المنارة 250g',
    nameEn: 'The El Manara 250g',
    barcode: '6111175000048',
    sku: 'TEA-001',
    categoryId: 'cat-food',
    price: 13,
    costPrice: 0,
    stock: 4,
    lowStockThreshold: 5,
    unitType: 'piece',
    image: '',
    brand: 'المنارة',
    notes: 'مطلوب بزاف'
  },
  {
    id: 'p-2',
    name: 'التيد',
    nameEn: 'Tide',
    barcode: '',
    sku: '',
    categoryId: 'cat-food',
    price: 3.75,
    costPrice: undefined as unknown as number,
    stock: 0,
    lowStockThreshold: 5,
    unitType: 'piece',
    image: ''
  },
  {
    id: 'p-3',
    name: 'حليب سنطرال 1L',
    nameEn: 'Lait Centrale 1L',
    barcode: '6111035000430',
    sku: 'MLK-100',
    categoryId: 'cat-dairy',
    price: 10,
    costPrice: 8.5,
    stock: 20,
    lowStockThreshold: 5,
    unitType: 'liter',
    image: 'https://cdn.example.com/milk.jpg'
  },
  {
    id: 'p-4',
    name: 'الطاووس صابون 470مل',
    nameEn: 'Taous Savon 470ml',
    barcode: '6111024008867',
    sku: 'TAO-470',
    categoryId: 'cat-food',
    price: 15.36,
    costPrice: 12.29,
    stock: 2,
    lowStockThreshold: 5,
    unitType: 'piece',
    image: '',
    imageProduct: 'https://cdn.example.com/taous-2.jpg'
  }
];

function buildOfflineSnapshot(): LocalStoreSnapshot {
  return {
    products: sampleProducts,
    categories: sampleCategories,
    orders: [],
    customers: [],
    creditTransactions: [],
    expenses: [],
    supplierInvoices: [],
    currencySymbol: 'د.م'
  };
}

describe('localSearchTools (offline & online shared local search_products)', () => {
  it('parses Moroccan Darija offline queries accurately', () => {
    expect(parseOfflineProductQuery('جيب ليا السلعة اللي ما عندهاش ثمن الشراء').args).toEqual({
      missing_cost: true
    });
    expect(parseOfflineProductQuery('جيب ليا السلعة اللي ما عندهاش صورة').args).toEqual({
      missing_image: true
    });
    expect(parseOfflineProductQuery('شنو السلعة اللي بلا باركود').args).toEqual({
      missing_barcode: true
    });
    expect(parseOfflineProductQuery('السلعة اللي الكمية ديالها 0').args).toEqual({
      zero_stock: true
    });
    expect(parseOfflineProductQuery('واش كاين كود بار 6111035000430').args).toEqual({
      barcode: '6111035000430'
    });
  });

  it('searches across ALL product fields locally (SKU, nameEn, notes, brand, category)', () => {
    expect(searchProductsLocal(sampleProducts, sampleCategories, { query: 'MLK-100' }).total_matched).toBe(1);
    expect(searchProductsLocal(sampleProducts, sampleCategories, { query: 'Manara' }).total_matched).toBe(1);
    expect(searchProductsLocal(sampleProducts, sampleCategories, { query: 'مطلوب بزاف' }).total_matched).toBe(1);
    expect(searchProductsLocal(sampleProducts, sampleCategories, { query: 'مشتقات الحليب' }).total_matched).toBe(1);
  });

  it('detects secondary images and IndexedDB imageVault entries', () => {
    const res = searchProductsLocal(sampleProducts, sampleCategories, { missing_image: true });
    // p-3 has image, p-4 has imageProduct -> only p-1 & p-2 are missing image
    expect(res.items.map((i) => i.id).sort()).toEqual(['p-1', 'p-2']);

    const withVault = searchProductsLocal(
      sampleProducts,
      sampleCategories,
      { missing_image: true },
      { imageVault: { 'p-1': { image: 'data:image/jpeg;base64,abc', updatedAt: 100 } } }
    );
    expect(withVault.items.map((i) => i.id)).toEqual(['p-2']);
  });

  it('answers the exact offline query "جيب ليا السلعة اللي ما عندهاش ثمن الشراء" with all required details and receipt', () => {
    const ans = answerQuestionOfflineFromAppData(
      'جيب ليا السلعة اللي ما عندهاش ثمن الشراء',
      buildOfflineSnapshot()
    );
    expect(ans.found).toBe(true);
    expect(ans.toolsUsed?.[0]).toMatchObject({
      tool: 'search_products',
      source: 'LocalAppDB:kadi_db.products',
      total_scanned: 4,
      total_matched: 2
    });
    expect(ans.reply).toContain('اتاي المنارة 250g');
    expect(ans.reply).toContain('6111175000048');
    expect(ans.reply).toContain('ثمن الشراء: 0');
    expect(ans.reply).toContain('ثمن البيع: 13');
    expect(ans.reply).toContain('الكمية: 4');
    expect(ans.reply).toContain('التيد');
    expect(ans.reply).toContain('خاوي (NULL)');
  });

  it('ALWAYS searches locally before returning not found and says قلبت محلياً وما لقيت حتى نتيجة', () => {
    const ans = answerQuestionOfflineFromAppData('زيزو_غير_موجود_777', buildOfflineSnapshot());
    expect(ans.found).toBe(false);
    expect(ans.toolsUsed?.[0]?.tool).toBe('search_products');
    expect(ans.toolsUsed?.[0]?.total_scanned).toBe(4);
    expect(ans.toolsUsed?.[0]?.total_matched).toBe(0);
    expect(ans.reply).toContain('قلبت محلياً وما لقيت حتى نتيجة');

    const empty = searchProductsLocal(sampleProducts, sampleCategories, { query: 'غير-موجود' });
    expect(formatLocalSearchProductsReply(empty)).toContain('قلبت محلياً وما لقيت حتى نتيجة');
  });

  it('uses the exact same local search_products tool in online mode WITHOUT calling fetch when local products are provided', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const res = await executeReadOnlyDatabaseTool(
      'search_products',
      { missing_cost: true },
      {
        products: sampleProducts,
        categories: sampleCategories as unknown as Array<Record<string, unknown>>
      }
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(res.summary.source).toBe('LocalAppDB:kadi_db.products');
    expect(res.summary.total_scanned).toBe(4);
    expect(res.summary.total_matched).toBe(2);
    vi.unstubAllGlobals();
  });
});
