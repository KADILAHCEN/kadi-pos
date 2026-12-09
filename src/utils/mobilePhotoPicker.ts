import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import {
  compressImageBlobToDataUrl,
  compressImageDataUrl,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_DIM
} from './imageUtils';

export type DevicePhotoSource = 'photos' | 'camera';

export interface DevicePhotoPickOptions {
  source?: DevicePhotoSource;
  maxDim?: number;
  quality?: number;
  maxBytes?: number;
}

export function isNativeCameraPluginAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Camera');
  } catch {
    return false;
  }
}

function isUserCancelledError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    msg.includes('cancel') ||
    msg.includes('user cancelled') ||
    msg.includes('no image picked')
  );
}

/**
 * Picks or captures a photo using @capacitor/camera natively on Android/iOS APKs,
 * downsampling in native Java/Swift before returning to the WebView to eliminate
 * <input type="file"> black-screen and OOM crashes. Returns null if user cancels.
 */
export async function pickPhotoWithCapacitorCamera(
  options: DevicePhotoPickOptions = {}
): Promise<string | null> {
  const {
    source = 'photos',
    maxDim = MAX_PRODUCT_IMAGE_DIM,
    quality = 0.68,
    maxBytes = MAX_PRODUCT_IMAGE_BYTES
  } = options;

  try {
    const permNeeded = source === 'camera' ? 'camera' : 'photos';
    const currentPerm = await Camera.checkPermissions();
    const state = permNeeded === 'camera' ? currentPerm.camera : currentPerm.photos;
    if (state === 'prompt' || state === 'prompt-with-rationale' || state === 'denied') {
      await Camera.requestPermissions({ permissions: [permNeeded] }).catch(() => {});
    }

    const nativeTargetDim = Math.min(1024, Math.max(720, maxDim * 2));
    const photo = await Camera.getPhoto({
      quality: 82,
      width: nativeTargetDim,
      height: nativeTargetDim,
      allowEditing: false,
      correctOrientation: true,
      resultType: CameraResultType.DataUrl,
      source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      presentationStyle: 'fullscreen'
    });

    if (photo.dataUrl) {
      return await compressImageDataUrl(photo.dataUrl, maxDim, maxDim, quality, maxBytes);
    }

    if (photo.webPath) {
      const res = await fetch(photo.webPath);
      const blob = await res.blob();
      return await compressImageBlobToDataUrl(blob, maxDim, maxDim, quality, maxBytes);
    }

    return null;
  } catch (err) {
    if (isUserCancelledError(err)) {
      return null;
    }
    throw err instanceof Error ? err : new Error(String(err));
  }
}
