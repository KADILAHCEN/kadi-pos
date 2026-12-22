import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  callScanInvoiceEdgeFunction,
  resolveCloudinaryInvoiceConfig,
  resolveSupabaseClientConfig,
  saveScannedInvoiceToSupabase,
  uploadInvoiceImageToCloudinary
} from '../scanInvoiceService';

describe('scanInvoiceService (Cloudinary -> Supabase Edge Function scan-invoice -> Supabase DB)', () => {
  const originalFetch = globalThis.fetch;
  const originalSupabaseUrl = process.env.VITE_SUPABASE_URL;
  const originalSupabaseAnon = process.env.VITE_SUPABASE_ANON_KEY;

  beforeEach(() => {
    process.env.VITE_SUPABASE_URL = 'https://bievmhnziumddtwmmgyz.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-test-key';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalSupabaseUrl === undefined) delete process.env.VITE_SUPABASE_URL;
    else process.env.VITE_SUPABASE_URL = originalSupabaseUrl;
    if (originalSupabaseAnon === undefined) delete process.env.VITE_SUPABASE_ANON_KEY;
    else process.env.VITE_SUPABASE_ANON_KEY = originalSupabaseAnon;
    vi.restoreAllMocks();
  });

  it('uploads directly to Cloudinary unsigned endpoint (never /api/*)', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          secure_url: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/invoices/test.jpg',
          public_id: 'kadi-pos/invoices/test',
          bytes: 1234
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const cfg = resolveCloudinaryInvoiceConfig();
    const res = await uploadInvoiceImageToCloudinary(new Blob(['img'], { type: 'image/jpeg' }), 'inv.jpg');

    expect(res.secureUrl).toMatch(/^https:\/\/res\.cloudinary\.com\//);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0];
    expect(String(calledUrl)).toBe(
      `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`
    );
    expect(String(calledUrl)).not.toContain('/api/');
    expect(calledInit.method).toBe('POST');
    expect(calledInit.body).toBeInstanceOf(FormData);
  });

  it('calls Supabase Edge Function scan-invoice and sanitizes [{name, barcode, qty, price}]', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          model: 'gemini-helium',
          items: [
            { name: 'زيت المائدة 5 لتر', barcode: '٦١١١٢٤٥٦٧٨٩٠١', qty: 2, price: 92.5 },
            { name: '   ', barcode: '123456', qty: 1, price: 10 },
            { name: 'حليب كامل الدسم', barcode: '6111-2223-3344', qty: 0, price: 8.5 }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const res = await callScanInvoiceEdgeFunction(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/invoices/test.jpg'
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0];
    expect(String(calledUrl)).toBe(
      'https://bievmhnziumddtwmmgyz.supabase.co/functions/v1/scan-invoice'
    );
    expect(String(calledUrl)).not.toContain('/api/');
    expect(String(calledUrl)).not.toContain('generativelanguage.googleapis.com');
    expect(calledInit.headers.apikey).toBe(resolveSupabaseClientConfig().anonKey);
    expect(calledInit.headers.apikey.length).toBeGreaterThan(0);
    expect(res.items).toEqual([
      { name: 'زيت المائدة 5 لتر', barcode: '6111245678901', qty: 2, price: 92.5 },
      { name: 'حليب كامل الدسم', barcode: '611122233344', qty: 1, price: 8.5 }
    ]);
  });

  it('rejects non-Cloudinary URLs before calling scan-invoice', async () => {
    const mockFetch = vi.fn();
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    await expect(callScanInvoiceEdgeFunction('https://evil.example/image.jpg')).rejects.toThrow(
      /Cloudinary/i
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('surfaces first 200 chars when server returns HTML instead of JSON', async () => {
    const html = '<!doctype html><html lang="ar"><head><title>Error</title></head><body>Oops</body></html>';
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(html, { status: 200, headers: { 'Content-Type': 'text/html' } })
    );
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    await expect(
      callScanInvoiceEdgeFunction(
        'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/invoices/test.jpg'
      )
    ).rejects.toThrow(/<!doctype html>/i);
  });

  it('saves invoice header and items to Supabase scanned_invoices and scanned_invoice_items', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: 'uuid-inv-1' }]), {
          status: 201,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(new Response('', { status: 201 }));
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const saveRes = await saveScannedInvoiceToSupabase({
      imageUrl: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/invoices/test.jpg',
      supplierName: 'شركة الأطلس',
      invoiceNumber: 'INV-100',
      invoiceDate: '2026-12-22',
      totalAmount: 185,
      items: [{ name: 'زيت المائدة', barcode: '6111245678901', qty: 2, price: 92.5 }]
    });

    expect(saveRes).toEqual({ ok: true, invoiceId: 'uuid-inv-1' });
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(String(mockFetch.mock.calls[0][0])).toBe(
      'https://bievmhnziumddtwmmgyz.supabase.co/rest/v1/scanned_invoices'
    );
    expect(String(mockFetch.mock.calls[1][0])).toBe(
      'https://bievmhnziumddtwmmgyz.supabase.co/rest/v1/scanned_invoice_items'
    );
  });

  it('unwraps { success: true, data: [...] } with quantity / unit_price / ean / product_name aliases', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          supplier_name: 'شركة الأطلس',
          data: [
            {
              product_name: 'سكر سنيدة 2 كلغ',
              ean: '6111000011223',
              quantity: '٣',
              unit_price: '12,50 DH'
            },
            {
              title: 'أتاي السلطان',
              code_barre: '6111999988776',
              qte: 2,
              total: 36
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const res = await callScanInvoiceEdgeFunction(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/invoices/test.jpg'
    );

    expect(res.items).toEqual([
      { name: 'سكر سنيدة 2 كلغ', barcode: '6111000011223', qty: 3, price: 12.5 },
      { name: 'أتاي السلطان', barcode: '6111999988776', qty: 2, price: 18 }
    ]);
    expect(res.metadata?.supplierName).toBe('شركة الأطلس');
  });

  it('unwraps nested { success: true, invoice: { lines: [...] } } and markdown-fenced JSON strings', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            invoice: {
              lines: [
                { designation: 'دقيق ممتاز 5 كلغ', codeBarre: '6111444455556', quantite: 4, prix_unitaire: 24 }
              ]
            }
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: '```json\n[{"name":"حليب","barcode":"6111222233334","quantity":"2","unit_price":"9,50"}]\n```'
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const res1 = await callScanInvoiceEdgeFunction(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/invoices/test.jpg'
    );
    expect(res1.items).toEqual([
      { name: 'دقيق ممتاز 5 كلغ', barcode: '6111444455556', qty: 4, price: 24 }
    ]);

    const res2 = await callScanInvoiceEdgeFunction(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/invoices/test.jpg'
    );
    expect(res2.items).toEqual([
      { name: 'حليب', barcode: '6111222233334', qty: 2, price: 9.5 }
    ]);
  });

  it('throws on HTTP 200 with success: false and preserves rawResponse when items are empty', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false, error: 'Image unreadable' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, unexpected_key: [{ foo: 'bar' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      );
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    await expect(
      callScanInvoiceEdgeFunction(
        'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/invoices/test.jpg'
      )
    ).rejects.toThrow(/Image unreadable/);

    const emptyRes = await callScanInvoiceEdgeFunction(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi-pos/invoices/test.jpg'
    );
    expect(emptyRes.items).toEqual([]);
    expect(emptyRes.rawResponse).toEqual({
      success: true,
      unexpected_key: [{ foo: 'bar' }]
    });
  });
});
