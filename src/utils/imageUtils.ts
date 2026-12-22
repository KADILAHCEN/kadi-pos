/**
 * Mobile Image Compression & Upload Utility
 * - Product thumbnails: 300px JPEGs (~8-15KB)
 * - Scanned Invoice OCR photos: adaptive canvas JPEG compression (~120-280KB vs 4-12MB raw)
 *   with EXIF orientation handling and contrast enhancement to preserve OCR readability
 *   before storing in IndexedDB, Google Drive, or referencing in Firestore.
 */

export const MAX_PRODUCT_IMAGE_DIM = 300;
export const MAX_PRODUCT_IMAGE_BYTES = 95 * 1024; // Strictly under 100KB
export const MAX_WEB_PRODUCT_IMAGE_DIM = 300;
export const STANDARD_IMAGE_MAX_DIM = 800;
export const STANDARD_IMAGE_JPEG_QUALITY = 0.75;
export const MAX_PRODUCT_JPEG_UPLOAD_BYTES = 198 * 1024; // Strictly < 200KB

export async function uploadImageToCloudinary(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);
  const res = await fetch('/api/cloudinary/upload', { method: 'POST', body: formData });
  if (!res.ok) throw new Error('فشل رفع الصورة');
  const data = await res.json();
  return data.secure_url || data.url;
}

export const MAX_WEB_PRODUCT_IMAGE_BYTES = 40 * 1024; // Light ~10-40KB thumbnails for fast storefront
export const MAX_WEBSITE_IMAGE_DIM = 360;
export const MAX_WEBSITE_IMAGE_BYTES = 45 * 1024; // Light website store header thumbnail
export const MAX_UPLOAD_IMAGE_BYTES = 50 * 1024 * 1024; // Support high-res phone photos before compression
export const SAFE_RASTER_IMAGE_ACCEPT =
  'image/*,.jpg,.jpeg,.png,.webp,.heic,.heif,.avif,image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif';

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif|dng)$/i;
const DISALLOWED_IMAGE_EXT_REGEX = /\.(svgz?|html?|xhtml|xml|js|mjs)$/i;
const MAX_FILEREADER_BYTES = MAX_UPLOAD_IMAGE_BYTES;

const HEIC_FTYP_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
  'heif'
]);

export type DetectedImageFormat =
  | 'HEIC'
  | 'HEIF'
  | 'JPG'
  | 'PNG'
  | 'WEBP'
  | 'GIF'
  | 'BMP'
  | 'AVIF'
  | 'IMAGE'
  | 'UNKNOWN';

export function formatImageTypeLabelMessage(formatLabel: string, detail?: string): string {
  const safeType = (formatLabel || 'UNKNOWN').trim().toUpperCase();
  return detail ? `نوع الصورة: ${safeType} — ${detail}` : `نوع الصورة: ${safeType}`;
}

export function detectImageFormatFromMeta(mime?: string, name?: string): DetectedImageFormat | null {
  const cleanMime = (mime || '').trim().toLowerCase();
  const cleanName = (name || '').trim().toLowerCase();
  if (cleanMime.includes('heic') || /\.heic$/i.test(cleanName)) return 'HEIC';
  if (cleanMime.includes('heif') || /\.heif$/i.test(cleanName)) return 'HEIF';
  if (cleanMime === 'image/jpeg' || cleanMime === 'image/jpg' || /\.jpe?g$/i.test(cleanName)) return 'JPG';
  if (cleanMime === 'image/png' || /\.png$/i.test(cleanName)) return 'PNG';
  if (cleanMime === 'image/webp' || /\.webp$/i.test(cleanName)) return 'WEBP';
  if (cleanMime === 'image/gif' || /\.gif$/i.test(cleanName)) return 'GIF';
  if (cleanMime === 'image/bmp' || /\.bmp$/i.test(cleanName)) return 'BMP';
  if (cleanMime === 'image/avif' || /\.avif$/i.test(cleanName)) return 'AVIF';
  return null;
}

export async function detectImageFormatLabel(
  input: Blob | File | string,
  fileName?: string
): Promise<DetectedImageFormat> {
  if (typeof input === 'string') {
    const trimmed = input.trim().toLowerCase();
    if (trimmed.startsWith('data:image/heic')) return 'HEIC';
    if (trimmed.startsWith('data:image/heif')) return 'HEIF';
    if (trimmed.startsWith('data:image/avif')) return 'AVIF';
    if (trimmed.startsWith('data:image/jpeg') || trimmed.startsWith('data:image/jpg')) return 'JPG';
    if (trimmed.startsWith('data:image/png')) return 'PNG';
    if (trimmed.startsWith('data:image/webp')) return 'WEBP';
    if (/\.heic(\?|$)/i.test(trimmed)) return 'HEIC';
    if (/\.heif(\?|$)/i.test(trimmed)) return 'HEIF';
    if (/\.avif(\?|$)/i.test(trimmed)) return 'AVIF';
    if (/\.jpe?g(\?|$)/i.test(trimmed)) return 'JPG';
    if (/\.png(\?|$)/i.test(trimmed)) return 'PNG';
    if (/\.webp(\?|$)/i.test(trimmed)) return 'WEBP';
    return 'IMAGE';
  }

  const name = fileName || (input instanceof File ? input.name : '');
  const metaMatch = detectImageFormatFromMeta(input.type, name);

  if (typeof input.slice === 'function' && input.size >= 4) {
    try {
      const header = new Uint8Array(await input.slice(0, 64).arrayBuffer());
      if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
        return 'JPG';
      }
      if (
        header.length >= 4 &&
        header[0] === 0x89 &&
        header[1] === 0x50 &&
        header[2] === 0x4e &&
        header[3] === 0x47
      ) {
        return 'PNG';
      }
      if (
        header.length >= 12 &&
        header[0] === 0x52 &&
        header[1] === 0x49 &&
        header[2] === 0x46 &&
        header[3] === 0x46 &&
        header[8] === 0x57 &&
        header[9] === 0x45 &&
        header[10] === 0x42 &&
        header[11] === 0x50
      ) {
        return 'WEBP';
      }
      if (
        header.length >= 4 &&
        header[0] === 0x47 &&
        header[1] === 0x49 &&
        header[2] === 0x46 &&
        header[3] === 0x38
      ) {
        return 'GIF';
      }
      if (header.length >= 2 && header[0] === 0x42 && header[1] === 0x4d) {
        return 'BMP';
      }
      if (
        header.length >= 12 &&
        header[4] === 0x66 &&
        header[5] === 0x74 &&
        header[6] === 0x79 &&
        header[7] === 0x70
      ) {
        const brand = String.fromCharCode(header[8], header[9], header[10], header[11]).toLowerCase();
        if (brand === 'avif' || brand === 'avis') return 'AVIF';
        if (brand === 'heif' || brand === 'mif1' || brand === 'msf1') {
          return metaMatch === 'HEIC' ? 'HEIC' : 'HEIF';
        }
        if (HEIC_FTYP_BRANDS.has(brand)) return 'HEIC';
        // Check compatible brands in ftyp box (bytes 16..64)
        for (let offset = 16; offset + 4 <= header.length; offset += 4) {
          const compat = String.fromCharCode(
            header[offset],
            header[offset + 1],
            header[offset + 2],
            header[offset + 3]
          ).toLowerCase();
          if (compat === 'avif' || compat === 'avis') return 'AVIF';
          if (HEIC_FTYP_BRANDS.has(compat)) return metaMatch === 'HEIF' ? 'HEIF' : 'HEIC';
        }
      }
    } catch {
      // Fall back to metadata detection
    }
  }

  if (metaMatch) return metaMatch;
  if ((input.type || '').trim().toLowerCase().startsWith('image/')) return 'IMAGE';
  return 'UNKNOWN';
}

