import type { Product, RemoteOrder, RemoteOrderItem } from '../types';
import type { WebsiteEyeEventRow } from './supabaseSync';

export const SEEN_REMOTE_ORDER_IDS_KEY = 'kadi_seen_remote_order_ids_v1';
export const CONFIRMED_REMOTE_ORDER_IDS_KEY = 'kadi_confirmed_remote_order_ids_v1';
export const INGESTED_WEBSITE_CART_KEYS_KEY = 'kadi_ingested_website_cart_keys_v1';
export const WEBSITE_ORDERS_BASELINE_TS_KEY = 'kadi_website_orders_baseline_ts_v1';

const MAX_TRACKED_IDS = 400;

function safeReadIdList(key: string): string[] | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
  } catch {
    return null;
  }
}

function safeSaveIdList(key: string, ids: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const deduped = Array.from(new Set(ids)).slice(-MAX_TRACKED_IDS);
    localStorage.setItem(key, JSON.stringify(deduped));
  } catch {
    // ignore storage limits
  }
}

export function loadSeenRemoteOrderIds(): string[] {
  return safeReadIdList(SEEN_REMOTE_ORDER_IDS_KEY) ?? [];
}

export function saveSeenRemoteOrderIds(ids: string[]): void {
  safeSaveIdList(SEEN_REMOTE_ORDER_IDS_KEY, ids);
}

export function loadConfirmedRemoteOrderIds(): string[] {
  return safeReadIdList(CONFIRMED_REMOTE_ORDER_IDS_KEY) ?? [];
}

export function saveConfirmedRemoteOrderIds(ids: string[]): void {
  safeSaveIdList(CONFIRMED_REMOTE_ORDER_IDS_KEY, ids);
}

/**
 * On first upgrade boot (when localStorage doesn't have seen/confirmed keys yet),
 * avoid endless ringing for stale historical orders older than 24h while still keeping
 * any recent unlinked 'new' orders active.
 */
export function isWebsiteIncomingOrder(ro: RemoteOrder): boolean {
  return ro.source !== 'whatsapp_manual';
}

export function seedInitialAlertIdsIfNeeded(
  remoteOrders: RemoteOrder[],
  nowMs: number = Date.now()
): { seenIds: string[]; confirmedIds: string[] } {
  const existingSeen = safeReadIdList(SEEN_REMOTE_ORDER_IDS_KEY);
  const existingConfirmed = safeReadIdList(CONFIRMED_REMOTE_ORDER_IDS_KEY);

  if (existingSeen !== null && existingConfirmed !== null) {
    return { seenIds: existingSeen, confirmedIds: existingConfirmed };
  }

  const cutoffMs = nowMs - 24 * 60 * 60 * 1000;
  const staleIds = remoteOrders
    .filter((ro) => {
      if (!isWebsiteIncomingOrder(ro) || ro.status !== 'new' || Boolean(ro.linkedOrderId)) {
        return true;
      }
      const createdMs = Date.parse(ro.createdAt || '');
      return Number.isFinite(createdMs) && createdMs < cutoffMs;
    })
    .map((ro) => ro.id);

  const nextSeen = existingSeen ?? staleIds;
  const nextConfirmed = existingConfirmed ?? staleIds;

  if (existingSeen === null) saveSeenRemoteOrderIds(nextSeen);
  if (existingConfirmed === null) saveConfirmedRemoteOrderIds(nextConfirmed);

  return { seenIds: nextSeen, confirmedIds: nextConfirmed };
}

export interface OrderAlertState {
  activeNewOrders: RemoteOrder[];
  unseenOrders: RemoteOrder[];
  unseenCount: number;
  unconfirmedOrders: RemoteOrder[];
  unconfirmedCount: number;
  shouldRing: boolean;
}

/**
 * Pure computation separating "seen" (merchant opened the Orders screen)
 * from "confirmed" (merchant acknowledged/accepted/updated/deleted the order).
 * Ringtone keeps repeating while `unconfirmedCount > 0`.
 */
export function computeOrderAlertState(
  remoteOrders: RemoteOrder[],
  seenIds: Iterable<string>,
  confirmedIds: Iterable<string>
): OrderAlertState {
  const seenSet = new Set(seenIds);
  const confirmedSet = new Set(confirmedIds);

  const activeNewOrders = remoteOrders.filter(
    (ro) => isWebsiteIncomingOrder(ro) && ro.status === 'new' && !ro.linkedOrderId
  );

  const unseenOrders = activeNewOrders.filter((ro) => !seenSet.has(ro.id));
  const unconfirmedOrders = activeNewOrders.filter((ro) => !confirmedSet.has(ro.id));

  return {
    activeNewOrders,
    unseenOrders,
    unseenCount: unseenOrders.length,
    unconfirmedOrders,
    unconfirmedCount: unconfirmedOrders.length,
    shouldRing: unconfirmedOrders.length > 0
  };
}

