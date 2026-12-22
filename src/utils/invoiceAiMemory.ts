import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { Product, SupplierInvoice, SupplierProfile, UnitType } from '../types';
import { safeLocalStorageGet, safeLocalStorageSet } from './storage';

export const INVOICE_AI_MEMORY_COLLECTION = 'invoice_ai_memory';
export const INVOICE_AI_MEMORY_LOCAL_KEY = 'kadi_pos_invoice_ai_memory_v1';
export const DEFAULT_SELL_MULTIPLIER = 1.5;

// Strict volumetric bounds synced with firebase-blueprint.json & firestore.rules
export const MAX_AI_ALIASES = 250;
export const MAX_AI_SUPPLIERS = 120;
export const MAX_AI_PRICE_HISTORY = 300;
export const MAX_SUPPLIER_ALIAS_TAGS = 12;

export interface ProductCorrectionRule {
  rawKey: string;
  rawLabel: string;
  targetProductId?: string;
  preferredName: string;
  barcode?: string;
  unitType?: UnitType;
  lastCorrectedBuyPrice?: number;
  count: number;
  updatedAt: number;
}

export interface LearnedSupplierMemory {
  key: string;
  name: string;
  aliases: string[];
  ice?: string;
  phone?: string;
  address?: string;
  city?: string;
  updatedAt: number;
}

export interface SupplierPriceRecord {
  key: string;
  supplierKey: string;
  supplierName: string;
  productKey: string;
  productName: string;
  lastBuyPrice: number;
  prevBuyPrice?: number;
  minBuyPrice: number;
  maxBuyPrice: number;
  updatedAt: number;
}

export interface InvoiceAiMemoryState {
  version: number;
  sellMultiplier: number;
  aliases: ProductCorrectionRule[];
  suppliers: LearnedSupplierMemory[];
  priceHistory: SupplierPriceRecord[];
  updatedAtMs: number;
}

export function createEmptyInvoiceAiMemory(): InvoiceAiMemoryState {
  return {
    version: 1,
    sellMultiplier: DEFAULT_SELL_MULTIPLIER,
    aliases: [],
    suppliers: [],
    priceHistory: [],
    updatedAtMs: Date.now()
  };
}

export function sanitizeSellMultiplier(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1.01 || num > 10) {
    return DEFAULT_SELL_MULTIPLIER;
  }
  return Number(num.toFixed(2));
}

export function normalizeInvoiceToken(input: string | undefined | null): string {
  return String(input || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clampStr(val: string | undefined | null, maxLen: number): string {
  return String(val || '').trim().slice(0, maxLen);
}

function normalizePhoneDigits(phone: string | undefined | null): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.length >= 9) return digits.slice(-9);
  return digits;
}

function buildSupplierKey(name: string, ice?: string, phone?: string): string {
  const cleanIce = String(ice || '').replace(/[^0-9]/g, '').slice(0, 15);
  if (cleanIce.length >= 8) return `ice_${cleanIce}`;
  const normName = normalizeInvoiceToken(name);
  if (normName) return `name_${normName.slice(0, 72)}`;
  const cleanPhone = normalizePhoneDigits(phone);
  if (cleanPhone) return `tel_${cleanPhone}`;
  return '';
}

function buildPriceHistoryKey(supplierKey: string, productKey: string): string {
  return `${supplierKey.slice(0, 60)}__${productKey.slice(0, 60)}`;
}