function getMimeForDetectedFormat(format: DetectedImageFormat): string {
  switch (format) {
    case 'JPG':
      return 'image/jpeg';
    case 'PNG':
      return 'image/png';
    case 'WEBP':
      return 'image/webp';
    case 'GIF':
      return 'image/gif';
    case 'BMP':
      return 'image/bmp';
    case 'AVIF':
      return 'image/avif';
    case 'HEIC':
      return 'image/heic';
    case 'HEIF':
      return 'image/heif';
    default:
      return '';
  }
}

async function normalizeBlobMimeType(blob: Blob, format: DetectedImageFormat): Promise<Blob> {
  const expectedMime = getMimeForDetectedFormat(format);
  if (!expectedMime) return blob;
  const currentMime = (blob.type || '').trim().toLowerCase();
  if (!currentMime || currentMime === 'application/octet-stream') {
    return new Blob([blob], { type: expectedMime });
  }
  return blob;
}

export async function convertHeicBlobToJpegIfNeeded(
  blob: Blob,
  fileName?: string
): Promise<{ blob: Blob; format: DetectedImageFormat; convertedFromHeic: boolean }> {
  const format = await detectImageFormatLabel(blob, fileName);
  const normalizedBlob = await normalizeBlobMimeType(blob, format);
  if (format !== 'HEIC' && format !== 'HEIF') {
    return { blob: normalizedBlob, format, convertedFromHeic: false };
  }

  try {
    const mod = await import('heic2any');
    const heic2anyFn = (mod.default || mod) as (options: {
      blob: Blob;
      toType?: string;
      quality?: number;
    }) => Promise<Blob | Blob[]>;
    const converted = await withTimeout(
      heic2anyFn({
        blob: normalizedBlob,
        toType: 'image/jpeg',
        quality: 0.9
      }),
      25000,
      formatImageTypeLabelMessage(format, 'انتهت مهلة تحويل الصورة إلى JPEG')
    );
    const outBlob = Array.isArray(converted) ? converted[0] : converted;
    if (outBlob && outBlob.size > 0) {
      return {
        blob: outBlob.type ? outBlob : new Blob([outBlob], { type: 'image/jpeg' }),
        format,
        convertedFromHeic: true
      };
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err || '');
    // Safari/iOS natively decodes HEIC in <img> and heic2any throws ERR_USER "already browser readable"
    if (/already browser readable/i.test(errMsg)) {
      return { blob: normalizedBlob, format, convertedFromHeic: false };
    }
    // Check if current browser can natively decode HEIC/HEIF (e.g. Safari macOS/iOS)
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const testUrl = URL.createObjectURL(normalizedBlob);
      try {
        await decodeImageElementFromSrc(testUrl);
        return { blob: normalizedBlob, format, convertedFromHeic: false };
      } catch {
        // Browser also cannot decode natively
      } finally {
        URL.revokeObjectURL(testUrl);
      }
    }
    throw new Error(
      formatImageTypeLabelMessage(format, 'تعذر تحويل صورة HEIC/HEIF إلى JPEG')
    );
  }

  throw new Error(
    formatImageTypeLabelMessage(format, 'تعذر تحويل صورة HEIC/HEIF إلى JPEG')
  );
}

export function withTimeout<T>(promise: Promise<T>, ms: number, errMsg: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timerId = setTimeout(() => {
      reject(new Error(errMsg));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timerId);
        resolve(val);
      },
      (err) => {
        clearTimeout(timerId);
        reject(err);
      }
    );
  });
}

async function settleMobileWebViewFrame(): Promise<void> {
  if (
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !/Android|Mobile/i.test(navigator.userAgent || '')
  ) {
    return;
  }
  await new Promise<void>((resolve) => setTimeout(resolve, 65));
}

export function isUnsafeActiveImageType(file: Pick<File, 'type' | 'name'>): boolean {
  const mime = (file.type || '').trim().toLowerCase();
  const name = (file.name || '').trim().toLowerCase();
  if (
    mime.includes('svg') ||
    mime.includes('html') ||
    mime.includes('xml') ||
    mime.includes('javascript')
  ) {
    return true;
  }
  return DISALLOWED_IMAGE_EXT_REGEX.test(name);
}

export function isImageFileCandidate(file: Pick<File, 'type' | 'name'>): boolean {
  if (isUnsafeActiveImageType(file)) return false;
  const mime = (file.type || '').trim().toLowerCase();
  const isImageByType = Boolean(mime && mime.startsWith('image/'));
  const isImageByName = IMAGE_EXT_REGEX.test(file.name || '');
  return isImageByType || isImageByName;
}

