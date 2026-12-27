import {
  validateAndComputeOrderPayload,
  validatePriceOverridePayload,
  validateProductPayload
} from './criticalValidation';
import { checkPinRateLimit, hashPosPin, recordPinAttempt } from './pinSecurity';
import { recordAuditEvent } from './auditLog';

export interface BackendCheckOutcome<T = unknown> {
  ok: boolean;
  verifiedByServer: boolean;
  blockedByServer?: boolean;
  code?: string;
  error?: string;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
  data?: T;
}

async function postJsonWithFallback<T>(
  url: string,
  payload: Record<string, unknown>,
  timeoutMs = 2800
): Promise<{ reachedServer: boolean; status: number; body: Record<string, unknown> & T }> {
  if (
    typeof window === 'undefined' ||
    typeof fetch !== 'function' ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return { reachedServer: false, status: 0, body: {} as Record<string, unknown> & T };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      credentials: 'same-origin',
      signal: controller.signal,
      body: JSON.stringify(payload)
    });
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json') || resp.status === 404 || resp.status >= 500) {
      return { reachedServer: false, status: resp.status, body: {} as Record<string, unknown> & T };
    }
    const body = (await resp.json().catch(() => null)) as (Record<string, unknown> & T) | null;
    if (!body || typeof body !== 'object') {
      return { reachedServer: false, status: resp.status, body: {} as Record<string, unknown> & T };
    }
    if (resp.status === 403 && body.code === 'FORBIDDEN_ORIGIN') {
      return { reachedServer: false, status: resp.status, body: {} as Record<string, unknown> & T };
    }
    return { reachedServer: true, status: resp.status, body };
  } catch {
    return { reachedServer: false, status: 0, body: {} as Record<string, unknown> & T };
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyPinWithRateLimit(params: {
  pin: string;
  scope?: string;
  storeId?: string;
  expectedPinHash?: string;
  localCheck: (pin: string) => boolean;
}): Promise<BackendCheckOutcome> {
  const scope = params.scope || 'manager';
  const storeId = params.storeId || 'kadi_pos_default';

  const localRate = checkPinRateLimit(`${storeId}:${scope}`);
  if (!localRate.allowed) {
    return {
      ok: false,
      verifiedByServer: false,
      blockedByServer: true,
      code: 'AUTH_RATE_LIMITED',
      retryAfterSeconds: localRate.retryAfterSeconds,
      remainingAttempts: 0,
      error: `تم قفل التحقق مؤقتاً بعد عدة محاولات خاطئة. أعد المحاولة بعد ${localRate.retryAfterSeconds} ثانية.`
    };
  }

  const expectedHash = params.expectedPinHash || '';
  const serverRes = await postJsonWithFallback('/api/auth/verify-pin', {
    pin: params.pin,
    scope,
    storeId,
    ...(expectedHash ? { expectedPinHash: expectedHash } : {})
  });

  if (serverRes.reachedServer) {
    if (serverRes.status === 429) {
      return {
        ok: false,
        verifiedByServer: true,
        blockedByServer: true,
        code: 'AUTH_RATE_LIMITED',
        retryAfterSeconds: Number(serverRes.body.retryAfterSeconds) || 900,
        remainingAttempts: 0,
        error: String(serverRes.body.error || 'تم قفل التحقق مؤقتاً بسبب محاولات خاطئة متكررة.')
      };
    }
    if (serverRes.status >= 200 && serverRes.status < 300 && serverRes.body.ok) {
      recordPinAttempt(`${storeId}:${scope}`, true);
      return { ok: true, verifiedByServer: true };
    }
    if (serverRes.status === 401 && serverRes.body.code === 'INVALID_CREDENTIALS') {
      // Only treat as authoritative mismatch if server already had a hash or expectedPinHash matched schema
      const localMatched = params.localCheck(params.pin);
      if (!localMatched) {
        const nextLimit = recordPinAttempt(`${storeId}:${scope}`, false);
        return {
          ok: false,
          verifiedByServer: true,
          blockedByServer: !nextLimit.allowed,
          code: !nextLimit.allowed ? 'AUTH_RATE_LIMITED' : 'INVALID_CREDENTIALS',
          retryAfterSeconds: nextLimit.retryAfterSeconds,
          remainingAttempts:
            typeof serverRes.body.remainingAttempts === 'number'
              ? serverRes.body.remainingAttempts
              : nextLimit.remainingAttempts,
          error: String(serverRes.body.error || 'الرقم السري غير صحيح')
        };
      }
    }
  }

  // Offline / PWA / initial unprovisioned local hash fallback with local brute-force protection
  const matched = params.localCheck(params.pin);
  const nextLimit = recordPinAttempt(`${storeId}:${scope}`, matched);
  if (!matched) {
    return {
      ok: false,
      verifiedByServer: false,
      blockedByServer: !nextLimit.allowed,
      code: !nextLimit.allowed ? 'AUTH_RATE_LIMITED' : 'INVALID_CREDENTIALS',
      retryAfterSeconds: nextLimit.retryAfterSeconds,
      remainingAttempts: nextLimit.remainingAttempts,
      error: !nextLimit.allowed
        ? `تم قفل التحقق مؤقتاً بعد 5 محاولات خاطئة. انتظر ${nextLimit.retryAfterSeconds} ثانية.`
        : 'الرقم السري غير صحيح'
    };
  }

  // Sync verified hash to backend silently if online
  if (serverRes.reachedServer) {
    void postJsonWithFallback('/api/auth/setup-pin', {
      newPin: params.pin,
      scope,
      storeId
    });
  }

  return { ok: true, verifiedByServer: false };
}

export async function validateProductWithBackend(
  productData: Record<string, unknown>
): Promise<BackendCheckOutcome<{ product: ReturnType<typeof validateProductPayload> }>> {
  const localCheck = validateProductPayload(productData);
  if (!localCheck.ok) {
    return {
      ok: false,
      verifiedByServer: false,
      blockedByServer: true,
      code: localCheck.code,
      error: localCheck.error
    };
  }

  const serverRes = await postJsonWithFallback('/api/validate/product', productData);
  if (serverRes.reachedServer) {
    if (!serverRes.body.ok || serverRes.status >= 400) {
      const serverCode = String(serverRes.body.code || `HTTP_${serverRes.status}`);
      const serverMsg = String(serverRes.body.error || '').trim();
      console.error('Backend product validation error:', serverCode, serverMsg, serverRes.body);
      return {
        ok: false,
        verifiedByServer: true,
        blockedByServer: true,
        code: serverCode,
        error: serverMsg ? `${serverMsg} [${serverCode}]` : `فشل التحقق من بيانات المنتج [${serverCode}]`
      };
    }
    return { ok: true, verifiedByServer: true };
  }

  return { ok: true, verifiedByServer: false };
}

export async function validateOrderWithBackend(
  orderPayload: Record<string, unknown>
): Promise<BackendCheckOutcome> {
  const localCheck = validateAndComputeOrderPayload(orderPayload);
  if (!localCheck.ok) {
    return {
      ok: false,
      verifiedByServer: false,
      blockedByServer: true,
      code: localCheck.code,
      error: localCheck.error
    };
  }

  const serverRes = await postJsonWithFallback('/api/validate/order', orderPayload);
  if (serverRes.reachedServer) {
    if (!serverRes.body.ok || serverRes.status >= 400) {
      return {
        ok: false,
        verifiedByServer: true,
        blockedByServer: true,
        code: String(serverRes.body.code || 'VALIDATION_ERROR'),
        error: String(serverRes.body.error || 'رفض الخادم بيانات الطلب')
      };
    }
    return { ok: true, verifiedByServer: true, data: serverRes.body.order };
  }

  return { ok: true, verifiedByServer: false, data: localCheck.computed };
}

export async function validatePriceOverrideWithBackend(params: {
  productId: string;
  newPrice: number;
  costPrice: number;
  reason: string;
  managerPin?: string;
  expectedPinHash?: string;
  storeId?: string;
}): Promise<BackendCheckOutcome> {
  const localCheck = validatePriceOverridePayload(params);
  if (!localCheck.ok) {
    return {
      ok: false,
      verifiedByServer: false,
      blockedByServer: true,
      code: localCheck.code,
      error: localCheck.error
    };
  }

  const serverRes = await postJsonWithFallback('/api/validate/price-override', {
    ...params,
    expectedPinHash:
      params.expectedPinHash ||
      (params.managerPin ? hashPosPin(params.managerPin, params.storeId || 'kadi_pos_default') : undefined)
  });

  if (serverRes.reachedServer && (serverRes.status === 400 || serverRes.status === 429)) {
    return {
      ok: false,
      verifiedByServer: true,
      blockedByServer: true,
      code: String(serverRes.body.code || 'VALIDATION_ERROR'),
      error: String(serverRes.body.error || 'رفض الخادم تعديل السعر')
    };
  }

  void recordAuditEvent({
    action: 'price_override',
    details: `تعديل سعر المنتج ${params.productId} إلى ${params.newPrice} د.م (السبب: ${params.reason || 'غير محدد'})`
  });

  return { ok: true, verifiedByServer: serverRes.reachedServer };
}
