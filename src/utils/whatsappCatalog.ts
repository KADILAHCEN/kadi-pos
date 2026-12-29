import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { Category, Product } from '../types';
import { resolveCategoryNames } from './categoryNames';
import { resolveProductImageUrl } from './productImages';

export const WHATSAPP_CATALOG_ADDED_STORAGE_KEY = 'kadi_whatsapp_catalog_added_v1';

/**
 * Strips spaces, "+", dashes, parentheses, and dots, converts leading "00",
 * and converts Moroccan 10-digit local mobile/landline numbers (05/06/07XXXXXXXX)
 * to international format without "+" or spaces (e.g. "212612345678").
 * Returns "" if empty, contains invalid characters (e.g. letters), or length is outside 8..15 digits.
 */
export function normalizeWhatsAppCatalogPhone(raw?: string | null): string {
  const input = typeof raw === 'string' ? raw.trim() : '';
  if (!input) return '';

  // Remove visual separators only; reject anything else (letters, symbols)
  const stripped = input.replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(stripped)) return '';

  let digits = stripped.startsWith('+') ? stripped.slice(1) : stripped;
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (/^0[567]\d{8}$/.test(digits)) {
    digits = `212${digits.slice(1)}`;
  }

  if (!/^\d{8,15}$/.test(digits)) return '';
  if (digits.startsWith('0')) return '';
  return digits;
}

export function isValidWhatsAppCatalogPhone(raw?: string | null): boolean {
  return normalizeWhatsAppCatalogPhone(raw).length > 0;
}

/**
 * Builds the official WhatsApp Business catalog URL (`https://wa.me/c/<digits>`).
 * Returns "" if the phone number is empty or invalid.
 */
export function buildWhatsAppCatalogUrl(raw?: string | null): string {
  const digits = normalizeWhatsAppCatalogPhone(raw);
  return digits ? `https://wa.me/c/${digits}` : '';
}

export interface WhatsAppCatalogPhoneSavePreparation {
  ok: boolean;
  raw: string;
  normalized: string;
  catalogUrl: string;
  isCleared: boolean;
  error?: string;
}

export function prepareWhatsAppCatalogPhoneForSave(
  raw?: string | null
): WhatsAppCatalogPhoneSavePreparation {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    return {
      ok: true,
      raw: '',
      normalized: '',
      catalogUrl: '',
      isCleared: true
    };
  }

  const normalized = normalizeWhatsAppCatalogPhone(trimmed);
  if (!normalized) {
    return {
      ok: false,
      raw: trimmed,
      normalized: '',
      catalogUrl: '',
      isCleared: false,
      error:
        'صيغة الرقم غير صالحة. أدخل رقماً دولياً بالأرقام فقط دون + أو مسافات (مثال: 2126XXXXXXXX أو 06XXXXXXXX).'
    };
  }

  return {
    ok: true,
    raw: trimmed,
    normalized,
    catalogUrl: `https://wa.me/c/${normalized}`,
    isCleared: false
  };
}

export interface WhatsAppCatalogProductItem {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
  description: string;
  categoryId: string;
}

export interface WhatsAppCatalogCategoryGroup {
  categoryId: string;
  title: string;
  totalCount: number;
  addedCount: number;
  allItemsCount: number;
  items: WhatsAppCatalogProductItem[];
}

export interface WhatsAppCatalogGroupedResult {
  groups: WhatsAppCatalogCategoryGroup[];
  totalPublished: number;
  totalAdded: number;
  visibleCount: number;
}

function normalizeSearchText(value?: string | null): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

export function isProductPublishedForWhatsApp(
  product: Pick<Product, 'id' | 'deleted' | 'published' | 'is_published'>,
  publishedIds?: ReadonlySet<string>
): boolean {
  if (!product || product.deleted) return false;
  if (product.is_published === true || product.published === true) return true;
  if (publishedIds && publishedIds.has(product.id)) return true;
  return false;
}

export function pickProductPrimaryImageUrl(product: Partial<Product>): string {
  return (
    resolveProductImageUrl(product.image_url) ||
    resolveProductImageUrl(product.imageUrl) ||
    resolveProductImageUrl(product.image) ||
    resolveProductImageUrl(product.imageBase64) ||
    resolveProductImageUrl(product.imageProduct) ||
    resolveProductImageUrl(product.image_2) ||
    ''
  );
}

/**
 * Formats a clear Arabic price string without trailing unnecessary decimals.
 */
export function formatSalePriceForCopy(price: number, currencySymbol = 'د.م'): string {
  const num = Number(price);
  const safe = Number.isFinite(num) && num >= 0 ? num : 0;
  const formatted = Number.isInteger(safe) ? String(safe) : safe.toFixed(2).replace(/\.?0+$/, '');
  const unit = (currencySymbol || 'د.م').trim();
  return `${formatted} ${unit}`;
}

/**
 * Builds clipboard text for a single product:
 * Name, then clear sale price, then description if present.
 * Never includes purchase/cost price.
 */