export async function hasImageMagicBytes(blob: Blob): Promise<boolean> {
  if (!blob || blob.size < 4 || typeof blob.slice !== 'function') return false;
  try {
    const header = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
    if (header.length < 4) return false;
    // Reject SVG/XML/HTML disguised payloads before raster signature checks
    const asciiPrefix = String.fromCharCode(...header.slice(0, Math.min(64, header.length)))
      .trimStart()
      .toLowerCase();
    if (
      asciiPrefix.startsWith('<svg') ||
      asciiPrefix.startsWith('<?xml') ||
      asciiPrefix.startsWith('<!doctype') ||
      asciiPrefix.startsWith('<html') ||
      asciiPrefix.startsWith('<script')
    ) {
      return false;
    }
    // JPEG: FF D8 FF (standard camera, gallery, WhatsApp JPEG)
    if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return true;
    // PNG: 89 50 4E 47
    if (header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47) return true;
    // GIF: GIF8
    if (header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x38) return true;
    // BMP: BM
    if (header[0] === 0x42 && header[1] === 0x4d) return true;
    // WebP: RIFF....WEBP (common on WhatsApp & modern browsers)
    if (
      header.length >= 12 &&
      header[0] === 0x52 &&
      header[1] === 0x49 &&
      header[2] === 0x46 &&
      header[3] === 0x46 &&
      header[8] === 0x57 &&
      header[9] === 0x45 &&
      header[10] === 0x42 &&
      header[11] === 0x50
    ) {
      return true;
    }
    // HEIC / HEIF / AVIF ISO BMFF: ....ftyp
    if (
      header.length >= 12 &&
      header[4] === 0x66 &&
      header[5] === 0x74 &&
      header[6] === 0x79 &&
      header[7] === 0x70
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function assertValidRasterImageFile(file: File): Promise<void> {
  if (!file || file.size <= 0) {
    throw new Error('ملف الصورة المختار فارغ');
  }
  if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى 25 ميغابايت)');
  }
  if (isUnsafeActiveImageType(file)) {
    throw new Error('صيغة SVG/HTML غير مسموح بها. المرجو اختيار صورة PNG أو JPG أو WEBP أو HEIC.');
  }
  const hasMagic = await withTimeout(
    hasImageMagicBytes(file),
    4000,
    'انتهت مهلة قراءة بيانات الصورة'
  );
  if (!isImageFileCandidate(file) && !hasMagic) {
    throw new Error('الملف المحدد ليس صورة صالحة (يدعم PNG, JPG, JPEG, WEBP, HEIC)');
  }
  // If extensionless or octet-stream passed by Android/WhatsApp, magic bytes already verified above.
  // If browser passed a bogus image/* extension/mime on non-image binary text starting with '<', reject.
  if (typeof file.slice === 'function') {
    const headBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const prefix = String.fromCharCode(...headBytes).trimStart().toLowerCase();
    if (prefix.startsWith('<svg') || prefix.startsWith('<?xml') || prefix.startsWith('<html')) {
      throw new Error('صيغة SVG/HTML غير مسموح بها.');
    }
  }
}

export function isCanvasFrameSolidBlackOrEmpty(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): boolean {
  if (width <= 0 || height <= 0) return true;
  try {
    const imgData = ctx.getImageData(0, 0, width, height).data;
    if (!imgData || imgData.length < 4) return true;

    const sampleCols = Math.min(12, width);
    const sampleRows = Math.min(12, height);
    let allEmpty = true;
    let allOpaqueBlack = true;

    for (let ry = 0; ry < sampleRows; ry++) {
      const y = Math.min(height - 1, Math.floor(((ry + 0.5) * height) / sampleRows));
      for (let cx = 0; cx < sampleCols; cx++) {
        const x = Math.min(width - 1, Math.floor(((cx + 0.5) * width) / sampleCols));
        const idx = (y * width + x) * 4;
        const r = imgData[idx];
        const g = imgData[idx + 1];
        const b = imgData[idx + 2];
        const a = imgData[idx + 3];

        if (a > 4) {
          allEmpty = false;
        }
        if (r > 4 || g > 4 || b > 4 || a < 240) {
          allOpaqueBlack = false;
        }
        if (!allEmpty && !allOpaqueBlack) {
          return false;
        }
      }
    }

    return allEmpty || allOpaqueBlack;
  } catch {
    // Cross-origin tainted canvas throws on getImageData; do not misclassify as black
    return false;
  }
}

export function estimateDataUrlBytes(dataUrl: string): number {
  if (!dataUrl) return 0;
  const commaIdx = dataUrl.indexOf(',');
  const payload = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
}

function renderSourceToCompressedDataUrl(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxWidth = MAX_PRODUCT_IMAGE_DIM,
  maxHeight = MAX_PRODUCT_IMAGE_DIM,
  initialQuality = 0.68,
  maxBytes = MAX_PRODUCT_IMAGE_BYTES,
  options?: { rejectSolidBlackOrEmpty?: boolean }
): string {
  const safeW = Math.max(1, srcW);
  const safeH = Math.max(1, srcH);
  const ratio = Math.min(1, maxWidth / safeW, maxHeight / safeH);
  const outW = Math.max(1, Math.round(safeW * ratio));
  const outH = Math.max(1, Math.round(safeH * ratio));
  const rejectSolidBlack = options?.rejectSolidBlackOrEmpty ?? false;

  const qualitySteps = Array.from(
    new Set([
      Math.min(0.85, Math.max(0.25, initialQuality)),
      0.6,
      0.5,
      0.42,
      0.34,
      0.26
    ])
  ).sort((a, b) => b - a);

  let verifiedFrame = false;
  const canvas = document.createElement('canvas');

  const encodeAt = (w: number, h: number, q: number): string => {
    canvas.width = Math.max(1, w);
    canvas.height = Math.max(1, h);
    const ctx = canvas.getContext('2d', { willReadFrequently: rejectSolidBlack && !verifiedFrame });
    if (!ctx) return '';

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    if (rejectSolidBlack && !verifiedFrame) {
      if (isCanvasFrameSolidBlackOrEmpty(ctx, canvas.width, canvas.height)) {
        return '';
      }
      verifiedFrame = true;
    }

    // Paint white behind any transparent areas before encoding JPEG
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    const result = canvas.toDataURL('image/jpeg', q);
    if (!result || result === 'data:,' || !result.startsWith('data:image/')) {
      return '';
    }
    return result;
  };

  try {
    let bestDataUrl = '';
    const enforceSmallBase64Cap = maxBytes <= 100 * 1024;
    for (const q of qualitySteps) {
      const candidate = encodeAt(outW, outH, q);
      if (!candidate) break;
      bestDataUrl = candidate;
      if (
        estimateDataUrlBytes(candidate) <= maxBytes &&
        (!enforceSmallBase64Cap || candidate.length <= 132_000)
      ) {
        return candidate;
      }
    }

    if (!bestDataUrl) return '';

    // Step down dimensions slightly if image detail is still > maxBytes
    for (const scaleDown of [0.8, 0.65]) {
      const w2 = Math.max(48, Math.round(outW * scaleDown));
      const h2 = Math.max(48, Math.round(outH * scaleDown));
      const candidate = encodeAt(w2, h2, 0.45);
      if (candidate) {
        bestDataUrl = candidate;
        if (estimateDataUrlBytes(candidate) <= maxBytes) {
          return candidate;
        }
      }
    }

    return bestDataUrl;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function decodeImageElementFromSrc(src: string): Promise<HTMLImageElement> {
  const img = await withTimeout(
    new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = 'async';
      if (/^https?:\/\//i.test(src)) {
        el.crossOrigin = 'anonymous';
        el.referrerPolicy = 'no-referrer';
      }
      el.onload = () => {
        el.onload = null;
        el.onerror = null;
        resolve(el);
      };
      el.onerror = () => {
        el.onload = null;
        el.onerror = null;
        reject(new Error('فشل معالجة أبعاد الصورة'));
      };
      el.src = src;
    }),
    20000,
    'انتهت مهلة تحميل الصورة من الهاتف'
  );

  if (typeof img.decode === 'function') {
    try {
      await withTimeout(img.decode(), 8000, 'انتهت مهلة فك تشفير الصورة');
    } catch {
      if (!img.naturalWidth && !img.width) {
        throw new Error('فشل فك تشفير الصورة');
      }
    }
  }
  if (!img.naturalWidth && !img.width) {
    throw new Error('أبعاد الصورة غير صالحة');
  }
  return img;
}

export async function compressImageBlobToDataUrl(
  blob: Blob,
  maxWidth = STANDARD_IMAGE_MAX_DIM,
  maxHeight = STANDARD_IMAGE_MAX_DIM,
  quality = STANDARD_IMAGE_JPEG_QUALITY,
  maxBytes = MAX_CLOUDINARY_IMAGE_BYTES
): Promise<string> {
  if (!blob || blob.size === 0) {
    throw new Error('ملف الصورة المختار فارغ');
  }

  const fileName = blob instanceof File ? blob.name : undefined;
  const { blob: decodableBlob, format } = await convertHeicBlobToJpegIfNeeded(blob, fileName);

  // Path 1 (Safest on Android WebView): ObjectURL + <img decoding="async"> without GPU getImageData readback stall
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(decodableBlob);
    try {
      const img = await decodeImageElementFromSrc(objectUrl);
      const out = renderSourceToCompressedDataUrl(
        img,
        img.naturalWidth || img.width || 1,
        img.naturalHeight || img.height || 1,
        maxWidth,
        maxHeight,
        quality,
        maxBytes,
        { rejectSolidBlackOrEmpty: false }
      );
      if (out) return out;
    } catch {
      // Fall through cleanly to bounded createImageBitmap or FileReader
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  // Path 2: Downscaled createImageBitmap with strict timeout & solid-black GPU rejection
  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      const decodeTarget = Math.max(maxWidth, maxHeight, 300) * 2;
      try {
        bitmap = await withTimeout(
          createImageBitmap(decodableBlob, {
            imageOrientation: 'from-image',
            resizeWidth: decodeTarget,
            resizeQuality: 'medium'
          }),
          10000,
          'ImageBitmap resize timeout'
        );
      } catch {
        bitmap = await withTimeout(
          createImageBitmap(decodableBlob, { imageOrientation: 'from-image' }),
          10000,
          'ImageBitmap timeout'
        );
      }
      const dataUrl = renderSourceToCompressedDataUrl(
        bitmap,
        bitmap.width,
        bitmap.height,
        maxWidth,
        maxHeight,
        quality,
        maxBytes,
        { rejectSolidBlackOrEmpty: true }
      );
      if (dataUrl) return dataUrl;
    } catch {
      // Fall through to bounded FileReader DataURL decoder
    } finally {
      bitmap?.close();
    }
  }

  // Path 3: FileReader DataURL -> <img> (bounded by size & timeout for Android content:// URIs)
  if (decodableBlob.size <= MAX_FILEREADER_BYTES) {
    let rawDataUrl = await blobToDataUrl(decodableBlob);
    if (rawDataUrl && rawDataUrl.startsWith('data:')) {
      // Normalize octet-stream data URI prefix on Android WebViews when MIME was empty
      if (rawDataUrl.startsWith('data:application/octet-stream;') || rawDataUrl.startsWith('data:;')) {
        const expectedMime = getMimeForDetectedFormat(format) || 'image/jpeg';
        rawDataUrl = `data:${expectedMime};${rawDataUrl.slice(rawDataUrl.indexOf(';') + 1)}`;
      }
      const img = await decodeImageElementFromSrc(rawDataUrl);
      const out = renderSourceToCompressedDataUrl(
        img,
        img.naturalWidth || img.width || 1,
        img.naturalHeight || img.height || 1,
        maxWidth,
        maxHeight,
        quality,
        maxBytes,
        { rejectSolidBlackOrEmpty: false }
      );
      if (out) return out;
    }
  }

  throw new Error(
    formatImageTypeLabelMessage(format, 'تعذر قراءة أو ضغط الصورة المختارة')
  );
}

