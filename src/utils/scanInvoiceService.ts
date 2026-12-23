/**
 * Real invoice photo scanning pipeline (NO browser Gemini calls, NO API keys in client, NO /api/* routes):
 *   1. Upload enhanced invoice photo directly to Cloudinary (unsigned preset) -> `secure_url`
 *   2. POST `{ imageUrl }` to Supabase Edge Function `scan-invoice` (reads GEMINI_API_KEY from Supabase Secrets)
 *   3. Save scanned invoice header + items into Supabase tables (`scanned_invoices`, `scanned_invoice_items`)
 */

import type { Product } from '../types';
import {
  DEFAULT_CLOUDINARY_CLOUD_NAME,
  DEFAULT_CLOUDINARY_FOLDER,
  DEFAULT_CLOUDINARY_UPLOAD_PRESET,
  sanitizeCloudinaryFolder
} from './cloudinaryUpload';
import { EXPECTED_SUPABASE_PROJECT_REF, pushSingleProductToSupabase } from './supabaseSync';

export const PENDING_SCANNED_INVOICES_KEY = 'kadi_pending_scanned_invoices_v1';
export const PENDING_SCANNED_INVOICES_CHANGED_EVENT = 'kadi:pending-scanned-invoices-changed';
export const OFFLINE_SAVED_SUCCESS_MESSAGE =
  'تم الحفظ محليا - سيتم المزامنة عند عودة الإنترنت';

export interface ScannedInvoiceItem {
  name: string;
  barcode: string;
  qty: number;
  price: number;
  clientItemId?: string;
}

export interface ScannedInvoiceMetadata {
  supplierName?: string;
  customerName?: string;
  deliveryPerson?: string;
  invoiceNumber?: string;
  date?: string;
}

export interface ScanInvoiceEdgeResponse {
  ok: true;
  items: ScannedInvoiceItem[];
  metadata?: ScannedInvoiceMetadata;
  rawResponse?: unknown;
  model: string;
  sourceUrl: string;
}

export interface CloudinaryInvoiceUploadResult {
  secureUrl: string;
  publicId: string;
  bytes: number;
}

export interface SaveScannedInvoicePayload {
  clientInvoiceId?: string;
  imageUrl: string;
  supplierName?: string;
  customerName?: string;
  deliveryPerson?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  totalAmount: number;
  items: ScannedInvoiceItem[];
}

export interface SaveScannedInvoiceResult {
  ok: boolean;
  invoiceId?: string;
  error?: string;
  isNetworkError?: boolean;
}

export interface PendingScannedInvoiceItem extends ScannedInvoiceItem {
  clientItemId: string;
}

export interface PendingScannedInvoice {
  clientInvoiceId: string;
  imageUrl: string;
  localImageDataUrl?: string;
  supplierName?: string;
  customerName?: string;
  deliveryPerson?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  totalAmount: number;
  items: PendingScannedInvoiceItem[];
  touchedProducts?: Product[];
  createdAt: string;
  lastError?: string;
}

export interface SaveScannedInvoiceOfflinePayload extends SaveScannedInvoicePayload {
  localImageDataUrl?: string;
  touchedProducts?: Product[];
}

export interface SaveScannedInvoiceOfflineResult {
  ok: boolean;
  savedOffline: boolean;
  invoiceId?: string;
  queuedCount: number;
  message: string;
  error?: string;
}

export interface SyncPendingScannedInvoicesResult {
  syncedCount: number;
  remainingCount: number;
  errors: string[];
}

export function resolveCloudinaryInvoiceConfig(): {
  cloudName: string;
  uploadPreset: string;
  folder: string;
} {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const procEnv = typeof process !== 'undefined' && process?.env ? process.env : undefined;

  const cloudName = String(
    env?.VITE_CLOUDINARY_CLOUD_NAME ||
      procEnv?.VITE_CLOUDINARY_CLOUD_NAME ||
      DEFAULT_CLOUDINARY_CLOUD_NAME
  ).trim();

  const uploadPreset = String(
    env?.VITE_CLOUDINARY_UPLOAD_PRESET ||
      procEnv?.VITE_CLOUDINARY_UPLOAD_PRESET ||
      DEFAULT_CLOUDINARY_UPLOAD_PRESET
  ).trim();

  const baseFolder = sanitizeCloudinaryFolder(
    env?.VITE_CLOUDINARY_FOLDER ||
      procEnv?.VITE_CLOUDINARY_FOLDER ||
      DEFAULT_CLOUDINARY_FOLDER
  );

  return {
    cloudName,
    uploadPreset,
    folder: `${baseFolder}/invoices`
  };
}

