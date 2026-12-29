import type { Category, Product } from '../types';
import {
  extractSearchQueryKeywords,
  normalizeArabicSearchText,
  parseOfflineProductQuery,
  searchProductsLocal,
  type LocalSearchProductsArgs,
  type LocalSearchProductsResult
} from './localSearchTools';

export type MissingProductField = 'costPrice' | 'price' | 'barcode' | 'stock' | 'image';

export function parseFlexibleDecimalInput(raw: string): number {
  const cleaned = String(raw || '')
    .trim()
    .replace(/,/g, '.')
    .replace(/[^\d.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return 0;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function hasAnyProductImage(product?: Partial<Product> | null): boolean {
  if (!product) return false;
  const candidates = [
    product.image,
    product.image_url,
    product.imageUrl,
    product.imageProduct,
    product.image_2,
    product.imageUsage,
    product.image_3
  ];
  for (const raw of candidates) {
    if (typeof raw === 'string') {
      const s = raw.trim();
      if (s && s !== 'null' && s !== 'undefined') return true;
    }
  }
  if (Array.isArray(product.additionalImages)) {
    return product.additionalImages.some(
      (u) => typeof u === 'string' && u.trim() !== '' && u.trim() !== 'null' && u.trim() !== 'undefined'
    );
  }
  return false;
}

export function getPrimaryProductImageSrc(product?: Partial<Product> | null): string {
  if (!product) return '';
  const candidates = [
    product.image,
    product.image_url,
    product.imageUrl,
    product.imageProduct,
    product.image_2,
    product.imageUsage,
    product.image_3
  ];
  for (const raw of candidates) {
    if (typeof raw === 'string') {
      const s = raw.trim();
      if (s && s !== 'null' && s !== 'undefined') return s;
    }
  }
  return '';
}

export function detectProductMissingFields(product?: Partial<Product> | null): MissingProductField[] {
  if (!product) return [];
  const missing: MissingProductField[] = [];
  if (product.costPrice === undefined || product.costPrice === null || Number(product.costPrice) <= 0) {
    missing.push('costPrice');
  }
  if (!String(product.barcode || '').trim()) {
    missing.push('barcode');
  }
  if (Number(product.stock ?? 0) <= 0) {
    missing.push('stock');
  }
  if (!hasAnyProductImage(product)) {
    missing.push('image');
  }
  if (product.price === undefined || product.price === null || Number(product.price) <= 0) {
    missing.push('price');
  }
  return missing;
}

export function detectMissingFieldsForQuery(
  args?: Record<string, unknown> | null,
  question?: string
): MissingProductField[] {
  const fields: MissingProductField[] = [];
  const push = (f: MissingProductField) => {
    if (!fields.includes(f)) fields.push(f);
  };

  if (args) {
    if (args.missing_cost === true) push('costPrice');
    if (args.missing_barcode === true) push('barcode');
    if (args.zero_stock === true || args.low_stock === true) push('stock');
    if (args.missing_image === true) push('image');
    if (args.missing_price === true) push('price');
  }

  if (question) {
    const parsed = parseOfflineProductQuery(question);
    if (parsed.args.missing_cost) push('costPrice');
    if (parsed.args.missing_barcode) push('barcode');
    if (parsed.args.zero_stock || parsed.args.low_stock) push('stock');
    if (parsed.args.missing_image) push('image');
    if (parsed.args.missing_price) push('price');
  }

  return fields;
}

export function findDuplicateBarcodeProduct(
  products: Product[],
  barcode: string,
  excludeProductId: string
): Product | null {
  const clean = String(barcode || '').trim().toLowerCase();
  if (!clean) return null;
  const hit = (products || []).find(
    (p) =>
      p &&
      !p.deleted &&
      p.id !== excludeProductId &&
      typeof p.barcode === 'string' &&
      p.barcode.trim().toLowerCase() === clean
  );
  return hit || null;
}

export function findProductsByScannedBarcode(products: Product[], scannedCode: string): Product[] {
  const clean = String(scannedCode || '').trim().toLowerCase();
  if (!clean) return [];
  const active = (products || []).filter((p) => p && !p.deleted);
  const exact = active.filter(
    (p) =>
      String(p.barcode || '').trim().toLowerCase() === clean ||
      String(p.sku || '').trim().toLowerCase() === clean
  );
  if (exact.length > 0) return exact;
  return active.filter((p) =>
    String(p.barcode || '').trim().toLowerCase().includes(clean)
  );
}

export function buildAssistantEditConfirmationMessage(
  before: Product,
  patch: Partial<Product>,
  currencySymbol = 'د.م'
): string {
  const sym = (currencySymbol || 'د.م').trim();
  const displayName = String(patch.name ?? before.name ?? '').trim() || 'المنتوج';
  const changes: string[] = [];

  if (typeof patch.name === 'string' && patch.name.trim() && patch.name.trim() !== before.name.trim()) {
    changes.push(`الاسم ولى ${patch.name.trim()}`);
  }
  if (
    patch.costPrice !== undefined &&
    Number(patch.costPrice) !== Number(before.costPrice ?? 0)
  ) {
    changes.push(`ثمن الشراء ولى ${Number(patch.costPrice)} ${sym}`);
  }
  if (patch.price !== undefined && Number(patch.price) !== Number(before.price ?? 0)) {
    changes.push(`ثمن البيع ولى ${Number(patch.price)} ${sym}`);
  }
  if (patch.stock !== undefined && Number(patch.stock) !== Number(before.stock ?? 0)) {
    changes.push(`الكمية ولات ${Number(patch.stock)}`);
  }
  if (
    patch.barcode !== undefined &&
    String(patch.barcode || '').trim() !== String(before.barcode || '').trim()
  ) {
    const b = String(patch.barcode || '').trim();
    changes.push(b ? `الباركود ولى ${b}` : 'الباركود تمسح');
  }
  if (
    Object.prototype.hasOwnProperty.call(patch, 'image') &&
    String(patch.image || '').trim() !== String(before.image || '').trim()
  ) {
    changes.push(String(patch.image || '').trim() ? 'الصورة تحفظات' : 'الصورة تحذفات');
  }
  if (patch.categoryId !== undefined && patch.categoryId !== before.categoryId) {
    const catLabel = patch.categoryName || patch.categoryId;
    changes.push(`الصنف ولى ${catLabel}`);
  }
  if (
    patch.is_published !== undefined &&
    Boolean(patch.is_published) !== Boolean(before.is_published ?? before.published ?? false)
  ) {
    changes.push(patch.is_published ? 'تفعيل النشر فالموقع' : 'إيقاف النشر فالموقع');
  }

  if (changes.length === 0) {
    return `${displayName}: تم الحفظ والمزامنة بلا تغيير جديد.`;
  }

  return `${displayName}: ${changes.join(' · ')}`;
}

export function filterVisibleControlShortcuts<T extends { count?: number; isService?: boolean }>(
  items: T[]
): T[] {
  return (items || []).filter((item) => {
    if (item.isService) return true;
    return typeof item.count === 'number' && item.count > 0;
  });
}

export function resolveEditableProductIdsForQuery(params: {
  products: Product[];
  categories: Category[];
  question: string;
  offlineTopic?: string;
  offlineLocalSearchResult?: LocalSearchProductsResult;
  toolsUsed?: Array<{ tool: string; args?: Record<string, unknown> }>;
}): {
  productIds: string[];
  highlightFields: MissingProductField[];
  criteriaLabelsAr: string[];
} {
  const { products, categories, question, offlineTopic, offlineLocalSearchResult, toolsUsed } = params;

  const toolSearch = (toolsUsed || []).find(
    (t) => t.tool === 'search_products' && t.args && Object.keys(t.args).length > 0
  );
  const parsedOffline = parseOfflineProductQuery(question);

  let searchArgs: LocalSearchProductsArgs | null = null;
  if (toolSearch?.args) {
    searchArgs = { ...(toolSearch.args as LocalSearchProductsArgs), limit: 5000 };
  } else if (parsedOffline.isExplicitFilter) {
    searchArgs = { ...parsedOffline.args, limit: 5000 };
  } else if (
    offlineLocalSearchResult &&
    offlineLocalSearchResult.criteria_used &&
    Object.keys(offlineLocalSearchResult.criteria_used).length > 0
  ) {
    searchArgs = { ...(offlineLocalSearchResult.criteria_used as LocalSearchProductsArgs), limit: 5000 };
  } else if (
    offlineTopic === 'product_lookup' ||
    offlineTopic === 'product_filter_search' ||
    offlineTopic === 'product_barcode' ||
    offlineTopic === 'product_local_fallback_match'
  ) {
    const keywords = extractSearchQueryKeywords(question) || question;
    if (keywords.trim()) {
      searchArgs = { query: keywords.trim(), limit: 5000 };
    }
  }

  // Handle direct product name mention even if Gemini answered directly without toolsUsed
  if (!searchArgs && question) {
    const qNorm = normalizeArabicSearchText(question);
    const active = (products || []).filter((p) => p && !p.deleted);
    const directHits = active.filter((p) => {
      const pn = normalizeArabicSearchText(p.name);
      const pe = normalizeArabicSearchText(p.nameEn || '');
      return (pn.length >= 3 && qNorm.includes(pn)) || (pe.length >= 3 && qNorm.includes(pe));
    });
    if (directHits.length > 0) {
      return {
        productIds: directHits.map((p) => p.id),
        highlightFields: detectMissingFieldsForQuery(null, question),
        criteriaLabelsAr: []
      };
    }
  }

  if (!searchArgs) {
    return { productIds: [], highlightFields: [], criteriaLabelsAr: [] };
  }

  if (
    offlineLocalSearchResult &&
    Array.isArray(offlineLocalSearchResult.items) &&
    offlineLocalSearchResult.items.length >= offlineLocalSearchResult.total_matched &&
    offlineLocalSearchResult.items.length > 0
  ) {
    return {
      productIds: offlineLocalSearchResult.items.map((item) => item.id),
      highlightFields: detectMissingFieldsForQuery(searchArgs as Record<string, unknown>, question),
      criteriaLabelsAr: offlineLocalSearchResult.criteria_labels_ar
    };
  }

  const fullResult = searchProductsLocal(
    products as Array<Partial<Product> & Record<string, unknown>>,
    categories as Array<Partial<Category> & Record<string, unknown>>,
    searchArgs,
    { defaultLimit: 5000, maxLimit: 5000 }
  );

  return {
    productIds: fullResult.items.map((item) => item.id),
    highlightFields: detectMissingFieldsForQuery(searchArgs as Record<string, unknown>, question),
    criteriaLabelsAr: fullResult.criteria_labels_ar
  };
}
