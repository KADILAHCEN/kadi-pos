import type { Category, Product } from '../types';
import {
  getStoredPublishKey,
  prepareProductForCloudflarePublish,
  publishProductsToCloudflareWorker,
  type CloudflarePublishCloudinaryConfig
} from './cloudflarePublish';
import {
  buildCloudflarePendingChangeFromProduct,
  enqueueCloudflarePendingChange,
  flushCloudflarePendingQueue,
  getCloudflarePendingStats,
  isCloudflareEnabled,
  loadCloudflarePendingQueue,
  sendCloudflareWorkerRequest
} from './cloudflareSyncControl';
import {
  buildCanonicalProductCloudPayload,
  computeNextProductSyncStamp,
  extractCloudinaryOnlyUrl,
  isManagedCloudinaryOrHttpUrl,
  pickChangedCanonicalFields,
  resolveCanonicalProductId,
  resolveProductSyncVersion
} from './productSyncMetadata';
import {
  enqueuePendingSyncItem,
  flushPendingSyncQueue,
  getPendingSyncStats,
  isSupabaseEnabled,
  loadPendingSyncQueue,
  loadSupabasePendingSyncIds,
  pushProductsBatchToSupabase,
  pushSingleProductToSupabase,
  saveProductEditDirectToSupabase,
  toCloudinaryOnlyImageUrl,
  type PendingProductSyncItem
} from './supabaseSync';
import { resolveCategoryNames } from './categoryNames';
import { getProductSoldCount, isProductManualBestseller } from './bestsellers';
import { doesLocalProductHaveImage } from './localSearchTools';
import {
  deleteCloudinaryProductImage,
  isForbiddenSlotImageUrl
} from './cloudinaryUpload';

export interface TargetSyncOutcome {
  attempted: boolean;
  ok: boolean;
  queued: boolean;
  enabled: boolean;
  status?: number;
  error?: string;
}

export interface DualSyncBatchResult {
  products: Product[];
  failedProducts?: Array<{ id: string; name: string; reason: string }>;
  supabase: TargetSyncOutcome;
  cloudflare: TargetSyncOutcome;
  anyOk: boolean;
  allEnabledOk: boolean;
  sharedImageUrl?: string;
}

export interface DualSyncSingleResult {
  product: Product;
  supabase: TargetSyncOutcome;
  cloudflare: TargetSyncOutcome;
  anyOk: boolean;
  allEnabledOk: boolean;
}

function isLocalDataOrBlobUrl(val?: string | null): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return /^data:image\//i.test(trimmed) || /^blob:/i.test(trimmed);
}

function buildSupabasePendingFromProduct(params: {
  product: Product;
  changedFields?: string[];
  patch?: Partial<Product>;
  imageChanged?: boolean;
  previousImageUrl?: string;
}): PendingProductSyncItem {
  const { product } = params;
  const resolvedCat = resolveCategoryNames({
    categoryId: product.categoryId,
    explicitName: product.categoryName,
    explicitNameFr: product.categoryNameFr,
    explicitNameEn: product.categoryNameEn
  });
  const imgUrl = toCloudinaryOnlyImageUrl(
    product.image_url || product.imageUrl || product.image
  );
  const img2 = toCloudinaryOnlyImageUrl(product.imageProduct || product.image_2);
  const img3 = toCloudinaryOnlyImageUrl(product.imageUsage || product.image_3);
  const updatedAtMs = Number(product.updatedAt) || Date.now();
  const cleanExpiry = (product.expiryDate ?? product.expiry_date ?? '').trim();

  return {
    id: product.id,
    canonicalId: resolveCanonicalProductId(product),
    syncVersion: resolveProductSyncVersion(product),
    changedFields: params.changedFields ? [...params.changedFields] : [],
    name: String(product.name || '').trim(),
    barcode: String(product.barcode || '').trim(),
    price: Math.max(0, Number(product.price) || 0),
    cost: Math.max(0, Number(product.costPrice) || 0),
    stock: Math.max(0, Number(product.stock) || 0),
    category: product.categoryId || 'general',
    ...(resolvedCat.categoryName && resolvedCat.categoryName !== 'أخرى'
      ? {
          category_name: resolvedCat.categoryName,
          category_name_fr: resolvedCat.categoryNameFr,
          category_name_en: resolvedCat.categoryNameEn
        }
      : {}),
    unit: product.unitType || 'piece',
    image_url: imgUrl,
    image_2: img2,
    image_3: img3,
    sold_count: getProductSoldCount(product),
    is_bestseller: isProductManualBestseller(product),
    is_published: Boolean(product.is_published ?? product.published ?? false),
    published: Boolean(product.is_published ?? product.published ?? false),
    imageChanged: Boolean(params.imageChanged),
    previousImageUrl: params.previousImageUrl,
    expiry_date: cleanExpiry || null,
    updated_at: new Date(updatedAtMs).toISOString(),
    queuedAt: Date.now(),
    ...(params.patch ? { patch: params.patch } : {})
  };
}

