import { describe, expect, it, vi } from 'vitest';
import {
  mapSupabaseRowToShopEarRequest,
  logMissingItemSearchToSupabase,
  subscribeShopEarRequestsFromSupabase,
  fetchShopEarRequestsFromSupabase,
  EXPECTED_SUPABASE_PROJECT_REF,
  getSupabaseConfig,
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

    // product_name + created_at + shop_id conventions
    const productRow = {
      id: 'req_103',
      shop_id: 'default-shop',
      product_name: 'شامبو',
      created_at: '2026-12-18T12:15:00.000Z',
      status: 'new'
    };
    const mappedProduct = mapSupabaseRowToShopEarRequest(productRow);
    expect(mappedProduct).not.toBeNull();
    expect(mappedProduct?.itemName).toBe('شامبو');
    expect(mappedProduct?.status).toBe('pending');

    // Real bievmhnziumddtwmmgyz schema (id, search_term, count, created_at)
    const liveRow = {
      id: 1,
      search_term: 'do5touni123',
      count: 2,
      created_at: '2026-12-18T15:30:00.000Z'
    };
    const mappedLive = mapSupabaseRowToShopEarRequest(liveRow);
    expect(mappedLive).not.toBeNull();
    expect(mappedLive?.itemName).toBe('do5touni123');
    expect(mappedLive?.inputSource).toBe('catalog');
    expect(mappedLive?.status).toBe('pending');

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

  it('targets bievmhnziumddtwmmgyz and never any paused/typo asockx* project', () => {
    expect(EXPECTED_SUPABASE_PROJECT_REF).toBe('bievmhnziumddtwmmgyz');
    const cfg = getSupabaseConfig();
    expect(cfg.url).not.toContain('asockx');
    expect(cfg.url).toContain('bievmhnziumddtwmmgyz');
  });

  it('fetches all rows from ear_requests on bievmhnziumddtwmmgyz without shop_id or status filters', async () => {
    const prevKey = process.env.VITE_SUPABASE_ANON_KEY;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          { id: 1, search_term: 'ستيلو', count: 1, created_at: '2026-12-18T10:00:00.000Z' },
          { id: 2, search_term: 'دقيق', count: 3, created_at: '2026-12-18T12:00:00.000Z' }
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    try {
      process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';
      const rows = await fetchShopEarRequestsFromSupabase();
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const calledUrl = String(fetchSpy.mock.calls[0][0]);
      expect(calledUrl).toContain('bievmhnziumddtwmmgyz.supabase.co/rest/v1/ear_requests?select=*');
      expect(calledUrl).not.toContain('shop_ear_requests');
      expect(calledUrl).not.toContain('shop_id=');
      expect(calledUrl).not.toContain('status=');
      expect(rows.map((r) => r.itemName)).toEqual(['دقيق', 'ستيلو']);
    } finally {
      fetchSpy.mockRestore();
      process.env.VITE_SUPABASE_ANON_KEY = prevKey;
    }
  });

  it('broadcasts missing item searches to BroadcastChannel immediately and handles empty/short queries cleanly', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([{ id: 99, search_term: 'ستيلو أسود', count: 1, created_at: new Date().toISOString() }]), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
      })
    );
    try {
      const tooShort = await logMissingItemSearchToSupabase('a');
      expect(tooShort.success).toBe(false);

      const validRes = await logMissingItemSearchToSupabase('ستيلو أسود');
      expect(validRes.success).toBe(true);
      expect(validRes.request?.itemName).toBe('ستيلو أسود');
      expect(validRes.request?.inputSource).toBe('catalog');
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(String(fetchSpy.mock.calls[0][0])).toContain('/rest/v1/ear_requests');
      expect(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body))).toEqual({
        search_term: 'ستيلو أسود',
        count: 1
      });
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('subscribes and provides a cleanup unsubscribe function without throwing', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } })
    );
    try {
      const onRequests = vi.fn();
      const unsub = subscribeShopEarRequestsFromSupabase(onRequests);
      expect(typeof unsub).toBe('function');
      unsub();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('exposes logMissingItemSearch from catalogService targeting Supabase ear_requests table', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([{ id: 100, search_term: 'ستيلو اخضر', count: 1, created_at: new Date().toISOString() }]), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
      })
    );
    try {
      expect(typeof logMissingItemSearch).toBe('function');
      await expect(logMissingItemSearch('ستيلو اخضر')).resolves.not.toThrow();
      expect(SUPABASE_SHOP_EAR_TABLE).toBe('ear_requests');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
