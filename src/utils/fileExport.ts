import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isCapacitorNativeOrWebView } from '../firebase';

export interface SaveFileResult {
  method: 'capacitor_filesystem_share' | 'share' | 'download' | 'data_uri';
  filename: string;
  sizeBytes: number;
  savedPath?: string;
  uri?: string;
  shared?: boolean;
  shareCancelled?: boolean;
}

export interface JsonBackupExportStats {
  productsCount: number;
  ordersCount: number;
  customersCount: number;
  creditTransactionsCount: number;
  stockMovementsCount?: number;
}

function getUtf8ByteSize(content: string | Blob): number {
  if (content instanceof Blob) return content.size;
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(content).byteLength;
  }
  return content.length;
}

function isNativeCapacitorRuntime(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

function triggerAnchorDownload(href: string, filename: string, revokeAfterMs?: number) {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    try {
      if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
    } catch {
      // ignore cleanup error
    }
    if (revokeAfterMs && href.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(href);
      } catch {
        // ignore revoke error
      }
    }
  }, revokeAfterMs ?? 2500);
}

/**
 * Inside Capacitor Android APK:
 * Writes JSON backup directly to `Documents/KadiPOS/<filename>` using `@capacitor/filesystem`,
 * then opens `@capacitor/share` so the merchant can save directly to Google Drive / Files.
 * Never uses `blob:` URLs or `directDownloadOnly` inside native APK.
 */
export async function saveAndShareJsonBackupInApk(params: {
  content: string;
  filename: string;
  title?: string;
  stats?: JsonBackupExportStats;
}): Promise<SaveFileResult> {
  const { content, filename, title, stats } = params;
  const sizeBytes = getUtf8ByteSize(content);
  const relativePath = `KadiPOS/${filename}`;

  if (isNativeCapacitorRuntime()) {
    let savedPath = `Documents/${relativePath}`;
    let fileUri = '';

    try {
      const writeRes = await Filesystem.writeFile({
        path: relativePath,
        data: content,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true
      });
      fileUri = writeRes.uri || '';
    } catch (docErr) {
      // If Documents is restricted on a specific Android OEM, try app-private external/data storage
      try {
        const fallbackRes = await Filesystem.writeFile({
          path: relativePath,
          data: content,
          directory: Directory.Data,
          encoding: Encoding.UTF8,
          recursive: true
        });
        savedPath = `Data/${relativePath}`;
        fileUri = fallbackRes.uri || '';
      } catch (dataErr) {
        const msg =
          (dataErr instanceof Error ? dataErr.message : String(dataErr || '')) ||
          (docErr instanceof Error ? docErr.message : String(docErr || ''));
        throw new Error(`تعذر حفظ ملف JSON في ذاكرة الهاتف (Documents/KadiPOS): ${msg}`);
      }
    }

    if (!fileUri) {
      try {
        const uriRes = await Filesystem.getUri({
          path: relativePath,
          directory: savedPath.startsWith('Documents/') ? Directory.Documents : Directory.Data
        });
        fileUri = uriRes.uri || '';
      } catch {
        // leave empty if unavailable
      }
    }

    let shared = false;
    let shareCancelled = false;
    if (fileUri) {
      try {
        const summaryParts: string[] = [];
        if (stats) {
          summaryParts.push(`${stats.productsCount} منتج`);
          summaryParts.push(`${stats.ordersCount} فاتورة`);
          summaryParts.push(`${stats.customersCount} زبون`);
          summaryParts.push(`${stats.creditTransactionsCount} كريدي`);
          if (typeof stats.stockMovementsCount === 'number') {
            summaryParts.push(`${stats.stockMovementsCount} حركة مخزون`);
          }
        }
        await Share.share({
          title: title || `نسخة احتياطية Kadi POS - ${filename}`,
          text:
            summaryParts.length > 0
              ? `نسخة احتياطية Kadi POS (${summaryParts.join(' · ')})`
              : `نسخة احتياطية Kadi POS (${filename})`,
          url: fileUri,
          dialogTitle: 'حفظ أو مشاركة النسخة الاحتياطية (Google Drive)'
        });
        shared = true;
      } catch (shareErr) {
        const raw = shareErr instanceof Error ? shareErr.message : String(shareErr || '');
        if (/cancel|abort|dismiss/i.test(raw)) {
          shareCancelled = true;
        }
      }
    }

    return {
      method: 'capacitor_filesystem_share',
      filename,
      sizeBytes,
      savedPath,
      uri: fileUri || undefined,
      shared,
      shareCancelled
    };
  }

  // Web / Desktop browser fallback only (never reached inside native Capacitor APK)
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('المتصفح لا يدعم حفظ ملف النسخة الاحتياطية');
  }
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  triggerAnchorDownload(blobUrl, filename, 15000);
  return {
    method: 'download',
    filename,
    sizeBytes,
    savedPath: `Downloads/${filename}`,
    shared: false
  };
}

