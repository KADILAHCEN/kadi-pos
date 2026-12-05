import { isCapacitorNativeOrWebView } from '../firebase';

export interface SaveFileResult {
  method: 'share' | 'download' | 'data_uri';
  filename: string;
  sizeBytes: number;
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

  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const sizeBytes = blob.size;

  if (directDownloadOnly) {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      throw new Error('المتصفح لا يدعم حفظ الملف مباشرة في مجلد التنزيلات');
    }
    let blobUrl = '';
    try {
      blobUrl = URL.createObjectURL(blob);
      triggerAnchorDownload(blobUrl, filename, 15000);
      return { method: 'download', filename, sizeBytes };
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

  const inNativeOrWebView = isCapacitorNativeOrWebView();

  // Inside Capacitor Android APK / WebView, native Web Share API delivers the file directly
  // to Phone Files, Google Drive, WhatsApp, or Gmail even when WebView ignores blob: downloads.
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
        return { method: 'share', filename, sizeBytes };
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { method: 'share', filename, sizeBytes };
      }
      // Fall through to download fallbacks if share sheet isn't available
    }
  }

  // On Android WebView where <a href="blob:..." download> can silently fail, prefer data: URI up to 12MB
  if (inNativeOrWebView && sizeBytes <= 12 * 1024 * 1024) {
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
  return { method: 'download', filename, sizeBytes };
}