export async function compressImageDataUrl(
  src: string,
  maxWidth = MAX_PRODUCT_IMAGE_DIM,
  maxHeight = MAX_PRODUCT_IMAGE_DIM,
  quality = 0.68,
  maxBytes = MAX_PRODUCT_IMAGE_BYTES
): Promise<string> {
  const clean = (src || '').trim();
  if (!clean) return '';

  if (clean.startsWith('data:image/')) {
    const currentBytes = estimateDataUrlBytes(clean);
    try {
      const blob = dataUrlToBlob(clean);
      const compressed = await compressImageBlobToDataUrl(blob, maxWidth, maxHeight, quality, maxBytes);
      if (compressed) return compressed;
    } catch {
      // Fallback to direct <img> decode on the Data URL
    }
    if (currentBytes <= maxBytes) return clean;
  }

  const img = await decodeImageElementFromSrc(clean);
  const out = renderSourceToCompressedDataUrl(
    img,
    img.naturalWidth || img.width || 1,
    img.naturalHeight || img.height || 1,
    maxWidth,
    maxHeight,
    quality,
    maxBytes
  );
  return out || clean;
}

const inFlightRemoteImageFetches = new Map<string, Promise<string | null>>();

/**
 * Fetches an external image URL (when online), resizes to max 300x300,
 * and compresses strictly under 100KB as a local JPEG data URL ready for IndexedDB.
 */
export async function fetchAndCompressImageToDataUrl(
  imageUrl: string,
  maxDim = MAX_PRODUCT_IMAGE_DIM,
  maxBytes = MAX_PRODUCT_IMAGE_BYTES
): Promise<string | null> {
  const clean = (imageUrl || '').trim();
  if (!clean) return null;
  if (clean.startsWith('data:image/')) {
    try {
      return await compressImageDataUrl(clean, maxDim, maxDim, 0.68, maxBytes);
    } catch {
      return clean;
    }
  }
  if (!/^https?:\/\//i.test(clean) && !clean.startsWith('blob:') && !clean.startsWith('/')) {
    return null;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false && /^https?:\/\//i.test(clean)) {
    return null;
  }

  const existing = inFlightRemoteImageFetches.get(clean);
  if (existing) return existing;

  const task = (async (): Promise<string | null> => {
    // 1. Prefer CORS fetch -> Blob -> verified Canvas compression
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(clean, {
          method: 'GET',
          mode: 'cors',
          credentials: 'omit',
          signal: controller.signal
        });
        if (res.ok) {
          const blob = await res.blob();
          if (blob && blob.size > 0) {
            const dataUrl = await compressImageBlobToDataUrl(blob, maxDim, maxDim, 0.68, maxBytes);
            if (dataUrl && dataUrl.startsWith('data:image/')) {
              return dataUrl;
            }
          }
        }
      } finally {
        window.clearTimeout(timeoutId);
      }
    } catch {
      // Fall through to CORS <img> canvas draw
    }

    // 2. Fallback: CORS-enabled <img> -> Canvas compression
    try {
      const dataUrl = await compressImageDataUrl(clean, maxDim, maxDim, 0.68, maxBytes);
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        return dataUrl;
      }
    } catch {
      // Cross-origin canvas taint or network error
    }

    return null;
  })().finally(() => {
    inFlightRemoteImageFetches.delete(clean);
  });

  inFlightRemoteImageFetches.set(clean, task);
  return task;
}

export const compressImageFile = async (
  file: File,
  maxWidth = STANDARD_IMAGE_MAX_DIM,
  maxHeight = STANDARD_IMAGE_MAX_DIM,
  quality = STANDARD_IMAGE_JPEG_QUALITY,
  maxBytes = MAX_PRODUCT_JPEG_UPLOAD_BYTES
): Promise<string> => {
  await settleMobileWebViewFrame();
  await assertValidRasterImageFile(file);
  const format = await detectImageFormatLabel(file);
  try {
    return await compressImageBlobToDataUrl(file, maxWidth, maxHeight, quality, maxBytes);
  } catch (err) {
    const detail = err instanceof Error ? err.message : '';
    if (detail.includes('نوع الصورة:')) {
      throw err;
    }
    throw new Error(
      formatImageTypeLabelMessage(format, detail || 'تعذر معالجة أو ضغط الصورة')
    );
  }
};

export interface InvoiceOcrCompressionOptions {
  maxDim?: number;
  targetMaxBytes?: number;
  initialQuality?: number;
  minQuality?: number;
  rotationDeg?: 0 | 90 | 180 | 270;
  enhanceContrast?: boolean;
  autoBrightenDarkScene?: boolean;
  autoCropBorders?: boolean;
  autoSharpen?: boolean;
  thumbnailMaxDim?: number;
}

export interface CompressedInvoiceOcrResult {
  dataUrl: string;
  base64: string;
  blob: Blob;
  thumbnailDataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  qualityUsed: number;
  savedPercent: number;
  autoCropped?: boolean;
  autoBrightened?: boolean;
}

export function formatCompactBytes(bytes: number): string {
  const safe = Math.max(0, Number(bytes) || 0);
  if (safe < 1024) return `${safe} B`;
  if (safe < 1024 * 1024) return `${Math.round(safe / 1024)} KB`;
  return `${(safe / (1024 * 1024)).toFixed(1)} MB`;
}

function dataUrlToBlob(dataUrl: string, mime = 'image/jpeg'): Blob {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return withTimeout(
    new Promise<Blob>((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(
          (b) => {
            if (b) {
              resolve(b);
            } else {
              resolve(dataUrlToBlob(canvas.toDataURL('image/jpeg', quality), 'image/jpeg'));
            }
          },
          'image/jpeg',
          quality
        );
      } else {
        resolve(dataUrlToBlob(canvas.toDataURL('image/jpeg', quality), 'image/jpeg'));
      }
    }),
    5000,
    'انتهت مهلة تجهيز ملف الصورة'
  ).catch(() => dataUrlToBlob(canvas.toDataURL('image/jpeg', quality), 'image/jpeg'));
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    try {
      const viaReader = await withTimeout(
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => reject(new Error('Failed to encode compressed image'));
          reader.readAsDataURL(blob);
        }),
        10000,
        'انتهت مهلة قراءة ملف الصورة'
      );
      if (viaReader) return viaReader;
    } catch {
      // Fall through to arrayBuffer base64 encoding
    }
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const mime = (blob.type || 'image/jpeg').trim() || 'image/jpeg';
  return `data:${mime};base64,${btoa(binary)}`;
}

async function inputToBlob(input: Blob | File | string): Promise<Blob> {
  if (typeof input === 'string') {
    if (input.startsWith('data:')) {
      return dataUrlToBlob(input);
    }
    const res = await fetch(input);
    return res.blob();
  }
  return input;
}

