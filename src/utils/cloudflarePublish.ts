import type { Category, Product } from '../types';
import { resolveCategoryNames } from './categoryNames';
import { loadLocalImageDataUrlFromDirectoryData } from './capacitorProductImageFilesystem';
import {
  extractCloudinaryPublicIdFromUrl,
  isForbiddenSlotImageUrl,
  sanitizeCloudinaryPublicId,
  uploadProductImageToCloudinary
} from './cloudinaryUpload';
import {
  allocatePublishSlotsForBatch,
  saveFreePublishSlots
} from './publishSlots';
import { removeImageRetryItem, upsertImageRetryItem } from './imageRetryQueue';
import {
  resolveCanonicalProductId,
  resolveProductSyncVersion
} from './productSyncMetadata';
import {
  buildCloudflarePendingChangeFromProduct,
  enqueueCloudflarePendingChange,
  isCloudflareEnabled,
  recordCloudflareOperation
} from './cloudflareSyncControl';

export const CLOUDFLARE_PUBLISH_WORKER_URL = 'https://souk-publish.kadilahcen.workers.dev/';
export const CLOUDFLARE_PUBLISH_KEY_STORAGE = 'cle_publication';

export function getStoredPublishKey(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return (window.localStorage.getItem(CLOUDFLARE_PUBLISH_KEY_STORAGE) || '').trim();
    }
    if (typeof localStorage !== 'undefined') {
      return (localStorage.getItem(CLOUDFLARE_PUBLISH_KEY_STORAGE) || '').trim();
    }
  } catch {
    // ignore storage access errors
  }
  return '';
}

export function saveStoredPublishKey(key: string): void {
  const cleaned = String(key || '').trim();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CLOUDFLARE_PUBLISH_KEY_STORAGE, cleaned);
      return;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLOUDFLARE_PUBLISH_KEY_STORAGE, cleaned);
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
  allProducts?: Product[];
  cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
  forceUploadSlot1?: boolean;
}

export interface CloudflarePreparedProduct extends Record<string, unknown> {
  id: string;
  name: string;
  category: string;
  categoryName: string;
  publishSlot: number;
  images: string[];
  imageUrl: string;
  image_url: string;
  image: string;
}

export interface CloudflareImageWarning {
  productId: string;
  productName: string;
  slotSuffix: 'slot_1' | 'slot_2' | 'slot_3';
  keptPreviousImage: boolean;
  reason: string;
}

export interface CloudflarePublishResult {
  ok: boolean;
  status: number;
  message: string;
  queuedOffline?: boolean;
  publishedProducts?: CloudflarePreparedProduct[];
  localImageUpdates?: Record<string, Partial<Product>>;
  succeededCount?: number;
  failedCount?: number;
  imageWarningCount?: number;
  imageWarnings?: CloudflareImageWarning[];
  failedReasons?: string[];
}