export function loadIngestedWebsiteCartKeys(): string[] {
  return safeReadIdList(INGESTED_WEBSITE_CART_KEYS_KEY) ?? [];
}

export function saveIngestedWebsiteCartKeys(keys: string[]): void {
  safeSaveIdList(INGESTED_WEBSITE_CART_KEYS_KEY, keys);
}

export function getOrInitWebsiteOrdersBaselineMs(nowMs: number = Date.now()): number {
  try {
    if (typeof localStorage === 'undefined') return nowMs - 120_000;
    const raw = localStorage.getItem(WEBSITE_ORDERS_BASELINE_TS_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    const baseline = nowMs - 120_000; // Allow carts converted in the last 2 minutes
    localStorage.setItem(WEBSITE_ORDERS_BASELINE_TS_KEY, String(baseline));
    return baseline;
  } catch {
    return nowMs - 120_000;
  }
}

export function getWebsiteCartConversionKey(eventRow: WebsiteEyeEventRow): string {
  const stamp = eventRow.updated_at || eventRow.created_at || String(eventRow.total_price || 0);
  return `${eventRow.session_id}::${stamp}`;
}

export function isEligibleNewWebsiteCartEvent(
  eventRow: WebsiteEyeEventRow,
  ingestedKeys: Set<string>,
  baselineMs: number
): boolean {
  if (!eventRow || eventRow.event_type !== 'cart' || eventRow.status !== 'converted') {
    return false;
  }
  if (!eventRow.session_id || !Array.isArray(eventRow.cart_items) || eventRow.cart_items.length === 0) {
    return false;
  }
  const key = getWebsiteCartConversionKey(eventRow);
  if (ingestedKeys.has(key)) return false;

  const eventTs = Date.parse(eventRow.updated_at || eventRow.created_at || '');
  if (Number.isFinite(eventTs) && eventTs < baselineMs) {
    return false;
  }
  return true;
}

export function buildRemoteOrderFromWebsiteCart(
  eventRow: WebsiteEyeEventRow,
  existingRemoteCount: number,
  productsById?: Map<string, Product>
): RemoteOrder | null {
  if (
    !eventRow ||
    eventRow.event_type !== 'cart' ||
    eventRow.status !== 'converted' ||
    !Array.isArray(eventRow.cart_items) ||
    eventRow.cart_items.length === 0
  ) {
    return null;
  }

  const items: RemoteOrderItem[] = eventRow.cart_items
    .filter((it) => it && (Number(it.quantity) || 0) > 0)
    .map((it) => {
      const catalogProduct = productsById?.get(String(it.productId || ''));
      const unitPrice = Math.max(0, Number(it.price) || catalogProduct?.price || 0);
      const quantity = Math.max(1, Number(it.quantity) || 1);
      const computedTotal = Number((unitPrice * quantity).toFixed(2));
      const lineTotal =
        typeof it.lineTotal === 'number' && Number.isFinite(it.lineTotal) && it.lineTotal >= 0
          ? Number(it.lineTotal.toFixed(2))
          : computedTotal;
      return {
        productId: String(it.productId || ''),
        productName: String(it.name || catalogProduct?.name || 'منتج'),
        price: unitPrice,
        costPrice: Math.max(0, Number(catalogProduct?.costPrice) || 0),
        quantity,
        total: lineTotal,
        image: catalogProduct?.image
      };
    });

  if (items.length === 0) return null;

  const itemsSubtotal = Number(items.reduce((sum, i) => sum + i.total, 0).toFixed(2));
  const rawTotal = Number(eventRow.total_price);
  const grandTotal =
    Number.isFinite(rawTotal) && rawTotal > 0 ? Number(rawTotal.toFixed(2)) : itemsSubtotal;

  const eventIso = eventRow.updated_at || eventRow.created_at || new Date().toISOString();
  const parsedTs = Date.parse(eventIso);
  const safeTs = Number.isFinite(parsedTs) ? parsedTs : Date.now();
  const safeSession = String(eventRow.session_id || 'web').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);

  return {
    id: `web-${safeSession}-${safeTs}`,
    orderNumber: `WEB-${1000 + existingRemoteCount + 1}`,
    createdAt: Number.isFinite(parsedTs) ? new Date(parsedTs).toISOString() : new Date().toISOString(),
    customerName: 'طلب من الموقع الإلكتروني',
    customerPhone: '-',
    deliveryZoneId: 'website-storefront',
    deliveryZoneName: eventRow.device_type === 'mobile' ? 'الموقع (هاتف)' : 'الموقع (كمبيوتر)',
    deliveryFee: 0,
    items,
    itemsSubtotal,
    grandTotal,
    status: 'new',
    notes: 'طلب جديد مرسل مباشرة من واجهة الموقع الإلكتروني',
    source: 'storefront'
  };
}