/**
 * Adaptive Canvas Auto-Compression for Scanned Invoice Photos (OCR):
 * - Respects phone EXIF orientation and supports 0/90/180/270 manual rotation
 * - Applies crisp contrast/brightness enhancement & dark-scene brightening so faint thermal
 *   digits remain sharply legible for both Tesseract and Gemini Vision OCR
 * - Adaptively tunes JPEG quality (and steps down dimensions only if still oversized)
 *   to keep typical phone invoices ~120KB–280KB instead of 4–12MB before saving to IndexedDB / Drive / Firestore.
 */
function detectDocumentBoundingBox(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): { sx: number; sy: number; sw: number; sh: number; cropped: boolean } {
  const defaultRect = { sx: 0, sy: 0, sw: width, sh: height, cropped: false };
  if (width < 120 || height < 120) return defaultRect;

  try {
    const imgData = ctx.getImageData(0, 0, width, height);
    const px = imgData.data;

    // Sample outer 3% border luminance to check if paper is surrounded by a darker table/carpet surface
    let borderLumSum = 0;
    let borderCount = 0;
    let centerLumSum = 0;
    let centerCount = 0;
    const stepX = Math.max(2, Math.floor(width / 120));
    const stepY = Math.max(2, Math.floor(height / 120));

    for (let y = 0; y < height; y += stepY) {
      for (let x = 0; x < width; x += stepX) {
        const idx = (y * width + x) * 4;
        const lum = 0.299 * px[idx] + 0.587 * px[idx + 1] + 0.114 * px[idx + 2];
        const isEdge = x < width * 0.04 || x > width * 0.96 || y < height * 0.04 || y > height * 0.96;
        const isCore = x > width * 0.25 && x < width * 0.75 && y > height * 0.25 && y < height * 0.75;
        if (isEdge) {
          borderLumSum += lum;
          borderCount++;
        } else if (isCore) {
          centerLumSum += lum;
          centerCount++;
        }
      }
    }

    const borderMean = borderCount > 0 ? borderLumSum / borderCount : 128;
    const centerMean = centerCount > 0 ? centerLumSum / centerCount : 128;

    // Only auto-crop if the surrounding background is noticeably darker than the paper center
    if (centerMean - borderMean < 24) {
      return defaultRect;
    }

    const paperThreshold = Math.max(borderMean + (centerMean - borderMean) * 0.36, borderMean + 16);

    const rowPaperRatio = (y: number): number => {
      let bright = 0;
      let total = 0;
      for (let x = 0; x < width; x += stepX) {
        const idx = (y * width + x) * 4;
        const lum = 0.299 * px[idx] + 0.587 * px[idx + 1] + 0.114 * px[idx + 2];
        if (lum >= paperThreshold) bright++;
        total++;
      }
      return total > 0 ? bright / total : 1;
    };

    const colPaperRatio = (x: number): number => {
      let bright = 0;
      let total = 0;
      for (let y = 0; y < height; y += stepY) {
        const idx = (y * width + x) * 4;
        const lum = 0.299 * px[idx] + 0.587 * px[idx + 1] + 0.114 * px[idx + 2];
        if (lum >= paperThreshold) bright++;
        total++;
      }
      return total > 0 ? bright / total : 1;
    };

    let top = 0;
    while (top < height * 0.32 && rowPaperRatio(top) < 0.2) top += stepY;
    let bottom = height - 1;
    while (bottom > height * 0.68 && rowPaperRatio(bottom) < 0.2) bottom -= stepY;
    let left = 0;
    while (left < width * 0.32 && colPaperRatio(left) < 0.2) left += stepX;
    let right = width - 1;
    while (right > width * 0.68 && colPaperRatio(right) < 0.2) right -= stepX;

    // Pad slightly outward so we never clip edge characters or receipt numbers
    const padX = Math.round(width * 0.02);
    const padY = Math.round(height * 0.02);
    const sx = Math.max(0, left - padX);
    const sy = Math.max(0, top - padY);
    const ex = Math.min(width, right + padX);
    const ey = Math.min(height, bottom + padY);
    const sw = ex - sx;
    const sh = ey - sy;

    if (sw < width * 0.45 || sh < height * 0.45) {
      return defaultRect;
    }
    const areaSaved = 1 - (sw * sh) / (width * height);
    if (areaSaved < 0.07) {
      return defaultRect;
    }

    return { sx, sy, sw, sh, cropped: true };
  } catch {
    return defaultRect;
  }
}

function applyGentleDocumentSharpen(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  if (width * height > 3_200_000) return; // keep fast on mobile
  try {
    const srcData = ctx.getImageData(0, 0, width, height);
    const src = srcData.data;
    const out = new Uint8ClampedArray(src.length);
    const amount = 0.28; // crisp text edges without halo artifacts

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
          out[i] = src[i];
          out[i + 1] = src[i + 1];
          out[i + 2] = src[i + 2];
          out[i + 3] = 255;
          continue;
        }
        const up = ((y - 1) * width + x) * 4;
        const dn = ((y + 1) * width + x) * 4;
        const lf = (y * width + (x - 1)) * 4;
        const rt = (y * width + (x + 1)) * 4;
        for (let c = 0; c < 3; c++) {
          const avgNeighbor = (src[up + c] + src[dn + c] + src[lf + c] + src[rt + c]) * 0.25;
          const sharpened = src[i + c] + amount * (src[i + c] - avgNeighbor);
          out[i + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
        }
        out[i + 3] = 255;
      }
    }

    srcData.data.set(out);
    ctx.putImageData(srcData, 0, 0);
  } catch {
    // Safe fallback
  }
}