export function normalizeAiMemoryState(raw: unknown): InvoiceAiMemoryState {
  const base = createEmptyInvoiceAiMemory();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const rawAliases = Array.isArray(obj.aliases) ? obj.aliases : [];
  const aliases: ProductCorrectionRule[] = [];
  const seenAliasKeys = new Set<string>();
  for (const item of rawAliases) {
    if (!item || typeof item !== 'object') continue;
    const it = item as Record<string, unknown>;
    const rawLabel = clampStr(String(it.rawLabel || ''), 160);
    const rawKey = normalizeInvoiceToken(String(it.rawKey || rawLabel)).slice(0, 140);
    const preferredName = clampStr(String(it.preferredName || ''), 160);
    if (!rawKey || !preferredName || seenAliasKeys.has(rawKey)) continue;
    seenAliasKeys.add(rawKey);
    const unitRaw = String(it.unitType || '');
    const unitType: UnitType | undefined =
      unitRaw === 'piece' || unitRaw === 'kg' || unitRaw === 'gram' || unitRaw === 'liter' || unitRaw === 'box'
        ? unitRaw
        : undefined;
    aliases.push({
      rawKey,
      rawLabel: rawLabel || preferredName,
      ...(typeof it.targetProductId === 'string' && it.targetProductId.trim()
        ? { targetProductId: clampStr(it.targetProductId, 128) }
        : {}),
      preferredName,
      ...(typeof it.barcode === 'string' && it.barcode.trim()
        ? { barcode: clampStr(it.barcode, 64) }
        : {}),
      ...(unitType ? { unitType } : {}),
      ...(typeof it.lastCorrectedBuyPrice === 'number' &&
      Number.isFinite(it.lastCorrectedBuyPrice) &&
      it.lastCorrectedBuyPrice > 0
        ? { lastCorrectedBuyPrice: Number(it.lastCorrectedBuyPrice.toFixed(2)) }
        : {}),
      count: Math.max(1, Math.round(Number(it.count) || 1)),
      updatedAt: Number(it.updatedAt) || Date.now()
    });
    if (aliases.length >= MAX_AI_ALIASES) break;
  }

  const rawSuppliers = Array.isArray(obj.suppliers) ? obj.suppliers : [];
  const suppliers: LearnedSupplierMemory[] = [];
  const seenSupplierKeys = new Set<string>();
  for (const item of rawSuppliers) {
    if (!item || typeof item !== 'object') continue;
    const it = item as Record<string, unknown>;
    const name = clampStr(String(it.name || ''), 160);
    const key = clampStr(String(it.key || buildSupplierKey(name, String(it.ice || ''), String(it.phone || ''))), 120);
    if (!key || !name || seenSupplierKeys.has(key)) continue;
    seenSupplierKeys.add(key);
    const rawSupAliases = Array.isArray(it.aliases) ? it.aliases : [];
    const supAliases = Array.from(
      new Set(
        rawSupAliases
          .map((a) => clampStr(String(a || ''), 120))
          .filter(Boolean)
      )
    ).slice(0, MAX_SUPPLIER_ALIAS_TAGS);
    suppliers.push({
      key,
      name,
      aliases: supAliases,
      ...(typeof it.ice === 'string' && it.ice.trim()
        ? { ice: clampStr(it.ice.replace(/[^0-9]/g, ''), 20) }
        : {}),
      ...(typeof it.phone === 'string' && it.phone.trim()
        ? { phone: clampStr(it.phone, 40) }
        : {}),
      ...(typeof it.address === 'string' && it.address.trim()
        ? { address: clampStr(it.address, 220) }
        : {}),
      ...(typeof it.city === 'string' && it.city.trim()
        ? { city: clampStr(it.city, 80) }
        : {}),
      updatedAt: Number(it.updatedAt) || Date.now()
    });
    if (suppliers.length >= MAX_AI_SUPPLIERS) break;
  }

  const rawHistory = Array.isArray(obj.priceHistory) ? obj.priceHistory : [];
  const priceHistory: SupplierPriceRecord[] = [];
  const seenPriceKeys = new Set<string>();
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const it = item as Record<string, unknown>;
    const supplierKey = clampStr(String(it.supplierKey || ''), 80);
    const supplierName = clampStr(String(it.supplierName || ''), 160);
    const productKey = clampStr(String(it.productKey || ''), 80);
    const productName = clampStr(String(it.productName || ''), 160);
    const lastBuyPrice = Number(it.lastBuyPrice);
    if (!supplierKey || !productKey || !productName || !Number.isFinite(lastBuyPrice) || lastBuyPrice <= 0) {
      continue;
    }
    const key = clampStr(String(it.key || buildPriceHistoryKey(supplierKey, productKey)), 140);
    if (seenPriceKeys.has(key)) continue;
    seenPriceKeys.add(key);
    const minBuyPrice = Number(it.minBuyPrice);
    const maxBuyPrice = Number(it.maxBuyPrice);
    const prevBuyPrice = Number(it.prevBuyPrice);
    priceHistory.push({
      key,
      supplierKey,
      supplierName: supplierName || supplierKey,
      productKey,
      productName,
      lastBuyPrice: Number(lastBuyPrice.toFixed(2)),
      ...(Number.isFinite(prevBuyPrice) && prevBuyPrice > 0
        ? { prevBuyPrice: Number(prevBuyPrice.toFixed(2)) }
        : {}),
      minBuyPrice:
        Number.isFinite(minBuyPrice) && minBuyPrice > 0
          ? Number(minBuyPrice.toFixed(2))
          : Number(lastBuyPrice.toFixed(2)),
      maxBuyPrice:
        Number.isFinite(maxBuyPrice) && maxBuyPrice > 0
          ? Number(maxBuyPrice.toFixed(2))
          : Number(lastBuyPrice.toFixed(2)),
      updatedAt: Number(it.updatedAt) || Date.now()
    });
    if (priceHistory.length >= MAX_AI_PRICE_HISTORY) break;
  }

  return {
    version: 1,
    sellMultiplier: sanitizeSellMultiplier(obj.sellMultiplier),
    aliases,
    suppliers,
    priceHistory,
    updatedAtMs: Number(obj.updatedAtMs) || Date.now()
  };
}

export function loadInvoiceAiMemoryLocal(): InvoiceAiMemoryState {
  try {
    const raw = safeLocalStorageGet(INVOICE_AI_MEMORY_LOCAL_KEY, '');
    if (!raw) return createEmptyInvoiceAiMemory();
    return normalizeAiMemoryState(JSON.parse(raw));
  } catch {
    return createEmptyInvoiceAiMemory();
  }
}

export function saveInvoiceAiMemoryLocal(memory: InvoiceAiMemoryState): InvoiceAiMemoryState {
  const clean = normalizeAiMemoryState(memory);
  safeLocalStorageSet(INVOICE_AI_MEMORY_LOCAL_KEY, JSON.stringify(clean));
  return clean;
}

