import {
  ActivityLogItem,
  AppUser,
  Branch,
  BranchTransfer,
  CartItem,
  Category,
  CpuQuarterRecord,
  CreditTransaction,
  Customer,
  DamageExchangeRecord,
  DamageReversalRecord,
  DamagedGoodsRecord,
  DeliveryZone,
  EmergencyOpeningSession,
  Expense,
  HeldTicket,
  OfflineSaleQueueItem,
  Order,
  Product,
  RemoteOrder,
  Shift,
  ShopEarRequest,
  StockMovement,
  StocktakeSessionRecord,
  StoreSettings,
  SupplierInvoice,
  SupplierProfile,
  TheftAlertItem
} from '../types';
import { RemiseBoxData } from './remiseVault';
import { loadCachedProductImageFromIDB, SavedCompressedOcrScan } from './storage';

export interface CompleteBackupExtras {
  dailyShopNotebook?: unknown[];
  tberkika?: unknown[];
  dreamGoal?: unknown;
  voiceLogs?: unknown[];
  shopEarPricing?: unknown;
  jumuahCutoff?: string;
  priceAlerts?: unknown[];
  priceLabelQueue?: string[];
  apkUpdateConfig?: unknown;
  mahalPin?: string;
}

export interface CompleteAppBackupPayload {
  format: 'KadiPOS_Complete_Backup_v2';
  version: string;
  exportedAt: string;
  settings: StoreSettings;
  products: Product[];
  categories: Category[];
  customers: Customer[];
  creditTransactions: CreditTransaction[];
  orders: Order[];
  expenses: Expense[];
  supplierInvoices: SupplierInvoice[];
  suppliers: SupplierProfile[];
  remiseBox: RemiseBoxData;
  deliveryZones: DeliveryZone[];
  remoteOrders: RemoteOrder[];
  cpuRecords: CpuQuarterRecord[];
  branches: Branch[];
  activeBranchId: string;
  branchTransfers: BranchTransfer[];
  activityLogs: ActivityLogItem[];
  theftAlerts: TheftAlertItem[];
  stocktakeHistory: StocktakeSessionRecord[];
  stockMovements: StockMovement[];
  damagedRecords?: DamagedGoodsRecord[];
  damageReversals?: DamageReversalRecord[];
  damageExchanges?: DamageExchangeRecord[];
  currentShift: Shift;
  shiftsHistory: Shift[];
  currentEmergencySession: EmergencyOpeningSession | null;
  emergencySessions: EmergencyOpeningSession[];
  dailyVisitorsByDate: Record<string, number>;
  shopEarRequests: ShopEarRequest[];
  heldTickets: HeldTicket[];
  cart: CartItem[];
  offlineSalesQueue: OfflineSaleQueueItem[];
  users: AppUser[];
  currentUserId: string;
  cloudSecurityConfig?: {
    mahalPinHash?: string;
    managerPinHash?: string;
    updatedAt?: number;
  };
  compressedOcrScans: SavedCompressedOcrScan[];
  extras?: CompleteBackupExtras;
}

export interface CompleteBackupSummaryStats {
  productsCount: number;
  productImagesCount: number;
  categoryImagesCount: number;
  ordersCount: number;
  supplierInvoicesCount: number;
  ocrScansCount: number;
  customersCount: number;
  creditTransactionsCount: number;
  expensesCount: number;
  shiftsCount: number;
  totalSalesAmount: number;
  totalCreditBalance: number;
  hasStoreLogo: boolean;
}

