import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearViewStateMemory,
  getSavedScrollTop,
  getSavedViewState,
  setSavedScrollTop,
  setSavedViewState
} from '../viewStateMemory';

describe('viewStateMemory', () => {
  beforeEach(() => {
    clearViewStateMemory();
  });

  it('returns fallback when key is unset and restores saved state when set', () => {
    expect(getSavedViewState('orders.viewLevel', 'years')).toBe('years');

    setSavedViewState('orders.viewLevel', 'months');
    expect(getSavedViewState('orders.viewLevel', 'years')).toBe('months');

    setSavedViewState('customers_status_filter', 'debtors');
    expect(getSavedViewState('customers_status_filter', 'all')).toBe('debtors');
  });

  it('saves and restores non-negative finite scroll positions', () => {
    expect(getSavedScrollTop('inventory:products')).toBe(0);

    setSavedScrollTop('inventory:products', 420);
    expect(getSavedScrollTop('inventory:products')).toBe(420);

    // Ignores negative or non-finite scroll numbers
    setSavedScrollTop('inventory:products', -50);
    setSavedScrollTop('inventory:products', Number.NaN);
    expect(getSavedScrollTop('inventory:products')).toBe(420);
  });

  it('clears all in-memory view states and scroll positions cleanly', () => {
    setSavedViewState('analytics.activePage', 'charts');
    setSavedScrollTop('analytics:charts', 310);

    clearViewStateMemory();

    expect(getSavedViewState('analytics.activePage', 'hub')).toBe('hub');
    expect(getSavedScrollTop('analytics:charts')).toBe(0);
  });

  it('stays strictly ephemeral and never writes to localStorage', () => {
    const mockStorage = new Map<string, string>();
    const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => mockStorage.get(k) ?? null,
        setItem: (k: string, v: string) => {
          mockStorage.set(k, String(v));
        },
        removeItem: (k: string) => mockStorage.delete(k),
        clear: () => mockStorage.clear(),
        get length() {
          return mockStorage.size;
        },
        key: (i: number) => Array.from(mockStorage.keys())[i] ?? null
      }
    });

    try {
      setSavedViewState('pos.selectedCategoryId', 'cat-beverages');
      setSavedScrollTop('pos:product_grid', 180);
      expect(mockStorage.size).toBe(0);
    } finally {
      if (prevDescriptor) {
        Object.defineProperty(globalThis, 'localStorage', prevDescriptor);
      } else {
        delete (globalThis as Record<string, unknown>).localStorage;
      }
    }
  });
});