function isPublicHttpImageUrl(value?: string | null): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(trimmed)) return false;
  if (isForbiddenSlotImageUrl(trimmed)) return false;
  return true;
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
  imageIndex: 1 | 2 | 3;
  publishSlot: number;
  product: Product;
  publicCandidates: Array<string | undefined | null>;
  localCandidates: Array<string | undefined | null>;
  previousImageUrl?: string;
  forceUploadLocal?: boolean;
  tryDirectoryDataFallback?: boolean;
  cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
}): Promise<{
  url: string;
  uploadedNow: boolean;
  keptPrevious?: boolean;
  warningReason?: string;
}> {
  const existingPublic = pickFirstMatching(params.publicCandidates, isPublicHttpImageUrl);
  const localSource = pickFirstMatching(params.localCandidates, isLocalUploadImageSource);
  const expectedPublicId = sanitizeCloudinaryPublicId(
    params.product.barcode,
    params.product.id,
    `img_${params.imageIndex}`
  );
  const extractedExistingId = existingPublic
    ? extractCloudinaryPublicIdFromUrl(existingPublic)
    : '';
  const alreadyMatchesExactId = Boolean(
    expectedPublicId && extractedExistingId && extractedExistingId === expectedPublicId
  );

  // 1. Upload local source (data:image / blob:) FIRST and wait for secure_url
  const shouldUploadLocal =
    Boolean(localSource) && (Boolean(params.forceUploadLocal) || !alreadyMatchesExactId);

  if (shouldUploadLocal) {
    const uploaded = await uploadProductImageToCloudinary({
      fileOrDataUrl: localSource,
      barcode: params.product.barcode,
      productId: params.product.id,
      previousImageUrl: params.previousImageUrl || existingPublic || undefined,
      slotSuffix: `img_${params.imageIndex}`,
      exactPublicId: expectedPublicId,
      overwrite: true,
      invalidate: true,
      cloudNameOverride: params.cloudinaryConfig?.cloudNameOverride,
      uploadPresetOverride: params.cloudinaryConfig?.uploadPresetOverride,
      folderOverride: params.cloudinaryConfig?.folderOverride
    });
    const returnedUrl = String(uploaded?.image_url || '').trim();
    if (!isPublicHttpImageUrl(returnedUrl)) {
      throw new Error(`لم يتم إرجاع رابط Cloudinary صالح بدون slot_ (img_${params.imageIndex})`);
    }
    return { url: returnedUrl, uploadedNow: true };
  }

  // 2. If already uploaded to kadi_pos/{productId}/img_N and not forced, reuse URL without re-uploading
  if (alreadyMatchesExactId && existingPublic && !params.forceUploadLocal) {
    return { url: existingPublic, uploadedNow: false };
  }

  // 3. Check local Directory.Data file when no valid non-slot public HTTPS URL exists (or forced)
  if (params.tryDirectoryDataFallback && params.product.localImagePath && (!existingPublic || params.forceUploadLocal)) {
    const fromFs = await loadLocalImageDataUrlFromDirectoryData(params.product.localImagePath);
    if (fromFs) {
      const uploaded = await uploadProductImageToCloudinary({
        fileOrDataUrl: fromFs,
        barcode: params.product.barcode,
        productId: params.product.id,
        slotSuffix: `img_${params.imageIndex}`,
        exactPublicId: expectedPublicId,
        overwrite: true,
        invalidate: true,
        cloudNameOverride: params.cloudinaryConfig?.cloudNameOverride,
        uploadPresetOverride: params.cloudinaryConfig?.uploadPresetOverride,
        folderOverride: params.cloudinaryConfig?.folderOverride
      });
      const returnedUrl = String(uploaded?.image_url || '').trim();
      if (!isPublicHttpImageUrl(returnedUrl)) {
        throw new Error(`لم يتم إرجاع رابط Cloudinary صالح بدون slot_ (img_${params.imageIndex})`);
      }
      return { url: returnedUrl, uploadedNow: true };
    }
    if (!existingPublic) {
      throw new Error(`تعذر قراءة الصورة المحلية من ذاكرة الهاتف (img_${params.imageIndex})`);
    }
  }

  // 4. Reuse existing valid non-slot public HTTPS URL directly (never re-fetch external URL unnecessarily)
  if (existingPublic) {
    return { url: existingPublic, uploadedNow: false };
  }

  return { url: '', uploadedNow: false };
}

