import crypto from 'node:crypto';
import express from 'express';
import {
  createApiCallerProofMiddleware,
  getClientIp,
  sameOriginGuard,
  type SecurityRouterState
} from './securityRouter.ts';

export const DEFAULT_CLOUDINARY_UPLOAD_PRESET = 'kadi-pos-upload';
export const DEFAULT_CLOUDINARY_FOLDER = 'kadi-pos';
export const MAX_CLOUDINARY_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;

export interface CloudinaryRouterOptions {
  fetchImpl?: typeof fetch;
  securityState?: SecurityRouterState;
  enforceCallerProof?: boolean;
}

export function sanitizeCloudinaryPublicId(
  barcode?: string,
  productId?: string,
  slotSuffix?: string
): string {
  const cleanId =
    String(productId || barcode || `product_${Date.now()}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '') || `product_${Date.now()}`;

  const cleanSlot = String(slotSuffix || 'img_1').trim().toLowerCase();
  let imgName = 'img_1';
  const extraMatch = cleanSlot.match(/^(?:extra|img)_(\d+)$/);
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
  } else if (extraMatch && Number(extraMatch[1]) >= 4) {
    imgName = `img_${Number(extraMatch[1])}`;
  } else if (cleanSlot === 'category_thumb') {
    imgName = 'thumb';
  }

  return `kadi_pos/${cleanId.slice(0, 70)}/${imgName}`;
}

export function sanitizeCloudinaryFolder(folder?: string): string {
  const cleaned = String(folder || DEFAULT_CLOUDINARY_FOLDER)
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9_/-]/g, '');
  return cleaned || DEFAULT_CLOUDINARY_FOLDER;
}

export function sanitizeCloudinaryCloudName(cloudName?: string): string {
  const cleaned = String(cloudName || '').trim();
  if (!cleaned || !/^[a-zA-Z0-9_-]{2,64}$/.test(cleaned)) {
    return '';
  }
  return cleaned;
}

export function sanitizeFullPublicId(rawPublicId?: string): string {
  const cleaned = String(rawPublicId || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.(png|jpe?g|webp|gif)$/i, '')
    .replace(/[^a-zA-Z0-9_/-]/g, '');
  return cleaned.slice(0, 160);
}

export function signCloudinaryParams(
  params: Record<string, string | number | boolean | undefined>,
  apiSecret: string
): string {
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && String(value) !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`);
  return crypto
    .createHash('sha1')
    .update(`${entries.join('&')}${apiSecret}`, 'utf8')
    .digest('hex');
}

function parseValidatedImageDataUrl(imageDataUrl: string): {
  mimeType: string;
  extension: string;
  buffer: Buffer;
} | null {
  const raw = String(imageDataUrl || '').trim();
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const extension = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer || buffer.length === 0 || buffer.length > MAX_CLOUDINARY_IMAGE_BYTES) {
    return null;
  }
  return { mimeType, extension, buffer };
}

