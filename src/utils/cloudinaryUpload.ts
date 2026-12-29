import {
  convertAndCompressAnyProductImage,
  DetectedImageFormat,
  detectImageFormatLabel,
  formatImageTypeLabelMessage,
  MAX_CLOUDINARY_IMAGE_BYTES,
  MAX_CLOUDINARY_IMAGE_DIM,
  MAX_PRODUCT_JPEG_UPLOAD_BYTES,
  prepareImageForCloudinary800x800,
  STANDARD_IMAGE_JPEG_QUALITY
} from './imageUtils';

export const DEFAULT_CLOUDINARY_CLOUD_NAME = 'jrrehjj6';
export const DEFAULT_CLOUDINARY_UPLOAD_PRESET = 'kadi-pos-upload';
export const DEFAULT_CLOUDINARY_FOLDER = 'kadi-pos';

export interface CloudinaryPublicConfig {
  configured: boolean;
  hasCloudName: boolean;
  cloudName: string;
  uploadPreset: string;
  folder: string;
}

export interface CloudinaryEnvStatus {
  isReady: boolean;
  cloudName: string;
  uploadPreset: string;
  folder: string;
  mode: 'server-signed' | 'unsigned-preset';
  missingVars: string[];
  errorMessageAr: string;
  errorMessageEn: string;
}

export interface UploadProductToCloudinaryParams {
  fileOrDataUrl: File | Blob | string;
  barcode?: string;
  productId: string;
  slotSuffix?: string;
  exactPublicId?: string;
  overwrite?: boolean;
  invalidate?: boolean;
  previousImageUrl?: string;
  cloudNameOverride?: string;
  uploadPresetOverride?: string;
  folderOverride?: string;
}

export interface UploadProductToCloudinaryResult {
  ok: true;
  image_url: string;
  previewDataUrl: string;
  public_id: string;
  fileName: string;
  folder: string;
  width: number;
  height: number;
  byteLength: number;
  mode: 'server-signed' | 'unsigned-preset';
  detectedType?: DetectedImageFormat;
  convertedFromHeic?: boolean;
}

let clientCloudinarySeq = 0;

export function sanitizeCloudinaryPublicId(
  barcode?: string,
  productId?: string,
  slotSuffix?: string
): string {
  const cleanId = String(productId || barcode || 'product')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '') || 'product';

  const cleanSlot = String(slotSuffix || 'slot_1').trim().toLowerCase();
  let imgName = 'img_1';
  if (
    cleanSlot === 'slot_2' ||
    cleanSlot === 'img_2' ||
    cleanSlot === 'imageproduct' ||
    cleanSlot === 'product' ||
    cleanSlot === 'secondary'
  ) {
    imgName = 'img_2';
  } else if (
    cleanSlot === 'slot_3' ||
    cleanSlot === 'img_3' ||
    cleanSlot === 'imageusage' ||
    cleanSlot === 'usage' ||
    cleanSlot === 'tertiary'
  ) {
    imgName = 'img_3';
  }

  return `kadi_pos/${cleanId}/${imgName}`;
}

export function isForbiddenSlotImageUrl(value?: string | null): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    /(?:^|\/)kadi_pos\/slot_\d+(?:\/|$|\.)/i.test(trimmed) ||
    /(?:^|\/)slot_\d+(?:\/|$|\.)/i.test(trimmed) ||
    /publish_slot/i.test(trimmed)
  );
}

export function resolveCloudinaryFilename(
  barcode?: string,
  productId?: string,
  slotSuffix?: string
): string {
  return `${sanitizeCloudinaryPublicId(barcode, productId, slotSuffix)}.jpg`;
}

export function sanitizeCloudinaryFolder(folder?: string): string {
  const cleaned = String(folder || DEFAULT_CLOUDINARY_FOLDER)
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9_/-]/g, '');
  return cleaned || DEFAULT_CLOUDINARY_FOLDER;
}

