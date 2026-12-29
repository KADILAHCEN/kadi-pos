const LEGACY_DEFAULT_IMAGE_PATTERNS: readonly RegExp[] = [
  /src\/assets\/images\//i,
  /grocery_olive_oil_/i,
  /grocery_moroccan_tea_/i,
  /grocery_couscous_grains_/i,
  /grocery_dairy_cheese_/i,
  /grocery_canned_sardines_/i,
  /pos_coffee_latte_/i,
  /pos_croissant_bakery_/i,
  /pos_matcha_drink_/i,
  /pos_oud_perfume_/i,
  /pos_thermal_tumbler_/i
];

export function isLegacyDefaultProductImage(src?: string | null): boolean {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  return LEGACY_DEFAULT_IMAGE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Strips any legacy built-in/default asset paths so removed default images never render,
 * while preserving user-captured data URLs, blob URLs, and external HTTP(S) image URLs.
 */
export function resolveProductImageUrl(src?: string | null): string {
  if (typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (!trimmed) return '';

  if (isLegacyDefaultProductImage(trimmed)) {
    return '';
  }

  return trimmed;
}

export function normalizeProductImageSrc(src?: string | null): string | undefined {
  const resolved = resolveProductImageUrl(src);
  return resolved ? resolved : undefined;
}

const DEFAULT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'jrrehjj6';

export function getCloudinaryCloudName(cloudNameOverride?: string): string {
  if (typeof cloudNameOverride === 'string') {
    const cleanOverride = cloudNameOverride.trim();
    if (cleanOverride) return cleanOverride;
  }
  const viteEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env as Record<string, string | undefined>)
      : undefined;
  const procEnv =
    typeof process !== 'undefined' && process?.env ? process.env : undefined;
  const fromEnv = String(
    viteEnv?.VITE_CLOUDINARY_CLOUD_NAME ||
      procEnv?.VITE_CLOUDINARY_CLOUD_NAME ||
      procEnv?.CLOUDINARY_CLOUD_NAME ||
      ''
  ).trim();
  return fromEnv || DEFAULT_PUBLIC_CLOUDINARY_CLOUD_NAME;
}

export function isSupabaseStorageUrl(src?: string | null): boolean {
  if (typeof src !== 'string') return false;
  return /https?:\/\/[a-z0-9-]+\.supabase\.co\/storage\//i.test(src.trim());
}

/**
 * Resolves a product image reference strictly for storefront / cloud rendering (Cloudinary-only):
 * - Rejects data:image/, blob:, localhost, local /images/ or assets/, legacy defaults, and Supabase Storage URLs.
 * - Preserves full https://res.cloudinary.com/... URLs as-is (and upgrades http://res.cloudinary.com/ to https://).
 * - Preserves other valid public http(s):// image URLs (excluding Supabase Storage & localhost).
 * - Builds https://res.cloudinary.com/<VITE_CLOUDINARY_CLOUD_NAME>/image/upload/<public_id> when given a bare public_id or filename.
 */
export function resolveCloudinaryImageUrl(
  src?: string | null,
  cloudNameOverride?: string
): string {
  if (typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (!trimmed) return '';

  if (isLegacyDefaultProductImage(trimmed)) return '';
  if (/^data:image\//i.test(trimmed) || /^blob:/i.test(trimmed)) return '';
  if (isSupabaseStorageUrl(trimmed)) return '';
  if (/^\/?(?:images|assets|src\/assets)\//i.test(trimmed)) return '';
  if (/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::|\/|$)/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    if (/^http:\/\/res\.cloudinary\.com\//i.test(trimmed)) {
      return `https://${trimmed.slice('http://'.length)}`;
    }
    return trimmed;
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('.')) return '';
  if (/\s/.test(trimmed)) return '';

  // Bare Cloudinary public_id or filename (e.g. "kadi-pos/item.jpg" or "kadi_pos/slot_001/img_1.jpg")
  const cleanPublicId = trimmed.replace(/^\/+/, '');
  if (!/^[A-Za-z0-9_./%-]+$/.test(cleanPublicId)) return '';
  if (cloudNameOverride !== undefined && !cloudNameOverride.trim()) return '';

  const cloudName = getCloudinaryCloudName(cloudNameOverride);
  if (!cloudName) return '';
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/upload/${cleanPublicId}`;
}

export function isValidProductImageSrc(src?: string | null) {
  const resolved = resolveProductImageUrl(src);
  if (!resolved) return false;
  // بلوكي base64 - هو اللي كيعمر Quota
  if (resolved.startsWith('data:image/')) return false;
  return (
    resolved.startsWith('https://') ||
    resolved.startsWith('http://') ||
    resolved.startsWith('blob:') ||
    resolved.startsWith('/') ||
    resolved.startsWith('assets/')
  );
}
export function getProductImageFingerprint(src?: string | null): string {
  const resolved = resolveProductImageUrl(src);
  if (!resolved) return '';
  if (resolved.length <= 80) return resolved;
  return `${resolved.length}:${resolved.slice(0, 32)}:${resolved.slice(-16)}`;
}

/**
 * Rewrites Cloudinary `/image/upload/` URLs to deliver responsive, compressed WebP/AVIF thumbnails
 * (`c_limit,w_<width>,h_<width>,q_auto,f_auto`) while preserving query params like `?v=...`
 * and leaving non-Cloudinary, data:, blob:, and local URLs untouched.
 */
function normalizeCloudinaryHttpUrl(rawUrl: string): string {
  const clean = resolveProductImageUrl(rawUrl);
  if (!clean) return '';
  if (/^http:\/\/res\.cloudinary\.com\//i.test(clean)) {
    return `https://${clean.slice('http://'.length)}`;
  }
  return clean;
}

function isCloudinaryTransformSegment(segment: string): boolean {
  return (
    segment.length > 0 &&
    !/^v\d+$/.test(segment) &&
    /(?:^|,)(?:c_|w_|h_|q_|f_|dpr_|g_|ar_|e_|t_)/.test(segment)
  );
}

export function optimizeCloudinaryThumbnailUrl(src?: string | null, width = 400): string {
  const clean = normalizeCloudinaryHttpUrl(src || '');
  if (!clean) return '';
  if (!/^https:\/\/res\.cloudinary\.com\//i.test(clean)) return clean;

  const marker = '/image/upload/';
  const idx = clean.indexOf(marker);
  if (idx === -1) return clean;

  const safeW = Math.max(80, Math.min(1200, Math.round(Number(width) || 400)));
  const targetTransform = `c_limit,w_${safeW},h_${safeW},q_auto,f_auto`;
  const prefix = clean.slice(0, idx + marker.length);
  const rest = clean.slice(idx + marker.length);

  // Split off query string & hash so `?v=...` cache-busters remain intact
  const qIdx = rest.search(/[?#]/);
  const pathPart = qIdx >= 0 ? rest.slice(0, qIdx) : rest;
  const suffix = qIdx >= 0 ? rest.slice(qIdx) : '';

  const segments = pathPart.split('/').filter(Boolean);
  while (segments.length > 1 && isCloudinaryTransformSegment(segments[0])) {
    segments.shift();
  }

  return `${prefix}${targetTransform}/${segments.join('/')}${suffix}`;
}

/**
 * Strips dynamic Cloudinary delivery transform segments (e.g. `c_limit,w_320,h_320,q_auto,f_auto`)
 * so resized thumbnails (`w_320`), upload previews (`w_800`), and raw upload URLs
 * map to one canonical cache key in IndexedDB & memory caches.
 */
export function getCanonicalCloudinaryUrl(src?: string | null): string {
  const clean = normalizeCloudinaryHttpUrl(src || '');
  if (!clean) return '';
  if (!/^https:\/\/res\.cloudinary\.com\//i.test(clean)) return clean;

  const marker = '/image/upload/';
  const idx = clean.indexOf(marker);
  if (idx === -1) return clean;

  const prefix = clean.slice(0, idx + marker.length);
  const rest = clean.slice(idx + marker.length);

  const qIdx = rest.search(/[?#]/);
  const pathPart = qIdx >= 0 ? rest.slice(0, qIdx) : rest;
  const suffix = qIdx >= 0 ? rest.slice(qIdx) : '';

  const segments = pathPart.split('/').filter(Boolean);
  while (segments.length > 1 && isCloudinaryTransformSegment(segments[0])) {
    segments.shift();
  }
  return `${prefix}${segments.join('/')}${suffix}`;
}

export type ProductImageRole = 'box' | 'product' | 'usage' | 'extra';

export interface ProductGallerySlide {
  role: ProductImageRole;
  labelAr: string;
  labelFr: string;
  url: string;
}

export interface ProductGallerySource {
  image?: string | null;
  imageUrl?: string | null;
  image_url?: string | null;
  imageBase64?: string | null;
  imageProduct?: string | null;
  image_2?: string | null;
  imageUsage?: string | null;
  image_3?: string | null;
  additionalImages?: Array<string | null | undefined> | null;
}

export interface ProductAdditionalImageRecord {
  image_url: string;
  sort_order: number;
  slot: Exclude<ProductImageRole, 'box'>;
}

/**
 * Returns ordered, deduplicated additional image records (everything except primary `image_url` slot 1)
 * suitable for storing in Supabase `kadi_product_images`.
 */
export function getProductAdditionalImageRecords(
  product?: ProductGallerySource | null
): ProductAdditionalImageRecord[] {
  if (!product) return [];

  const primaryRaw =
    resolveProductImageUrl(product.image_url) ||
    resolveProductImageUrl(product.imageUrl) ||
    resolveProductImageUrl(product.image) ||
    resolveProductImageUrl(product.imageBase64);
  const seen = new Set<string>();
  if (primaryRaw) {
    seen.add(getProductImageFingerprint(primaryRaw));
  }

  const records: ProductAdditionalImageRecord[] = [];
  const pushUnique = (raw: string | null | undefined, slot: Exclude<ProductImageRole, 'box'>, sortOrder: number) => {
    const clean = resolveProductImageUrl(raw);
    if (!clean) return;
    const key = getProductImageFingerprint(clean);
    if (seen.has(key)) return;
    seen.add(key);
    records.push({
      image_url: clean,
      sort_order: sortOrder,
      slot
    });
  };

  pushUnique(product.imageProduct || product.image_2, 'product', 1);
  pushUnique(product.imageUsage || product.image_3, 'usage', 2);

  if (Array.isArray(product.additionalImages)) {
    let extraOrder = 3;
    for (const extraUrl of product.additionalImages) {
      const before = records.length;
      pushUnique(extraUrl, 'extra', extraOrder);
      if (records.length > before) {
        extraOrder += 1;
      }
    }
  }

  return records;
}

export function extractAdditionalImageUrls(product?: ProductGallerySource | null): string[] {
  return getProductAdditionalImageRecords(product).map((rec) => rec.image_url);
}

export function getProductGallerySlides(
  product?: ProductGallerySource | null
): ProductGallerySlide[] {
  if (!product) return [];

  const primaryRaw =
    resolveProductImageUrl(product.image_url) ||
    resolveProductImageUrl(product.imageUrl) ||
    resolveProductImageUrl(product.image) ||
    resolveProductImageUrl(product.imageBase64);

  const soloRaw =
    resolveProductImageUrl(product.imageProduct) ||
    resolveProductImageUrl(product.image_2);

  const usageRaw =
    resolveProductImageUrl(product.imageUsage) ||
    resolveProductImageUrl(product.image_3);

  const candidates: ProductGallerySlide[] = [
    { role: 'box', labelAr: 'العلبة', labelFr: 'Emballage', url: primaryRaw },
    { role: 'product', labelAr: 'المنتج بوحدو', labelFr: 'Produit seul', url: soloRaw },
    { role: 'usage', labelAr: 'طريقة الاستعمال / اللبس', labelFr: 'Porté / Utilisation', url: usageRaw }
  ];

  if (Array.isArray(product.additionalImages)) {
    product.additionalImages.forEach((rawUrl, idx) => {
      const clean = resolveProductImageUrl(rawUrl);
      if (clean) {
        const photoNum = idx + 4;
        candidates.push({
          role: 'extra',
          labelAr: `صورة ${photoNum}`,
          labelFr: `Photo ${photoNum}`,
          url: clean
        });
      }
    });
  }

  const seen = new Set<string>();
  const slides: ProductGallerySlide[] = [];
  for (const item of candidates) {
    const clean = item.url.trim();
    if (!clean) continue;
    const dedupeKey = getProductImageFingerprint(clean);
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    slides.push({ ...item, url: clean });
  }
  return slides;
}
