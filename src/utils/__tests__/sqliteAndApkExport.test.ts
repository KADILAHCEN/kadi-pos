import { describe, expect, it, vi, beforeEach } from 'vitest';

const mockWriteFile = vi.fn().mockResolvedValue({ uri: 'file:///storage/emulated/0/Documents/KadiPOS/KADI-POS-2026-12-24.json' });
const mockShare = vi.fn().mockResolvedValue({ activityType: 'com.google.android.apps.docs' });
const mockIsNative = vi.fn(() => true);

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => mockIsNative()
  }
}));

vi.mock('@capacitor/filesystem', () => ({
  Filesystem: {
    writeFile: (...args: unknown[]) => mockWriteFile(...args),
    getUri: vi.fn().mockResolvedValue({ uri: 'file:///storage/emulated/0/Documents/KadiPOS/KADI-POS-2026-12-24.json' })
  },
  Directory: {
    Documents: 'DOCUMENTS',
    Data: 'DATA'
  },
  Encoding: {
    UTF8: 'utf8'
  }
}));

vi.mock('@capacitor/share', () => ({
  Share: {
    share: (...args: unknown[]) => mockShare(...args)
  }
}));

import { saveAndShareJsonBackupInApk } from '../fileExport';
import { buildCountsMatchCheck, extractOrderItemRows } from '../sqliteDb';
import type { Order } from '../../types';

describe('APK JSON export via Filesystem + Share', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsNative.mockReturnValue(true);
  });

  it('writes JSON to Documents/KadiPOS and invokes @capacitor/share without blob downloads inside APK', async () => {
    const createObjectUrlSpy = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: createObjectUrlSpy, revokeObjectURL: vi.fn() });

    const res = await saveAndShareJsonBackupInApk({
      content: JSON.stringify({ products: [{ id: 'p1' }] }),
      filename: 'KADI-POS-2026-12-24.json',
      stats: {
        productsCount: 1,
        ordersCount: 2,
        customersCount: 3,
        creditTransactionsCount: 4,
        stockMovementsCount: 5
      }
    });

    expect(mockWriteFile).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'KadiPOS/KADI-POS-2026-12-24.json',
        directory: 'DOCUMENTS',
        encoding: 'utf8',
        recursive: true
      })
    );
    expect(mockShare).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'file:///storage/emulated/0/Documents/KadiPOS/KADI-POS-2026-12-24.json'
      })
    );
    expect(createObjectUrlSpy).not.toHaveBeenCalled();
    expect(res.method).toBe('capacitor_filesystem_share');
    expect(res.savedPath).toBe('Documents/KadiPOS/KADI-POS-2026-12-24.json');
    expect(res.sizeBytes).toBeGreaterThan(0);
    expect(res.shared).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('sqliteDb migration helpers', () => {
  it('extracts order line items cleanly for order_items table', () => {
    const orders = [
      {
        id: 'ord-1',
        items: [
          { product: { id: 'p1', name: 'سكر', price: 10 }, quantity: 2, subtotal: 20 },
          { product: { id: 'p2', name: 'شاي', price: 25 }, quantity: 1, subtotal: 25 }
        ]
      }
    ] as unknown as Order[];

    const rows = extractOrderItemRows(orders);
    expect(rows).toHaveLength(2);
    expect(rows[0].order_id).toBe('ord-1');
    expect(rows[0].product_id).toBe('p1');
    expect(rows[0].qty).toBe(2);
    expect(rows[1].total).toBe(25);
  });

  it('validates before vs after row counts across all migrated tables', () => {
    const before = {
      products: 10,
      orders: 500,
      order_items: 1200,
      customers: 30,
      credit_transactions: 80,
      stock_movements: 650,
      sync_queue: 2
    };
    expect(buildCountsMatchCheck(before, { ...before })).toBe(true);
    expect(buildCountsMatchCheck(before, { ...before, orders: 200 })).toBe(false);
  });
});
