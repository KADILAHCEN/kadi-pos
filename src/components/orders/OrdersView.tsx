import React, { useEffect, useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { Order } from '../../types';
import { ReceiptModal } from '../pos/ReceiptModal';
import {
  generateAndDownloadDetailedInvoicePdf,
  downloadAndSendInvoiceViaWhatsApp
} from '../../utils/pdfReport';
import { playSound } from '../../utils/audio';
import {
  ARABIC_MONTHS,
  CALENDAR_WEEKDAY_HEADERS_AR,
  buildDayCalendar,
  buildMonthSummaries,
  buildYearSummaries,
  formatOrderTimeHM,
  formatYMDToDisplayDMY,
  formatYMDWithArabicDay,
  getDayInvoicesSortedMorningToNight,
  resolveOrderPaymentStatus,
  searchInvoicesAndDays,
  toLocalDateYMD
} from '../../utils/invoiceArchive';
import {
  buildProductCostMap,
  calculateOrderSalesMetrics,
  extractInvoiceLocalDateYMD
} from '../../utils/posLedgerMath';
import { exportOrdersToExcel, exportOrdersToPdf } from '../../utils/exportReports';
import { ReturnExchangeModal } from './ReturnExchangeModal';
import { EditOrderModal } from './EditOrderModal';
import { ClearAllInvoicesModal } from './ClearAllInvoicesModal';
import { InvoicesTrashModal } from './InvoicesTrashModal';
import { AccountingTvaExportModal } from '../cpu/AccountingTvaExportModal';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Clock,
  CreditCard,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Landmark,
  MessageCircle,
  Pencil,
  PieChart,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  User,
  X
} from 'lucide-react';
import {
  EmptyStateCard,
  StickyPageHeader,
  useScrollRestore
} from '../ui/UnifiedLayout';
import { getSavedViewState, setSavedViewState } from '../../utils/viewStateMemory';

type ArchiveLevel = 'years' | 'months' | 'days' | 'day';
type DayStatusFilter = 'all' | 'paid' | 'credit' | 'partial';

const PAYMENT_METHOD_LABELS_AR: Record<string, string> = {
  cash: 'نقداً (كاش)',
  card: 'بطاقة بنكية',
  apple_pay: 'تحويل / Apple Pay',
  split: 'دفع مجزأ',
  credit: 'كريدي'
};