export function resolveSupabaseClientConfig(): {
  url: string;
  anonKey: string;
} {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const procEnv = typeof process !== 'undefined' && process?.env ? process.env : undefined;

  const rawUrl = String(env?.VITE_SUPABASE_URL || procEnv?.VITE_SUPABASE_URL || '').trim();
  const rawAnonKey = String(
    env?.VITE_SUPABASE_ANON_KEY || procEnv?.VITE_SUPABASE_ANON_KEY || ''
  ).trim();

  const cleanUrl =
    rawUrl && /^https?:\/\//i.test(rawUrl)
      ? rawUrl.replace(/\/+$/, '')
      : `https://${EXPECTED_SUPABASE_PROJECT_REF}.supabase.co`;

  return {
    url: cleanUrl,
    anonKey: rawAnonKey
  };
}

function buildInvoiceAssetName(originalName?: string): string {
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleaned = String(originalName || 'invoice')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 32);
  return `invoice_${cleaned || 'scan'}_${stamp}.jpg`;
}

/**
 * Step 1: Uploads the enhanced invoice photo directly to Cloudinary using the unsigned preset.
 * Never calls `/api/*`, so it works reliably on static hosts (Vercel, PWA, Capacitor Android APK).
 */
export async function uploadInvoiceImageToCloudinary(
  blobOrFile: Blob | File,
  fileName?: string
): Promise<CloudinaryInvoiceUploadResult> {
  const { cloudName, uploadPreset, folder } = resolveCloudinaryInvoiceConfig();
  if (!cloudName || !uploadPreset) {
    throw new Error('إعدادات Cloudinary غير مكتملة (cloud name / upload preset).');
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
  const formData = new FormData();
  const safeName = buildInvoiceAssetName(
    fileName || (blobOrFile instanceof File ? blobOrFile.name : undefined)
  );
  formData.append('file', blobOrFile, safeName);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', folder);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
      signal: controller.signal
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new Error(
      isAbort
        ? 'انتهت مهلة رفع الصورة إلى Cloudinary. تحقق من الإنترنت وأعد المحاولة.'
        : `تعذر رفع الصورة إلى Cloudinary: ${err instanceof Error ? err.message : String(err)}`
    );
  } finally {
    clearTimeout(timer);
  }

  const rawText = await response.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error(
      `رد غير صالح من Cloudinary (HTTP ${response.status}): ${rawText.trim().slice(0, 200)}`
    );
  }

  if (!response.ok) {
    const errObj = json.error as { message?: string } | undefined;
    const msg =
      (typeof errObj?.message === 'string' && errObj.message) ||
      rawText.slice(0, 200) ||
      `HTTP ${response.status}`;
    throw new Error(`فشل رفع الصورة إلى Cloudinary: ${msg}`);
  }

  const secureUrl = typeof json.secure_url === 'string' ? json.secure_url.trim() : '';
  if (!secureUrl || !/^https:\/\/res\.cloudinary\.com\//i.test(secureUrl)) {
    throw new Error('لم يُرجع Cloudinary رابطاً آمناً صالحاً للصورة (secure_url).');
  }

  return {
    secureUrl,
    publicId: typeof json.public_id === 'string' ? json.public_id : '',
    bytes: Number(json.bytes) || blobOrFile.size
  };
}

const ITEM_ARRAY_KEYS = [
  'items',
  'products',
  'lines',
  'line_items',
  'lineItems',
  'articles',
  'rows',
  'entries',
  'goods',
  'data',
  'result',
  'results'
];

const NESTED_CONTAINER_KEYS = [
  'data',
  'result',
  'invoice',
  'parsed',
  'response',
  'output',
  'payload',
  'extracted',
  'json',
  'body',
  'content'
];

const STRING_JSON_KEYS = ['raw', 'text', 'content', 'json', 'output', 'data', 'result', 'response'];

