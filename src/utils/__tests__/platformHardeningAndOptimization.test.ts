import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createApiCallerProofMiddleware,
  createSecurityRouter
} from '../../../server/securityRouter';
import { createCloudinaryRouter } from '../../../server/cloudinaryRouter';
import {
  DEFAULT_PRAYER_SETTINGS,
  getSelectedAdhanAudioUrls
} from '../adhanAudio';
import { syncNativeAdhanNotifications } from '../adhanNativeScheduler';
import { loadLocalAuditLogs, recordAuditEvent } from '../auditLog';

describe('Platform Hardening, Bundle Optimization & Reliability Suite', () => {
  let tmpDir = '';
  let securityStateFile = '';
  let server: http.Server | null = null;
  let baseUrl = '';

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kadi-security-test-'));
    securityStateFile = path.join(tmpDir, '.kadi-security-state.json');

    const app = express();
    app.use(express.json());
    const { router: securityRouter, state } = createSecurityRouter(undefined, {
      persistencePath: securityStateFile
    });
    app.use('/api', securityRouter);
    app.use(
      '/api',
      createCloudinaryRouter({
        securityState: state,
        enforceCallerProof: true
      })
    );
    app.post('/api/ai/test-echo', createApiCallerProofMiddleware(state), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server?.address();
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
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('persists PIN hashes across backend restarts and verifies against disk state', async () => {
    const setupRes = await fetch(`${baseUrl}/api/auth/setup-pin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({
        newPin: '4321',
        scope: 'manager',
        storeId: 'test_store_persist'
      })
    });
    expect(setupRes.status).toBe(200);
    expect(fs.existsSync(securityStateFile)).toBe(true);

    // Boot a brand-new server instance reading only from the persisted file
    const app2 = express();
    app2.use(express.json());
    const { router: router2 } = createSecurityRouter(undefined, {
      persistencePath: securityStateFile
    });
    app2.use('/api', router2);

    const server2 = await new Promise<http.Server>((resolve) => {
      const s = app2.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr2 = server2.address();
    const url2 = addr2 && typeof addr2 === 'object' ? `http://127.0.0.1:${addr2.port}` : '';

    try {
      const verifyOk = await fetch(`${url2}/api/auth/verify-pin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          pin: '4321',
          scope: 'manager',
          storeId: 'test_store_persist'
        })
      });
      expect(verifyOk.status).toBe(200);
      const bodyOk = (await verifyOk.json()) as { ok?: boolean; token?: string };
      expect(bodyOk.ok).toBe(true);
      expect(typeof bodyOk.token).toBe('string');

      const verifyBad = await fetch(`${url2}/api/auth/verify-pin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          pin: '9999',
          scope: 'manager',
          storeId: 'test_store_persist'
        })
      });
      expect(verifyBad.status).toBe(401);
    } finally {
      await new Promise<void>((resolve) => server2.close(() => resolve()));
    }
  });

  it('rejects raw proof-less callers on protected AI and Cloudinary routes while allowing X-Requested-With / Bearer JWT', async () => {
    const rawAi = await fetch(`${baseUrl}/api/ai/test-echo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ping: true })
    });
    expect(rawAi.status).toBe(401);

    const rawUpload = await fetch(`${baseUrl}/api/cloudinary/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=' })
    });
    expect(rawUpload.status).toBe(401);

    const xhrAi = await fetch(`${baseUrl}/api/ai/test-echo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({ ping: true })
    });
    expect(xhrAi.status).toBe(200);

    // Sign in and verify valid Bearer token also passes caller proof even without X-Requested-With
    const loginRes = await fetch(`${baseUrl}/api/auth/verify-pin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({
        pin: '4321',
        scope: 'manager',
        storeId: 'test_store_persist'
      })
    });
    const loginJson = (await loginRes.json()) as { token?: string };
    expect(loginJson.token).toBeTruthy();

    const bearerAi = await fetch(`${baseUrl}/api/ai/test-echo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginJson.token}`
      },
      body: JSON.stringify({ ping: true })
    });
    expect(bearerAi.status).toBe(200);
  });

  it('caches only selected Adhan voices + short chime and skips native scheduling cleanly on web/node', async () => {
    const urls = getSelectedAdhanAudioUrls({
      ...DEFAULT_PRAYER_SETTINGS,
      regularVoice: 'morocco',
      fajrVoice: 'fajr_makkah'
    });
    expect(urls).toContain('/audio/adhan/short_alert.mp3');
    expect(urls).toContain('/audio/adhan/morocco.mp3');
    expect(urls).toContain('/audio/adhan/fajr_makkah.mp3');
    // Unused voices must NOT be prewarmed unless chosen
    expect(urls).not.toContain('/audio/adhan/madinah.mp3');
    expect(urls).not.toContain('/audio/adhan/makkah.mp3');

    const scheduled = await syncNativeAdhanNotifications(DEFAULT_PRAYER_SETTINGS);
    expect(scheduled).toBe(0);
  });

  it('records immutable audit events locally when cloud sync is disabled and loads them back', async () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        }
      }
    };

    try {
      const created = await recordAuditEvent({
        action: 'price_override',
        actor: 'admin@kadi.ma',
        details: 'تعديل تجريبي للتحقق',
        syncToCloud: false
      });
      expect(created.id).toMatch(/^audit_/);
      expect(created.action).toBe('price_override');
      const logs = loadLocalAuditLogs();
      expect(logs.length).toBe(1);
      expect(logs[0]?.details).toBe('تعديل تجريبي للتحقق');
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it('removes static lazy-chunk conflicts and keeps tesseract/scanner/edit-modal dynamically loaded', () => {
    const checks: Array<{ file: string; forbiddenStaticImport: RegExp }> = [
      {
        file: 'src/components/pos/ProductGrid.tsx',
        forbiddenStaticImport: /^import\s+EditProductModal\s+from/m
      },
      {
        file: 'src/components/inventory/InventoryView.tsx',
        forbiddenStaticImport: /^import\s+(?:BarcodeScannerModal|EditProductModal)\s+from/m
      },
      {
        file: 'src/components/pos/AddProductModal.tsx',
        forbiddenStaticImport: /^import\s+BarcodeScannerModal\s+from/m
      },
      {
        file: 'src/components/pos/EditProductModal.tsx',
        forbiddenStaticImport: /^import\s+BarcodeScannerModal\s+from/m
      },
      {
        file: 'src/components/remote/ScanPublishView.tsx',
        forbiddenStaticImport: /^import\s+BarcodeScannerModal\s+from/m
      },
      {
        file: 'src/components/inventory/PurchaseInvoiceScanModal.tsx',
        forbiddenStaticImport: /^import\s+BarcodeScannerModal\s+from/m
      },
      {
        file: 'src/components/inventory/StocktakePanel.tsx',
        forbiddenStaticImport: /^import\s+BarcodeScannerModal\s+from/m
      },
      {
        file: 'src/utils/offlineInvoiceOcr.ts',
        forbiddenStaticImport: /^import\s*\{[^}]*createWorker[^}]*\}\s*from\s*['"]tesseract\.js['"]/m
      }
    ];

    for (const check of checks) {
      const content = fs.readFileSync(path.resolve(process.cwd(), check.file), 'utf8');
      expect(content, `${check.file} still contains static chunk-breaking import`).not.toMatch(
        check.forbiddenStaticImport
      );
    }

    const supabaseSyncContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/supabaseSync.ts'),
      'utf8'
    );
    expect(supabaseSyncContent).not.toMatch(/\bas\s+any\b/);
  });
});
