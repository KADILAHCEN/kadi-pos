import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  validateAndComputeOrderPayload,
  validatePriceOverridePayload,
  validateProductPayload
} from '../src/utils/criticalValidation.ts';

const SESSION_COOKIE_NAME = 'kadi_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

// Ephemeral per-process fallback only when POS_SESSION_SECRET is omitted in dev/preview;
// production deployments set POS_SESSION_SECRET via environment secrets.
const RUNTIME_SESSION_SECRET =
  (process.env.POS_SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

export const AUTH_WINDOW_MS = 15 * 60 * 1000;
export const AUTH_MAX_REQUESTS_PER_WINDOW = 25;
export const AUTH_MAX_FAILED_ATTEMPTS = 5;

export interface SecurityRouterState {
  authRequestTimestamps: Map<string, number[]>;
  authFailures: Map<string, { timestamps: number[]; lockedUntil: number }>;
  storePinHashes: Map<string, string>; // key: `${storeId}:${scope}` -> `scrypt$salt$hash`
  revokedTokens: Set<string>;
  persistencePath?: string;
}

interface PersistedSecuritySnapshot {
  version: 1;
  storePinHashes: Record<string, string>;
  authFailures: Record<string, { timestamps: number[]; lockedUntil: number }>;
  revokedTokens: string[];
}

function loadPersistedSecurityState(persistencePath?: string): Partial<PersistedSecuritySnapshot> | null {
  if (!persistencePath) return null;
  try {
    if (!fs.existsSync(persistencePath)) return null;
    const raw = fs.readFileSync(persistencePath, 'utf8');
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSecuritySnapshot>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function persistSecurityState(state: SecurityRouterState): void {
  if (!state.persistencePath) return;
  try {
    const now = Date.now();
    const cutoff = now - AUTH_WINDOW_MS;
    const cleanFailures: Record<string, { timestamps: number[]; lockedUntil: number }> = {};
    for (const [k, rec] of state.authFailures.entries()) {
      const recent = rec.timestamps.filter((t) => t > cutoff);
      if (recent.length > 0 || rec.lockedUntil > now) {
        cleanFailures[k] = { timestamps: recent, lockedUntil: rec.lockedUntil };
      }
    }
    const payload: PersistedSecuritySnapshot = {
      version: 1,
      storePinHashes: Object.fromEntries(state.storePinHashes.entries()),
      authFailures: cleanFailures,
      revokedTokens: Array.from(state.revokedTokens).slice(-1000)
    };
    const dir = path.dirname(state.persistencePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${state.persistencePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, state.persistencePath);
  } catch {
    // non-fatal on read-only filesystems
  }
}

export function createSecurityRouterState(persistencePath?: string): SecurityRouterState {
  const loaded = loadPersistedSecurityState(persistencePath);
  const storePinHashes = new Map<string, string>();
  const authFailures = new Map<string, { timestamps: number[]; lockedUntil: number }>();
  const revokedTokens = new Set<string>();

  if (loaded?.storePinHashes && typeof loaded.storePinHashes === 'object') {
    for (const [k, v] of Object.entries(loaded.storePinHashes)) {
      if (typeof v === 'string' && v.startsWith('scrypt$')) {
        storePinHashes.set(k, v);
      }
    }
  }
  if (loaded?.authFailures && typeof loaded.authFailures === 'object') {
    const now = Date.now();
    const cutoff = now - AUTH_WINDOW_MS;
    for (const [k, rec] of Object.entries(loaded.authFailures)) {
      if (!rec || typeof rec !== 'object') continue;
      const recent = Array.isArray(rec.timestamps) ? rec.timestamps.filter((t) => typeof t === 'number' && t > cutoff) : [];
      const lockedUntil = typeof rec.lockedUntil === 'number' ? rec.lockedUntil : 0;
      if (recent.length > 0 || lockedUntil > now) {
        authFailures.set(k, { timestamps: recent, lockedUntil });
      }
    }
  }
  if (Array.isArray(loaded?.revokedTokens)) {
    for (const jti of loaded.revokedTokens) {
      if (typeof jti === 'string' && jti.trim()) {
        revokedTokens.add(jti.trim());
      }
    }
  }

  return {
    authRequestTimestamps: new Map(),
    authFailures,
    storePinHashes,
    revokedTokens,
    persistencePath
  };
}

export function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function hashPinWithScrypt(pin: string, saltHex?: string): string {
  const clean = (pin || '').trim();
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPinWithScrypt(candidatePin: string, storedScrypt: string): boolean {
  const clean = (candidatePin || '').trim();
  if (!clean || !storedScrypt.startsWith('scrypt$')) return false;
  const parts = storedScrypt.split('$');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(clean, salt, 32);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashScopedSha256(pin: string, scopeId = 'kadi_pos_default'): string {
  const clean = (pin || '').trim();
  if (!clean) return '';
  return `sha256:${crypto
    .createHash('sha256')
    .update(`${scopeId}::${clean}`, 'utf8')
    .digest('hex')}`;
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface SessionPayload {
  jti: string;
  sub: string;
  role: 'manager' | 'cashier';
  storeId: string;
  exp: number;
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string,
  revokedTokens?: Set<string>
): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!timingSafeEqualStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() >= parsed.exp) return null;
    if (revokedTokens && parsed.jti && revokedTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req: express.Request): Record<string, string> {
  const raw = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'string') return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

function extractCallerSession(
  req: express.Request,
  state: SecurityRouterState
): { session: SessionPayload | null; bearerToken: string | null } {
  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  const session =
    verifySessionToken(cookieToken || '', state.revokedTokens) ||
    verifySessionToken(bearerToken || '', state.revokedTokens);
  return { session, bearerToken };
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    isHttps ? 'SameSite=None' : 'SameSite=Lax'
  ];
  if (isHttps) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax'
  ];
  if (isHttps) parts.push('Secure', 'Partitioned');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isAllowedOriginOrUrl(rawUrl: string, req: express.Request): boolean {
  const url = new URL(rawUrl);
  const originHost = url.hostname.toLowerCase();
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  const expectedHost = rawHost.replace(/:\d+$/, '').toLowerCase();
  const extraAllowed = String(process.env.ALLOWED_CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isLocalOrigin =
    originHost === 'localhost' ||
    originHost === '127.0.0.1' ||
    url.protocol === 'capacitor:';
  const isExplicitlyAllowed =
    extraAllowed.includes(rawUrl.trim().toLowerCase()) ||
    extraAllowed.includes(originHost);

  return !expectedHost || originHost === expectedHost || isLocalOrigin || isExplicitlyAllowed;
}

export function sameOriginGuard(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const originHeader = req.headers.origin;
  if (typeof originHeader === 'string' && originHeader.trim()) {
    try {
      if (!isAllowedOriginOrUrl(originHeader, req)) {
        return res.status(403).json({
          ok: false,
          error: 'Cross-origin request blocked.',
          code: 'FORBIDDEN_ORIGIN'
        });
      }
      res.setHeader('Vary', 'Origin');
    } catch {
      return res.status(400).json({ ok: false, error: 'Invalid Origin header', code: 'INVALID_ORIGIN' });
    }
  }
  const refererHeader = req.headers.referer;
  if ((!originHeader || !originHeader.trim()) && typeof refererHeader === 'string' && refererHeader.trim()) {
    try {
      if (!isAllowedOriginOrUrl(refererHeader, req)) {
        return res.status(403).json({
          ok: false,
          error: 'Cross-origin referer blocked.',
          code: 'FORBIDDEN_ORIGIN'
        });
      }
    } catch {
      return res.status(400).json({ ok: false, error: 'Invalid Referer header', code: 'INVALID_ORIGIN' });
    }
  }
  return next();
}

function hasValidJwtShape(token: string | null): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      exp?: unknown;
      sub?: unknown;
      user_id?: unknown;
    };
    const sub = String(payload?.user_id || payload?.sub || '').trim();
    if (!sub) return false;
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function createApiCallerProofMiddleware(state?: SecurityRouterState) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const { session, bearerToken } = extractCallerSession(
      req,
      state || createSecurityRouterState()
    );
    if (session || hasValidJwtShape(bearerToken)) {
      return next();
    }

    const strictAuth = String(process.env.STRICT_API_AUTH || '').toLowerCase() === 'true';
    if (strictAuth) {
      return res.status(401).json({
        ok: false,
        code: 'AUTH_REQUIRED',
        error: 'جلسة مصادق عليها مطلوبة لتنفيذ هذا الطلب.'
      });
    }

    const hasOrigin = typeof req.headers.origin === 'string' && req.headers.origin.trim().length > 0;
    const hasReferer = typeof req.headers.referer === 'string' && req.headers.referer.trim().length > 0;
    const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
    const xRequestedWith = String(req.headers['x-requested-with'] || '').trim();
    const isSameOriginFetch =
      hasOrigin ||
      hasReferer ||
      secFetchSite === 'same-origin' ||
      secFetchSite === 'same-site' ||
      xRequestedWith === 'XMLHttpRequest';

    if (!isSameOriginFetch) {
      return res.status(401).json({
        ok: false,
        code: 'CALLER_PROOF_REQUIRED',
        error: 'الطلب مرفوض خارج نطاق التطبيق أو بدون جلسة مصادق عليها.'
      });
    }

    return next();
  };
}

function createServerSupabaseClient(callerBearerToken?: string | null): SupabaseClient | null {
  const url = String(process.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = String(process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !/^https?:\/\//i.test(url) || !anonKey) return null;
  const headers: Record<string, string> = {};
  if (callerBearerToken && callerBearerToken.split('.').length === 3) {
    headers.Authorization = `Bearer ${callerBearerToken}`;
  }
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    },
    ...(Object.keys(headers).length > 0 ? { global: { headers } } : {})
  });
}

export function createSecurityRouter(
  customState?: SecurityRouterState,
  options?: { persistencePath?: string }
): {
  router: express.Router;
  state: SecurityRouterState;
} {
  const state = customState || createSecurityRouterState(options?.persistencePath);
  const router = express.Router();

  const cleanupInterval = setInterval(() => {
    const cutoff = Date.now() - AUTH_WINDOW_MS;
    for (const [k, list] of state.authRequestTimestamps.entries()) {
      const recent = list.filter((t) => t > cutoff);
      if (recent.length === 0) state.authRequestTimestamps.delete(k);
      else state.authRequestTimestamps.set(k, recent);
    }
    for (const [k, rec] of state.authFailures.entries()) {
      const recent = rec.timestamps.filter((t) => t > cutoff);
      if (recent.length === 0 && rec.lockedUntil <= Date.now()) {
        state.authFailures.delete(k);
      } else {
        state.authFailures.set(k, { timestamps: recent, lockedUntil: rec.lockedUntil });
      }
    }
  }, 120_000);
  cleanupInterval.unref?.();

  // Strict sliding-window request rate limiter across ALL /api/auth/* routes
  const authRateLimiter = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const now = Date.now();
    const cutoff = now - AUTH_WINDOW_MS;
    const ip = getClientIp(req);
    const recent = (state.authRequestTimestamps.get(ip) || []).filter((t) => t > cutoff);

    if (recent.length >= AUTH_MAX_REQUESTS_PER_WINDOW) {
      const oldest = recent[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + AUTH_WINDOW_MS - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        ok: false,
        code: 'AUTH_RATE_LIMITED',
        error: 'تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى الانتظار والمحاولة لاحقاً.',
        retryAfterSeconds: retryAfterSec,
        remainingAttempts: 0
      });
    }

    recent.push(now);
    state.authRequestTimestamps.set(ip, recent);
    return next();
  };

  function checkAuthFailureLock(key: string): {
    blocked: boolean;
    retryAfterSeconds: number;
    remainingAttempts: number;
  } {
    const now = Date.now();
    const rec = state.authFailures.get(key);
    if (!rec) {
      return { blocked: false, retryAfterSeconds: 0, remainingAttempts: AUTH_MAX_FAILED_ATTEMPTS };
    }
    if (rec.lockedUntil > now) {
      return {
        blocked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
        remainingAttempts: 0
      };
    }
    const recent = rec.timestamps.filter((t) => t > now - AUTH_WINDOW_MS);
    state.authFailures.set(key, { timestamps: recent, lockedUntil: 0 });
    return {
      blocked: false,
      retryAfterSeconds: 0,
      remainingAttempts: Math.max(0, AUTH_MAX_FAILED_ATTEMPTS - recent.length)
    };
  }

  function recordAuthFailure(key: string): {
    locked: boolean;
    retryAfterSeconds: number;
    remainingAttempts: number;
  } {
    const now = Date.now();
    const prev = state.authFailures.get(key);
    const recent = (prev?.timestamps || []).filter((t) => t > now - AUTH_WINDOW_MS);
    recent.push(now);
    const locked = recent.length >= AUTH_MAX_FAILED_ATTEMPTS;
    const lockedUntil = locked ? now + AUTH_WINDOW_MS : 0;
    state.authFailures.set(key, { timestamps: recent, lockedUntil });
    if (locked) {
      persistSecurityState(state);
    }
    return {
      locked,
      retryAfterSeconds: locked ? Math.ceil(AUTH_WINDOW_MS / 1000) : 0,
      remainingAttempts: Math.max(0, AUTH_MAX_FAILED_ATTEMPTS - recent.length)
    };
  }

  function clearAuthFailure(key: string): void {
    if (state.authFailures.delete(key)) {
      persistSecurityState(state);
    }
  }

  // Apply origin guard + rate limiting to all /api/auth endpoints
  router.use('/auth', sameOriginGuard, authRateLimiter);

  router.get('/auth/session', (req, res) => {
    const { session } = extractCallerSession(req, state);
    if (!session) {
      return res.json({ ok: true, authenticated: false });
    }
    return res.json({
      ok: true,
      authenticated: true,
      user: { sub: session.sub, role: session.role, storeId: session.storeId },
      expiresAt: session.exp
    });
  });

  router.post('/auth/logout', (req, res) => {
    const { session } = extractCallerSession(req, state);
    if (session?.jti) {
      state.revokedTokens.add(session.jti);
      persistSecurityState(state);
    }
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  const handlePinOrLoginAuth = (req: express.Request, res: express.Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      pin?: unknown;
      scope?: unknown;
      storeId?: unknown;
      expectedPinHash?: unknown;
      role?: unknown;
      userId?: unknown;
    };

    const ip = getClientIp(req);
    const scope = typeof body.scope === 'string' && body.scope.trim() ? body.scope.trim().slice(0, 40) : 'manager';
    const storeId =
      typeof body.storeId === 'string' && body.storeId.trim()
        ? body.storeId.trim().slice(0, 128)
        : 'kadi_pos_default';
    const lockKey = `${ip}::${storeId}::${scope}`;

    const lockStatus = checkAuthFailureLock(lockKey);
    if (lockStatus.blocked) {
      res.setHeader('Retry-After', String(lockStatus.retryAfterSeconds));
      return res.status(429).json({
        ok: false,
        code: 'AUTH_RATE_LIMITED',
        error: `تم قفل التحقق مؤقتاً بعد عدة محاولات خاطئة. أعد المحاولة بعد ${lockStatus.retryAfterSeconds} ثانية.`,
        retryAfterSeconds: lockStatus.retryAfterSeconds,
        remainingAttempts: 0
      });
    }

    const candidatePin = typeof body.pin === 'string' ? body.pin.trim() : '';
    if (!candidatePin || candidatePin.length > 16) {
      const fail = recordAuthFailure(lockKey);
      if (fail.locked) {
        res.setHeader('Retry-After', String(fail.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          code: 'AUTH_RATE_LIMITED',
          error: 'تم قفل التحقق مؤقتاً بعد 5 محاولات خاطئة.',
          retryAfterSeconds: fail.retryAfterSeconds,
          remainingAttempts: 0
        });
      }
      return res.status(401).json({
        ok: false,
        code: 'INVALID_CREDENTIALS',
        error: 'الرقم السري غير صحيح',
        remainingAttempts: fail.remainingAttempts
      });
    }

    const serverKey = `${storeId}:${scope}`;
    const storedServerHash = state.storePinHashes.get(serverKey);
    const envFallbackHash = process.env.MANAGER_PIN_HASH?.trim();
    let isValid = false;

    if (storedServerHash) {
      isValid = verifyPinWithScrypt(candidatePin, storedServerHash);
    } else if (envFallbackHash && envFallbackHash.startsWith('scrypt$')) {
      isValid = verifyPinWithScrypt(candidatePin, envFallbackHash);
    } else if (
      typeof body.expectedPinHash === 'string' &&
      body.expectedPinHash.startsWith('sha256:')
    ) {
      const computedSha = hashScopedSha256(candidatePin, storeId);
      isValid = timingSafeEqualStrings(computedSha, body.expectedPinHash);
      if (isValid) {
        // Persist salted scrypt hash in server state once verified
        state.storePinHashes.set(serverKey, hashPinWithScrypt(candidatePin));
        persistSecurityState(state);
      }
    } else {
      // No server PIN hash provisioned yet -> fail closed cleanly unless caller explicitly sets one via /auth/setup-pin
      isValid = false;
    }

    if (!isValid) {
      const fail = recordAuthFailure(lockKey);
      if (fail.locked) {
        res.setHeader('Retry-After', String(fail.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          code: 'AUTH_RATE_LIMITED',
          error: 'تم حظر المحاولات مؤقتاً لمدة 15 دقيقة بسبب تكرار الرقم السري الخاطئ.',
          retryAfterSeconds: fail.retryAfterSeconds,
          remainingAttempts: 0
        });
      }
      return res.status(401).json({
        ok: false,
        code: 'INVALID_CREDENTIALS',
        error: 'الرقم السري غير صحيح',
        remainingAttempts: fail.remainingAttempts
      });
    }

    clearAuthFailure(lockKey);
    const safeRole: 'manager' | 'cashier' = body.role === 'cashier' ? 'cashier' : 'manager';
    const sub =
      typeof body.userId === 'string' && body.userId.trim()
        ? body.userId.trim().slice(0, 80)
        : `${scope}:${storeId}`;
    const exp = Date.now() + SESSION_TTL_MS;
    const token = signSessionToken({
      jti: crypto.randomUUID(),
      sub,
      role: safeRole,
      storeId,
      exp
    });

    setSessionCookie(req, res, token);
    return res.json({
      ok: true,
      authenticated: true,
      token,
      expiresAt: exp
    });
  };

  router.post('/auth/login', handlePinOrLoginAuth);
  router.post('/auth/verify-pin', handlePinOrLoginAuth);

  router.post('/auth/setup-pin', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      currentPin?: unknown;
      newPin?: unknown;
      scope?: unknown;
      storeId?: unknown;
    };
    const ip = getClientIp(req);
    const scope = typeof body.scope === 'string' && body.scope.trim() ? body.scope.trim().slice(0, 40) : 'manager';
    const storeId =
      typeof body.storeId === 'string' && body.storeId.trim()
        ? body.storeId.trim().slice(0, 128)
        : 'kadi_pos_default';
    const lockKey = `${ip}::${storeId}::setup_${scope}`;

    const lockStatus = checkAuthFailureLock(lockKey);
    if (lockStatus.blocked) {
      res.setHeader('Retry-After', String(lockStatus.retryAfterSeconds));
      return res.status(429).json({
        ok: false,
        code: 'AUTH_RATE_LIMITED',
        error: 'تم حظر تغيير الرقم السري مؤقتاً بسبب محاولات خاطئة متكررة.',
        retryAfterSeconds: lockStatus.retryAfterSeconds
      });
    }

    const newPin = typeof body.newPin === 'string' ? body.newPin.trim() : '';
    if (!/^\d{4,8}$/.test(newPin)) {
      return res.status(400).json({
        ok: false,
        code: 'INVALID_PIN_FORMAT',
        error: 'الرقم السري الجديد يجب أن يتكون من 4 إلى 8 أرقام'
      });
    }

    const serverKey = `${storeId}:${scope}`;
    const existingHash = state.storePinHashes.get(serverKey);
    if (existingHash) {
      const currentPin = typeof body.currentPin === 'string' ? body.currentPin.trim() : '';
      if (!verifyPinWithScrypt(currentPin, existingHash)) {
        const fail = recordAuthFailure(lockKey);
        if (fail.locked) {
          res.setHeader('Retry-After', String(fail.retryAfterSeconds));
          return res.status(429).json({
            ok: false,
            code: 'AUTH_RATE_LIMITED',
            error: 'تم حظر المحاولات مؤقتاً لمدة 15 دقيقة.',
            retryAfterSeconds: fail.retryAfterSeconds
          });
        }
        return res.status(401).json({
          ok: false,
          code: 'INVALID_CREDENTIALS',
          error: 'الرقم السري الحالي غير صحيح',
          remainingAttempts: fail.remainingAttempts
        });
      }
    }

    clearAuthFailure(lockKey);
    state.storePinHashes.set(serverKey, hashPinWithScrypt(newPin));
    persistSecurityState(state);
    return res.json({ ok: true, updated: true });
  });

  // Critical Business Validation Endpoints (never trust frontend validation alone)
  router.use('/validate', sameOriginGuard);
  router.use('/products', sameOriginGuard);
  router.use('/orders', sameOriginGuard);

  const handleValidateProduct = (req: express.Request, res: express.Response) => {
    const result = validateProductPayload(req.body);
    if (!result.ok) {
      return res.status(400).json({
        ok: false,
        code: result.code,
        error: result.error
      });
    }
    return res.json({
      ok: true,
      product: result.sanitized
    });
  };

  router.post('/validate/product', handleValidateProduct);
  router.post('/products', handleValidateProduct);

  const handleValidateOrder = (req: express.Request, res: express.Response) => {
    const result = validateAndComputeOrderPayload(req.body);
    if (!result.ok) {
      return res.status(400).json({
        ok: false,
        code: result.code,
        error: result.error
      });
    }
    return res.json({
      ok: true,
      order: result.computed
    });
  };

  router.post('/validate/order', handleValidateOrder);
  router.post('/orders', handleValidateOrder);

  router.post('/validate/price-override', (req, res) => {
    const { session } = extractCallerSession(req, state);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    // Require authenticated manager session OR verified manager PIN hash on override
    if (!session || session.role !== 'manager') {
      const storeId =
        typeof body.storeId === 'string' && body.storeId.trim()
          ? body.storeId.trim().slice(0, 128)
          : 'kadi_pos_default';
      const serverKey = `${storeId}:manager`;
      const existingHash = state.storePinHashes.get(serverKey);
      const pin = typeof body.managerPin === 'string' ? body.managerPin.trim() : '';
      const expectedHash = typeof body.expectedPinHash === 'string' ? body.expectedPinHash : '';

      const ip = getClientIp(req);
      const lockKey = `${ip}::${storeId}::price_override`;
      const lockStatus = checkAuthFailureLock(lockKey);
      if (lockStatus.blocked) {
        res.setHeader('Retry-After', String(lockStatus.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          code: 'AUTH_RATE_LIMITED',
          error: 'تم قفل التحقق مؤقتاً بسبب محاولات خاطئة متكررة.',
          retryAfterSeconds: lockStatus.retryAfterSeconds
        });
      }

      const pinOk = existingHash
        ? verifyPinWithScrypt(pin, existingHash)
        : expectedHash.startsWith('sha256:')
        ? timingSafeEqualStrings(hashScopedSha256(pin, storeId), expectedHash)
        : false;

      if (!pinOk) {
        const fail = recordAuthFailure(lockKey);
        if (fail.locked) {
          res.setHeader('Retry-After', String(fail.retryAfterSeconds));
          return res.status(429).json({
            ok: false,
            code: 'AUTH_RATE_LIMITED',
            error: 'تم حظر المحاولات مؤقتاً لمدة 15 دقيقة.',
            retryAfterSeconds: fail.retryAfterSeconds
          });
        }
        return res.status(401).json({
          ok: false,
          code: 'MANAGER_AUTH_REQUIRED',
          error: 'صلاحية المدير مطلوبة لتعديل سعر البيع',
          remainingAttempts: fail.remainingAttempts
        });
      }
      clearAuthFailure(lockKey);
    }

    const result = validatePriceOverridePayload(body);
    if (!result.ok) {
      return res.status(400).json({
        ok: false,
        code: result.code,
        error: result.error
      });
    }
    return res.json({
      ok: true,
      override: result.sanitized
    });
  });

  // Server-side Supabase Proxy (uses ONLY VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY + RLS; never holds service_role)
  router.use('/supabase', sameOriginGuard);

  function extractSupabaseCallerIdentity(req: express.Request): {
    ownerUid: string | null;
    bearerToken: string | null;
  } {
    const { session, bearerToken } = extractCallerSession(req, state);
    if (session?.storeId) return { ownerUid: session.storeId, bearerToken };
    if (bearerToken && bearerToken.split('.').length === 3) {
      try {
        const payload = JSON.parse(
          Buffer.from(bearerToken.split('.')[1], 'base64url').toString('utf8')
        ) as { user_id?: unknown; sub?: unknown };
        const uid = String(payload.user_id || payload.sub || '').trim();
        if (uid) return { ownerUid: uid.slice(0, 128), bearerToken };
      } catch {
        // invalid JWT payload
      }
    }
    return { ownerUid: null, bearerToken: null };
  }

  router.post('/supabase/products/pull', async (req, res) => {
    const { ownerUid, bearerToken } = extractSupabaseCallerIdentity(req);
    if (!ownerUid) {
      return res.status(401).json({
        ok: false,
        code: 'AUTH_REQUIRED',
        error: 'يرجى تسجيل الدخول للمزامنة السحابية الآمنة مع Supabase'
      });
    }
    const client = createServerSupabaseClient(bearerToken);
    if (!client) {
      return res.status(503).json({
        ok: false,
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Supabase is not configured on the server.'
      });
    }
    try {
      const { data, error } = await client
        .from('kadi_products')
        .select('*')
        .eq('owner_uid', ownerUid);
      if (error) {
        return res.status(502).json({ ok: false, error: error.message });
      }
      return res.json({ ok: true, rows: Array.isArray(data) ? data : [] });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Supabase pull error'
      });
    }
  });

  router.post('/supabase/products/push', async (req, res) => {
    const { ownerUid, bearerToken } = extractSupabaseCallerIdentity(req);
    if (!ownerUid) {
      return res.status(401).json({
        ok: false,
        code: 'AUTH_REQUIRED',
        error: 'يرجى تسجيل الدخول لحفظ المنتجات في Supabase'
      });
    }
    const client = createServerSupabaseClient(bearerToken);
    if (!client) {
      return res.status(503).json({
        ok: false,
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Supabase is not configured on the server.'
      });
    }

    const rawRecords = Array.isArray((req.body as { records?: unknown })?.records)
      ? ((req.body as { records: unknown[] }).records)
      : [];
    if (rawRecords.length === 0 || rawRecords.length > 1000) {
      return res.status(400).json({ ok: false, error: 'Invalid records payload' });
    }

    const rowsToUpsert: Record<string, unknown>[] = [];
    for (const raw of rawRecords) {
      const rec = (raw && typeof raw === 'object' ? raw : {}) as {
        product?: Record<string, unknown>;
        deleted?: boolean;
        updatedAtMs?: number;
      };
      const prod = rec.product;
      if (!prod || typeof prod.id !== 'string' || !prod.id.trim()) {
        return res.status(400).json({ ok: false, error: 'Product id is required' });
      }
      const deleted = Boolean(rec.deleted);
      if (!deleted) {
        const validation = validateProductPayload(prod);
        if (!validation.ok) {
          return res.status(400).json({
            ok: false,
            code: validation.code,
            error: validation.error
          });
        }
      }
      const ts = Number(rec.updatedAtMs) || Date.now();
      rowsToUpsert.push({
        id: prod.id.trim().slice(0, 128),
        owner_uid: ownerUid,
        name: String(prod.name || prod.id).trim().slice(0, 200),
        name_en: String(prod.nameEn ?? prod.name ?? '').trim().slice(0, 200),
        sku: String(prod.sku ?? '').trim().slice(0, 80),
        barcode: String(prod.barcode ?? '').trim().slice(0, 80),
        category_id: String(prod.categoryId ?? 'cat-1').trim().slice(0, 128),
        ...(typeof prod.categoryName === 'string' && prod.categoryName.trim()
          ? { category_name: prod.categoryName.trim().slice(0, 160) }
          : {}),
        ...(typeof (prod.categoryNameFr ?? prod.categoryNameEn) === 'string' &&
        String(prod.categoryNameFr ?? prod.categoryNameEn).trim()
          ? {
              category_name_fr: String(prod.categoryNameFr ?? prod.categoryNameEn).trim().slice(0, 160),
              category_name_en: String(prod.categoryNameEn ?? prod.categoryNameFr).trim().slice(0, 160)
            }
          : {}),
        price: Math.max(0, Number(prod.price) || 0),
        cost_price: Math.max(0, Number(prod.costPrice) || 0),
        stock: Math.max(0, Number(prod.stock) || 0),
        low_stock_threshold: Math.max(0, Number(prod.lowStockThreshold) || 5),
        unit_type: String(prod.unitType ?? 'piece'),
        image: typeof prod.image === 'string' ? prod.image : null,
        color: typeof prod.color === 'string' ? prod.color : null,
        deleted,
        updated_at: new Date(ts).toISOString()
      });
    }

    const { error } = await client
      .from('kadi_products')
      .upsert(rowsToUpsert, { onConflict: 'id' });
    if (error) {
      return res.status(502).json({ ok: false, error: error.message });
    }
    return res.json({ ok: true, count: rowsToUpsert.length });
  });

  router.post('/supabase/products/delete', async (req, res) => {
    const { ownerUid, bearerToken } = extractSupabaseCallerIdentity(req);
    if (!ownerUid) {
      return res.status(401).json({
        ok: false,
        code: 'AUTH_REQUIRED',
        error: 'يرجى تسجيل الدخول لحذف السجلات السحابية'
      });
    }
    const client = createServerSupabaseClient(bearerToken);
    if (!client) {
      return res.status(503).json({
        ok: false,
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Supabase is not configured on the server.'
      });
    }
    const snapshots = Array.isArray((req.body as { snapshots?: unknown })?.snapshots)
      ? ((req.body as { snapshots: Array<Record<string, unknown>> }).snapshots)
      : [];
    if (snapshots.length === 0 || snapshots.length > 500) {
      return res.status(400).json({ ok: false, error: 'Invalid snapshots payload' });
    }
    const rows = snapshots
      .filter((s) => s && typeof s.id === 'string' && s.id.trim())
      .map((s) => ({
        id: String(s.id).trim().slice(0, 128),
        owner_uid: ownerUid,
        name: String(s.name || s.id).trim().slice(0, 200),
        price: Math.max(0, Number(s.price) || 0),
        deleted: true,
        updated_at: new Date(Number(s.deletedAt) || Date.now()).toISOString()
      }));

    if (rows.length === 0) {
      return res.status(400).json({ ok: false, error: 'No valid IDs to delete' });
    }

    const { error } = await client.from('kadi_products').upsert(rows, { onConflict: 'id' });
    if (error) {
      return res.status(502).json({ ok: false, error: error.message });
    }
    return res.json({ ok: true, pushed: rows.length });
  });

  // Delegates elevated admin operations strictly to Supabase Edge Function `kadi-admin-ops`
  router.post('/supabase/admin-ops', async (req, res) => {
    const { ownerUid, bearerToken } = extractSupabaseCallerIdentity(req);
    if (!ownerUid || !bearerToken) {
      return res.status(401).json({
        ok: false,
        code: 'AUTH_REQUIRED',
        error: 'Authenticated session required'
      });
    }
    const supabaseUrl = String(process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const anonKey = String(process.env.VITE_SUPABASE_ANON_KEY || '').trim();
    if (!supabaseUrl || !anonKey) {
      return res.status(503).json({
        ok: false,
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Supabase is not configured.'
      });
    }
    try {
      const edgeRes = await fetch(`${supabaseUrl}/functions/v1/kadi-admin-ops`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${bearerToken}`
        },
        body: JSON.stringify(req.body || {})
      });
      const json = await edgeRes.json().catch(() => ({ ok: false }));
      return res.status(edgeRes.status).json(json);
    } catch (err) {
      return res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Edge function unreachable'
      });
    }
  });

  return { router, state };
}