export const OrdersView: React.FC = () => {
  const {
    orders,
    products,
    customers,
    refundOrder,
    deleteOrder,
    settings,
    currencySymbol,
    language,
    isOnline,
    offlineSalesQueue,
    isSyncingOfflineSales,
    syncPendingOfflineSales,
    invoicesTrashState,
    setCurrentTab
  } = usePos();

  const todayYmd = toLocalDateYMD();
  const initialYear = Number(todayYmd.slice(0, 4)) || new Date().getFullYear();
  const initialMonth = Number(todayYmd.slice(5, 7)) || new Date().getMonth() + 1;

  const [viewLevel, setViewLevelState] = useState<ArchiveLevel>(() =>
    getSavedViewState<ArchiveLevel>('orders.viewLevel', 'years')
  );
  const [selectedYear, setSelectedYearState] = useState<number>(() =>
    getSavedViewState<number>('orders.selectedYear', initialYear)
  );
  const [selectedMonth, setSelectedMonthState] = useState<number>(() =>
    getSavedViewState<number>('orders.selectedMonth', initialMonth)
  );
  const [selectedDayYmd, setSelectedDayYmdState] = useState<string>(() =>
    getSavedViewState<string>('orders.selectedDayYmd', todayYmd)
  );
  const [dayStatusFilter, setDayStatusFilterState] = useState<DayStatusFilter>(() =>
    getSavedViewState<DayStatusFilter>('orders.dayStatusFilter', 'all')
  );

  const [searchQuery, setSearchQueryState] = useState(() =>
    getSavedViewState<string>('orders.searchQuery', '')
  );
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);

  const [selectedReceipt, setSelectedReceipt] = useState<Order | null>(null);
  const [receiptViewMode, setReceiptViewModeState] = useState<'thermal' | 'detailed'>(() =>
    getSavedViewState<'thermal' | 'detailed'>('orders.receiptViewMode', 'detailed')
  );

  const setViewLevel = (val: ArchiveLevel) => {
    setViewLevelState(val);
    setSavedViewState('orders.viewLevel', val);
  };
  const setSelectedYear = (val: number) => {
    setSelectedYearState(val);
    setSavedViewState('orders.selectedYear', val);
  };
  const setSelectedMonth = (val: number) => {
    setSelectedMonthState(val);
    setSavedViewState('orders.selectedMonth', val);
  };
  const setSelectedDayYmd = (val: string) => {
    setSelectedDayYmdState(val);
    setSavedViewState('orders.selectedDayYmd', val);
  };
  const setDayStatusFilter = (val: DayStatusFilter) => {
    setDayStatusFilterState(val);
    setSavedViewState('orders.dayStatusFilter', val);
  };
  const setSearchQuery = (val: string) => {
    setSearchQueryState(val);
    setSavedViewState('orders.searchQuery', val);
  };
  const setReceiptViewMode = (val: 'thermal' | 'detailed') => {
    setReceiptViewModeState(val);
    setSavedViewState('orders.receiptViewMode', val);
  };

  const scrollKey =
    viewLevel === 'day'
      ? `orders_day_${selectedDayYmd}`
      : viewLevel === 'days'
      ? `orders_days_${selectedYear}_${selectedMonth}`
      : viewLevel === 'months'
      ? `orders_months_${selectedYear}`
      : 'orders_years';
  const { ref: ordersScrollRef, onScroll: handleOrdersScroll } = useScrollRestore(
    scrollKey,
    viewLevel
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [refundConfirmOrder, setRefundConfirmOrder] = useState<Order | null>(null);
  const [deleteConfirmOrder, setDeleteConfirmOrder] = useState<Order | null>(null);
  const [exchangeOrder, setExchangeOrder] = useState<Order | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [showAccountingExportModal, setShowAccountingExportModal] = useState(false);
  const [showClearAllInvoicesModal, setShowClearAllInvoicesModal] = useState(false);
  const [showTrashModal, setShowTrashModal] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const trashedCount = useMemo(
    () => invoicesTrashState.batches.reduce((sum, b) => sum + b.orders.length, 0),
    [invoicesTrashState.batches]
  );

  const productCostMap = useMemo(() => buildProductCostMap(products), [products]);

  const showToast = (ok: boolean, msg: string) => {
    setFeedback({ ok, msg });
    window.setTimeout(() => setFeedback(null), 4500);
  };

  // Level 1: Years summary
  const yearSummaries = useMemo(
    () => buildYearSummaries(orders, productCostMap, initialYear),
    [orders, productCostMap, initialYear]
  );

  // Level 2: 12 Arabic months for selectedYear
  const monthSummaries = useMemo(
    () => buildMonthSummaries(orders, selectedYear, productCostMap),
    [orders, selectedYear, productCostMap]
  );

  // Level 3: Calendar grid 1..31 for selectedYear + selectedMonth
  const calendarGrid = useMemo(
    () => buildDayCalendar(orders, selectedYear, selectedMonth, productCostMap),
    [orders, selectedYear, selectedMonth, productCostMap]
  );

  // Level 4: Day invoices sorted chronologically from morning to night
  const dayInvoices = useMemo(
    () => getDayInvoicesSortedMorningToNight(orders, selectedDayYmd),
    [orders, selectedDayYmd]
  );

  const filteredDayInvoices = useMemo(() => {
    if (dayStatusFilter === 'all') return dayInvoices;
    return dayInvoices.filter((ord) => resolveOrderPaymentStatus(ord).status === dayStatusFilter);
  }, [dayInvoices, dayStatusFilter]);

  const dayTotals = useMemo(() => {
    let sales = 0;
    let profit = 0;
    let paidTotal = 0;
    let creditTotal = 0;
    let activeCount = 0;
    let creditInvoicesCount = 0;
    let partialInvoicesCount = 0;

    for (const ord of dayInvoices) {
      if (ord.status === 'refunded') continue;
      activeCount += 1;
      const metrics = calculateOrderSalesMetrics(ord, productCostMap);
      const pay = resolveOrderPaymentStatus(ord);
      sales += metrics.amount;
      profit += metrics.profit;
      paidTotal += pay.paidAmount;
      creditTotal += pay.remainingAmount;
      if (pay.status === 'credit') creditInvoicesCount += 1;
      if (pay.status === 'partial') partialInvoicesCount += 1;
    }

    return {
      sales: Number(sales.toFixed(2)),
      profit: Number(profit.toFixed(2)),
      paidTotal: Number(paidTotal.toFixed(2)),
      creditTotal: Number(creditTotal.toFixed(2)),
      activeCount,
      creditInvoicesCount,
      partialInvoicesCount
    };
  }, [dayInvoices, productCostMap]);

  // Smart search results
  const searchResults = useMemo(
    () => searchInvoicesAndDays(orders, searchQuery, productCostMap),
    [orders, searchQuery, productCostMap]
  );

  useEffect(() => {
    if (!highlightedOrderId) return;
    const timer = window.setTimeout(() => setHighlightedOrderId(null), 5000);
    return () => window.clearTimeout(timer);
  }, [highlightedOrderId]);

  const navigateToDay = (ymd: string, focusOrderId?: string) => {
    const [yStr, mStr] = ymd.split('-');
    const y = Number(yStr);
    const m = Number(mStr);
    if (y && m) {
      setSelectedYear(y);
      setSelectedMonth(m);
      setSelectedDayYmd(ymd);
      setDayStatusFilter('all');
      setViewLevel('day');
      setHighlightedOrderId(focusOrderId || null);
    }
  };

  const handleOpenYear = (year: number) => {
    setSelectedYear(year);
    setViewLevel('months');
  };

  const handleOpenMonth = (month: number) => {
    setSelectedMonth(month);
    setViewLevel('days');
  };

  const handleOpenDay = (ymd: string) => {
    setSelectedDayYmd(ymd);
    setDayStatusFilter('all');
    setHighlightedOrderId(null);
    setViewLevel('day');
  };

  const handleDirectDownloadPdf = (order: Order) => {
    try {
      const res = generateAndDownloadDetailedInvoicePdf({
        order,
        settings,
        currencySymbol,
        language,
        products
      });
      if (settings.enableSoundEffects) playSound('success');
      showToast(true, `تم تنزيل الفاتورة بصيغة PDF بنجاح: ${res.filename}`);
    } catch (err) {
      if (settings.enableSoundEffects) playSound('error');
      const details = err instanceof Error ? err.message : '';
      showToast(false, `تعذر تحميل ملف PDF للفاتورة ${order.orderNumber}${details ? ` (${details})` : ''}`);
    }
  };

  const handleDownloadPdfAndWhatsApp = async (order: Order) => {
    try {
      const resolvedPhone =
        order.customerPhone ||
        (order.customerId ? customers.find((c) => c.id === order.customerId)?.phone : '') ||
        '';
      const res = await downloadAndSendInvoiceViaWhatsApp({
        order,
        settings,
        currencySymbol,
        language,
        customerPhoneOverride: resolvedPhone,
        products
      });
      if (settings.enableSoundEffects) playSound('success');
      showToast(
        true,
        res.mode === 'native_file_share'
          ? `تم تنزيل ومشاركة الفاتورة PDF (${res.filename})`
          : `تم تحميل الفاتورة PDF (${res.filename}) وفتح واتساب`
      );
    } catch {
      if (settings.enableSoundEffects) playSound('error');
      showToast(false, `تعذر إرسال الفاتورة ${order.orderNumber} عبر واتساب`);
    }
  };

  const handleDownloadDayInvoicesPdf = () => {
    if (dayInvoices.length === 0) {
      showToast(false, 'لا توجد فواتير في هذا اليوم للتحميل أو الطباعة');
      return;
    }
    try {
      const filename = exportOrdersToPdf({
        orders: dayInvoices,
        products,
        settings,
        currencySymbol,
        language,
        filterSummary: formatYMDWithArabicDay(selectedDayYmd)
      });
      if (settings.enableSoundEffects) playSound('success');
      showToast(true, `تم تحميل كشف فواتير اليوم بصيغة PDF: ${filename}`);
    } catch {
      if (settings.enableSoundEffects) playSound('error');
      showToast(false, 'تعذر إنشاء ملف PDF لفواتير اليوم');
    }
  };

  const handleDownloadDayExcel = () => {
    if (dayInvoices.length === 0) {
      showToast(false, 'لا توجد فواتير في هذا اليوم للتصدير');
      return;
    }
    const filename = exportOrdersToExcel(dayInvoices, currencySymbol, language, products);
    if (settings.enableSoundEffects) playSound('success');
    showToast(true, `تم تصدير فواتير اليوم إلى Excel: ${filename}`);
  };

  const handlePrintDay = () => {
    if (dayInvoices.length === 0) {
      showToast(false, 'لا توجد فواتير في هذا اليوم للطباعة');
      return;
    }
    window.print();
  };

  const confirmRefundNow = () => {
    if (!refundConfirmOrder) return;
    refundOrder(refundConfirmOrder.id, true);
    if (settings.enableSoundEffects) playSound('click');
    showToast(true, `تم استرجاع الفاتورة ${refundConfirmOrder.orderNumber} وإعادة السلع للمخزون`);
    setRefundConfirmOrder(null);
  };

  const confirmDeleteNow = () => {
    if (!deleteConfirmOrder) return;
    const targetId = deleteConfirmOrder.id;
    const res = deleteOrder(targetId);
    if (!res.success) {
      if (settings.enableSoundEffects) playSound('error');
      showToast(false, res.message || 'تعذر مسح الفاتورة');
      setDeleteConfirmOrder(null);
      return;
    }
    if (selectedReceipt?.id === targetId) setSelectedReceipt(null);
    if (editingOrder?.id === targetId) setEditingOrder(null);
    if (refundConfirmOrder?.id === targetId) setRefundConfirmOrder(null);
    if (exchangeOrder?.id === targetId) setExchangeOrder(null);
    if (highlightedOrderId === targetId) setHighlightedOrderId(null);
    showToast(true, res.message || `تم مسح الفاتورة ${deleteConfirmOrder.orderNumber}`);
    setDeleteConfirmOrder(null);
  };

  const selectedMonthInfo =
    ARABIC_MONTHS.find((m) => m.month === selectedMonth) || ARABIC_MONTHS[0];

  const handleArchiveBack = () => {
    if (viewLevel === 'day') {
      setViewLevel('days');
    } else if (viewLevel === 'days') {
      setViewLevel('months');
    } else if (viewLevel === 'months') {
      setViewLevel('years');
    }
  };

  const headerTitle =
    viewLevel === 'years'
      ? 'الفواتير والأرشيف'
      : viewLevel === 'months'
      ? `أرشيف سنة ${selectedYear}`
      : viewLevel === 'days'
      ? `${selectedMonthInfo.nameAr} ${selectedYear}`
      : `فواتير ${formatYMDWithArabicDay(selectedDayYmd)}`;

  const headerSubtitle =
    viewLevel === 'day'
      ? `${dayTotals.activeCount} فاتورة · ${dayTotals.sales.toFixed(2)} ${currencySymbol}${
          dayTotals.creditTotal > 0 ? ` · كريدي ${dayTotals.creditTotal.toFixed(2)}` : ''
        }`
      : `${orders.length} فاتورة محفوظة${trashedCount > 0 ? ` · ${trashedCount} في سلة المهملات` : ''}`;

  return (
    <div
      ref={ordersScrollRef}
      onScroll={handleOrdersScroll}
      dir="rtl"
      className="dark flex-1 flex flex-col h-full overflow-y-auto bg-slate-950 text-slate-100 p-3 sm:p-5 space-y-4"
    >
      <StickyPageHeader
        title={headerTitle}
        subtitle={headerSubtitle}
        subtitleTone={
          viewLevel === 'day' && dayTotals.creditTotal > 0
            ? 'red'
            : offlineSalesQueue.length > 0
            ? 'amber'
            : 'green'
        }
        isAr
        onBack={viewLevel !== 'years' ? handleArchiveBack : undefined}
        backLabel={
          viewLevel === 'day'
            ? 'أيام الشهر'
            : viewLevel === 'days'
            ? 'الشهور'
            : 'السنوات'
        }
        rightSlot={
          <button
            type="button"
            onClick={() => navigateToDay(todayYmd)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 transition-colors active:scale-[0.98]"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>فواتير اليوم</span>
          </button>
        }
      />

      {/* Quick Actions, Existing Search Bar & Breadcrumb */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 sm:p-4 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {offlineSalesQueue.length > 0 && (
              <button
                type="button"
                onClick={() => void syncPendingOfflineSales()}
                disabled={!isOnline || isSyncingOfflineSales}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5"
              >
                {isSyncingOfflineSales ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Database className="w-3.5 h-3.5" />
                )}
                <span>مزامنة ({offlineSalesQueue.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigateToDay(todayYmd)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Calendar className="w-3.5 h-3.5 text-emerald-400" />
              <span>فواتير اليوم</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAccountingExportModal(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>المحاسبة TVA</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTrashModal(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>سلة المهملات{trashedCount > 0 ? ` (${trashedCount})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowClearAllInvoicesModal(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/35 text-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>مسح جميع الفواتير</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('invoice_ocr')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>استيراد فاتورة ذكي</span>
            </button>
          </div>
        </div>

        {/* Smart Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            inputMode="search"
            dir="auto"
            data-barcode-allow-input="true"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث برقم الفاتورة (#KD-...)، اسم الزبون، أو التاريخ مثل 03/12/2026 أو Wednesday 03/12/2026..."
            className="w-full ps-10 pe-10 py-3 text-xs sm:text-sm select-text bg-slate-950 border border-slate-700/80 rounded-2xl text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute end-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Interactive Breadcrumb: Year > Month > Day > Invoices */}
        <nav
          aria-label="مسار التنقل"
          className="flex flex-wrap items-center gap-1.5 text-xs font-bold"
        >
          <button
            type="button"
            onClick={() => setViewLevel('years')}
            className={`px-3 py-1.5 rounded-xl border transition-colors ${
              viewLevel === 'years'
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            السنوات
          </button>

          {viewLevel !== 'years' && (
            <>
              <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
              <button
                type="button"
                onClick={() => setViewLevel('months')}
                className={`px-3 py-1.5 rounded-xl border font-mono tabular-nums transition-colors ${
                  viewLevel === 'months'
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {selectedYear}
              </button>
            </>
          )}

          {(viewLevel === 'days' || viewLevel === 'day') && (
            <>
              <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
              <button
                type="button"
                onClick={() => setViewLevel('days')}
                className={`px-3 py-1.5 rounded-xl border transition-colors ${
                  viewLevel === 'days'
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {selectedMonthInfo.nameAr}
              </button>
            </>
          )}

          {viewLevel === 'day' && (
            <>
              <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold tabular-nums">
                {formatYMDWithArabicDay(selectedDayYmd)}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border flex items-center justify-between gap-2 shrink-0 ${
            feedback.ok
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search Results Overlay Panel */}
      {searchQuery.trim().length > 0 && (
        <div className="rounded-3xl bg-slate-900 border border-emerald-500/30 p-4 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-emerald-400" />
              <span>نتائج البحث ({searchResults.length}) — اضغط لفتح اليوم وفواتيره</span>
            </h3>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-bold text-slate-400 hover:text-white"
            >
              إغلاق البحث
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              لا توجد فواتير أو تواريخ مطابقة لـ &ldquo;{searchQuery}&rdquo;
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto">
              {searchResults.map((res, idx) => {
                if (res.type === 'day') {
                  return (
                    <button
                      key={`day-${res.ymd}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        navigateToDay(res.ymd);
                      }}
                      className="md:col-span-2 p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 hover:bg-emerald-950/70 text-start flex flex-wrap items-center justify-between gap-2 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <Calendar className="w-5 h-5 text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-xs sm:text-sm font-black text-white">
                            فتح يوم: {formatYMDWithArabicDay(res.ymd)}
                          </div>
                          <div className="text-[11px] text-emerald-300 tabular-nums">
                            {res.dayInvoiceCount} فاتورة مسجلة في هذا اليوم
                          </div>
                        </div>
                      </div>
                      <span className="font-mono font-black text-sm text-emerald-400 tabular-nums">
                        {(res.dayTotal || 0).toFixed(2)} {currencySymbol}
                      </span>
                    </button>
                  );
                }

                const ord = res.order!;
                const pay = resolveOrderPaymentStatus(ord);
                return (
                  <button
                    key={`ord-${ord.id}`}
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      navigateToDay(res.ymd, ord.id);
                    }}
                    className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-emerald-500/50 text-start flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-xs text-white">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                            pay.status === 'credit'
                              ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                              : pay.status === 'partial'
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {pay.status === 'credit'
                            ? 'كريدي'
                            : pay.status === 'partial'
                            ? 'دفع جزئي'
                            : 'مدفوعة'}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-200 truncate">
                        {ord.customerName || 'عميل عام'}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {formatYMDToDisplayDMY(res.ymd)} · {formatOrderTimeHM(ord.date)}
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="font-mono font-black text-sm text-white tabular-nums">
                        {ord.grandTotal.toFixed(2)} {currencySymbol}
                      </div>
                      <div className="text-[10px] text-emerald-400 font-bold">فتح اليوم ←</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 1: YEARS PAGE */}
      {viewLevel === 'years' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {yearSummaries.map((yr) => (
            <button
              key={yr.year}
              type="button"
              onClick={() => handleOpenYear(yr.year)}
              className="p-6 rounded-3xl bg-slate-900 border border-slate-800 hover:border-emerald-500/60 hover:bg-slate-900/90 text-start space-y-5 transition-all group shadow-lg"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-3xl sm:text-4xl font-black font-mono text-white tabular-nums">
                  {yr.year}
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-slate-800 group-hover:bg-emerald-600 text-slate-200 group-hover:text-white text-xs font-black tabular-nums transition-colors">
                  {yr.invoiceCount} فاتورة
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800">
                <div>
                  <div className="text-[11px] font-bold text-slate-400">إجمالي المبيعات</div>
                  <div className="text-lg font-black font-mono text-emerald-400 tabular-nums mt-0.5">
                    {yr.totalSales.toFixed(2)} <span className="text-xs">{currencySymbol}</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-slate-400">إجمالي الربح</div>
                  <div className="text-lg font-black font-mono text-sky-400 tabular-nums mt-0.5">
                    {yr.totalProfit.toFixed(2)} <span className="text-xs">{currencySymbol}</span>
                  </div>
                </div>
              </div>

              {yr.creditTotal > 0 && (
                <div className="text-[11px] font-bold text-rose-400 flex items-center justify-between pt-1">
                  <span>كريدي غير محصل:</span>
                  <span className="font-mono tabular-nums">
                    {yr.creditTotal.toFixed(2)} {currencySymbol}
                  </span>
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* VIEW 2: MONTHS PAGE (12 Arabic Months) */}
      {viewLevel === 'months' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {monthSummaries.map((m) => {
            const hasActivity = m.invoiceCount > 0;
            return (
              <button
                key={m.month}
                type="button"
                onClick={() => handleOpenMonth(m.month)}
                className={`p-4 sm:p-5 rounded-2xl border text-start space-y-3 transition-all ${
                  hasActivity
                    ? 'bg-slate-900 border-emerald-500/35 hover:border-emerald-400'
                    : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-base font-black text-white">{m.nameAr}</div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {String(m.month).padStart(2, '0')} / {m.year}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black tabular-nums ${
                      hasActivity
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {m.invoiceCount} فاتورة
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80">
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold">المبيعات</div>
                    <div
                      className={`text-sm font-black font-mono tabular-nums ${
                        hasActivity ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {m.totalSales.toFixed(2)} {currencySymbol}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold">الربح</div>
                    <div
                      className={`text-sm font-black font-mono tabular-nums ${
                        hasActivity ? 'text-sky-400' : 'text-slate-500'
                      }`}
                    >
                      {m.totalProfit.toFixed(2)} {currencySymbol}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* VIEW 3: DAYS PAGE (Calendar Grid 1 to 31: Green if has sales, Grey if empty) */}
      {viewLevel === 'days' && (
        <div className="rounded-3xl bg-slate-900 border border-slate-800 p-3 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-black text-white">
              أيام شهر {selectedMonthInfo.nameAr} {selectedYear}
            </h3>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span className="w-3 h-3 rounded-sm bg-emerald-600 border border-emerald-400" />
                <span>أيام فيها مبيعات</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <span className="w-3 h-3 rounded-sm bg-slate-800 border border-slate-700" />
                <span>أيام فارغة</span>
              </span>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
            {CALENDAR_WEEKDAY_HEADERS_AR.map((wd) => (
              <div
                key={wd}
                className="py-1.5 text-[10px] sm:text-xs font-black text-slate-400 truncate"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Calendar Cells 1..31 */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {Array.from({ length: calendarGrid.leadingEmptySlots }).map((_, i) => (
              <div
                key={`empty-${i}`}
                className="min-h-[68px] sm:min-h-[90px] rounded-2xl bg-slate-950/30 border border-slate-900"
              />
            ))}

            {calendarGrid.days.map((cell) => {
              const isToday = cell.ymd === todayYmd;
              return (
                <button
                  key={cell.ymd}
                  type="button"
                  onClick={() => handleOpenDay(cell.ymd)}
                  className={`min-h-[68px] sm:min-h-[92px] p-1.5 sm:p-2.5 rounded-2xl border text-start flex flex-col justify-between transition-all ${
                    cell.hasSales
                      ? 'bg-emerald-950/55 border-emerald-500/50 hover:bg-emerald-900/60 hover:border-emerald-400 text-white'
                      : 'bg-slate-800/45 border-slate-700/60 hover:bg-slate-800/80 text-slate-400'
                  } ${isToday ? 'ring-2 ring-sky-400/70' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-xs sm:text-sm font-black font-mono tabular-nums ${
                        cell.hasSales ? 'text-white' : 'text-slate-400'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {cell.hasSales && (
                      <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-black tabular-nums">
                        {cell.invoiceCount}
                      </span>
                    )}
                  </div>

                  <div className="w-full space-y-0.5">
                    {cell.hasSales ? (
                      <>
                        <div className="text-[10px] sm:text-xs font-mono font-black text-emerald-300 tabular-nums truncate">
                          {cell.totalSales.toFixed(0)} {currencySymbol}
                        </div>
                        <div className="sm:hidden text-[9px] text-emerald-400/90 font-bold tabular-nums">
                          {cell.invoiceCount} ف
                        </div>
                      </>
                    ) : (
                      <div className="text-[10px] font-mono text-slate-500 tabular-nums">0</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 4: DAY PAGE (Top Summary + Actions + Invoices Sorted Morning -> Night) */}
      {viewLevel === 'day' && (
        <div className="space-y-4">
          {/* Top of Day Page */}
          <div className="rounded-3xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  فواتير {formatYMDWithArabicDay(selectedDayYmd)}
                </h3>
                <p className="text-xs text-slate-400">
                  مرتبة زمنياً من الصباح إلى الليل · اضغط &ldquo;تعديل&rdquo; لتحديث أي فاتورة بدون حذف بياناتها
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadDayInvoicesPdf}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل فواتير اليوم PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadDayExcel}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-bold flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintDay}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة اليوم</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentTab('invoice_ocr')}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>استيراد فاتورة ذكي</span>
                </button>
              </div>
            </div>

            {/* Day KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                <div className="text-[11px] font-bold text-slate-400">مجموع اليوم</div>
                <div className="text-lg sm:text-xl font-black font-mono text-emerald-400 tabular-nums mt-0.5">
                  {dayTotals.sales.toFixed(2)} {currencySymbol}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                <div className="text-[11px] font-bold text-slate-400">عدد الفواتير</div>
                <div className="text-lg sm:text-xl font-black font-mono text-white tabular-nums mt-0.5">
                  {dayTotals.activeCount} فاتورة
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                  <span>الربح الصافي</span>
                </div>
                <div className="text-lg sm:text-xl font-black font-mono text-sky-400 tabular-nums mt-0.5">
                  {dayTotals.profit.toFixed(2)} {currencySymbol}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                <div className="text-[11px] font-bold text-slate-400">الكريدي المسجل</div>
                <div
                  className={`text-lg sm:text-xl font-black font-mono tabular-nums mt-0.5 ${
                    dayTotals.creditTotal > 0 ? 'text-rose-400' : 'text-slate-400'
                  }`}
                >
                  {dayTotals.creditTotal.toFixed(2)} {currencySymbol}
                </div>
              </div>
            </div>

            {/* Status Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {[
                { id: 'all' as const, label: `الكل (${dayInvoices.length})` },
                { id: 'paid' as const, label: 'مدفوعة' },
                { id: 'credit' as const, label: `كريدي (${dayTotals.creditInvoicesCount})` },
                { id: 'partial' as const, label: `دفع جزئي (${dayTotals.partialInvoicesCount})` }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDayStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black border transition-colors ${
                    dayStatusFilter === tab.id
                      ? tab.id === 'credit'
                        ? 'bg-rose-600 border-rose-500 text-white'
                        : tab.id === 'partial'
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Day Invoices Cards (Morning -> Night) */}
          {filteredDayInvoices.length === 0 ? (
            <EmptyStateCard
              icon={Receipt}
              title={
                dayStatusFilter === 'all'
                  ? 'لا توجد فواتير في هذا اليوم'
                  : 'لا توجد فواتير مطابقة لهذا الفلتر'
              }
              description={
                dayStatusFilter === 'all'
                  ? 'لم يتم تسجيل أي مبيعات في هذا التاريخ بعد.'
                  : 'جرب اختيار حالة دفع أخرى لعرض فواتير اليوم.'
              }
              actionLabel={dayStatusFilter === 'all' ? 'استيراد فاتورة ذكي' : 'عرض جميع فواتير اليوم'}
              onAction={() => {
                if (dayStatusFilter === 'all') {
                  setCurrentTab('invoice_ocr');
                } else {
                  setDayStatusFilter('all');
                }
              }}
              tone="slate"
            />
          ) : (
            <div className="space-y-3">
              {filteredDayInvoices.map((ord) => {
                const pay = resolveOrderPaymentStatus(ord);
                const isRefunded = ord.status === 'refunded';
                const isHighlighted = highlightedOrderId === ord.id;
                const itemsCount = ord.items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
                const timeHM = formatOrderTimeHM(ord.date);
                const methodLabel =
                  PAYMENT_METHOD_LABELS_AR[ord.paymentMethod] || ord.paymentMethod;
                const editHistory = ord.editHistory || [];
                const lastEdit = editHistory.length > 0 ? editHistory[editHistory.length - 1] : null;
                const isHistoryExpanded = expandedHistoryId === ord.id;

                return (
                  <div
                    key={ord.id}
                    className={`rounded-3xl bg-slate-900 border p-4 sm:p-5 space-y-3 transition-all ${
                      isHighlighted
                        ? 'border-emerald-400 ring-2 ring-emerald-500/30'
                        : pay.status === 'credit' && !isRefunded
                        ? 'border-rose-500/40'
                        : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {/* Card Top Row */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        {/* Line 1: Customer Name + Time + Invoice Number + Status */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-black text-white">
                            <User className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{ord.customerName || 'عميل عام'}</span>
                          </span>

                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-800 text-slate-200 font-mono text-xs font-bold tabular-nums">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{timeHM}</span>
                          </span>

                          <span className="font-mono font-black text-xs text-sky-300 bg-sky-500/10 border border-sky-500/25 px-2.5 py-0.5 rounded-lg">
                            {ord.orderNumber}
                          </span>

                          {/* Payment Status Badge (always icon + text) */}
                          {isRefunded ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 text-[11px] font-black">
                              <RotateCcw className="w-3 h-3" />
                              <span>مسترجعة</span>
                            </span>
                          ) : pay.status === 'credit' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-600/20 border border-rose-500/50 text-rose-400 text-[11px] font-black">
                              <CreditCard className="w-3 h-3" />
                              <span>كريدي</span>
                            </span>
                          ) : pay.status === 'partial' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-black">
                              <PieChart className="w-3 h-3" />
                              <span>دفع جزئي</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-black">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>مدفوعة</span>
                            </span>
                          )}

                          {ord.isEdited && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedHistoryId(isHistoryExpanded ? null : ord.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-black hover:bg-amber-500/25"
                              title="اضغط لعرض سجل التعديلات والمجموع القديم"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>تم التعديل</span>
                            </button>
                          )}
                        </div>

                        {/* Line 2: Metadata (Payment method + items count + partial breakdown) */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                          <span>طريقة الدفع: <b className="text-slate-200">{methodLabel}</b></span>
                          <span className="tabular-nums">عدد السلع: <b className="text-slate-200">{itemsCount}</b></span>
                          {pay.status === 'partial' && !isRefunded && (
                            <span className="tabular-nums text-amber-300 font-bold">
                              مدفوع: {pay.paidAmount.toFixed(2)} · باقي كريدي:{' '}
                              <span className="text-rose-400">{pay.remainingAmount.toFixed(2)} {currencySymbol}</span>
                            </span>
                          )}
                          {lastEdit && (
                            <span className="text-[11px] text-amber-300/90 tabular-nums">
                              المجموع السابق المحفوظ: {lastEdit.previousTotal.toFixed(2)} {currencySymbol}
                            </span>
                          )}
                        </div>

                        {/* Items Preview */}
                        {ord.items.length > 0 && (
                          <div className="text-[11px] text-slate-400 truncate">
                            {ord.items.map((it) => `${it.productName} ×${it.quantity}`).join(' · ')}
                          </div>
                        )}
                      </div>

                      {/* Total Amount */}
                      <div className="text-end shrink-0">
                        <div className="text-[10px] font-bold text-slate-400">المجموع</div>
                        <div
                          className={`text-lg sm:text-xl font-black font-mono tabular-nums ${
                            isRefunded
                              ? 'line-through text-slate-500'
                              : pay.status === 'credit'
                              ? 'text-rose-400'
                              : pay.status === 'partial'
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                          }`}
                        >
                          {ord.grandTotal.toFixed(2)} {currencySymbol}
                        </div>
                      </div>
                    </div>

                    {/* Expandable Preserved Edit History */}
                    {isHistoryExpanded && editHistory.length > 0 && (
                      <div className="p-3 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-1.5 text-[11px]">
                        <div className="font-black text-amber-300 flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5" />
                          <span>سجل التعديلات المحفوظ ({editHistory.length})</span>
                        </div>
                        {editHistory
                          .slice()
                          .reverse()
                          .map((h) => (
                            <div
                              key={h.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-slate-300 border-t border-slate-800/80 pt-1.5"
                            >
                              <span className="tabular-nums">
                                المجموع السابق: <b className="text-amber-300 font-mono">{h.previousTotal.toFixed(2)}</b>
                                {' ← '}
                                الجديد: <b className="text-emerald-400 font-mono">{h.newTotal.toFixed(2)} {currencySymbol}</b>
                              </span>
                              <span className="text-slate-400 font-mono tabular-nums">
                                {formatYMDToDisplayDMY(toLocalDateYMD(h.editedAt))} {formatOrderTimeHM(h.editedAt)} · {h.editedBy}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => setEditingOrder(ord)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1.5 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReceiptViewMode('detailed');
                          setSelectedReceipt(ord);
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-sky-400" />
                        <span>عرض مفصل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDirectDownloadPdf(ord)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-400" />
                        <span>PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDownloadPdfAndWhatsApp(ord)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-700/80 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>واتساب</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReceiptViewMode('thermal');
                          setSelectedReceipt(ord);
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>طباعة</span>
                      </button>

                      {!isRefunded && (
                        <button
                          type="button"
                          onClick={() => setExchangeOrder(ord)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          <span>إرجاع / تبديل</span>
                        </button>
                      )}

                      <div className="flex items-center gap-2 ms-auto">
                        {!isRefunded && (
                          <button
                            type="button"
                            onClick={() => setRefundConfirmOrder(ord)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center gap-1.5 transition-colors"
                            title="استرجاع كامل"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>استرجاع</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setDeleteConfirmOrder(ord)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-600/15 hover:bg-red-600/30 border border-red-500/40 text-red-400 text-xs font-extrabold flex items-center gap-1.5 transition-colors"
                          title="مسح الفاتورة الوهمية"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>مسح</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modals */}

      <EditOrderModal
        order={editingOrder}
        isOpen={!!editingOrder}
        onClose={() => setEditingOrder(null)}
        onSaved={(updated) => {
          if (selectedReceipt?.id === updated.id) {
            setSelectedReceipt(updated);
          }
          const newDay = extractInvoiceLocalDateYMD(updated.date) || selectedDayYmd;
          navigateToDay(newDay, updated.id);
          showToast(
            true,
            `تم تعديل الفاتورة ${updated.orderNumber} (${updated.grandTotal.toFixed(2)} ${currencySymbol}) — تم الحفظ في ${formatYMDWithArabicDay(newDay)}`
          );
        }}
      />

      {selectedReceipt && (
        <ReceiptModal
          order={selectedReceipt}
          initialViewMode={receiptViewMode}
          onClose={() => setSelectedReceipt(null)}
        />
      )}

      {refundConfirmOrder && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
          onClick={() => setRefundConfirmOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-slate-900 text-slate-100 rounded-2xl p-5 shadow-sm border border-slate-800 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white">استرجاع الفاتورة</h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  هل أنت متأكد من استرجاع الفاتورة {refundConfirmOrder.orderNumber} ({refundConfirmOrder.grandTotal.toFixed(2)} {currencySymbol}) وإعادة السلع إلى المخزون؟
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRefundConfirmOrder(null)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmRefundNow}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold"
              >
                تأكيد الاسترجاع
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirmOrder && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80"
          onClick={() => setDeleteConfirmOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-slate-900 text-slate-100 rounded-2xl p-5 shadow-sm border border-red-500/40 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-extrabold text-sm text-white">تأكيد مسح الفاتورة الوهمية</h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  هل أنت متأكد من مسح هذه الفاتورة نهائياً؟ سيتم إرجاع كميات المنتجات للمخزون، وخصم مبلغها من دين الزبون، وحذف مبيعاتها وأرباحها من جميع التقارير والإحصائيات دون التأثير على باقي الفواتير.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 font-bold">رقم الفاتورة:</span>
                <span className="font-mono font-black text-white tabular-nums">
                  {deleteConfirmOrder.orderNumber}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 font-bold">اسم الزبون:</span>
                <span className="font-extrabold text-sky-300 truncate">
                  {deleteConfirmOrder.customerName || 'عميل عام'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                <span className="text-slate-400 font-bold">المبلغ:</span>
                <span className="font-mono font-black text-sm text-red-400 tabular-nums">
                  {deleteConfirmOrder.grandTotal.toFixed(2)} {currencySymbol}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteConfirmOrder(null)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmDeleteNow}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>تأكيد المسح</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ReturnExchangeModal
        order={exchangeOrder}
        isOpen={!!exchangeOrder}
        onClose={() => setExchangeOrder(null)}
        onSuccess={(message) => {
          if (settings.enableSoundEffects) playSound('success');
          showToast(true, message);
        }}
      />

      <AccountingTvaExportModal
        isOpen={showAccountingExportModal}
        onClose={() => setShowAccountingExportModal(false)}
      />

      {showClearAllInvoicesModal && (
        <ClearAllInvoicesModal
          onClose={() => setShowClearAllInvoicesModal(false)}
          onSuccess={(message) => showToast(true, message)}
        />
      )}

      {showTrashModal && (
        <InvoicesTrashModal
          onClose={() => setShowTrashModal(false)}
          onSuccess={(message) => showToast(true, message)}
        />
      )}
    </div>
  );
};