/**
 * Stamps monotonic `(updatedAt, syncVersion)` + `canonicalId` on a product mutation
 * so both Supabase and Cloudflare share identical conflict-resolution metadata.
 */
export function stampProductForDualSync(
  product: Product,
  previous?: Product | null
): Product {
  const { updatedAt, syncVersion } = computeNextProductSyncStamp(previous || product);
  const canonicalId = resolveCanonicalProductId(product);
  return {
    ...product,
    canonicalId,
    canonical_id: canonicalId,
    syncVersion,
    sync_version: syncVersion,
    updatedAt
  };
}

/**
 * Ensures any local/unslotted product image is uploaded ONCE to Cloudinary before
 * distributing the exact same Cloudinary HTTPS URL to BOTH Supabase & Cloudflare KV.
 */
export async function resolveProductImagesOnceForAllTargets(
  product: Product,
  options?: {
    categories?: Category[];
    allProducts?: Product[];
    cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
    forceUploadSlot1?: boolean;
  }
): Promise<{
  product: Product;
  localImagePatch?: Partial<Product>;
}> {
  const imgCheck = doesLocalProductHaveImage(product as unknown as Record<string, unknown>);
  if (!imgCheck.hasImage) {
    throw new Error(`المنتج "${product.name || product.id}" ليس لديه صورة. لا يمكن النشر بدون صورة.`);
  }

  const rawExistingMain = extractCloudinaryOnlyUrl(
    product.image_url || product.imageUrl || product.image
  );
  const existingMain =
    rawExistingMain && !isForbiddenSlotImageUrl(rawExistingMain) ? rawExistingMain : '';
  const hasLocal =
    isLocalDataOrBlobUrl(product.image) ||
    isLocalDataOrBlobUrl(product.imageBase64) ||
    isLocalDataOrBlobUrl(product.imageUrl) ||
    isLocalDataOrBlobUrl(product.image_url);
  const hasLocal2 = isLocalDataOrBlobUrl(product.imageProduct ?? product.image_2);
  const hasLocal3 = isLocalDataOrBlobUrl(product.imageUsage ?? product.image_3);

  if (
    !hasLocal &&
    !hasLocal2 &&
    !hasLocal3 &&
    !options?.forceUploadSlot1 &&
    existingMain &&
    isManagedCloudinaryOrHttpUrl(existingMain)
  ) {
    const cleanMain = existingMain;
    const raw2 = extractCloudinaryOnlyUrl(product.imageProduct || product.image_2);
    const clean2 = raw2 && !isForbiddenSlotImageUrl(raw2) ? raw2 : '';
    const raw3 = extractCloudinaryOnlyUrl(product.imageUsage || product.image_3);
    const clean3 = raw3 && !isForbiddenSlotImageUrl(raw3) ? raw3 : '';
    const merged: Product = {
      ...product,
      image: cleanMain,
      imageUrl: cleanMain,
      image_url: cleanMain,
      ...(clean2 ? { imageProduct: clean2, image_2: clean2 } : {}),
      ...(clean3 ? { imageUsage: clean3, image_3: clean3 } : {})
    };
    return {
      product: merged,
      localImagePatch: {
        image: cleanMain,
        imageUrl: cleanMain,
        image_url: cleanMain,
        ...(clean2 ? { imageProduct: clean2, image_2: clean2 } : {}),
        ...(clean3 ? { imageUsage: clean3, image_3: clean3 } : {})
      }
    };
  }

  const { prepared, localImagePatch } = await prepareProductForCloudflarePublish(product, {
    categories: options?.categories,
    allProducts: options?.allProducts,
    cloudinaryConfig: options?.cloudinaryConfig,
    forceUploadSlot1: options?.forceUploadSlot1
  });

  const rawFinalUrl = prepared.imageUrl || localImagePatch?.image || localImagePatch?.image_url || '';
  const finalUrl = !isForbiddenSlotImageUrl(rawFinalUrl) ? rawFinalUrl.trim() : '';
  if (!finalUrl || isLocalDataOrBlobUrl(finalUrl) || !/^https?:\/\//i.test(finalUrl)) {
    throw new Error(`فشل رفع صورة المنتج "${product.name || product.id}" إلى Cloudinary. لا يمكن النشر بدون صورة صالحة.`);
  }

  const merged: Product = {
    ...product,
    ...(localImagePatch || {}),
    publishSlot: prepared.publishSlot ?? product.publishSlot,
    image: finalUrl,
    imageUrl: finalUrl,
    image_url: finalUrl,
    ...(typeof prepared.imageProduct === 'string' && prepared.imageProduct && !isForbiddenSlotImageUrl(prepared.imageProduct)
      ? { imageProduct: prepared.imageProduct, image_2: prepared.imageProduct }
      : {}),
    ...(typeof prepared.imageUsage === 'string' && prepared.imageUsage && !isForbiddenSlotImageUrl(prepared.imageUsage)
      ? { imageUsage: prepared.imageUsage, image_3: prepared.imageUsage }
      : {})
  };

  return {
    product: merged,
    localImagePatch: {
      ...(localImagePatch || {}),
      image: finalUrl,
      imageUrl: finalUrl,
      image_url: finalUrl
    }
  };
}

