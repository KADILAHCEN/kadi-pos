import type { Product } from '../types';
import { extractCloudinaryPublicIdFromUrl } from './cloudinaryUpload';

export const FREE_PUBLISH_SLOTS_STORAGE_KEY = 'kadi_pos_free_publish_slots_v1';

export function isValidPublishSlot(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function normalizeSlotList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  for (const item of raw) {
    const num = typeof item === 'number' ? item : Number(item);
    if (isValidPublishSlot(num)) {
      unique.add(num);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function getFreePublishSlots(): number[] {
  try {
    let raw: string | null = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      raw = window.localStorage.getItem(FREE_PUBLISH_SLOTS_STORAGE_KEY);
    } else if (typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(FREE_PUBLISH_SLOTS_STORAGE_KEY);
    }
    if (!raw) return [];
    return normalizeSlotList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveFreePublishSlots(slots: number[]): number[] {
  const clean = normalizeSlotList(slots);
  try {
    const payload = JSON.stringify(clean);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FREE_PUBLISH_SLOTS_STORAGE_KEY, payload);
    } else if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FREE_PUBLISH_SLOTS_STORAGE_KEY, payload);
    }
  } catch {
    // ignore storage quota errors
  }
  return clean;
}

export function releasePublishSlot(slot?: number | null): number[] {
  if (!isValidPublishSlot(slot)) {
    return getFreePublishSlots();
  }
  const current = getFreePublishSlots();
  if (current.includes(slot)) {
    return current;
  }
  return saveFreePublishSlots([...current, slot]);
}

export function claimFreePublishSlot(slot: number): number[] {
  if (!isValidPublishSlot(slot)) {
    return getFreePublishSlots();
  }
  const current = getFreePublishSlots();
  if (!current.includes(slot)) {
    return current;
  }
  return saveFreePublishSlots(current.filter((s) => s !== slot));
}

export function formatPublishSlotFolder(publishSlot: number): string {
  const safeSlot = isValidPublishSlot(publishSlot) ? publishSlot : 1;
  return `kadi_pos/slot_${String(safeSlot).padStart(3, '0')}`;
}

export function formatPublishSlotPublicId(
  publishSlot: number,
  imageIndex: 1 | 2 | 3
): string {
  return `${formatPublishSlotFolder(publishSlot)}/img_${imageIndex}`;
}

export function doesUrlMatchSlotImage(
  url: string | undefined | null,
  publishSlot: number,
  imageIndex: 1 | 2 | 3
): boolean {
  if (typeof url !== 'string' || !url.trim()) return false;
  const extracted = extractCloudinaryPublicIdFromUrl(url.trim());
  if (!extracted) return false;
  return extracted === formatPublishSlotPublicId(publishSlot, imageIndex);
}

/**
 * Allocates unique publishSlot numbers for a publish batch without exceeding any cap:
 * 1. Preserves each published product's existing slot (no two published products ever share a slot).
 * 2. When republishing a product, reuses its previous publishSlot if it is still freed or not occupied by another published product.
 * 3. For any remaining products needing a slot, pops the smallest freed slot first; otherwise assigns (maxUsedSlot + 1).
 */
export function allocatePublishSlotsForBatch(params: {
  targetProducts: Product[];
  allProducts?: Product[];
  freeSlots?: number[];
}): {
  assignedSlotsByProductId: Record<string, number>;
  nextFreeSlots: number[];
} {
  const { targetProducts } = params;
  const catalog =
    Array.isArray(params.allProducts) && params.allProducts.length > 0
      ? params.allProducts
      : targetProducts;

  const occupiedByPublished = new Map<number, string>();
  for (const prod of catalog) {
    if (!prod || prod.deleted) continue;
    const isPub = Boolean(prod.is_published ?? prod.published);
    if (isPub && isValidPublishSlot(prod.publishSlot)) {
      if (!occupiedByPublished.has(prod.publishSlot)) {
        occupiedByPublished.set(prod.publishSlot, prod.id);
      }
    }
  }

  const freePool = new Set<number>(
    normalizeSlotList(params.freeSlots !== undefined ? params.freeSlots : getFreePublishSlots())
  );
  // A slot currently held by an active published product cannot simultaneously be free.
  for (const activeSlot of occupiedByPublished.keys()) {
    freePool.delete(activeSlot);
  }

  const reservedInBatch = new Map<number, string>();
  const assignedSlotsByProductId: Record<string, number> = {};

  const isOccupiedByOther = (productId: string, slot: number): boolean => {
    const ownerPublished = occupiedByPublished.get(slot);
    if (ownerPublished && ownerPublished !== productId) return true;
    const ownerBatch = reservedInBatch.get(slot);
    if (ownerBatch && ownerBatch !== productId) return true;
    return false;
  };

  // Pass 1: Keep or reclaim a product's own previous publishSlot if still free or exclusively theirs.
  for (const prod of targetProducts) {
    if (!prod) continue;
    if (isValidPublishSlot(prod.publishSlot) && !isOccupiedByOther(prod.id, prod.publishSlot)) {
      assignedSlotsByProductId[prod.id] = prod.publishSlot;
      reservedInBatch.set(prod.publishSlot, prod.id);
      freePool.delete(prod.publishSlot);
    }
  }

  let maxUsedSlot = 0;
  for (const slot of occupiedByPublished.keys()) {
    if (slot > maxUsedSlot) maxUsedSlot = slot;
  }
  for (const slot of reservedInBatch.keys()) {
    if (slot > maxUsedSlot) maxUsedSlot = slot;
  }
  for (const slot of freePool) {
    if (slot > maxUsedSlot) maxUsedSlot = slot;
  }

  // Pass 2: Allocate smallest freed slot first, or maxUsedSlot + 1 if none are free.
  for (const prod of targetProducts) {
    if (!prod || assignedSlotsByProductId[prod.id] !== undefined) continue;

    const availableFree = Array.from(freePool)
      .filter((s) => !isOccupiedByOther(prod.id, s))
      .sort((a, b) => a - b);

    if (availableFree.length > 0) {
      const chosen = availableFree[0];
      freePool.delete(chosen);
      reservedInBatch.set(chosen, prod.id);
      assignedSlotsByProductId[prod.id] = chosen;
      if (chosen > maxUsedSlot) maxUsedSlot = chosen;
    } else {
      maxUsedSlot += 1;
      while (isOccupiedByOther(prod.id, maxUsedSlot) || freePool.has(maxUsedSlot)) {
        maxUsedSlot += 1;
      }
      reservedInBatch.set(maxUsedSlot, prod.id);
      assignedSlotsByProductId[prod.id] = maxUsedSlot;
    }
  }

  return {
    assignedSlotsByProductId,
    nextFreeSlots: Array.from(freePool).sort((a, b) => a - b)
  };
}