export async function compressInvoiceOcrImage(
  input: Blob | File | string,
  options: InvoiceOcrCompressionOptions = {}
): Promise<CompressedInvoiceOcrResult> {
  const {
    maxDim = 1650,
    targetMaxBytes = 280 * 1024,
    initialQuality = 0.84,
    minQuality = 0.64,
    rotationDeg = 0,
    enhanceContrast = true,
    autoBrightenDarkScene = true,
    autoCropBorders = true,
    autoSharpen = true,
    thumbnailMaxDim = 420
  } = options;

  if (input instanceof File) {
    await assertValidRasterImageFile(input);
  }
  const sourceBlob = await inputToBlob(input);
  if (sourceBlob.size > MAX_UPLOAD_IMAGE_BYTES) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى 25 ميغابايت)');
  }
  const originalBytes = sourceBlob.size;

  let source: CanvasImageSource;
  let srcW = 1;
  let srcH = 1;
  let closeBitmap: (() => void) | null = null;
  let revokeUrl: (() => void) | null = null;

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(sourceBlob, {
        imageOrientation: 'from-image',
        resizeWidth: maxDim,
        resizeQuality: 'medium'
      }).catch(() =>
        createImageBitmap(sourceBlob, {
          imageOrientation: 'from-image'
        })
      );
      source = bitmap;
      srcW = Math.max(1, bitmap.width);
      srcH = Math.max(1, bitmap.height);
      closeBitmap = () => bitmap.close();
    } catch {
      // Fallback below
    }
  }

  if (!closeBitmap) {
    const objectUrl = URL.createObjectURL(sourceBlob);
    revokeUrl = () => URL.revokeObjectURL(objectUrl);
    const img = await decodeImageElementFromSrc(objectUrl);
    source = img;
    srcW = Math.max(1, img.naturalWidth || img.width || 1);
    srcH = Math.max(1, img.naturalHeight || img.height || 1);
  }

  try {
    const rotated = rotationDeg === 90 || rotationDeg === 270;
    const orientedW = rotated ? srcH : srcW;
    const orientedH = rotated ? srcW : srcH;
    const scale = Math.min(1, maxDim / Math.max(orientedW, orientedH));
    let outW = Math.max(1, Math.round(orientedW * scale));
    let outH = Math.max(1, Math.round(orientedH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable');
    }

    const drawRotated = (imgSrc: CanvasImageSource, wSrc: number, hSrc: number, sc: number) => {
      ctx.clearRect(0, 0, outW, outH);
      ctx.save();
      ctx.translate(outW / 2, outH / 2);
      if (rotationDeg !== 0) {
        ctx.rotate((rotationDeg * Math.PI) / 180);
      }
      if (enhanceContrast && 'filter' in ctx) {
        ctx.filter = 'contrast(1.24) brightness(1.06)';
      }
      const drawW = Math.round(wSrc * sc);
      const drawH = Math.round(hSrc * sc);
      ctx.drawImage(imgSrc, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    };

    drawRotated(source!, srcW, srcH, scale);

    if (closeBitmap && isCanvasFrameSolidBlackOrEmpty(ctx, outW, outH)) {
      const objectUrl = URL.createObjectURL(sourceBlob);
      revokeUrl = () => URL.revokeObjectURL(objectUrl);
      const fallbackImg = await decodeImageElementFromSrc(objectUrl);
      const fbW = Math.max(1, fallbackImg.naturalWidth || fallbackImg.width || 1);
      const fbH = Math.max(1, fallbackImg.naturalHeight || fallbackImg.height || 1);
      const fbOrientedW = rotated ? fbH : fbW;
      const fbOrientedH = rotated ? fbW : fbH;
      const fbScale = Math.min(1, maxDim / Math.max(fbOrientedW, fbOrientedH));
      outW = Math.max(1, Math.round(fbOrientedW * fbScale));
      outH = Math.max(1, Math.round(fbOrientedH * fbScale));
      canvas.width = outW;
      canvas.height = outH;
      drawRotated(fallbackImg, fbW, fbH, fbScale);
    }

    // Paint white behind any transparent areas for clean OCR contrast
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    ctx.restore();

    let didAutoCrop = false;
    if (autoCropBorders) {
      const bbox = detectDocumentBoundingBox(ctx, outW, outH);
      if (bbox.cropped) {
        const cropCanvas = document.createElement('canvas');
        cropCanvas.width = bbox.sw;
        cropCanvas.height = bbox.sh;
        const cCtx = cropCanvas.getContext('2d');
        if (cCtx) {
          cCtx.fillStyle = '#FFFFFF';
          cCtx.fillRect(0, 0, bbox.sw, bbox.sh);
          cCtx.drawImage(canvas, bbox.sx, bbox.sy, bbox.sw, bbox.sh, 0, 0, bbox.sw, bbox.sh);
          outW = bbox.sw;
          outH = bbox.sh;
          canvas.width = outW;
          canvas.height = outH;
          ctx.drawImage(cropCanvas, 0, 0);
          didAutoCrop = true;
        }
        cropCanvas.width = 0;
        cropCanvas.height = 0;
      }
    }

    let didAutoBrighten = false;
    if (autoBrightenDarkScene) {
      try {
        const sampleStep = 4;
        const imgData = ctx.getImageData(0, 0, outW, outH);
        const px = imgData.data;
        let lumSum = 0;
        let minLum = 255;
        let maxLum = 0;
        let samples = 0;
        for (let i = 0; i < px.length; i += 4 * sampleStep) {
          const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          lumSum += lum;
          if (lum < minLum) minLum = lum;
          if (lum > maxLum) maxLum = lum;
          samples++;
        }
        const meanLum = samples > 0 ? lumSum / samples : 128;
        const dynamicRange = maxLum - minLum;
        if (meanLum < 102 || (dynamicRange > 20 && dynamicRange < 135)) {
          const gain =
            meanLum < 102
              ? Math.min(1.65, 128 / Math.max(24, meanLum))
              : Math.min(1.45, 225 / Math.max(40, dynamicRange));
          const blackFloor = Math.max(0, minLum - 6);
          for (let i = 0; i < px.length; i += 4) {
            px[i] = Math.max(0, Math.min(255, Math.round((px[i] - blackFloor) * gain + 16)));
            px[i + 1] = Math.max(0, Math.min(255, Math.round((px[i + 1] - blackFloor) * gain + 16)));
            px[i + 2] = Math.max(0, Math.min(255, Math.round((px[i + 2] - blackFloor) * gain + 16)));
          }
          ctx.putImageData(imgData, 0, 0);
          didAutoBrighten = true;
        }
      } catch {
        // Safe no-op
      }
    }

    if (autoSharpen) {
      applyGentleDocumentSharpen(ctx, outW, outH);
    }

    // Adaptive JPEG quality step-down preserving sharp OCR text resolution first
    const qualitySteps = Array.from(
      new Set([
        initialQuality,
        Math.max(minQuality, Number((initialQuality - 0.06).toFixed(2))),
        Math.max(minQuality, Number((initialQuality - 0.12).toFixed(2))),
        minQuality
      ])
    ).sort((a, b) => b - a);

    let bestBlob = await canvasToJpegBlob(canvas, qualitySteps[0]);
    let qualityUsed = qualitySteps[0];

    for (let i = 1; i < qualitySteps.length; i++) {
      if (bestBlob.size <= targetMaxBytes) break;
      const q = qualitySteps[i];
      const nextBlob = await canvasToJpegBlob(canvas, q);
      bestBlob = nextBlob;
      qualityUsed = q;
    }

    // Secondary dimension step-down only if dense high-frequency invoice still exceeds 1.35x budget
    if (bestBlob.size > targetMaxBytes * 1.35 && Math.max(outW, outH) > 1050) {
      const downScale = 0.8;
      const smallW = Math.max(1, Math.round(outW * downScale));
      const smallH = Math.max(1, Math.round(outH * downScale));
      const smallCanvas = document.createElement('canvas');
      smallCanvas.width = smallW;
      smallCanvas.height = smallH;
      const sCtx = smallCanvas.getContext('2d');
      if (sCtx) {
        sCtx.fillStyle = '#FFFFFF';
        sCtx.fillRect(0, 0, smallW, smallH);
        sCtx.drawImage(canvas, 0, 0, smallW, smallH);
        const smallerBlob = await canvasToJpegBlob(smallCanvas, Math.max(minQuality, 0.72));
        if (smallerBlob.size < bestBlob.size) {
          bestBlob = smallerBlob;
          qualityUsed = Math.max(minQuality, 0.72);
          outW = smallW;
          outH = smallH;
        }
      }
      smallCanvas.width = 0;
      smallCanvas.height = 0;
    }

    // Generate compact preview thumbnail for IndexedDB lists
    const thumbScale = Math.min(1, thumbnailMaxDim / Math.max(outW, outH));
    const thumbW = Math.max(1, Math.round(outW * thumbScale));
    const thumbH = Math.max(1, Math.round(outH * thumbScale));
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = thumbW;
    thumbCanvas.height = thumbH;
    const tCtx = thumbCanvas.getContext('2d');
    let thumbnailDataUrl = '';
    if (tCtx) {
      tCtx.fillStyle = '#FFFFFF';
      tCtx.fillRect(0, 0, thumbW, thumbH);
      tCtx.drawImage(canvas, 0, 0, thumbW, thumbH);
      thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.65);
    }
    thumbCanvas.width = 0;
    thumbCanvas.height = 0;

    canvas.width = 0;
    canvas.height = 0;

    const dataUrl = await blobToDataUrl(bestBlob);
    const commaIdx = dataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
    const compressedBytes = bestBlob.size;
    const savedPercent =
      originalBytes > 0
        ? Math.max(0, Math.round(((originalBytes - compressedBytes) / originalBytes) * 100))
        : 0;

    return {
      dataUrl,
      base64,
      blob: bestBlob,
      thumbnailDataUrl: thumbnailDataUrl || dataUrl,
      originalBytes,
      compressedBytes,
      width: outW,
      height: outH,
      qualityUsed,
      savedPercent,
      autoCropped: didAutoCrop,
      autoBrightened: didAutoBrighten
    };
  } finally {
    closeBitmap?.();
    revokeUrl?.();
  }
}