/**
 * Reliable file save/share helper across Desktop browsers, Mobile Chrome/PWA/TWA, and Capacitor Android APK WebView.
 * Never uses window.open or window.alert.
 */
export async function saveOrShareFileToDevice(params: {
  content: string | Blob;
  filename: string;
  mimeType: string;
  title?: string;
  preferShareInApk?: boolean;
  dispatchReadyEvent?: boolean;
  directDownloadOnly?: boolean;
}): Promise<SaveFileResult> {
  const {
    content,
    filename,
    mimeType,
    title,
    preferShareInApk = true,
    dispatchReadyEvent = false,
    directDownloadOnly = false
  } = params;

  const isNative = isNativeCapacitorRuntime();
  const sizeBytes = getUtf8ByteSize(content);

  // Inside native Capacitor APK, never use blob:/directDownloadOnly; route JSON through Filesystem + Share
  if (isNative && /json/i.test(mimeType) && typeof content === 'string') {
    return await saveAndShareJsonBackupInApk({ content, filename, title });
  }

  if (directDownloadOnly && !isNative) {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      throw new Error('المتصفح لا يدعم حفظ الملف مباشرة في مجلد التنزيلات');
    }
    const blob =
      content instanceof Blob ? content : new Blob([content], { type: mimeType });
    let blobUrl = '';
    try {
      blobUrl = URL.createObjectURL(blob);
      triggerAnchorDownload(blobUrl, filename, 15000);
      return { method: 'download', filename, sizeBytes, savedPath: `Downloads/${filename}` };
    } catch (err) {
      if (blobUrl) {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // ignore revoke error
        }
      }
      const detail = err instanceof Error ? err.message : '';
      throw new Error(
        detail
          ? `تعذر حفظ الملف في التنزيلات: ${detail}`
          : 'تعذر حفظ الملف في مجلد التنزيلات'
      );
    }
  }

  const inNativeOrWebView = isNative || isCapacitorNativeOrWebView();

  // Inside Capacitor Android APK, save to Documents/KadiPOS and share via @capacitor/share
  if (preferShareInApk && isNative && typeof content === 'string') {
    try {
      return await saveAndShareJsonBackupInApk({ content, filename, title });
    } catch {
      // Fall through to Web Share fallback below if Filesystem fails
    }
  }

  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });

  if (
    preferShareInApk &&
    inNativeOrWebView &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function'
  ) {
    try {
      const file = new File([blob], filename, { type: mimeType.split(';')[0] });
      const canShareFiles =
        typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] });
      if (canShareFiles) {
        await navigator.share({
          files: [file],
          title: title || filename
        });
        return { method: 'share', filename, sizeBytes, shared: true };
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { method: 'share', filename, sizeBytes, shareCancelled: true };
      }
    }
  }

  if (inNativeOrWebView && !isNative && sizeBytes <= 12 * 1024 * 1024) {
    try {
      const dataUrl = await blobToDataUrl(blob);
      if (dataUrl) {
        triggerAnchorDownload(dataUrl, filename);
        return { method: 'data_uri', filename, sizeBytes };
      }
    } catch {
      // Fall through to blob download
    }
  }

  const blobUrl = URL.createObjectURL(blob);
  triggerAnchorDownload(blobUrl, filename, dispatchReadyEvent ? 60000 : 12000);
  if (dispatchReadyEvent && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('kadi:pdf-ready', { detail: { blobUrl, filename } })
    );
  }
  return { method: 'download', filename, sizeBytes, savedPath: `Downloads/${filename}` };
}