export function formatWhatsAppProductCopyText(
  product: Pick<WhatsAppCatalogProductItem, 'name' | 'price' | 'description'>,
  currencySymbol = 'د.م'
): string {
  const lines = [
    String(product.name || '').trim(),
    `الثمن: ${formatSalePriceForCopy(product.price, currencySymbol)}`
  ];
  const desc = String(product.description || '').trim();
  if (desc) {
    lines.push(desc);
  }
  return lines.filter(Boolean).join('\n');
}

/**
 * Filters published products only, preserves app category order, computes per-category
 * and overall WhatsApp progress counts, and applies optional name search & hide-added filter.
 * Strictly strips cost/costPrice from returned product items.
 */
export function groupPublishedProductsForWhatsApp(
  products: Product[],
  categories: Category[],
  addedIds: ReadonlySet<string>,
  options: {
    search?: string;
    hideAdded?: boolean;
    publishedIds?: ReadonlySet<string>;
  } = {}
): WhatsAppCatalogGroupedResult {
  const query = normalizeSearchText(options.search);
  const hideAdded = Boolean(options.hideAdded);

  const published = (products || []).filter((p) =>
    isProductPublishedForWhatsApp(p, options.publishedIds)
  );

  const categoryOrder = new Map<string, number>();
  (categories || []).forEach((cat, idx) => {
    if (cat && cat.id && cat.id !== 'cat-all') {
      categoryOrder.set(cat.id, idx);
    }
  });

  const bucketMap = new Map<
    string,
    {
      categoryId: string;
      title: string;
      orderIndex: number;
      allItems: WhatsAppCatalogProductItem[];
      visibleItems: WhatsAppCatalogProductItem[];
      addedCount: number;
    }
  >();

  let totalAdded = 0;
  let visibleCount = 0;

  for (const prod of published) {
    const resolvedCat = resolveCategoryNames({
      categoryId: prod.categoryId,
      categories,
      explicitName: prod.categoryName,
      explicitNameFr: prod.categoryNameFr,
      explicitNameEn: prod.categoryNameEn
    });

    const catId = resolvedCat.categoryId || 'general';
    const isAdded = addedIds.has(prod.id);
    if (isAdded) totalAdded += 1;

    const item: WhatsAppCatalogProductItem = {
      id: prod.id,
      name: String(prod.name || '').trim(),
      price: Number.isFinite(Number(prod.price)) ? Number(prod.price) : 0,
      imageUrl: pickProductPrimaryImageUrl(prod),
      description: String(prod.description || '').trim(),
      categoryId: catId
    };

    let bucket = bucketMap.get(catId);
    if (!bucket) {
      bucket = {
        categoryId: catId,
        title: resolvedCat.categoryName || 'أخرى',
        orderIndex: categoryOrder.has(catId) ? (categoryOrder.get(catId) as number) : Number.MAX_SAFE_INTEGER,
        allItems: [],
        visibleItems: [],
        addedCount: 0
      };
      bucketMap.set(catId, bucket);
    }

    bucket.allItems.push(item);
    if (isAdded) bucket.addedCount += 1;

    const matchesSearch = !query || normalizeSearchText(item.name).includes(query);
    const matchesHideAdded = !hideAdded || !isAdded;
    if (matchesSearch && matchesHideAdded) {
      bucket.visibleItems.push(item);
      visibleCount += 1;
    }
  }

  const groups: WhatsAppCatalogCategoryGroup[] = Array.from(bucketMap.values())
    .sort((a, b) => {
      if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
      return a.title.localeCompare(b.title, 'ar');
    })
    .filter((bucket) => bucket.visibleItems.length > 0)
    .map((bucket) => ({
      categoryId: bucket.categoryId,
      title: bucket.title,
      totalCount: bucket.allItems.length,
      addedCount: bucket.addedCount,
      allItemsCount: bucket.allItems.length,
      items: bucket.visibleItems
    }));

  return {
    groups,
    totalPublished: published.length,
    totalAdded,
    visibleCount
  };
}

export function loadWhatsAppAddedIds(storage?: Pick<Storage, 'getItem'>): Set<string> {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return new Set<string>();
    const raw = store.getItem(WHATSAPP_CATALOG_ADDED_STORAGE_KEY);
    if (!raw) return new Set<string>();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<string>();
    return new Set(parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0));
  } catch {
    return new Set<string>();
  }
}

export function saveWhatsAppAddedIds(
  ids: ReadonlySet<string>,
  storage?: Pick<Storage, 'setItem'>
): void {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(WHATSAPP_CATALOG_ADDED_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleWhatsAppAddedId(
  current: ReadonlySet<string>,
  productId: string,
  storage?: Pick<Storage, 'setItem'>
): Set<string> {
  const next = new Set(current);
  if (next.has(productId)) {
    next.delete(productId);
  } else {
    next.add(productId);
  }
  saveWhatsAppAddedIds(next, storage);
  return next;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  const value = String(text || '');
  if (!value) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }

  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export type SaveOrShareImageResult =
  | { ok: true; method: 'capacitor_share' | 'web_share' | 'download'; message: string }
  | { ok: false; cancelled?: boolean; message: string };

function sanitizeImageFilename(name: string, ext: string): string {
  const cleaned = String(name || 'product')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60);
  return `${cleaned || 'product'}.${ext}`;
}

function extensionFromMime(mime: string): string {
  const lower = (mime || '').toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  return 'jpg';
}

function blobToBase64Payload(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read image'));
    reader.readAsDataURL(blob);
  });
}

