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
