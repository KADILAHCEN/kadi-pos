import { describe, expect, it } from 'vitest';
import { resolveCloudinaryImageUrl } from '../productImages';
import { docToStorefrontProduct } from '../../website/catalogService';
import { sanitizeCloudImageUrl } from '../../../cloudflare/worker.js';

describe('Cloudinary-only image URL resolution', () => {
  it('preserves full https://res.cloudinary.com/ URLs as-is and upgrades http Cloudinary URLs', () => {
    const full = 'https://res.cloudinary.com/jrrehjj6/image/upload/v1798383515/kadi_pos/slot_003/img_1.jpg';
    expect(resolveCloudinaryImageUrl(full)).toBe(full);
    expect(sanitizeCloudImageUrl(full)).toBe(full);

    const httpUrl = 'http://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/item.jpg';
    expect(resolveCloudinaryImageUrl(httpUrl)).toBe(full.replace('v1798383515/kadi_pos/slot_003/img_1.jpg', 'v1/kadi-pos/item.jpg'));
    expect(sanitizeCloudImageUrl(httpUrl)).toBe(full.replace('v1798383515/kadi_pos/slot_003/img_1.jpg', 'v1/kadi-pos/item.jpg'));
  });

  it('builds full Cloudinary URLs when image_url is only a public_id or filename', () => {
    expect(resolveCloudinaryImageUrl('kadi-pos/prod-123.jpg', 'mycloud')).toBe(
      'https://res.cloudinary.com/mycloud/image/upload/kadi-pos/prod-123.jpg'
    );
    expect(resolveCloudinaryImageUrl('kadi_pos/slot_001/img_1.jpg', 'jrrehjj6')).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/kadi_pos/slot_001/img_1.jpg'
    );
    expect(sanitizeCloudImageUrl('kadi-pos/prod-123.jpg', 'mycloud')).toBe(
      'https://res.cloudinary.com/mycloud/image/upload/kadi-pos/prod-123.jpg'
    );
    expect(
      docToStorefrontProduct('p1', {
        id: 'p1',
        name: 'Test Product',
        price: 25,
        image_url: 'kadi-pos/prod-123.jpg'
      }).image_url
    ).toBe('https://res.cloudinary.com/jrrehjj6/image/upload/kadi-pos/prod-123.jpg');
  });

  it('rejects Supabase Storage URLs, local /images paths, blob URLs, and base64 data URLs', () => {
    const blocked = [
      'https://bievmhnziumddtwmmgyz.supabase.co/storage/v1/object/public/products/a.jpg',
      '/images/product.jpg',
      'images/product.jpg',
      '/src/assets/images/grocery_olive_oil_1794130799863.jpg',
      'blob:https://kadi-pos.pages.dev/abc-123',
      'data:image/jpeg;base64,/9j/4AAQ',
      'http://localhost:3000/test.png',
      ''
    ];
    for (const val of blocked) {
      expect(resolveCloudinaryImageUrl(val)).toBe('');
      expect(sanitizeCloudImageUrl(val)).toBe('');
    }
  });
});
