/**
 * Level 1 Read-Only Technical Monitor Engine ("المراقب التقني")
 *
 * Strict Security Boundaries:
 *   - Admin-only access: verified Firebase user matching TECHNICAL_MONITOR_ADMIN_EMAIL.
 *   - Level 1 ALWAYS read-only: performs GET / HEAD requests ONLY. Zero mutations.
 *   - NEVER reads, stores, returns, or prints service_role keys or any secret value.
 *   - Env checks return boolean presence ONLY (`موجود` / `ناقص`).
 *   - Level 2 safe fixes are returned as read-only preview proposals only (never auto-executed).
 *   - Level 3 actions (delete products, change prices, delete images, change DB permissions, deploy Cloudflare)
 *     are permanently forbidden in the app.
 */

import type { User } from 'firebase/auth';
import type { StoreSettings } from '../types';
import { CLOUDFLARE_PUBLISH_WORKER_URL } from './cloudflarePublish';
import {
  buildPublicProductSelectString,
  isSupabaseEnabled,
  SUPABASE_PRODUCTS_TABLE
} from './supabaseSync';
import { PRODUCTS_ASSISTANT_PUBLIC_SELECT } from './supabaseAssistantData';
import { normalizeWhatsAppCatalogPhone } from './whatsappCatalog';

const BLOCKED_SUPABASE_PROJECT_RE = /asockx[a-z0-9]*/i;

export const TECHNICAL_MONITOR_ADMIN_EMAIL = 'kadilahcen@gmail.com';
export const TECHNICAL_MONITOR_LAST_REPORT_KEY = 'kadi_technical_monitor_last_report_v1';

const SUPABASE_SCAN_SELECT =
  'id,name,barcode,price,stock,category,unit,image_url,updated_at,is_published';
const SUPABASE_PAGE_SIZE = 500;
const SUPABASE_MAX_PAGES = 20;
const REQUEST_TIMEOUT_MS = 8_000;
const IMAGE_CHECK_CONCURRENCY = 6;

const KNOWN_PLACEHOLDER_WHATSAPP_DIGITS = new Set([
  '212661234567',
  '212600000000',
  '212612345678',
  '212500000000'
]);

export type MonitorSeverity = 'red' | 'yellow' | 'green' | 'gray';

export type MonitorDiagnosticState =
  | 'sync_off_and_offline'
  | 'sync_off'
  | 'offline'
  | 'service_error'
  | 'healthy';

export interface MonitorDiagnosticBanner {
  state: MonitorDiagnosticState;
  severity: MonitorSeverity;
  message: string;
  detail: string;
  isRealFault: boolean;
  shouldRecordInFaultLog: boolean;
  scanCompleted: boolean;
}

export interface MonitorProductRef {
  id: string;
  name: string;
  price?: number | null;
  stock?: number | null;
  detail?: string;
}

export interface MonitorDuplicateImageGroup {
  url: string;
  shortLabel: string;
  count: number;
  products: MonitorProductRef[];
}

export interface MonitorImageCheckResult {
  url: string;
  shortLabel: string;
  status: number;
  ok: boolean;
  latencyMs: number;
  sizeKB: number;
  contentType: string;
}

export interface MonitorFinding {
  id: string;
  severity: MonitorSeverity;
  area: 'supabase' | 'cloudinary' | 'cloudflare' | 'settings' | 'security';
  title: string;
  summary: string;
  evidence: string;
  recommendation: string;
  requiresManualAction?: boolean;
  items?: string[];
}

export interface MonitorEnvCheck {
  key: string;
  present: boolean;
  scope: 'browser_public' | 'server_secret';
  note: string;
}

export interface MonitorLevel2Proposal {
  id: string;
  type: 'restore_d1_image_url' | 'normalize_cloudinary_url';
  productId: string;
  productName: string;
  field: 'image_url';
  currentValue: string;
  proposedValue: string;
  reason: string;
}

export interface MonitorParityMismatch {
  id: string;
  name: string;
  supabaseValue: string;
  cloudflareValue: string;
}

export type WhatsAppFieldStatus = 'real_configured' | 'empty' | 'placeholder_default' | 'invalid';

export interface TechnicalMonitorReport {
  checkedAtIso: string;
  scannedBy: string;
  durationMs: number;
  permissionLevel: 1;
  diagnostic: MonitorDiagnosticBanner;
  summary: {
    overallStatus: MonitorSeverity;
    redCount: number;
    yellowCount: number;
    greenCount: number;
    grayCount: number;
  };
  supabase: {
    reachable: boolean;
    fetchStatus: 'ok' | 'empty_zero' | 'error' | 'missing_env';
    syncToggleEnabled: boolean;
    table: string;
    filter: string;
    error?: string;
    errorHttpStatus?: number;
    errorCode?: string;
    errorMessage?: string;
    errorHint?: string;
    rlsBlocked?: boolean;
    totalCount: number | null;
    publishedCount: number;
    latencyMs: number;
    missingImages: MonitorProductRef[];
    duplicateImages: MonitorDuplicateImageGroup[];
    badPrices: MonitorProductRef[];
    emptyNames: string[];
    outOfStock: MonitorProductRef[];
    nonCloudinaryUrls: MonitorProductRef[];
    anonCanReadCost: boolean | null;
    storeSettingsCount: number | null;
    storeSettingsHasWhatsappColumn: boolean | null;
  };
  cloudinary: {
    uniqueUrlsChecked: number;
    brokenUrls: MonitorImageCheckResult[];
    slowUrls: MonitorImageCheckResult[];
    heavyUrls: MonitorImageCheckResult[];
    avgLatencyMs: number;
    maxSizeKB: number;
  };
  cloudflare: {
    reachable: boolean;
    error?: string;
    healthOk: boolean | null;
    workerName: string;
    workerVersion: string;
    engine: string;
    supabaseConfigured: boolean | null;
    cloudinaryConfigured: boolean | null;
    d1Bound: boolean | null;
    kvPreserved: boolean | null;
    secretConfigured: boolean | null;
    productCount: number;
    latencyMs: number;
    cacheControl: string;
    xDataSource: string;
    hasCostField: boolean;
    posGuardProtected: boolean | null;
    parity: {
      isExactMatch: boolean;
      countDelta: number;
      missingInCloudflare: MonitorProductRef[];
      extraInCloudflare: MonitorProductRef[];
      nameMismatches: MonitorParityMismatch[];
      priceMismatches: MonitorParityMismatch[];
      imageMismatches: MonitorParityMismatch[];
    };
  };
  settingsAndEnv: {
    whatsappCatalogPhoneStatus: WhatsAppFieldStatus;
    whatsappBusinessPhoneStatus: WhatsAppFieldStatus;
    envChecks: MonitorEnvCheck[];
  };
  findings: MonitorFinding[];
  level2Proposals: MonitorLevel2Proposal[];
  unverifiedItems: string[];
}

export const TECHNICAL_MONITOR_PIN_SESSION_KEY = 'kadi_technical_monitor_pin_session_v1';
export const TECHNICAL_MONITOR_ADMIN_EVENT = 'kadi_technical_monitor_admin_changed';
export const TECHNICAL_MONITOR_PIN_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

let memoryPinSessionUnlockedAt: number | null = null;

function notifyTechnicalMonitorAdminChanged(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(TECHNICAL_MONITOR_ADMIN_EVENT));
  }
}

export function isTechnicalMonitorAdmin(user: User | null | undefined): boolean {
  if (!user || user.isAnonymous) return false;
  if (!user.emailVerified) return false;
  const email = String(user.email || '').trim().toLowerCase();
  return email === TECHNICAL_MONITOR_ADMIN_EMAIL;
}

export function hasTechnicalMonitorPinSession(now = Date.now()): boolean {
  let unlockedAt: number | null = memoryPinSessionUnlockedAt;
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(TECHNICAL_MONITOR_PIN_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { unlockedAt?: number };
        if (typeof parsed?.unlockedAt === 'number' && Number.isFinite(parsed.unlockedAt)) {
          unlockedAt = parsed.unlockedAt;
        }
      } else {
        unlockedAt = null;
      }
    } catch {
      // fall back to in-memory flag
    }
  }
  if (!unlockedAt) return false;
  if (now - unlockedAt > TECHNICAL_MONITOR_PIN_SESSION_TTL_MS) {
    revokeTechnicalMonitorPinSession();
    return false;
  }
  return true;
}

export function grantTechnicalMonitorPinSession(now = Date.now()): void {
  memoryPinSessionUnlockedAt = now;
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(
        TECHNICAL_MONITOR_PIN_SESSION_KEY,
        JSON.stringify({ unlockedAt: now })
      );
    } catch {
      // ignore storage quota errors
    }
  }
  notifyTechnicalMonitorAdminChanged();
}

export function revokeTechnicalMonitorPinSession(): void {
  memoryPinSessionUnlockedAt = null;
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(TECHNICAL_MONITOR_PIN_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
  }
  notifyTechnicalMonitorAdminChanged();
}