export function extractCloudinaryPublicIdFromUrl(imageUrl?: string): string {
  const raw = String(imageUrl || '').trim();
  if (!/^https?:\/\/res\.cloudinary\.com\//i.test(raw)) {
    return '';
  }
  try {
    const url = new URL(raw);
    const uploadIdx = url.pathname.indexOf('/upload/');
    if (uploadIdx === -1) return '';
    let remainder = url.pathname.slice(uploadIdx + '/upload/'.length);
    const parts = remainder.split('/').filter(Boolean);
    while (parts.length > 1 && (/^v\d+$/.test(parts[0]) || parts[0].includes(','))) {
      parts.shift();
    }
    remainder = parts.join('/');
    return remainder.replace(/\.[a-z0-9]{2,5}$/i, '');
  } catch {
    return '';
  }
}

export function getEnvCloudinaryConfig(): {
  cloudName: string;
  uploadPreset: string;
  folder: string;
} {
  const viteEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env as Record<string, string | undefined>)
      : {};
  const cloudName =
    String(viteEnv.VITE_CLOUDINARY_CLOUD_NAME || '').trim() ||
    DEFAULT_CLOUDINARY_CLOUD_NAME;
  const uploadPreset =
    String(viteEnv.VITE_CLOUDINARY_UPLOAD_PRESET || '').trim() ||
    DEFAULT_CLOUDINARY_UPLOAD_PRESET;
  const folder = sanitizeCloudinaryFolder(
    viteEnv.VITE_CLOUDINARY_FOLDER || DEFAULT_CLOUDINARY_FOLDER
  );
  return { cloudName, uploadPreset, folder };
}

export function getCloudinaryEnvStatus(params?: {
  cloudNameOverride?: string;
  uploadPresetOverride?: string;
  folderOverride?: string;
  serverConfig?: CloudinaryPublicConfig | null;
}): CloudinaryEnvStatus {
  const envCfg = getEnvCloudinaryConfig();
  const cloudName = String(
    params?.cloudNameOverride ||
      params?.serverConfig?.cloudName ||
      envCfg.cloudName ||
      DEFAULT_CLOUDINARY_CLOUD_NAME
  ).trim();
  const uploadPreset = String(
    params?.uploadPresetOverride ||
      params?.serverConfig?.uploadPreset ||
      envCfg.uploadPreset ||
      DEFAULT_CLOUDINARY_UPLOAD_PRESET
  ).trim();
  const folder = sanitizeCloudinaryFolder(
    params?.folderOverride ||
      params?.serverConfig?.folder ||
      envCfg.folder ||
      DEFAULT_CLOUDINARY_FOLDER
  );

  const missingVars: string[] = [];
  if (!cloudName) {
    missingVars.push('VITE_CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_CLOUD_NAME');
  }
  if (!uploadPreset) {
    missingVars.push('CLOUDINARY_UPLOAD_PRESET');
  }
  if (!folder) {
    missingVars.push('CLOUDINARY_FOLDER');
  }

  const isReady = missingVars.length === 0;
  const mode: 'server-signed' | 'unsigned-preset' = params?.serverConfig?.configured
    ? 'server-signed'
    : 'unsigned-preset';

  const errorMessageAr = isReady
    ? ''
    : `إعدادات Cloudinary مفقودة في البيئة (.env): ${missingVars.join(' / ')}. يرجى ضبطها وتفعيل Unsigned Upload Preset باسم "${uploadPreset || DEFAULT_CLOUDINARY_UPLOAD_PRESET}".`;
  const errorMessageEn = isReady
    ? ''
    : `Missing Cloudinary environment configuration (${missingVars.join(', ')}). Configure them in .env and ensure Unsigned Upload Preset "${uploadPreset || DEFAULT_CLOUDINARY_UPLOAD_PRESET}" exists in Cloudinary.`;

  return {
    isReady,
    cloudName,
    uploadPreset,
    folder,
    mode,
    missingVars,
    errorMessageAr,
    errorMessageEn
  };
}

let cachedServerConfig: CloudinaryPublicConfig | null = null;

