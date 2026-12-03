import type { Product } from '../types';

export const APP_BOOTSTRAP_FLAG_KEY = 'kadi_pos_bootstrapped_v1';
export const CLOUD_SYNC_ENABLED_KEY = 'kadi_pos_cloud_sync_enabled_v1';

export const STORE_INIT_FLAG_KEYS = {
  products: 'kadi_pos_store_init_products_v1',
  categories: 'kadi_pos_store_init_categories_v1',
  orders: 'kadi_pos_store_init_orders_v1',
  customers: 'kadi_pos_store_init_customers_v1',
  creditTransactions: 'kadi_pos_store_init_credit_v1',
  stockMovements: 'kadi_pos_store_init_movements_v1',
  activityLogs: 'kadi_pos_store_init_logs_v1'
} as const;

export const LEGACY_DATA_STORAGE_KEYS = [
  'kadi_pos_products_v3',
  'kadi_pos_orders',
  'kadi_pos_customers',
  'kadi_pos_credit_transactions_v1',
  'kadi_pos_cloud_backup_v1',
  'kadi_pos_local_snapshot_v1',
  STORE_INIT_FLAG_KEYS.products,
  STORE_INIT_FLAG_KEYS.orders,
  STORE_INIT_FLAG_KEYS.customers,
  STORE_INIT_FLAG_KEYS.creditTransactions
] as const;

function getStorageSafe(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function isCloudSyncEnabledInStorage(): boolean {
  const ls = getStorageSafe();
  if (!ls) return false;
  try {
    return ls.getItem(CLOUD_SYNC_ENABLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setCloudSyncEnabledInStorage(enabled: boolean): void {
  const ls = getStorageSafe();
  if (!ls) return;
  try {
    ls.setItem(CLOUD_SYNC_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage quota errors
  }
}

export function hasAnyLegacyLocalStorageData(): boolean {
  const ls = getStorageSafe();
  if (!ls) return false;
  try {
    return LEGACY_DATA_STORAGE_KEYS.some((key) => ls.getItem(key) !== null);
  } catch {
    return false;
  }
}

export function isAppBootstrappedSync(): boolean {
  const ls = getStorageSafe();
  if (!ls) return false;
  try {
    if (ls.getItem(APP_BOOTSTRAP_FLAG_KEY) === '1') {
      return true;
    }
    if (hasAnyLegacyLocalStorageData()) {
      try {
        ls.setItem(APP_BOOTSTRAP_FLAG_KEY, '1');
      } catch {
        // ignore
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function markAppBootstrappedSync(): void {
  const ls = getStorageSafe();
  if (!ls) return;
  try {
    ls.setItem(APP_BOOTSTRAP_FLAG_KEY, '1');
    Object.values(STORE_INIT_FLAG_KEYS).forEach((flagKey) => {
      try {
        ls.setItem(flagKey, '1');
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

export function hasStoreInitFlagSync(flagKey: string): boolean {
  const ls = getStorageSafe();
  if (!ls) return false;
  try {
    return ls.getItem(flagKey) === '1';
  } catch {
    return false;
  }
}

export function markStoreInitFlagSync(flagKey: string): void {
  const ls = getStorageSafe();
  if (!ls) return;
  try {
    ls.setItem(flagKey, '1');
  } catch {
    // ignore
  }
}

export function readLocalArrayIfPresent<T>(key: string): T[] | null {
  const ls = getStorageSafe();
  if (!ls) return null;
  try {
    const raw = ls.getItem(key);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item) => item !== null && typeof item === 'object') as T[];
  } catch {
    return null;
  }
}

const FULL_MIRROR_MAX_PRODUCTS = 200;
const FULL_MIRROR_MAX_BYTES = 1_500_000;

export function saveProductsMirrorToLocalStorage(
  products: Product[]
): 'full' | 'stripped' | 'flag_only' {
  const ls = getStorageSafe();
  if (!ls) return 'flag_only';

  markStoreInitFlagSync(STORE_INIT_FLAG_KEYS.products);
  try {
    ls.setItem(APP_BOOTSTRAP_FLAG_KEY, '1');
  } catch {
    // ignore
  }

  // Try full JSON first when catalog is reasonably compact
  if (products.length <= FULL_MIRROR_MAX_PRODUCTS) {
    try {
      const rawFull = JSON.stringify(products);
      if (rawFull.length <= FULL_MIRROR_MAX_BYTES) {
        ls.setItem('kadi_pos_products_v3', rawFull);
        return 'full';
      }
    } catch {
      // Fall through to compact stripped mirror
    }
  }

  // Strip bulky inline base64 data URLs from localStorage mirror ONLY.
  // Full images remain safely persisted in IndexedDB (products store + image vault).
  const compactProducts: Product[] = products.map((p) => {
    if (typeof p.image === 'string' && p.image.startsWith('data:') && p.image.length > 256) {
      const { image: _omittedForMirror, ...rest } = p;
      return rest as Product;
    }
    return p;
  });

  try {
    ls.setItem('kadi_pos_products_v3', JSON.stringify(compactProducts));
    return 'stripped';
  } catch {
    // Extremely large catalog (>5MB even without base64): remove any stale mirror
    // so stale defaults never overwrite IndexedDB on next reload.
    try {
      ls.removeItem('kadi_pos_products_v3');
    } catch {
      // ignore
    }
    return 'flag_only';
  }
}

export function shouldRunCloudSync(params: {
  cloudSyncEnabled: boolean;
  isOnline: boolean;
  isAuthenticated: boolean;
  isCoreHydrated?: boolean;
}): boolean {
  return (
    params.cloudSyncEnabled === true &&
    params.isOnline === true &&
    params.isAuthenticated === true &&
    (params.isCoreHydrated ?? true) === true
  );
}
