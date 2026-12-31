import { OrderItem, Product } from '../types';
import { getEarliestExpiryFromBatches } from './fefoBatches';

export type OrderItemWithOptionalExpiry = Pick<OrderItem, 'productId' | 'productName'> & {
  expiryDate?: string;
  expiry_date?: string;
};

/**
 * Resolves a product's recorded expiry date string (`expiryDate`, `expiry_date`, or earliest active FEFO batch).
 * Returns '' when no expiry date is recorded.
 */
export function resolveProductExpiryDate(product?: Partial<Product> | null): string {
  if (!product) return '';
  const direct = String(product.expiryDate || product.expiry_date || '').trim();
  if (direct) return direct;
  const fromBatches = getEarliestExpiryFromBatches(product.batches);
  return String(fromBatches || '').trim();
}

/**
 * Finds the matching Product record for an invoice line item (by productId first, then normalized productName).
 */
export function findProductForInvoiceItem(
  item: { productId?: string; productName?: string },
  products?: Product[]
): Product | undefined {
  if (!Array.isArray(products) || products.length === 0) return undefined;
  if (item.productId) {
    const byId = products.find((p) => p.id === item.productId);
    if (byId) return byId;
  }
  const normName = String(item.productName || '').trim().toLowerCase();
  if (normName) {
    const byName = products.find(
      (p) => String(p.name || '').trim().toLowerCase() === normName
    );
    if (byName) return byName;
  }
  return undefined;
}

/**
 * Resolves the expiry date to display for a detailed invoice item.
 * Checks item-level fields first, then falls back to the product catalog.
 * Returns '' when not recorded.
 */
export function resolveOrderItemExpiryDate(
  item: OrderItemWithOptionalExpiry,
  products?: Product[]
): string {
  const itemDirect = String(item.expiryDate || item.expiry_date || '').trim();
  if (itemDirect) return itemDirect;
  const matchedProduct = findProductForInvoiceItem(item, products);
  return resolveProductExpiryDate(matchedProduct);
}

/**
 * Returns true if at least one item in the invoice has a recorded expiry date.
 * Used to hide the entire Expiry Date column when no product in the invoice has an expiry date.
 */
export function hasAnyOrderExpiryDate(
  items: OrderItemWithOptionalExpiry[],
  products?: Product[]
): boolean {
  if (!Array.isArray(items) || items.length === 0) return false;
  return items.some((it) => Boolean(resolveOrderItemExpiryDate(it, products)));
}
