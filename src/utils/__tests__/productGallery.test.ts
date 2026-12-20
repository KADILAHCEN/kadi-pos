import { describe, expect, it } from 'vitest';
import { getProductGallerySlides } from '../productImages';
import { sanitizeCloudinaryPublicId } from '../cloudinaryUpload';
import { validateProductPayload } from '../criticalValidation';
import { mapProductToSupabaseRow, mapSupabaseRowToProduct } from '../supabaseSync';
import { docToStorefrontProduct } from '../../website/catalogService';
import type { Product } from '../../types';

describe('Multi-Photo Product Gallery (Box, Product Alone, Usage/Worn)', () => {
  it('extracts all 3 ordered gallery slides with Arabic/French slot labels', () => {
    const slides = getProductGallerySlides({
      image_url: 'https://res.cloudinary.com/demo/image/upload/v1/box.jpg',
      imageProduct: 'https://res.cloudinary.com/demo/image/upload/v1/product.jpg',
      imageUsage: 'https://res.cloudinary.com/demo/image/upload/v1/usage.jpg'
    });

    expect(slides).toHaveLength(3);
    expect(slides.map((s) => s.role)).toEqual(['box', 'product', 'usage']);
    expect(slides[0].labelAr).toBe('العلبة');
    expect(slides[1].labelAr).toBe('المنتج بوحدو');
    expect(slides[2].labelAr).toBe('طريقة الاستعمال / اللبس');
  });

  it('supports legacy single-photo products and preserves snake_case aliases (image_2 / image_3)', () => {
    const singleSlide = getProductGallerySlides({
      image: 'https://res.cloudinary.com/demo/image/upload/v1/only-box.jpg'
    });
    expect(singleSlide).toHaveLength(1);
    expect(singleSlide[0].role).toBe('box');

    const snakeSlides = getProductGallerySlides({
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/1.jpg',
      image_2: 'https://res.cloudinary.com/demo/image/upload/v1/2.jpg',
      image_3: 'https://res.cloudinary.com/demo/image/upload/v1/3.jpg'
    });
    expect(snakeSlides.map((s) => s.url)).toEqual([
      'https://res.cloudinary.com/demo/image/upload/v1/1.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/2.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/3.jpg'
    ]);
  });

  it('deduplicates identical URLs across slots and strips legacy built-in asset paths', () => {
    const slides = getProductGallerySlides({
      image_url: 'https://res.cloudinary.com/demo/image/upload/v1/shared.jpg',
      imageProduct: 'https://res.cloudinary.com/demo/image/upload/v1/shared.jpg',
      imageUsage: 'src/assets/images/grocery_olive_oil_123.jpg'
    });

    expect(slides).toHaveLength(1);
    expect(slides[0].url).toBe('https://res.cloudinary.com/demo/image/upload/v1/shared.jpg');
  });

  it('generates distinct Cloudinary public_ids per slotSuffix so slot 2 and slot 3 never overwrite slot 1', () => {
    const boxId = sanitizeCloudinaryPublicId('6281234567890', 'prod-1', 'box');
    const productId = sanitizeCloudinaryPublicId('6281234567890', 'prod-1', 'product');
    const usageId = sanitizeCloudinaryPublicId('6281234567890', 'prod-1', 'usage');

    expect(boxId).toMatch(/^6281234567890-\d{8}-\d{4}$/);
    expect(productId).toMatch(/^6281234567890-product-\d{8}-\d{4}$/);
    expect(usageId).toMatch(/^6281234567890-usage-\d{8}-\d{4}$/);
    expect(new Set([boxId, productId, usageId]).size).toBe(3);
  });

  it('validates imageProduct and imageUsage in validateProductPayload and rejects unsafe URLs', () => {
    const valid = validateProductPayload({
      name: 'زيت أركان أصلي',
      price: 120,
      costPrice: 80,
      stock: 15,
      unitType: 'piece',
      image: 'https://res.cloudinary.com/demo/image/upload/v1/box.jpg',
      imageProduct: 'https://res.cloudinary.com/demo/image/upload/v1/alone.jpg',
      imageUsage: 'https://res.cloudinary.com/demo/image/upload/v1/worn.jpg'
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.sanitized.imageProduct).toBe('https://res.cloudinary.com/demo/image/upload/v1/alone.jpg');
      expect(valid.sanitized.imageUsage).toBe('https://res.cloudinary.com/demo/image/upload/v1/worn.jpg');
    }

    const unsafeProductImg = validateProductPayload({
      name: 'منتج اختبار',
      price: 50,
      costPrice: 30,
      stock: 5,
      unitType: 'piece',
      imageProduct: 'javascript:alert(1)'
    });
    expect(unsafeProductImg.ok).toBe(false);

    const unsafeUsageImg = validateProductPayload({
      name: 'منتج اختبار',
      price: 50,
      costPrice: 30,
      stock: 5,
      unitType: 'piece',
      imageUsage: 'data:image/svg+xml;base64,PHN2Zz4='
    });
    expect(unsafeUsageImg.ok).toBe(false);
  });

  it('round-trips image_2 / image_3 across Supabase sync mappers and Storefront documents', () => {
    const sampleProduct: Product = {
      id: 'prod-gallery-1',
      name: 'ساعة يدوية',
      nameEn: 'Classic Watch',
      sku: 'SKU-1',
      barcode: '6289998887776',
      categoryId: 'accessories',
      price: 350,
      costPrice: 200,
      stock: 10,
      lowStockThreshold: 2,
      unitType: 'piece',
      image: 'https://res.cloudinary.com/demo/image/upload/v1/watch-box.jpg',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/watch-box.jpg',
      image_url: 'https://res.cloudinary.com/demo/image/upload/v1/watch-box.jpg',
      imageProduct: 'https://res.cloudinary.com/demo/image/upload/v1/watch-alone.jpg',
      image_2: 'https://res.cloudinary.com/demo/image/upload/v1/watch-alone.jpg',
      imageUsage: 'https://res.cloudinary.com/demo/image/upload/v1/watch-wrist.jpg',
      image_3: 'https://res.cloudinary.com/demo/image/upload/v1/watch-wrist.jpg'
    };

    const row = mapProductToSupabaseRow(sampleProduct);
    expect(row.image_url).toBe('https://res.cloudinary.com/demo/image/upload/v1/watch-box.jpg');
    expect(row.image_2).toBe('https://res.cloudinary.com/demo/image/upload/v1/watch-alone.jpg');
    expect(row.image_3).toBe('https://res.cloudinary.com/demo/image/upload/v1/watch-wrist.jpg');

    const { product: roundTripped } = mapSupabaseRowToProduct({
      ...row,
      updated_at: '2026-12-20T12:00:00.000Z'
    });
    expect(roundTripped?.imageProduct).toBe('https://res.cloudinary.com/demo/image/upload/v1/watch-alone.jpg');
    expect(roundTripped?.image_2).toBe('https://res.cloudinary.com/demo/image/upload/v1/watch-alone.jpg');
    expect(roundTripped?.imageUsage).toBe('https://res.cloudinary.com/demo/image/upload/v1/watch-wrist.jpg');
    expect(roundTripped?.image_3).toBe('https://res.cloudinary.com/demo/image/upload/v1/watch-wrist.jpg');

    const storefront = docToStorefrontProduct('prod-gallery-1', {
      name: 'ساعة يدوية',
      price: 350,
      stock: 10,
      categoryId: 'accessories',
      unitType: 'piece',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/watch-box.jpg',
      imageProduct: 'https://res.cloudinary.com/demo/image/upload/v1/watch-alone.jpg',
      imageUsage: 'https://res.cloudinary.com/demo/image/upload/v1/watch-wrist.jpg'
    });
    expect(storefront.imageProduct).toBe('https://res.cloudinary.com/demo/image/upload/v1/watch-alone.jpg');
    expect(storefront.imageUsage).toBe('https://res.cloudinary.com/demo/image/upload/v1/watch-wrist.jpg');
  });
});