async function destroyCloudinaryAsset(params: {
  fetchFn: typeof fetch;
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  fullPublicId: string;
}): Promise<{ ok: boolean; result?: string }> {
  const cleanId = sanitizeFullPublicId(params.fullPublicId);
  if (!cleanId) return { ok: false };
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    {
      invalidate: 'true',
      public_id: cleanId,
      timestamp
    },
    params.apiSecret
  );
  const body = new URLSearchParams({
    public_id: cleanId,
    api_key: params.apiKey,
    timestamp: String(timestamp),
    invalidate: 'true',
    signature
  });
  const res = await params.fetchFn(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(params.cloudName)}/image/destroy`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    }
  );
  if (!res.ok) {
    return { ok: false };
  }
  const data = (await res.json().catch(() => ({}))) as { result?: string };
  return { ok: true, result: data.result };
}

export function createCloudinaryRouter(options?: CloudinaryRouterOptions): express.Router {
  const fetchFn = options?.fetchImpl || globalThis.fetch;
  const router = express.Router();
  const callerProofGuard = options?.enforceCallerProof
    ? createApiCallerProofMiddleware(options.securityState)
    : (_req: express.Request, _res: express.Response, next: express.NextFunction) => next();
  const requestTimestamps = new Map<string, number[]>();

  const cleanup = setInterval(() => {
    const cutoff = Date.now() - RATE_WINDOW_MS;
    for (const [ip, list] of requestTimestamps.entries()) {
      const recent = list.filter((t) => t > cutoff);
      if (recent.length === 0) requestTimestamps.delete(ip);
      else requestTimestamps.set(ip, recent);
    }
  }, 120_000);
  cleanup.unref?.();

  function rateLimitGuard(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) {
    const now = Date.now();
    const cutoff = now - RATE_WINDOW_MS;
    const ip = getClientIp(req);
    const recent = (requestTimestamps.get(ip) || []).filter((t) => t > cutoff);
    if (recent.length >= RATE_MAX_REQUESTS) {
      return res.status(429).json({
        ok: false,
        error: 'Too many Cloudinary requests. Please wait a moment and try again.',
        code: 'RATE_LIMIT_EXCEEDED'
      });
    }
    recent.push(now);
    requestTimestamps.set(ip, recent);
    return next();
  }

  function readServerCloudinaryEnv(cloudNameOverride?: string) {
    const cloudName = sanitizeCloudinaryCloudName(
      process.env.CLOUDINARY_CLOUD_NAME ||
        process.env.VITE_CLOUDINARY_CLOUD_NAME ||
        cloudNameOverride
    );
    const apiKey = String(process.env.CLOUDINARY_API_KEY || '').trim();
    const apiSecret = String(process.env.CLOUDINARY_API_SECRET || '').trim();
    const uploadPreset =
      String(
        process.env.CLOUDINARY_UPLOAD_PRESET ||
          process.env.VITE_CLOUDINARY_UPLOAD_PRESET ||
          DEFAULT_CLOUDINARY_UPLOAD_PRESET
      ).trim() || DEFAULT_CLOUDINARY_UPLOAD_PRESET;
    const folder = sanitizeCloudinaryFolder(
      process.env.CLOUDINARY_FOLDER || process.env.VITE_CLOUDINARY_FOLDER || DEFAULT_CLOUDINARY_FOLDER
    );
    return {
      cloudName,
      apiKey,
      apiSecret,
      uploadPreset,
      folder,
      hasSignedCredentials: Boolean(cloudName && apiKey && apiSecret)
    };
  }

  router.get('/cloudinary/config', sameOriginGuard, (_req, res) => {
    const env = readServerCloudinaryEnv();
    return res.json({
      ok: true,
      configured: env.hasSignedCredentials,
      hasCloudName: Boolean(env.cloudName),
      cloudName: env.cloudName,
      uploadPreset: env.uploadPreset,
      folder: env.folder
    });
  });

  router.post('/cloudinary/upload', sameOriginGuard, callerProofGuard, rateLimitGuard, async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        imageDataUrl?: unknown;
        barcode?: unknown;
        productId?: unknown;
        slotSuffix?: unknown;
        exactPublicId?: unknown;
        previousPublicId?: unknown;
        cloudNameOverride?: unknown;
        folderOverride?: unknown;
      };

      const rawDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
      const parsedImage = parseValidatedImageDataUrl(rawDataUrl);
      if (!parsedImage) {
        return res.status(400).json({
          ok: false,
          code: 'INVALID_IMAGE',
          error: 'الصورة غير صالحة أو يتجاوز حجمها الحد الأقصى (2MB).'
        });
      }

      const env = readServerCloudinaryEnv(
        typeof body.cloudNameOverride === 'string' ? body.cloudNameOverride : undefined
      );
      const cleanExactPublicId =
        typeof body.exactPublicId === 'string' ? sanitizeFullPublicId(body.exactPublicId) : '';
      const hasExactPublicId = cleanExactPublicId.length > 0;
      const candidatePublicId = hasExactPublicId
        ? cleanExactPublicId
        : sanitizeCloudinaryPublicId(
            typeof body.barcode === 'string' ? body.barcode : '',
            typeof body.productId === 'string' ? body.productId : '',
            typeof body.slotSuffix === 'string' ? body.slotSuffix : undefined
          );
      const omitFolder = hasExactPublicId || candidatePublicId.startsWith('kadi_pos/');
      const folder = omitFolder
        ? ''
        : typeof body.folderOverride === 'string' && body.folderOverride.trim()
        ? sanitizeCloudinaryFolder(body.folderOverride)
        : env.folder;
      const publicId = candidatePublicId;
      const fullPublicId = omitFolder || !folder ? publicId : `${folder}/${publicId}`;

      if (!env.hasSignedCredentials) {
        return res.status(503).json({
          ok: false,
          code: 'MISSING_CLOUDINARY_CREDENTIALS',
          error:
            'بيانات Cloudinary السرية (CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET) غير مضبوطة على الخادم.',
          cloudName: env.cloudName,
          uploadPreset: env.uploadPreset,
          folder: omitFolder ? publicId.split('/').slice(0, -1).join('/') : folder,
          publicId,
          fileName: `${publicId.split('/').pop() || publicId}.jpg`
        });
      }

      if (!hasExactPublicId) {
        const slotSuffixStr = typeof body.slotSuffix === 'string' ? body.slotSuffix.trim() : '';
        const isSecondarySlot =
          /^(product|usage|secondary|tertiary|slot_[2-9]|img_[2-9]|img_\d{2,}|extra_\d+)$/i.test(
            slotSuffixStr
          );
        // Delete existing image(s) only for legacy primary slot replacement, never touching slot 1 when uploading slot 2/3/extra
        const previousFullId = sanitizeFullPublicId(
          typeof body.previousPublicId === 'string' ? body.previousPublicId : ''
        );
        if (!isSecondarySlot && previousFullId && previousFullId !== fullPublicId) {
          await destroyCloudinaryAsset({
            fetchFn,
            cloudName: env.cloudName,
            apiKey: env.apiKey,
            apiSecret: env.apiSecret,
            fullPublicId: previousFullId
          }).catch(() => undefined);
        }
        await destroyCloudinaryAsset({
          fetchFn,
          cloudName: env.cloudName,
          apiKey: env.apiKey,
          apiSecret: env.apiSecret,
          fullPublicId
        }).catch(() => undefined);
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const signPayload: Record<string, string | number | boolean | undefined> = {
        format: 'jpg',
        invalidate: 'true',
        overwrite: 'true',
        public_id: publicId,
        timestamp,
        ...(omitFolder || !folder ? {} : { folder })
      };
      const signature = signCloudinaryParams(signPayload, env.apiSecret);

      const form = new FormData();
      const fileBase = publicId.split('/').pop() || publicId;
      const blob = new Blob([new Uint8Array(parsedImage.buffer)], {
        type: parsedImage.mimeType
      });
      form.append('file', blob, `${fileBase}.${parsedImage.extension}`);
      form.append('api_key', env.apiKey);
      form.append('timestamp', String(timestamp));
      if (!omitFolder && folder) {
        form.append('folder', folder);
      }
      form.append('public_id', publicId);
      form.append('format', 'jpg');
      form.append('overwrite', 'true');
      form.append('invalidate', 'true');
      form.append('signature', signature);

      const uploadRes = await fetchFn(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.cloudName)}/image/upload`,
        {
          method: 'POST',
          body: form
        }
      );

      const uploadJson = (await uploadRes.json().catch(() => ({}))) as {
        secure_url?: string;
        url?: string;
        public_id?: string;
        format?: string;
        bytes?: number;
        error?: { message?: string };
      };

      if (!uploadRes.ok || !uploadJson.secure_url) {
        const message =
          uploadJson?.error?.message || `Cloudinary upload failed (${uploadRes.status})`;
        return res.status(uploadRes.status >= 400 ? uploadRes.status : 502).json({
          ok: false,
          code: 'CLOUDINARY_UPLOAD_FAILED',
          error: message
        });
      }

      return res.json({
        ok: true,
        image_url: uploadJson.secure_url,
        public_id: uploadJson.public_id || fullPublicId,
        fileName: `${fileBase}.jpg`,
        folder: hasExactPublicId ? cleanExactPublicId.split('/').slice(0, -1).join('/') : folder,
        bytes: uploadJson.bytes ?? parsedImage.buffer.length
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Cloudinary upload error';
      return res.status(500).json({
        ok: false,
        code: 'CLOUDINARY_INTERNAL_ERROR',
        error: message
      });
    }
  });

  router.post('/cloudinary/delete', sameOriginGuard, callerProofGuard, rateLimitGuard, async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        barcode?: unknown;
        productId?: unknown;
        publicId?: unknown;
        cloudNameOverride?: unknown;
        folderOverride?: unknown;
      };
      const env = readServerCloudinaryEnv(
        typeof body.cloudNameOverride === 'string' ? body.cloudNameOverride : undefined
      );
      if (!env.hasSignedCredentials) {
        return res.status(503).json({
          ok: false,
          code: 'MISSING_CLOUDINARY_CREDENTIALS',
          error: 'Cloudinary credentials not configured on server.'
        });
      }
      const folder =
        typeof body.folderOverride === 'string' && body.folderOverride.trim()
          ? sanitizeCloudinaryFolder(body.folderOverride)
          : env.folder;
      const rawProvidedId =
        typeof body.publicId === 'string' && body.publicId.trim()
          ? sanitizeFullPublicId(body.publicId)
          : '';
      const fallbackPublicId = sanitizeCloudinaryPublicId(
        typeof body.barcode === 'string' ? body.barcode : '',
        typeof body.productId === 'string' ? body.productId : ''
      );
      const resolvedFullId =
        rawProvidedId ||
        (fallbackPublicId.startsWith('kadi_pos/') ? fallbackPublicId : `${folder}/${fallbackPublicId}`);
      const result = await destroyCloudinaryAsset({
        fetchFn,
        cloudName: env.cloudName,
        apiKey: env.apiKey,
        apiSecret: env.apiSecret,
        fullPublicId: resolvedFullId
      });
      return res.json({ ok: result.ok, public_id: resolvedFullId, result: result.result || 'ok' });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to delete Cloudinary image'
      });
    }
  });

  return router;
}