function parseLocalizedNumber(raw: unknown, fallback = Number.NaN): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string') {
    const normalized = raw
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٬'\s\u00a0]/g, '')
      .replace(/,/g, '.')
      .replace(/[^\d.\-]/g, '');
    // Handle multiple dots (e.g. thousand separator 1.250.50 -> 1250.50)
    const parts = normalized.split('.');
    const clean =
      parts.length > 2 ? `${parts.slice(0, -1).join('')}.${parts[parts.length - 1]}` : normalized;
    const parsed = Number.parseFloat(clean);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function tryParseJsonString(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(withoutFences);
  } catch {
    const startBracket = withoutFences.indexOf('[');
    const endBracket = withoutFences.lastIndexOf(']');
    if (startBracket !== -1 && endBracket > startBracket) {
      try {
        return JSON.parse(withoutFences.slice(startBracket, endBracket + 1));
      } catch {
        // continue
      }
    }
    const startBrace = withoutFences.indexOf('{');
    const endBrace = withoutFences.lastIndexOf('}');
    if (startBrace !== -1 && endBrace > startBrace) {
      try {
        return JSON.parse(withoutFences.slice(startBrace, endBrace + 1));
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function extractItemsArray(raw: unknown, depth = 0): unknown[] {
  if (depth > 5 || raw == null) return [];

  if (typeof raw === 'string') {
    const parsed = tryParseJsonString(raw);
    return parsed !== undefined ? extractItemsArray(parsed, depth + 1) : [];
  }

  if (Array.isArray(raw)) {
    return raw;
  }

  if (typeof raw !== 'object') return [];
  const obj = raw as Record<string, unknown>;

  // Direct array properties (items, products, lines, line_items, articles, data, ...)
  for (const key of ITEM_ARRAY_KEYS) {
    const val = obj[key];
    if (Array.isArray(val) && val.length > 0) {
      return val;
    }
  }

  // Raw Gemini API envelope: { candidates: [{ content: { parts: [{ text }] } }] }
  if (Array.isArray(obj.candidates) && obj.candidates.length > 0) {
    const firstCand = obj.candidates[0] as {
      content?: { parts?: Array<{ text?: unknown }> };
    };
    const joined = (firstCand?.content?.parts ?? [])
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('\n')
      .trim();
    if (joined) {
      const parsedFromGemini = extractItemsArray(joined, depth + 1);
      if (parsedFromGemini.length > 0) return parsedFromGemini;
    }
  }

  // Nested object containers (data.items, result.products, invoice.lines, ...)
  for (const key of NESTED_CONTAINER_KEYS) {
    const val = obj[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const nested = extractItemsArray(val, depth + 1);
      if (nested.length > 0) return nested;
    }
  }

  // Stringified JSON nested in raw/text/data/result/content
  for (const key of STRING_JSON_KEYS) {
    const val = obj[key];
    if (typeof val === 'string' && (val.includes('[') || val.includes('{'))) {
      const nested = extractItemsArray(val, depth + 1);
      if (nested.length > 0) return nested;
    }
  }

  // If object is a single item directly (e.g. { name, qty, price })
  if (pickItemName(obj)) {
    return [obj];
  }

  // Fallback: return first empty array found under known keys
  for (const key of ITEM_ARRAY_KEYS) {
    if (Array.isArray(obj[key])) return obj[key] as unknown[];
  }

  return [];
}

function pickString(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const val = obj[k];
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  }
  return '';
}

function pickItemName(obj: Record<string, unknown>): string {
  const direct = pickString(obj, [
    'name',
    'productName',
    'product_name',
    'itemName',
    'item_name',
    'title',
    'label',
    'designation',
    'description',
    'article',
    'nom',
    'produit',
    'اسم_السلعة',
    'السلعة',
    'المنتوج',
    'اسم_المنتوج',
    'اسم'
  ]);
  if (direct) return direct;

  for (const nestedKey of ['product', 'item']) {
    const nested = obj[nestedKey];
    if (typeof nested === 'string' && nested.trim()) return nested.trim();
    if (nested && typeof nested === 'object') {
      const nestedName = pickString(nested as Record<string, unknown>, [
        'name',
        'title',
        'label',
        'designation'
      ]);
      if (nestedName) return nestedName;
    }
  }
  return '';
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number {
  for (const k of keys) {
    if (obj[k] === undefined || obj[k] === null || obj[k] === '') continue;
    const parsed = parseLocalizedNumber(obj[k]);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Number.NaN;
}

function extractInvoiceMetadata(raw: unknown, depth = 0): ScannedInvoiceMetadata {
  if (depth > 3 || !raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const supplierName = pickString(obj, ['supplierName', 'supplier_name', 'supplier', 'vendor', 'company', 'fournisseur']);
  const customerName = pickString(obj, ['customerName', 'customer_name', 'customer', 'client']);
  const deliveryPerson = pickString(obj, ['deliveryPerson', 'delivery_person', 'driver', 'livreur']);
  const invoiceNumber = pickString(obj, ['invoiceNumber', 'invoice_number', 'number', 'ref', 'numero']);
  const date = pickString(obj, ['date', 'invoiceDate', 'invoice_date']);

  const meta: ScannedInvoiceMetadata = {
    ...(supplierName ? { supplierName } : {}),
    ...(customerName ? { customerName } : {}),
    ...(deliveryPerson ? { deliveryPerson } : {}),
    ...(invoiceNumber ? { invoiceNumber } : {}),
    ...(date ? { date } : {})
  };

  if (Object.keys(meta).length > 0) return meta;
  for (const key of ['data', 'result', 'invoice', 'parsed']) {
    const nested = obj[key];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      const found = extractInvoiceMetadata(nested, depth + 1);
      if (Object.keys(found).length > 0) return found;
    }
  }
  return {};
}

export function sanitizeScannedItemsList(raw: unknown): ScannedInvoiceItem[] {
  const arr = extractItemsArray(raw);

  const result: ScannedInvoiceItem[] = [];
  for (const entry of arr) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const name = pickItemName(obj);
    if (!name) continue;

    const rawBarcode = pickString(obj, [
      'barcode',
      'ean',
      'code_barre',
      'codeBarre',
      'barcode_number',
      'gtin',
      'upc',
      'code',
      'sku',
      'باركود'
    ]);
    const barcode = rawBarcode
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/\D/g, '');

    const rawQty = pickNumber(obj, [
      'qty',
      'quantity',
      'qte',
      'quantite',
      'quantité',
      'count',
      'units',
      'الكمية'
    ]);
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? Number(rawQty.toFixed(3)) : 1;

    let rawPrice = pickNumber(obj, [
      'price',
      'unit_price',
      'unitPrice',
      'priceWithVAT',
      'price_with_vat',
      'priceTTC',
      'price_ttc',
      'pu',
      'pu_ttc',
      'p_u',
      'prix',
      'prix_unitaire',
      'prixUnitaire',
      'cost',
      'cost_price',
      'unitCost',
      'unit_cost',
      'السعر',
      'الثمن',
      'ثمن_الوحدة'
    ]);

    if (!Number.isFinite(rawPrice) || rawPrice < 0) {
      const lineTotal = pickNumber(obj, [
        'total',
        'line_total',
        'lineTotal',
        'subtotal',
        'sub_total',
        'amount',
        'montant',
        'المجموع'
      ]);
      if (Number.isFinite(lineTotal) && lineTotal >= 0 && qty > 0) {
        rawPrice = lineTotal / qty;
      }
    }

    const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? Number(rawPrice.toFixed(2)) : 0;

    result.push({ name, barcode, qty, price });
  }
  return result;
}

/**
 * Step 2: Sends the Cloudinary HTTPS URL to the Supabase Edge Function `scan-invoice`.
 * Gemini Vision runs exclusively inside the Edge Function using Supabase Secrets.
 */
export async function callScanInvoiceEdgeFunction(
  imageUrl: string
): Promise<ScanInvoiceEdgeResponse> {
  const cleanImageUrl = String(imageUrl || '').trim();
  if (!/^https:\/\/res\.cloudinary\.com\//i.test(cleanImageUrl)) {
    throw new Error('رابط الصورة المرسل إلى scan-invoice غير صالح (يجب أن يكون من Cloudinary).');
  }

  const { url: supabaseUrl, anonKey } = resolveSupabaseClientConfig();
  if (!anonKey) {
    throw new Error(
      'مفتاح VITE_SUPABASE_ANON_KEY غير مضبوط في إعدادات التطبيق، لذلك تعذر استدعاء الدالة scan-invoice.'
    );
  }

  const endpoint = `${supabaseUrl}/functions/v1/scan-invoice`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 65_000);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`
      },
      body: JSON.stringify({ imageUrl: cleanImageUrl }),
      signal: controller.signal
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new Error(
      isAbort
        ? 'انتهت مهلة انتظار دالة scan-invoice (أكثر من 65 ثانية). جرّب صورة أوضح أو أعد المحاولة.'
        : `تعذر الاتصال بـ Supabase Edge Function (${endpoint}): ${
            err instanceof Error ? err.message : String(err)
          }`
    );
  } finally {
    clearTimeout(timer);
  }

  const rawText = await response.text();
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const trimmed = rawText.trim();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    /^<!doctype\s+html/i.test(trimmed) ||
    /^<html[\s>]/i.test(trimmed);

  if (looksLikeHtml) {
    throw new Error(
      `الخادم أرجع صفحة HTML بدلاً من JSON (HTTP ${response.status}) من:\n${endpoint}\nأول 200 حرف:\n${trimmed.slice(0, 200)}`
    );
  }

  let data: Record<string, unknown> | unknown[] = {};
  if (trimmed) {
    try {
      data = JSON.parse(trimmed) as Record<string, unknown> | unknown[];
    } catch {
      throw new Error(
        `استجابة غير صالحة (ليست JSON) من scan-invoice (HTTP ${response.status}):\n${trimmed.slice(0, 200)}`
      );
    }
  }

  if (!response.ok) {
    const errObj = !Array.isArray(data) ? data : {};
    const msg =
      (typeof errObj.error === 'string' && errObj.error.trim()) ||
      (typeof errObj.message === 'string' && errObj.message.trim()) ||
      trimmed.slice(0, 200) ||
      `HTTP ${response.status}`;
    if (response.status === 404) {
      throw new Error(
        `الدالة scan-invoice غير منشورة بعد على Supabase (HTTP 404). نفّذ: supabase functions deploy scan-invoice\nالتفاصيل: ${msg}`
      );
    }
    throw new Error(`فشل scan-invoice (HTTP ${response.status}): ${msg}`);
  }

  if (!Array.isArray(data) && (data.success === false || data.ok === false)) {
    const msg =
      (typeof data.error === 'string' && data.error.trim()) ||
      (typeof data.message === 'string' && data.message.trim()) ||
      'scan-invoice أرجعت success: false';
    throw new Error(`فشل scan-invoice: ${msg}`);
  }

  const items = sanitizeScannedItemsList(data);
  const metadata = extractInvoiceMetadata(data);
  const model =
    !Array.isArray(data) && typeof data.model === 'string' ? data.model : 'gemini-3.5-flash-lite';

  return {
    ok: true,
    items,
    metadata,
    rawResponse: data,
    model,
    sourceUrl: cleanImageUrl
  };
}

/**
 * Step 3: Saves scanned invoice header + line items to Supabase tables:
 *   - `public.scanned_invoices`
 *   - `public.scanned_invoice_items`
 *
 * When `clientInvoiceId` / item `clientItemId` are provided, uses idempotent
 * `on_conflict=id` + `Prefer: resolution=ignore-duplicates` so retries & syncs
 * never create duplicate rows.
 */
export async function saveScannedInvoiceToSupabase(
  payload: SaveScannedInvoicePayload
): Promise<SaveScannedInvoiceResult> {
  const { url: supabaseUrl, anonKey } = resolveSupabaseClientConfig();
  if (!anonKey) {
    return {
      ok: false,
      error: 'VITE_SUPABASE_ANON_KEY غير مضبوط — تم الحفظ محلياً في POS فقط.'
    };
  }

  const useIdempotentIds = Boolean(payload.clientInvoiceId);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    Prefer: useIdempotentIds
      ? 'resolution=ignore-duplicates,return=representation'
      : 'return=representation'
  };

  try {
    const invEndpoint = useIdempotentIds
      ? `${supabaseUrl}/rest/v1/scanned_invoices?on_conflict=id`
      : `${supabaseUrl}/rest/v1/scanned_invoices`;

    const invBody: Record<string, unknown> = {
      ...(payload.clientInvoiceId ? { id: payload.clientInvoiceId } : {}),
      image_url: payload.imageUrl || '',
      supplier_name: payload.supplierName || '',
      customer_name: payload.customerName || '',
      delivery_person: payload.deliveryPerson || '',
      invoice_number: payload.invoiceNumber || '',
      invoice_date: payload.invoiceDate || '',
      total_amount: Number(Math.max(0, Number(payload.totalAmount) || 0).toFixed(2)),
      items_json: payload.items.map((it) => ({
        name: it.name,
        barcode: it.barcode,
        qty: it.qty,
        price: it.price
      }))
    };

    const invRes = await fetch(invEndpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(invBody)
    });

    const invText = await invRes.text();
    if (!invRes.ok) {
      return {
        ok: false,
        error: `تعذر الحفظ في جدول scanned_invoices (HTTP ${invRes.status}): ${invText.slice(0, 220)}`
      };
    }

    let createdInvoiceId: string | undefined;
    try {
      const parsed = JSON.parse(invText) as Array<{ id?: string }> | { id?: string };
      createdInvoiceId = Array.isArray(parsed) ? parsed[0]?.id : parsed?.id;
    } catch {
      createdInvoiceId = undefined;
    }
    if (!createdInvoiceId && payload.clientInvoiceId) {
      createdInvoiceId = payload.clientInvoiceId;
    }

    if (createdInvoiceId && payload.items.length > 0) {
      const itemsWithClientIds = payload.items.some((it) => Boolean(it.clientItemId));
      const itemRows = payload.items
        .filter((it) => it.name.trim().length > 0)
        .map((it) => ({
          ...(it.clientItemId ? { id: it.clientItemId } : {}),
          invoice_id: createdInvoiceId,
          name: it.name.trim(),
          barcode: it.barcode.trim(),
          qty: Math.max(0.001, Number(it.qty) || 1),
          price: Math.max(0, Number(it.price) || 0)
        }));

      if (itemRows.length > 0) {
        const itemsEndpoint = itemsWithClientIds
          ? `${supabaseUrl}/rest/v1/scanned_invoice_items?on_conflict=id`
          : `${supabaseUrl}/rest/v1/scanned_invoice_items`;
        const itemsRes = await fetch(itemsEndpoint, {
          method: 'POST',
          headers: {
            ...headers,
            Prefer: itemsWithClientIds
              ? 'resolution=ignore-duplicates,return=minimal'
              : 'return=minimal'
          },
          body: JSON.stringify(itemRows)
        });
        if (!itemsRes.ok) {
          const itemsErr = await itemsRes.text();
          return {
            ok: false,
            invoiceId: createdInvoiceId,
            error: `تم حفظ الفاتورة لكن تعذر حفظ الأسطر في scanned_invoice_items (HTTP ${itemsRes.status}): ${itemsErr.slice(0, 200)}`
          };
        }
      }
    }

    return { ok: true, invoiceId: createdInvoiceId };
  } catch (err) {
    return {
      ok: false,
      isNetworkError: true,
      error: `تعذر الاتصال بـ Supabase لحفظ الفاتورة: ${
        err instanceof Error ? err.message : String(err)
      }`
    };
  }
}

// ============================================================================
// Offline Mode Queue + Auto Sync (`scanned_invoices` + `scanned_invoice_items` + `kadi_products`)
// ============================================================================

export function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function isNetworkOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

export function formatUnsyncedInvoicesBadge(count: number): string {
  const safe = Math.max(0, Math.floor(Number(count) || 0));
  if (safe <= 0) return '';
  if (safe === 1) return 'غير متزامن - 1 فاتورة';
  return `غير متزامن - ${safe} فواتير`;
}

function notifyPendingScannedInvoicesChanged(count: number): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(
      new CustomEvent(PENDING_SCANNED_INVOICES_CHANGED_EVENT, { detail: { count } })
    );
  } catch {
    // ignore
  }
}

export function loadPendingScannedInvoices(): PendingScannedInvoice[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PENDING_SCANNED_INVOICES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is PendingScannedInvoice =>
        Boolean(entry && typeof entry === 'object' && typeof entry.clientInvoiceId === 'string')
    );
  } catch {
    return [];
  }
}

export function savePendingScannedInvoices(list: PendingScannedInvoice[]): PendingScannedInvoice[] {
  const dedupedMap = new Map<string, PendingScannedInvoice>();
  for (const entry of list) {
    if (!entry?.clientInvoiceId) continue;
    dedupedMap.set(entry.clientInvoiceId, entry);
  }
  const clean = Array.from(dedupedMap.values());

  try {
    if (typeof localStorage !== 'undefined') {
      if (clean.length === 0) {
        localStorage.removeItem(PENDING_SCANNED_INVOICES_KEY);
      } else {
        try {
          localStorage.setItem(PENDING_SCANNED_INVOICES_KEY, JSON.stringify(clean));
        } catch {
          // Quota fallback: drop heavy inline DataURLs while keeping all invoice metadata, items, and products
          const slim = clean.map((entry) => ({
            ...entry,
            localImageDataUrl: undefined
          }));
          localStorage.setItem(PENDING_SCANNED_INVOICES_KEY, JSON.stringify(slim));
        }
      }
    }
  } catch {
    // ignore storage quota errors
  }

  notifyPendingScannedInvoicesChanged(clean.length);
  return clean;
}

export function getPendingScannedInvoicesCount(): number {
  return loadPendingScannedInvoices().length;
}

export function enqueuePendingScannedInvoice(
  entry: PendingScannedInvoice
): PendingScannedInvoice[] {
  const current = loadPendingScannedInvoices();
  const existingIdx = current.findIndex(
    (item) => item.clientInvoiceId === entry.clientInvoiceId
  );
  if (existingIdx !== -1) {
    const next = [...current];
    next[existingIdx] = entry;
    return savePendingScannedInvoices(next);
  }
  return savePendingScannedInvoices([...current, entry]);
}

export function removePendingScannedInvoice(clientInvoiceId: string): PendingScannedInvoice[] {
  const current = loadPendingScannedInvoices();
  const next = current.filter((item) => item.clientInvoiceId !== clientInvoiceId);
  return savePendingScannedInvoices(next);
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64Body] = dataUrl.split(',');
  const mimeMatch = header?.match(/^data:([^;]+);base64/i);
  const mimeType = mimeMatch?.[1] || 'image/jpeg';
  const raw = atob(base64Body || '');
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    bytes[i] = raw.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function dedupeTouchedProducts(products: Product[] | undefined): Product[] {
  if (!Array.isArray(products) || products.length === 0) return [];
  const map = new Map<string, Product>();
  for (const prod of products) {
    if (!prod?.id) continue;
    map.set(prod.id, { ...prod });
  }
  return Array.from(map.values());
}

/**
 * Saves the scanned invoice online to Supabase when connected, OR queues it locally
 * in `localStorage` when offline (or if a network error occurs), returning the required
 * Arabic offline confirmation message without losing data or creating duplicates.
 */
export async function saveScannedInvoiceWithOfflineSupport(
  payload: SaveScannedInvoiceOfflinePayload
): Promise<SaveScannedInvoiceOfflineResult> {
  const clientInvoiceId = payload.clientInvoiceId || generateUuidV4();
  const normalizedItems: PendingScannedInvoiceItem[] = payload.items
    .filter((it) => it.name.trim().length > 0)
    .map((it) => ({
      name: it.name.trim(),
      barcode: it.barcode.trim(),
      qty: Math.max(0.001, Number(it.qty) || 1),
      price: Math.max(0, Number(it.price) || 0),
      clientItemId: it.clientItemId || generateUuidV4()
    }));

  const touchedProducts = dedupeTouchedProducts(payload.touchedProducts);

  const queueLocally = (lastError?: string): SaveScannedInvoiceOfflineResult => {
    const queued = enqueuePendingScannedInvoice({
      clientInvoiceId,
      imageUrl: payload.imageUrl || '',
      localImageDataUrl: !payload.imageUrl ? payload.localImageDataUrl : undefined,
      supplierName: payload.supplierName || '',
      customerName: payload.customerName || '',
      deliveryPerson: payload.deliveryPerson || '',
      invoiceNumber: payload.invoiceNumber || '',
      invoiceDate: payload.invoiceDate || '',
      totalAmount: Number(Math.max(0, Number(payload.totalAmount) || 0).toFixed(2)),
      items: normalizedItems,
      ...(touchedProducts.length > 0 ? { touchedProducts } : {}),
      createdAt: new Date().toISOString(),
      ...(lastError ? { lastError } : {})
    });

    return {
      ok: true,
      savedOffline: true,
      invoiceId: clientInvoiceId,
      queuedCount: queued.length,
      message: OFFLINE_SAVED_SUCCESS_MESSAGE,
      ...(lastError ? { error: lastError } : {})
    };
  };

  if (!isNetworkOnline()) {
    return queueLocally();
  }

  // If image was enhanced offline and not yet uploaded to Cloudinary, defer upload + sync cleanly
  if (!payload.imageUrl && payload.localImageDataUrl) {
    try {
      const cloudRes = await uploadInvoiceImageToCloudinary(
        dataUrlToBlob(payload.localImageDataUrl),
        `${payload.invoiceNumber || 'offline-invoice'}.jpg`
      );
      payload = { ...payload, imageUrl: cloudRes.secureUrl };
    } catch {
      return queueLocally();
    }
  }

  const supabaseRes = await saveScannedInvoiceToSupabase({
    clientInvoiceId,
    imageUrl: payload.imageUrl,
    supplierName: payload.supplierName,
    customerName: payload.customerName,
    deliveryPerson: payload.deliveryPerson,
    invoiceNumber: payload.invoiceNumber,
    invoiceDate: payload.invoiceDate,
    totalAmount: payload.totalAmount,
    items: normalizedItems
  });

  if (supabaseRes.ok) {
    return {
      ok: true,
      savedOffline: false,
      invoiceId: supabaseRes.invoiceId || clientInvoiceId,
      queuedCount: getPendingScannedInvoicesCount(),
      message: 'تم حفظ الفاتورة والمنتوجات في جدول Supabase بنجاح.'
    };
  }

  if (supabaseRes.isNetworkError || !isNetworkOnline()) {
    return queueLocally(supabaseRes.error);
  }

  return {
    ok: false,
    savedOffline: false,
    invoiceId: supabaseRes.invoiceId || clientInvoiceId,
    queuedCount: getPendingScannedInvoicesCount(),
    message: supabaseRes.error || 'تعذر الحفظ في Supabase.',
    error: supabaseRes.error
  };
}

let activeScannedInvoiceSyncPromise: Promise<SyncPendingScannedInvoicesResult> | null = null;

/**
 * Automatically syncs all queued offline invoices to Supabase:
 *   1. Uploads deferred local invoice photo (if any) to Cloudinary
 *   2. Upserts idempotently into `scanned_invoices` + `scanned_invoice_items` (on_conflict=id)
 *   3. Pushes touched stock products into Supabase `kadi_products` without duplicating
 *
 * Protected by a single-flight lock so concurrent `online` events / mounts never double-sync.
 */
export async function syncPendingScannedInvoices(options?: {
  getLatestProducts?: () => Product[];
  pushProduct?: (product: Product) => Promise<{ cloudSynced?: boolean; error?: string }>;
}): Promise<SyncPendingScannedInvoicesResult> {
  if (activeScannedInvoiceSyncPromise) {
    return activeScannedInvoiceSyncPromise;
  }

  const run = async (): Promise<SyncPendingScannedInvoicesResult> => {
    const initialQueue = loadPendingScannedInvoices();
    if (initialQueue.length === 0) {
      return { syncedCount: 0, remainingCount: 0, errors: [] };
    }
    if (!isNetworkOnline()) {
      return { syncedCount: 0, remainingCount: initialQueue.length, errors: [] };
    }

    const pushProd = options?.pushProduct ?? pushSingleProductToSupabase;
    let syncedCount = 0;
    const errors: string[] = [];

    for (const entry of initialQueue) {
      if (!isNetworkOnline()) break;

      let resolvedImageUrl = entry.imageUrl || '';
      if (!resolvedImageUrl && entry.localImageDataUrl) {
        try {
          const uploadRes = await uploadInvoiceImageToCloudinary(
            dataUrlToBlob(entry.localImageDataUrl),
            `${entry.invoiceNumber || 'offline-invoice'}.jpg`
          );
          resolvedImageUrl = uploadRes.secureUrl;
          enqueuePendingScannedInvoice({
            ...entry,
            imageUrl: resolvedImageUrl,
            localImageDataUrl: undefined
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (!isNetworkOnline() || /تعذر رفع الصورة|انتهت مهلة/i.test(msg)) {
            errors.push(msg);
            continue;
          }
        }
      }

      const invRes = await saveScannedInvoiceToSupabase({
        clientInvoiceId: entry.clientInvoiceId,
        imageUrl: resolvedImageUrl,
        supplierName: entry.supplierName,
        customerName: entry.customerName,
        deliveryPerson: entry.deliveryPerson,
        invoiceNumber: entry.invoiceNumber,
        invoiceDate: entry.invoiceDate,
        totalAmount: entry.totalAmount,
        items: entry.items
      });

      if (!invRes.ok) {
        const msg = invRes.error || 'فشل مزامنة الفاتورة المعلقة.';
        errors.push(msg);
        enqueuePendingScannedInvoice({ ...entry, lastError: msg });
        continue;
      }

      // Sync touched products idempotently (upsert by id in Supabase `kadi_products`)
      const latestProducts = options?.getLatestProducts?.() ?? [];
      const latestById = new Map<string, Product>(latestProducts.map((p) => [p.id, p]));
      const productsToPush = dedupeTouchedProducts(entry.touchedProducts);
      let productSyncError: string | undefined;

      for (const prod of productsToPush) {
        const fresh = latestById.get(prod.id) || prod;
        try {
          const prodRes = await pushProd(fresh);
          if (prodRes && prodRes.cloudSynced === false && prodRes.error) {
            productSyncError = prodRes.error;
          }
        } catch (err) {
          productSyncError = err instanceof Error ? err.message : String(err);
        }
      }

      if (productSyncError && !isNetworkOnline()) {
        errors.push(productSyncError);
        enqueuePendingScannedInvoice({ ...entry, lastError: productSyncError });
        continue;
      }

      removePendingScannedInvoice(entry.clientInvoiceId);
      syncedCount += 1;
    }

    return {
      syncedCount,
      remainingCount: getPendingScannedInvoicesCount(),
      errors
    };
  };

  activeScannedInvoiceSyncPromise = run().finally(() => {
    activeScannedInvoiceSyncPromise = null;
  });

  return activeScannedInvoiceSyncPromise;
}

