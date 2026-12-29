import { afterEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
import {
  buildAuditSummaryForReport,
  classifyWhatsAppNumberStatus,
  grantTechnicalMonitorPinSession,
  hasTechnicalMonitorPinSession,
  isTechnicalMonitorAccessGranted,
  isTechnicalMonitorAdmin,
  revokeTechnicalMonitorPinSession,
  runTechnicalMonitorScan,
  TECHNICAL_MONITOR_ADMIN_EMAIL,
  TECHNICAL_MONITOR_PIN_SESSION_TTL_MS
} from '../technicalMonitor';

describe('Technical Monitor (المراقب التقني) Level 1', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('strictly restricts admin access to verified kadilahcen@gmail.com account only', () => {
    expect(isTechnicalMonitorAdmin(null)).toBe(false);
    expect(
      isTechnicalMonitorAdmin({
        email: TECHNICAL_MONITOR_ADMIN_EMAIL,
        emailVerified: true,
        isAnonymous: true
      } as User)
    ).toBe(false);
    expect(
      isTechnicalMonitorAdmin({
        email: TECHNICAL_MONITOR_ADMIN_EMAIL,
        emailVerified: false,
        isAnonymous: false
      } as User)
    ).toBe(false);
    expect(
      isTechnicalMonitorAdmin({
        email: 'other@example.com',
        emailVerified: true,
        isAnonymous: false
      } as User)
    ).toBe(false);
    expect(
      isTechnicalMonitorAdmin({
        email: 'KADILAHCEN@GMAIL.COM',
        emailVerified: true,
        isAnonymous: false
      } as User)
    ).toBe(true);
  });

  it('grants Technical Monitor access via time-limited Manager PIN session without weakening email check', () => {
    revokeTechnicalMonitorPinSession();
    expect(hasTechnicalMonitorPinSession()).toBe(false);
    expect(isTechnicalMonitorAccessGranted(null)).toBe(false);

    const t0 = 50_000_000;
    grantTechnicalMonitorPinSession(t0);
    expect(hasTechnicalMonitorPinSession(t0 + 1000)).toBe(true);
    expect(isTechnicalMonitorAccessGranted(null, t0 + 1000)).toBe(true);
    // Strict email check MUST remain false when no verified admin email exists
    expect(isTechnicalMonitorAdmin(null)).toBe(false);

    // Expires after TTL
    expect(
      hasTechnicalMonitorPinSession(t0 + TECHNICAL_MONITOR_PIN_SESSION_TTL_MS + 1)
    ).toBe(false);

    // Explicit revoke locks immediately
    grantTechnicalMonitorPinSession(t0);
    revokeTechnicalMonitorPinSession();
    expect(isTechnicalMonitorAccessGranted(null, t0 + 100)).toBe(false);
  });

  it('classifies WhatsApp numbers into empty, placeholder_default, invalid, and real_configured', () => {
    expect(classifyWhatsAppNumberStatus('')).toBe('empty');
    expect(classifyWhatsAppNumberStatus('   ')).toBe('empty');
    expect(classifyWhatsAppNumberStatus('+212661234567')).toBe('placeholder_default');
    expect(classifyWhatsAppNumberStatus('0600000000')).toBe('placeholder_default');
    expect(classifyWhatsAppNumberStatus('abc123')).toBe('invalid');
    expect(classifyWhatsAppNumberStatus('0655443322')).toBe('real_configured');
    expect(classifyWhatsAppNumberStatus('212655443322')).toBe('real_configured');
  });

  it('runs a strictly read-only Level 1 scan, detects parity/image/cost issues, never leaks secrets, and produces Level 2 preview proposals', async () => {
    const methodsSeen: string[] = [];
    const sbRows = [
      {
        id: 'p1',
        name: 'Product One',
        price: 25,
        stock: 5,
        image_url: 'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/slot_002/img_1.jpg',
        is_published: true
      },
      {
        id: 'p2',
        name: 'Product Two',
        price: 30,
        stock: 4,
        image_url: 'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/slot_002/img_1.jpg',
        is_published: true
      },
      {
        id: 'p3',
        name: 'No Photo Item',
        price: 0,
        stock: 2,
        image_url: null,
        is_published: true
      }
    ];

    const cfRows = [
      {
        id: 'p1',
        name: 'Product One',
        price: 25,
        image_url: 'https://res.cloudinary.com/demo/image/upload/v1/kadi_pos/slot_005/img_1.jpg'
      }
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        const method = String(init?.method || 'GET').toUpperCase();
        methodsSeen.push(method);

        if (url.includes('/rest/v1/kadi_products?select=id&limit=1')) {
          return new Response(JSON.stringify([{ id: 'p1' }]), {
            status: 206,
            headers: { 'Content-Range': '0-0/3' }
          });
        }
        if (url.includes('/rest/v1/kadi_products?')) {
          return new Response(JSON.stringify(sbRows), { status: 200 });
        }
        if (url.includes('/rest/v1/store_settings?')) {
          return new Response(JSON.stringify([{ id: '1', store_name: 'Shop', phone: '06' }]), {
            status: 206,
            headers: { 'Content-Range': '0-0/32' }
          });
        }
        if (url.includes('res.cloudinary.com')) {
          return new Response(null, {
            status: 200,
            headers: { 'content-type': 'image/jpeg', 'content-length': '20480' }
          });
        }
        if (url.endsWith('/health')) {
          return new Response(
            JSON.stringify({ ok: true, engine: 'd1', d1Bound: true, kvPreserved: true, secretConfigured: true }),
            { status: 200 }
          );
        }
        if (url.includes('/products?scope=pos')) {
          return new Response(JSON.stringify({ ok: false, error: 'Clé incorrecte' }), { status: 403 });
        }
        if (url.endsWith('/')) {
          return new Response(JSON.stringify(cfRows), {
            status: 200,
            headers: { 'cache-control': 'no-store' }
          });
        }
        return new Response('Not Found', { status: 404 });
      })
    );

    const report = await runTechnicalMonitorScan({
      settings: { whatsappCatalogPhone: '', whatsappBusinessPhone: '+212661234567' },
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_secret_never_printed',
      workerUrl: 'https://worker.test'
    });

    // Strictly read-only HTTP verbs ONLY
    expect(methodsSeen.every((m) => m === 'GET' || m === 'HEAD')).toBe(true);
    expect(report.permissionLevel).toBe(1);
    expect(report.supabase.publishedCount).toBe(3);
    expect(report.supabase.totalCount).toBe(3);
    expect(report.supabase.missingImages).toHaveLength(1);
    expect(report.supabase.duplicateImages).toHaveLength(1);
    expect(report.supabase.badPrices).toHaveLength(1);
    expect(report.supabase.anonCanReadCost).toBe(false);
    expect(report.cloudflare.posGuardProtected).toBe(true);
    expect(report.findings.some((f) => f.id === 'sec_cost_protected')).toBe(true);
    expect(report.findings.some((f) => f.id === 'sec_cost_exposed')).toBe(false);
    expect(report.supabase.storeSettingsCount).toBe(32);
    expect(report.supabase.storeSettingsHasWhatsappColumn).toBe(false);
    expect(report.cloudflare.productCount).toBe(1);
    expect(report.cloudflare.parity.isExactMatch).toBe(false);
    expect(report.cloudflare.parity.missingInCloudflare).toHaveLength(2);
    expect(report.cloudflare.parity.imageMismatches).toHaveLength(1);
    expect(report.level2Proposals).toHaveLength(1);
    expect(report.level2Proposals[0].proposedValue).toContain('slot_005/img_1.jpg');
    expect(report.settingsAndEnv.whatsappBusinessPhoneStatus).toBe('placeholder_default');

    // Verify NO secret value, NO manual SQL instruction in security finding, and NO cost value appear in report
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain('sb_publishable_secret_never_printed');
    expect(serialized).not.toContain('select=id,cost');
    const secFinding = report.findings.find(
      (f) => f.id === 'sec_cost_protected' || f.id === 'sec_cost_exposed'
    );
    expect(secFinding).toBeTruthy();
    expect(JSON.stringify(secFinding)).not.toContain('SQL');
    const summary = buildAuditSummaryForReport(report);
    expect(summary.length).toBeLessThanOrEqual(500);
    expect(summary).toContain('SB=3 CF=1');
    expect(summary).not.toContain('sb_publishable_secret_never_printed');
  });

  it('distinguishes real Supabase error (HTTP/code/message + RLS) from empty_zero and ok, and never leaks keys', async () => {
    // Case A: HTTP 403 RLS error with secret accidentally echoed in body
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/rest/v1/kadi_products?select=id&limit=1')) {
          return new Response(JSON.stringify({ code: '42501', message: 'permission denied' }), {
            status: 403
          });
        }
        if (url.includes('/rest/v1/kadi_products?')) {
          return new Response(
            JSON.stringify({
              code: '42501',
              message: 'permission denied for table kadi_products with sb_publishable_SHOULD_REDACT',
              hint: 'grant select to anon'
            }),
            { status: 403 }
          );
        }
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ ok: true, engine: 'd1' }), { status: 200 });
        }
        if (url.endsWith('/')) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      })
    );

    const errReport = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_SHOULD_REDACT',
      workerUrl: 'https://worker.test'
    });
    expect(errReport.supabase.fetchStatus).toBe('error');
    expect(errReport.supabase.rlsBlocked).toBe(true);
    expect(errReport.supabase.errorHttpStatus).toBe(403);
    expect(errReport.supabase.errorCode).toBe('42501');
    expect(errReport.supabase.error).toContain('HTTP 403');
    expect(errReport.supabase.error).toContain('code=42501');
    expect(errReport.supabase.error).not.toContain('sb_publishable_SHOULD_REDACT');
    expect(errReport.findings.some((f) => f.id === 'sb_rls_blocked')).toBe(true);
    expect(errReport.findings.some((f) => f.id === 'sb_missing_env')).toBe(false);

    // Case B: HTTP 200 returning empty array -> empty_zero (NOT error, NOT missing_env)
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/rest/v1/kadi_products?select=id&limit=1')) {
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'Content-Range': '*/0' }
          });
        }
        if (url.includes('/rest/v1/kadi_products?')) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ ok: true, engine: 'd1' }), { status: 200 });
        }
        if (url.endsWith('/')) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      })
    );

    const zeroReport = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test'
    });
    expect(zeroReport.supabase.fetchStatus).toBe('empty_zero');
    expect(zeroReport.supabase.reachable).toBe(true);
    expect(zeroReport.findings.some((f) => f.id === 'sb_empty_zero')).toBe(true);
    expect(zeroReport.findings.some((f) => f.id === 'sb_missing_env')).toBe(false);
  });

  it('resolves Cloudflare engine and worker version from /health JSON or response headers without returning unknown', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/rest/v1/')) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (url.endsWith('/health')) {
          return new Response('Not Found', {
            status: 404,
            headers: {
              'X-Worker-Name': 'souk-publish',
              'X-Worker-Version': '2026.12.28-2',
              'X-Worker-Engine': 'supabase-live'
            }
          });
        }
        if (url.endsWith('/')) {
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'X-Data-Source': 'supabase-live' }
          });
        }
        return new Response('Not Found', { status: 404 });
      })
    );

    const report = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test'
    });
    expect(report.cloudflare.workerName).toBe('souk-publish');
    expect(report.cloudflare.workerVersion).toBe('2026.12.28-2');
    expect(report.cloudflare.engine).toBe('supabase-live');
  });

  it('flags red sec_cost_exposed and cf_cost_leak if unauthenticated GET /products?scope=pos returns cost', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/rest/v1/')) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ ok: true, engine: 'supabase-live', version: '2026.12.28-3' }), {
            status: 200
          });
        }
        if (url.includes('/products?scope=pos')) {
          return new Response(JSON.stringify([{ id: 'p1', name: 'Tea', price: 20, cost: 14 }]), { status: 200 });
        }
        if (url.endsWith('/')) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      })
    );

    const report = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test'
    });
    expect(report.supabase.anonCanReadCost).toBe(true);
    expect(report.cloudflare.posGuardProtected).toBe(false);
    expect(report.findings.some((f) => f.id === 'sec_cost_exposed' && f.severity === 'red')).toBe(true);
    expect(report.findings.some((f) => f.id === 'cf_cost_leak' && f.severity === 'red')).toBe(true);
  });

  it('ignores Cloudinary version (v123456) and http/https differences in image parity while still catching real mismatches', async () => {
    const sbRows = [
      {
        id: 'p-ver',
        name: 'Shampoo',
        price: 39,
        stock: 2,
        image_url:
          'http://res.cloudinary.com/jrrehjj6/image/upload/v1798552268/kadi_pos/p-ver/img_1.jpg',
        is_published: true
      },
      {
        id: 'p-real-diff',
        name: 'Knee Support',
        price: 47,
        stock: 3,
        image_url:
          'https://res.cloudinary.com/jrrehjj6/image/upload/c_limit,w_800,h_800,q_75,f_jpg/v1797946888/kadi-pos/prod-1797946886442_slot_1_1797946886839_41.jpg',
        is_published: true
      }
    ];
    const cfRows = [
      {
        id: 'p-ver',
        name: 'Shampoo',
        price: 39,
        image_url:
          'https://res.cloudinary.com/jrrehjj6/image/upload/v9999999999/kadi_pos/p-ver/img_1.jpg'
      },
      {
        id: 'p-real-diff',
        name: 'Knee Support',
        price: 47,
        image_url: ''
      }
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/rest/v1/kadi_products?select=id&limit=1')) {
          return new Response(JSON.stringify([{ id: 'p-ver' }]), {
            status: 200,
            headers: { 'Content-Range': '0-0/2' }
          });
        }
        if (url.includes('/rest/v1/kadi_products?')) {
          return new Response(JSON.stringify(sbRows), { status: 200 });
        }
        if (url.includes('/rest/v1/store_settings')) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ ok: true, engine: 'supabase-live', version: '2026.12.29-3' }), {
            status: 200
          });
        }
        if (url.includes('/products?scope=pos')) {
          return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
        }
        if (url.endsWith('/')) {
          return new Response(JSON.stringify(cfRows), { status: 200 });
        }
        return new Response('ok', { status: 200 });
      })
    );

    const report = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test'
    });

    expect(report.cloudflare.parity.imageMismatches).toHaveLength(1);
    expect(report.cloudflare.parity.imageMismatches[0].id).toBe('p-real-diff');
  });

  it('does not warn on slow (<400KB) images and clears all three warnings when whatsapp_catalog_phone column and number are configured', async () => {
    const validImg = 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/p-1/img_1.jpg';
    const sbRows = [
      { id: 'p-1', name: 'Item 1', price: 20, stock: 5, image_url: validImg, is_published: true }
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (init?.method === 'HEAD') {
          return new Response(null, {
            status: 200,
            headers: { 'content-length': String(40 * 1024), 'content-type': 'image/jpeg' }
          });
        }
        if (url.includes('/rest/v1/kadi_products?select=id&limit=1')) {
          return new Response(JSON.stringify([{ id: 'p-1' }]), {
            status: 200,
            headers: { 'Content-Range': '0-0/1' }
          });
        }
        if (url.includes('/rest/v1/kadi_products?')) {
          return new Response(JSON.stringify(sbRows), { status: 200 });
        }
        if (url.includes('/rest/v1/store_settings')) {
          return new Response(
            JSON.stringify([{ id: 11, store_name: 'Shop', whatsapp_catalog_phone: '212611223344' }]),
            { status: 200, headers: { 'Content-Range': '0-0/1' } }
          );
        }
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ ok: true, engine: 'supabase-live', version: '2026.12.29-3' }), {
            status: 200
          });
        }
        if (url.includes('/products?scope=pos')) {
          return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403 });
        }
        if (url.endsWith('/')) {
          return new Response(JSON.stringify(sbRows), { status: 200 });
        }
        return new Response('ok', { status: 200 });
      })
    );

    const report = await runTechnicalMonitorScan({
      settings: { whatsappCatalogPhone: '212611223344' },
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test'
    });

    expect(report.cloudinary.heavyUrls).toHaveLength(0);
    expect(report.findings.some((f) => f.id === 'cld_perf')).toBe(false);
    expect(report.findings.some((f) => f.id === 'wa_empty')).toBe(false);
    expect(report.findings.some((f) => f.id === 'sb_settings_no_wa_col')).toBe(false);
    expect(report.findings.some((f) => f.id === 'wa_ok' && f.severity === 'green')).toBe(true);
    expect(report.supabase.storeSettingsHasWhatsappColumn).toBe(true);
  });

  it('distinguishes offline, sync_off, both together, all Failed to fetch, real HTTP 401/500 faults, and recovery message', async () => {
    const fetchSpy = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', fetchSpy);

    // 1) Sync off alone -> zero fetches, gray, non-fault
    const syncOff = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test',
      isOnline: true,
      syncEnabled: false
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(syncOff.diagnostic.state).toBe('sync_off');
    expect(syncOff.diagnostic.severity).toBe('gray');
    expect(syncOff.diagnostic.message).toBe('المزامنة متوقفة من عندك، شعلها باش نفحص');
    expect(syncOff.diagnostic.isRealFault).toBe(false);
    expect(syncOff.diagnostic.shouldRecordInFaultLog).toBe(false);
    expect(buildAuditSummaryForReport(syncOff)).toContain('حدث عادي');

    // 2) Offline alone -> zero fetches, gray, non-fault
    const offline = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test',
      isOnline: false,
      syncEnabled: true
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(offline.diagnostic.state).toBe('offline');
    expect(offline.diagnostic.severity).toBe('gray');
    expect(offline.diagnostic.message).toBe('الإنترنت متوقفة عن التطبيق، الفحص ما كملش');
    expect(offline.diagnostic.isRealFault).toBe(false);
    expect(offline.diagnostic.shouldRecordInFaultLog).toBe(false);

    // 3) Both off together -> exact combined order, zero fetches
    const bothOff = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test',
      isOnline: false,
      syncEnabled: false
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(bothOff.diagnostic.state).toBe('sync_off_and_offline');
    expect(bothOff.diagnostic.severity).toBe('gray');
    expect(bothOff.diagnostic.message).toBe('المزامنة موقفة من عندك، والإنترنت مقطوعة');
    expect(bothOff.diagnostic.isRealFault).toBe(false);
    expect(bothOff.diagnostic.shouldRecordInFaultLog).toBe(false);

    // 4) navigator.onLine true, but ALL services throw Failed to fetch -> offline (gray, NOT fault)
    const allFailed = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test',
      isOnline: true,
      syncEnabled: true
    });
    expect(fetchSpy).toHaveBeenCalled();
    expect(allFailed.diagnostic.state).toBe('offline');
    expect(allFailed.diagnostic.severity).toBe('gray');
    expect(allFailed.diagnostic.message).toBe('الإنترنت متوقفة عن التطبيق، الفحص ما كملش');
    expect(allFailed.diagnostic.isRealFault).toBe(false);
    expect(allFailed.diagnostic.shouldRecordInFaultLog).toBe(false);

    // 5) Real HTTP fault (401 on Supabase while Worker returns 200) -> RED, names service + code
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/rest/v1/kadi_products')) {
          return new Response(JSON.stringify({ message: 'Invalid API key' }), { status: 401 });
        }
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ ok: true, engine: 'supabase-live', version: '2026.12.29-3' }), {
            status: 200
          });
        }
        if (url.includes('/products?scope=pos')) {
          return new Response('forbidden', { status: 403 });
        }
        if (url.endsWith('/')) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        return new Response('ok', { status: 200 });
      })
    );
    const realFault = await runTechnicalMonitorScan({
      settings: {},
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test',
      isOnline: true,
      syncEnabled: true
    });
    expect(realFault.diagnostic.state).toBe('service_error');
    expect(realFault.diagnostic.severity).toBe('red');
    expect(realFault.diagnostic.isRealFault).toBe(true);
    expect(realFault.diagnostic.shouldRecordInFaultLog).toBe(true);
    expect(realFault.diagnostic.message).toContain('Supabase (HTTP 401)');

    // 6) Recovery scan when healthy -> exact recovery message
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (init?.method === 'HEAD') {
          return new Response(null, {
            status: 200,
            headers: { 'content-length': '20000', 'content-type': 'image/jpeg' }
          });
        }
        if (url.includes('/rest/v1/kadi_products')) {
          return new Response(
            JSON.stringify([
              {
                id: 'p1',
                name: 'Item',
                price: 20,
                stock: 5,
                image_url: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/p1/img_1.jpg',
                is_published: true
              }
            ]),
            { status: 200, headers: { 'Content-Range': '0-0/1' } }
          );
        }
        if (url.includes('/rest/v1/store_settings')) {
          return new Response(
            JSON.stringify([{ id: 1, whatsapp_catalog_phone: '212611223344' }]),
            { status: 200, headers: { 'Content-Range': '0-0/1' } }
          );
        }
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ ok: true, engine: 'supabase-live', version: '2026.12.29-3' }), {
            status: 200
          });
        }
        if (url.includes('/products?scope=pos')) {
          return new Response('forbidden', { status: 403 });
        }
        if (url.endsWith('/')) {
          return new Response(
            JSON.stringify([
              {
                id: 'p1',
                name: 'Item',
                price: 20,
                image_url: 'https://res.cloudinary.com/jrrehjj6/image/upload/v1/kadi_pos/p1/img_1.jpg'
              }
            ]),
            { status: 200, headers: { 'cache-control': 'public, max-age=10' } }
          );
        }
        return new Response('ok', { status: 200 });
      })
    );
    const recovered = await runTechnicalMonitorScan({
      settings: { whatsappCatalogPhone: '212611223344' },
      scannedBy: TECHNICAL_MONITOR_ADMIN_EMAIL,
      supabaseUrl: 'https://test.supabase.co',
      supabaseAnonKey: 'sb_publishable_test',
      workerUrl: 'https://worker.test',
      isOnline: true,
      syncEnabled: true,
      isRecoveryScan: true
    });
    expect(recovered.diagnostic.state).toBe('healthy');
    expect(recovered.diagnostic.message).toBe('رجع الاتصال، كلشي خدام');
  });
});