export function clearCloudinaryConfigCache(): void {
  cachedServerConfig = null;
}

export async function fetchCloudinaryConfig(force = false): Promise<CloudinaryPublicConfig> {
  if (cachedServerConfig && !force && cachedServerConfig.cloudName) {
    return cachedServerConfig;
  }
  const envCfg = getEnvCloudinaryConfig();
  const fallback: CloudinaryPublicConfig = {
    configured: false,
    hasCloudName: Boolean(envCfg.cloudName),
    cloudName: envCfg.cloudName,
    uploadPreset: envCfg.uploadPreset,
    folder: envCfg.folder
  };

  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const res = await fetch('/api/cloudinary/config', {
      method: 'GET',
      credentials: 'same-origin'
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return fallback;
    }
    const json = (await res.json()) as Partial<CloudinaryPublicConfig>;
    cachedServerConfig = {
      configured: Boolean(json.configured),
      hasCloudName: Boolean(json.cloudName || envCfg.cloudName),
      cloudName: String(json.cloudName || envCfg.cloudName || '').trim(),
      uploadPreset: String(
        json.uploadPreset || envCfg.uploadPreset || DEFAULT_CLOUDINARY_UPLOAD_PRESET
      ).trim(),
      folder: sanitizeCloudinaryFolder(json.folder || envCfg.folder)
    };
    return cachedServerConfig;
  } catch {
    return fallback;
  }
}

