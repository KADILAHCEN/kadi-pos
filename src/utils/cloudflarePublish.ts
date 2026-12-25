import type { Category, Product } from '../types';
import { resolveCategoryNames } from './categoryNames';
import { loadLocalImageDataUrlFromDirectoryData } from './capacitorProductImageFilesystem';
import { uploadProductImageToCloudinary } from './cloudinaryUpload';

export const CLOUDFLARE_PUBLISH_WORKER_URL = 'https://souk-publish.kadilahcen.workers.dev/';
export const CLOUDFLARE_PUBLISH_KEY_STORAGE = 'cle_publication';

export function getStoredPublishKey(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(CLOUDFLARE_PUBLISH_KEY_STORAGE) || '';
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(CLOUDFLARE_PUBLISH_KEY_STORAGE) || '';
    }
  } catch {
    // ignore storage access errors
  }
  return '';
}

export function saveStoredPublishKey(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CLOUDFLARE_PUBLISH_KEY_STORAGE, key);
      return;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLOUDFLARE_PUBLISH_KEY_STORAGE, key);
    }
  } catch {
    // ignore storage access errors
  }
}

export interface CloudflarePublishCloudinaryConfig {
  cloudNameOverride?: string;
  uploadPresetOverride?: string;
  folderOverride?: string;
}

export interface CloudflarePublishOptions {
  categories?: Category[];
  cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
  forceUploadSlot1?: boolean;
}

export interface CloudflarePreparedProduct extends Record<string, unknown> {
  id: string;
  name: string;
  category: string;
  categoryName: string;
  images: string[];
  imageUrl: string;
  image_url: string;
  image: string;
}

export interface CloudflarePublishResult {
  ok: boolean;
  status: number;
  message: string;
  publishedProducts?: CloudflarePreparedProduct[];
  localImageUpdates?: Record<string, Partial<Product>>;
}

function isPublicHttpImageUrl(value?: string | null): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  return !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(trimmed);
}

function isLocalUploadImageSource(value?: string | null): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return /^data:image\//i.test(trimmed) || /^blob:/i.test(trimmed);
}

function pickFirstMatching(
  candidates: Array<string | undefined | null>,
  predicate: (v: string) => boolean
): string {
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (trimmed && predicate(trimmed)) {
        return trimmed;
      }
    }
  }
  return '';
}

export function resolveExactProductCategoryName(
  product: Pick<
    Product,
    'categoryId' | 'categoryName' | 'categoryNameFr' | 'categoryNameEn'
  >,
  categories?: Category[]
): string {
  const cid = String(product.categoryId || '').trim();
  if (cid && Array.isArray(categories) && categories.length > 0) {
    const matched = categories.find((c) => c && c.id === cid && c.id !== 'cat-all');
    if (matched?.name && matched.name.trim()) {
      return matched.name.trim();
    }
  }

  const resolved = resolveCategoryNames({
    categoryId: product.categoryId,
    categories,
    explicitName: product.categoryName,
    explicitNameFr: product.categoryNameFr,
    explicitNameEn: product.categoryNameEn
  });
  return resolved.categoryName;
}