function isNativeCapacitor(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

export async function saveOrShareProductImageToDevice(params: {
  imageUrl: string;
  productName: string;
}): Promise<SaveOrShareImageResult> {
  const src = String(params.imageUrl || '').trim();
  if (!src) {
    return { ok: false, message: 'هاد المنتج ما عندوش صورة حالياً.' };
  }

  let blob: Blob;
  try {
    const res = await fetch(src, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    blob = await res.blob();
  } catch {
    return {
      ok: false,
      message: 'تعذر تحميل الصورة بسبب الحماية أو الاتصال. جرّب فتحها أو حفظها يدوياً.'
    };
  }

  const mime = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
  const ext = extensionFromMime(mime);
  const filename = sanitizeImageFilename(params.productName, ext);

  if (isNativeCapacitor()) {
    try {
      const base64Data = await blobToBase64Payload(blob);
      const path = `whatsapp_catalog/${Date.now()}_${filename}`;
      let uri = '';
      try {
        const writeRes = await Filesystem.writeFile({
          path,
          data: base64Data,
          directory: Directory.Cache,
          recursive: true
        });
        uri = writeRes.uri || '';
      } catch {
        const fallbackRes = await Filesystem.writeFile({
          path,
          data: base64Data,
          directory: Directory.Documents,
          recursive: true
        });
        uri = fallbackRes.uri || '';
      }
      if (uri) {
        await Share.share({
          title: params.productName,
          url: uri,
          dialogTitle: 'حفظ أو مشاركة صورة المنتج'
        });
      }
      return {
        ok: true,
        method: 'capacitor_share',
        message: 'تم تجهيز الصورة للحفظ أو المشاركة.'
      };
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err || '');
      if (/cancel|abort|dismiss/i.test(raw)) {
        return { ok: false, cancelled: true, message: 'تم إلغاء المشاركة.' };
      }
      return { ok: false, message: 'تعذر حفظ الصورة في الهاتف.' };
    }
  }

  // Mobile web share with image File if supported
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    try {
      const file = new File([blob], filename, { type: mime });
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
      if (canShareFiles) {
        await navigator.share({
          title: params.productName,
          files: [file]
        });
        return {
          ok: true,
          method: 'web_share',
          message: 'تمت مشاركة الصورة.'
        };
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err || '');
      if (/cancel|abort|dismiss/i.test(raw)) {
        return { ok: false, cancelled: true, message: 'تم إلغاء المشاركة.' };
      }
      // fall through to download
    }
  }

  // Browser download fallback (never uses window.open/alert)
  try {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      try {
        link.parentNode?.removeChild(link);
      } catch {
        // ignore
      }
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    }, 2500);
    return {
      ok: true,
      method: 'download',
      message: 'تم حفظ الصورة في الجهاز.'
    };
  } catch {
    return { ok: false, message: 'تعذر حفظ الصورة.' };
  }
}

export async function shareWhatsAppCatalogLink(params: {
  url: string;
  storeName?: string;
}): Promise<{ ok: boolean; method: 'capacitor_share' | 'web_share' | 'clipboard'; message: string }> {
  const url = String(params.url || '').trim();
  if (!url) {
    return { ok: false, method: 'clipboard', message: 'أضف رقم واتساب المحل من الإعدادات أولاً.' };
  }
  const title = params.storeName ? `كتالوج ${params.storeName} على واتساب` : 'كتالوج واتساب';

  if (isNativeCapacitor()) {
    try {
      await Share.share({
        title,
        text: title,
        url,
        dialogTitle: 'مشاركة رابط كتالوج واتساب'
      });
      return { ok: true, method: 'capacitor_share', message: 'تم فتح نافذة المشاركة.' };
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err || '');
      if (/cancel|abort|dismiss/i.test(raw)) {
        return { ok: false, method: 'capacitor_share', message: 'تم إلغاء المشاركة.' };
      }
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text: title, url });
      return { ok: true, method: 'web_share', message: 'تمت مشاركة رابط الكتالوج.' };
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err || '');
      if (/cancel|abort|dismiss/i.test(raw)) {
        return { ok: false, method: 'web_share', message: 'تم إلغاء المشاركة.' };
      }
    }
  }

  const copied = await copyTextToClipboard(url);
  return {
    ok: copied,
    method: 'clipboard',
    message: copied ? 'تم نسخ رابط كتالوج واتساب.' : 'تعذر نسخ الرابط.'
  };
}