export function computeCompleteBackupStats(
  payload: Partial<CompleteAppBackupPayload>
): CompleteBackupSummaryStats {
  const products = Array.isArray(payload.products) ? payload.products : [];
  const categories = Array.isArray(payload.categories) ? payload.categories : [];
  const orders = Array.isArray(payload.orders) ? payload.orders : [];
  const supplierInvoices = Array.isArray(payload.supplierInvoices) ? payload.supplierInvoices : [];
  const ocrScans = Array.isArray(payload.compressedOcrScans) ? payload.compressedOcrScans : [];
  const customers = Array.isArray(payload.customers) ? payload.customers : [];
  const creditTransactions = Array.isArray(payload.creditTransactions)
    ? payload.creditTransactions
    : [];
  const expenses = Array.isArray(payload.expenses) ? payload.expenses : [];
  const shiftsHistory = Array.isArray(payload.shiftsHistory) ? payload.shiftsHistory : [];

  const productImagesCount = products.filter((p) => {
    const raw =
      (typeof p?.image === 'string' && p.image.trim()) ||
      (typeof (p as { imageDataUrl?: unknown })?.imageDataUrl === 'string' &&
        ((p as { imageDataUrl?: string }).imageDataUrl || '').trim());
    return Boolean(raw);
  }).length;
  const categoryImagesCount = categories.filter(
    (c) => typeof c?.image === 'string' && c.image.trim().length > 0
  ).length;
  const hasStoreLogo = Boolean(
    payload.settings &&
      typeof payload.settings.storeLogo === 'string' &&
      payload.settings.storeLogo.trim().length > 0
  );

  const rawOrders =
    orders.length > 0
      ? orders
      : Array.isArray((payload as { sales?: Order[] }).sales)
      ? ((payload as { sales?: Order[] }).sales as Order[])
      : [];

  const totalSalesAmount = rawOrders
    .filter((o) => o && o.status !== 'refunded')
    .reduce((sum, o) => sum + (Number(o.grandTotal) || 0), 0);

  const totalCreditBalance = customers.reduce(
    (sum, c) => sum + Math.max(0, Number(c?.balance) || 0),
    0
  );

  return {
    productsCount: products.length,
    productImagesCount,
    categoryImagesCount,
    ordersCount: rawOrders.length,
    supplierInvoicesCount: supplierInvoices.length,
    ocrScansCount: ocrScans.length,
    customersCount: customers.length,
    creditTransactionsCount: creditTransactions.length,
    expensesCount: expenses.length,
    shiftsCount: shiftsHistory.length + (payload.currentShift ? 1 : 0),
    totalSalesAmount: Number(totalSalesAmount.toFixed(2)),
    totalCreditBalance: Number(totalCreditBalance.toFixed(2)),
    hasStoreLogo
  };
}

export function collectLocalBackupExtras(): CompleteBackupExtras {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  const readJson = <T>(key: string): T | undefined => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return undefined;
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  };
  const readStr = (key: string): string | undefined => {
    try {
      const val = window.localStorage.getItem(key);
      return val || undefined;
    } catch {
      return undefined;
    }
  };

  return {
    dailyShopNotebook: readJson<unknown[]>('kadi_pos_daily_notebook_v1'),
    tberkika: readJson<unknown[]>('tberkika'),
    dreamGoal: readJson<unknown>('kadi_pos_dream_goal_v1'),
    voiceLogs: readJson<unknown[]>('kadi_pos_voice_logs_v1'),
    shopEarPricing: readJson<unknown>('kadi_pos_shop_ear_pricing_v1'),
    jumuahCutoff: readStr('kadi_pos_jumuah_cutoff'),
    priceAlerts: readJson<unknown[]>('kadi_price_alerts_v1'),
    priceLabelQueue: readJson<string[]>('kadi_pos_price_label_queue_v1'),
    apkUpdateConfig: readJson<unknown>('kadi_pos_apk_update_config_v1'),
    mahalPin: readStr('pin_mahal')
  };
}

export function restoreLocalBackupExtras(extras?: CompleteBackupExtras): void {
  if (!extras || typeof extras !== 'object' || typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  const writeJson = (key: string, value: unknown) => {
    if (value === undefined) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore quota errors
    }
  };

  if (Array.isArray(extras.dailyShopNotebook)) {
    writeJson('kadi_pos_daily_notebook_v1', extras.dailyShopNotebook);
  }
  if (Array.isArray(extras.tberkika)) {
    writeJson('tberkika', extras.tberkika);
  }
  if (extras.dreamGoal !== undefined) {
    writeJson('kadi_pos_dream_goal_v1', extras.dreamGoal);
  }
  if (Array.isArray(extras.voiceLogs)) {
    writeJson('kadi_pos_voice_logs_v1', extras.voiceLogs);
  }
  if (extras.shopEarPricing !== undefined) {
    writeJson('kadi_pos_shop_ear_pricing_v1', extras.shopEarPricing);
  }
  if (typeof extras.jumuahCutoff === 'string' && extras.jumuahCutoff.trim()) {
    try {
      window.localStorage.setItem('kadi_pos_jumuah_cutoff', extras.jumuahCutoff);
    } catch {
      // ignore
    }
  }
  if (Array.isArray(extras.priceAlerts)) {
    writeJson('kadi_price_alerts_v1', extras.priceAlerts);
  }
  if (Array.isArray(extras.priceLabelQueue)) {
    writeJson('kadi_pos_price_label_queue_v1', extras.priceLabelQueue);
  }
  if (extras.apkUpdateConfig !== undefined) {
    writeJson('kadi_pos_apk_update_config_v1', extras.apkUpdateConfig);
  }
  if (typeof extras.mahalPin === 'string' && /^\d{4}$/.test(extras.mahalPin.trim())) {
    try {
      window.localStorage.setItem('pin_mahal', extras.mahalPin.trim());
    } catch {
      // ignore
    }
  }

  try {
    window.dispatchEvent(new CustomEvent('kadi:dream-updated'));
    window.dispatchEvent(new CustomEvent('kadi:notebook-updated'));
    window.dispatchEvent(new CustomEvent('kadi:price-alerts-changed'));
    window.dispatchEvent(new CustomEvent('kadi:price-label-queue-changed'));
  } catch {
    // ignore
  }
}