export function isTechnicalMonitorAccessGranted(
  user: User | null | undefined,
  now = Date.now()
): boolean {
  return isTechnicalMonitorAdmin(user) || hasTechnicalMonitorPinSession(now);
}

export function extractShortCloudinaryLabel(url: string): string {
  const clean = String(url || '').trim();
  if (!clean) return '(خاوي)';
  const parts = clean.split('/').filter(Boolean);
  if (parts.length >= 3) {
    return parts.slice(-3).join('/');
  }
  return clean.slice(0, 60);
}

export function normalizeImageUrlForParity(url: string): string {
  let clean = String(url || '').trim();
  if (!clean) return '';
  clean = clean.replace(/^http:\/\/res\.cloudinary\.com\//i, 'https://res.cloudinary.com/');
  if (/^https:\/\/res\.cloudinary\.com\//i.test(clean)) {
    clean = clean.replace(/\/upload\/(?:[^/]+\/)*v\d+\//i, '/upload/');
  }
  return clean;
}

export function classifyWhatsAppNumberStatus(raw?: string | null): WhatsAppFieldStatus {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return 'empty';
  const normalized = normalizeWhatsAppCatalogPhone(trimmed);
  if (!normalized) return 'invalid';
  if (
    KNOWN_PLACEHOLDER_WHATSAPP_DIGITS.has(normalized) ||
    /^(\d)\1{7,}$/.test(normalized)
  ) {
    return 'placeholder_default';
  }
  return 'real_configured';
}

function readRawBrowserOrProcEnv(key: string): string {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> })?.env;
    const rawMeta = metaEnv?.[key];
    if (typeof rawMeta === 'string' && rawMeta.trim().length > 0) {
      return rawMeta.trim();
    }
  } catch {
    // ignore
  }
  try {
    if (typeof process !== 'undefined' && process?.env) {
      const rawProc = process.env[key];
      if (typeof rawProc === 'string' && rawProc.trim().length > 0) {
        return rawProc.trim();
      }
    }
  } catch {
    // ignore
  }
  return '';
}

function readBrowserEnvPresence(key: string): boolean {
  return Boolean(readRawBrowserOrProcEnv(key));
}

export function readRawSupabaseEnvConfig(): {
  url: string;
  key: string;
  blockedProject: boolean;
  syncToggleEnabled: boolean;
} {
  const rawUrl = readRawBrowserOrProcEnv('VITE_SUPABASE_URL');
  const rawKey = readRawBrowserOrProcEnv('VITE_SUPABASE_ANON_KEY');
  const blockedProject = BLOCKED_SUPABASE_PROJECT_RE.test(rawUrl);
  return {
    url: rawUrl && /^https?:\/\//i.test(rawUrl) && !blockedProject ? rawUrl.replace(/\/+$/, '') : '',
    key: blockedProject ? '' : rawKey,
    blockedProject,
    syncToggleEnabled: isSupabaseEnabled()
  };
}