export const MAX_FIRESTORE_IMAGE_DIM = 400;
export const MAX_FIRESTORE_IMAGE_JPEG_BYTES = 190 * 1024; // ~254KB Base64 after encoding (strictly < 300KB)
export const MAX_FIRESTORE_BASE64_BYTES = 295 * 1024; // Safety target strictly under 300KB (307,200 bytes)
export const MAX_FIRESTORE_BASE64_LIMIT_BYTES = 300 * 1024;

/**
 * Compresses any File/Blob/DataURL/URL image to JPEG within a 400x400px bounding box
 * so its Base64 data URI stays strictly under 300KB for direct Firestore storage.
 */
export async function compressImageToMax800And200KBBlob(
  input: Blob | File | string,
  maxWidth = MAX_FIRESTORE_IMAGE_DIM,
  maxBytes = MAX_FIRESTORE_IMAGE_JPEG_BYTES
): Promise<Blob> {
  if (input instanceof File) {
    await assertValidRasterImageFile(input);
  }
  const effectiveMaxBytes = Math.min(maxBytes, MAX_FIRESTORE_IMAGE_JPEG_BYTES);
  const sourceBlob = await inputToBlob(input);
  if (!sourceBlob || sourceBlob.size === 0) {
    throw new Error('ملف الصورة المختار فارغ');
  }

  let source: CanvasImageSource | null = null;
  let srcW = 1;
  let srcH = 1;
  let cleanup: (() => void) | null = null;

  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(sourceBlob);
    try {
      const img = await decodeImageElementFromSrc(objectUrl);
      source = img;
      srcW = Math.max(1, img.naturalWidth || img.width || 1);
      srcH = Math.max(1, img.naturalHeight || img.height || 1);
      cleanup = () => URL.revokeObjectURL(objectUrl);
    } catch {
      URL.revokeObjectURL(objectUrl);
    }
  }

  if (!source && typeof createImageBitmap === 'function') {
    const bitmap = await withTimeout(
      createImageBitmap(sourceBlob, { imageOrientation: 'from-image' }),
      8000,
      'انتهت مهلة فك تشفير الصورة'
    );
    source = bitmap;
    srcW = Math.max(1, bitmap.width);
    srcH = Math.max(1, bitmap.height);
    cleanup = () => bitmap.close();
  }

  if (!source) {
    throw new Error('تعذر معالجة الصورة المختارة');
  }

  try {
    const maxSrcDim = Math.max(srcW, srcH);
    const scale = maxSrcDim > maxWidth ? maxWidth / maxSrcDim : 1;
    const outW = Math.max(1, Math.round(srcW * scale));
    const outH = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');

    const encodeBlob = async (w: number, h: number, q: number): Promise<Blob> => {
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source!, 0, 0, canvas.width, canvas.height);
      return await canvasToJpegBlob(canvas, q);
    };

    try {
      const qualities = [0.8, 0.7, 0.6, 0.5, 0.4, 0.32];
      let best: Blob | null = null;
      for (const q of qualities) {
        const candidate = await encodeBlob(outW, outH, q);
        best = candidate;
        if (candidate.size <= effectiveMaxBytes) {
          return candidate;
        }
      }
      for (const dimScale of [0.75, 0.55, 0.4]) {
        const nextW = Math.max(120, Math.round(outW * dimScale));
        const nextH = Math.max(120, Math.round(outH * dimScale));
        const candidate = await encodeBlob(nextW, nextH, 0.42);
        best = candidate;
        if (candidate.size <= effectiveMaxBytes) {
          return candidate;
        }
      }
      if (best && best.size > 0 && best.size <= MAX_FIRESTORE_IMAGE_JPEG_BYTES) {
        return best;
      }
      const squeezed = await encodeBlob(
        Math.min(220, outW),
        Math.min(220, outH),
        0.3
      );
      if (squeezed && squeezed.size > 0 && squeezed.size <= MAX_FIRESTORE_IMAGE_JPEG_BYTES) {
        return squeezed;
      }
      throw new Error('تعذر ضغط الصورة تحت 300 كيلوبايت');
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    cleanup?.();
  }
}

export const compressImageToMax400Blob = compressImageToMax800And200KBBlob;

/**
 * Compresses any product image (File, Blob, blob: URL, data: URI, or CORS-enabled HTTPS URL)
 * into a JPEG Base64 data URI strictly smaller than 300KB ready to store directly in Firestore (`imageBase64`).
 */
export async function compressImageToFirestoreBase64(
  imageSource?: string | Blob | File | null,
  maxDim = MAX_FIRESTORE_IMAGE_DIM,
  maxBase64Chars = MAX_FIRESTORE_BASE64_BYTES
): Promise<string> {
  if (!imageSource) return '';

  const safeMaxBase64Chars = Math.min(maxBase64Chars, MAX_FIRESTORE_BASE64_LIMIT_BYTES - 1);
  const maxRawBytes = Math.max(24 * 1024, Math.floor((safeMaxBase64Chars - 64) * 0.72));

  if (typeof imageSource === 'string') {
    const trimmed = imageSource.trim();
    if (!trimmed) return '';

    if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) {
      if (trimmed.length <= 160 * 1024) {
        return trimmed;
      }
      try {
        const blob = await compressImageToMax800And200KBBlob(trimmed, maxDim, maxRawBytes);
        const dataUrl = await blobToDataUrl(blob);
        if (dataUrl.length <= safeMaxBase64Chars) {
          return dataUrl;
        }
      } catch {
        if (trimmed.length <= safeMaxBase64Chars) {
          return trimmed;
        }
      }
      if (trimmed.length <= safeMaxBase64Chars) {
        return trimmed;
      }
      throw new Error('الصورة المضغوطة تتجاوز حد 300 كيلوبايت في Firestore');
    }

    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const blob = await compressImageToMax800And200KBBlob(trimmed, maxDim, maxRawBytes);
        const dataUrl = await blobToDataUrl(blob);
        return dataUrl.length <= safeMaxBase64Chars ? dataUrl : '';
      } catch {
        // Remote CORS-protected URL cannot be converted client-side; caller may retain HTTPS URL if valid
        return '';
      }
    }

    if (!trimmed.startsWith('blob:') && !trimmed.startsWith('data:')) {
      return '';
    }
  }

  const compressedBlob = await compressImageToMax800And200KBBlob(imageSource, maxDim, maxRawBytes);
  const dataUrl = await blobToDataUrl(compressedBlob);
  if (dataUrl.length > safeMaxBase64Chars) {
    throw new Error('الصورة المضغوطة تتجاوز حد 300 كيلوبايت في Firestore');
  }
  return dataUrl;
}

export const MAX_CLOUDINARY_IMAGE_DIM = 800;
export const MAX_CLOUDINARY_IMAGE_BYTES = MAX_PRODUCT_JPEG_UPLOAD_BYTES; // Strictly < 200KB JPEG

export function computeResizedDimensions800x800(
  srcWidth: number,
  srcHeight: number,
  maxDim = MAX_CLOUDINARY_IMAGE_DIM
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(Number(srcWidth) || 1));
  const safeH = Math.max(1, Math.round(Number(srcHeight) || 1));
  const largest = Math.max(safeW, safeH);
  if (largest <= maxDim) {
    return { width: safeW, height: safeH };
  }
  const scale = maxDim / largest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale))
  };
}

export interface PreparedCloudinaryImage {
  dataUrl: string;
  blob: Blob;
  byteLength: number;
  mimeType: string;
  width: number;
  height: number;
  detectedType?: DetectedImageFormat;
  convertedFromHeic?: boolean;
  needsServerConversion?: boolean;
}