export async function prepareProductForCloudflarePublish(
  product: Product,
  options?: CloudflarePublishOptions & { assignedPublishSlot?: number }
): Promise<{
  prepared: CloudflarePreparedProduct;
  localImagePatch?: Partial<Product>;
  imageWarnings: CloudflareImageWarning[];
}> {
  const assignedSlot =
    options?.assignedPublishSlot && Number.isInteger(options.assignedPublishSlot) && options.assignedPublishSlot >= 1
      ? options.assignedPublishSlot
      : allocatePublishSlotsForBatch({
          targetProducts: [product],
          allProducts: options?.allProducts
        }).assignedSlotsByProductId[product.id];

  const productLabel = product.name?.trim() || product.id;
  const localImagePatch: Partial<Product> = {
    publishSlot: assignedSlot,
    published: true,
    is_published: true
  };
  const imageWarnings: CloudflareImageWarning[] = [];
  let failedLocalSourceForRetry: string | undefined;
  let failedSlotForRetry: 'slot_1' | 'slot_2' | 'slot_3' | undefined;
  let firstPreviousPublic = '';

  // 1. Upload / resolve primary image -> kadi_pos/{productId}/img_1 FIRST (STRICT: stops publish on failure!)
  let slot1Url = '';
  const slot1PublicCandidates = [product.imageUrl, product.image_url, product.image];
  const slot1LocalCandidates = [product.image, product.imageBase64, product.imageUrl, product.image_url];
  const slot1ExistingPublic = pickFirstMatching(slot1PublicCandidates, isPublicHttpImageUrl);
  const slot1LocalSource = pickFirstMatching(slot1LocalCandidates, isLocalUploadImageSource);
  firstPreviousPublic = slot1ExistingPublic;
  try {
    const slot1Res = await resolveSingleSlotToCloudinaryUrl({
      slotSuffix: 'slot_1',
      imageIndex: 1,
      publishSlot: assignedSlot,
      product,
      publicCandidates: slot1PublicCandidates,
      localCandidates: slot1LocalCandidates,
      previousImageUrl: slot1ExistingPublic || undefined,
      forceUploadLocal: options?.forceUploadSlot1,
      tryDirectoryDataFallback: true,
      cloudinaryConfig: options?.cloudinaryConfig
    });
    slot1Url = slot1Res.url;
    if (slot1Url) {
      localImagePatch.image = slot1Url;
      localImagePatch.imageUrl = slot1Url;
      localImagePatch.image_url = slot1Url;
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'تعذر رفع الصورة';
    failedLocalSourceForRetry = slot1LocalSource || undefined;
    failedSlotForRetry = 'slot_1';
    upsertImageRetryItem({
      productId: product.id,
      productName: productLabel,
      barcode: product.barcode,
      reason: detail,
      cloudName: options?.cloudinaryConfig?.cloudNameOverride,
      uploadPreset: options?.cloudinaryConfig?.uploadPresetOverride,
      previousImageUrl: firstPreviousPublic || undefined,
      localImageSource: failedLocalSourceForRetry,
      slotSuffix: 'slot_1'
    });
    throw new Error(`فشل رفع صورة "${productLabel}" إلى Cloudinary: ${detail}. تم إيقاف نشر المنتج بدون صورة.`);
  }

  if (!slot1Url || !isPublicHttpImageUrl(slot1Url)) {
    const reason = 'المنتج ليس لديه رابط صورة Cloudinary صالح (بدون slot_)';
    upsertImageRetryItem({
      productId: product.id,
      productName: productLabel,
      barcode: product.barcode,
      reason,
      cloudName: options?.cloudinaryConfig?.cloudNameOverride,
      uploadPreset: options?.cloudinaryConfig?.uploadPresetOverride,
      previousImageUrl: firstPreviousPublic || undefined,
      localImageSource: slot1LocalSource || undefined,
      slotSuffix: 'slot_1'
    });
    throw new Error(`لا يمكن نشر "${productLabel}" بدون صورة صالحة.`);
  }

  // 2. Upload / resolve slot_2 -> kadi_pos/slot_XXX/img_2 SECOND (non-blocking on failure)
  let slot2Url = '';
  const hasExplicitSlot2Prop =
    Object.prototype.hasOwnProperty.call(product, 'imageProduct') ||
    Object.prototype.hasOwnProperty.call(product, 'image_2');
  const slot2Candidates = hasExplicitSlot2Prop
    ? [product.imageProduct, product.image_2]
    : [product.additionalImages?.[0]];
  const slot2ExistingPublic = pickFirstMatching(slot2Candidates, isPublicHttpImageUrl);
  const slot2LocalSource = pickFirstMatching(slot2Candidates, isLocalUploadImageSource);
  try {
    const slot2Res = await resolveSingleSlotToCloudinaryUrl({
      slotSuffix: 'slot_2',
      imageIndex: 2,
      publishSlot: assignedSlot,
      product,
      publicCandidates: slot2Candidates,
      localCandidates: slot2Candidates,
      cloudinaryConfig: options?.cloudinaryConfig
    });
    slot2Url = slot2Res.url;
    if (slot2Res.uploadedNow && slot2Url) {
      localImagePatch.imageProduct = slot2Url;
      localImagePatch.image_2 = slot2Url;
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'تعذر رفع الصورة';
    slot2Url = slot2ExistingPublic || '';
    if (!failedSlotForRetry) {
      failedSlotForRetry = 'slot_2';
      failedLocalSourceForRetry = slot2LocalSource || undefined;
    }
    imageWarnings.push({
      productId: product.id,
      productName: productLabel,
      slotSuffix: 'slot_2',
      keptPreviousImage: Boolean(slot2ExistingPublic),
      reason: detail
    });
  }

  // 3. Upload / resolve slot_3 -> kadi_pos/slot_XXX/img_3 THIRD (non-blocking on failure)
  let slot3Url = '';
  const hasExplicitSlot3Prop =
    Object.prototype.hasOwnProperty.call(product, 'imageUsage') ||
    Object.prototype.hasOwnProperty.call(product, 'image_3');
  const slot3Candidates = hasExplicitSlot3Prop
    ? [product.imageUsage, product.image_3]
    : [product.additionalImages?.[1]];
  const slot3ExistingPublic = pickFirstMatching(slot3Candidates, isPublicHttpImageUrl);
  const slot3LocalSource = pickFirstMatching(slot3Candidates, isLocalUploadImageSource);
  try {
    const slot3Res = await resolveSingleSlotToCloudinaryUrl({
      slotSuffix: 'slot_3',
      imageIndex: 3,
      publishSlot: assignedSlot,
      product,
      publicCandidates: slot3Candidates,
      localCandidates: slot3Candidates,
      cloudinaryConfig: options?.cloudinaryConfig
    });
    slot3Url = slot3Res.url;
    if (slot3Res.uploadedNow && slot3Url) {
      localImagePatch.imageUsage = slot3Url;
      localImagePatch.image_3 = slot3Url;
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'تعذر رفع الصورة';
    slot3Url = slot3ExistingPublic || '';
    if (!failedSlotForRetry) {
      failedSlotForRetry = 'slot_3';
      failedLocalSourceForRetry = slot3LocalSource || undefined;
    }
    imageWarnings.push({
      productId: product.id,
      productName: productLabel,
      slotSuffix: 'slot_3',
      keptPreviousImage: Boolean(slot3ExistingPublic),
      reason: detail
    });
  }

  // Sync retry queue entry for this product
  if (imageWarnings.length > 0) {
    upsertImageRetryItem({
      productId: product.id,
      productName: productLabel,
      barcode: product.barcode,
      reason: imageWarnings[0].reason,
      cloudName: options?.cloudinaryConfig?.cloudNameOverride,
      uploadPreset: options?.cloudinaryConfig?.uploadPresetOverride,
      previousImageUrl: firstPreviousPublic || undefined,
      localImageSource: failedLocalSourceForRetry,
      slotSuffix: failedSlotForRetry || 'slot_1'
    });
  } else {
    removeImageRetryItem(product.id);
  }

  const orderedImages: string[] = [];
  for (const url of [slot1Url, slot2Url, slot3Url]) {
    if (url && isPublicHttpImageUrl(url) && !orderedImages.includes(url)) {
      orderedImages.push(url);
    }
  }
  const effectiveImageUrl = orderedImages[0] || '';
  if (!effectiveImageUrl || !isPublicHttpImageUrl(effectiveImageUrl)) {
    throw new Error(`لا يمكن نشر "${productLabel}" بدون صورة صالحة.`);
  }

  const preservedSlot2 = slot2Url && isPublicHttpImageUrl(slot2Url) ? slot2Url : '';
  const preservedSlot3 = slot3Url && isPublicHttpImageUrl(slot3Url) ? slot3Url : '';

  const exactCategory = resolveExactProductCategoryName(product, options?.categories);

  const clean: Record<string, unknown> = { ...product };

  // Strip ALL data:image / blob base64 values anywhere on the payload
  delete clean.imageBase64;
  delete clean.additionalImages;
  for (const key of Object.keys(clean)) {
    const val = clean[key];
    if (typeof val === 'string' && isLocalUploadImageSource(val)) {
      delete clean[key];
    }
  }

  if (preservedSlot2) {
    clean.imageProduct = preservedSlot2;
    clean.image_2 = preservedSlot2;
  } else {
    delete clean.imageProduct;
    delete clean.image_2;
    delete localImagePatch.imageProduct;
    delete localImagePatch.image_2;
  }

  if (preservedSlot3) {
    clean.imageUsage = preservedSlot3;
    clean.image_3 = preservedSlot3;
  } else {
    delete clean.imageUsage;
    delete clean.image_3;
    delete localImagePatch.imageUsage;
    delete localImagePatch.image_3;
  }

  const canonicalId = resolveCanonicalProductId(product);
  const syncVersion = resolveProductSyncVersion(product);
  const updatedAtMs = Number(product.updatedAt) || Date.now();
  const updatedAtIso = new Date(updatedAtMs).toISOString();

  const prepared: CloudflarePreparedProduct = {
    ...(clean as CloudflarePreparedProduct),
    id: product.id,
    canonicalId,
    canonical_id: canonicalId,
    name: product.name,
    category: exactCategory,
    categoryName: exactCategory,
    publishSlot: assignedSlot,
    published: true,
    is_published: true,
    images: orderedImages,
    imageUrl: effectiveImageUrl,
    image_url: effectiveImageUrl,
    image: effectiveImageUrl,
    ...(preservedSlot2 ? { imageProduct: preservedSlot2, image_2: preservedSlot2 } : {}),
    ...(preservedSlot3 ? { imageUsage: preservedSlot3, image_3: preservedSlot3 } : {}),
    updatedAt: updatedAtMs,
    updated_at: updatedAtIso,
    syncVersion,
    sync_version: syncVersion
  };

  return {
    prepared,
    localImagePatch,
    imageWarnings
  };
}

/**
 * Retries uploading ONLY the image(s) for a single product without republishing all products.
 */
export async function retrySingleProductImageUpload(params: {
  product: Product;
  localImageSource?: string;
  previousImageUrl?: string;
  slotSuffix?: 'slot_1' | 'slot_2' | 'slot_3';
  cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
  allProducts?: Product[];
}): Promise<{ ok: boolean; imageUrl?: string; error?: string; slot?: number }> {
  const { product } = params;
  const source =
    (params.localImageSource || '').trim() ||
    pickFirstMatching([product.image, product.imageBase64], isLocalUploadImageSource) ||
    pickFirstMatching([params.previousImageUrl, product.imageUrl, product.image_url, product.image], isPublicHttpImageUrl);

  const slot =
    product.publishSlot && Number.isInteger(product.publishSlot) && product.publishSlot >= 1
      ? product.publishSlot
      : allocatePublishSlotsForBatch({
          targetProducts: [product],
          allProducts: params.allProducts
        }).assignedSlotsByProductId[product.id];

  const slotSuffix = params.slotSuffix || 'slot_1';
  const imageIndex: 1 | 2 | 3 = slotSuffix === 'slot_2' ? 2 : slotSuffix === 'slot_3' ? 3 : 1;
  const targetPublicId = sanitizeCloudinaryPublicId(product.barcode, product.id, `img_${imageIndex}`);

  if (!source) {
    // Try Capacitor local FS fallback if present
    const fromFs = product.localImagePath
      ? await loadLocalImageDataUrlFromDirectoryData(product.localImagePath)
      : null;
    if (!fromFs) {
      const msg = 'ما كايناش صورة محفوظة لإعادة رفعها. اختار صورة جديدة من الهاتف أو الكاميرا.';
      upsertImageRetryItem({
        productId: product.id,
        productName: product.name || product.id,
        barcode: product.barcode,
        reason: msg,
        cloudName: params.cloudinaryConfig?.cloudNameOverride,
        uploadPreset: params.cloudinaryConfig?.uploadPresetOverride,
        previousImageUrl: params.previousImageUrl,
        slotSuffix
      });
      return { ok: false, error: msg };
    }
    try {
      const uploaded = await uploadProductImageToCloudinary({
        fileOrDataUrl: fromFs,
        barcode: product.barcode,
        productId: product.id,
        slotSuffix: `img_${imageIndex}`,
        exactPublicId: targetPublicId,
        overwrite: true,
        invalidate: true,
        previousImageUrl: params.previousImageUrl,
        cloudNameOverride: params.cloudinaryConfig?.cloudNameOverride,
        uploadPresetOverride: params.cloudinaryConfig?.uploadPresetOverride,
        folderOverride: params.cloudinaryConfig?.folderOverride
      });
      removeImageRetryItem(product.id);
      return { ok: true, imageUrl: uploaded.image_url, slot };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر رفع الصورة إلى Cloudinary';
      upsertImageRetryItem({
        productId: product.id,
        productName: product.name || product.id,
        barcode: product.barcode,
        reason: msg,
        cloudName: params.cloudinaryConfig?.cloudNameOverride,
        uploadPreset: params.cloudinaryConfig?.uploadPresetOverride,
        previousImageUrl: params.previousImageUrl,
        slotSuffix
      });
      return { ok: false, error: msg };
    }
  }

  try {
    const uploaded = await uploadProductImageToCloudinary({
      fileOrDataUrl: source,
      barcode: product.barcode,
      productId: product.id,
      slotSuffix: `img_${imageIndex}`,
      exactPublicId: targetPublicId,
      overwrite: true,
      invalidate: true,
      previousImageUrl: params.previousImageUrl,
      cloudNameOverride: params.cloudinaryConfig?.cloudNameOverride,
      uploadPresetOverride: params.cloudinaryConfig?.uploadPresetOverride,
      folderOverride: params.cloudinaryConfig?.folderOverride
    });
    removeImageRetryItem(product.id);
    return { ok: true, imageUrl: uploaded.image_url, slot };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'تعذر رفع الصورة إلى Cloudinary';
    upsertImageRetryItem({
      productId: product.id,
      productName: product.name || product.id,
      barcode: product.barcode,
      reason: msg,
      cloudName: params.cloudinaryConfig?.cloudNameOverride,
      uploadPreset: params.cloudinaryConfig?.uploadPresetOverride,
      previousImageUrl: params.previousImageUrl,
      localImageSource: isLocalUploadImageSource(source) ? source : undefined,
      slotSuffix
    });
    return { ok: false, error: msg };
  }
}

export async function publishProductsToCloudflareWorker(
  products: Product[],
  secretKeyOverride?: string,
  options?: CloudflarePublishOptions
): Promise<CloudflarePublishResult> {
  const secretKey = String(
    secretKeyOverride !== undefined ? secretKeyOverride : getStoredPublishKey()
  ).trim();

  const { assignedSlotsByProductId, nextFreeSlots } = allocatePublishSlotsForBatch({
    targetProducts: products,
    allProducts: options?.allProducts
  });

  const preparedProducts: CloudflarePreparedProduct[] = [];
  const localImageUpdates: Record<string, Partial<Product>> = {};
  const allImageWarnings: CloudflareImageWarning[] = [];
  const failedReasons: string[] = [];

  for (const product of products) {
    try {
      const assignedPublishSlot = assignedSlotsByProductId[product.id];
      const { prepared, localImagePatch, imageWarnings } = await prepareProductForCloudflarePublish(
        product,
        {
          ...options,
          assignedPublishSlot
        }
      );
      preparedProducts.push(prepared);
      if (localImagePatch && Object.keys(localImagePatch).length > 0) {
        localImageUpdates[product.id] = localImagePatch;
      }
      if (imageWarnings.length > 0) {
        allImageWarnings.push(...imageWarnings);
      }
    } catch (prepErr) {
      const detail = prepErr instanceof Error ? prepErr.message : 'خطأ في تجهيز المنتج';
      failedReasons.push(`${product.name || product.id}: ${detail}`);
    }
  }

  if (preparedProducts.length === 0) {
    return {
      ok: false,
      status: 0,
      message: failedReasons.length > 0 ? failedReasons[0] : 'لا توجد منتجات جاهزة للنشر',
      succeededCount: 0,
      failedCount: products.length,
      imageWarningCount: allImageWarnings.length,
      imageWarnings: allImageWarnings,
      failedReasons
    };
  }

  if (!isCloudflareEnabled()) {
    for (const prepared of preparedProducts) {
      const asProduct = {
        ...(prepared as unknown as Product),
        published: true,
        is_published: true
      };
      enqueueCloudflarePendingChange(
        buildCloudflarePendingChangeFromProduct({
          product: asProduct,
          action: 'publish',
          categories: options?.categories
        })
      );
    }
    saveFreePublishSlots(nextFreeSlots);
    return {
      ok: false,
      status: 0,
      queuedOffline: true,
      message: 'Cloudflare متوقف (OFF) — تم حفظ النشر في طابور الانتظار',
      publishedProducts: preparedProducts,
      localImageUpdates,
      succeededCount: 0,
      failedCount: products.length,
      imageWarningCount: allImageWarnings.length,
      imageWarnings: allImageWarnings,
      failedReasons: ['Cloudflare OFF']
    };
  }

  const bodyStr = JSON.stringify(preparedProducts);
  const bytesSent =
    typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(bodyStr).length : bodyStr.length;

  try {
    const response = await fetch(CLOUDFLARE_PUBLISH_WORKER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cle': secretKey
      },
      body: bodyStr
    });

    if (response.status === 401 || response.status === 403) {
      recordCloudflareOperation({
        type: 'publish',
        bytes: bytesSent,
        writeCount: 0,
        error: 'Clé incorrecte'
      });
      return {
        ok: false,
        status: response.status,
        message: 'Clé incorrecte',
        succeededCount: 0,
        failedCount: products.length,
        imageWarningCount: allImageWarnings.length,
        imageWarnings: allImageWarnings,
        failedReasons: ['Clé incorrecte']
      };
    }

    if (response.ok) {
      recordCloudflareOperation({
        type: 'publish',
        bytes: bytesSent,
        writeCount: preparedProducts.length,
        error: null
      });
      saveFreePublishSlots(nextFreeSlots);
      const imgWarnCount = allImageWarnings.length;
      const succeededCount = preparedProducts.length;
      const failedCount = Math.max(0, products.length - succeededCount);
      const summaryParts: string[] = [];
      if (products.length > 1 || imgWarnCount > 0 || failedCount > 0) {
        summaryParts.push(`نجح: ${succeededCount}`);
        if (failedCount > 0) summaryParts.push(`فشل: ${failedCount}`);
        if (imgWarnCount > 0) {
          summaryParts.push(`تحذير صور: ${imgWarnCount} (تنشرو بالصورة القديمة أو بلا صورة)`);
          summaryParts.push(`السبب: ${allImageWarnings[0].reason}`);
        }
        if (failedReasons.length > 0) {
          summaryParts.push(`السبب: ${failedReasons[0]}`);
        }
      }
      return {
        ok: true,
        status: response.status,
        message:
          summaryParts.length > 0
            ? `Publication réussie — ${summaryParts.join(' · ')}`
            : 'Publication réussie',
        publishedProducts: preparedProducts,
        localImageUpdates,
        succeededCount,
        failedCount,
        imageWarningCount: imgWarnCount,
        imageWarnings: allImageWarnings,
        failedReasons
      };
    }

    const errText = `Erreur (${response.status})`;
    recordCloudflareOperation({
      type: 'publish',
      bytes: bytesSent,
      writeCount: 0,
      error: errText
    });
    return {
      ok: false,
      status: response.status,
      message: `${errText} — نجح: 0 · فشل: ${products.length}`,
      succeededCount: 0,
      failedCount: products.length,
      imageWarningCount: allImageWarnings.length,
      imageWarnings: allImageWarnings,
      failedReasons: [errText, ...failedReasons]
    };
  } catch (err) {
    const netMsg = err instanceof Error ? err.message : 'Erreur réseau';
    recordCloudflareOperation({
      type: 'publish',
      bytes: bytesSent,
      writeCount: 0,
      error: netMsg
    });
    return {
      ok: false,
      status: 0,
      message: `${netMsg} — نجح: 0 · فشل: ${products.length}`,
      succeededCount: 0,
      failedCount: products.length,
      imageWarningCount: allImageWarnings.length,
      imageWarnings: allImageWarnings,
      failedReasons: [netMsg, ...failedReasons]
    };
  }
}

export interface WorkerPosCostProduct {
  id: string;
  cost: number;
  costPrice: number;
  name?: string;
  price?: number;
  stock?: number;
}

/**
 * Fetches POS product records INCLUDING `cost` / `costPrice` strictly via Cloudflare Worker
 * `?scope=pos` after verifying `x-cle` publish key. Never callable by unauthenticated visitors.
 */
export async function fetchPosProductsWithCostFromWorker(
  secretKeyOverride?: string
): Promise<{
  ok: boolean;
  status: number;
  products: WorkerPosCostProduct[];
  costById: Record<string, number>;
  error?: string;
}> {
  const secretKey = String(
    secretKeyOverride !== undefined ? secretKeyOverride : getStoredPublishKey()
  ).trim();

  if (!secretKey) {
    return {
      ok: false,
      status: 401,
      products: [],
      costById: {},
      error: 'مفتاح النشر مطلوب لقراءة ثمن الشراء من Worker'
    };
  }

  const baseUrl = CLOUDFLARE_PUBLISH_WORKER_URL.replace(/\/+$/, '');
  const endpoint = `${baseUrl}/products?scope=pos`;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'x-cle': secretKey,
        Accept: 'application/json'
      },
      cache: 'no-store'
    });

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        status: res.status,
        products: [],
        costById: {},
        error: 'Clé incorrecte'
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        products: [],
        costById: {},
        error: `Worker HTTP ${res.status}`
      };
    }

    const parsed = (await res.json()) as unknown;
    if (!Array.isArray(parsed)) {
      return {
        ok: false,
        status: res.status,
        products: [],
        costById: {},
        error: 'Worker returned non-array POS payload'
      };
    }

    const products: WorkerPosCostProduct[] = [];
    const costById: Record<string, number> = {};
    for (const raw of parsed) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const id = String(item.id ?? '').trim();
      if (!id) continue;
      const rawCost = Number(item.cost ?? item.costPrice ?? item.cost_price);
      const safeCost = Number.isFinite(rawCost) && rawCost >= 0 ? rawCost : 0;
      costById[id] = safeCost;
      products.push({
        id,
        cost: safeCost,
        costPrice: safeCost,
        ...(typeof item.name === 'string' ? { name: item.name } : {}),
        ...(item.price != null && Number.isFinite(Number(item.price))
          ? { price: Number(item.price) }
          : {}),
        ...(item.stock != null && Number.isFinite(Number(item.stock))
          ? { stock: Number(item.stock) }
          : {})
      });
    }

    return {
      ok: true,
      status: res.status,
      products,
      costById
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      products: [],
      costById: {},
      error: err instanceof Error ? err.message : 'Erreur réseau Worker'
    };
  }
}