async function resolveSingleSlotToCloudinaryUrl(params: {
  slotSuffix: 'slot_1' | 'slot_2' | 'slot_3';
  product: Product;
  publicCandidates: Array<string | undefined | null>;
  localCandidates: Array<string | undefined | null>;
  previousImageUrl?: string;
  forceUploadLocal?: boolean;
  tryDirectoryDataFallback?: boolean;
  cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
}): Promise<{ url: string; uploadedNow: boolean }> {
  const existingPublic = pickFirstMatching(params.publicCandidates, isPublicHttpImageUrl);
  const localSource = pickFirstMatching(params.localCandidates, isLocalUploadImageSource);

  const shouldUploadLocal =
    Boolean(localSource) && (Boolean(params.forceUploadLocal) || !existingPublic);

  if (shouldUploadLocal) {
    const uploaded = await uploadProductImageToCloudinary({
      fileOrDataUrl: localSource,
      barcode: params.product.barcode,
      productId: params.product.id,
      previousImageUrl: params.previousImageUrl || existingPublic || undefined,
      slotSuffix: params.slotSuffix,
      cloudNameOverride: params.cloudinaryConfig?.cloudNameOverride,
      uploadPresetOverride: params.cloudinaryConfig?.uploadPresetOverride,
      folderOverride: params.cloudinaryConfig?.folderOverride
    });
    if (!isPublicHttpImageUrl(uploaded.image_url)) {
      throw new Error(`لم يتم إرجاع رابط Cloudinary صالح (${params.slotSuffix})`);
    }
    return { url: uploaded.image_url.trim(), uploadedNow: true };
  }

  if (existingPublic) {
    return { url: existingPublic, uploadedNow: false };
  }

  if (params.tryDirectoryDataFallback && params.product.localImagePath) {
    const fromFs = await loadLocalImageDataUrlFromDirectoryData(params.product.localImagePath);
    if (!fromFs) {
      throw new Error(`تعذر قراءة الصورة المحلية من ذاكرة الهاتف (${params.slotSuffix})`);
    }
    const uploaded = await uploadProductImageToCloudinary({
      fileOrDataUrl: fromFs,
      barcode: params.product.barcode,
      productId: params.product.id,
      slotSuffix: params.slotSuffix,
      cloudNameOverride: params.cloudinaryConfig?.cloudNameOverride,
      uploadPresetOverride: params.cloudinaryConfig?.uploadPresetOverride,
      folderOverride: params.cloudinaryConfig?.folderOverride
    });
    if (!isPublicHttpImageUrl(uploaded.image_url)) {
      throw new Error(`لم يتم إرجاع رابط Cloudinary صالح (${params.slotSuffix})`);
    }
    return { url: uploaded.image_url.trim(), uploadedNow: true };
  }

  return { url: '', uploadedNow: false };
}

