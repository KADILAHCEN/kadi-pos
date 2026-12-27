import { describe, it, expect } from 'vitest';
import {
  computeProductNameSimilarity,
  findSimilarProductsLocal,
  parseSimilarityQuestion,
  searchProductsLocal
} from '../localSearchTools';
import { findSimilarExistingProducts } from '../smartProductMatching';
import { answerQuestionOfflineFromAppData, type LocalStoreSnapshot } from '../offlineAssistantEngine';
import { executeReadOnlyDatabaseTool } from '../../../server/assistantDbTools';
import type { Product } from '../../types';

const sampleProducts: Product[] = [
  {
    id: 'p-1',
    name: 'فرماج hollande',
    barcode: '61110001001',
    sku: 'FR-01',
    categoryId: 'cat-cheese',
    price: 22,
    costPrice: 18,
    stock: 10,
    lowStockThreshold: 2,
    unitType: 'piece',
    nameEn: ''
  },
  {
    id: 'p-2',
    name: 'hollandaids',
    barcode: '',
    sku: 'FR-02',
    categoryId: 'cat-cheese',
    price: 23,
    costPrice: 18.5,
    stock: 4,
    lowStockThreshold: 2,
    unitType: 'piece',
    nameEn: ''
  },
  {
    id: 'p-3',
    name: 'fromage hollandais',
    barcode: '61110001003',
    sku: 'FR-03',
    categoryId: 'cat-cheese',
    price: 24,
    costPrice: 19,
    stock: 6,
    lowStockThreshold: 2,
    unitType: 'piece',
    nameEn: ''
  },
  {
    id: 'p-4',
    name: 'حليب جودة 1L',
    barcode: '61110002001',
    sku: 'ML-01',
    categoryId: 'cat-milk',
    price: 10,
    costPrice: 8,
    stock: 20,
    lowStockThreshold: 5,
    unitType: 'piece',
    nameEn: ''
  },
  {
    id: 'p-5',
    name: 'حليب سنطرال 1L',
    barcode: '61110002002',
    sku: 'ML-02',
    categoryId: 'cat-milk',
    price: 10,
    costPrice: 8.2,
    stock: 15,
    lowStockThreshold: 5,
    unitType: 'piece',
    nameEn: ''
  }
];

function makeSnapshot(products: Product[]): LocalStoreSnapshot {
  return {
    products,
    categories: [{ id: 'cat-cheese', name: 'الأجبان', color: 'amber', icon: 'package' }],
    orders: [],
    customers: [],
    creditTransactions: [],
    expenses: [],
    suppliers: [],
    supplierInvoices: [],
    dues: [],
    remoteOrders: [],
    facebookPublishHistory: [],
    branches: [],
    branchTransfers: [],
    shiftsHistory: [],
    stockMovements: [],
    activityLogs: [],
    cpuRecords: [],
    shopEarRequests: [],
    users: [],
    currencySymbol: 'د.م'
  } as unknown as LocalStoreSnapshot;
}