/**
 * Publishes one or more products to BOTH Supabase & Cloudflare cleanly:
 * - Single Cloudinary upload reused identically in App, Supabase & Cloudflare
 * - If one target is OFF/down, the other completes immediately and the paused/failed target queues
 */
export async function publishProductsUnified(
  products: Product[],
  options?: {
    categories?: Category[];
    allProducts?: Product[];
    cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
    secretKeyOverride?: string;
    forceUploadSlot1?: boolean;
  }
): Promise<DualSyncBatchResult> {
  if (!Array.isArray(products) || products.length === 0) {
    return {
      products: [],
      supabase: { attempted: false, ok: true, queued: false, enabled: isSupabaseEnabled() },
      cloudflare: { attempted: false, ok: true, queued: false, enabled: isCloudflareEnabled() },
      anyOk: true,
      allEnabledOk: true
    };
  }

  // 1) Resolve Cloudinary URLs ONCE (kadi_pos/{productId}/img_1) and stamp identical metadata
  const resolvedProducts: Product[] = [];
  const failedProducts: Array<{ id: string; name: string; reason: string }> = [];
  for (const prod of products) {
    const prodName = String(prod.name || prod.id).trim();
    const imgCheck = doesLocalProductHaveImage(prod as unknown as Record<string, unknown>);
    if (!imgCheck.hasImage) {
      failedProducts.push({
        id: prod.id,
        name: prodName,
        reason: 'المنتج ليس لديه صورة — لا يمكن نشره بدون صورة'
      });
      void unpublishProductUnified(prod, { categories: options?.categories, secretKeyOverride: options?.secretKeyOverride });
      void deleteCloudinaryProductImage({
        productId: prod.id,
        barcode: prod.barcode,
        previousImageUrl: prod.image || prod.image_url || prod.imageUrl
      });
      continue;
    }

    try {
      const stampedBase = stampProductForDualSync(
        {
          ...prod,
          published: true,
          is_published: true
        },
        prod
      );
      const { product: withCloudinary } = await resolveProductImagesOnceForAllTargets(
        stampedBase,
        {
          categories: options?.categories,
          allProducts: options?.allProducts,
          cloudinaryConfig: options?.cloudinaryConfig,
          forceUploadSlot1: options?.forceUploadSlot1
        }
      );

      const finalUrl = String(withCloudinary.image_url || withCloudinary.imageUrl || '').trim();
      if (!finalUrl || !/^https?:\/\//i.test(finalUrl) || isForbiddenSlotImageUrl(finalUrl)) {
        throw new Error('لم يتم إرجاع رابط صورة Cloudinary صالح (بدون slot_)');
      }

      resolvedProducts.push({
        ...withCloudinary,
        image: finalUrl,
        imageUrl: finalUrl,
        image_url: finalUrl,
        published: true,
        is_published: true
      });
    } catch (err) {
      const reason =
        err instanceof Error && err.message
          ? err.message
          : `فشل رفع صورة المنتج "${prodName}" إلى Cloudinary`;
      failedProducts.push({ id: prod.id, name: prodName, reason });
    }
  }

  if (resolvedProducts.length === 0) {
    const firstReason =
      failedProducts[0]?.reason || 'لا يمكن نشر منتج بدون صورة صالحة';
    return {
      products: [],
      failedProducts,
      supabase: { attempted: false, ok: false, queued: false, enabled: isSupabaseEnabled(), error: firstReason },
      cloudflare: { attempted: false, ok: false, queued: false, enabled: isCloudflareEnabled(), error: firstReason },
      anyOk: false,
      allEnabledOk: false
    };
  }

  const supabaseEnabled = isSupabaseEnabled();
  const cloudflareEnabled = isCloudflareEnabled();
  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

  // 2) Push to Supabase & Cloudflare in parallel without blocking each other
  const supabaseTask = (async (): Promise<TargetSyncOutcome> => {
    if (!supabaseEnabled || !isOnline) {
      for (const p of resolvedProducts) {
        enqueuePendingSyncItem(
          buildSupabasePendingFromProduct({
            product: p,
            changedFields: ['published', 'is_published', 'image_url', 'price', 'stock', 'name'],
            patch: {
              published: true,
              is_published: true,
              price: p.price,
              stock: p.stock,
              name: p.name,
              ...(p.image_url ? { image: p.image_url, imageUrl: p.image_url, image_url: p.image_url } : {})
            }
          })
        );
      }
      return {
        attempted: false,
        ok: false,
        queued: true,
        enabled: supabaseEnabled,
        error: !supabaseEnabled ? 'Supabase متوقف (OFF) — تم حفظ النشر في الانتظار' : 'لا يوجد إنترنت'
      };
    }

    if (resolvedProducts.length === 1) {
      const res = await pushSingleProductToSupabase(resolvedProducts[0]);
      if (!res.cloudSynced) {
        enqueuePendingSyncItem(
          buildSupabasePendingFromProduct({
            product: resolvedProducts[0],
            changedFields: ['published', 'is_published', 'image_url', 'price', 'stock', 'name']
          })
        );
        return {
          attempted: true,
          ok: false,
          queued: true,
          enabled: true,
          error: res.error
        };
      }
      return { attempted: true, ok: true, queued: false, enabled: true };
    }

    const batchRes = await pushProductsBatchToSupabase(resolvedProducts);
    if (!batchRes.cloudSynced) {
      for (const p of resolvedProducts) {
        enqueuePendingSyncItem(buildSupabasePendingFromProduct({ product: p }));
      }
      return {
        attempted: true,
        ok: false,
        queued: true,
        enabled: true,
        error: batchRes.error
      };
    }
    return { attempted: true, ok: true, queued: false, enabled: true };
  })();

  const cloudflareTask = (async (): Promise<TargetSyncOutcome> => {
    const queueAllCloudflare = (err?: string): TargetSyncOutcome => {
      for (const p of resolvedProducts) {
        enqueueCloudflarePendingChange(
          buildCloudflarePendingChangeFromProduct({
            product: p,
            action: 'publish',
            categories: options?.categories,
            error: err
          })
        );
      }
      return {
        attempted: false,
        ok: false,
        queued: true,
        enabled: cloudflareEnabled,
        error: err
      };
    };

    if (!cloudflareEnabled) {
      return queueAllCloudflare('Cloudflare متوقف (OFF) — تم حفظ النشر في الانتظار');
    }
    if (!isOnline) {
      return queueAllCloudflare('لا يوجد إنترنت');
    }

    const secretKey =
      options?.secretKeyOverride !== undefined
        ? options.secretKeyOverride
        : getStoredPublishKey();
    if (!secretKey.trim()) {
      return queueAllCloudflare('مفتاح النشر Cloudflare غير مضبوط');
    }

    const cfRes = await publishProductsToCloudflareWorker(resolvedProducts, secretKey, {
      categories: options?.categories,
      allProducts: options?.allProducts,
      cloudinaryConfig: options?.cloudinaryConfig
    });

    if (!cfRes.ok) {
      for (const p of resolvedProducts) {
        enqueueCloudflarePendingChange(
          buildCloudflarePendingChangeFromProduct({
            product: p,
            action: 'publish',
            categories: options?.categories,
            error: cfRes.message
          })
        );
      }
      return {
        attempted: true,
        ok: false,
        queued: true,
        enabled: true,
        status: cfRes.status,
        error: cfRes.message
      };
    }

    return {
      attempted: true,
      ok: true,
      queued: false,
      enabled: true,
      status: cfRes.status
    };
  })();

  const [supabaseOutcome, cloudflareOutcome] = await Promise.all([supabaseTask, cloudflareTask]);

  const anyOk = supabaseOutcome.ok || cloudflareOutcome.ok;
  const allEnabledOk =
    (!supabaseEnabled || supabaseOutcome.ok) && (!cloudflareEnabled || cloudflareOutcome.ok);

  return {
    products: resolvedProducts,
    ...(failedProducts.length > 0 ? { failedProducts } : {}),
    supabase: supabaseOutcome,
    cloudflare: cloudflareOutcome,
    anyOk,
    allEnabledOk,
    sharedImageUrl: resolvedProducts[0]?.image_url || resolvedProducts[0]?.imageUrl || undefined
  };
}

