import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearAllDeletionTombstones,
  clearDeletedCustomerTombstone,
  filterOutDeletedCustomers,
  isCustomerDeletedByTombstones,
  loadDeletedCustomerNameTombstones,
  loadDeletedCustomerTombstones,
  mergePosStoreData,
  normalizeCustomerTombstoneName,
  recordDeletedCustomerTombstone,
  type LocalStoreSyncPayload
} from '../firestoreSync';
import type { Customer } from '../../types';

function createLocalStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    }
  };
}

function makeCustomer(overrides: Partial<Customer>): Customer {
  return {
    id: overrides.id || 'cust-1',
    name: overrides.name || 'أحمد الفاسي',
    phone: overrides.phone || '0611111111',
    points: 0,
    balance: 0,
    tier: 'Silver',
    totalSpent: 0,
    ordersCount: 0,
    createdAt: overrides.createdAt || '2026-01-01',
    updatedAt: overrides.updatedAt ?? 1000
  };
}

function makePayload(customers: Customer[], lastUpdated = 1000): LocalStoreSyncPayload {
  return {
    products: [],
    sales: [],
    cash: {
      currentShift: null,
      shiftsHistory: [],
      emergencySessions: [],
      dailyVisitorsByDate: {}
    } as unknown as LocalStoreSyncPayload['cash'],
    customers,
    lastUpdated,
    updatedBy: 'test'
  };
}

describe('Customer Permanent Deletion Tombstones (ID + Normalized Name)', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createLocalStorageMock(),
      configurable: true
    });
    clearAllDeletionTombstones();
  });

  it('normalizes Arabic variants and whitespace consistently', () => {
    expect(normalizeCustomerTombstoneName('  أَحْمَدُ  الفاسي ')).toBe('احمد الفاسي');
    expect(normalizeCustomerTombstoneName('إحمد الفاسي')).toBe('احمد الفاسي');
    expect(normalizeCustomerTombstoneName('فاطمة الزهراء')).toBe('فاطمه الزهراء');
  });

  it('blocks deleted customer by ID and by normalized name across hydration and sync merge even with a different ID', () => {
    recordDeletedCustomerTombstone('cust-old', 'أحمد الفاسي');

    expect(Object.keys(loadDeletedCustomerTombstones())).toContain('cust-old');
    expect(Object.keys(loadDeletedCustomerNameTombstones())).toContain('احمد الفاسي');

    const staleById = makeCustomer({ id: 'cust-old', name: 'اسم مختلف', updatedAt: 1000 });
    const staleDuplicateByName = makeCustomer({ id: 'cust-dup-999', name: 'احمد الفاسي', updatedAt: 1000 });
    const unrelated = makeCustomer({ id: 'cust-keep', name: 'سعيد التازي', updatedAt: 1000 });

    expect(filterOutDeletedCustomers([staleById, staleDuplicateByName, unrelated])).toEqual([unrelated]);

    const merged = mergePosStoreData(
      makePayload([], Date.now()),
      makePayload([staleById, staleDuplicateByName, unrelated], 1000)
    );
    expect(merged.customers?.map((c) => c.id)).toEqual(['cust-keep']);
  });

  it('allows the deleted customer name again once explicitly re-registered', () => {
    recordDeletedCustomerTombstone('cust-old', 'أحمد الفاسي');

    const reRegistered = makeCustomer({
      id: 'cust-new',
      name: 'أحمد الفاسي',
      updatedAt: Date.now() + 5000
    });
    clearDeletedCustomerTombstone(reRegistered.id, reRegistered.name);

    expect(isCustomerDeletedByTombstones(reRegistered)).toBe(false);
    expect(filterOutDeletedCustomers([reRegistered])).toEqual([reRegistered]);

    // Old deleted ID remains permanently tombstoned
    const oldGhost = makeCustomer({ id: 'cust-old', name: 'أحمد الفاسي', updatedAt: 1000 });
    expect(isCustomerDeletedByTombstones(oldGhost)).toBe(true);
  });

  it('preserves ID-only deletion when another live customer shares the same name', () => {
    recordDeletedCustomerTombstone('cust-1', null);
    const deletedOne = makeCustomer({ id: 'cust-1', name: 'محمد', phone: '0611111111', updatedAt: 1000 });
    const otherLiveSameName = makeCustomer({ id: 'cust-2', name: 'محمد', phone: '0622222222', updatedAt: 1000 });

    expect(filterOutDeletedCustomers([deletedOne, otherLiveSameName])).toEqual([otherLiveSameName]);
  });
});
