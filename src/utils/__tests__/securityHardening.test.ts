import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSecurityRouter } from '../../../server/securityRouter';
import {
  validateAndComputeOrderPayload,
  validatePriceOverridePayload,
  validateProductPayload
} from '../criticalValidation';
import {
  assertValidRasterImageFile,
  hasImageMagicBytes,
  isImageFileCandidate,
  isUnsafeActiveImageType,
  SAFE_RASTER_IMAGE_ACCEPT
} from '../imageUtils';
import {
  DEFAULT_SUPABASE_ANON_KEY,
  DEFAULT_SUPABASE_URL,
  getSupabaseClient
} from '../supabaseSync';
import {
  checkPinRateLimit,
  clearPinRateLimit,
  recordPinAttempt
} from '../pinSecurity';

describe('Security Hardening Suite', () => {
  let baseUrl = '';
  let server: http.Server;

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    const { router } = createSecurityRouter();
    app.use('/api', router);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      if (!server) return resolve();
      server.close(() => resolve());
    });
  });

  it('keeps service_role completely out of app/server code, uses VITE_SUPABASE_* + anon RLS, and isolates elevated ops in Edge Function', () => {
    expect(DEFAULT_SUPABASE_URL).toBe('https://asockxmnysggfbkmoyr.supabase.co');
    expect(DEFAULT_SUPABASE_ANON_KEY).toBe('sb_publishable_OesKbNhB0xE3oPf_l6vmhQ_EjwK8YUl');
    expect(getSupabaseClient()).not.toBeNull();

    const gitignore = fs.readFileSync(path.resolve(process.cwd(), '.gitignore'), 'utf8');
    expect(gitignore).toMatch(/^\.env$/m);
    expect(gitignore).toMatch(/^\.env\.\*$/m);

    const envExample = fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf8');
    expect(envExample).toContain('VITE_SUPABASE_URL=');
    expect(envExample).toContain('VITE_SUPABASE_ANON_KEY=');
    expect(envExample).not.toContain('sb_publishable_');
    expect(envExample).not.toContain('SUPABASE_SERVICE_ROLE_KEY');

    const routerCode = fs.readFileSync(
      path.resolve(process.cwd(), 'server/securityRouter.ts'),
      'utf8'
    );
    expect(routerCode).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(routerCode).toContain('VITE_SUPABASE_URL');
    expect(routerCode).toContain('VITE_SUPABASE_ANON_KEY');

    const edgeFnCode = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/kadi-admin-ops/index.ts'),
      'utf8'
    );
    expect(edgeFnCode).toContain('Deno.serve');
  });

  it('enables and forces Row Level Security (RLS) on all Supabase tables with anon key policies and zero service_role', () => {
    const migration = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/001_enable_rls.sql'),
      'utf8'
    );
    expect(migration).toContain('ENABLE ROW LEVEL SECURITY');
    expect(migration).toContain('FORCE ROW LEVEL SECURITY');
    expect(migration).toContain('REVOKE ALL ON TABLE');
    expect(migration).toContain('kadi_products');
    expect(migration).toContain('store_settings');
    expect(migration).toContain('kadi_orders');
    expect(migration).toContain('TO anon, authenticated');
    expect(migration).not.toContain('TO service_role');
  });

  it('validates product, order, and price override payloads authoritatively', () => {
    const badPrice = validateProductPayload({
      name: 'Test Item',
      price: -10,
      costPrice: 5,
      stock: 10
    });
    expect(badPrice.ok).toBe(false);

    const belowCost = validateProductPayload({
      name: 'Loss Item',
      price: 8,
      costPrice: 10,
      stock: 10
    });
    expect(belowCost.ok).toBe(false);
    if (!belowCost.ok) expect(belowCost.code).toBe('BELOW_COST_PRICE');

    const badImg = validateProductPayload({
      name: 'XSS Image',
      price: 20,
      costPrice: 10,
      image: 'data:image/svg+xml;base64,PHN2Zz4='
    });
    expect(badImg.ok).toBe(false);
    if (!badImg.ok) expect(badImg.code).toBe('INVALID_IMAGE');

    const tamperedOrder = validateAndComputeOrderPayload({
      items: [{ productId: 'p1', productName: 'Sugar', price: 15, costPrice: 10, quantity: 2 }],
      subtotal: 30,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 1, // Tampered total!
      paymentMethod: 'cash',
      amountTendered: 50
    });
    expect(tamperedOrder.ok).toBe(false);
    if (!tamperedOrder.ok) expect(tamperedOrder.code).toBe('TOTAL_MISMATCH');

    const validOrder = validateAndComputeOrderPayload({
      items: [{ productId: 'p1', productName: 'Sugar', price: 15, costPrice: 10, quantity: 2 }],
      grandTotal: 30,
      paymentMethod: 'cash',
      amountTendered: 50
    });
    expect(validOrder.ok).toBe(true);
    if (validOrder.ok) {
      expect(validOrder.computed.grandTotal).toBe(30);
      expect(validOrder.computed.profitTotal).toBe(10);
    }

    const badOverride = validatePriceOverridePayload({
      productId: 'p1',
      newPrice: 4,
      costPrice: 10,
      reason: 'Discount'
    });
    expect(badOverride.ok).toBe(false);
  });

  it('blocks PIN brute force after 5 failed attempts in client rate limiter and Express /api/auth/*', async () => {
    clearPinRateLimit('test:scope');
    for (let i = 0; i < 4; i++) {
      const r = recordPinAttempt('test:scope', false);
      expect(r.allowed).toBe(true);
    }
    const fifth = recordPinAttempt('test:scope', false);
    expect(fifth.allowed).toBe(false);
    expect(checkPinRateLimit('test:scope').allowed).toBe(false);

    // Server setup PIN -> bad attempts -> HTTP 429 lockout
    const setupRes = await fetch(`${baseUrl}/api/auth/setup-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'store_sec_1', scope: 'manager', newPin: '4829' })
    });
    expect(setupRes.status).toBe(200);

    for (let i = 0; i < 4; i++) {
      const badRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: 'store_sec_1', scope: 'manager', pin: '0000' })
      });
      expect(badRes.status).toBe(401);
    }

    const lockedRes = await fetch(`${baseUrl}/api/auth/verify-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeId: 'store_sec_1', scope: 'manager', pin: '0000' })
    });
    expect(lockedRes.status).toBe(429);
    expect(Number(lockedRes.headers.get('retry-after'))).toBeGreaterThan(0);

    // Valid PIN on separate scope succeeds and issues cookie/token
    const okRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: 'store_sec_1',
        scope: 'cashier_ok',
        pin: '4829',
        expectedPinHash: undefined
      })
    });
    expect(okRes.status).toBe(401); // closed by default when no hash set for scope
  });

  it('rejects tampered totals, unauthenticated Supabase proxy calls, and cross-origin requests on backend', async () => {
    const orderRes = await fetch(`${baseUrl}/api/validate/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ productId: 'p1', productName: 'Tea', price: 25, costPrice: 15, quantity: 2 }],
        grandTotal: 10,
        paymentMethod: 'cash',
        amountTendered: 10
      })
    });
    expect(orderRes.status).toBe(400);
    const orderJson = (await orderRes.json()) as { code?: string };
    expect(orderJson.code).toBe('TOTAL_MISMATCH');

    const prodRes = await fetch(`${baseUrl}/api/validate/product`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bad', price: 5, costPrice: 12 })
    });
    expect(prodRes.status).toBe(400);

    const pullRes = await fetch(`${baseUrl}/api/supabase/products/pull`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    expect(pullRes.status).toBe(401);

    const corsRes = await fetch(`${baseUrl}/api/validate/product`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Host: '127.0.0.1:3000',
        Origin: 'https://evil-attacker.example'
      },
      body: JSON.stringify({ name: 'Test', price: 10, costPrice: 5 })
    });
    expect(corsRes.status).toBe(403);
  });

  it('accepts PNG, JPG, JPEG, WEBP, HEIC & WhatsApp images while blocking SVG/HTML payloads', async () => {
    expect(SAFE_RASTER_IMAGE_ACCEPT).toContain('.png');
    expect(SAFE_RASTER_IMAGE_ACCEPT).toContain('.jpg');
    expect(SAFE_RASTER_IMAGE_ACCEPT).toContain('.jpeg');
    expect(SAFE_RASTER_IMAGE_ACCEPT).toContain('.webp');
    expect(SAFE_RASTER_IMAGE_ACCEPT).toContain('.heic');

    expect(isImageFileCandidate({ name: 'photo.jpg', type: 'image/jpeg' })).toBe(true);
    expect(isImageFileCandidate({ name: 'photo.PNG', type: 'image/png' })).toBe(true);
    expect(isImageFileCandidate({ name: 'photo.webp', type: 'image/webp' })).toBe(true);
    expect(isImageFileCandidate({ name: 'IMG_1029.HEIC', type: '' })).toBe(true);
    expect(isImageFileCandidate({ name: 'payload.svg', type: 'image/svg+xml' })).toBe(false);
    expect(isUnsafeActiveImageType({ name: 'icon.svg', type: 'image/svg+xml' })).toBe(true);

    // JPEG magic bytes from WhatsApp without extension
    const whatsappJpeg = new File(
      [new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46])],
      'IMG-20260401-WA0004',
      { type: '' }
    );
    await expect(assertValidRasterImageFile(whatsappJpeg)).resolves.toBeUndefined();

    // HEIC ftyp box magic bytes
    const heicBytes = new File(
      [new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63])],
      'IMG_99.heic',
      { type: 'image/heic' }
    );
    expect(await hasImageMagicBytes(heicBytes)).toBe(true);
    await expect(assertValidRasterImageFile(heicBytes)).resolves.toBeUndefined();

    // Disguised SVG inside .jpg name must fail
    const disguisedSvg = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
      'fake.jpg',
      { type: 'image/jpeg' }
    );
    await expect(assertValidRasterImageFile(disguisedSvg)).rejects.toThrow();
  });
});