/**
 * Unpublishes/hides one product from BOTH Supabase (`is_published = false`) & Cloudflare KV (`action: 'unpublish'`),
 * queueing independently whenever either target is OFF or temporarily unavailable.
 */
export async function unpublishProductUnified(
  product: Product,
  options?: {
    categories?: Category[];
    secretKeyOverride?: string;
    skipSupabase?: boolean;
    mode?: 'unpublish' | 'delete';
  }
): Promise<DualSyncSingleResult> {
  const isDeleteMode = options?.mode === 'delete';
  const hiddenProd = stampProductForDualSync(
    {
      ...product,
      published: false,
      is_published: false,
      ...(isDeleteMode ? { deleted: true } : {})
    },
    product
  );

  const supabaseEnabled = isSupabaseEnabled();
  const cloudflareEnabled = isCloudflareEnabled();
  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

  const supabaseTask = (async (): Promise<TargetSyncOutcome> => {
    if (options?.skipSupabase) {
      return {
        attempted: false,
        ok: true,
        queued: false,
        enabled: supabaseEnabled
      };
    }
    const patch: Partial<Product> = { published: false, is_published: false };
    if (!supabaseEnabled || !isOnline) {
      enqueuePendingSyncItem(
        buildSupabasePendingFromProduct({
          product: hiddenProd,
          changedFields: ['published', 'is_published'],
          patch
        })
      );
      return {
        attempted: false,
        ok: false,
        queued: true,
        enabled: supabaseEnabled,
        error: !supabaseEnabled ? 'Supabase متوقف (OFF) — تم حفظ الإخفاء في الانتظار' : 'لا يوجد إنترنت'
      };
    }

    const res = await saveProductEditDirectToSupabase({
      product: hiddenProd,
      imageChanged: false,
      patch
    });
    return {
      attempted: true,
      ok: res.cloudSynced,
      queued: !res.cloudSynced,
      enabled: true,
      error: res.error
    };
  })();

  const cloudflareTask = (async (): Promise<TargetSyncOutcome> => {
    const pendingChange = buildCloudflarePendingChangeFromProduct({
      product: hiddenProd,
      action: 'unpublish',
      changedFields: isDeleteMode ? ['published', 'is_published', 'deleted'] : ['published', 'is_published'],
      categories: options?.categories
    });
    if (isDeleteMode) {
      pendingChange.payload = {
        ...pendingChange.payload,
        deleted: true,
        published: false,
        is_published: false,
        action: 'unpublish'
      };
    }

    if (!cloudflareEnabled || !isOnline) {
      enqueueCloudflarePendingChange(pendingChange);
      return {
        attempted: false,
        ok: false,
        queued: true,
        enabled: cloudflareEnabled,
        error: !cloudflareEnabled ? 'Cloudflare متوقف (OFF) — تم حفظ الإخفاء في الانتظار' : 'لا يوجد إنترنت'
      };
    }

    const secretKey =
      options?.secretKeyOverride !== undefined
        ? options.secretKeyOverride
        : getStoredPublishKey();
    if (!secretKey.trim()) {
      enqueueCloudflarePendingChange({ ...pendingChange, lastError: 'مفتاح Cloudflare غير مضبوط' });
      return {
        attempted: false,
        ok: false,
        queued: true,
        enabled: true,
        error: 'مفتاح Cloudflare غير مضبوط'
      };
    }

    const cfRes = await sendCloudflareWorkerRequest({
      action: 'unpublish',
      payloads: [pendingChange.payload],
      secretKey,
      operationType: 'unpublish'
    });
    if (!cfRes.ok) {
      enqueueCloudflarePendingChange({ ...pendingChange, lastError: cfRes.error });
      return {
        attempted: true,
        ok: false,
        queued: true,
        enabled: true,
        status: cfRes.status,
        error: cfRes.error
      };
    }
    return { attempted: true, ok: true, queued: false, enabled: true, status: cfRes.status };
  })();

  const [supabaseOutcome, cloudflareOutcome] = await Promise.all([supabaseTask, cloudflareTask]);

  return {
    product: hiddenProd,
    supabase: supabaseOutcome,
    cloudflare: cloudflareOutcome,
    anyOk: supabaseOutcome.ok || cloudflareOutcome.ok,
    allEnabledOk:
      (!supabaseEnabled || supabaseOutcome.ok) && (!cloudflareEnabled || cloudflareOutcome.ok)
  };
}

