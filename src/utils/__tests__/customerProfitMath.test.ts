import { describe, it, expect } from 'vitest';
import { computeCustomerProfitDashboard } from '../customerProfitMath';
import { Order, Product } from '../../types';

describe('customerProfitMath', () => {
  const mockProducts: Product[] = [
    {
      id: 'p1',
      name: 'Coffee',
      nameEn: 'Coffee',
      sku: 'SKU-1',
      barcode: '123',
      categoryId: 'Drinks',
      price: 20,
      costPrice: 12,
      stock: 50,
      lowStockThreshold: 5,
      unitType: 'piece',
      published: true,
      is_published: true
    },
    {
      id: 'p2',
      name: 'Sandwich',
      nameEn: 'Sandwich',
      sku: 'SKU-2',
      barcode: '124',
      categoryId: 'Food',
      price: 35,
      costPrice: 20,
      stock: 30,
      lowStockThreshold: 3,
      unitType: 'piece',
      published: true,
      is_published: true
    },
    {
      id: 'p3',
      name: 'Unknown Cost Item',
      nameEn: 'Unknown',
      sku: 'SKU-3',
      barcode: '125',
      categoryId: 'Other',
      price: 50,
      costPrice: 0,
      stock: 10,
      lowStockThreshold: 1,
      unitType: 'piece',
      published: true,
      is_published: true
    }
  ];

  const mockOrders: Order[] = [
    {
      id: 'ord-1',
      orderNumber: 'INV-001',
      date: new Date().toISOString(),
      items: [
        { productId: 'p1', productName: 'Coffee', price: 20, costPrice: 12, quantity: 2, total: 40, discount: 0 },
        { productId: 'p2', productName: 'Sandwich', price: 35, costPrice: 20, quantity: 1, total: 35, discount: 0 }
      ],
      subtotal: 75,
      grandTotal: 75,
      discountTotal: 0,
      taxTotal: 0,
      costTotal: 44,
      profitTotal: 31,
      paymentMethod: 'cash',
      status: 'completed',
      cashierName: 'Admin',
      branchId: 'br-1'
    },
    {
      id: 'ord-2',
      orderNumber: 'INV-002',
      date: new Date().toISOString(),
      items: [
        { productId: 'p3', productName: 'Unknown Cost Item', price: 50, costPrice: 0, quantity: 1, total: 50, discount: 0 }
      ],
      subtotal: 50,
      grandTotal: 50,
      discountTotal: 0,
      taxTotal: 0,
      costTotal: 0,
      profitTotal: 0,
      paymentMethod: 'credit',
      status: 'completed',
      cashierName: 'Admin',
      branchId: 'br-1'
    }
  ];

  it('calculates profit correctly and flags missing cost items', () => {
    const dash = computeCustomerProfitDashboard(mockOrders, mockProducts, 50, new Date().toISOString());

    expect(dash.totalGrossProfit).toBe(31);
    expect(dash.totalSales).toBe(125);
    expect(dash.missingCostItemsCount).toBe(1);
    expect(dash.paidInvoicesProfit).toBe(31);
    expect(dash.creditInvoicesProfit).toBe(0);
    expect(dash.topProfitableProducts[0].name).toBe('Coffee');
    expect(dash.topProfitableProducts[0].profit).toBe(16);
  });
});
