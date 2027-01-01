import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import type { Product, RemoteOrder } from '../../types';
import {
  fetchConvertedWebsiteCartsFromSupabase,
  WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY,
  WEBSITE_CONVERTED_CARTS_POLL_INTERVAL_MS,
  type WebsiteEyeEventRow
} from '../supabaseSync';
import {
  buildRemoteOrderFromWebsiteCart,
  computeOrderAlertState,
  getOrInitWebsiteOrdersBaselineMs,
  getWebsiteCartConversionKey,
  isEligibleNewWebsiteCartEvent,
  seedInitialAlertIdsIfNeeded
} from '../websiteOrderAlerts';

function makeOrder(overrides: Partial<RemoteOrder> = {}): RemoteOrder {
  return {
    id: overrides.id || 'web-sess1-1000',
    orderNumber: overrides.orderNumber || 'WEB-1001',
    createdAt: overrides.createdAt || new Date().toISOString(),
    customerName: overrides.customerName || 'طلب من الموقع الإلكتروني',
    customerPhone: overrides.customerPhone || '-',
    deliveryZoneId: 'website-storefront',
    deliveryZoneName: 'الموقع (هاتف)',
    deliveryFee: 0,
    items: overrides.items || [
      {
        productId: 'p1',
        productName: 'أتاي سلطان',
        price: 18,
        costPrice: 14,
        quantity: 2,
        total: 36
      }
    ],
    itemsSubtotal: 36,
    grandTotal: 36,
    status: overrides.status || 'new',
    source: overrides.source || 'storefront',
    linkedOrderId: overrides.linkedOrderId
  };
}

describe('websiteOrderAlerts', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('keeps ringtone repeating after order is seen until explicitly confirmed', () => {
    const order1 = makeOrder({ id: 'ord-web-1' });
    const order2 = makeOrder({ id: 'ord-web-2' });

    // Initial arrival: both unseen and unconfirmed -> badge 2, ringing ON
    const initial = computeOrderAlertState([order1, order2], [], []);
    expect(initial.unseenCount).toBe(2);
    expect(initial.unconfirmedCount).toBe(2);
    expect(initial.shouldRing).toBe(true);

    // Merchant views Orders screen: unseen drops to 0, but ringtone stays ON until confirmed
    const afterSeen = computeOrderAlertState([order1, order2], ['ord-web-1', 'ord-web-2'], []);
    expect(afterSeen.unseenCount).toBe(0);
    expect(afterSeen.unconfirmedCount).toBe(2);
    expect(afterSeen.shouldRing).toBe(true);

    // Merchant confirms order1 only -> order2 still keeps ringtone ON
    const afterConfirmOne = computeOrderAlertState(
      [order1, order2],
      ['ord-web-1', 'ord-web-2'],
      ['ord-web-1']
    );
    expect(afterConfirmOne.unseenCount).toBe(0);
    expect(afterConfirmOne.unconfirmedCount).toBe(1);
    expect(afterConfirmOne.shouldRing).toBe(true);

    // Merchant confirms order2 -> ringtone stops
    const afterConfirmAll = computeOrderAlertState(
      [order1, order2],
      ['ord-web-1', 'ord-web-2'],
      ['ord-web-1', 'ord-web-2']
    );
    expect(afterConfirmAll.unseenCount).toBe(0);
    expect(afterConfirmAll.unconfirmedCount).toBe(0);
    expect(afterConfirmAll.shouldRing).toBe(false);
  });

  it('stops counting and ringing automatically when an order moves off new or is linked to an invoice', () => {
    const linked = makeOrder({ id: 'ord-linked', status: 'new', linkedOrderId: 'inv-1' });
    const onTheWay = makeOrder({ id: 'ord-way', status: 'on_the_way' });
    const delivered = makeOrder({ id: 'ord-del', status: 'delivered' });
    const rejected = makeOrder({ id: 'ord-rej', status: 'rejected' });
    const manualWa = makeOrder({ id: 'ord-manual', status: 'new', source: 'whatsapp_manual' });

    const state = computeOrderAlertState([linked, onTheWay, delivered, rejected, manualWa], [], []);
    expect(state.unseenCount).toBe(0);
    expect(state.unconfirmedCount).toBe(0);
    expect(state.shouldRing).toBe(false);
  });

  it('converts a website converted-cart event into a RemoteOrder and enriches product cost/image', () => {
    const products = new Map<string, Product>([
      [
        'prod-1',
        {
          id: 'prod-1',
          name: 'زيت لوسيور 5L',
          price: 85,
          costPrice: 74,
          stock: 10,
          categoryId: 'c1',
          image: 'https://example.com/oil.webp'
        } as Product
      ]
    ]);

    const eventRow: WebsiteEyeEventRow = {
      event_type: 'cart',
      session_id: 'sess-abc-123',
      device_type: 'mobile',
      cart_items: [
        {
          productId: 'prod-1',
          name: 'زيت لوسيور 5L',
          price: 85,
          quantity: 2,
          lineTotal: 170
        }
      ],
      total_price: 170,
      status: 'converted',
      created_at: '2026-12-31T10:00:00.000Z',
      updated_at: '2026-12-31T10:05:00.000Z'
    };

    const order = buildRemoteOrderFromWebsiteCart(eventRow, 3, products);
    expect(order).not.toBeNull();
    expect(order!.orderNumber).toBe('WEB-1004');
    expect(order!.source).toBe('storefront');
    expect(order!.status).toBe('new');
    expect(order!.deliveryZoneName).toBe('الموقع (هاتف)');
    expect(order!.grandTotal).toBe(170);
    expect(order!.items[0].productName).toBe('زيت لوسيور 5L');
    expect(order!.items[0].costPrice).toBe(74);
    expect(order!.items[0].image).toBe('https://example.com/oil.webp');
  });

  it('deduplicates already-ingested converted website carts and ignores stale pre-baseline events', () => {
    const nowMs = Date.parse('2026-12-31T12:00:00.000Z');
    const baselineMs = getOrInitWebsiteOrdersBaselineMs(nowMs);

    const staleEvent: WebsiteEyeEventRow = {
      event_type: 'cart',
      session_id: 'sess-old',
      device_type: 'pc',
      cart_items: [{ productId: 'p1', name: 'A', price: 10, quantity: 1, lineTotal: 10 }],
      total_price: 10,
      status: 'converted',
      created_at: '2026-12-31T10:00:00.000Z',
      updated_at: '2026-12-31T10:00:00.000Z'
    };

    const freshEvent: WebsiteEyeEventRow = {
      event_type: 'cart',
      session_id: 'sess-fresh',
      device_type: 'mobile',
      cart_items: [{ productId: 'p1', name: 'A', price: 10, quantity: 1, lineTotal: 10 }],
      total_price: 10,
      status: 'converted',
      created_at: '2026-12-31T12:01:00.000Z',
      updated_at: '2026-12-31T12:01:00.000Z'
    };

    const ingested = new Set<string>();
    expect(isEligibleNewWebsiteCartEvent(staleEvent, ingested, baselineMs)).toBe(false);
    expect(isEligibleNewWebsiteCartEvent(freshEvent, ingested, baselineMs)).toBe(true);

    ingested.add(getWebsiteCartConversionKey(freshEvent));
    expect(isEligibleNewWebsiteCartEvent(freshEvent, ingested, baselineMs)).toBe(false);
  });

  it('seeds historical >24h orders on first upgrade boot without silencing recent ones', () => {
    const nowMs = Date.parse('2026-12-31T12:00:00.000Z');
    const ancient = makeOrder({
      id: 'old-1',
      createdAt: '2026-12-20T12:00:00.000Z'
    });
    const recent = makeOrder({
      id: 'new-1',
      createdAt: '2026-12-31T11:30:00.000Z'
    });

    const seeded = seedInitialAlertIdsIfNeeded([ancient, recent], nowMs);
    expect(seeded.seenIds).toContain('old-1');
    expect(seeded.confirmedIds).toContain('old-1');
    expect(seeded.seenIds).not.toContain('new-1');
    expect(seeded.confirmedIds).not.toContain('new-1');
  });
});