export async function loadInvoiceAiMemoryFromFirestore(
  uid?: string | null
): Promise<InvoiceAiMemoryState | null> {
  const targetUid = uid || auth.currentUser?.uid;
  if (!targetUid || !auth.currentUser?.emailVerified) return null;
  const path = `${INVOICE_AI_MEMORY_COLLECTION}/${targetUid}`;
  try {
    const snap = await getDoc(doc(db, INVOICE_AI_MEMORY_COLLECTION, targetUid));
    if (!snap.exists()) return null;
    return normalizeAiMemoryState(snap.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveInvoiceAiMemoryToFirestore(
  memory: InvoiceAiMemoryState,
  uid?: string | null
): Promise<void> {
  const currentUser = auth.currentUser;
  const targetUid = uid || currentUser?.uid;
  if (!targetUid || !currentUser?.emailVerified) return;

  const clean = normalizeAiMemoryState(memory);
  const path = `${INVOICE_AI_MEMORY_COLLECTION}/${targetUid}`;
  const ref = doc(db, INVOICE_AI_MEMORY_COLLECTION, targetUid);

  try {
    const existing = await getDoc(ref);
    const createdAtVal =
      existing.exists() && existing.data()?.createdAt ? existing.data().createdAt : serverTimestamp();

    await setDoc(ref, {
      ownerUid: targetUid,
      sellMultiplier: clean.sellMultiplier,
      aliases: clean.aliases,
      suppliers: clean.suppliers,
      priceHistory: clean.priceHistory,
      updatedAtMs: clean.updatedAtMs,
      createdAt: createdAtVal,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function mergeInvoiceAiMemories(
  localMem: InvoiceAiMemoryState,
  cloudMem: InvoiceAiMemoryState | null
): InvoiceAiMemoryState {
  if (!cloudMem) return normalizeAiMemoryState(localMem);

  const aliasMap = new Map<string, ProductCorrectionRule>();
  for (const r of [...cloudMem.aliases, ...localMem.aliases]) {
    const prev = aliasMap.get(r.rawKey);
    if (!prev || r.updatedAt >= prev.updatedAt) {
      aliasMap.set(r.rawKey, r);
    }
  }

  const supMap = new Map<string, LearnedSupplierMemory>();
  for (const s of [...cloudMem.suppliers, ...localMem.suppliers]) {
    const prev = supMap.get(s.key);
    if (!prev || s.updatedAt >= prev.updatedAt) {
      supMap.set(s.key, {
        ...(prev || {}),
        ...s,
        aliases: Array.from(new Set([...(prev?.aliases || []), ...(s.aliases || [])])).slice(
          0,
          MAX_SUPPLIER_ALIAS_TAGS
        )
      });
    }
  }

  const histMap = new Map<string, SupplierPriceRecord>();
  for (const h of [...cloudMem.priceHistory, ...localMem.priceHistory]) {
    const prev = histMap.get(h.key);
    if (!prev || h.updatedAt >= prev.updatedAt) {
      histMap.set(h.key, h);
    }
  }

  return normalizeAiMemoryState({
    version: 1,
    sellMultiplier:
      localMem.updatedAtMs >= cloudMem.updatedAtMs
        ? localMem.sellMultiplier
        : cloudMem.sellMultiplier,
    aliases: Array.from(aliasMap.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_AI_ALIASES),
    suppliers: Array.from(supMap.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_AI_SUPPLIERS),
    priceHistory: Array.from(histMap.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_AI_PRICE_HISTORY),
    updatedAtMs: Math.max(localMem.updatedAtMs, cloudMem.updatedAtMs)
  });
}

// =========================================================================
// 1. PRODUCT LEARNING & PREFERRED NAME RESOLUTION
// =========================================================================

export interface LearnedProductMatch {
  product?: Product;
  preferredName: string;
  unitType?: UnitType;
  rule?: ProductCorrectionRule;
  matchedBy: 'learned_barcode' | 'learned_alias_exact' | 'learned_alias_fuzzy';
}

export function matchLearnedProductCorrection(
  rawName: string,
  barcode: string | undefined,
  memory: InvoiceAiMemoryState,
  products: Product[]
): LearnedProductMatch | null {
  const cleanBarcode = String(barcode || '').replace(/[^0-9A-Za-z-]/g, '').trim();
  const normRaw = normalizeInvoiceToken(rawName);

  if (cleanBarcode.length >= 4) {
    const byBarcodeRule = memory.aliases.find(
      (r) => r.barcode && (r.barcode === cleanBarcode || r.barcode.endsWith(cleanBarcode))
    );
    if (byBarcodeRule) {
      const targetProd = byBarcodeRule.targetProductId
        ? products.find((p) => p.id === byBarcodeRule.targetProductId)
        : products.find(
            (p) => normalizeInvoiceToken(p.name) === normalizeInvoiceToken(byBarcodeRule.preferredName)
          );
      return {
        product: targetProd,
        preferredName: targetProd?.name || byBarcodeRule.preferredName,
        unitType: targetProd?.unitType || byBarcodeRule.unitType,
        rule: byBarcodeRule,
        matchedBy: 'learned_barcode'
      };
    }
  }

  if (!normRaw) return null;

  // Exact normalized alias match (highest priority)
  const exactRule = memory.aliases.find((r) => r.rawKey === normRaw);
  if (exactRule) {
    const targetProd = exactRule.targetProductId
      ? products.find((p) => p.id === exactRule.targetProductId)
      : products.find(
          (p) => normalizeInvoiceToken(p.name) === normalizeInvoiceToken(exactRule.preferredName)
        );
    return {
      product: targetProd,
      preferredName: targetProd?.name || exactRule.preferredName,
      unitType: targetProd?.unitType || exactRule.unitType,
      rule: exactRule,
      matchedBy: 'learned_alias_exact'
    };
  }

  // Fuzzy containment / shared token overlap on previously learned invoice phrasing
  const tokens = normRaw.split(' ').filter((t) => t.length >= 2);
  let bestRule: ProductCorrectionRule | undefined;
  let bestScore = 0;

  for (const r of memory.aliases) {
    if (!r.rawKey) continue;
    if (
      (r.rawKey.length >= 4 && normRaw.includes(r.rawKey)) ||
      (normRaw.length >= 4 && r.rawKey.includes(normRaw))
    ) {
      const overlapLen = Math.min(r.rawKey.length, normRaw.length);
      if (overlapLen > bestScore) {
        bestScore = overlapLen;
        bestRule = r;
      }
      continue;
    }

    if (tokens.length >= 2) {
      const rTokens = r.rawKey.split(' ').filter((t) => t.length >= 2);
      const common = tokens.filter((t) => rTokens.includes(t)).length;
      if (common >= 2 && common * 10 + r.count > bestScore) {
        bestScore = common * 10 + r.count;
        bestRule = r;
      }
    }
  }

  if (bestRule) {
    const targetProd = bestRule.targetProductId
      ? products.find((p) => p.id === bestRule.targetProductId)
      : products.find(
          (p) => normalizeInvoiceToken(p.name) === normalizeInvoiceToken(bestRule.preferredName)
        );
    return {
      product: targetProd,
      preferredName: targetProd?.name || bestRule.preferredName,
      unitType: targetProd?.unitType || bestRule.unitType,
      rule: bestRule,
      matchedBy: 'learned_alias_fuzzy'
    };
  }

  return null;
}

export function recordProductCorrection(
  memory: InvoiceAiMemoryState,
  params: {
    rawInvoiceName: string;
    preferredName: string;
    targetProductId?: string;
    barcode?: string;
    unitType?: UnitType;
    correctedBuyPrice?: number;
  }
): InvoiceAiMemoryState {
  const rawLabel = clampStr(params.rawInvoiceName || params.preferredName, 160);
  const preferredName = clampStr(params.preferredName, 160);
  const rawKey = normalizeInvoiceToken(rawLabel).slice(0, 140);
  if (!rawKey || !preferredName) return memory;

  const now = Date.now();
  const nextAliases = [...memory.aliases];
  const existingIdx = nextAliases.findIndex((r) => r.rawKey === rawKey);

  const updatedRule: ProductCorrectionRule = {
    rawKey,
    rawLabel,
    ...(params.targetProductId ? { targetProductId: params.targetProductId } : {}),
    preferredName,
    ...(params.barcode?.trim() ? { barcode: params.barcode.trim().slice(0, 64) } : {}),
    ...(params.unitType ? { unitType: params.unitType } : {}),
    ...(params.correctedBuyPrice && params.correctedBuyPrice > 0
      ? { lastCorrectedBuyPrice: Number(params.correctedBuyPrice.toFixed(2)) }
      : {}),
    count: existingIdx >= 0 ? nextAliases[existingIdx].count + 1 : 1,
    updatedAt: now
  };

  if (existingIdx >= 0) {
    nextAliases[existingIdx] = updatedRule;
  } else {
    nextAliases.unshift(updatedRule);
  }

  // Also record preferredName itself if user renamed rawInvoiceName
  const prefKey = normalizeInvoiceToken(preferredName).slice(0, 140);
  if (prefKey && prefKey !== rawKey && params.targetProductId) {
    const prefIdx = nextAliases.findIndex((r) => r.rawKey === prefKey);
    if (prefIdx === -1) {
      nextAliases.push({
        rawKey: prefKey,
        rawLabel: preferredName,
        targetProductId: params.targetProductId,
        preferredName,
        ...(params.unitType ? { unitType: params.unitType } : {}),
        count: 1,
        updatedAt: now
      });
    }
  }

  return normalizeAiMemoryState({
    ...memory,
    aliases: nextAliases.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_AI_ALIASES),
    updatedAtMs: now
  });
}

// =========================================================================
// 2. SUPPLIER AUTO-RECOGNITION & FULL METADATA MERGE
// =========================================================================

export interface RecognizedSupplierMatch {
  recognized: boolean;
  source: 'memory' | 'directory' | 'history' | 'none';
  name: string;
  ice: string;
  phone: string;
  address: string;
  city: string;
  matchedBy?: 'ice' | 'phone' | 'name' | 'alias';
}

export function recognizeSupplier(
  extracted: {
    name?: string;
    ice?: string;
    phone?: string;
    address?: string;
    city?: string;
  },
  suppliers: SupplierProfile[],
  supplierInvoices: SupplierInvoice[],
  memory: InvoiceAiMemoryState
): RecognizedSupplierMatch {
  const cleanIce = String(extracted.ice || '').replace(/[^0-9]/g, '').slice(0, 15);
  const cleanPhone = normalizePhoneDigits(extracted.phone);
  const normName = normalizeInvoiceToken(extracted.name);

  // Build candidate profiles from learned memory -> directory -> historical invoices
  let matchedMem: LearnedSupplierMemory | undefined;
  let matchedBy: RecognizedSupplierMatch['matchedBy'];

  if (cleanIce.length >= 8) {
    matchedMem = memory.suppliers.find((s) => s.ice === cleanIce);
    if (matchedMem) matchedBy = 'ice';
  }
  if (!matchedMem && cleanPhone.length >= 8) {
    matchedMem = memory.suppliers.find((s) => normalizePhoneDigits(s.phone) === cleanPhone);
    if (matchedMem) matchedBy = 'phone';
  }
  if (!matchedMem && normName) {
    matchedMem = memory.suppliers.find((s) => normalizeInvoiceToken(s.name) === normName);
    if (matchedMem) matchedBy = 'name';
  }
  if (!matchedMem && normName) {
    matchedMem = memory.suppliers.find((s) =>
      s.aliases.some((al) => {
        const na = normalizeInvoiceToken(al);
        return na && (na === normName || (na.length >= 4 && (normName.includes(na) || na.includes(normName))));
      })
    );
    if (matchedMem) matchedBy = 'alias';
  }

  // Also check POS supplier directory
  let matchedDir: SupplierProfile | undefined;
  if (cleanIce.length >= 8) {
    matchedDir = suppliers.find((s) => (s.ice || '').replace(/[^0-9]/g, '') === cleanIce);
    if (matchedDir && !matchedBy) matchedBy = 'ice';
  }
  if (!matchedDir && cleanPhone.length >= 8) {
    matchedDir = suppliers.find((s) => normalizePhoneDigits(s.phone) === cleanPhone);
    if (matchedDir && !matchedBy) matchedBy = 'phone';
  }
  const targetNameToSearch = normalizeInvoiceToken(matchedMem?.name || extracted.name);
  if (!matchedDir && targetNameToSearch) {
    matchedDir = suppliers.find((s) => {
      const sn = normalizeInvoiceToken(s.name);
      return sn === targetNameToSearch || (sn.length >= 4 && (targetNameToSearch.includes(sn) || sn.includes(targetNameToSearch)));
    });
    if (matchedDir && !matchedBy) matchedBy = 'name';
  }

  // Check historical supplier invoices for extra phone/ice/address/city details
  let matchedHistInv: SupplierInvoice | undefined;
  if (cleanIce.length >= 8) {
    matchedHistInv = supplierInvoices.find(
      (inv) => (inv.supplierIce || '').replace(/[^0-9]/g, '') === cleanIce
    );
  }
  if (!matchedHistInv && targetNameToSearch) {
    matchedHistInv = supplierInvoices.find(
      (inv) => normalizeInvoiceToken(inv.supplierName) === targetNameToSearch
    );
  }

  if (!matchedMem && !matchedDir && !matchedHistInv) {
    return {
      recognized: false,
      source: 'none',
      name: String(extracted.name || '').trim(),
      ice: cleanIce,
      phone: String(extracted.phone || '').trim(),
      address: String(extracted.address || '').trim(),
      city: String(extracted.city || '').trim()
    };
  }

  return {
    recognized: true,
    source: matchedMem ? 'memory' : matchedDir ? 'directory' : 'history',
    name:
      matchedMem?.name ||
      matchedDir?.name ||
      matchedHistInv?.supplierName ||
      String(extracted.name || '').trim(),
    ice:
      cleanIce ||
      matchedMem?.ice ||
      (matchedDir?.ice || '').replace(/[^0-9]/g, '') ||
      (matchedHistInv?.supplierIce || '').replace(/[^0-9]/g, ''),
    phone:
      String(extracted.phone || '').trim() ||
      matchedMem?.phone ||
      matchedDir?.phone ||
      matchedHistInv?.supplierPhone ||
      '',
    address:
      String(extracted.address || '').trim() ||
      matchedMem?.address ||
      matchedDir?.address ||
      matchedHistInv?.supplierAddress ||
      '',
    city:
      String(extracted.city || '').trim() ||
      matchedMem?.city ||
      matchedDir?.city ||
      matchedHistInv?.supplierCity ||
      '',
    matchedBy: matchedBy || 'name'
  };
}

export function recordSupplierInvoiceMemory(
  memory: InvoiceAiMemoryState,
  supplierInfo: {
    name: string;
    rawAliasName?: string;
    ice?: string;
    phone?: string;
    address?: string;
    city?: string;
  },
  lineItems: {
    productName: string;
    matchedProductId?: string;
    unitCost: number;
  }[]
): InvoiceAiMemoryState {
  const cleanName = clampStr(supplierInfo.name, 160);
  const cleanIce = String(supplierInfo.ice || '').replace(/[^0-9]/g, '').slice(0, 15);
  const supplierKey = buildSupplierKey(cleanName, cleanIce, supplierInfo.phone);
  if (!supplierKey || !cleanName) return memory;

  const now = Date.now();
  const nextSuppliers = [...memory.suppliers];
  const supIdx = nextSuppliers.findIndex(
    (s) =>
      s.key === supplierKey ||
      (cleanIce.length >= 8 && s.ice === cleanIce) ||
      normalizeInvoiceToken(s.name) === normalizeInvoiceToken(cleanName)
  );

  const prevSup = supIdx >= 0 ? nextSuppliers[supIdx] : undefined;
  const aliasSet = new Set<string>(prevSup?.aliases || []);
  aliasSet.add(cleanName);
  if (supplierInfo.rawAliasName?.trim()) aliasSet.add(supplierInfo.rawAliasName.trim());

  const mergedSupplier: LearnedSupplierMemory = {
    key: prevSup?.key || supplierKey,
    name: cleanName,
    aliases: Array.from(aliasSet).slice(0, MAX_SUPPLIER_ALIAS_TAGS),
    ...(cleanIce || prevSup?.ice ? { ice: cleanIce || prevSup?.ice } : {}),
    ...(supplierInfo.phone?.trim() || prevSup?.phone
      ? { phone: clampStr(supplierInfo.phone?.trim() || prevSup?.phone, 40) }
      : {}),
    ...(supplierInfo.address?.trim() || prevSup?.address
      ? { address: clampStr(supplierInfo.address?.trim() || prevSup?.address, 220) }
      : {}),
    ...(supplierInfo.city?.trim() || prevSup?.city
      ? { city: clampStr(supplierInfo.city?.trim() || prevSup?.city, 80) }
      : {}),
    updatedAt: now
  };

  if (supIdx >= 0) {
    nextSuppliers[supIdx] = mergedSupplier;
  } else {
    nextSuppliers.unshift(mergedSupplier);
  }

  const nextHistory = [...memory.priceHistory];
  for (const line of lineItems) {
    const cost = Number(line.unitCost);
    const prodName = clampStr(line.productName, 160);
    if (!prodName || !Number.isFinite(cost) || cost <= 0) continue;
    const productKey = line.matchedProductId
      ? `pid_${line.matchedProductId.slice(0, 54)}`
      : `pnm_${normalizeInvoiceToken(prodName).slice(0, 54)}`;
    const histKey = buildPriceHistoryKey(mergedSupplier.key, productKey);
    const idx = nextHistory.findIndex((h) => h.key === histKey);
    const roundedCost = Number(cost.toFixed(2));
    if (idx >= 0) {
      const existing = nextHistory[idx];
      const changed = Math.abs(existing.lastBuyPrice - roundedCost) >= 0.01;
      nextHistory[idx] = {
        ...existing,
        supplierName: cleanName,
        productName: prodName,
        prevBuyPrice: changed ? existing.lastBuyPrice : existing.prevBuyPrice,
        lastBuyPrice: roundedCost,
        minBuyPrice: Math.min(existing.minBuyPrice, roundedCost),
        maxBuyPrice: Math.max(existing.maxBuyPrice, roundedCost),
        updatedAt: now
      };
    } else {
      nextHistory.unshift({
        key: histKey,
        supplierKey: mergedSupplier.key,
        supplierName: cleanName,
        productKey,
        productName: prodName,
        lastBuyPrice: roundedCost,
        minBuyPrice: roundedCost,
        maxBuyPrice: roundedCost,
        updatedAt: now
      });
    }
  }

  return normalizeAiMemoryState({
    ...memory,
    suppliers: nextSuppliers.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_AI_SUPPLIERS),
    priceHistory: nextHistory.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_AI_PRICE_HISTORY),
    updatedAtMs: now
  });
}

// =========================================================================
// 3. SMART MULTIPLIER PRICING & ANOMALY / DUPLICATE / TTC DIAGNOSTICS
// =========================================================================

export function computeSmartSellPrice(
  buyCost: number,
  sellMultiplier: number = DEFAULT_SELL_MULTIPLIER,
  marketPrices: number[] = []
): number {
  const cost = Math.max(0, Number(buyCost) || 0);
  const mult = sanitizeSellMultiplier(sellMultiplier);
  if (cost <= 0) return 0;

  const targetByMargin = Number((cost * mult).toFixed(2));
  const validMarket = marketPrices.filter((p) => Number.isFinite(p) && p > cost * 1.05);
  if (validMarket.length === 0) return targetByMargin;

  const avgMarket = validMarket.reduce((s, p) => s + p, 0) / validMarket.length;
  // Blend margin target & market price so suggested price stays competitive while respecting markup
  if (avgMarket >= cost * mult * 0.9 && avgMarket <= cost * mult * 1.25) {
    return Number(avgMarket.toFixed(2));
  }
  return targetByMargin;
}

export interface MergeableInvoiceLine {
  id: string;
  include: boolean;
  barcode: string;
  rawName: string;
  matchedProductId: string;
  quantity: number;
  unitCost: number;
  tvaPct?: number;
  lineTotal: number;
  sellPrice: number;
  suggestedMarginPct?: number;
  unitType: UnitType;
  batchExpiryDate?: string;
  unreadableNotice?: string;
  source?: 'vision' | 'manual';
  linePreviewDataUrl?: string;
}

export function mergeDuplicateInvoiceLines<T extends MergeableInvoiceLine>(
  lines: T[]
): { merged: T[]; mergedCount: number } {
  const resultMap = new Map<string, T>();
  let mergedCount = 0;

  lines.forEach((row, index) => {
    const cleanNameKey = normalizeInvoiceToken(row.rawName);
    const dedupeKey = row.matchedProductId
      ? `pid:${row.matchedProductId}`
      : cleanNameKey
      ? `name:${cleanNameKey}`
      : `idx:${index}`;

    const existing = resultMap.get(dedupeKey);
    if (!existing) {
      resultMap.set(dedupeKey, { ...row });
      return;
    }

    mergedCount += 1;
    const qty1 = Math.max(0.01, Number(existing.quantity) || 1);
    const qty2 = Math.max(0.01, Number(row.quantity) || 1);
    const totalQty = Number((qty1 + qty2).toFixed(3));
    const tot1 = Number(existing.lineTotal) > 0 ? Number(existing.lineTotal) : qty1 * (Number(existing.unitCost) || 0);
    const tot2 = Number(row.lineTotal) > 0 ? Number(row.lineTotal) : qty2 * (Number(row.unitCost) || 0);
    const combinedTotal = Number((tot1 + tot2).toFixed(2));
    const tvaFactor = 1 + (Number(existing.tvaPct || row.tvaPct) || 0) / 100;
    const weightedUnitCost =
      totalQty > 0 ? Number((combinedTotal / (totalQty * tvaFactor)).toFixed(2)) : Number(existing.unitCost) || 0;

    resultMap.set(dedupeKey, {
      ...existing,
      include: existing.include || row.include,
      barcode: existing.barcode || row.barcode,
      quantity: totalQty,
      unitCost: weightedUnitCost > 0 ? weightedUnitCost : Math.max(existing.unitCost, row.unitCost),
      lineTotal: combinedTotal,
      sellPrice: Math.max(Number(existing.sellPrice) || 0, Number(row.sellPrice) || 0),
      batchExpiryDate:
        existing.batchExpiryDate && row.batchExpiryDate
          ? existing.batchExpiryDate < row.batchExpiryDate
            ? existing.batchExpiryDate
            : row.batchExpiryDate
          : existing.batchExpiryDate || row.batchExpiryDate,
      unreadableNotice: existing.unreadableNotice || row.unreadableNotice
    });
  });

  return { merged: Array.from(resultMap.values()), mergedCount };
}

export interface TtcDiscrepancyDiagnostic {
  hasMismatch: boolean;
  itemsSum: number;
  declaredTtc: number;
  diff: number;
  promptAr: string;
}

export function detectTtcDiscrepancy(
  itemsSum: number,
  declaredTtc: number,
  discount = 0
): TtcDiscrepancyDiagnostic | null {
  if (!(declaredTtc > 0) || !(itemsSum > 0)) return null;
  const expectedNet = Math.max(0, Number((itemsSum - Math.max(0, discount)).toFixed(2)));
  const diff = Number(Math.abs(expectedNet - declaredTtc).toFixed(2));
  if (diff <= 0.5) return null;

  return {
    hasMismatch: true,
    itemsSum: expectedNet,
    declaredTtc: Number(declaredTtc.toFixed(2)),
    diff,
    promptAr: `كاين فرق ${diff.toFixed(2)} درهم بين مجموع السلع (${expectedNet.toFixed(2)}) و TTC (${declaredTtc.toFixed(2)})، واش نعاود نقرا؟`
  };
}

export interface LineAnomalyAlert {
  lineId: string;
  productName: string;
  kind: 'suspect_price' | 'suspect_qty' | 'unreadable';
  currentValue: number;
  suggestedValue?: number;
  messageAr: string;
}

export function detectAnomalousLinePriceOrQty(
  line: {
    id: string;
    rawName: string;
    quantity: number;
    unitCost: number;
    lineTotal: number;
    unreadableNotice?: string;
  },
  matchedProd: Product | undefined,
  historicalCost?: number
): LineAnomalyAlert | null {
  const displayName = line.rawName.trim() || matchedProd?.name || 'السلعة';

  if (line.unreadableNotice) {
    return {
      lineId: line.id,
      productName: displayName,
      kind: 'unreadable',
      currentValue: line.unitCost,
      messageAr: `${displayName}: ما تقراتش مزيان — عمرها يدوي`
    };
  }

  const baselineCost =
    historicalCost && historicalCost > 0
      ? historicalCost
      : matchedProd && matchedProd.costPrice > 0
      ? matchedProd.costPrice
      : matchedProd && matchedProd.price > 0
      ? Number((matchedProd.price / DEFAULT_SELL_MULTIPLIER).toFixed(2))
      : 0;

  const cost = Number(line.unitCost) || 0;
  const qty = Number(line.quantity) || 0;

  // Classic OCR decimal error (e.g., 100.0 instead of 10.0, or 450 instead of 45)
  if (cost >= 40) {
    const div10 = Number((cost / 10).toFixed(2));
    if (baselineCost > 0 && cost >= baselineCost * 4 && Math.abs(div10 - baselineCost) <= baselineCost * 0.85) {
      return {
        lineId: line.id,
        productName: displayName,
        kind: 'suspect_price',
        currentValue: cost,
        suggestedValue: div10,
        messageAr: `هاد الثمن باين غالط (${displayName}: ${cost.toFixed(2)})، واش هو ${div10.toFixed(2)}؟`
      };
    }
    if (baselineCost === 0 && cost >= 90 && line.lineTotal > 0 && Math.abs(qty * div10 - line.lineTotal) < 0.5) {
      return {
        lineId: line.id,
        productName: displayName,
        kind: 'suspect_price',
        currentValue: cost,
        suggestedValue: div10,
        messageAr: `هاد الثمن باين غالط (${displayName}: ${cost.toFixed(2)})، واش هو ${div10.toFixed(2)}؟`
      };
    }
  }

  // Dramatic departure from known supplier/catalog cost (>3.5x or <0.2x)
  if (baselineCost > 0 && cost > 0) {
    if (cost >= baselineCost * 3.5) {
      const candidate = cost >= baselineCost * 8 ? Number((cost / 10).toFixed(2)) : baselineCost;
      return {
        lineId: line.id,
        productName: displayName,
        kind: 'suspect_price',
        currentValue: cost,
        suggestedValue: candidate,
        messageAr: `هاد الثمن باين غالط (${displayName}: ${cost.toFixed(2)})، واش هو ${candidate.toFixed(2)}؟`
      };
    }
  }

  // Quantity typo where line total clearly doesn't justify huge qty (> 400 units with low total)
  if (qty >= 400 && line.lineTotal > 0 && line.lineTotal < qty * 0.5) {
    const div10Qty = Number((qty / 10).toFixed(2));
    return {
      lineId: line.id,
      productName: displayName,
      kind: 'suspect_qty',
      currentValue: qty,
      suggestedValue: div10Qty,
      messageAr: `هاد الكمية (${qty}) فـ ${displayName} باينة عالية بزاف، واش هي ${div10Qty}؟`
    };
  }

  return null;
}

export interface SupplierPriceChangeInsight {
  lineId: string;
  productId?: string;
  productName: string;
  supplierName: string;
  oldBuyPrice: number;
  newBuyPrice: number;
  delta: number;
  pct: number;
  currentSellPrice: number;
  recommendedSellPrice: number;
  bestMarketSupplierName?: string;
  bestMarketBuyPrice?: number;
  alertMessageAr: string;
}

export function findHistoricalSupplierBuyPrice(
  productName: string,
  productId: string | undefined,
  supplierName: string,
  supplierIce: string | undefined,
  products: Product[],
  supplierInvoices: SupplierInvoice[],
  memory: InvoiceAiMemoryState
): number | undefined {
  const supKey = buildSupplierKey(supplierName, supplierIce);
  const normProd = normalizeInvoiceToken(productName);

  // 1. Check learned per-supplier price history first
  if (supKey) {
    const memRec = memory.priceHistory.find(
      (h) =>
        h.supplierKey === supKey &&
        ((productId && h.productKey === `pid_${productId.slice(0, 54)}`) ||
          (normProd && normalizeInvoiceToken(h.productName) === normProd))
    );
    if (memRec && memRec.lastBuyPrice > 0) return memRec.lastBuyPrice;
  }

  // 2. Check recorded SupplierInvoices from this same supplier
  const normSup = normalizeInvoiceToken(supplierName);
  const cleanIce = String(supplierIce || '').replace(/[^0-9]/g, '');
  if (normSup || cleanIce) {
    for (const inv of supplierInvoices) {
      const sameSup =
        (cleanIce && (inv.supplierIce || '').replace(/[^0-9]/g, '') === cleanIce) ||
        (normSup && normalizeInvoiceToken(inv.supplierName) === normSup);
      if (!sameSup || !Array.isArray(inv.itemsSummary)) continue;
      const itemHit = inv.itemsSummary.find(
        (it) => normalizeInvoiceToken(it.productName) === normProd && it.unitCost > 0
      );
      if (itemHit) return itemHit.unitCost;
    }
  }

  // 3. Fallback to catalog product's costPrice
  if (productId) {
    const prod = products.find((p) => p.id === productId);
    if (prod && prod.costPrice > 0) return prod.costPrice;
  }

  return undefined;
}

export function detectSupplierPriceChanges(
  lines: {
    id: string;
    include: boolean;
    matchedProductId: string;
    rawName: string;
    unitCost: number;
    sellPrice: number;
  }[],
  supplierName: string,
  supplierIce: string | undefined,
  products: Product[],
  supplierInvoices: SupplierInvoice[],
  memory: InvoiceAiMemoryState,
  sellMultiplier: number = DEFAULT_SELL_MULTIPLIER
): SupplierPriceChangeInsight[] {
  const cleanSupName = supplierName.trim() || 'هاد المورد';
  const supKey = buildSupplierKey(cleanSupName, supplierIce);
  const mult = sanitizeSellMultiplier(sellMultiplier);

  const insights: SupplierPriceChangeInsight[] = [];

  for (const line of lines) {
    if (!line.include || !(line.unitCost > 0)) continue;
    const prod = line.matchedProductId
      ? products.find((p) => p.id === line.matchedProductId)
      : undefined;
    const displayName = prod?.name || line.rawName.trim();
    if (!displayName) continue;

    const oldCost = findHistoricalSupplierBuyPrice(
      displayName,
      prod?.id,
      cleanSupName,
      supplierIce,
      products,
      supplierInvoices,
      memory
    );

    if (!oldCost || !(oldCost > 0)) continue;

    const delta = Number((line.unitCost - oldCost).toFixed(2));
    if (Math.abs(delta) < 0.05) continue;

    const pct = Number(((delta / oldCost) * 100).toFixed(1));
    const currentSell = prod?.price || line.sellPrice || 0;

    // Gather other suppliers' prices for the same item to find market comparison
    const normProd = normalizeInvoiceToken(displayName);
    const otherOffers = memory.priceHistory.filter(
      (h) =>
        h.supplierKey !== supKey &&
        h.lastBuyPrice > 0 &&
        ((prod?.id && h.productKey === `pid_${prod.id.slice(0, 54)}`) ||
          normalizeInvoiceToken(h.productName) === normProd)
    );
    const bestOther = otherOffers.sort((a, b) => a.lastBuyPrice - b.lastBuyPrice)[0];

    const marketSellRefs = products
      .filter((p) => normalizeInvoiceToken(p.name) === normProd || p.id === prod?.id)
      .map((p) => p.price)
      .filter((v) => v > 0);

    const recommendedSellPrice = Math.max(
      Number((line.unitCost * mult).toFixed(2)),
      computeSmartSellPrice(line.unitCost, mult, marketSellRefs)
    );

    const alertMessageAr =
      delta > 0
        ? `هاد المورد كان كيبيع ليك ${displayName} بـ ${oldCost.toFixed(2)}، دابا دار ${line.unitCost.toFixed(2)}`
        : `${cleanSupName} نقص فثمن ${displayName}: كان ${oldCost.toFixed(2)} ودابا ولا ${line.unitCost.toFixed(2)}`;

    insights.push({
      lineId: line.id,
      productId: prod?.id,
      productName: displayName,
      supplierName: cleanSupName,
      oldBuyPrice: Number(oldCost.toFixed(2)),
      newBuyPrice: Number(line.unitCost.toFixed(2)),
      delta,
      pct,
      currentSellPrice: Number(currentSell.toFixed(2)),
      recommendedSellPrice,
      ...(bestOther && bestOther.lastBuyPrice < line.unitCost
        ? {
            bestMarketSupplierName: bestOther.supplierName,
            bestMarketBuyPrice: bestOther.lastBuyPrice
          }
        : {}),
      alertMessageAr
    });
  }

  return insights;
}

export function buildVisionLearningContext(
  memory: InvoiceAiMemoryState,
  products: Product[],
  suppliers: SupplierProfile[]
) {
  return {
    sellMultiplier: sanitizeSellMultiplier(memory.sellMultiplier),
    aliases: memory.aliases.slice(0, 60).map((a) => ({
      invoiceText: a.rawLabel,
      preferredName: a.preferredName,
      ...(a.unitType ? { unitType: a.unitType } : {}),
      ...(a.barcode ? { barcode: a.barcode } : {})
    })),
    knownSuppliers: [
      ...memory.suppliers.slice(0, 30).map((s) => ({
        name: s.name,
        ice: s.ice || '',
        phone: s.phone || '',
        address: s.address || '',
        city: s.city || ''
      })),
      ...suppliers
        .filter((sp) => !memory.suppliers.some((ms) => normalizeInvoiceToken(ms.name) === normalizeInvoiceToken(sp.name)))
        .slice(0, 15)
        .map((sp) => ({
          name: sp.name,
          ice: sp.ice || '',
          phone: sp.phone || '',
          address: sp.address || '',
          city: sp.city || ''
        }))
    ].slice(0, 40),
    preferredCatalogNames: products.slice(0, 120).map((p) => p.name)
  };
}
