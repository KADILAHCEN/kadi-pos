import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_FACEBOOK_PAGE_NAME,
  DEFAULT_FACEBOOK_PAGE_URL,
  FACEBOOK_POST_TYPE_OPTIONS,
  FACEBOOK_PUBLISH_HISTORY_KEY,
  buildFacebookPostText,
  buildLatestFacebookPublishMap,
  getEffectiveFacebookPageUrl,
  getLatestFacebookPublishForProduct,
  hasValidFacebookPublishPrice,
  isProductZeroStock,
  loadFacebookPublishHistory,
  recordFacebookPublish,
  removeFacebookPublishForProduct,
  validateFacebookPageUrl
} from '../facebookPublishUtils';

describe('facebookPublishUtils (Stage 1 manual Facebook publishing)', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => {
        store.clear();
      }
    });
  });

  it('generates the exact required Arabic template for all 4 post types', () => {
    const product = { name: 'حليب سنطرال 1 لتر', price: 10.5 };

    expect(FACEBOOK_POST_TYPE_OPTIONS.map((o) => o.label)).toEqual([
      'وصل جديد',
      'عرض خاص',
      'رجع للمخزون',
      'قرب تاريخ الصلاحية'
    ]);

    expect(buildFacebookPostText(product, 'new_arrival')).toBe(
      [
        'وصل جديد',
        'حليب سنطرال 1 لتر',
        'الثمن: 10.5 درهم',
        'متوفر دابا في المتجر',
        'للطلب راسلنا في واتساب'
      ].join('\n')
    );

    expect(buildFacebookPostText({ name: 'زيت لوسيور', price: 22 }, 'special_offer')).toBe(
      [
        'عرض خاص',
        'زيت لوسيور',
        'الثمن: 22 درهم',
        'متوفر دابا في المتجر',
        'للطلب راسلنا في واتساب'
      ].join('\n')
    );

    expect(buildFacebookPostText({ name: 'قهوة سمار', price: 15 }, 'back_in_stock')).toContain(
      'رجع للمخزون\nقهوة سمار\nالثمن: 15 درهم'
    );

    expect(buildFacebookPostText({ name: 'ياغورت', price: 3 }, 'expiring_soon')).toContain(
      'قرب تاريخ الصلاحية\nياغورت\nالثمن: 3 درهم'
    );
  });

  it('blocks empty, zero, negative, and NaN prices', () => {
    expect(hasValidFacebookPublishPrice({ price: 0 })).toBe(false);
    expect(hasValidFacebookPublishPrice({ price: -5 })).toBe(false);
    expect(hasValidFacebookPublishPrice({ price: Number.NaN })).toBe(false);
    expect(hasValidFacebookPublishPrice({ price: '' as unknown as number })).toBe(false);
    expect(hasValidFacebookPublishPrice({ price: undefined as unknown as number })).toBe(false);
    expect(hasValidFacebookPublishPrice({ price: 0.5 })).toBe(true);
    expect(hasValidFacebookPublishPrice({ price: 120 })).toBe(true);
  });

  it('detects zero or negative stock accurately', () => {
    expect(isProductZeroStock({ stock: 0 })).toBe(true);
    expect(isProductZeroStock({ stock: -2 })).toBe(true);
    expect(isProductZeroStock({ stock: 1 })).toBe(false);
    expect(isProductZeroStock({ stock: 50 })).toBe(false);
  });

  it('validates Facebook Page URLs cleanly', () => {
    expect(validateFacebookPageUrl('')).toEqual({ valid: true, normalized: '' });
    expect(validateFacebookPageUrl('https://www.facebook.com/kadishop').valid).toBe(true);
    expect(validateFacebookPageUrl('http://facebook.com/kadishop').valid).toBe(true);
    expect(validateFacebookPageUrl('facebook.com/kadishop').valid).toBe(false);
    expect(validateFacebookPageUrl('not a url').valid).toBe(false);
    expect(validateFacebookPageUrl('https://localhost').valid).toBe(false);
  });

  it('saves and retrieves local Facebook publish history to prevent accidental reposts', () => {
    expect(loadFacebookPublishHistory()).toEqual([]);

    const rec1 = recordFacebookPublish(
      { id: 'p-1', name: 'حليب سنطرال' },
      'new_arrival',
      '2026-12-20T10:00:00.000Z'
    );
    const rec2 = recordFacebookPublish(
      { id: 'p-1', name: 'حليب سنطرال' },
      'special_offer',
      '2026-12-25T15:30:00.000Z'
    );
    recordFacebookPublish(
      { id: 'p-2', name: 'سكر 2 كلغ' },
      'back_in_stock',
      '2026-12-22T09:00:00.000Z'
    );

    const all = loadFacebookPublishHistory();
    expect(all).toHaveLength(3);
    expect(localStorage.getItem(FACEBOOK_PUBLISH_HISTORY_KEY)).toBeTruthy();

    const latestP1 = getLatestFacebookPublishForProduct('p-1');
    expect(latestP1?.id).toBe(rec2.id);
    expect(latestP1?.postTypeLabel).toBe('عرض خاص');
    expect(latestP1?.publishedAt).toBe('2026-12-25T15:30:00.000Z');
    expect(latestP1?.id).not.toBe(rec1.id);

    const map = buildLatestFacebookPublishMap();
    expect(Object.keys(map).sort()).toEqual(['p-1', 'p-2']);
    expect(getLatestFacebookPublishForProduct('missing')).toBeNull();
  });

  it('uses the requested default Facebook page URL and removes published marks cleanly', () => {
    expect(DEFAULT_FACEBOOK_PAGE_URL).toBe('https://www.facebook.com/share/1SQ6hnXfzT/');
    expect(DEFAULT_FACEBOOK_PAGE_NAME).toBe('بقالة صفرو-Kadi pos');
    expect(getEffectiveFacebookPageUrl('')).toBe('https://www.facebook.com/share/1SQ6hnXfzT/');
    expect(getEffectiveFacebookPageUrl('invalid')).toBe('https://www.facebook.com/share/1SQ6hnXfzT/');
    expect(getEffectiveFacebookPageUrl('https://www.facebook.com/other')).toBe(
      'https://www.facebook.com/other'
    );

    recordFacebookPublish({ id: 'p-10', name: 'أتاي سلطان' }, 'new_arrival');
    recordFacebookPublish({ id: 'p-11', name: 'زيت زيتون' }, 'special_offer');
    expect(getLatestFacebookPublishForProduct('p-10')).not.toBeNull();

    removeFacebookPublishForProduct('p-10');
    expect(getLatestFacebookPublishForProduct('p-10')).toBeNull();
    expect(getLatestFacebookPublishForProduct('p-11')).not.toBeNull();
  });
});