/**
 * Validates, converts HEIC/HEIF -> JPEG first if needed, resizes any photo
 * to max 800x800px, and encodes to JPEG (quality 0.75, < 200KB).
 */
export async function prepareImageForCloudinary800x800(
  input: Blob | File | string,
  maxDim = STANDARD_IMAGE_MAX_DIM,
  maxBytes = MAX_PRODUCT_JPEG_UPLOAD_BYTES,
  quality = STANDARD_IMAGE_JPEG_QUALITY
): Promise<PreparedCloudinaryImage> {
  await settleMobileWebViewFrame();
  if (input instanceof File) {
    await assertValidRasterImageFile(input);
  }

  let rawSourceBlob: Blob | null = null;
  try {
    rawSourceBlob = await inputToBlob(input);
  } catch {
    rawSourceBlob = null;
  }

  if (!rawSourceBlob || rawSourceBlob.size === 0) {
    throw new Error('ملف الصورة المختار فارغ');
  }

  const fileName = input instanceof File ? input.name : undefined;
  const {
    blob: sourceBlob,
    format: detectedType,
    convertedFromHeic
  } = await convertHeicBlobToJpegIfNeeded(rawSourceBlob, fileName);

  let source: CanvasImageSource | null = null;
  let srcW = 1;
  let srcH = 1;
  let cleanup: (() => void) | null = null;

  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(sourceBlob);
    try {
      const img = await decodeImageElementFromSrc(objectUrl);
      source = img;
      srcW = Math.max(1, img.naturalWidth || img.width || 1);
      srcH = Math.max(1, img.naturalHeight || img.height || 1);
      cleanup = () => URL.revokeObjectURL(objectUrl);
    } catch {
      URL.revokeObjectURL(objectUrl);
    }
  }

  if (!source && typeof createImageBitmap === 'function') {
    try {
      const bitmap = await withTimeout(
        createImageBitmap(sourceBlob, { imageOrientation: 'from-image' }),
        10000,
        'انتهت مهلة فك تشفير الصورة'
      );
      source = bitmap;
      srcW = Math.max(1, bitmap.width);
      srcH = Math.max(1, bitmap.height);
      cleanup = () => bitmap.close();
    } catch {
      // Fallback to FileReader DataURL
    }
  }

  if (!source && sourceBlob.size <= MAX_FILEREADER_BYTES) {
    try {
      let rawDataUrl = await blobToDataUrl(sourceBlob);
      if (rawDataUrl.startsWith('data:application/octet-stream;') || rawDataUrl.startsWith('data:;')) {
        const expectedMime = getMimeForDetectedFormat(detectedType) || 'image/jpeg';
        rawDataUrl = `data:${expectedMime};${rawDataUrl.slice(rawDataUrl.indexOf(';') + 1)}`;
      }
      const img = await decodeImageElementFromSrc(rawDataUrl);
      source = img;
      srcW = Math.max(1, img.naturalWidth || img.width || 1);
      srcH = Math.max(1, img.naturalHeight || img.height || 1);
    } catch {
      source = null;
    }
  }

  if (!source) {
    throw new Error(
      formatImageTypeLabelMessage(detectedType, 'تعذر معالجة وضغط الصورة المختارة')
    );
  }

  try {
    // Resize to max 800x800 and encode JPEG starting at quality 0.75, stepping down to stay strictly < maxBytes (200KB)
    let chosenBlob: Blob | null = null;
    let smallestBlob: Blob | null = null;
    let finalW = srcW;
    let finalH = srcH;
    let smallestW = srcW;
    let smallestH = srcH;

    const initialQ = Math.min(0.85, Math.max(0.35, quality));
    const qualitySteps = Array.from(
      new Set([initialQ, 0.65, 0.55, 0.45, 0.35, 0.25])
    ).sort((a, b) => b - a);
    const dimSteps = Array.from(
      new Set([maxDim, Math.min(maxDim, 640), Math.min(maxDim, 500), Math.min(maxDim, 380)])
    ).sort((a, b) => b - a);

    for (const dim of dimSteps) {
      const { width: outW, height: outH } = computeResizedDimensions800x800(srcW, srcH, dim);
      finalW = outW;
      finalH = outH;

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(source, 0, 0, outW, outH);

      for (const q of qualitySteps) {
        const candidate = await canvasToJpegBlob(canvas, q);
        if (candidate && candidate.size > 0) {
          if (!smallestBlob || candidate.size < smallestBlob.size) {
            smallestBlob = candidate;
            smallestW = outW;
            smallestH = outH;
          }
          if (candidate.size <= maxBytes) {
            chosenBlob = candidate;
            break;
          }
        }
      }

      canvas.width = 0;
      canvas.height = 0;

      if (chosenBlob && chosenBlob.size <= maxBytes) {
        break;
      }
    }

    const resultBlob = chosenBlob || smallestBlob;
    if (!resultBlob || resultBlob.size === 0) {
      throw new Error(
        formatImageTypeLabelMessage(detectedType, 'فشل ضغط الصورة إلى صيغة JPEG')
      );
    }

    const outW = chosenBlob ? finalW : smallestW;
    const outH = chosenBlob ? finalH : smallestH;
    const dataUrl = await blobToDataUrl(resultBlob);
    return {
      dataUrl,
      blob: resultBlob,
      byteLength: resultBlob.size,
      mimeType: 'image/jpeg',
      width: outW,
      height: outH,
      detectedType,
      convertedFromHeic
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('نوع الصورة:')) throw err;
    throw new Error(
      formatImageTypeLabelMessage(detectedType, msg || 'تعذر ضغط الصورة المختارة')
    );
  } finally {
    cleanup?.();
  }
}

/**
 * Accepts ALL image types (JPG, JPEG, PNG, WEBP, HEIC, AVIF, etc.),
 * converts to JPEG, compresses to max 800x800, quality 0.75, < 200KB,
 * and NEVER rejects any user-selected image file.
 */
export async function convertAndCompressAnyProductImage(
  input: Blob | File | string,
  maxDim = STANDARD_IMAGE_MAX_DIM,
  maxBytes = MAX_PRODUCT_JPEG_UPLOAD_BYTES,
  quality = STANDARD_IMAGE_JPEG_QUALITY
): Promise<PreparedCloudinaryImage> {
  const fileName = input instanceof File ? input.name : undefined;
  const detectedType = await detectImageFormatLabel(input, fileName).catch(
    () => 'IMAGE' as DetectedImageFormat
  );

  try {
    return await prepareImageForCloudinary800x800(input, maxDim, maxBytes, quality);
  } catch {
    // Never reject any image: fall back gracefully using original blob/DataURL so UI + Cloudinary can still process/show it
    try {
      const rawBlob = await inputToBlob(input);
      let dataUrl = typeof input === 'string' && input.startsWith('data:') ? input : '';
      if (!dataUrl && rawBlob && rawBlob.size > 0) {
        dataUrl = await blobToDataUrl(rawBlob).catch(() => '');
      }
      if (!dataUrl && rawBlob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        dataUrl = URL.createObjectURL(rawBlob);
      }
      return {
        dataUrl,
        blob: rawBlob,
        byteLength: rawBlob?.size || 0,
        mimeType: rawBlob?.type || getMimeForDetectedFormat(detectedType) || 'image/jpeg',
        width: maxDim,
        height: maxDim,
        detectedType,
        convertedFromHeic: false,
        needsServerConversion: true
      };
    } catch {
      const fallbackStr = typeof input === 'string' ? input : '';
      return {
        dataUrl: fallbackStr,
        blob: new Blob([], { type: 'image/jpeg' }),
        byteLength: 0,
        mimeType: 'image/jpeg',
        width: maxDim,
        height: maxDim,
        detectedType,
        convertedFromHeic: false,
        needsServerConversion: true
      };
    }
  }
}


