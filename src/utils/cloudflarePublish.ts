import type { Category, Product } from '../types';
import { resolveCategoryNames } from './categoryNames';
import { loadLocalImageDataUrlFromDirectoryData } from './capacitorProductImageFilesystem';
import { uploadProductImageToCloudinary } from './cloudinaryUpload';
import {
  allocatePublishSlotsForBatch,
  doesUrlMatchSlotImage,
  formatPublishSlotPublicId,
  saveFreePublishSlots
} from './publishSlots';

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
  imageIndex: 1 | 2 | 3;
  publishSlot: number;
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
  const expectedPublicId = formatPublishSlotPublicId(params.publishSlot, params.imageIndex);
  const alreadyMatchesExactSlot = doesUrlMatchSlotImage(
    existingPublic,
    params.publishSlot,
    params.imageIndex
  );

  // 1. Upload local source (data:image / blob:) if forced or not yet uploaded to this exact slot public_id
  const shouldUploadLocal =
    Boolean(localSource) && (Boolean(params.forceUploadLocal) || !alreadyMatchesExactSlot);

  if (shouldUploadLocal) {
    const uploaded = await uploadProductImageToCloudinary({
      fileOrDataUrl: localSource,
      barcode: params.product.barcode,
      productId: params.product.id,
      previousImageUrl: params.previousImageUrl || existingPublic || undefined,
      slotSuffix: params.slotSuffix,
      exactPublicId: expectedPublicId,
      overwrite: true,
      invalidate: true,
      cloudNameOverride: params.cloudinaryConfig?.cloudNameOverride,
      uploadPresetOverride: params.cloudinaryConfig?.uploadPresetOverride,
      folderOverride: params.cloudinaryConfig?.folderOverride
    });
    if (!isPublicHttpImageUrl(uploaded.image_url)) {
      throw new Error(`لم يتم إرجاع رابط Cloudinary صالح (${params.slotSuffix})`);
    }
    return { url: uploaded.image_url.trim(), uploadedNow: true };
  }

  // 2. If already uploaded to kadi_pos/slot_XXX/img_N and not forced, reuse URL without re-uploading
  if (alreadyMatchesExactSlot && existingPublic && !params.forceUploadLocal) {
    return { url: existingPublic, uploadedNow: false };
  }

  // 3. Check local Directory.Data file before fetching any existing remote URL
  if (params.tryDirectoryDataFallback && params.product.localImagePath) {
    const fromFs = await loadLocalImageDataUrlFromDirectoryData(params.product.localImagePath);
    if (fromFs) {
      const uploaded = await uploadProductImageToCloudinary({
        fileOrDataUrl: fromFs,
        barcode: params.product.barcode,
        productId: params.product.id,
        slotSuffix: params.slotSuffix,
        exactPublicId: expectedPublicId,
        overwrite: true,
        invalidate: true,
        cloudNameOverride: params.cloudinaryConfig?.cloudNameOverride,
        uploadPresetOverride: params.cloudinaryConfig?.uploadPresetOverride,
        folderOverride: params.cloudinaryConfig?.folderOverride
      });
      if (!isPublicHttpImageUrl(uploaded.image_url)) {
        throw new Error(`لم يتم إرجاع رابط Cloudinary صالح (${params.slotSuffix})`);
      }
      return { url: uploaded.image_url.trim(), uploadedNow: true };
    }
    if (!existingPublic) {
      throw new Error(`تعذر قراءة الصورة المحلية من ذاكرة الهاتف (${params.slotSuffix})`);
    }
  }

  // 4. Re-upload any existing unslotted or differently-slotted HTTP URL to kadi_pos/slot_XXX/img_N
  if (existingPublic) {
    const uploaded = await uploadProductImageToCloudinary({
      fileOrDataUrl: existingPublic,
      barcode: params.product.barcode,
      productId: params.product.id,
      previousImageUrl: existingPublic,
      slotSuffix: params.slotSuffix,
      exactPublicId: expectedPublicId,
      overwrite: true,
      invalidate: true,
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
  options?: CloudflarePublishOptions & { assignedPublishSlot?: number }
): Promise<{
  prepared: CloudflarePreparedProduct;
  localImagePatch?: Partial<Product>;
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

  // 1. Upload / resolve slot_1 -> kadi_pos/slot_XXX/img_1 FIRST
  let slot1Url = '';
  try {
    const slot1PublicCandidates = [product.imageUrl, product.image_url, product.image];
    const slot1LocalCandidates = [product.image, product.imageBase64];
    const slot1Res = await resolveSingleSlotToCloudinaryUrl({
      slotSuffix: 'slot_1',
      imageIndex: 1,
      publishSlot: assignedSlot,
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
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'تعذر رفع الصورة';
    throw new Error(`فشل رفع الصورة الأولى (slot_1) للمنتج "${productLabel}": ${detail}`);
  }

  // 2. Upload / resolve slot_2 -> kadi_pos/slot_XXX/img_2 SECOND (strict sequential order)
  let slot2Url = '';
  try {
    const hasExplicitSlot2Prop =
      Object.prototype.hasOwnProperty.call(product, 'imageProduct') ||
      Object.prototype.hasOwnProperty.call(product, 'image_2');
    const slot2Candidates = hasExplicitSlot2Prop
      ? [product.imageProduct, product.image_2]
      : [product.additionalImages?.[0]];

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
    throw new Error(`فشل رفع الصورة الثانية (slot_2) للمنتج "${productLabel}": ${detail}`);
  }

  // 3. Upload / resolve slot_3 -> kadi_pos/slot_XXX/img_3 THIRD (strict sequential order)
  let slot3Url = '';
  try {
    const hasExplicitSlot3Prop =
      Object.prototype.hasOwnProperty.call(product, 'imageUsage') ||
      Object.prototype.hasOwnProperty.call(product, 'image_3');
    const slot3Candidates = hasExplicitSlot3Prop
      ? [product.imageUsage, product.image_3]
      : [product.additionalImages?.[1]];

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
  delete clean.additionalImages;
  for (const key of Object.keys(clean)) {
    const val = clean[key];
    if (typeof val === 'string' && isLocalUploadImageSource(val)) {
      delete clean[key];
    }
  }

  if (slot2Url) {
    clean.imageProduct = slot2Url;
    clean.image_2 = slot2Url;
  } else {
    delete clean.imageProduct;
    delete clean.image_2;
    delete localImagePatch.imageProduct;
    delete localImagePatch.image_2;
  }

  if (slot3Url) {
    clean.imageUsage = slot3Url;
    clean.image_3 = slot3Url;
  } else {
    delete clean.imageUsage;
    delete clean.image_3;
    delete localImagePatch.imageUsage;
    delete localImagePatch.image_3;
  }

  const prepared: CloudflarePreparedProduct = {
    ...(clean as CloudflarePreparedProduct),
    id: product.id,
    name: product.name,
    category: exactCategory,
    categoryName: exactCategory,
    publishSlot: assignedSlot,
    published: true,
    is_published: true,
    images: orderedImages,
    imageUrl: firstImageUrl,
    image_url: firstImageUrl,
    image: firstImageUrl
  };

  return {
    prepared,
    localImagePatch
  };
}

export async function publishProductsToCloudflareWorker(
  products: Product[],
  secretKeyOverride?: string,
  options?: CloudflarePublishOptions
): Promise<CloudflarePublishResult> {
  const secretKey =
    secretKeyOverride !== undefined ? secretKeyOverride : getStoredPublishKey();

  const { assignedSlotsByProductId, nextFreeSlots } = allocatePublishSlotsForBatch({
    targetProducts: products,
    allProducts: options?.allProducts
  });

  const preparedProducts: CloudflarePreparedProduct[] = [];
  const localImageUpdates: Record<string, Partial<Product>> = {};

  try {
    for (const product of products) {
      const assignedPublishSlot = assignedSlotsByProductId[product.id];
      const { prepared, localImagePatch } = await prepareProductForCloudflarePublish(product, {
        ...options,
        assignedPublishSlot
      });
      preparedProducts.push(prepared);
      if (localImagePatch && Object.keys(localImagePatch).length > 0) {
        localImageUpdates[product.id] = localImagePatch;
      }
    }
  } catch (uploadErr) {
    const detail = uploadErr instanceof Error ? uploadErr.message : 'فشل رفع صور المنتج إلى Cloudinary';
    return {
      ok: false,
      status: 0,
      message: `الصورة ما ترفعاتش، المنتج ما تنشرش. عاود المحاولة من بعد ما تصلح Cloudinary. (${detail})`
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
      saveFreePublishSlots(nextFreeSlots);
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