describe('Smart Assistant Product Similarity (e.g. فرماج hollande <-> hollandaids)', () => {
  it('recognizes similarity between فرماج hollande, hollandaids, fromage hollandais, and فرماج هولندي', () => {
    const a = computeProductNameSimilarity('فرماج hollande', 'hollandaids');
    expect(a.isSimilar).toBe(true);
    expect(a.score).toBeGreaterThanOrEqual(80);

    const b = computeProductNameSimilarity('فرماج hollande', 'fromage hollandais');
    expect(b.isSimilar).toBe(true);
    expect(b.score).toBeGreaterThanOrEqual(85);

    const c = computeProductNameSimilarity('فرماج هولندي', 'hollandaids');
    expect(c.isSimilar).toBe(true);
    expect(c.score).toBeGreaterThanOrEqual(80);
  });

  it('prevents false positives on unrelated brands sharing only a generic category word', () => {
    const diff = computeProductNameSimilarity('حليب جودة 1L', 'حليب سنطرال 1L');
    expect(diff.isSimilar).toBe(false);
    expect(diff.score).toBeLessThan(40);
  });

  it('flags size conflicts when brand matches but explicit weight/volume differs', () => {
    const diffSize = computeProductNameSimilarity('حليب جودة 1L', 'حليب جودة 500ml');
    expect(diffSize.sizeConflict).toBe(true);
  });

  it('finds hollandaids when searching فرماج hollande via searchProductsLocal and smartProductMatching', () => {
    const searchRes = searchProductsLocal(sampleProducts, [], { query: 'فرماج hollande' });
    const ids = searchRes.items.map((it) => it.id);
    expect(ids).toContain('p-1');
    expect(ids).toContain('p-2');
    expect(ids).toContain('p-3');

    const smartMatches = findSimilarExistingProducts({ name: 'فرماج hollande' }, sampleProducts);
    expect(smartMatches.some((m) => m.product.id === 'p-2')).toBe(true);
  });

  it('scans catalog duplicates with findSimilarProductsLocal and ignores unrelated milk brands', () => {
    const res = findSimilarProductsLocal(sampleProducts, [], { min_score: 60 });
    expect(res.total_matches).toBeGreaterThanOrEqual(1);
    const hasHollandePair = res.pairs.some(
      (p) =>
        (p.product_a.id === 'p-1' && p.product_b.id === 'p-2') ||
        (p.product_a.id === 'p-2' && p.product_b.id === 'p-1')
    );
    expect(hasHollandePair).toBe(true);

    const hasMilkFalsePositive = res.pairs.some(
      (p) =>
        (p.product_a.id === 'p-4' && p.product_b.id === 'p-5') ||
        (p.product_a.id === 'p-5' && p.product_b.id === 'p-4')
    );
    expect(hasMilkFalsePositive).toBe(false);
  });

  it('handles offline Darija comparison and catalog scan questions cleanly', () => {
    const parsed = parseSimilarityQuestion('واش كاين تشابه بين فرماج hollande و hollandaids');
    expect(parsed.isSimilarityQuestion).toBe(true);
    expect(parsed.compareA).toBe('فرماج hollande');
    expect(parsed.compareB).toBe('hollandaids');

    const pairAns = answerQuestionOfflineFromAppData(
      'واش كاين تشابه بين فرماج hollande و hollandaids',
      makeSnapshot(sampleProducts)
    );
    expect(pairAns.found).toBe(true);
    expect(pairAns.topic).toBe('product_similarity_pair');
    expect(pairAns.reply).toContain('تشابه قوي');
    expect(pairAns.reply).toContain('hollandaids');

    const scanAns = answerQuestionOfflineFromAppData(
      'جيب ليا السلع المتشابهة',
      makeSnapshot(sampleProducts)
    );
    expect(scanAns.found).toBe(true);
    expect(scanAns.topic).toBe('product_similarity_scan');
    expect(scanAns.reply).toContain('فرماج hollande');
    expect(scanAns.reply).toContain('hollandaids');
  });

  it('executes online read-only find_similar_products tool against local records', async () => {
    const onlinePair = await executeReadOnlyDatabaseTool(
      'find_similar_products',
      { compare_a: 'فرماج hollande', compare_b: 'hollandaids' },
      { products: sampleProducts as unknown as Array<Record<string, unknown>>, categories: [] }
    );
    expect(onlinePair.output.is_similar).toBe(true);
    expect(Number(onlinePair.output.similarity_score)).toBeGreaterThanOrEqual(80);
    expect(onlinePair.summary.tool).toBe('find_similar_products');

    const onlineScan = await executeReadOnlyDatabaseTool(
      'find_similar_products',
      {},
      { products: sampleProducts as unknown as Array<Record<string, unknown>>, categories: [] }
    );
    expect(Number(onlineScan.output.total_matches)).toBeGreaterThanOrEqual(1);
  });
});