describe('fetchConvertedWebsiteCartsFromSupabase incremental polling', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      }
    });
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test-kadi.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key-test');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('uses a 30-second polling interval constant', () => {
    expect(WEBSITE_CONVERTED_CARTS_POLL_INTERVAL_MS).toBe(30_000);
  });

  it('on first run with only pre-baseline carts, probes id,updated_at only and skips cart_items fetch', async () => {
    const nowMs = Date.parse('2026-12-31T15:00:00.000Z');
    getOrInitWebsiteOrdersBaselineMs(nowMs);

    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        calls.push(url);
        return new Response(
          JSON.stringify([
            { id: 'old-2', updated_at: '2026-12-31T14:50:00.123456+00:00' },
            { id: 'old-1', updated_at: '2026-12-31T14:30:00.000000+00:00' }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      })
    );

    const rows = await fetchConvertedWebsiteCartsFromSupabase();
    expect(rows).toEqual([]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('select=id,updated_at');
    expect(calls[0]).not.toContain('cart_items');
    expect(localStorage.getItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY)).toBe(
      '2026-12-31T14:50:00.123456+00:00'
    );
  });

  it('fetches only id,updated_at when no new orders exist and makes zero detail requests', async () => {
    const watermark = '2026-12-31T14:50:00.123456+00:00';
    localStorage.setItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY, watermark);

    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        calls.push(String(input));
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );

    const rows = await fetchConvertedWebsiteCartsFromSupabase();
    expect(rows).toEqual([]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('select=id,updated_at');
    expect(calls[0]).toContain(`updated_at=gt.${encodeURIComponent(watermark)}`);
    expect(calls[0]).not.toContain('cart_items');
    expect(localStorage.getItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY)).toBe(watermark);
  });

  it('fetches cart_items only for newly arrived order ID, advances watermark, and triggers alert within 30s', async () => {
    vi.useFakeTimers();
    const startMs = Date.parse('2026-12-31T15:00:00.000Z');
    vi.setSystemTime(startMs);
    const baselineMs = getOrInitWebsiteOrdersBaselineMs(startMs);

    const initialWatermark = '2026-12-31T14:50:00.000000+00:00';
    localStorage.setItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY, initialWatermark);

    const newOrderCreatedAt = '2026-12-31T15:00:10.000000+00:00';
    let orderInsertedOnServer = false;
    const calls: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        calls.push(url);

        if (url.includes('select=id,updated_at')) {
          if (!orderInsertedOnServer) {
            return new Response(JSON.stringify([]), {
              status: 200,
              headers: { 'Content-Type': 'application/json' }
            });
          }
          return new Response(
            JSON.stringify([{ id: 987, updated_at: newOrderCreatedAt }]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }

        // Step 2: full detail fetch ONLY for id=987
        return new Response(
          JSON.stringify([
            {
              id: 987,
              event_type: 'cart',
              session_id: 'sess-new-987',
              device_type: 'mobile',
              cart_items: [
                { productId: 'p1', name: 'سكر 2kg', price: 11, quantity: 2, lineTotal: 22 }
              ],
              total_price: 22,
              status: 'converted',
              created_at: newOrderCreatedAt,
              updated_at: newOrderCreatedAt
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      })
    );

    const receivedOrders: RemoteOrder[] = [];
    const poll = async () => {
      const rows = await fetchConvertedWebsiteCartsFromSupabase();
      const ingested = new Set<string>();
      for (const ev of rows) {
        if (!isEligibleNewWebsiteCartEvent(ev, ingested, baselineMs)) continue;
        ingested.add(getWebsiteCartConversionKey(ev));
        const order = buildRemoteOrderFromWebsiteCart(ev, receivedOrders.length);
        if (order) receivedOrders.push(order);
      }
    };

    // Poll at t = 0s (no new order yet)
    await poll();
    expect(receivedOrders).toHaveLength(0);
    expect(calls).toHaveLength(1);

    // Simulate customer placing a new order at t = 10s
    await vi.advanceTimersByTimeAsync(10_000);
    orderInsertedOnServer = true;

    // Wait remaining 20s until next 30s poll fires (total wait = 20s < 30s)
    await vi.advanceTimersByTimeAsync(WEBSITE_CONVERTED_CARTS_POLL_INTERVAL_MS - 10_000);
    await poll();

    expect(calls).toHaveLength(3); // t=0 probe + t=30 probe + t=30 detail
    expect(calls[1]).toContain('select=id,updated_at');
    expect(calls[1]).toContain(`updated_at=gt.${encodeURIComponent(initialWatermark)}`);
    expect(calls[2]).toContain('id=in.(987)');
    expect(calls[2]).toContain('cart_items');

    expect(localStorage.getItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY)).toBe(
      newOrderCreatedAt
    );
    expect(receivedOrders).toHaveLength(1);
    expect(receivedOrders[0].grandTotal).toBe(22);

    const alert = computeOrderAlertState(receivedOrders, [], []);
    expect(alert.unseenCount).toBe(1);
    expect(alert.shouldRing).toBe(true);
  });

  it('does not advance watermark if detail fetch fails so next poll retries the new order', async () => {
    const initialWatermark = '2026-12-31T14:50:00.000000+00:00';
    const newUpdatedAt = '2026-12-31T15:05:00.000000+00:00';
    localStorage.setItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY, initialWatermark);

    let detailAttempt = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('select=id,updated_at')) {
          return new Response(
            JSON.stringify([{ id: 'uuid-abc', updated_at: newUpdatedAt }]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        detailAttempt += 1;
        if (detailAttempt === 1) {
          return new Response('Internal Server Error', { status: 500 });
        }
        return new Response(
          JSON.stringify([
            {
              id: 'uuid-abc',
              event_type: 'cart',
              session_id: 'sess-retry',
              device_type: 'mobile',
              cart_items: [
                { productId: 'p2', name: 'حليب', price: 8, quantity: 1, lineTotal: 8 }
              ],
              total_price: 8,
              status: 'converted',
              created_at: newUpdatedAt,
              updated_at: newUpdatedAt
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      })
    );

    const firstTry = await fetchConvertedWebsiteCartsFromSupabase();
    expect(firstTry).toEqual([]);
    expect(localStorage.getItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY)).toBe(
      initialWatermark
    );

    const secondTry = await fetchConvertedWebsiteCartsFromSupabase();
    expect(secondTry).toHaveLength(1);
    expect(secondTry[0].session_id).toBe('sess-retry');
    expect(localStorage.getItem(WEBSITE_CONVERTED_CARTS_LAST_UPDATED_AT_KEY)).toBe(newUpdatedAt);
  });
});
