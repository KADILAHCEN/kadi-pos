import { describe, expect, it, beforeEach } from 'vitest';
import type { Product, RemoteOrder } from '../../types';
import type { WebsiteEyeEventRow } from '../supabaseSync';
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