function redactPotentialSecrets(text: string): string {
  return String(text || '')
    .replace(/sb_[a-zA-Z0-9_-]+/g, '[redacted]')
    .replace(/eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g, '[redacted]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .slice(0, 260);
}

async function parseSupabaseErrorResponse(call: {
  status: number;
  res: Response | null;
  error?: string;
}): Promise<{
  summary: string;
  httpStatus: number;
  code?: string;
  message: string;
  hint?: string;
  rlsBlocked: boolean;
}> {
  const httpStatus = call.status || 0;
  let code: string | undefined;
  let message = call.error ? redactPotentialSecrets(call.error) : '';
  let hint: string | undefined;

  if (call.res) {
    try {
      const rawText = await call.res.text();
      if (rawText) {
        try {
          const parsed = JSON.parse(rawText) as {
            code?: unknown;
            message?: unknown;
            hint?: unknown;
            details?: unknown;
            error_description?: unknown;
            error?: unknown;
          };
          if (typeof parsed.code === 'string' && parsed.code.trim()) code = parsed.code.trim();
          const msgCandidate =
            (typeof parsed.message === 'string' && parsed.message.trim()) ||
            (typeof parsed.error_description === 'string' && parsed.error_description.trim()) ||
            (typeof parsed.error === 'string' && parsed.error.trim()) ||
            (typeof parsed.details === 'string' && parsed.details.trim()) ||
            '';
          if (msgCandidate) message = redactPotentialSecrets(msgCandidate);
          if (typeof parsed.hint === 'string' && parsed.hint.trim()) {
            hint = redactPotentialSecrets(parsed.hint.trim());
          }
        } catch {
          message = redactPotentialSecrets(rawText.slice(0, 200));
        }
      }
    } catch {
      // keep existing message
    }
  }

  if (!message) {
    message = httpStatus === 0 ? 'فشل الاتصال بالشبكة أو CORS أو Timeout' : `HTTP ${httpStatus}`;
  }

  const rlsBlocked =
    httpStatus === 401 ||
    httpStatus === 403 ||
    code === '42501' ||
    /row-level security|permission denied|insufficient_privilege|not authorized|invalid api key/i.test(
      `${code || ''} ${message}`
    );

  const parts = [`HTTP ${httpStatus || 'ERR'}`];
  if (code) parts.push(`code=${code}`);
  parts.push(`message=${message}`);
  if (hint) parts.push(`hint=${hint}`);

  return {
    summary: parts.join(' · '),
    httpStatus,
    code,
    message,
    hint,
    rlsBlocked
  };
}

function buildEnvChecks(): MonitorEnvCheck[] {
  const rawSb = readRawSupabaseEnvConfig();
  return [
    {
      key: 'VITE_SUPABASE_URL',
      present: Boolean(rawSb.url),
      scope: 'browser_public',
      note: 'رابط Supabase العام (بلا مفتاح سري).'
    },
    {
      key: 'VITE_SUPABASE_ANON_KEY',
      present: Boolean(rawSb.key),
      scope: 'browser_public',
      note: 'مفتاح anon/publishable العمومي فقط.'
    },
    {
      key: 'VITE_CLOUDINARY_CLOUD_NAME',
      present:
        readBrowserEnvPresence('VITE_CLOUDINARY_CLOUD_NAME') ||
        readBrowserEnvPresence('CLOUDINARY_CLOUD_NAME'),
      scope: 'browser_public',
      note: 'اسم حساب Cloudinary لعرض الصور.'
    },
    {
      key: 'VITE_CLOUDINARY_UPLOAD_PRESET',
      present: readBrowserEnvPresence('VITE_CLOUDINARY_UPLOAD_PRESET'),
      scope: 'browser_public',
      note: 'إعداد الرفع المباشر للصور (unsigned preset).'
    },
    {
      key: 'SUPABASE_SERVICE_ROLE_KEY',
      present: false,
      scope: 'server_secret',
      note: 'ممنوع يكون فالمتصفح — خاصو يبقى غير فـ Edge Function أو Worker Secrets.'
    }
  ];
}

async function timedFetch(
  url: string,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<{ ok: boolean; status: number; latencyMs: number; headers: Headers | null; res: Response | null; error?: string }> {
  const t0 = Date.now();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      ...init,
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {})
    });
    return {
      ok: res.ok,
      status: res.status,
      latencyMs: Date.now() - t0,
      headers: res.headers,
      res
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - t0,
      headers: null,
      res: null,
      error: err instanceof Error ? err.message : String(err)
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function checkUrlsWithConcurrency(urls: string[]): Promise<MonitorImageCheckResult[]> {
  const results: MonitorImageCheckResult[] = new Array(urls.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < urls.length) {
      const idx = nextIdx;
      nextIdx += 1;
      const url = urls[idx];
      const res = await timedFetch(url, { method: 'HEAD' }, 7_000);
      const bytes = Number(res.headers?.get('content-length') || 0);
      results[idx] = {
        url,
        shortLabel: extractShortCloudinaryLabel(url),
        status: res.status,
        ok: res.ok,
        latencyMs: res.latencyMs,
        sizeKB: bytes > 0 ? Math.round(bytes / 1024) : 0,
        contentType: res.headers?.get('content-type') || ''
      };
    }
  }

  const workers = Array.from(
    { length: Math.min(IMAGE_CHECK_CONCURRENCY, Math.max(1, urls.length)) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

interface RawSupabaseRow {
  id: string;
  name?: string | null;
  barcode?: string | null;
  price?: number | string | null;
  stock?: number | string | null;
  image_url?: string | null;
  updated_at?: string | null;
  is_published?: boolean;
}

interface RawWorkerRow {
  id?: string;
  name?: string;
  price?: number | string | null;
  image_url?: string;
  imageUrl?: string;
  image?: string;
  [key: string]: unknown;
}

function buildSkippedMonitorReport(params: {
  state: 'sync_off_and_offline' | 'sync_off' | 'offline';
  startedAt: number;
  checkedAtIso: string;
  scannedBy: string;
  syncToggleEnabled: boolean;
  workerName?: string;
  workerVersion?: string;
  settings: Partial<StoreSettings>;
  detailOverride?: string;
}): TechnicalMonitorReport {
  const { state, startedAt, checkedAtIso, scannedBy, syncToggleEnabled, settings, detailOverride } = params;
  const message =
    state === 'sync_off_and_offline'
      ? 'المزامنة موقفة من عندك، والإنترنت مقطوعة'
      : state === 'sync_off'
      ? 'المزامنة متوقفة من عندك، شعلها باش نفحص'
      : 'الإنترنت متوقفة عن التطبيق، الفحص ما كملش';

  const defaultDetail =
    state === 'sync_off_and_offline'
      ? 'الفحص ما تدارش حيث المزامنة موقفة من التطبيق والإنترنت مقطوعة. شعل المزامنة ورجع الاتصال باش نعاود الفحص بوحدي. هاد الحالة ماشي عطب.'
      : state === 'sync_off'
      ? 'ما درنا حتى طلب للإنترنت حيث المزامنة موقفة من عندك. شعلها من الإعدادات وغادي نعاود الفحص بوحدي. هاد الحالة ماشي عطب.'
      : 'وضع الطيران أو ما كاين لا واي فاي لا بيانات (أو Failed to fetch على كل الخدمات). هاد الحالة ماشي عطب، ومنين ترجع الإنترنت غادي نعاود الفحص بوحدي.';

  const findingId =
    state === 'sync_off_and_offline'
      ? 'diag_sync_off_and_offline'
      : state === 'sync_off'
      ? 'diag_sync_off'
      : 'diag_offline';

  const findings: MonitorFinding[] = [
    {
      id: findingId,
      severity: 'gray',
      area: state === 'offline' ? 'supabase' : 'settings',
      title: message,
      summary: detailOverride || defaultDetail,
      evidence:
        state === 'sync_off_and_offline'
          ? 'syncEnabled = false · online = false (صفر طلبات شبكة)'
          : state === 'sync_off'
          ? 'syncEnabled = false (الفحص موقوف عمداً — صفر طلبات شبكة)'
          : 'online = false / Failed to fetch على جميع الخدمات (ماشي عطب)',
      recommendation:
        state === 'sync_off_and_offline'
          ? 'رجع الإنترنت وشعل المزامنة من الإعدادات، وغادي يتعاود الفحص تلقائياً مرة وحدة.'
          : state === 'sync_off'
          ? 'شعل المزامنة من الإعدادات باش يبدأ الفحص.'
          : 'شعل الواي فاي أو البيانات (أو طفي وضع الطيران) وغادي يتعاود الفحص تلقائياً مرة وحدة.'
    }
  ];

  const diagnostic: MonitorDiagnosticBanner = {
    state,
    severity: 'gray',
    message,
    detail: detailOverride || defaultDetail,
    isRealFault: false,
    shouldRecordInFaultLog: false,
    scanCompleted: false
  };

  return {
    checkedAtIso,
    scannedBy,
    durationMs: Date.now() - startedAt,
    permissionLevel: 1,
    diagnostic,
    summary: {
      overallStatus: 'gray',
      redCount: 0,
      yellowCount: 0,
      greenCount: 0,
      grayCount: 1
    },
    supabase: {
      reachable: false,
      fetchStatus: 'error',
      syncToggleEnabled,
      table: SUPABASE_PRODUCTS_TABLE,
      filter: 'is_published=eq.true',
      totalCount: null,
      publishedCount: 0,
      latencyMs: 0,
      missingImages: [],
      duplicateImages: [],
      badPrices: [],
      emptyNames: [],
      outOfStock: [],
      nonCloudinaryUrls: [],
      anonCanReadCost: null,
      storeSettingsCount: null,
      storeSettingsHasWhatsappColumn: null
    },
    cloudinary: {
      uniqueUrlsChecked: 0,
      brokenUrls: [],
      slowUrls: [],
      heavyUrls: [],
      avgLatencyMs: 0,
      maxSizeKB: 0
    },
    cloudflare: {
      reachable: false,
      healthOk: null,
      workerName: params.workerName || 'souk-publish',
      workerVersion: params.workerVersion || '',
      engine: state === 'sync_off' ? 'skipped_sync_off' : 'offline',
      supabaseConfigured: null,
      cloudinaryConfigured: null,
      d1Bound: null,
      kvPreserved: null,
      secretConfigured: null,
      productCount: 0,
      latencyMs: 0,
      cacheControl: 'none',
      xDataSource: 'none',
      hasCostField: false,
      posGuardProtected: null,
      parity: {
        isExactMatch: false,
        countDelta: 0,
        missingInCloudflare: [],
        extraInCloudflare: [],
        nameMismatches: [],
        priceMismatches: [],
        imageMismatches: []
      }
    },
    settingsAndEnv: {
      whatsappCatalogPhoneStatus: classifyWhatsAppNumberStatus(settings.whatsappCatalogPhone),
      whatsappBusinessPhoneStatus: classifyWhatsAppNumberStatus(settings.whatsappBusinessPhone),
      envChecks: buildEnvChecks()
    },
    findings,
    level2Proposals: [],
    unverifiedItems: []
  };
}

export function isLikelyNetworkFailureError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /failed to fetch|networkerror|network request failed|load failed|err_internet_disconnected|err_name_not_resolved|err_network|aborterror|timeout/i.test(
    msg
  );
}

export async function runTechnicalMonitorScan(options: {
  settings: Partial<StoreSettings>;
  scannedBy: string;
  workerUrl?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  isOnline?: boolean;
  syncEnabled?: boolean;
  isRecoveryScan?: boolean;
}): Promise<TechnicalMonitorReport> {
  const startedAt = Date.now();
  const checkedAtIso = new Date(startedAt).toISOString();
  const workerBaseUrl = String(options.workerUrl || CLOUDFLARE_PUBLISH_WORKER_URL)
    .trim()
    .replace(/\/+$/, '');
  const rawSbCfg = readRawSupabaseEnvConfig();
  const sbUrl = String(options.supabaseUrl ?? rawSbCfg.url ?? '')
    .trim()
    .replace(/\/+$/, '');
  const sbAnonKey = String(options.supabaseAnonKey ?? rawSbCfg.key ?? '').trim();
  const sbSyncToggleEnabled =
    typeof options.syncEnabled === 'boolean' ? options.syncEnabled : rawSbCfg.syncToggleEnabled;
  const effectiveOnline =
    typeof options.isOnline === 'boolean'
      ? options.isOnline
      : typeof navigator === 'undefined'
      ? true
      : navigator.onLine !== false;
  const sbFilter = 'is_published=eq.true';

  // Pre-flight state check BEFORE making ANY network request:
  // 1) Both sync off + offline
  if (!sbSyncToggleEnabled && !effectiveOnline) {
    return buildSkippedMonitorReport({
      state: 'sync_off_and_offline',
      startedAt,
      checkedAtIso,
      scannedBy: options.scannedBy,
      syncToggleEnabled: false,
      settings: options.settings
    });
  }
  // 2) Sync manually turned off -> NEVER run network scan while sync is off
  if (!sbSyncToggleEnabled) {
    return buildSkippedMonitorReport({
      state: 'sync_off',
      startedAt,
      checkedAtIso,
      scannedBy: options.scannedBy,
      syncToggleEnabled: false,
      settings: options.settings
    });
  }
  // 3) Device/browser offline -> skip network scan and show gray non-fault notice
  if (!effectiveOnline) {
    return buildSkippedMonitorReport({
      state: 'offline',
      startedAt,
      checkedAtIso,
      scannedBy: options.scannedBy,
      syncToggleEnabled: true,
      settings: options.settings
    });
  }

  // 1) Read-only Supabase audit
  let sbReachable = false;
  let sbFetchStatus: 'ok' | 'empty_zero' | 'error' | 'missing_env' = 'missing_env';
  let sbError: string | undefined;
  let sbErrorHttpStatus: number | undefined;
  let sbErrorCode: string | undefined;
  let sbErrorMessage: string | undefined;
  let sbErrorHint: string | undefined;
  let sbRlsBlocked = false;
  let sbTotalCount: number | null = null;
  let sbLatencyMs = 0;
  let sbRows: RawSupabaseRow[] = [];
  let anonCanReadCost: boolean | null = null;
  let storeSettingsCount: number | null = null;
  let storeSettingsHasWhatsappColumn: boolean | null = null;

  if (sbUrl && sbAnonKey) {
    const sbHeaders = {
      apikey: sbAnonKey,
      Authorization: `Bearer ${sbAnonKey}`,
      Accept: 'application/json'
    };

    const countCall = await timedFetch(
      `${sbUrl}/rest/v1/${SUPABASE_PRODUCTS_TABLE}?select=id&limit=1`,
      { headers: { ...sbHeaders, Prefer: 'count=exact' } }
    );
    if (countCall.ok && countCall.headers) {
      const range = countCall.headers.get('content-range') || '';
      const slashIdx = range.indexOf('/');
      if (slashIdx >= 0) {
        const parsedTotal = Number(range.slice(slashIdx + 1));
        if (Number.isFinite(parsedTotal)) sbTotalCount = parsedTotal;
      }
    }

    const tPub = Date.now();
    let failedPage = false;
    for (let page = 0; page < SUPABASE_MAX_PAGES; page += 1) {
      const offset = page * SUPABASE_PAGE_SIZE;
      const endpoint =
        `${sbUrl}/rest/v1/${SUPABASE_PRODUCTS_TABLE}` +
        `?select=${encodeURIComponent(SUPABASE_SCAN_SELECT)}` +
        `&${sbFilter}` +
        `&order=updated_at.desc,id.asc` +
        `&offset=${offset}&limit=${SUPABASE_PAGE_SIZE}`;
      const call = await timedFetch(endpoint, { headers: sbHeaders });
      if (!call.ok || !call.res) {
        const parsedErr = await parseSupabaseErrorResponse(call);
        sbError = parsedErr.summary;
        sbErrorHttpStatus = parsedErr.httpStatus;
        sbErrorCode = parsedErr.code;
        sbErrorMessage = parsedErr.message;
        sbErrorHint = parsedErr.hint;
        sbRlsBlocked = parsedErr.rlsBlocked;
        failedPage = true;
        break;
      }
      try {
        const batch = (await call.res.json()) as unknown;
        if (!Array.isArray(batch)) {
          sbError = `HTTP ${call.status} · code=INVALID_JSON · message=Supabase returned non-array JSON`;
          sbErrorHttpStatus = call.status;
          sbErrorCode = 'INVALID_JSON';
          sbErrorMessage = 'Supabase returned non-array JSON';
          failedPage = true;
          break;
        }
        sbRows = sbRows.concat(batch as RawSupabaseRow[]);
        if (batch.length < SUPABASE_PAGE_SIZE) break;
      } catch (parseErr) {
        sbError = `HTTP ${call.status} · code=JSON_PARSE_ERROR · message=${redactPotentialSecrets(
          parseErr instanceof Error ? parseErr.message : String(parseErr)
        )}`;
        sbErrorHttpStatus = call.status;
        sbErrorCode = 'JSON_PARSE_ERROR';
        sbErrorMessage = parseErr instanceof Error ? parseErr.message : String(parseErr);
        failedPage = true;
        break;
      }
    }
    sbLatencyMs = Date.now() - tPub;
    sbReachable = !failedPage;
    sbFetchStatus = failedPage ? 'error' : sbRows.length > 0 ? 'ok' : 'empty_zero';

    // Settings probe: explicit column check only (zero select=*)
    const settingsProbe = await timedFetch(
      `${sbUrl}/rest/v1/store_settings?select=id,whatsapp_catalog_phone&limit=1`,
      { headers: { ...sbHeaders, Prefer: 'count=exact' } }
    );
    if (settingsProbe.ok && settingsProbe.res) {
      const cr = settingsProbe.headers?.get('content-range') || '';
      const si = cr.indexOf('/');
      if (si >= 0) {
        const n = Number(cr.slice(si + 1));
        if (Number.isFinite(n)) storeSettingsCount = n;
      }
      storeSettingsHasWhatsappColumn = false;
      const rows = (await settingsProbe.res.json().catch(() => null)) as unknown;
      if (Array.isArray(rows) && rows[0] && typeof rows[0] === 'object') {
        const cols = Object.keys(rows[0] as Record<string, unknown>);
        storeSettingsHasWhatsappColumn = cols.some((k) => /whatsapp/i.test(k));
      }
    } else if (settingsProbe.status === 400 || settingsProbe.status === 404) {
      const errText = settingsProbe.res ? await settingsProbe.res.text().catch(() => '') : '';
      const missingWaCol = /whatsapp_catalog_phone|PGRST204|42703|does not exist/i.test(errText);
      if (missingWaCol) {
        storeSettingsHasWhatsappColumn = false;
        const countOnlyProbe = await timedFetch(
          `${sbUrl}/rest/v1/store_settings?select=id&limit=1`,
          { headers: { ...sbHeaders, Prefer: 'count=exact' } }
        );
        if (countOnlyProbe.ok) {
          const cr = countOnlyProbe.headers?.get('content-range') || '';
          const si = cr.indexOf('/');
          if (si >= 0) {
            const n = Number(cr.slice(si + 1));
            if (Number.isFinite(n)) storeSettingsCount = n;
          }
        }
      }
    }
  } else {
    sbFetchStatus = 'missing_env';
    sbError = rawSbCfg.blockedProject
      ? 'الرابط مضبوط على مشروع قديم محظور (blocked project ref).'
      : 'VITE_SUPABASE_URL أو VITE_SUPABASE_ANON_KEY غير موجود فعلياً فـ متغيرات البيئة.';
  }

  // Analyze Supabase published rows
  const missingImages: MonitorProductRef[] = [];
  const badPrices: MonitorProductRef[] = [];
  const emptyNames: string[] = [];
  const outOfStock: MonitorProductRef[] = [];
  const nonCloudinaryUrls: MonitorProductRef[] = [];
  const imgFreq = new Map<string, MonitorProductRef[]>();

  for (const row of sbRows) {
    const id = String(row.id || '').trim();
    const name = String(row.name || '').trim();
    const price = row.price == null ? null : Number(row.price);
    const stock = row.stock == null ? null : Number(row.stock);
    const imageUrl = String(row.image_url || '').trim();

    if (!name) emptyNames.push(id || '(بدون id)');
    if (price == null || !Number.isFinite(price) || price <= 0) {
      badPrices.push({ id, name: name || id, price });
    }
    if (stock != null && Number.isFinite(stock) && stock <= 0) {
      outOfStock.push({ id, name: name || id, stock });
    }
    if (!imageUrl) {
      missingImages.push({ id, name: name || id, price });
    } else {
      if (!imageUrl.startsWith('https://res.cloudinary.com/')) {
        nonCloudinaryUrls.push({ id, name: name || id, detail: extractShortCloudinaryLabel(imageUrl) });
      }
      const list = imgFreq.get(imageUrl) || [];
      list.push({ id, name: name || id, price });
      imgFreq.set(imageUrl, list);
    }
  }

  const duplicateImages: MonitorDuplicateImageGroup[] = Array.from(imgFreq.entries())
    .filter(([, list]) => list.length > 1)
    .map(([url, products]) => ({
      url,
      shortLabel: extractShortCloudinaryLabel(url),
      count: products.length,
      products
    }))
    .sort((a, b) => b.count - a.count);

  const duplicateUrlSet = new Set(duplicateImages.map((g) => g.url));

  // 2) Read-only Cloudinary HEAD checks on unique published URLs
  const uniqueUrls = Array.from(imgFreq.keys());
  const imgChecks = uniqueUrls.length > 0 ? await checkUrlsWithConcurrency(uniqueUrls) : [];
  const brokenUrls = imgChecks.filter((c) => !c.ok);
  const slowUrls = imgChecks.filter((c) => c.latencyMs > 1500);
  const heavyUrls = imgChecks.filter((c) => c.sizeKB > 400);
  const avgLatencyMs =
    imgChecks.length > 0
      ? Math.round(imgChecks.reduce((sum, c) => sum + c.latencyMs, 0) / imgChecks.length)
      : 0;
  const maxSizeKB = imgChecks.length > 0 ? Math.max(...imgChecks.map((c) => c.sizeKB)) : 0;

  // 3) Read-only Cloudflare Worker Live checks
  const healthCall = await timedFetch(`${workerBaseUrl}/health`);
  let healthJson: Record<string, unknown> | null = null;
  if (healthCall.res) {
    try {
      const parsedHealth = (await healthCall.res.json()) as unknown;
      if (parsedHealth && typeof parsedHealth === 'object' && !Array.isArray(parsedHealth)) {
        healthJson = parsedHealth as Record<string, unknown>;
      }
    } catch {
      healthJson = null;
    }
  }

  const cfRootCall = await timedFetch(`${workerBaseUrl}/`);
  let cfRows: RawWorkerRow[] = [];
  let cfReachable = false;
  let cfError: string | undefined;
  if (cfRootCall.ok && cfRootCall.res) {
    try {
      const parsed = (await cfRootCall.res.json()) as unknown;
      if (Array.isArray(parsed)) {
        cfRows = parsed as RawWorkerRow[];
        cfReachable = true;
      } else {
        cfError = 'Cloudflare returned non-array JSON';
      }
    } catch {
      cfError = 'Cloudflare returned invalid JSON';
    }
  } else {
    cfError = cfRootCall.error || `Cloudflare HTTP ${cfRootCall.status}`;
  }

  const cfHasCostField = cfRows.some(
    (item) => item && ('cost' in item || 'costPrice' in item || 'cost_price' in item)
  );

  // Verify Worker ?scope=pos guard without x-cle (read-only unauthenticated check)
  const cfPosGuardCall = await timedFetch(`${workerBaseUrl}/products?scope=pos`);

  // If navigator.onLine claimed true (e.g. Wi-Fi with no internet / airplane mode lag)
  // and EVERY external service failed with status=0 (Failed to fetch / timeout / network error),
  // classify as offline (gray, NOT a red fault).
  const sbHadNetworkError =
    Boolean(sbUrl && sbAnonKey) && !sbReachable && (sbErrorHttpStatus === 0 || sbErrorHttpStatus === undefined);
  const cfHadNetworkError =
    !cfReachable && healthCall.status === 0 && cfRootCall.status === 0 && cfPosGuardCall.status === 0;
  const anyServiceRespondedHttp =
    (Boolean(sbUrl && sbAnonKey) && (sbReachable || (sbErrorHttpStatus ?? 0) > 0)) ||
    cfReachable ||
    healthCall.status > 0 ||
    cfRootCall.status > 0 ||
    cfPosGuardCall.status > 0 ||
    imgChecks.some((c) => c.status > 0);
  if (!anyServiceRespondedHttp && (sbHadNetworkError || cfHadNetworkError)) {
    return buildSkippedMonitorReport({
      state: 'offline',
      startedAt,
      checkedAtIso,
      scannedBy: options.scannedBy,
      syncToggleEnabled: sbSyncToggleEnabled,
      settings: options.settings
    });
  }
  let cfPosGuardProtected: boolean | null = null;
  let cfPosUnauthLeaksCost = false;
  if (cfPosGuardCall.status === 401 || cfPosGuardCall.status === 403) {
    cfPosGuardProtected = true;
  } else if (cfPosGuardCall.ok && cfPosGuardCall.res) {
    try {
      const parsedPosGuard = (await cfPosGuardCall.res.json()) as unknown;
      if (Array.isArray(parsedPosGuard)) {
        cfPosUnauthLeaksCost = parsedPosGuard.some(
          (item) =>
            item &&
            typeof item === 'object' &&
            ('cost' in item || 'costPrice' in item || 'cost_price' in item)
        );
        cfPosGuardProtected = !cfPosUnauthLeaksCost;
      }
    } catch {
      cfPosGuardProtected = null;
    }
  }

  // Real public-path audit: inspect public select projections, real Supabase public response rows, and unauthenticated Worker routes
  const publicStorefrontSelect = buildPublicProductSelectString(true);
  const assistantPublicSelect = PRODUCTS_ASSISTANT_PUBLIC_SELECT;
  const selectColsExposeCost = /\b(cost|cost_price|costPrice)\b/i.test(
    `${publicStorefrontSelect},${assistantPublicSelect}`
  );
  const sbPublicRowsExposeCost = sbRows.some(
    (item) => item && ('cost' in item || 'costPrice' in item || 'cost_price' in item)
  );
  const publicExposureSources: string[] = [];
  if (selectColsExposeCost) publicExposureSources.push('select المتجر العمومي');
  if (sbPublicRowsExposeCost) publicExposureSources.push('رد Supabase العمومي');
  if (cfPosUnauthLeaksCost) publicExposureSources.push('Worker ?scope=pos بلا مفتاح');

  if (publicExposureSources.length > 0) {
    anonCanReadCost = true;
  } else if (sbReachable || cfReachable || cfPosGuardProtected === true) {
    anonCanReadCost = false;
  } else {
    anonCanReadCost = null;
  }

  const cfCacheControl = cfRootCall.headers?.get('cache-control') || 'none';
  const cfXDataSource =
    cfRootCall.headers?.get('x-data-source') ||
    healthCall.headers?.get('x-data-source') ||
    'none';
  const cfWorkerName =
    (typeof healthJson?.worker === 'string' && healthJson.worker.trim()) ||
    healthCall.headers?.get('x-worker-name')?.trim() ||
    cfRootCall.headers?.get('x-worker-name')?.trim() ||
    'souk-publish';
  const cfWorkerVersion =
    (typeof healthJson?.version === 'string' && healthJson.version.trim()) ||
    healthCall.headers?.get('x-worker-version')?.trim() ||
    cfRootCall.headers?.get('x-worker-version')?.trim() ||
    '';
  const cfEngine =
    (typeof healthJson?.engine === 'string' && healthJson.engine.trim()) ||
    healthCall.headers?.get('x-worker-engine')?.trim() ||
    cfRootCall.headers?.get('x-worker-engine')?.trim() ||
    (cfXDataSource !== 'none' ? cfXDataSource : '') ||
    (cfReachable ? 'legacy-kv-or-d1' : 'unreachable');
  const cfSupabaseConfigured =
    typeof healthJson?.supabaseConfigured === 'boolean' ? healthJson.supabaseConfigured : null;
  const cfCloudinaryConfigured =
    typeof healthJson?.cloudinaryConfigured === 'boolean' ? healthJson.cloudinaryConfigured : null;

  // Parity comparison Supabase vs Cloudflare live
  const sbMap = new Map(sbRows.map((r) => [String(r.id || '').trim(), r]));
  const cfMap = new Map(
    cfRows
      .filter((r) => r && r.id)
      .map((r) => [String(r.id).trim(), r])
  );

  const missingInCloudflare: MonitorProductRef[] = [];
  const extraInCloudflare: MonitorProductRef[] = [];
  const nameMismatches: MonitorParityMismatch[] = [];
  const priceMismatches: MonitorParityMismatch[] = [];
  const imageMismatches: MonitorParityMismatch[] = [];
  const level2Proposals: MonitorLevel2Proposal[] = [];

  for (const [id, sbRow] of sbMap.entries()) {
    const cfRow = cfMap.get(id);
    const sbName = String(sbRow.name || '').trim();
    const sbPrice = Number(sbRow.price);
    const sbImg = String(sbRow.image_url || '').trim();
    if (!cfRow) {
      missingInCloudflare.push({ id, name: sbName || id, price: Number.isFinite(sbPrice) ? sbPrice : null });
      continue;
    }
    const cfName = String(cfRow.name || '').trim();
    if (sbName !== cfName) {
      nameMismatches.push({ id, name: sbName || id, supabaseValue: sbName, cloudflareValue: cfName });
    }
    const cfPrice = Number(cfRow.price);
    if (Number.isFinite(sbPrice) && Number.isFinite(cfPrice) && sbPrice !== cfPrice) {
      priceMismatches.push({
        id,
        name: sbName || id,
        supabaseValue: String(sbPrice),
        cloudflareValue: String(cfPrice)
      });
    }
    const cfImg = String(cfRow.image_url || cfRow.imageUrl || cfRow.image || '').trim();
    if (normalizeImageUrlForParity(sbImg) !== normalizeImageUrlForParity(cfImg)) {
      imageMismatches.push({
        id,
        name: sbName || id,
        supabaseValue: extractShortCloudinaryLabel(sbImg),
        cloudflareValue: extractShortCloudinaryLabel(cfImg)
      });

      // Read-only Level 2 proposal preview: only when Supabase holds a duplicate/empty URL and Cloudflare D1 holds a valid Cloudinary URL
      if (
        cfImg.startsWith('https://res.cloudinary.com/') &&
        (!sbImg || duplicateUrlSet.has(sbImg))
      ) {
        level2Proposals.push({
          id: `l2_restore_${id}`,
          type: 'restore_d1_image_url',
          productId: id,
          productName: sbName || id,
          field: 'image_url',
          currentValue: sbImg || '(خاوي)',
          proposedValue: cfImg,
          reason: !sbImg
            ? 'المنتج بلا صورة في Supabase وD1 مازال فيه رابط Cloudinary صالح.'
            : 'الصورة في Supabase مكررة وD1 مازال فيه رابط Cloudinary مختلف.'
        });
      }
    }
  }

  for (const [id, cfRow] of cfMap.entries()) {
    if (!sbMap.has(id)) {
      extraInCloudflare.push({
        id,
        name: String(cfRow.name || id).trim(),
        price: cfRow.price == null ? null : Number(cfRow.price)
      });
    }
  }

  const isExactMatch =
    sbReachable &&
    cfReachable &&
    sbRows.length === cfRows.length &&
    missingInCloudflare.length === 0 &&
    extraInCloudflare.length === 0 &&
    nameMismatches.length === 0 &&
    priceMismatches.length === 0 &&
    imageMismatches.length === 0;

  // 4) Settings & env checks (presence ONLY)
  const whatsappCatalogPhoneStatus = classifyWhatsAppNumberStatus(options.settings.whatsappCatalogPhone);
  const whatsappBusinessPhoneStatus = classifyWhatsAppNumberStatus(options.settings.whatsappBusinessPhone);
  const envChecks = buildEnvChecks();

  // 5) Compose Darija findings with Red / Yellow / Green severity
  const findings: MonitorFinding[] = [];

  if (sbFetchStatus === 'missing_env') {
    findings.push({
      id: 'sb_missing_env',
      severity: 'red',
      area: 'supabase',
      title: 'إعدادات Supabase ناقصة فعلياً فالمتصفح',
      summary: 'المراقب ما لقى لا VITE_SUPABASE_URL لا VITE_SUPABASE_ANON_KEY فهاد البناء.',
      evidence: sbError || 'missing env',
      recommendation: 'زيد VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY فـ البيئة وعاود البناء.',
      requiresManualAction: true
    });
  } else if (sbFetchStatus === 'error') {
    findings.push({
      id: sbRlsBlocked ? 'sb_rls_blocked' : 'sb_request_error',
      severity: 'red',
      area: 'supabase',
      title: sbRlsBlocked
        ? 'RLS أو صلاحية anon كترفض قراءة المنتجات المنشورة من Supabase'
        : 'طلب Supabase فشل بخطأ حقيقي (المتغيرات موجودة)',
      summary: sbRlsBlocked
        ? `الجدول ${SUPABASE_PRODUCTS_TABLE} بالشرط ${sbFilter} رفض طلب anon.`
        : `الجدول ${SUPABASE_PRODUCTS_TABLE} بالشرط ${sbFilter} رجع خطأ.`,
      evidence: sbError || 'خطأ في الطلب',
      recommendation: sbRlsBlocked
        ? 'راجع سياسة SELECT لـ anon على جدول kadi_products (is_published = true) في Supabase SQL.'
        : 'راجع رمز الخطأ والرسالة أعلاه (status/code/message). المتغيرات موجودة، ما تعاودش تقول ناقصة.',
      requiresManualAction: true
    });
  } else if (sbFetchStatus === 'empty_zero') {
    findings.push({
      id: 'sb_empty_zero',
      severity: 'yellow',
      area: 'supabase',
      title: 'طلب Supabase نجح ولكن رجّع 0 منتج منشور',
      summary:
        sbTotalCount && sbTotalCount > 0
          ? `لقينا ${sbTotalCount} صف فـ ${SUPABASE_PRODUCTS_TABLE} ولكن 0 عندو ${sbFilter}.`
          : `الجدول ${SUPABASE_PRODUCTS_TABLE} رجع [] مع HTTP 200 — يا إما 0 منتج منشور يا إما RLS كيخبي الصفوف على anon.`,
      evidence: `table=${SUPABASE_PRODUCTS_TABLE} · filter=${sbFilter} · total=${sbTotalCount ?? '0/مخفي'} · ${sbLatencyMs}ms`,
      recommendation:
        'تحقق من عمود is_published ومن سياسة RLS SELECT على anon. المتغيرات موجودة والطلب نجح.',
      requiresManualAction: true
    });
  } else {
    findings.push({
      id: 'sb_ok',
      severity: 'green',
      area: 'supabase',
      title: 'Supabase خدام مزيان',
      summary: `جلب ${sbRows.length} منتج منشور بنجاح (من أصل ${sbTotalCount ?? '؟'}) من ${SUPABASE_PRODUCTS_TABLE} (${sbFilter}).`,
      evidence: `زمن الاستجابة: ${sbLatencyMs}ms`,
      recommendation: 'ما خاص حتى تدخل.'
    });
  }

  if (!sbSyncToggleEnabled && sbUrl && sbAnonKey) {
    findings.push({
      id: 'sb_sync_toggle_off',
      severity: 'yellow',
      area: 'settings',
      title: 'مفتاح المزامنة مع Supabase مطفي فإعدادات التطبيق',
      summary:
        'متغيرات البيئة موجودة والمراقب فحص Supabase مباشرة بنجاح، ولكن مزامنة التطبيق (supabaseEnabled) مطفية محلياً.',
      evidence: 'supabaseEnabled = false في localStorage',
      recommendation: 'إلا بغيتي المزامنة التلقائية بين التطبيق وSupabase، فعّلها من الإعدادات.'
    });
  }

  const cfEngineBanner = `${cfWorkerName}${cfWorkerVersion ? ` v${cfWorkerVersion}` : ''} · Engine: ${cfEngine}`;

  if (!cfReachable) {
    findings.push({
      id: 'cf_unreachable',
      severity: 'red',
      area: 'cloudflare',
      title: 'Cloudflare Worker ما كيجاوبش',
      summary: 'الرابط الحي ديال Worker ما رجعش قائمة المنتجات.',
      evidence: `${cfEngineBanner} · ${cfError || 'HTTP error'}`,
      recommendation: 'تحقق من حالة Worker souk-publish في Cloudflare Dashboard.',
      requiresManualAction: true
    });
  } else if (!isExactMatch) {
    const missingWorkerConfig: string[] = [];
    if (cfSupabaseConfigured === false) missingWorkerConfig.push('SUPABASE_URL', 'SUPABASE_ANON_KEY');
    if (cfCloudinaryConfigured === false) missingWorkerConfig.push('CLOUDINARY_CLOUD_NAME');
    if (healthJson && healthJson.secretConfigured === false) missingWorkerConfig.push('CLE_PUBLICATION');
    const parityRec =
      missingWorkerConfig.length > 0
        ? `الـ Worker ناقصينو هاد المتغيرات فـ Cloudflare Dashboard: ${missingWorkerConfig.join(', ')}. زيدهم وعاود Deploy.`
        : !healthCall.ok || !cfWorkerVersion || cfEngine === 'legacy-kv-or-d1'
        ? 'النسخة الحية ديال cloudflare/worker.js فـ Cloudflare مازال ما تحدّثاتش — عاود Deploy للنسخة الجديدة وتأكد من CLE_PUBLICATION.'
        : 'الـ Worker واصل ومتوصل، ولكن كاين فرق فالمنتجات المنشورة أو الصور — جرب إعادة النشر أو راجع مقترحات المستوى 2.';

    findings.push({
      id: 'cf_parity_mismatch',
      severity: 'red',
      area: 'cloudflare',
      title: `عدم تطابق بين Supabase (${sbRows.length}) وCloudflare (${cfRows.length})`,
      summary:
        missingInCloudflare.length > 0
          ? `${missingInCloudflare.length} منتج منشور ما كيبانش عند Cloudflare.`
          : 'كاين فرق فالأثمنة أو الأسماء أو الصور بين المصدرين.',
      evidence: `${cfEngineBanner} · فرق العدد: ${sbRows.length - cfRows.length} · صور مختلفة: ${imageMismatches.length} · أثمنة مختلفة: ${priceMismatches.length}`,
      recommendation: parityRec,
      requiresManualAction: true,
      items: missingInCloudflare.slice(0, 25).map((p) => p.name)
    });
  } else {
    findings.push({
      id: 'cf_parity_ok',
      severity: 'green',
      area: 'cloudflare',
      title: 'Cloudflare متطابق 100% مع Supabase',
      summary: `نفس ${cfRows.length} منتج بنفس الأسماء والأثمنة وروابط الصور.`,
      evidence: `${cfEngineBanner} · X-Data-Source: ${cfXDataSource} · ${cfRootCall.latencyMs}ms`,
      recommendation: 'مزيان، خليه كيف ما هو.'
    });
  }

  if (anonCanReadCost === true) {
    findings.push({
      id: 'sec_cost_exposed',
      severity: 'red',
      area: 'security',
      title: 'عمود cost مكشوف في الطريق العمومي للمتجر',
      summary: `واحد من المسارات العمومية كيطلب أو كيرجع ثمن الشراء (${publicExposureSources.join(' · ')}).`,
      evidence: `المصدر: ${publicExposureSources.join(' · ')}`,
      recommendation:
        'حيد cost من select ديال المتجر العمومي وتأكد أن طريق Worker (?scope=pos) كيرفض الطلبات بلا x-cle.',
      requiresManualAction: false
    });
  } else if (anonCanReadCost === false) {
    findings.push({
      id: 'sec_cost_protected',
      severity: 'green',
      area: 'security',
      title: 'عمود cost محمي في الطريق العمومي الحقيقي',
      summary:
        cfPosGuardProtected === true
          ? 'المتجر العمومي ما كيطلبش cost فـ Supabase وWorker كيفرّق بين الزوار وطريق POS المحمية بـ x-cle.'
          : 'استعلامات المتجر العمومي فالتطبيق وردود Supabase العمومية ما فيهاش cost.',
      evidence:
        cfPosGuardProtected === true
          ? 'select المتجر: بلا cost · Worker ?scope=pos بلا مفتاح: مرفوض (403)'
          : 'select المتجر: بلا cost · ردود Supabase العمومية: خالية من cost',
      recommendation: 'مزيان، ثمن الشراء كيبان غير في POS عبر Worker بعد التحقق بالمفتاح.'
    });
  }

  if (cfHasCostField || cfPosUnauthLeaksCost) {
    findings.push({
      id: 'cf_cost_leak',
      severity: 'red',
      area: 'security',
      title: 'تسريب عمود cost فـ Cloudflare Worker الحي',
      summary: cfPosUnauthLeaksCost
        ? 'مسار POS (?scope=pos) رجع cost بلا مفتاح x-cle.'
        : 'الرد العمومي من Worker كيحتوي حقل ثمن الشراء.',
      evidence: cfPosUnauthLeaksCost
        ? 'GET /products?scope=pos بلا x-cle رجع cost.'
        : 'وجدنا cost / costPrice / cost_price فالرد العمومي.',
      recommendation: 'أعد نشر cloudflare/worker.js المحدث فوراً لقفل هذا المسار.',
      requiresManualAction: true
    });
  } else if (cfReachable) {
    findings.push({
      id: 'cf_no_cost',
      severity: 'green',
      area: 'security',
      title: 'رد Cloudflare الحي خالي من cost',
      summary:
        cfPosGuardProtected === true
          ? 'الرد العمومي خالي من cost وحارس POS (?scope=pos) كيمنع القراءة بلا x-cle.'
          : 'ما كاين حتى حقل cost أو costPrice أو cost_price في الرد العمومي.',
      evidence: `${cfRows.length} منتج مفحوص`,
      recommendation: 'مزيان.'
    });
  }

  if (missingImages.length > 0) {
    findings.push({
      id: 'sb_missing_images',
      severity: 'red',
      area: 'supabase',
      title: `${missingImages.length} منتج منشور بلا صورة (image_url خاوي)`,
      summary: 'هاد المنتجات كتبان للزبون بـ no-image.png وكتأثر على البيع.',
      evidence: `من أصل ${sbRows.length} منتج منشور`,
      recommendation: 'ضيف ليهم الصور الحقيقية فـ Cloudinary من داخل التطبيق (بلا اختراع صور).',
      items: missingImages.map((p) => `${p.name} (${p.price ?? '—'} د.م)`)
    });
  }

  if (duplicateImages.length > 0) {
    const affectedCount = duplicateImages.reduce((s, g) => s + g.count, 0);
    findings.push({
      id: 'sb_duplicate_images',
      severity: 'red',
      area: 'cloudinary',
      title: `${affectedCount} منتج كيتشاركو نفس الصورة المكررة`,
      summary: 'تكرار الصورة كيدوّخ الزبون وكيضر بالثقة في الكتالوج.',
      evidence: duplicateImages.map((g) => `${g.shortLabel} (${g.count} منتجات)`).join(' · '),
      recommendation: 'شوف مقترحات المستوى 2 تحت (إرجاع الروابط الأصلية من D1 إلا كانت مختلفة) أو بدل الصور يدوياً.',
      items: duplicateImages.flatMap((g) => g.products.map((p) => `${p.name} → ${g.shortLabel}`))
    });
  }

  if (badPrices.length > 0) {
    findings.push({
      id: 'sb_bad_prices',
      severity: 'red',
      area: 'supabase',
      title: `${badPrices.length} منتج عندو ثمن خاوي أو صفر`,
      summary: 'ثمن البيع غلط كيوقف البيع أو كيدير خسارة.',
      evidence: `${badPrices.length} حالة`,
      recommendation: 'صحح الأثمنة يدوياً من إدارة المخزون (تبديل الأثمنة ممنوع تلقائياً — مستوى 3).',
      requiresManualAction: true,
      items: badPrices.map((p) => `${p.name} (${String(p.price ?? 'null')})`)
    });
  } else if (sbReachable) {
    findings.push({
      id: 'sb_prices_ok',
      severity: 'green',
      area: 'supabase',
      title: 'كل الأثمنة المنشورة صالحة',
      summary: 'ما كاين حتى منتج بثمن خاوي أو صفر أو سالب.',
      evidence: `${sbRows.length} منتج مفحوص`,
      recommendation: 'مزيان.'
    });
  }

  if (brokenUrls.length > 0) {
    findings.push({
      id: 'cld_broken',
      severity: 'red',
      area: 'cloudinary',
      title: `${brokenUrls.length} رابط صورة مكسور في Cloudinary`,
      summary: 'هاد الصور ما كتتحملش عند الزوار.',
      evidence: brokenUrls.map((b) => `${b.shortLabel} (HTTP ${b.status || 'ERR'})`).join(' · '),
      recommendation: 'راجع الروابط أو عاود ربط الصور الصحيحة من Cloudinary.',
      items: brokenUrls.map((b) => `${b.shortLabel} (HTTP ${b.status})`)
    });
  } else if (uniqueUrls.length > 0) {
    findings.push({
      id: 'cld_ok',
      severity: 'green',
      area: 'cloudinary',
      title: 'كل روابط Cloudinary خدامة 200',
      summary: `${uniqueUrls.length} رابط فريد كيجاوب بنجاح بلا روابط مكسرة.`,
      evidence: `متوسط السرعة: ${avgLatencyMs}ms · أكبر صورة: ${maxSizeKB}KB`,
      recommendation: 'مزيان.'
    });
  }

  if (heavyUrls.length > 0) {
    findings.push({
      id: 'cld_perf',
      severity: 'yellow',
      area: 'cloudinary',
      title: 'كاين صور ثقيلة فوق 400KB',
      summary: `${heavyUrls.length} صورة فوق 400KB (أكبر حجم: ${maxSizeKB}KB).`,
      evidence: `أكبر حجم: ${maxSizeKB}KB${slowUrls.length > 0 ? ` · ${slowUrls.length} صورة خدات وقت بسبب الإنترنت` : ''}`,
      recommendation: 'يستحسن ضغط الصور أو استعمال تحويلات Cloudinary (`f_auto,q_auto`).'
    });
  }

  if (nonCloudinaryUrls.length > 0) {
    findings.push({
      id: 'cld_non_cloudinary',
      severity: 'yellow',
      area: 'cloudinary',
      title: `${nonCloudinaryUrls.length} منتج بصورة ماشي من Cloudinary`,
      summary: 'خاص الصور تكون كلها من Cloudinary.',
      evidence: nonCloudinaryUrls.slice(0, 5).map((p) => p.name).join(' · '),
      recommendation: 'حول الروابط لـ Cloudinary باش تبقى المعاينة موحدة.',
      items: nonCloudinaryUrls.map((p) => `${p.name}: ${p.detail || ''}`)
    });
  }

  if (cfReachable && /no-store/i.test(cfCacheControl)) {
    findings.push({
      id: 'cf_cache_nostore',
      severity: 'yellow',
      area: 'cloudflare',
      title: 'Cloudflare Worker ما كيديرش Cache للزوار',
      summary: 'هيدر Cache-Control هو no-store — أي تحديث أو زيادة فالترافيك غادي تضغط مباشرة على المصدر.',
      evidence: `Cache-Control: ${cfCacheControl}`,
      recommendation:
        'فـ Worker الجديد زيد `[cache] enabled = true` فـ wrangler.toml أو `caches.default` باش يخدم `s-maxage=10` فعلياً.',
      requiresManualAction: true
    });
  }

  if (whatsappCatalogPhoneStatus === 'placeholder_default' || whatsappBusinessPhoneStatus === 'placeholder_default') {
    findings.push({
      id: 'wa_placeholder',
      severity: 'yellow',
      area: 'settings',
      title: 'رقم واتساب افتراضي وهمي مكتشف',
      summary: 'واحد من أرقام واتساب باقي فيه الرقم الافتراضي (+212661234567 أو رقم تجريبي).',
      evidence: `كتالوج: ${whatsappCatalogPhoneStatus} · بيع عن بعد: ${whatsappBusinessPhoneStatus}`,
      recommendation: 'بدلو برقم واتساب الحقيقي ديال المحال من الإعدادات باش ما يضيعوش الزبناء.'
    });
  } else if (whatsappCatalogPhoneStatus === 'empty') {
    findings.push({
      id: 'wa_empty',
      severity: 'yellow',
      area: 'settings',
      title: 'رقم واتساب الكتالوج مازال خاوي',
      summary: 'مزيان أنه ما كيعرضش رابط وهمي، ولكن زر مشاركة الكتالوج مخبي حتى تزيد الرقم.',
      evidence: 'whatsappCatalogPhone = خاوي',
      recommendation: 'زيد الرقم الحقيقي فـ الإعدادات إلا بغيتي تشارك رابط واتساب للزبناء.'
    });
  } else if (whatsappCatalogPhoneStatus === 'invalid') {
    findings.push({
      id: 'wa_invalid',
      severity: 'red',
      area: 'settings',
      title: 'صيغة رقم واتساب الكتالوج غير صالحة',
      summary: 'رابط واتساب ما غاديش يخدم بهاد الرقم.',
      evidence: 'تحقق من أن الرقم بالصيغة الدولية بلا حروف.',
      recommendation: 'صححو من الإعدادات (مثال: 2126XXXXXXXX).'
    });
  } else {
    findings.push({
      id: 'wa_ok',
      severity: 'green',
      area: 'settings',
      title: 'رقم واتساب الكتالوج مضبوط بصيغة صالحة',
      summary: 'الرابط جاهز للمشاركة.',
      evidence: 'صيغة دولية صحيحة (الرقم مخفي للأمان).',
      recommendation: 'مزيان.'
    });
  }

  if (storeSettingsHasWhatsappColumn === false) {
    findings.push({
      id: 'sb_settings_no_wa_col',
      severity: 'yellow',
      area: 'settings',
      title: 'جدول store_settings ما فيهش عمود واتساب',
      summary: 'رقم واتساب الكتالوج كيتحفظ محلياً وما كيتزامنش فهاد الجدول.',
      evidence: `عدد الصفوف المقروءة بـ anon: ${storeSettingsCount ?? '؟'}`,
      recommendation: 'إلا بغيتي مزامنة الرقم بين الأجهزة، زيد العمود فـ Supabase يدوياً.',
      requiresManualAction: true
    });
  }

  const missingBrowserEnvs = envChecks.filter((e) => e.scope === 'browser_public' && !e.present);
  if (missingBrowserEnvs.length > 0) {
    findings.push({
      id: 'env_missing',
      severity: 'red',
      area: 'settings',
      title: 'متغيرات بيئة ناقصة فالواجهة',
      summary: missingBrowserEnvs.map((e) => e.key).join(', '),
      evidence: 'فحص الوجود فقط (بلا عرض أي قيمة).',
      recommendation: 'زيد المتغيرات الناقصة فـ Cloudflare Pages وعاود البناء.',
      requiresManualAction: true
    });
  } else {
    findings.push({
      id: 'env_ok',
      severity: 'green',
      area: 'settings',
      title: 'كل متغيرات البيئة العمومية موجودة',
      summary: 'URL ومفتاح Supabase العمومي وإعدادات Cloudinary كلها موجودة.',
      evidence: 'تم الفحص بلا عرض أي قيمة سرية.',
      recommendation: 'مزيان.'
    });
  }

  const redCount = findings.filter((f) => f.severity === 'red').length;
  const yellowCount = findings.filter((f) => f.severity === 'yellow').length;
  const greenCount = findings.filter((f) => f.severity === 'green').length;
  const grayCount = findings.filter((f) => f.severity === 'gray').length;
  const overallStatus: MonitorSeverity = redCount > 0 ? 'red' : yellowCount > 0 ? 'yellow' : 'green';

  // Build explicit service-fault diagnostic banner (naming exact service + HTTP status code)
  const namedServiceFaults: string[] = [];
  if (sbFetchStatus === 'error') {
    const codeLabel = sbErrorHttpStatus && sbErrorHttpStatus > 0 ? `HTTP ${sbErrorHttpStatus}` : 'خطأ شبكة';
    namedServiceFaults.push(`Supabase (${codeLabel})`);
  } else if (sbFetchStatus === 'missing_env') {
    namedServiceFaults.push('Supabase (إعدادات ناقصة)');
  }
  if (!cfReachable) {
    const codeLabel = cfRootCall.status > 0 ? `HTTP ${cfRootCall.status}` : 'خطأ شبكة';
    namedServiceFaults.push(`Cloudflare Worker (${codeLabel})`);
  }
  if (brokenUrls.length > 0) {
    const uniqueCodes = Array.from(
      new Set(brokenUrls.map((b) => (b.status > 0 ? `HTTP ${b.status}` : 'خطأ شبكة')))
    ).join('/');
    namedServiceFaults.push(`Cloudinary (${uniqueCodes} · ${brokenUrls.length} صورة)`);
  }

  const diagnostic: MonitorDiagnosticBanner =
    namedServiceFaults.length > 0
      ? {
          state: 'service_error',
          severity: 'red',
          message: `عطب حقيقي في: ${namedServiceFaults.join(' · ')}`,
          detail: 'الإنترنت خدامة والمزامنة شاعلة، ولكن الخدمة المذكورة جاوبات بخطأ حقيقي.',
          isRealFault: true,
          shouldRecordInFaultLog: true,
          scanCompleted: true
        }
      : redCount > 0
      ? {
          state: 'service_error',
          severity: 'red',
          message: `لقينا ${redCount} عطب حقيقي فنتائج الفحص`,
          detail: 'الإنترنت خدامة والمزامنة شاعلة — راجع البنود الحمراء تحت باش تعرف السبب الدقيق.',
          isRealFault: true,
          shouldRecordInFaultLog: true,
          scanCompleted: true
        }
      : {
          state: 'healthy',
          severity: yellowCount > 0 ? 'yellow' : 'green',
          message: options.isRecoveryScan
            ? 'رجع الاتصال، كلشي خدام'
            : yellowCount > 0
            ? `الفحص كمل بلا أعطاب (${yellowCount} ملاحظة اختيارية)`
            : 'كلشي خدام مزيان',
          detail: options.isRecoveryScan
            ? 'تعاود الفحص تلقائياً بعد رجوع الإنترنت أو تشغيل المزامنة، والخدمات كتجاوب بنجاح.'
            : 'جميع الخدمات المتصلة (Supabase وCloudinary وCloudflare) جاوبات بنجاح.',
          isRealFault: false,
          shouldRecordInFaultLog: true,
          scanCompleted: true
        };

  const unverifiedItems = [
    'متغيرات البيئة داخل لوحة Cloudflare Pages وWorker Secrets (خاص فحصها من Dashboard أو عبر Edge Function).',
    'سياسات RLS الحقيقية داخل SQL في Supabase (المتصفح كيفحص غير سلوك anon من الخارج).',
    'حالة مفاتيح service_role (ممنوع تكون فالمتصفح — كتبقى غير فالسيرفر).'
  ];

  return {
    checkedAtIso,
    scannedBy: options.scannedBy,
    durationMs: Date.now() - startedAt,
    permissionLevel: 1,
    diagnostic,
    summary: { overallStatus, redCount, yellowCount, greenCount, grayCount },
    supabase: {
      reachable: sbReachable,
      fetchStatus: sbFetchStatus,
      syncToggleEnabled: sbSyncToggleEnabled,
      table: SUPABASE_PRODUCTS_TABLE,
      filter: sbFilter,
      ...(sbError ? { error: sbError } : {}),
      ...(sbErrorHttpStatus !== undefined ? { errorHttpStatus: sbErrorHttpStatus } : {}),
      ...(sbErrorCode ? { errorCode: sbErrorCode } : {}),
      ...(sbErrorMessage ? { errorMessage: sbErrorMessage } : {}),
      ...(sbErrorHint ? { errorHint: sbErrorHint } : {}),
      ...(sbRlsBlocked ? { rlsBlocked: true } : {}),
      totalCount: sbTotalCount,
      publishedCount: sbRows.length,
      latencyMs: sbLatencyMs,
      missingImages,
      duplicateImages,
      badPrices,
      emptyNames,
      outOfStock,
      nonCloudinaryUrls,
      anonCanReadCost,
      storeSettingsCount,
      storeSettingsHasWhatsappColumn
    },
    cloudinary: {
      uniqueUrlsChecked: imgChecks.length,
      brokenUrls,
      slowUrls,
      heavyUrls,
      avgLatencyMs,
      maxSizeKB
    },
    cloudflare: {
      reachable: cfReachable,
      ...(cfError ? { error: cfError } : {}),
      healthOk: typeof healthJson?.ok === 'boolean' ? healthJson.ok : null,
      workerName: cfWorkerName,
      workerVersion: cfWorkerVersion,
      engine: cfEngine,
      supabaseConfigured: cfSupabaseConfigured,
      cloudinaryConfigured: cfCloudinaryConfigured,
      d1Bound: typeof healthJson?.d1Bound === 'boolean' ? healthJson.d1Bound : null,
      kvPreserved: typeof healthJson?.kvPreserved === 'boolean' ? healthJson.kvPreserved : null,
      secretConfigured:
        typeof healthJson?.secretConfigured === 'boolean' ? healthJson.secretConfigured : null,
      productCount: cfRows.length,
      latencyMs: cfRootCall.latencyMs,
      cacheControl: cfCacheControl,
      xDataSource: cfXDataSource,
      hasCostField: cfHasCostField,
      posGuardProtected: cfPosGuardProtected,
      parity: {
        isExactMatch,
        countDelta: sbRows.length - cfRows.length,
        missingInCloudflare,
        extraInCloudflare,
        nameMismatches,
        priceMismatches,
        imageMismatches
      }
    },
    settingsAndEnv: {
      whatsappCatalogPhoneStatus,
      whatsappBusinessPhoneStatus,
      envChecks
    },
    findings,
    level2Proposals,
    unverifiedItems
  };
}

export function buildAuditSummaryForReport(report: TechnicalMonitorReport): string {
  if (report.diagnostic && !report.diagnostic.shouldRecordInFaultLog) {
    return `حدث عادي | ${report.diagnostic.message}`.slice(0, 500);
  }
  const raw =
    `فحص مستوى 1 | SB=${report.supabase.publishedCount} CF=${report.cloudflare.productCount} | ` +
    `R=${report.summary.redCount} Y=${report.summary.yellowCount} G=${report.summary.greenCount} | ` +
    `missingImg=${report.supabase.missingImages.length} dupGroups=${report.supabase.duplicateImages.length} ` +
    `brokenImg=${report.cloudinary.brokenUrls.length} costExposed=${String(report.supabase.anonCanReadCost)} ` +
    `match=${report.cloudflare.parity.isExactMatch ? 'yes' : 'no'}`;
  return raw.slice(0, 500);
}

export function saveLastMonitorReport(report: TechnicalMonitorReport): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TECHNICAL_MONITOR_LAST_REPORT_KEY, JSON.stringify(report));
  } catch {
    // ignore storage errors
  }
}

export function loadLastMonitorReport(): TechnicalMonitorReport | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TECHNICAL_MONITOR_LAST_REPORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TechnicalMonitorReport;
    if (!parsed || typeof parsed.checkedAtIso !== 'string' || !parsed.summary) return null;
    return parsed;
  } catch {
    return null;
  }
}