async function resolveInlineImageDataUrl(src?: string, maxDim = 420): Promise<string | undefined> {
  if (!src || typeof src !== 'string') return undefined;
  const trimmed = src.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  if (typeof window === 'undefined' || typeof Image === 'undefined' || typeof document === 'undefined') {
    return trimmed.startsWith('blob:') ? undefined : trimmed;
  }

  const fallback = trimmed.startsWith('blob:') ? undefined : trimmed;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(fallback), 3000);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const w0 = img.naturalWidth || img.width || 160;
        const h0 = img.naturalHeight || img.height || 160;
        const scale = Math.min(1, maxDim / Math.max(w0, h0));
        const w = Math.max(1, Math.round(w0 * scale));
        const h = Math.max(1, Math.round(h0 * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(fallback);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      } catch {
        resolve(fallback);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(fallback);
    };

    img.src = trimmed;
  });
}

/**
 * Ensures every non-inline product image, category image, and store logo is embedded as a
 * self-contained data URL so a single exported backup file preserves 100% of photos offline.
 */
export async function embedAllImagesInBackupPayload(
  payload: CompleteAppBackupPayload
): Promise<CompleteAppBackupPayload> {
  const embeddedProducts: Product[] = await Promise.all(
    (payload.products || []).map(async (p) => {
      if (!p.image) {
        const cachedOnly = await loadCachedProductImageFromIDB(p.id).catch(() => null);
        return cachedOnly ? { ...p, image: cachedOnly } : p;
      }
      if (!p.image.startsWith('data:image/')) {
        const idbCached = await loadCachedProductImageFromIDB(p.id, p.image).catch(() => null);
        if (idbCached && idbCached.startsWith('data:image/')) {
          return { ...p, image: idbCached, imageUrl: p.imageUrl || p.image };
        }
      }
      const inlined = await resolveInlineImageDataUrl(p.image, 420);
      return inlined && inlined !== p.image ? { ...p, image: inlined } : p;
    })
  );

  const embeddedCategories: Category[] = await Promise.all(
    (payload.categories || []).map(async (c) => {
      if (!c.image) return c;
      const inlined = await resolveInlineImageDataUrl(c.image, 320);
      return inlined && inlined !== c.image ? { ...c, image: inlined } : c;
    })
  );

  const nextStoreLogo = payload.settings?.storeLogo
    ? await resolveInlineImageDataUrl(payload.settings.storeLogo, 480)
    : payload.settings?.storeLogo;

  return {
    ...payload,
    settings: {
      ...payload.settings,
      ...(nextStoreLogo !== undefined ? { storeLogo: nextStoreLogo } : {})
    },
    products: embeddedProducts,
    categories: embeddedCategories
  };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeEmbeddedJson(jsonStr: string): string {
  return jsonStr.replace(/<\/script/gi, '<\\/script');
}

function safeImageSrc(src?: string): string {
  if (!src || typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (/^(data:image\/|https?:\/\/|\/)/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

/**
 * Builds ONE single portable HTML file (`KadiPOS_Complete_Backup_YYYY-MM-DD.html`) containing:
 * - Visual offline-browsable & printable archive of Products + Photos + Prices, Sales Invoices,
 *   Credit Ledger & Customers, Suppliers + Expenses + Shifts + CPU, and Scanned OCR Invoice Photos.
 * - Full embedded machine-readable JSON (`#kadi-complete-backup-json`) restoring 100% of Kadi POS.
 */
export function buildCompleteBackupHtml(payload: CompleteAppBackupPayload): string {
  const stats = computeCompleteBackupStats(payload);
  const currency = payload.settings?.currencySymbol || 'د.م';
  const storeName = payload.settings?.storeName || 'Kadi POS';
  const dateLabel = new Date(payload.exportedAt || Date.now()).toLocaleString('ar-MA');
  const embeddedJson = escapeEmbeddedJson(JSON.stringify(payload));
  const categoryNameMap = new Map<string, string>(
    (payload.categories || []).map((c) => [c.id, c.name])
  );

  const productRowsHtml = (payload.products || [])
    .map((p, idx) => {
      const safeImg = safeImageSrc(p.image);
      const thumb = safeImg
        ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(p.name)}" style="width:52px;height:52px;object-fit:cover;border-radius:10px;border:1px solid #cbd5e1;background:#fff;" />`
        : `<div style="width:52px;height:52px;border-radius:10px;background:#ecfdf5;color:#059669;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;border:1px solid #a7f3d0;">${escapeHtml(
            (p.name || '؟').slice(0, 2)
          )}</div>`;

      const priceHints: string[] = [];
      if (p.semiWholesalePrice && p.semiWholesalePrice > 0) {
        priceHints.push(`نصف جملة: ${Number(p.semiWholesalePrice).toFixed(2)}`);
      }
      if (p.wholesalePrice && p.wholesalePrice > 0) {
        priceHints.push(`جملة: ${Number(p.wholesalePrice).toFixed(2)}`);
      }

      return `
        <tr>
          <td>${idx + 1}</td>
          <td>${thumb}</td>
          <td>
            <div style="font-weight:800;color:#0f172a;">${escapeHtml(p.name)}</div>
            <div style="font-size:11px;color:#64748b;">${escapeHtml(
              categoryNameMap.get(p.categoryId) || 'عام'
            )}${p.barcode ? ` · ${escapeHtml(p.barcode)}` : ''}${p.sku ? ` · ${escapeHtml(p.sku)}` : ''}</div>
            ${
              priceHints.length > 0
                ? `<div style="font-size:11px;color:#0369a1;font-weight:700;">${escapeHtml(
                    priceHints.join(' | ')
                  )}</div>`
                : ''
            }
          </td>
          <td style="font-weight:900;color:#059669;">${Number(p.price || 0).toFixed(2)} ${escapeHtml(currency)}</td>
          <td>${Number(p.costPrice || 0).toFixed(2)} ${escapeHtml(currency)}</td>
          <td style="font-weight:700;">${Number(p.stock || 0)} ${escapeHtml(p.unitType || 'piece')}</td>
        </tr>`;
    })
    .join('');

  const orderRowsHtml = (payload.orders || [])
    .slice(0, 800)
    .map((o) => {
      const itemsText = (o.items || [])
        .map((it) => `${it.productName} × ${it.quantity} (${Number(it.total || 0).toFixed(2)})`)
        .join(' ، ');
      const statusAr =
        o.status === 'refunded'
          ? 'مرجعة'
          : o.status === 'partially_refunded'
          ? 'مرجعة جزئياً'
          : 'مكتملة';
      return `
        <tr>
          <td style="font-weight:800;">${escapeHtml(o.orderNumber || o.id)}</td>
          <td>${escapeHtml(new Date(o.date).toLocaleString('ar-MA'))}</td>
          <td>${escapeHtml(o.customerName || 'زبون عادي')}</td>
          <td style="font-size:11px;color:#475569;max-width:300px;">${escapeHtml(itemsText)}</td>
          <td style="font-weight:900;color:#059669;">${Number(o.grandTotal || 0).toFixed(2)} ${escapeHtml(currency)}</td>
          <td style="font-weight:700;">${Number(o.profitTotal || 0).toFixed(2)} ${escapeHtml(currency)}</td>
          <td>${escapeHtml(o.paymentMethod || 'cash')} · ${escapeHtml(statusAr)}</td>
        </tr>`;
    })
    .join('');

  const customerRowsHtml = (payload.customers || [])
    .map(
      (c) => `
      <tr>
        <td style="font-weight:800;">${escapeHtml(c.name)}</td>
        <td dir="ltr">${escapeHtml(c.phone || '-')}</td>
        <td style="font-weight:900;color:${c.balance > 0 ? '#e11d48' : '#059669'};">${Number(
        c.balance || 0
      ).toFixed(2)} ${escapeHtml(currency)}</td>
        <td>${Number(c.totalSpent || 0).toFixed(2)} ${escapeHtml(currency)}</td>
        <td>${Number(c.ordersCount || 0)}</td>
      </tr>`
    )
    .join('');

  const creditRowsHtml = (payload.creditTransactions || [])
    .slice(0, 800)
    .map(
      (tx) => `
      <tr>
        <td>${escapeHtml(new Date(tx.date).toLocaleString('ar-MA'))}</td>
        <td style="font-weight:800;">${escapeHtml(tx.customerName)}</td>
        <td style="font-weight:800;color:${tx.type === 'debt' ? '#e11d48' : '#059669'};">${
        tx.type === 'debt' ? 'كريدي (دين)' : 'أداء (تسديد)'
      }</td>
        <td style="font-weight:900;">${Number(tx.amount || 0).toFixed(2)} ${escapeHtml(currency)}</td>
        <td>${Number(tx.newBalance || 0).toFixed(2)} ${escapeHtml(currency)}</td>
        <td>${escapeHtml(tx.notes || '-')}</td>
      </tr>`
    )
    .join('');

  const supplierInvoiceRowsHtml = (payload.supplierInvoices || [])
    .map(
      (inv) => `
      <tr>
        <td style="font-weight:800;">${escapeHtml(inv.supplierName)}</td>
        <td>${escapeHtml(inv.invoiceNumber || inv.id)}</td>
        <td>${escapeHtml(inv.date)}</td>
        <td style="font-weight:900;">${Number(inv.totalAmount || 0).toFixed(2)} ${escapeHtml(currency)}</td>
        <td style="color:#059669;font-weight:700;">${Number(inv.paidAmount || 0).toFixed(2)} ${escapeHtml(currency)}</td>
        <td>${escapeHtml(inv.status)}</td>
      </tr>`
    )
    .join('');

  const expenseRowsHtml = (payload.expenses || [])
    .slice(0, 500)
    .map(
      (e) => `
      <tr>
        <td>${escapeHtml(e.date)}</td>
        <td style="font-weight:800;">${escapeHtml(e.name)}</td>
        <td>${escapeHtml(e.category)}</td>
        <td style="font-weight:900;color:#e11d48;">${Number(e.amount || 0).toFixed(2)} ${escapeHtml(currency)}</td>
      </tr>`
    )
    .join('');

  const ocrGalleryHtml = (payload.compressedOcrScans || [])
    .map((scan) => {
      const safeScanImg = safeImageSrc(scan.imageDataUrl || scan.thumbnailDataUrl);
      return `
      <div style="border:1px solid #cbd5e1;border-radius:14px;padding:10px;background:#fff;">
        ${
          safeScanImg
            ? `<img src="${escapeHtml(safeScanImg)}" alt="${escapeHtml(
                scan.supplierName
              )}" style="width:100%;height:150px;object-fit:cover;border-radius:10px;border:1px solid #e2e8f0;" />`
            : ''
        }
        <div style="font-weight:800;font-size:13px;margin-top:8px;">${escapeHtml(
          scan.supplierName || 'فاتورة مورد'
        )}</div>
        <div style="font-size:11px;color:#64748b;">${escapeHtml(scan.date)} · ${Number(
        scan.totalAmount || 0
      ).toFixed(2)} ${escapeHtml(currency)}</div>
      </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>النسخة الاحتياطية الشاملة في ملف واحد — ${escapeHtml(storeName)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Tahoma, Arial, sans-serif; background:#f8fafc; color:#0f172a; margin:0; padding:16px; }
    .wrap { max-width:1200px; margin:0 auto; background:#fff; border-radius:20px; border:1px solid #e2e8f0; overflow:hidden; box-shadow:0 12px 32px rgba(15,23,42,.08); }
    .hero { background:linear-gradient(135deg,#064e3b,#0f172a); color:#fff; padding:22px 24px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; align-items:center; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:10px; padding:16px 24px; background:#f1f5f9; border-bottom:1px solid #e2e8f0; }
    .kpi { background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:12px; }
    .kpi .lbl { font-size:11px; color:#64748b; font-weight:700; }
    .kpi .val { font-size:17px; font-weight:900; margin-top:4px; color:#0f172a; }
    .bar { padding:14px 24px; display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; border-bottom:1px solid #e2e8f0; background:#fff; }
    .tabs { display:flex; flex-wrap:wrap; gap:6px; }
    .tab { padding:8px 14px; border-radius:10px; border:1px solid #cbd5e1; background:#f8fafc; color:#334155; font-weight:800; font-size:12px; cursor:pointer; }
    .tab.active { background:#059669; color:#fff; border-color:#059669; }
    .btn { padding:9px 14px; border-radius:10px; border:0; background:#0f172a; color:#fff; font-weight:800; font-size:12px; cursor:pointer; }
    .btn-green { background:#059669; }
    .sec { display:none; padding:16px 24px; overflow-x:auto; }
    .sec.active { display:block; }
    table { width:100%; border-collapse:collapse; font-size:12px; }
    th { background:#f8fafc; text-align:right; padding:10px; color:#475569; border-bottom:2px solid #e2e8f0; white-space:nowrap; }
    td { padding:10px; border-bottom:1px solid #f1f5f9; vertical-align:middle; }
    @media print { .bar { display:none; } .sec { display:block !important; page-break-inside:avoid; } body { padding:0; } }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <div>
        <h1 style="margin:0;font-size:20px;">النسخة الاحتياطية الشاملة الموحدة — ${escapeHtml(storeName)}</h1>
        <div style="font-size:12px;color:#a7f3d0;margin-top:4px;">ملف واحد يضم الفواتير، الأثمان، الكريدي، صور السلع، فواتير الموردين، وكافة تفاصيل المتجر · ${escapeHtml(dateLabel)}</div>
      </div>
      <div style="font-size:12px;background:rgba(255,255,255,.12);padding:8px 12px;border-radius:10px;">جاهز للاسترجاع المباشر داخل Kadi POS</div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="lbl">السلع والصور</div><div class="val">${stats.productsCount} سلعة (${stats.productImagesCount} صورة)</div></div>
      <div class="kpi"><div class="lbl">فواتير المبيعات</div><div class="val" style="color:#059669;">${stats.ordersCount} (${stats.totalSalesAmount.toFixed(2)} ${escapeHtml(currency)})</div></div>
      <div class="kpi"><div class="lbl">الكريدي والزبناء</div><div class="val" style="color:#e11d48;">${stats.customersCount} زبون (${stats.totalCreditBalance.toFixed(2)} ${escapeHtml(currency)})</div></div>
      <div class="kpi"><div class="lbl">فواتير الموردين والمصاريف</div><div class="val">${stats.supplierInvoicesCount} فاتورة · ${stats.expensesCount} مصروف</div></div>
      <div class="kpi"><div class="lbl">الورديات وصور OCR</div><div class="val">${stats.shiftsCount} وردية · ${stats.ocrScansCount} صورة فاتورة</div></div>
    </div>

    <div class="bar">
      <div class="tabs">
        <button class="tab active" onclick="showTab('sec-products', this)">السلع والصور والأثمان (${stats.productsCount})</button>
        <button class="tab" onclick="showTab('sec-orders', this)">فواتير المبيعات (${stats.ordersCount})</button>
        <button class="tab" onclick="showTab('sec-credit', this)">الكريدي والزبناء (${stats.creditTransactionsCount})</button>
        <button class="tab" onclick="showTab('sec-suppliers', this)">الموردون والمصاريف (${stats.supplierInvoicesCount})</button>
        <button class="tab" onclick="showTab('sec-ocr', this)">صور الفواتير (${stats.ocrScansCount})</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-green" onclick="window.print()">طباعة / PDF</button>
        <button class="btn" onclick="downloadJson()">استخراج JSON الكامل</button>
      </div>
    </div>

    <div id="sec-products" class="sec active">
      <table>
        <thead><tr><th>#</th><th>الصورة</th><th>السلعة والباركود</th><th>ثمن البيع</th><th>ثمن الشراء</th><th>المخزون</th></tr></thead>
        <tbody>${productRowsHtml || '<tr><td colspan="6">لا توجد سلع</td></tr>'}</tbody>
      </table>
    </div>

    <div id="sec-orders" class="sec">
      <table>
        <thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>الزبون</th><th>السلع</th><th>الإجمالي</th><th>الربح</th><th>الدفع والحالة</th></tr></thead>
        <tbody>${orderRowsHtml || '<tr><td colspan="7">لا توجد فواتير مبيعات</td></tr>'}</tbody>
      </table>
    </div>

    <div id="sec-credit" class="sec">
      <h3 style="margin:0 0 10px;font-size:14px;">ملخص الزبناء وأرصدة الكريدي</h3>
      <table style="margin-bottom:20px;">
        <thead><tr><th>الزبون</th><th>الهاتف</th><th>الرصيد المتبقي</th><th>مجموع المشتريات</th><th>عدد الفواتير</th></tr></thead>
        <tbody>${customerRowsHtml || '<tr><td colspan="5">لا يوجد زبناء</td></tr>'}</tbody>
      </table>
      <h3 style="margin:16px 0 10px;font-size:14px;">سجل عمليات الكريدي والأداء</h3>
      <table>
        <thead><tr><th>التاريخ</th><th>الزبون</th><th>العملية</th><th>المبلغ</th><th>الرصيد الجديد</th><th>ملاحظات</th></tr></thead>
        <tbody>${creditRowsHtml || '<tr><td colspan="6">لا توجد عمليات كريدي</td></tr>'}</tbody>
      </table>
    </div>

    <div id="sec-suppliers" class="sec">
      <h3 style="margin:0 0 10px;font-size:14px;">فواتير الموردين</h3>
      <table style="margin-bottom:20px;">
        <thead><tr><th>المورد</th><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>الحالة</th></tr></thead>
        <tbody>${supplierInvoiceRowsHtml || '<tr><td colspan="6">لا توجد فواتير موردين</td></tr>'}</tbody>
      </table>
      <h3 style="margin:16px 0 10px;font-size:14px;">المصاريف</h3>
      <table>
        <thead><tr><th>التاريخ</th><th>البيان</th><th>الفئة</th><th>المبلغ</th></tr></thead>
        <tbody>${expenseRowsHtml || '<tr><td colspan="4">لا توجد مصاريف</td></tr>'}</tbody>
      </table>
    </div>

    <div id="sec-ocr" class="sec">
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;">
        ${ocrGalleryHtml || '<div style="color:#64748b;">لا توجد صور فواتير ممسوحة محفوظة.</div>'}
      </div>
    </div>
  </div>

  <script id="kadi-complete-backup-json" type="application/json">${embeddedJson}</script>
  <script>
    function showTab(id, btn) {
      var secs = document.querySelectorAll('.sec');
      for (var i = 0; i < secs.length; i++) secs[i].classList.remove('active');
      var tabs = document.querySelectorAll('.tab');
      for (var j = 0; j < tabs.length; j++) tabs[j].classList.remove('active');
      var target = document.getElementById(id);
      if (target) target.classList.add('active');
      if (btn) btn.classList.add('active');
    }
    function downloadJson() {
      var el = document.getElementById('kadi-complete-backup-json');
      if (!el) return;
      var blob = new Blob([el.textContent || '{}'], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'KadiPOS_Complete_Backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  </script>
</body>
</html>`;
}

/**
 * Normalizes backup products from both Complete Backup v2 (`image`)
 * and Unified Catalog v2 (`imageDataUrl` / `categoryName`) into standard `Product[]`.
 */
export function normalizeBackupProductsList(
  rawProducts: unknown,
  normalizeSrc: (src?: string | null) => string | undefined = (s) => (s || '').trim() || undefined
): Product[] {
  if (!Array.isArray(rawProducts)) return [];
  return rawProducts
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const p = item as Partial<Product> & { imageDataUrl?: string };
      const rawImage =
        (typeof p.image === 'string' && p.image.trim()) ||
        (typeof p.imageDataUrl === 'string' && p.imageDataUrl.trim()) ||
        '';
      const normalizedImage = rawImage ? normalizeSrc(rawImage) : undefined;
      const cleanPrice = Number.isFinite(Number(p.price)) ? Number(p.price) : 0;
      const cleanCost = Number.isFinite(Number(p.costPrice)) ? Number(p.costPrice) : 0;
      const cleanStock = Number.isFinite(Number(p.stock)) ? Number(p.stock) : 0;
      const cleanThreshold = Number.isFinite(Number(p.lowStockThreshold))
        ? Number(p.lowStockThreshold)
        : 5;

      const next: Record<string, unknown> = {
        ...item,
        id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `prod-restored-${Date.now()}-${idx}`,
        name: typeof p.name === 'string' ? p.name : 'سلعة',
        nameEn: typeof p.nameEn === 'string' ? p.nameEn : typeof p.name === 'string' ? p.name : 'Item',
        sku: typeof p.sku === 'string' ? p.sku : '',
        barcode: typeof p.barcode === 'string' ? p.barcode : '',
        categoryId: typeof p.categoryId === 'string' && p.categoryId ? p.categoryId : 'cat-oils-grains',
        price: cleanPrice,
        costPrice: cleanCost,
        stock: cleanStock,
        lowStockThreshold: cleanThreshold,
        unitType: p.unitType || 'piece'
      };
      delete next.imageDataUrl;
      if (normalizedImage) {
        next.image = normalizedImage;
      } else {
        delete next.image;
      }
      return next as unknown as Product;
    });
}

export function buildFallbackCategoriesFromUnifiedProducts(
  rawProducts: unknown,
  existingCategories: Category[] = []
): Category[] {
  const result = Array.isArray(existingCategories) ? [...existingCategories] : [];
  const knownIds = new Set(result.map((c) => c.id));
  if (!Array.isArray(rawProducts)) return result;
  rawProducts.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const rec = item as { categoryId?: unknown; categoryName?: unknown };
    const catId = typeof rec.categoryId === 'string' ? rec.categoryId.trim() : '';
    const catName = typeof rec.categoryName === 'string' ? rec.categoryName.trim() : '';
    if (catId && !knownIds.has(catId)) {
      knownIds.add(catId);
      result.push({
        id: catId,
        name: catName || catId,
        nameEn: catName || catId
      });
    }
  });
  return result;
}

/**
 * Extracts and validates the JSON backup payload from EITHER:
 * - A `.json` full backup file (with or without UTF-8 BOM)
 * - A `.html` all-in-one complete backup file (`#kadi-complete-backup-json`)
 * - A `.html` unified catalog file (`#kadi-unified-catalog-json`)
 * - A local cloud backup / Firestore sync snapshot (`sales` + `cash`)
 */
export function extractCompleteBackupPayload(rawText: string): Record<string, unknown> | null {
  const cleaned = (rawText || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) return null;

  let jsonCandidate = cleaned;

  if (!cleaned.startsWith('{')) {
    const completeMatch = cleaned.match(
      /<script[^>]*\bid\s*=\s*(?:["']kadi-complete-backup-json["']|kadi-complete-backup-json\b)[^>]*>([\s\S]*?)<\/script>/i
    );
    const catalogMatch = !completeMatch
      ? cleaned.match(
          /<script[^>]*\bid\s*=\s*(?:["']kadi-unified-catalog-json["']|kadi-unified-catalog-json\b)[^>]*>([\s\S]*?)<\/script>/i
        )
      : null;

    const matched = completeMatch || catalogMatch;
    if (matched && matched[1]) {
      jsonCandidate = matched[1].replace(/<\\\/script/gi, '</script').trim();
    } else {
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace && !cleaned.toLowerCase().includes('<html')) {
        jsonCandidate = cleaned.slice(firstBrace, lastBrace + 1);
      } else {
        return null;
      }
    }
  }

  try {
    const parsed: unknown = JSON.parse(jsonCandidate);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const rec = { ...(parsed as Record<string, unknown>) };

    // Support cloud-backup shape (`sales` -> `orders`, `cash` -> `currentShift`/`shiftsHistory`)
    if (!Array.isArray(rec.orders) && Array.isArray(rec.sales)) {
      rec.orders = rec.sales;
    }
    if (rec.cash && typeof rec.cash === 'object' && !Array.isArray(rec.cash)) {
      const cash = rec.cash as Record<string, unknown>;
      if (!rec.currentShift && cash.currentShift) rec.currentShift = cash.currentShift;
      if (!rec.shiftsHistory && Array.isArray(cash.shiftsHistory)) {
        rec.shiftsHistory = cash.shiftsHistory;
      }
      if (!rec.emergencySessions && Array.isArray(cash.emergencySessions)) {
        rec.emergencySessions = cash.emergencySessions;
      }
      if (!rec.dailyVisitorsByDate && cash.dailyVisitorsByDate) {
        rec.dailyVisitorsByDate = cash.dailyVisitorsByDate;
      }
    }

    const hasKnownSection =
      Array.isArray(rec.products) ||
      Array.isArray(rec.orders) ||
      Array.isArray(rec.customers) ||
      Array.isArray(rec.creditTransactions) ||
      Array.isArray(rec.supplierInvoices) ||
      Array.isArray(rec.expenses) ||
      (rec.settings !== null && typeof rec.settings === 'object');

    return hasKnownSection ? rec : null;
  } catch {
    return null;
  }
}
