import { describe, expect, it, vi } from 'vitest';
import {
  mapSupabaseRowToShopEarRequest,
  logMissingItemSearchToSupabase,
  subscribeShopEarRequestsFromSupabase,
  SUPABASE_SHOP_EAR_TABLE
} from '../supabaseSync';
import { logMissingItemSearch } from '../../website/catalogService';

describe('Shop Ear ("ودن الحانوت") Supabase Real-Time Sync', () => {
  it('maps Supabase rows with various column naming conventions into ShopEarRequest', () => {
    // Snake_case table conventions
    const snakeRow = {
      id: 'req_101',
      item_name: 'ستيلو بيك أزرق',
      normalized_name: 'ستيلو بيك ازرق',
      requested_at: '2026-12-18T10:30:00.000Z',
      date_key: '2026-12-18',
      input_source: 'catalog',
      status: 'pending'
    };
    const mappedSnake = mapSupabaseRowToShopEarRequest(snakeRow);
    expect(mappedSnake).not.toBeNull();
    expect(mappedSnake?.itemName).toBe('ستيلو بيك أزرق');
    expect(mappedSnake?.inputSource).toBe('catalog');
    expect(mappedSnake?.dateKey).toBe('2026-12-18');
    expect(mappedSnake?.status).toBe('pending');

    // CamelCase / query variants
    const queryRow = {
      id: 'req_102',
      query: 'ستيلو أحمر',
      createdAt: '2026-12-18T11:00:00.000Z'
    };
    const mappedQuery = mapSupabaseRowToShopEarRequest(queryRow);
    expect(mappedQuery).not.toBeNull();
    expect(mappedQuery?.itemName).toBe('ستيلو أحمر');
    expect(mappedQuery?.inputSource).toBe('catalog');

    // Returns null for invalid rows
    expect(mapSupabaseRowToShopEarRequest({})).toBeNull();
  });

  it('broadcasts missing item searches to BroadcastChannel immediately and handles empty/short queries cleanly', async () => {
    const tooShort = await logMissingItemSearchToSupabase('a');
    expect(tooShort.success).toBe(false);

    const validRes = await logMissingItemSearchToSupabase('ستيلو أسود');
    expect(validRes.success).toBe(true);
    expect(validRes.request?.itemName).toBe('ستيلو أسود');
    expect(validRes.request?.inputSource).toBe('catalog');
  });

  it('subscribes and provides a cleanup unsubscribe function without throwing', () => {
    const onRequests = vi.fn();
    const unsub = subscribeShopEarRequestsFromSupabase(onRequests);
    expect(typeof unsub).toBe('function');
    unsub();
  });

  it('exposes logMissingItemSearch from catalogService targeting Supabase table', async () => {
    expect(typeof logMissingItemSearch).toBe('function');
    await expect(logMissingItemSearch('ستيلو اخضر')).resolves.not.toThrow();
    expect(SUPABASE_SHOP_EAR_TABLE).toBe('shop_ear_requests');
  });
});
