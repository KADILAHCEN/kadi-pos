import { describe, it, expect } from 'vitest';
import {
  resolveProductExpiryDate,
  resolveOrderItemExpiryDate,
  hasAnyOrderExpiryDate
} from '../invoiceExpiry';
import { buildCustomerDebtInvoiceData } from '../debtInvoice';
import { Customer, CreditTransaction, Order, Product } from '../../types';

const makeProduct = (overrides: Partial<Product>): Product => ({
  id: 'p1',
  name: 'حليب كامل الدسم',
  nameEn: 'Milk',
  sku: 'SKU-1',
  barcode: '123456',
  price: 10,
  costPrice: 8,
  stock: 20,
  lowStockThreshold: 5,
  categoryId: 'c1',
  unitType: 'piece',
  ...overrides
});

describe('Detailed Invoice Expiry Resolution', () => {
  it('hides expiry column when no product in the invoice has an expiry date', () => {
    const products = [
      makeProduct({ id: 'p1', name: 'سكر', expiryDate: undefined }),
      makeProduct({ id: 'p2', name: 'شاي', expiryDate: '' })
    ];
    const items = [
      { productId: 'p1', productName: 'سكر' },
      { productId: 'p2', productName: 'شاي' }
    ];

    expect(hasAnyOrderExpiryDate(items, products)).toBe(false);
    expect(resolveOrderItemExpiryDate(items[0], products)).toBe('');
    expect(resolveOrderItemExpiryDate(items[1], products)).toBe('');
  });

  it('shows expiry date for recorded products and leaves missing ones blank', () => {
    const products = [
      makeProduct({ id: 'p1', name: 'حليب', expiryDate: '2026-11-15' }),
      makeProduct({ id: 'p2', name: 'ملح' }),
      makeProduct({
        id: 'p3',
        name: 'جبن',
        batches: [
          { id: 'b2', quantity: 5, expiryDate: '2027-02-01', receivedAt: '2026-01-02' },
          { id: 'b1', quantity: 3, expiryDate: '2026-09-20', receivedAt: '2026-01-01' }
        ]
      })
    ];
    const items = [
      { productId: 'p1', productName: 'حليب' },
      { productId: 'p2', productName: 'ملح' },
      { productId: 'p3', productName: 'جبن' }
    ];

    expect(hasAnyOrderExpiryDate(items, products)).toBe(true);
    expect(resolveOrderItemExpiryDate(items[0], products)).toBe('2026-11-15');
    expect(resolveOrderItemExpiryDate(items[1], products)).toBe('');
    expect(resolveOrderItemExpiryDate(items[2], products)).toBe('2026-09-20');
  });

  it('supports expiry_date snake_case field and name fallback when productId is absent', () => {
    const products = [
      makeProduct({ id: 'p-legacy', name: 'دقيق ممتاز', expiry_date: '2027-05-10' })
    ];
    const item = { productId: '', productName: '  دقيق ممتاز  ' };

    expect(resolveProductExpiryDate(products[0])).toBe('2027-05-10');
    expect(resolveOrderItemExpiryDate(item, products)).toBe('2027-05-10');
    expect(hasAnyOrderExpiryDate([item], products)).toBe(true);
  });

  it('attaches optional expiryDate in customer debt invoice data without altering totals or quantities', () => {
    const products = [
      makeProduct({ id: 'p1', name: 'زيت', expiryDate: '2027-01-30' }),
      makeProduct({ id: 'p2', name: 'أرز' })
    ];
    const customer: Customer = {
      id: 'cust1',
      name: 'محمد',
      phone: '0600000000',
      balance: 65,
      points: 0,
      tier: 'Silver',
      totalSpent: 65,
      ordersCount: 1,
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const orders: Order[] = [
      {
        id: 'ord1',
        orderNumber: 'INV-100',
        date: '2026-06-01T10:00:00.000Z',
        items: [
          { productId: 'p1', productName: 'زيت', price: 25, costPrice: 20, quantity: 2, total: 50, discount: 0 },
          { productId: 'p2', productName: 'أرز', price: 15, costPrice: 12, quantity: 1, total: 15, discount: 0 }
        ],
        subtotal: 65,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 65,
        costTotal: 52,
        profitTotal: 13,
        paymentMethod: 'credit',
        status: 'completed',
        cashierName: 'Admin',
        customerId: 'cust1',
        customerName: 'محمد'
      }
    ];
    const txs: CreditTransaction[] = [
      {
        id: 'tx1',
        customerId: 'cust1',
        customerName: 'محمد',
        type: 'debt',
        amount: 65,
        previousBalance: 0,
        newBalance: 65,
        date: '2026-06-01T10:00:00.000Z',
        receiptNumber: 'INV-100',
        notes: ''
      }
    ];

    const data = buildCustomerDebtInvoiceData(customer, txs, orders, 'ar', undefined, products);
    expect(data.purchaseItems).toHaveLength(2);
    expect(data.purchaseItems[0].expiryDate).toBe('2027-01-30');
    expect(data.purchaseItems[1].expiryDate).toBeUndefined();
    expect(data.totalPurchasesDebt).toBe(65);
    expect(data.remainingDebt).toBe(65);
    expect(data.purchaseItems[0].quantity).toBe(2);
    expect(data.purchaseItems[0].total).toBe(50);
  });
});
