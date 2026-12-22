/**
 * Client-side invoice image enhancement before OCR upload.
 * Improves blurry, shadowy, wrinkled, or tilted invoice photos using pure HTML Canvas:
 *  - Auto-deskew angle detection (horizontal projection-profile variance across -10°..+10°)
 *  - Manual 90° rotation support
 *  - Percentile contrast stretching (fixes faded/dark shots)
 *  - Optional adaptive local black-and-white thresholding (ideal for thermal/wrinkled receipts)
 *  - Unsharp mask edge boost (sharpens small digits & barcodes)
 */

export type InvoiceEnhanceMode = 'enhanced' | 'bw' | 'color';

export interface InvoiceEnhanceOptions {
  mode?: InvoiceEnhanceMode;
  rotationDeg?: number; // 0, 90, 180, 270
  autoDeskew?: boolean;
  maxDimension?: number;
  jpegQuality?: number;
}

export interface EnhancedInvoiceImageResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  detectedSkewDeg: number;
  appliedRotationDeg: number;
  mode: InvoiceEnhanceMode;
  byteLength: number;
}

const DEFAULT_MAX_DIM = 1600;
const DEFAULT_QUALITY = 0.88;
const ANALYSIS_MAX_DIM = 360;

/**
 * Loads a File/Blob into an HTMLImageElement using an object URL (safe on mobile browsers).
 */
function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('تعذر فك تشفير صورة الفاتورة للتحسين.'));
    };
    img.src = objectUrl;
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('تعذر تحويل الصورة المحسّنة إلى JPEG.'));
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Computes normalized luminance array (0..255) for fast pixel math.
 */
function toGrayscaleArray(imageData: ImageData): Uint8ClampedArray {
  const { data, width, height } = imageData;
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    // Rec. 601 perceived luminance
    gray[p] = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  }
  return gray;
}

/**
 * Estimates small skew angle (-10°..+10°) by maximizing the variance of row ink projections.
 * Printed invoice text lines create sharp row-density peaks when perfectly horizontal.
 */
export function estimateSkewAngleDeg(
  sourceCanvas: HTMLCanvasElement
): number {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  if (sw < 40 || sh < 40) return 0;

  const scale = Math.min(1, ANALYSIS_MAX_DIM / Math.max(sw, sh));
  const aw = Math.max(24, Math.round(sw * scale));
  const ah = Math.max(24, Math.round(sh * scale));

  const work = document.createElement('canvas');
  work.width = aw;
  work.height = ah;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) return 0;

  wctx.fillStyle = '#ffffff';
  wctx.fillRect(0, 0, aw, ah);
  wctx.drawImage(sourceCanvas, 0, 0, aw, ah);

  const imgData = wctx.getImageData(0, 0, aw, ah);
  const gray = toGrayscaleArray(imgData);

  // Estimate global threshold (Otsu-like simplified mean - offset) to highlight dark text strokes
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i];
  const mean = sum / Math.max(1, gray.length);
  const threshold = Math.max(60, Math.min(200, mean - 22));

  // Build binary ink mask (1 = dark text, 0 = background)
  const ink = new Uint8Array(aw * ah);
  let totalInk = 0;
  for (let i = 0; i < gray.length; i++) {
    if (gray[i] < threshold) {
      ink[i] = 1;
      totalInk++;
    }
  }
  // Too blank or too solid -> skip deskew
  const inkRatio = totalInk / Math.max(1, aw * ah);
  if (inkRatio < 0.015 || inkRatio > 0.65) return 0;

  const cx = aw / 2;
  const cy = ah / 2;

  const scoreAngle = (deg: number): number => {
    const rad = (deg * Math.PI) / 180;
    const sinA = Math.sin(rad);
    const cosA = Math.cos(rad);
    const rowCounts = new Float32Array(ah);

    // Sample every 2nd pixel for instant mobile performance (<25ms)
    for (let y = 2; y < ah - 2; y += 2) {
      const dy = y - cy;
      for (let x = 2; x < aw - 2; x += 2) {
        if (!ink[y * aw + x]) continue;
        const dx = x - cx;
        const ry = Math.round(dx * sinA + dy * cosA + cy);
        if (ry >= 0 && ry < ah) {
          rowCounts[ry] += 1;
        }
      }
    }

    let sumSqDiff = 0;
    for (let y = 1; y < ah; y++) {
      const diff = rowCounts[y] - rowCounts[y - 1];
      sumSqDiff += diff * diff;
    }
    return sumSqDiff;
  };

  // Coarse search: -10° to +10° step 1.5°
  let bestAngle = 0;
  let bestScore = scoreAngle(0);
  for (let deg = -10; deg <= 10; deg += 1.5) {
    if (Math.abs(deg) < 0.01) continue;
    const sc = scoreAngle(deg);
    if (sc > bestScore) {
      bestScore = sc;
      bestAngle = deg;
    }
  }

  // Fine search around bestAngle: ±1.2° step 0.4°
  const fineBase = bestAngle;
  for (let delta = -1.2; delta <= 1.2; delta += 0.4) {
    const candidate = Number((fineBase + delta).toFixed(2));
    if (candidate < -10 || candidate > 10) continue;
    const sc = scoreAngle(candidate);
    if (sc > bestScore) {
      bestScore = sc;
      bestAngle = candidate;
    }
  }

  // Only apply meaningful correction (> 0.6°) to avoid unnecessary resampling blur
  const zeroScore = scoreAngle(0);
  if (Math.abs(bestAngle) < 0.6 || bestScore < zeroScore * 1.04) {
    return 0;
  }
  return Number(bestAngle.toFixed(1));
}

