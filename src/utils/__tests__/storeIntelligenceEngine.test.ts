import { describe, it, expect } from 'vitest';
import {
  computeStoreIntelligenceReport,
  StoreIntelligenceReport
} from '../storeIntelligenceEngine';
import { Product, Category, Order, Customer, CreditTransaction, SupplierInvoice, Expense } from '../../types';

describe('Store Intelligence Engine', () => {
  const mockCategories: Category[] = [
    { id: 'cat-1', name: 'ألبان وأجبان', nameEn: 'Dairy & Cheese' },
    { id: 'cat-2', name: 'مشروبات', nameEn: 'Beverages' }
  ];

  const mockProducts: Product[] = [
    {
      id: 'p-milk',
      name: 'حليب سنطرال 1 لتر',
      nameEn: 'Centrale Milk 1L',
      sku: 'SKU-MILK-1',
      barcode: '61110001',
      costPrice: 7,
      price: 8,
      stock: 40,
      lowStockThreshold: 10,
      categoryId: 'cat-1',
      unitType: 'piece'
    },
    {
      id: 'p-bread',
      name: 'خبز طوست',
      nameEn: 'Toast Bread',
      sku: 'SKU-BREAD-1',
      barcode: '61110002',
      costPrice: 10,
      price: 13,
      stock: 25,
      lowStockThreshold: 5,
      categoryId: 'cat-1',
      unitType: 'piece'
    },
    {
      id: 'p-cheese',
      name: 'جبن كريمي',
      nameEn: 'Cream Cheese',
      sku: 'SKU-CHEESE-1',
      barcode: '61110003',
      costPrice: 15,
      price: 20,
      stock: 2,
      lowStockThreshold: 10,
      categoryId: 'cat-1',
      unitType: 'piece'
    },
    {
      id: 'p-stagnant',
      name: 'صلصة صينية نادرة',
      nameEn: 'Rare Chinese Sauce',
      sku: 'SKU-SAUCE-1',
      barcode: '61110004',
      costPrice: 45,
      price: 60,
      stock: 15,
      lowStockThreshold: 2,
      categoryId: 'cat-2',
      unitType: 'piece'
    }
  ];

  const mockCustomers: Customer[] = [
    {
      id: 'c-1',
      name: 'عمر التازي',
      phone: '0612345678',
      balance: 450,
      creditLimit: 1000,
      points: 50,
      tier: 'Silver',
      totalSpent: 1200,
      ordersCount: 4,
      createdAt: '2026-01-01T00:00:00Z'
    },
    {
      id: 'c-2',
      name: 'سفيان مرابط',
      phone: '0698765432',
      balance: 1500,
      creditLimit: 500,
      points: 10,
      tier: 'Gold',
      totalSpent: 400,
      ordersCount: 2,
      createdAt: '2026-01-01T00:00:00Z'
    }
  ];

  const mockOrders: Order[] = [
    {
      id: 'ord-1',
      orderNumber: 'CMD-101',
      date: '2026-02-15T10:30:00Z',
      cashierName: 'محمد',
      subtotal: 29,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 29,
      costTotal: 24,
      profitTotal: 5,
      customerId: 'c-1',
      items: [
        {
          productId: 'p-milk',
          productName: 'حليب سنطرال 1 لتر',
          quantity: 2,
          price: 8,
          discount: 0,
          total: 16,
          costPrice: 7
        },
        {
          productId: 'p-bread',
          productName: 'خبز طوست',
          quantity: 1,
          price: 13,
          discount: 0,
          total: 13,
          costPrice: 10
        }
      ],
      paidAmount: 29,
      status: 'completed',
      paymentMethod: 'cash'
    },
    {
      id: 'ord-2',
      orderNumber: 'CMD-102',
      date: '2026-02-15T11:15:00Z',
      cashierName: 'محمد',
      subtotal: 50,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 50,
      costTotal: 41,
      profitTotal: 9,
      customerId: 'c-1',
      items: [
        {
          productId: 'p-milk',
          productName: 'حليب سنطرال 1 لتر',
          quantity: 3,
          price: 8,
          discount: 0,
          total: 24,
          costPrice: 7
        },
        {
          productId: 'p-bread',
          productName: 'خبز طوست',
          quantity: 2,
          price: 13,
          discount: 0,
          total: 26,
          costPrice: 10
        }
      ],
      paidAmount: 0,
      status: 'completed',
      paymentMethod: 'credit'
    }
  ];

  const mockCreditTransactions: CreditTransaction[] = [
    {
      id: 'cr-1',
      customerId: 'c-1',
      customerName: 'عمر التازي',
      amount: 50,
      type: 'debt',
      previousBalance: 400,
      newBalance: 450,
      date: '2026-02-15T11:15:00Z'
    }
  ];

  const mockSupplierInvoices: SupplierInvoice[] = [
    {
      id: 'inv-1',
      supplierName: 'موزع الحليب',
      invoiceNumber: 'SUP-001',
      date: '2026-02-10',
      totalAmount: 1400,
      paidAmount: 1400,
      status: 'paid',
      createdAt: '2026-02-10T00:00:00Z'
    }
  ];

  const mockExpenses: Expense[] = [
    {
      id: 'exp-1',
      name: 'كراء المحل',
      amount: 2000,
      date: '2026-02-01',
      category: 'other',
      createdAt: '2026-02-01T00:00:00Z'
    }
  ];

  it('computes full Store Intelligence Report with all 20 modules and focal sections', () => {
    const report: StoreIntelligenceReport = computeStoreIntelligenceReport({
      products: mockProducts,
      categories: mockCategories,
      orders: mockOrders,
      customers: mockCustomers,
      creditTransactions: mockCreditTransactions,
      supplierInvoices: mockSupplierInvoices,
      expenses: mockExpenses,
      currentShift: null,
      currencySymbol: 'د.م'
    });

    // 1. Verify Top Focal: Profit Reinvestment ("فين يدور الربح")
    expect(report.profitReinvestment).toBeDefined();
    expect(report.profitReinvestment.totalNetProfitGenerated).toBeGreaterThanOrEqual(0);
    expect(report.profitReinvestment.highDemandWinningProducts.length).toBeGreaterThanOrEqual(0);
    expect(report.profitReinvestment.strategicAdvice).toBeTruthy();

    // 2. Verify Top Focal: Stagnant Capital ("السلعة الحابسة")
    expect(report.stagnantCapital).toBeDefined();
    expect(report.stagnantCapital.totalFrozenCapital).toBeGreaterThanOrEqual(0);
    expect(report.stagnantCapital.items.some(i => i.product.id === 'p-stagnant')).toBe(true);

    // 3. Verify Idea 1: Basket Analysis ("تحليل السلة")
    expect(report.basketAnalysis).toBeDefined();
    expect(Array.isArray(report.basketAnalysis)).toBe(true);
    // Milk and Bread were bought together in ord-1 and ord-2
    expect(report.basketAnalysis.some(b => 
      (b.productA.id === 'p-milk' && b.productB.id === 'p-bread') ||
      (b.productA.id === 'p-bread' && b.productB.id === 'p-milk')
    )).toBe(true);

    // 4. Verify Idea 2: Price Elasticity ("تجربة الثمن")
    expect(report.priceElasticity).toBeDefined();
    expect(report.priceElasticity.length).toBeGreaterThan(0);

    // 5. Verify Idea 3: ABC Classification ("تصنيف ABC")
    expect(report.abcClassification).toBeDefined();
    expect(report.abcClassification.summary).toBeDefined();
    expect(report.abcClassification.summary.countA).toBeGreaterThanOrEqual(0);

    // 6. Verify Idea 4: Cash Velocity ("سرعة دوران الفلوس")
    expect(report.cashVelocity).toBeDefined();
    expect(report.cashVelocity.activeCapital).toBeGreaterThanOrEqual(0);
    expect(report.cashVelocity.sleepingCapital).toBeGreaterThanOrEqual(0);

    // 7. Verify Idea 5: Customer Segmentation ("تقسيم الزبناء")
    expect(report.customerSegmentation).toBeDefined();
    expect(report.customerSegmentation.length).toBeGreaterThan(0);

    // 8. Verify Idea 6: Product Cannibalization ("المنتوجات اللي كياكلو بعضياتهم")
    expect(report.cannibalization).toBeDefined();

    // 9. Verify Idea 7: Golden Hour ("ساعة الربح")
    expect(report.goldenHour).toBeDefined();
    expect(report.goldenHour.peakHours.length).toBeGreaterThan(0);

    // 10. Verify Idea 8: Credit Evaluation ("تقييم الكريدي")
    expect(report.creditEvaluation).toBeDefined();
    const c2Eval = report.creditEvaluation.find(ce => ce.customer.id === 'c-2');
    if (c2Eval) {
      expect(c2Eval.riskLevel).toBe('high_risk');
    }

    // 11. Verify Idea 9: Optimal Order Quantity ("الكمية الصحيحة للطلب")
    expect(report.optimalOrderQuantities).toBeDefined();

    // 12. Verify Idea 10: Sales Dip Diagnosis ("علاش نقص البيع")
    expect(report.salesDipDiagnosis).toBeDefined();

    // 13. Verify Idea 11: Top 3 Daily Priorities ("أهم 3 حاجات اليوم")
    expect(report.top3DailyPriorities).toBeDefined();
    expect(report.top3DailyPriorities.length).toBe(3);
    expect(report.top3DailyPriorities[0].rank).toBe(1);
    expect(report.top3DailyPriorities[1].rank).toBe(2);
    expect(report.top3DailyPriorities[2].rank).toBe(3);
    expect(report.top3DailyPriorities[0].whatYouGain).toBeTruthy();
    expect(report.top3DailyPriorities[0].whatYouLose).toBeTruthy();

    // 14. Verify Idea 12: Winning Fingerprint ("بصمة المنتوج الرابح")
    expect(report.winningFingerprint).toBeDefined();
    expect(report.winningFingerprint.ruleOfThumb).toBeTruthy();

    // 15. Verify Idea 13: Promotion Effectiveness ("واش العرض نفع بصح")
    expect(report.promotionEffectiveness).toBeDefined();

    // 16. Verify Idea 14: Supplier Creep ("المورد كيزيد عليك بشوية")
    expect(report.supplierCreep).toBeDefined();

    // 17. Verify Idea 15: Customer Magnets ("السلعة اللي كتجيب الزبون")
    expect(report.customerMagnets).toBeDefined();

    // 18. Verify Idea 16: Pricing Anomalies ("الثمن الغلط")
    expect(report.pricingAnomalies).toBeDefined();

    // 19. Verify Idea 17: Sales Decline Diagnosis ("علاش نقص البيع بصيغة أخرى")
    expect(report.salesDeclineDiagnosis).toBeDefined();
    expect(report.salesDeclineDiagnosis.primaryDiagnosis).toBeTruthy();

    // 20. Verify Idea 18: Anchor Essentials ("السلعة الضرورية اللي ممنوع تسالي")
    expect(report.anchorEssentials).toBeDefined();

    // 21. Verify Idea 19: High Return Products ("السلعة اللي كترجع")
    expect(report.highReturnProducts).toBeDefined();

    // 22. Verify Idea 20: Cash Flow Cycle ("دورة الفلوس / فين مشات الفلوس")
    expect(report.cashFlowCycle).toBeDefined();
    expect(report.cashFlowCycle.periodSales).toBe(79); // 29 + 50
    expect(report.cashFlowCycle.periodCreditGiven).toBe(50);
    expect(report.cashFlowCycle.explanation).toContain('المبيعات 79 د.م');
    expect(report.cashFlowCycle.explanation).toContain('الفرق');
  });
});
