import { describe, expect, it, vi } from 'vitest';
import {
  mapSupabaseRowToShopEarRequest,
  logMissingItemSearchToSupabase,
  subscribeShopEarRequestsFromSupabase,
  fetchShopEarRequestsFromSupabase,
  fetchEarArchiveFromSupabase,
  archiveAndClearEarRequests,
  autoArchivePreviousMonthEarRequestsIfNeeded,
  consolidateSearchTerms,
  trackWebsiteVisitToSupabase,
  syncWebsiteCartToSupabase,
  fetchWebsiteEyeDataFromSupabase,
  detectWebsiteTrafficSource,
  EXPECTED_SUPABASE_PROJECT_REF,
  getSupabaseConfig,
  SUPABASE_SHOP_EAR_TABLE,
  SUPABASE_EAR_ARCHIVE_TABLE,
  SUPABASE_WEBSITE_EYE_TABLE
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
      expect(calledUrl).toContain('bievmhnziumddtwmmgyz.supabase.co/rest/v1/ear_requests?select=');
      expect(calledUrl).not.toContain('select=*');
      expect(calledUrl).toContain('search_term');
      expect(calledUrl).not.toContain('_t=');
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
      expect(SUPABASE_EAR_ARCHIVE_TABLE).toBe('ear_archive');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('archives aggregated ear_requests into ear_archive BEFORE clearing ear_requests', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, method, body });

      if (url.includes('/rest/v1/ear_requests?select=') && method === 'GET') {
        return new Response(
          JSON.stringify([
            { id: 10, search_term: 'تيد ليمون', count: 2, created_at: '2026-12-10T10:00:00.000Z' },
            { id: 11, search_term: 'تيد ليمون', count: 3, created_at: '2026-12-15T10:00:00.000Z' },
            { id: 12, search_term: 'حليب نيدو', count: 4, created_at: '2026-12-16T10:00:00.000Z' }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/ear_archive') && method === 'POST') {
        return new Response(JSON.stringify(body), { status: 201, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.includes('/rest/v1/ear_requests?id=in.') && method === 'DELETE') {
        return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('[]', { status: 200 });
    });

    try {
      const res = await archiveAndClearEarRequests({ targetMonth: 'دجنبر', targetYear: 2026 });
      expect(res.success).toBe(true);
      expect(res.archivedCount).toBe(2);
      expect(res.clearedCount).toBe(3);

      expect(calls.length).toBe(3);
      expect(calls[0].method).toBe('GET');
      expect(calls[1].method).toBe('POST');
      expect(calls[1].url).toContain('/rest/v1/ear_archive');
      expect(calls[1].body).toEqual([
        { month: 'دجنبر', year: 2026, search_term: 'تيد ليمون', total_count: 5 },
        { month: 'دجنبر', year: 2026, search_term: 'حليب نيدو', total_count: 4 }
      ]);
      expect(calls[2].method).toBe('DELETE');
      expect(calls[2].url).toContain('/rest/v1/ear_requests?id=in.(10,11,12)');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('never clears ear_requests if inserting into ear_archive fails', async () => {
    const calls: Array<{ url: string; method: string }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();
      calls.push({ url, method });

      if (url.includes('/rest/v1/ear_requests?select=') && method === 'GET') {
        return new Response(
          JSON.stringify([{ id: 4, search_term: 'تيد ليمون', count: 1, created_at: '2026-12-18T10:00:00.000Z' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/ear_archive') && method === 'POST') {
        return new Response(JSON.stringify({ code: 'PGRST205', message: 'table not found' }), { status: 404 });
      }
      return new Response('[]', { status: 200 });
    });

    try {
      const res = await archiveAndClearEarRequests({ targetMonth: 'دجنبر', targetYear: 2026 });
      expect(res.success).toBe(false);
      expect(res.isMissingTable).toBe(true);
      expect(res.clearedCount).toBe(0);
      expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('auto-archives only previous months while leaving current month rows untouched', async () => {
    const now = new Date();
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 15, 12, 0, 0);
    const currentMonthDate = new Date(now.getFullYear(), now.getMonth(), 2, 12, 0, 0);

    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, method, body });

      if (url.includes('/rest/v1/ear_requests?select=') && method === 'GET') {
        return new Response(
          JSON.stringify([
            { id: 21, search_term: 'أتاي', count: 3, created_at: prevMonthDate.toISOString() },
            { id: 22, search_term: 'تيد ليمون', count: 1, created_at: currentMonthDate.toISOString() }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/ear_archive') && method === 'POST') {
        return new Response(JSON.stringify(body), { status: 201, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.includes('/rest/v1/ear_requests?id=in.') && method === 'DELETE') {
        return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('[]', { status: 200 });
    });

    try {
      const res = await autoArchivePreviousMonthEarRequestsIfNeeded();
      expect(res.ran).toBe(true);
      expect(res.archivedCount).toBe(1);
      expect(res.clearedCount).toBe(1);

      const postCall = calls.find((c) => c.method === 'POST');
      expect(postCall?.body).toEqual([
        {
          month: expect.any(String),
          year: prevMonthDate.getFullYear(),
          search_term: 'أتاي',
          total_count: 3
        }
      ]);
      const delCall = calls.find((c) => c.method === 'DELETE');
      expect(delCall?.url).toContain('id=in.(21)');
      expect(delCall?.url).not.toContain('22');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('fetches archived rows with explicit columns from ear_archive', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          { id: 1, month: 'دجنبر', year: 2026, search_term: 'تيد ليمون', total_count: 15, created_at: '2026-12-19T00:00:00.000Z' }
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    try {
      const res = await fetchEarArchiveFromSupabase();
      expect(res.error).toBeNull();
      expect(res.rows).toHaveLength(1);
      expect(res.rows[0].month).toBe('دجنبر');
      expect(res.rows[0].total_count).toBe(15);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('consolidates split Arabic prefix words (e.g. "زنج" -> "زنجلان") into one single word', () => {
    const result = consolidateSearchTerms([
      { term: 'زنج', count: 1, createdAt: '2026-12-19T01:25:06.114Z' },
      { term: 'زنجلان', count: 1, createdAt: '2026-12-19T01:25:07.880Z' },
      { term: 'تيد ليمون', count: 2, createdAt: '2026-12-19T00:35:04.104Z' }
    ]);

    expect(result.map((r) => r.term)).toEqual(['تيد ليمون', 'زنجلان']);
    expect(result.some((r) => r.term === 'زنج')).toBe(false);
    expect(result.find((r) => r.term === 'زنجلان')?.count).toBe(1);
  });

  it('patches partial prefix in ear_requests when full word is completed instead of splitting', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, method, body });

      if (url.includes('/rest/v1/ear_requests?id=eq.5') && method === 'PATCH') {
        return new Response(
          JSON.stringify([{ id: 5, search_term: 'زنجلان', count: 1, created_at: '2026-12-19T01:25:07Z' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('[]', { status: 200 });
    });

    try {
      const res = await logMissingItemSearchToSupabase('زنجلان', {
        replacePreviousTerm: 'زنج',
        replaceRowId: 5
      });
      expect(res.success).toBe(true);
      expect(res.request?.itemName).toBe('زنجلان');
      expect(calls).toHaveLength(1);
      expect(calls[0].method).toBe('PATCH');
      expect(calls[0].body).toEqual({ search_term: 'زنجلان' });
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('tracks Website Eye visits, abandoned carts, and consolidated searches via bievmhnziumddtwmmgyz', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes(`/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}`) && method === 'POST') {
        return new Response(JSON.stringify([{ id: 1 }]), { status: 201 });
      }
      if (url.includes(`/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}`) && method === 'PATCH') {
        return new Response(JSON.stringify([{ id: 2 }]), { status: 200 });
      }
      if (url.includes(`/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}?select=`) && method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              event_type: 'visit',
              session_id: 's1',
              device_type: 'mobile',
              created_at: new Date().toISOString()
            },
            {
              id: 2,
              event_type: 'cart',
              session_id: 's1',
              device_type: 'mobile',
              cart_items: [{ name: 'زيت', quantity: 1, price: 20, lineTotal: 20 }],
              total_price: 20,
              status: 'abandoned',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            },
            {
              id: 3,
              event_type: 'cart',
              session_id: 's2',
              device_type: 'pc',
              cart_items: [{ name: 'أتاي', quantity: 1, price: 12, lineTotal: 12 }],
              total_price: 12,
              status: 'converted',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/ear_requests?select=') && method === 'GET') {
        return new Response(
          JSON.stringify([
            { id: 5, search_term: 'زنج', count: 1, created_at: '2026-12-19T01:25:06.114Z' },
            { id: 6, search_term: 'زنجلان', count: 1, created_at: '2026-12-19T01:25:07.880Z' }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('[]', { status: 200 });
    });

    try {
      const visitRes = await trackWebsiteVisitToSupabase({ sessionId: 's1', deviceType: 'mobile' });
      expect(visitRes.success).toBe(true);

      const cartRes = await syncWebsiteCartToSupabase({
        sessionId: 's1',
        deviceType: 'mobile',
        cartItems: [{ name: 'زيت', quantity: 1, price: 20, lineTotal: 20 }],
        totalPrice: 20,
        status: 'abandoned'
      });
      expect(cartRes.success).toBe(true);

      const data = await fetchWebsiteEyeDataFromSupabase();
      expect(data.visits).toHaveLength(1);
      expect(data.visits[0].device_type).toBe('mobile');
      expect(data.abandonedCarts).toHaveLength(1);
      expect(data.abandonedCarts[0].total_price).toBe(20);
      expect(data.searches.map((s) => s.term)).toEqual(['زنجلان']);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('detects traffic source from Google, Facebook, Instagram, WhatsApp, and Direct internet', () => {
    expect(detectWebsiteTrafficSource({ search: '?gclid=123', referrer: '' })).toBe('google');
    expect(detectWebsiteTrafficSource({ search: '', referrer: 'https://www.google.com/' })).toBe('google');

    expect(detectWebsiteTrafficSource({ search: '?fbclid=abc', referrer: '' })).toBe('facebook');
    expect(detectWebsiteTrafficSource({ search: '', referrer: 'https://l.facebook.com/l.php' })).toBe('facebook');
    expect(detectWebsiteTrafficSource({ search: '', referrer: '', userAgent: 'Mozilla/5.0 [FBAN/FBIOS;FBAV/400]' })).toBe('facebook');

    expect(detectWebsiteTrafficSource({ search: '?igshid=xyz', referrer: '' })).toBe('instagram');
    expect(detectWebsiteTrafficSource({ search: '', referrer: 'https://l.instagram.com/' })).toBe('instagram');
    expect(detectWebsiteTrafficSource({ search: '', referrer: '', userAgent: 'Mozilla/5.0 Instagram 300.0' })).toBe('instagram');

    expect(detectWebsiteTrafficSource({ search: '?utm_source=whatsapp', referrer: '' })).toBe('whatsapp');
    expect(detectWebsiteTrafficSource({ search: '', referrer: 'https://wa.me/' })).toBe('whatsapp');

    expect(detectWebsiteTrafficSource({ search: '', referrer: '' })).toBe('direct');
  });

  it('persists traffic_source with missing-column status fallback and parses both on fetch', async () => {
    let postAttempt = 0;
    const postedBodies: unknown[] = [];

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();

      if (url.includes(`/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}`) && method === 'POST') {
        postAttempt += 1;
        const parsed = JSON.parse(String(init?.body));
        postedBodies.push(parsed);
        if (postAttempt === 1) {
          return new Response(
            JSON.stringify({ code: 'PGRST204', message: "Could not find the 'traffic_source' column" }),
            { status: 400 }
          );
        }
        return new Response(JSON.stringify([{ id: 10, ...parsed }]), { status: 201 });
      }

      if (url.includes(`/rest/v1/${SUPABASE_WEBSITE_EYE_TABLE}?select=`) && method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: 10,
              event_type: 'visit',
              session_id: 's_wa',
              device_type: 'mobile',
              status: 'source:whatsapp',
              created_at: new Date().toISOString()
            },
            {
              id: 11,
              event_type: 'visit',
              session_id: 's_ig',
              device_type: 'mobile',
              traffic_source: 'instagram',
              status: 'active',
              created_at: new Date().toISOString()
            },
            {
              id: 12,
              event_type: 'visit',
              session_id: 's_pc',
              device_type: 'pc',
              traffic_source: 'google',
              status: 'active',
              created_at: new Date().toISOString()
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/rest/v1/ear_requests?select=') && method === 'GET') {
        return new Response(JSON.stringify([]), { status: 200 });
      }

      return new Response('[]', { status: 200 });
    });

    try {
      const res = await trackWebsiteVisitToSupabase({
        sessionId: 's_wa',
        deviceType: 'mobile',
        trafficSource: 'whatsapp'
      });
      expect(res.success).toBe(true);
      expect(postAttempt).toBe(2);
      expect(postedBodies[1]).toEqual({
        event_type: 'visit',
        session_id: 's_wa',
        device_type: 'mobile',
        status: 'source:whatsapp'
      });

      const fetched = await fetchWebsiteEyeDataFromSupabase();
      expect(fetched.visits.map((v) => v.traffic_source)).toEqual(['whatsapp', 'instagram', 'google']);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