/**
 * Updates changed fields (e.g. price, stock, name, image) across BOTH Supabase and Cloudflare
 * using delta payloads only and coalesced queues when a target is OFF/offline.
 */
export async function updateProductUnified(params: {
  product: Product;
  patch: Partial<Product>;
  categories?: Category[];
  allProducts?: Product[];
  cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
  imageChanged?: boolean;
  previousImageUrl?: string;
  pendingFile?: File | Blob | null;
  secretKeyOverride?: string;
  syncToCloudflare?: boolean;
}): Promise<DualSyncSingleResult> {
  const stampedProduct = stampProductForDualSync(params.product, params.product);
  const changedFields = Array.from(
    new Set(
      Object.keys(params.patch || {}).filter((k) => k !== 'updatedAt' && k !== 'updated_at')
    )
  );

  // If an image changed, upload ONCE to Cloudinary when online (unless pendingFile handled by saveProductEditDirectToSupabase)
  let productWithImage = stampedProduct;
  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (
    params.imageChanged &&
    !params.pendingFile &&
    isOnline &&
    (isLocalDataOrBlobUrl(stampedProduct.image) ||
      isLocalDataOrBlobUrl(stampedProduct.imageProduct ?? stampedProduct.image_2) ||
      isLocalDataOrBlobUrl(stampedProduct.imageUsage ?? stampedProduct.image_3))
  ) {
    try {
      const resolvedOnce = await resolveProductImagesOnceForAllTargets(stampedProduct, {
        categories: params.categories,
        allProducts: params.allProducts,
        cloudinaryConfig: params.cloudinaryConfig,
        forceUploadSlot1: true
      });
      productWithImage = resolvedOnce.product;
    } catch {
      // let saveProductEditDirectToSupabase handle local fallback/retry queue cleanly
    }
  }

  const normalizedPatch: Partial<Product> = { ...params.patch };
  if (productWithImage.image_url && isManagedCloudinaryOrHttpUrl(productWithImage.image_url)) {
    if (params.imageChanged || 'image' in normalizedPatch || 'imageUrl' in normalizedPatch || 'image_url' in normalizedPatch) {
      normalizedPatch.image = productWithImage.image_url;
      normalizedPatch.imageUrl = productWithImage.image_url;
      normalizedPatch.image_url = productWithImage.image_url;
    }
  }

  const supabaseEnabled = isSupabaseEnabled();
  const cloudflareEnabled = isCloudflareEnabled();
  const shouldUpdateCloudflare =
    params.syncToCloudflare ??
    Boolean(
      productWithImage.is_published ||
        productWithImage.published ||
        changedFields.includes('published') ||
        changedFields.includes('is_published')
    );

  // 1) Push delta to Supabase (saveProductEditDirectToSupabase handles offline/OFF queueing with coalescing!)
  const supaRes = await saveProductEditDirectToSupabase({
    product: productWithImage,
    imageChanged: Boolean(params.imageChanged) && !isManagedCloudinaryOrHttpUrl(productWithImage.image_url),
    previousImageUrl: params.previousImageUrl,
    pendingFile: params.pendingFile,
    patch: normalizedPatch
  });

  const finalProduct: Product = supaRes.product
    ? {
        ...productWithImage,
        ...supaRes.product,
        canonicalId: resolveCanonicalProductId(productWithImage),
        canonical_id: resolveCanonicalProductId(productWithImage),
        syncVersion: Math.max(
          resolveProductSyncVersion(productWithImage),
          resolveProductSyncVersion(supaRes.product)
        ),
        sync_version: Math.max(
          resolveProductSyncVersion(productWithImage),
          resolveProductSyncVersion(supaRes.product)
        )
      }
    : productWithImage;

  const supabaseOutcome: TargetSyncOutcome = {
    attempted: supabaseEnabled && isOnline,
    ok: supaRes.cloudSynced,
    queued: Boolean(supaRes.queuedOffline) || (!supaRes.cloudSynced && loadPendingSyncQueue().some((i) => i.id === finalProduct.id)),
    enabled: supabaseEnabled,
    error: supaRes.error
  };

  // 2) Push delta to Cloudflare if published or status toggled
  let cloudflareOutcome: TargetSyncOutcome = {
    attempted: false,
    ok: true,
    queued: false,
    enabled: cloudflareEnabled
  };

  if (shouldUpdateCloudflare) {
    const action: 'publish' | 'unpublish' | 'update' =
      finalProduct.is_published === false && (changedFields.includes('published') || changedFields.includes('is_published'))
        ? 'unpublish'
        : 'update';

    const canonical = buildCanonicalProductCloudPayload(finalProduct, {
      categories: params.categories
    });
    const deltaPayload = {
      ...pickChangedCanonicalFields(canonical, changedFields),
      action
    };

    const pendingItem = buildCloudflarePendingChangeFromProduct({
      product: finalProduct,
      action,
      changedFields,
      categories: params.categories
    });
    pendingItem.payload = deltaPayload;

    const secretKey =
      params.secretKeyOverride !== undefined
        ? params.secretKeyOverride
        : getStoredPublishKey();

    if (!cloudflareEnabled || !isOnline || !secretKey.trim()) {
      const reason = !cloudflareEnabled
        ? 'Cloudflare متوقف (OFF) — تم حفظ التحديث في الانتظار'
        : !isOnline
        ? 'لا يوجد إنترنت'
        : 'مفتاح Cloudflare غير مضبوط';
      enqueueCloudflarePendingChange({ ...pendingItem, lastError: reason });
      cloudflareOutcome = {
        attempted: false,
        ok: false,
        queued: true,
        enabled: cloudflareEnabled,
        error: reason
      };
    } else {
      const cfRes = await sendCloudflareWorkerRequest({
        action,
        payloads: [deltaPayload],
        secretKey,
        operationType: action === 'unpublish' ? 'unpublish' : 'update'
      });
      if (!cfRes.ok) {
        enqueueCloudflarePendingChange({ ...pendingItem, lastError: cfRes.error });
        cloudflareOutcome = {
          attempted: true,
          ok: false,
          queued: true,
          enabled: true,
          status: cfRes.status,
          error: cfRes.error
        };
      } else {
        cloudflareOutcome = {
          attempted: true,
          ok: true,
          queued: false,
          enabled: true,
          status: cfRes.status
        };
      }
    }
  }

  return {
    product: finalProduct,
    supabase: supabaseOutcome,
    cloudflare: cloudflareOutcome,
    anyOk: supabaseOutcome.ok || cloudflareOutcome.ok,
    allEnabledOk:
      (!supabaseEnabled || supabaseOutcome.ok) &&
      (!cloudflareEnabled || !shouldUpdateCloudflare || cloudflareOutcome.ok)
  };
}