/**
 * Percentile contrast stretch on grayscale buffer (clips bottom 2% and top 2%).
 */
function stretchContrastGrayscale(gray: Uint8ClampedArray): void {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;

  const total = gray.length;
  const lowCut = Math.floor(total * 0.02);
  const highCut = Math.floor(total * 0.98);

  let acc = 0;
  let pLow = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= lowCut) {
      pLow = i;
      break;
    }
  }
  acc = 0;
  let pHigh = 255;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= highCut) {
      pHigh = i;
      break;
    }
  }

  const range = Math.max(16, pHigh - pLow);
  for (let i = 0; i < gray.length; i++) {
    const v = ((gray[i] - pLow) * 255) / range;
    gray[i] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
  }
}

/**
 * Fast integral-image adaptive local thresholding for crisp black-and-white document scans.
 * Handles shadows, folds, and uneven phone flash lighting far better than a global threshold.
 */
function applyAdaptiveBlackWhite(
  gray: Uint8ClampedArray,
  width: number,
  height: number
): void {
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOff = y * width;
    const intRowOff = (y + 1) * stride;
    const prevIntRowOff = y * stride;
    for (let x = 0; x < width; x++) {
      rowSum += gray[rowOff + x];
      integral[intRowOff + x + 1] = integral[prevIntRowOff + x + 1] + rowSum;
    }
  }

  // Adaptive window size proportional to image width (odd-ish radius)
  const radius = Math.max(10, Math.min(28, Math.round(Math.min(width, height) / 36)));
  const bias = 11; // Slightly favors crisp dark ink over faint paper noise

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    const rowOff = y * width;
    const topOff = y0 * stride;
    const botOff = (y1 + 1) * stride;
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const localSum =
        integral[botOff + x1 + 1] -
        integral[topOff + x1 + 1] -
        integral[botOff + x0] +
        integral[topOff + x0];
      const localMean = localSum / area;
      gray[rowOff + x] = gray[rowOff + x] < localMean - bias ? 0 : 255;
    }
  }
}

/**
 * Mild 3x3 unsharp boost on grayscale to crisp up blurred product names & barcode digits.
 */
function sharpenGrayscale(
  gray: Uint8ClampedArray,
  width: number,
  height: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(gray.length);
  out.set(gray);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      const center = gray[idx] * 5;
      const neighbors =
        gray[idx - 1] + gray[idx + 1] + gray[idx - width] + gray[idx + width];
      const val = Math.round(center - neighbors);
      out[idx] = val < 0 ? 0 : val > 255 ? 255 : val;
    }
  }
  return out;
}

/**
 * Enhances an invoice image on the client before uploading to Cloudinary.
 * Supports contrast enhancement, adaptive B&W scan mode, manual 90° rotation, and auto-deskew.
 */