export async function prepareProductForCloudflarePublish(
  product: Product,
  options?: CloudflarePublishOptions
): Promise<{
  prepared: CloudflarePreparedProduct;
  localImagePatch?: Partial<Product>;
}> {
  const productLabel = product.name?.trim() || product.id;
  const localImagePatch: Partial<Product> = {};
  let hasLocalPatch = false;

  // 1. Upload / resolve slot_1 FIRST
  let slot1Url = '';
  try {
    const slot1PublicCandidates = [product.imageUrl, product.image_url, product.image];
    const slot1LocalCandidates = [product.image, product.imageBase64];
    const slot1Res = await resolveSingleSlotToCloudinaryUrl({
      slotSuffix: 'slot_1',
      product,
      publicCandidates: slot1PublicCandidates,
      localCandidates: slot1LocalCandidates,
      previousImageUrl: pickFirstMatching(slot1PublicCandidates, isPublicHttpImageUrl),
      forceUploadLocal: options?.forceUploadSlot1,
      tryDirectoryDataFallback: true,
      cloudinaryConfig: options?.cloudinaryConfig
    });
    slot1Url = slot1Res.url;
    if (slot1Res.uploadedNow && slot1Url) {
      localImagePatch.image = slot1Url;
      localImagePatch.imageUrl = slot1Url;
      localImagePatch.image_url = slot1Url;
      hasLocalPatch = true;
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'تعذر رفع الصورة';
    throw new Error(`فشل رفع الصورة الأولى (slot_1) للمنتج "${productLabel}": ${detail}`);
  }

  // 2. Upload / resolve slot_2 SECOND (strict sequential order)
  let slot2Url = '';
  try {
    const hasExplicitSlot2 = Boolean(
      (product.imageProduct && product.imageProduct.trim()) ||
        (product.image_2 && product.image_2.trim())
    );
    const slot2Candidates = hasExplicitSlot2
      ? [product.imageProduct, product.image_2]
      : [product.additionalImages?.[0]];

    const slot2Res = await resolveSingleSlotToCloudinaryUrl({
      slotSuffix: 'slot_2',
      product,
      publicCandidates: slot2Candidates,
      localCandidates: slot2Candidates,
      cloudinaryConfig: options?.cloudinaryConfig
    });
    slot2Url = slot2Res.url;
    if (slot2Res.uploadedNow && slot2Url) {
      localImagePatch.imageProduct = slot2Url;
      localImagePatch.image_2 = slot2Url;
      hasLocalPatch = true;
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'تعذر رفع الصورة';
    throw new Error(`فشل رفع الصورة الثانية (slot_2) للمنتج "${productLabel}": ${detail}`);
  }

  // 3. Upload / resolve slot_3 THIRD (strict sequential order)
  let slot3Url = '';
  try {
    const hasExplicitSlot3 = Boolean(
      (product.imageUsage && product.imageUsage.trim()) ||
        (product.image_3 && product.image_3.trim())
    );
    const slot3Candidates = hasExplicitSlot3
      ? [product.imageUsage, product.image_3]
      : [product.additionalImages?.[1]];

    const slot3Res = await resolveSingleSlotToCloudinaryUrl({
      slotSuffix: 'slot_3',
      product,
      publicCandidates: slot3Candidates,
      localCandidates: slot3Candidates,
      cloudinaryConfig: options?.cloudinaryConfig
    });
    slot3Url = slot3Res.url;
    if (slot3Res.uploadedNow && slot3Url) {
      localImagePatch.imageUsage = slot3Url;
      localImagePatch.image_3 = slot3Url;
      hasLocalPatch = true;
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'تعذر رفع الصورة';
    throw new Error(`فشل رفع الصورة الثالثة (slot_3) للمنتج "${productLabel}": ${detail}`);
  }

  const orderedImages: string[] = [];
  for (const url of [slot1Url, slot2Url, slot3Url]) {
    if (url && !orderedImages.includes(url)) {
      orderedImages.push(url);
    }
  }
  const firstImageUrl = orderedImages[0] || '';
  const exactCategory = resolveExactProductCategoryName(product, options?.categories);

  const clean: Record<string, unknown> = { ...product };

  // Strip ALL data:image / blob base64 values anywhere on the payload
  delete clean.imageBase64;
  for (const key of Object.keys(clean)) {
    const val = clean[key];
    if (typeof val === 'string' && isLocalUploadImageSource(val)) {
      delete clean[key];
    }
  }

  if (Array.isArray(product.additionalImages)) {
    const cleanAdditional = product.additionalImages
      .map((u) => (typeof u === 'string' ? u.trim() : ''))
      .filter((u) => isPublicHttpImageUrl(u));
    if (cleanAdditional.length > 0) {
      clean.additionalImages = cleanAdditional;
    } else {
      delete clean.additionalImages;
    }
  } else {
    delete clean.additionalImages;
  }

  if (slot2Url) {
    clean.imageProduct = slot2Url;
    clean.image_2 = slot2Url;
  } else {
    delete clean.imageProduct;
    delete clean.image_2;
  }

  if (slot3Url) {
    clean.imageUsage = slot3Url;
    clean.image_3 = slot3Url;
  } else {
    delete clean.imageUsage;
    delete clean.image_3;
  }

  const prepared: CloudflarePreparedProduct = {
    ...(clean as CloudflarePreparedProduct),
    id: product.id,
    name: product.name,
    category: exactCategory,
    categoryName: exactCategory,
    images: orderedImages,
    imageUrl: firstImageUrl,
    image_url: firstImageUrl,
    image: firstImageUrl
  };

  return {
    prepared,
    ...(hasLocalPatch ? { localImagePatch } : {})
  };
}

export async function publishProductsToCloudflareWorker(
  products: Product[],
  secretKeyOverride?: string,
  options?: CloudflarePublishOptions
): Promise<CloudflarePublishResult> {
  const secretKey =
    secretKeyOverride !== undefined ? secretKeyOverride : getStoredPublishKey();

  const preparedProducts: CloudflarePreparedProduct[] = [];
  const localImageUpdates: Record<string, Partial<Product>> = {};

  try {
    for (const product of products) {
      const { prepared, localImagePatch } = await prepareProductForCloudflarePublish(
        product,
        options
      );
      preparedProducts.push(prepared);
      if (localImagePatch && Object.keys(localImagePatch).length > 0) {
        localImageUpdates[product.id] = localImagePatch;
      }
    }
  } catch (uploadErr) {
    return {
      ok: false,
      status: 0,
      message: uploadErr instanceof Error ? uploadErr.message : 'فشل رفع صور المنتج إلى Cloudinary'
    };
  }

  try {
    const response = await fetch(CLOUDFLARE_PUBLISH_WORKER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cle': secretKey
      },
      body: JSON.stringify(preparedProducts)
    });

    if (response.status === 403) {
      return {
        ok: false,
        status: 403,
        message: 'Clé incorrecte'
      };
    }

    if (response.ok) {
      return {
        ok: true,
        status: response.status,
        message: 'Publication réussie',
        publishedProducts: preparedProducts,
        localImageUpdates
      };
    }

    return {
      ok: false,
      status: response.status,
      message: `Erreur (${response.status})`
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      message: err instanceof Error ? err.message : 'Erreur réseau'
    };
  }
}
