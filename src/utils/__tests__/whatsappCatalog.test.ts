import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppCatalogUrl,
  isValidWhatsAppCatalogPhone,
  normalizeWhatsAppCatalogPhone,
  prepareWhatsAppCatalogPhoneForSave
} from '../whatsappCatalog';

describe('whatsappCatalog phone validation and URL building', () => {
  it('normalizes international numbers without + or spaces', () => {
    expect(normalizeWhatsAppCatalogPhone('+212 6 12-34-56-78')).toBe('212612345678');
    expect(normalizeWhatsAppCatalogPhone('00212612345678')).toBe('212612345678');
    expect(normalizeWhatsAppCatalogPhone('0612345678')).toBe('212612345678');
    expect(normalizeWhatsAppCatalogPhone('(212) 712.345.678')).toBe('212712345678');
  });

  it('rejects empty and invalid numbers', () => {
    expect(normalizeWhatsAppCatalogPhone('')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('   ')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('12345')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('2126abc45678')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('0123456789')).toBe('');
    expect(normalizeWhatsAppCatalogPhone('1234567890123456')).toBe('');
    expect(isValidWhatsAppCatalogPhone('abc')).toBe(false);
    expect(isValidWhatsAppCatalogPhone('212612345678')).toBe(true);
  });

  it('returns empty URL when phone is empty or invalid and wa.me/c link when valid', () => {
    expect(buildWhatsAppCatalogUrl('')).toBe('');
    expect(buildWhatsAppCatalogUrl('invalid')).toBe('');
    expect(buildWhatsAppCatalogUrl('+212 612 345 678')).toBe('https://wa.me/c/212612345678');
    expect(buildWhatsAppCatalogUrl('0612345678')).toBe('https://wa.me/c/212612345678');
  });

  it('prepares phone edits safely for saving and clearing', () => {
    expect(prepareWhatsAppCatalogPhoneForSave('  0612-34-56-78 ')).toEqual({
      ok: true,
      raw: '0612-34-56-78',
      normalized: '212612345678',
      catalogUrl: 'https://wa.me/c/212612345678',
      isCleared: false
    });

    expect(prepareWhatsAppCatalogPhoneForSave('   ')).toEqual({
      ok: true,
      raw: '',
      normalized: '',
      catalogUrl: '',
      isCleared: true
    });

    const invalid = prepareWhatsAppCatalogPhoneForSave('abc-123');
    expect(invalid.ok).toBe(false);
    expect(invalid.normalized).toBe('');
    expect(invalid.error).toBeTruthy();
  });
});
