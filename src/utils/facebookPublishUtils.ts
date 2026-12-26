import { Product } from '../types';

export type FacebookPostType =
  | 'new_arrival'
  | 'special_offer'
  | 'back_in_stock'
  | 'expiring_soon';

export interface FacebookPostTypeOption {
  id: FacebookPostType;
  label: string;
  labelEn: string;
}

export const FACEBOOK_POST_TYPE_OPTIONS: FacebookPostTypeOption[] = [
  { id: 'new_arrival', label: 'وصل جديد', labelEn: 'New arrival' },
  { id: 'special_offer', label: 'عرض خاص', labelEn: 'Special offer' },
  { id: 'back_in_stock', label: 'رجع للمخزون', labelEn: 'Back in stock' },
  { id: 'expiring_soon', label: 'قرب تاريخ الصلاحية', labelEn: 'Expiring soon' }
];

export interface FacebookPublishRecord {
  id: string;
  productId: string;
  productName: string;
  postType: FacebookPostType;
  postTypeLabel: string;
  publishedAt: string; // ISO string
}

export const DEFAULT_FACEBOOK_PAGE_URL = 'https://www.facebook.com/share/1SQ6hnXfzT/';
export const DEFAULT_FACEBOOK_PAGE_NAME = 'بقالة صفرو-Kadi pos';

export const FACEBOOK_PUBLISH_HISTORY_KEY = 'kadi_pos_facebook_publish_history_v1';
const MAX_HISTORY_RECORDS = 500;

export function getEffectiveFacebookPageUrl(savedUrl?: string): string {
  const check = validateFacebookPageUrl(savedUrl || '');
  if (check.valid && check.normalized) {
    return check.normalized;
  }
  return DEFAULT_FACEBOOK_PAGE_URL;
}

export function getFacebookPostTypeLabel(postType: FacebookPostType): string {
  const found = FACEBOOK_POST_TYPE_OPTIONS.find((opt) => opt.id === postType);
  return found ? found.label : FACEBOOK_POST_TYPE_OPTIONS[0].label;
}

export function formatFacebookPrice(price: unknown): string {
  const num = Number(price);
  if (!Number.isFinite(num) || num <= 0) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Generates the exact required Stage 1 manual Facebook post template.
 */
export function buildFacebookPostText(
  product: Pick<Product, 'name' | 'price'>,
  postType: FacebookPostType
): string {
  const typeLabel = getFacebookPostTypeLabel(postType);
  const name = String(product.name || '').trim();
  const priceText = formatFacebookPrice(product.price);
  return [
    typeLabel,
    name,
    `الثمن: ${priceText} درهم`,
    'متوفر دابا في المتجر',
    'للطلب راسلنا في واتساب'
  ].join('\n');
}

/**
 * Price is mandatory: empty, NaN, 0, or negative prices block Facebook publishing.
 */
export function hasValidFacebookPublishPrice(product: Pick<Product, 'price'>): boolean {
  if (product.price === null || product.price === undefined) return false;
  const raw = String(product.price).trim();
  if (!raw) return false;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0;
}

/**
 * Checks whether product stock is 0 or below, requiring explicit user confirmation before publishing.
 */
export function isProductZeroStock(product: Pick<Product, 'stock'>): boolean {
  const stock = Number(product.stock ?? 0);
  return !Number.isFinite(stock) || stock <= 0;
}

/**
 * Validates and normalizes a Facebook Page URL saved in Settings.
 */
export function validateFacebookPageUrl(rawUrl: string): {
  valid: boolean;
  normalized: string;
  errorAr?: string;
} {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      errorAr: 'خاص الرابط يبدا بـ https:// أو http://'
    };
  }
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return {
        valid: false,
        normalized: trimmed,
        errorAr: 'الرابط غير صالح. مثال: https://www.facebook.com/yourpage'
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: trimmed,
      errorAr: 'الرابط غير صالح. مثال: https://www.facebook.com/yourpage'
    };
  }
}

export function loadFacebookPublishHistory(): FacebookPublishRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(FACEBOOK_PUBLISH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FacebookPublishRecord =>
        Boolean(item) &&
        typeof item.productId === 'string' &&
        typeof item.productName === 'string' &&
        typeof item.publishedAt === 'string'
    );
  } catch {
    return [];
  }
}

export function recordFacebookPublish(
  product: Pick<Product, 'id' | 'name'>,
  postType: FacebookPostType,
  publishedAtIso?: string
): FacebookPublishRecord {
  const record: FacebookPublishRecord = {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    productId: product.id,
    productName: String(product.name || '').trim(),
    postType,
    postTypeLabel: getFacebookPostTypeLabel(postType),
    publishedAt: publishedAtIso || new Date().toISOString()
  };

  try {
    if (typeof localStorage !== 'undefined') {
      const existing = loadFacebookPublishHistory();
      const next = [record, ...existing].slice(0, MAX_HISTORY_RECORDS);
      localStorage.setItem(FACEBOOK_PUBLISH_HISTORY_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota errors cleanly; never block UI confirmation
  }

  return record;
}

/**
 * Removes all local Facebook publish marks for a given product so the user can unpublish it in the app
 * before deleting the post manually on the Facebook page.
 */
export function removeFacebookPublishForProduct(productId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const existing = loadFacebookPublishHistory();
    const next = existing.filter((item) => item.productId !== productId);
    localStorage.setItem(FACEBOOK_PUBLISH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors cleanly
  }
}

export function buildLatestFacebookPublishMap(
  history?: FacebookPublishRecord[]
): Record<string, FacebookPublishRecord> {
  const records = history || loadFacebookPublishHistory();
  const map: Record<string, FacebookPublishRecord> = {};
  for (const rec of records) {
    const prev = map[rec.productId];
    if (!prev || new Date(rec.publishedAt).getTime() >= new Date(prev.publishedAt).getTime()) {
      map[rec.productId] = rec;
    }
  }
  return map;
}

export function getLatestFacebookPublishForProduct(
  productId: string,
  history?: FacebookPublishRecord[]
): FacebookPublishRecord | null {
  const map = buildLatestFacebookPublishMap(history);
  return map[productId] || null;
}

export function formatFacebookPublishDate(isoString: string, isAr = true): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  try {
    return new Intl.DateTimeFormat(isAr ? 'ar-MA' : 'en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}
