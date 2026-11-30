/**
 * Mobile Image Compression & Upload Utility
 * - Product thumbnails: 300px JPEGs (~8-15KB)
 * - Scanned Invoice OCR photos: adaptive canvas JPEG compression (~120-280KB vs 4-12MB raw)
 *   with EXIF orientation handling and contrast enhancement to preserve OCR readability
 *   before storing in IndexedDB, Google Drive, or referencing in Firestore.
 */

export const compressImageFile = (
  file: File,
  maxWidth = 300,
  maxHeight = 300,
  quality = 0.6
): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('الملف المحدد ليس صورة صالحة'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('فشل قراءة ملف الصورة من الهاتف'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('فشل معالجة أبعاد الصورة'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        // Clean white background for transparent PNGs converted to JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.width = 0;
        canvas.height = 0;
        resolve(dataUrl);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
};

export interface InvoiceOcrCompressionOptions {
  maxDim?: number;
  targetMaxBytes?: number;
  initialQuality?: number;
  minQuality?: number;
  rotationDeg?: 0 | 90 | 180 | 270;
  enhanceContrast?: boolean;
  autoBrightenDarkScene?: boolean;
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
  return new Promise((resolve) => {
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
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to encode compressed image'));
    reader.readAsDataURL(blob);
  });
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
    thumbnailMaxDim = 420
  } = options;

  const sourceBlob = await inputToBlob(input);
  const originalBytes = sourceBlob.size;

  let source: CanvasImageSource;
  let srcW = 1;
  let srcH = 1;
  let closeBitmap: (() => void) | null = null;
  let revokeUrl: (() => void) | null = null;

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(sourceBlob, {
        imageOrientation: 'from-image'
      });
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
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('صيغة الصورة غير مدعومة'));
      el.src = objectUrl;
    });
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

    // White background guarantees clean OCR contrast for transparent uploads
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);

    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    if (rotationDeg !== 0) {
      ctx.rotate((rotationDeg * Math.PI) / 180);
    }
    if (enhanceContrast && 'filter' in ctx) {
      ctx.filter = 'contrast(1.22) brightness(1.06)';
    }
    const drawW = Math.round(srcW * scale);
    const drawH = Math.round(srcH * scale);
    ctx.drawImage(source!, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    if (autoBrightenDarkScene) {
      try {
        const sampleStep = 4;
        const imgData = ctx.getImageData(0, 0, outW, outH);
        const px = imgData.data;
        let lumSum = 0;
        let samples = 0;
        for (let i = 0; i < px.length; i += 4 * sampleStep) {
          lumSum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          samples++;
        }
        const meanLum = samples > 0 ? lumSum / samples : 128;
        if (meanLum < 88) {
          const gain = Math.min(1.55, 118 / Math.max(25, meanLum));
          for (let i = 0; i < px.length; i += 4) {
            px[i] = Math.min(255, Math.round((px[i] - 12) * gain + 18));
            px[i + 1] = Math.min(255, Math.round((px[i + 1] - 12) * gain + 18));
            px[i + 2] = Math.min(255, Math.round((px[i + 2] - 12) * gain + 18));
          }
          ctx.putImageData(imgData, 0, 0);
        }
      } catch {
        // Safe no-op
      }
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
      savedPercent
    };
  } finally {
    closeBitmap?.();
    revokeUrl?.();
  }
}