export async function enhanceInvoiceImage(
  fileOrBlob: Blob,
  options: InvoiceEnhanceOptions = {}
): Promise<EnhancedInvoiceImageResult> {
  const mode: InvoiceEnhanceMode = options.mode ?? 'enhanced';
  const manualDeg = (((options.rotationDeg ?? 0) % 360) + 360) % 360;
  const autoDeskew = options.autoDeskew ?? true;
  const maxDim = options.maxDimension ?? DEFAULT_MAX_DIM;
  const quality = options.jpegQuality ?? DEFAULT_QUALITY;

  const img = await loadImageFromBlob(fileOrBlob);
  const srcW = img.naturalWidth || img.width || 800;
  const srcH = img.naturalHeight || img.height || 600;

  // Step 1: Rotate by manual 90° increment & scale down cleanly
  const swapAxes = manualDeg === 90 || manualDeg === 270;
  const baseW = swapAxes ? srcH : srcW;
  const baseH = swapAxes ? srcW : srcH;
  const scale = Math.min(1, maxDim / Math.max(baseW, baseH));
  const rotW = Math.max(1, Math.round(baseW * scale));
  const rotH = Math.max(1, Math.round(baseH * scale));

  const rotatedCanvas = document.createElement('canvas');
  rotatedCanvas.width = rotW;
  rotatedCanvas.height = rotH;
  const rctx = rotatedCanvas.getContext('2d', { willReadFrequently: true });
  if (!rctx) {
    throw new Error('المتصفح لا يدعم معالجة الصور (Canvas 2D).');
  }
  rctx.fillStyle = '#ffffff';
  rctx.fillRect(0, 0, rotW, rotH);
  rctx.save();
  rctx.translate(rotW / 2, rotH / 2);
  rctx.rotate((manualDeg * Math.PI) / 180);
  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  rctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  rctx.restore();

  // Step 2: Auto-deskew tilted receipts (skipped in plain color mode only if disabled)
  const detectedSkewDeg = autoDeskew ? estimateSkewAngleDeg(rotatedCanvas) : 0;

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = rotW;
  finalCanvas.height = rotH;
  const fctx = finalCanvas.getContext('2d', { willReadFrequently: true });
  if (!fctx) {
    throw new Error('تعذر تهيئة طبقة معالجة الصورة.');
  }
  fctx.fillStyle = '#ffffff';
  fctx.fillRect(0, 0, rotW, rotH);

  if (detectedSkewDeg !== 0) {
    fctx.save();
    fctx.translate(rotW / 2, rotH / 2);
    fctx.rotate((detectedSkewDeg * Math.PI) / 180);
    fctx.drawImage(rotatedCanvas, -rotW / 2, -rotH / 2);
    fctx.restore();
  } else {
    fctx.drawImage(rotatedCanvas, 0, 0);
  }

  // Step 3: Apply contrast / B&W / sharpening filters
  if (mode === 'enhanced' || mode === 'bw') {
    const imgData = fctx.getImageData(0, 0, rotW, rotH);
    const gray = toGrayscaleArray(imgData);
    stretchContrastGrayscale(gray);

    let processed: Uint8ClampedArray;
    if (mode === 'bw') {
      applyAdaptiveBlackWhite(gray, rotW, rotH);
      processed = gray;
    } else {
      processed = sharpenGrayscale(gray, rotW, rotH);
    }

    const out = imgData.data;
    for (let i = 0, p = 0; i < out.length; i += 4, p++) {
      const val = processed[p];
      out[i] = val;
      out[i + 1] = val;
      out[i + 2] = val;
      out[i + 3] = 255;
    }
    fctx.putImageData(imgData, 0, 0);
  }

  // Step 4: Export compressed JPEG blob + preview dataUrl
  let outQuality = quality;
  let blob = await canvasToJpegBlob(finalCanvas, outQuality);
  if (blob.size > 2 * 1024 * 1024) {
    outQuality = 0.72;
    blob = await canvasToJpegBlob(finalCanvas, outQuality);
  }
  const dataUrl = finalCanvas.toDataURL('image/jpeg', outQuality);

  return {
    blob,
    dataUrl,
    width: rotW,
    height: rotH,
    detectedSkewDeg,
    appliedRotationDeg: manualDeg,
    mode,
    byteLength: blob.size
  };
}
