import { Product } from '../types';

/**
 * Legacy demo catalog generator disabled:
 * The application starts with zero default/demo products and loads strictly the store's real products.
 */
export function generate2000MoroccanProducts(_count: number = 0): Omit<Product, 'id'>[] {
  return [];
}
