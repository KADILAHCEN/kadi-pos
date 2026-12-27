import { describe, expect, it, beforeEach } from 'vitest';
import {
  AI_ASSISTANT_THEME_STORAGE_KEY,
  AI_ASSISTANT_THEMES,
  AI_THEME_ORDER,
  computeAssistantVisualCockpit,
  loadAiAssistantThemePrefs,
  resolveEffectiveAiThemeId,
  saveAiAssistantThemePrefs
} from '../aiAssistantTheme';
import { computeStoreIntelligenceReport } from '../storeIntelligenceEngine';
import type { Customer, Order, Product } from '../../types';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, v);
    }
  };
}

describe('aiAssistantTheme', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: storage,
        dispatchEvent: () => true
      },
      configurable: true
    });
  });

  it('defines all 4 required styles with distinct visual tokens', () => {
    expect(AI_THEME_ORDER).toEqual([
      'emerald_night',
      'pro_dark',
      'pure_light',
      'bento_orange'
    ]);
    expect(AI_ASSISTANT_THEMES.emerald_night.nameAr).toBe('الأخضر الليلي');
    expect(AI_ASSISTANT_THEMES.pro_dark.nameAr).toBe('الاحترافي الداكن');
    expect(AI_ASSISTANT_THEMES.pure_light.nameAr).toBe('الفاتح النقي');
    expect(AI_ASSISTANT_THEMES.bento_orange.nameAr).toBe('البرتقالي بينتو');

    expect(AI_ASSISTANT_THEMES.pure_light.isDark).toBe(false);
    expect(AI_ASSISTANT_THEMES.bento_orange.isDark).toBe(true);

    const canvasBgs = new Set(AI_THEME_ORDER.map((id) => AI_ASSISTANT_THEMES[id].tokens.canvasBg));
    expect(canvasBgs.size).toBe(4);
  });

  it('persists and reloads theme, autoDayNight, fontScale, and monthly target in localStorage', () => {
    saveAiAssistantThemePrefs({
      themeId: 'bento_orange',
      autoDayNight: true,
      fontScale: 'lg',
      monthlyTargetOverride: 45000
    });

    const raw = window.localStorage.getItem(AI_ASSISTANT_THEME_STORAGE_KEY);
    expect(raw).toBeTruthy();

    const loaded = loadAiAssistantThemePrefs();
    expect(loaded).toEqual({
      themeId: 'bento_orange',
      autoDayNight: true,
      fontScale: 'lg',
      monthlyTargetOverride: 45000
    });
  });

  it('resolves effective theme based on autoDayNight time of day', () => {
    const noon = new Date(2026, 11, 27, 13, 0, 0);
    const night = new Date(2026, 11, 27, 22, 30, 0);

    expect(
      resolveEffectiveAiThemeId(
        { themeId: 'bento_orange', autoDayNight: false, fontScale: 'md' },
        noon
      )
    ).toBe('bento_orange');

    expect(
      resolveEffectiveAiThemeId(
        { themeId: 'bento_orange', autoDayNight: true, fontScale: 'md' },
        noon
      )
    ).toBe('pure_light');

    expect(
      resolveEffectiveAiThemeId(
        { themeId: 'bento_orange', autoDayNight: true, fontScale: 'md' },
        night
      )
    ).toBe('bento_orange');

    expect(
      resolveEffectiveAiThemeId(
        { themeId: 'pure_light', autoDayNight: true, fontScale: 'md' },
        night
      )
    ).toBe('emerald_night');
  });

  it('computes accurate read-only cockpit metrics synced with StoreIntelligenceReport', () => {
    const now = new Date(2026, 11, 27, 15, 0, 0);
    const products: Product[] = [
      {
        id: 'p1',
        name: 'حليب طازج',
        nameEn: 'Fresh Milk',
        sku: 'SKU-1',
        barcode: '111',
        price: 10,
        costPrice: 7,
        stock: 20,
        lowStockThreshold: 5,
        categoryId: 'c1',
        unitType: 'piece'
      },
      {
        id: 'p2',
        name: 'زيت زيتون',
        nameEn: 'Olive Oil',
        sku: 'SKU-2',
        barcode: '222',
        price: 80,
        costPrice: 60,
        stock: 15,
        lowStockThreshold: 3,
        categoryId: 'c1',
        unitType: 'piece'
      }
    ];
    const customers: Customer[] = [
      {
        id: 'cust1',
        name: 'رشيد التازي',
        phone: '0600000001',
        balance: 950,
        creditLimit: 500,
        totalSpent: 400,
        points: 0,
        tier: 'Silver',
        ordersCount: 2,
        createdAt: '2026-12-01T10:00:00.000Z'
      }
    ];
    const todayIso = new Date(2026, 11, 27, 11, 30, 0).toISOString();
    const yesterdayIso = new Date(2026, 11, 26, 19, 15, 0).toISOString();
    const orders: Order[] = [
      {
        id: 'o1',
        orderNumber: 'ORD-1',
        date: todayIso,
        grandTotal: 500,
        subtotal: 500,
        discountTotal: 0,
        taxTotal: 0,
        costTotal: 370,
        profitTotal: 130,
        cashierName: 'أمين',
        paymentMethod: 'cash',
        status: 'completed',
        items: [
          {
            productId: 'p1',
            productName: 'حليب طازج',
            quantity: 10,
            price: 10,
            costPrice: 7,
            total: 100,
            discount: 0
          },
          {
            productId: 'p2',
            productName: 'زيت زيتون',
            quantity: 5,
            price: 80,
            costPrice: 60,
            total: 400,
            discount: 0
          }
        ]
      },
      {
        id: 'o2',
        orderNumber: 'ORD-2',
        date: yesterdayIso,
        grandTotal: 250,
        subtotal: 250,
        discountTotal: 0,
        taxTotal: 0,
        costTotal: 175,
        profitTotal: 75,
        cashierName: 'أمين',
        paymentMethod: 'cash',
        status: 'completed',
        items: [
          {
            productId: 'p1',
            productName: 'حليب طازج',
            quantity: 25,
            price: 10,
            costPrice: 7,
            total: 250,
            discount: 0
          }
        ]
      }
    ];

    const report = computeStoreIntelligenceReport({
      products,
      categories: [{ id: 'c1', name: 'مواد غذائية', nameEn: 'Groceries', color: '#10b981' }],
      orders,
      customers,
      creditTransactions: [],
      supplierInvoices: [],
      expenses: [],
      currencySymbol: 'د.م'
    });

    const cockpit = computeAssistantVisualCockpit({
      products,
      orders,
      customers,
      report,
      monthlyTargetOverride: 1500,
      now
    });

    expect(cockpit.todayRevenue).toBe(500);
    expect(cockpit.todayProfit).toBe(130); // (100-70) + (400-300)
    expect(cockpit.weekRevenue).toBe(750);
    expect(cockpit.tomorrowForecast.expectedRevenue).toBeGreaterThan(0);
    expect(cockpit.storeHealth.score).toBeGreaterThan(0);
    expect(cockpit.storeHealth.score).toBeLessThanOrEqual(100);
    expect(cockpit.heatmap.rows.length).toBe(7);
    expect(cockpit.heatmap.hasOrders).toBe(true);
    expect(cockpit.monthlyTarget.targetRevenue).toBe(1500);
    expect(cockpit.monthlyTarget.currentRevenue).toBe(750);
    expect(cockpit.monthlyTarget.percent).toBe(50);
    expect(cockpit.riskiestDebt.hasDebt).toBe(true);
    expect(cockpit.riskiestDebt.customerName).toBe('رشيد التازي');
  });

  it('handles an empty store cleanly without fabricated numbers', () => {
    const report = computeStoreIntelligenceReport({
      products: [],
      categories: [],
      orders: [],
      customers: [],
      creditTransactions: [],
      supplierInvoices: [],
      expenses: [],
      currencySymbol: 'د.م'
    });

    const cockpit = computeAssistantVisualCockpit({
      products: [],
      orders: [],
      customers: [],
      report
    });

    expect(cockpit.storeHealth.score).toBe(0);
    expect(cockpit.tomorrowForecast.expectedRevenue).toBe(0);
    expect(cockpit.heatmap.hasOrders).toBe(false);
    expect(cockpit.riskiestDebt.hasDebt).toBe(false);
    expect(cockpit.stagnantItem.hasStagnant).toBe(false);
  });

  it('enforces 360px mobile overflow containment rules in global CSS and Smart Assistant components', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = process.cwd();

    const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
    expect(css).toContain('box-sizing: border-box');
    expect(css).toContain('overflow-x: hidden');
    expect(css).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
    expect(css).toContain('max-width: 100%');
    expect(css).toContain('min-width: 0');
    expect(css).toContain('overflow-wrap: break-word');
    expect(css).toContain('clamp(');

    const componentFiles = [
      'src/components/ai/AssistantVisualCockpit.tsx',
      'src/components/ai/StoreIntelligenceHub.tsx',
      'src/components/ai/AiAssistantView.tsx',
      'src/components/settings/AiAssistantThemeSettingsCard.tsx'
    ];

    for (const rel of componentFiles) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      expect(src).toContain('ai-two-col-grid');
      expect(src).toContain('ai-card-contain');
      expect(src).not.toContain('overflow-visible');
    }
  });
});
