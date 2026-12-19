/**
 * Multilingual Search & Normalization Engine for Kadi POS
 * Supports seamless searching across:
 * - Arabic (with/without hamza, taa marbouta/haa, yaa/alef maqsoura, tashkeel, tatweel, and "ال" prefix)
 * - French / Spanish (with/without accents: é, è, ê, à, â, ç, ï, ô, etc.)
 * - English & Numbers (Arabic-Indic ٠-٩ and standard 0-9 digits)
 * - Product Name, English Name, Barcode & SKU
 */

/**
 * Normalizes any text string for flexible, robust multilingual search.
 * Handles Arabic diacritics, character variants, Eastern digits, and Latin accents.
 */
export function normalizeSearchText(text?: string | null): string {
  if (!text) return '';

  return (
    String(text)
      // Strip leading/trailing whitespace early
      .trim()
      // Normalize Unicode decomposition (splits accented characters like é -> e + accent)
      .normalize('NFD')
      // Remove Latin accent diacritical marks (\u0300-\u036f)
      .replace(/[\u0300-\u036f]/g, '')
      // Remove all Arabic Tashkeel / Harakat / Quranic annotation marks
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g, '')
      // Remove Arabic Tatweel / Kashida (ـ)
      .replace(/\u0640/g, '')
      // Normalize Arabic Alef variants (أ, إ, آ, ٱ) -> ا
      .replace(/[أإآٱ]/g, 'ا')
      // Normalize Arabic Taa Marbouta (ة) -> ه
      .replace(/ة/g, 'ه')
      // Normalize Arabic Yaa variants (ى, ئ, Persian ی) -> ي
      .replace(/[ىئی]/g, 'ي')
      // Normalize Arabic Waw with Hamza (ؤ) -> و
      .replace(/ؤ/g, 'و')
      // Normalize Arabic-Indic Digits (٠-٩) -> standard 0-9
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      // Normalize Persian / Urdu Digits (۰-۹) -> standard 0-9
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      // Convert to lowercase
      .toLowerCase()
      // Normalize whitespace
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * Checks whether a product matches a search query across all languages (Arabic, French, English)
 * and identifiers (product name, nameEn, barcode, SKU, and category name). Supports multi-word queries.
 */
export function matchesProductSearch(
  product: {
    name?: string | null;
    nameEn?: string | null;
    barcode?: string | null;
    sku?: string | null;
    category?: string | null;
    categoryName?: string | null;
    categoryId?: string | null;
  },
  query: string,
  extraCategoryText?: string | null
): boolean {
  if (!query || !query.trim()) return true;

  const rawQ = query.trim();
  const normQ = normalizeSearchText(rawQ);
  if (!normQ) return true;

  const lowerQ = rawQ.toLowerCase();
  const rawBarcode = (product.barcode ?? '').trim().toLowerCase();
  const rawSku = (product.sku ?? '').trim().toLowerCase();
  const normBarcode = normalizeSearchText(product.barcode);
  const normSku = normalizeSearchText(product.sku);

  // Fast direct match on barcode or SKU (raw or normalized)
  if (
    rawBarcode === lowerQ ||
    rawSku === lowerQ ||
    normBarcode === normQ ||
    normSku === normQ ||
    (normBarcode && normBarcode.includes(normQ)) ||
    (normSku && normSku.includes(normQ))
  ) {
    return true;
  }

  // Combined searchable text: name, nameEn, barcode, sku, and category
  const normName = normalizeSearchText(product.name);
  const normNameEn = normalizeSearchText(product.nameEn);
  const normCategory = normalizeSearchText(
    [product.category, product.categoryName, extraCategoryText].filter(Boolean).join(' ')
  );
  const fullHaystack = `${normName} ${normNameEn} ${normBarcode} ${normSku} ${normCategory}`.trim();

  // If entire normalized query is contained in haystack
  if (fullHaystack.includes(normQ)) {
    return true;
  }

  // Multi-term / multi-word search (all words must match)
  const terms = normQ.split(' ').filter(Boolean);
  if (terms.length <= 1) {
    // Check Arabic definite article "ال" prefix variant (e.g. الحليب <-> حليب)
    const single = terms[0];
    if (single && single.length > 3 && single.startsWith('ال')) {
      const stripped = single.slice(2);
      if (fullHaystack.includes(stripped)) return true;
    }
    return false;
  }

  return terms.every((term) => {
    if (fullHaystack.includes(term)) return true;
    if (term.length > 3 && term.startsWith('ال')) {
      const stripped = term.slice(2);
      if (fullHaystack.includes(stripped)) return true;
    }
    return false;
  });
}

/**
 * Finds exact or prioritized code/name match for Enter key submission in search bar.
 */
export function findSearchSubmitTarget<
  T extends {
    name?: string | null;
    nameEn?: string | null;
    barcode?: string | null;
    sku?: string | null;
    category?: string | null;
    categoryName?: string | null;
  }
>(products: T[], rawQuery: string, filteredProducts: T[]): T | null {
  const clean = rawQuery.trim();
  if (!clean) return null;

  const normQ = normalizeSearchText(clean);
  const lowerQ = clean.toLowerCase();

  // 1. Exact Barcode or SKU match (raw or normalized)
  const exactCode = products.find((p) => {
    const b = (p.barcode ?? '').trim().toLowerCase();
    const s = (p.sku ?? '').trim().toLowerCase();
    if (b === lowerQ || s === lowerQ) return true;
    const nb = normalizeSearchText(p.barcode);
    const ns = normalizeSearchText(p.sku);
    return nb === normQ || ns === normQ;
  });
  if (exactCode) return exactCode;

  // 2. Exact Name match (raw or normalized)
  const exactName = products.find((p) => {
    if ((p.name ?? '').trim().toLowerCase() === lowerQ) return true;
    if ((p.nameEn ?? '').trim().toLowerCase() === lowerQ) return true;
    const nn = normalizeSearchText(p.name);
    const nne = normalizeSearchText(p.nameEn);
    return nn === normQ || nne === normQ;
  });
  if (exactName) return exactName;

  // 3. If filtered list has results, select first match
  if (filteredProducts.length > 0) {
    return filteredProducts[0];
  }

  return null;
}