export async function deleteCloudinaryProductImage(params: {
  barcode?: string;
  productId: string;
  slotSuffix?: string;
  previousImageUrl?: string;
  cloudNameOverride?: string;
  folderOverride?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const envCfg = getEnvCloudinaryConfig();
  const folder = sanitizeCloudinaryFolder(params.folderOverride || envCfg.folder);
  const extracted =
    params.previousImageUrl && !isForbiddenSlotImageUrl(params.previousImageUrl)
      ? extractCloudinaryPublicIdFromUrl(params.previousImageUrl)
      : undefined;
  const publicId =
    extracted && !isForbiddenSlotImageUrl(extracted)
      ? extracted
      : sanitizeCloudinaryPublicId(params.barcode, params.productId, params.slotSuffix || 'img_1');

  try {
    const res = await fetch('/api/cloudinary/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      credentials: 'same-origin',
      body: JSON.stringify({
        barcode: params.barcode,
        productId: params.productId,
        publicId,
        cloudNameOverride: params.cloudNameOverride,
        folderOverride: folder
      })
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) return false;
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

function formatUnsignedCloudinaryError(
  rawMessage: string,
  status: number,
  cloudName: string,
  uploadPreset: string
): string {
  const clean = (rawMessage || '').trim();
  if (/upload preset.*not found|invalid upload_preset|preset must be whitelisted|unsigned/i.test(clean)) {
    return `السبب من Cloudinary: ${clean || 'Upload preset not found'} — الحساب: "${cloudName}"، الـ Preset: "${uploadPreset}". تحقق من إعدادات Cloudinary أو عدّل الاسم من إعدادات التطبيق.`;
  }
  if (/cloud_name|unknown cloud|not found/i.test(clean) && status === 401) {
    return `السبب من Cloudinary: ${clean || 'Invalid cloud_name'} — الحساب: "${cloudName}"، الـ Preset: "${uploadPreset}". تأكد من Cloud Name في إعدادات التطبيق.`;
  }
  if (clean) {
    return `السبب من Cloudinary (${status || 'error'}): ${clean} [Cloud: ${cloudName}, Preset: ${uploadPreset}]`;
  }
  return `فشل رفع الصورة إلى Cloudinary (HTTP ${status}, Cloud: "${cloudName}", Preset: "${uploadPreset}")`;
}

async function uploadViaUnsignedPreset(params: {
  cloudName: string;
  uploadPreset: string;
  folder: string;
  publicId: string;
  fileName: string;
  blob: Blob;
  includePublicId: boolean;
  omitFolder?: boolean;
  overwrite?: boolean;
  invalidate?: boolean;
}): Promise<{ secure_url: string; public_id: string }> {
  const form = new FormData();
  form.append('file', params.blob, params.fileName);
  form.append('upload_preset', params.uploadPreset);
  if (!params.omitFolder && params.folder) {
    form.append('folder', params.folder);
  }
  if (params.includePublicId) {
    form.append('public_id', params.publicId);
  }
  if (params.overwrite) {
    form.append('overwrite', 'true');
  }
  if (params.invalidate) {
    form.append('invalidate', 'true');
  }
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(params.cloudName)}/image/upload`,
    {
      method: 'POST',
      body: form
    }
  );
  const json = (await res.json().catch(() => ({}))) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };
  if (!res.ok || !json.secure_url) {
    throw new Error(
      formatUnsignedCloudinaryError(
        json?.error?.message || '',
        res.status,
        params.cloudName,
        params.uploadPreset
      )
    );
  }
  return {
    secure_url: json.secure_url,
    public_id:
      json.public_id ||
      (params.omitFolder || !params.folder ? params.publicId : `${params.folder}/${params.publicId}`)
  };
}

/**
 * Validates Cloudinary env configuration, resizes image to max 800x800 (<= 2MB),
 * uses server-signed delete+upload when server API keys are present or direct
 * Unsigned Upload Preset (`kadi-pos-upload`) when running unsigned, and returns `image_url`.
 */
export async function uploadProductImageToCloudinary(
  params: UploadProductToCloudinaryParams
): Promise<UploadProductToCloudinaryResult> {
  const detectedType = await detectImageFormatLabel(params.fileOrDataUrl);

  if (params.fileOrDataUrl instanceof File && params.fileOrDataUrl.size > 25 * 1024 * 1024) {
    throw new Error(formatImageTypeLabelMessage(detectedType, 'حجم ملف الصورة كبير جداً'));
  }

  const serverConfig = await fetchCloudinaryConfig();
  const envStatus = getCloudinaryEnvStatus({
    cloudNameOverride: params.cloudNameOverride,
    uploadPresetOverride: params.uploadPresetOverride,
    folderOverride: params.folderOverride,
    serverConfig
  });

  if (!envStatus.isReady) {
    throw new Error(formatImageTypeLabelMessage(detectedType, envStatus.errorMessageAr));
  }

  const prepared = await prepareImageForCloudinary800x800(
    params.fileOrDataUrl,
    MAX_CLOUDINARY_IMAGE_DIM,
    MAX_CLOUDINARY_IMAGE_BYTES,
    STANDARD_IMAGE_JPEG_QUALITY
  );

  const effectiveType = prepared.detectedType || detectedType;
  const folder = envStatus.folder;
  const uploadPreset = envStatus.uploadPreset;
  const effectiveCloudName = envStatus.cloudName;
  const rawExactPublicId = String(params.exactPublicId || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.(png|jpe?g|webp|gif)$/i, '')
    .replace(/[^a-zA-Z0-9_/-]/g, '');
  const cleanExactPublicId = isForbiddenSlotImageUrl(rawExactPublicId) ? '' : rawExactPublicId;
  const hasExactPublicId = cleanExactPublicId.length > 0;
  const publicId = hasExactPublicId
    ? cleanExactPublicId
    : sanitizeCloudinaryPublicId(params.barcode, params.productId, params.slotSuffix);
  const fileName = `${publicId.split('/').pop() || publicId}.jpg`;
  const cleanSlotForDelete = String(params.slotSuffix || '').trim();
  const isPrimaryOrCategorySlot =
    !hasExactPublicId &&
    (!cleanSlotForDelete || /^(box|slot_1|category_thumb)$/i.test(cleanSlotForDelete));
  const previousPublicId = isPrimaryOrCategorySlot
    ? extractCloudinaryPublicIdFromUrl(params.previousImageUrl)
    : '';
  const shouldOverwrite = hasExactPublicId ? params.overwrite ?? true : Boolean(params.overwrite);
  const shouldInvalidate = hasExactPublicId ? params.invalidate ?? true : Boolean(params.invalidate);

  // 1. If server API Key & Secret are configured, try signed `/api/cloudinary/upload` (fallback to unsigned preset on failure)
  if (typeof window !== 'undefined' && serverConfig.configured) {
    try {
      const serverRes = await fetch('/api/cloudinary/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          imageDataUrl: prepared.dataUrl,
          barcode: params.barcode,
          productId: params.productId,
          slotSuffix: params.slotSuffix,
          ...(hasExactPublicId ? { exactPublicId: cleanExactPublicId } : {}),
          overwrite: shouldOverwrite,
          invalidate: shouldInvalidate,
          previousPublicId,
          cloudNameOverride: effectiveCloudName,
          folderOverride: publicId.startsWith('kadi_pos/') ? '' : folder
        })
      });

      const contentType = serverRes.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = (await serverRes.json()) as {
          ok?: boolean;
          image_url?: string;
          public_id?: string;
          fileName?: string;
          folder?: string;
        };
        if (serverRes.ok && json.ok && json.image_url) {
          return {
            ok: true,
            image_url: json.image_url,
            previewDataUrl: prepared.dataUrl,
            public_id: json.public_id || (hasExactPublicId ? cleanExactPublicId : `${folder}/${publicId}`),
            fileName: json.fileName || fileName,
            folder: json.folder || (hasExactPublicId ? cleanExactPublicId.split('/').slice(0, -1).join('/') : folder),
            width: prepared.width,
            height: prepared.height,
            byteLength: prepared.byteLength,
            mode: 'server-signed',
            detectedType: effectiveType,
            convertedFromHeic: prepared.convertedFromHeic
          };
        }
      }
    } catch {
      // Fall back cleanly to unsigned upload preset `kadi-pos-upload`
    }
  }

  // 2. Upload via Cloudinary Unsigned Upload Preset (`kadi-pos-upload`, folder `kadi-pos`)
  try {
    const unsignedRes = await uploadViaUnsignedPreset({
      cloudName: effectiveCloudName,
      uploadPreset,
      folder: publicId.startsWith('kadi_pos/') ? '' : folder,
      publicId,
      fileName,
      blob: prepared.blob,
      includePublicId: true,
      omitFolder: publicId.startsWith('kadi_pos/') ? true : hasExactPublicId,
      overwrite: shouldOverwrite,
      invalidate: shouldInvalidate
    });
    return {
      ok: true,
      image_url: unsignedRes.secure_url,
      previewDataUrl: prepared.dataUrl,
      public_id: unsignedRes.public_id,
      fileName,
      folder: hasExactPublicId ? cleanExactPublicId.split('/').slice(0, -1).join('/') : folder,
      width: prepared.width,
      height: prepared.height,
      byteLength: prepared.byteLength,
      mode: 'unsigned-preset',
      detectedType: effectiveType,
      convertedFromHeic: prepared.convertedFromHeic
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (
      hasExactPublicId &&
      /(overwrite|invalidate|not allowed.*unsigned|unsigned.*(overwrite|invalidate))/i.test(msg)
    ) {
      try {
        const retryExactRes = await uploadViaUnsignedPreset({
          cloudName: effectiveCloudName,
          uploadPreset,
          folder,
          publicId,
          fileName,
          blob: prepared.blob,
          includePublicId: true,
          omitFolder: true,
          overwrite: false,
          invalidate: false
        });
        return {
          ok: true,
          image_url: retryExactRes.secure_url,
          previewDataUrl: prepared.dataUrl,
          public_id: retryExactRes.public_id,
          fileName,
          folder: cleanExactPublicId.split('/').slice(0, -1).join('/'),
          width: prepared.width,
          height: prepared.height,
          byteLength: prepared.byteLength,
          mode: 'unsigned-preset',
          detectedType: effectiveType,
          convertedFromHeic: prepared.convertedFromHeic
        };
      } catch (retryErr) {
        const retryMsg = retryErr instanceof Error ? retryErr.message : '';
        throw new Error(
          retryMsg.includes('نوع الصورة:')
            ? retryMsg
            : formatImageTypeLabelMessage(effectiveType, retryMsg || 'تعذر رفع الصورة إلى Cloudinary')
        );
      }
    }
    if (!hasExactPublicId && /public_id|overwrite|display_name|external/i.test(msg)) {
      try {
        const retryRes = await uploadViaUnsignedPreset({
          cloudName: effectiveCloudName,
          uploadPreset,
          folder,
          publicId,
          fileName,
          blob: prepared.blob,
          includePublicId: false
        });
        return {
          ok: true,
          image_url: retryRes.secure_url,
          previewDataUrl: prepared.dataUrl,
          public_id: retryRes.public_id,
          fileName,
          folder,
          width: prepared.width,
          height: prepared.height,
          byteLength: prepared.byteLength,
          mode: 'unsigned-preset',
          detectedType: effectiveType,
          convertedFromHeic: prepared.convertedFromHeic
        };
      } catch (retryErr) {
        const retryMsg = retryErr instanceof Error ? retryErr.message : '';
        throw new Error(
          retryMsg.includes('نوع الصورة:')
            ? retryMsg
            : formatImageTypeLabelMessage(effectiveType, retryMsg || 'تعذر رفع الصورة إلى Cloudinary')
        );
      }
    }
    throw new Error(
      msg.includes('نوع الصورة:')
        ? msg
        : formatImageTypeLabelMessage(effectiveType, msg || 'تعذر رفع الصورة إلى Cloudinary')
    );
  }
}

export function enforceCloudinaryJpg800Transform(url: string): string {
  const clean = (url || '').trim();
  if (!/^https?:\/\/res\.cloudinary\.com\//i.test(clean) || !clean.includes('/image/upload/')) {
    return clean;
  }
  if (clean.includes('/image/upload/c_limit,w_800')) {
    return clean;
  }
  return clean
    .replace('/image/upload/', '/image/upload/c_limit,w_800,h_800,q_75,f_jpg/')
    .replace(/\.[a-z0-9]{2,5}(\?.*)?$/i, '.jpg$1');
}

export interface SafeProductImageUploadResult {
  displayUrl: string;
  previewDataUrl: string;
  cloudUrl?: string;
  compressedBlob: Blob;
  byteLength: number;
  width: number;
  height: number;
  detectedType: DetectedImageFormat;
  convertedFromHeic: boolean;
  uploadedToCloud: boolean;
}

/**
 * Unified, never-rejecting product image picker processor & uploader:
 * 1. Accepts ANY image type (JPG, JPEG, PNG, WEBP, HEIC, HEIF, AVIF, etc.)
 * 2. Converts to JPEG, max 800x800, quality 0.75, < 200KB
 * 3. Immediately uploads to Cloudinary when online (and transforms remote URL to 800x800 q_75 f_jpg)
 * 4. Never rejects any image: falls back to local JPEG DataURL / ObjectURL so the image always displays in the product.
 */
export async function uploadAnyProductImageSafe(params: {
  fileOrDataUrl: File | Blob | string;
  barcode?: string;
  productId?: string;
  slotSuffix?: string;
  previousImageUrl?: string;
  cloudNameOverride?: string;
  uploadPresetOverride?: string;
  folderOverride?: string;
}): Promise<SafeProductImageUploadResult> {
  const prepared = await convertAndCompressAnyProductImage(
    params.fileOrDataUrl,
    MAX_CLOUDINARY_IMAGE_DIM,
    MAX_PRODUCT_JPEG_UPLOAD_BYTES,
    STANDARD_IMAGE_JPEG_QUALITY
  );

  const detectedType: DetectedImageFormat = prepared.detectedType || 'IMAGE';
  const pid = (params.productId || `prod_${Date.now()}`).trim();

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  const envStatus = getCloudinaryEnvStatus({
    cloudNameOverride: params.cloudNameOverride,
    uploadPresetOverride: params.uploadPresetOverride,
    folderOverride: params.folderOverride
  });

  if (isOnline && envStatus.isReady && prepared.blob && prepared.blob.size > 0) {
    try {
      // Try signed upload first if server has signed credentials
      const serverConfig = await fetchCloudinaryConfig().catch(() => null);
      if (
        typeof window !== 'undefined' &&
        serverConfig?.configured &&
        prepared.dataUrl.startsWith('data:image/') &&
        !prepared.needsServerConversion
      ) {
        try {
          const signedRes = await fetch('/api/cloudinary/upload', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest'
            },
            credentials: 'same-origin',
            body: JSON.stringify({
              imageDataUrl: prepared.dataUrl,
              barcode: params.barcode,
              productId: pid,
              slotSuffix: params.slotSuffix,
              previousPublicId:
                !params.slotSuffix || /^(box|slot_1|category_thumb)$/i.test(params.slotSuffix)
                  ? extractCloudinaryPublicIdFromUrl(params.previousImageUrl)
                  : '',
              cloudNameOverride: envStatus.cloudName,
              folderOverride: envStatus.folder
            })
          });
          if (signedRes.ok) {
            const signedJson = (await signedRes.json().catch(() => ({}))) as {
              ok?: boolean;
              image_url?: string;
            };
            if (signedJson.ok && signedJson.image_url) {
              const finalCloudUrl = enforceCloudinaryJpg800Transform(signedJson.image_url);
              return {
                displayUrl: finalCloudUrl,
                previewDataUrl: prepared.dataUrl || finalCloudUrl,
                cloudUrl: finalCloudUrl,
                compressedBlob: prepared.blob,
                byteLength: prepared.byteLength,
                width: prepared.width,
                height: prepared.height,
                detectedType,
                convertedFromHeic: Boolean(prepared.convertedFromHeic),
                uploadedToCloud: true
              };
            }
          }
        } catch {
          // Fall through cleanly to unsigned preset upload
        }
      }

      const publicId = sanitizeCloudinaryPublicId(params.barcode, pid, params.slotSuffix);
      const fileName = prepared.needsServerConversion
        ? params.fileOrDataUrl instanceof File && params.fileOrDataUrl.name
          ? params.fileOrDataUrl.name
          : `${publicId}.jpg`
        : `${publicId}.jpg`;

      let unsignedRes: { secure_url: string; public_id: string };
      try {
        unsignedRes = await uploadViaUnsignedPreset({
          cloudName: envStatus.cloudName,
          uploadPreset: envStatus.uploadPreset,
          folder: envStatus.folder,
          publicId,
          fileName,
          blob: prepared.blob,
          includePublicId: true
        });
      } catch {
        unsignedRes = await uploadViaUnsignedPreset({
          cloudName: envStatus.cloudName,
          uploadPreset: envStatus.uploadPreset,
          folder: envStatus.folder,
          publicId,
          fileName,
          blob: prepared.blob,
          includePublicId: false
        });
      }

      const finalCloudUrl = enforceCloudinaryJpg800Transform(unsignedRes.secure_url);
      return {
        displayUrl: finalCloudUrl,
        previewDataUrl: prepared.dataUrl || finalCloudUrl,
        cloudUrl: finalCloudUrl,
        compressedBlob: prepared.blob,
        byteLength: prepared.byteLength,
        width: prepared.width,
        height: prepared.height,
        detectedType,
        convertedFromHeic: Boolean(prepared.convertedFromHeic),
        uploadedToCloud: true
      };
    } catch {
      // Never reject: fall back cleanly to local compressed preview
    }
  }

  return {
    displayUrl: prepared.dataUrl,
    previewDataUrl: prepared.dataUrl,
    cloudUrl: undefined,
    compressedBlob: prepared.blob,
    byteLength: prepared.byteLength,
    width: prepared.width,
    height: prepared.height,
    detectedType,
    convertedFromHeic: Boolean(prepared.convertedFromHeic),
    uploadedToCloud: false
  };
}