/**
 * Flushes independent pending queues for Supabase and Cloudflare separately
 * (never touches the other target's queue).
 */
export async function flushAllCloudQueues(options?: {
  allProducts?: Product[];
  categories?: Category[];
  cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
  secretKeyOverride?: string;
}): Promise<{
  supabase: { syncedCount: number; remainingCount: number; updatedProducts: Product[] };
  cloudflare: { syncedCount: number; remainingCount: number; error?: string };
}> {
  const [supaRes, cfRes] = await Promise.all([
    isSupabaseEnabled()
      ? flushPendingSyncQueue(options?.allProducts || [])
      : Promise.resolve({
          syncedCount: 0,
          remainingCount: loadPendingSyncQueue().length,
          updatedProducts: [] as Product[]
        }),
    isCloudflareEnabled()
      ? flushCloudflarePendingQueue({
          allProducts: options?.allProducts,
          categories: options?.categories,
          cloudinaryConfig: options?.cloudinaryConfig,
          secretKeyOverride: options?.secretKeyOverride
        })
      : Promise.resolve({
          syncedCount: 0,
          remainingCount: loadCloudflarePendingQueue().length
        })
  ]);

  return { supabase: supaRes, cloudflare: cfRes };
}

/**
 * Safe 1-product verification helper:
 * Tests publishing/syncing ONE single product across enabled targets WITHOUT touching
 * or deleting any existing Supabase pending changes (e.g. the user's 31 pending changes).
 */
export async function testSingleProductDualSync(params: {
  product: Product;
  categories?: Category[];
  allProducts?: Product[];
  cloudinaryConfig?: CloudflarePublishCloudinaryConfig;
  secretKeyOverride?: string;
}): Promise<{
  ok: boolean;
  testedProductId: string;
  canonicalId: string;
  syncVersion: number;
  updatedAt: number;
  cloudinaryImageUrl: string;
  supabasePendingBefore: number;
  supabasePendingAfter: number;
  cloudflarePendingAfter: number;
  preservedExistingPending: boolean;
  result: DualSyncBatchResult;
}> {
  const beforePendingQueueIds = new Set(loadPendingSyncQueue().map((item) => item.id));
  const beforePendingIdSet = new Set(loadSupabasePendingSyncIds());
  const supabasePendingBefore = getPendingSyncStats().count;

  const result = await publishProductsUnified([params.product], {
    categories: params.categories,
    allProducts: params.allProducts,
    cloudinaryConfig: params.cloudinaryConfig,
    secretKeyOverride: params.secretKeyOverride
  });

  const tested = result.products[0] || params.product;
  const afterPendingQueueIds = new Set(loadPendingSyncQueue().map((item) => item.id));
  const afterPendingIdSet = new Set(loadSupabasePendingSyncIds());

  let preservedExistingPending = true;
  for (const existingId of beforePendingQueueIds) {
    if (existingId !== tested.id && !afterPendingQueueIds.has(existingId)) {
      preservedExistingPending = false;
      break;
    }
  }
  if (preservedExistingPending) {
    for (const existingId of beforePendingIdSet) {
      if (existingId !== tested.id && !afterPendingIdSet.has(existingId)) {
        preservedExistingPending = false;
        break;
      }
    }
  }

  const supabasePendingAfter = getPendingSyncStats().count;
  const cloudflarePendingAfter = getCloudflarePendingStats().count;

  return {
    ok: result.anyOk && preservedExistingPending,
    testedProductId: tested.id,
    canonicalId: resolveCanonicalProductId(tested),
    syncVersion: resolveProductSyncVersion(tested),
    updatedAt: Number(tested.updatedAt) || Date.now(),
    cloudinaryImageUrl: extractCloudinaryOnlyUrl(tested.image_url || tested.imageUrl || tested.image),
    supabasePendingBefore,
    supabasePendingAfter,
    cloudflarePendingAfter,
    preservedExistingPending,
    result
  };
}
