import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  DollarSign,
  Calendar,
  Package,
  AlertTriangle,
  CheckCircle2,
  Printer,
  Share2,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  ChevronDown,
  ChevronUp,
  FileText,
  ShieldAlert,
  X,
  Sparkles,
  Save
} from 'lucide-react';
import { Customer, CreditTransaction, Order, Product } from '../../types';
import { computeCustomerProfitDashboard, InvoiceProfitSummary } from '../../utils/customerProfitMath';
import { usePos } from '../../context/PosContext';

interface CustomerProfitDashboardViewProps {
  customer: Customer;
  customerOrders: Order[];
  transactions: CreditTransaction[];
  products: Product[];
  currencySymbol: string;
  language: 'ar' | 'fr' | 'en';
  storeName: string;
  onClose?: () => void;
}

export const CustomerProfitDashboardView: React.FC<CustomerProfitDashboardViewProps> = ({
  customer,
  customerOrders,
  transactions,
  products,
  currencySymbol,
  language,
  storeName,
  onClose
}) => {
  const isAr = language === 'ar';
  const { updateProductPurchaseCostAndRecalculateProfit } = usePos();

  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState<boolean>(false);
  const [showMissingCostModal, setShowMissingCostModal] = useState<boolean>(false);
  const [missingCostInputs, setMissingCostInputs] = useState<Record<string, string>>({});
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  const latestTx = transactions[0];
  const lastActivityDate = latestTx?.date || customer.createdAt;

  const profitData = useMemo(
    () =>
      computeCustomerProfitDashboard(
        customerOrders,
        products,
        customer.balance,
        lastActivityDate,
        selectedMonth,
        selectedYear
      ),
    [customerOrders, products, customer.balance, lastActivityDate, selectedMonth, selectedYear]
  );

  const missingCostProductNames = useMemo(() => {
    const set = new Set<string>();
    customerOrders.forEach((o) => {
      o.items.forEach((it) => {
        const prod = products.find((p) => p.id === it.productId || p.name === it.productName);
        const effectiveCost =
          typeof it.costPrice === 'number' && it.costPrice > 0
            ? it.costPrice
            : prod?.costPrice ?? 0;
        if (effectiveCost <= 0) {
          set.add(it.productName);
        }
      });
    });
    return Array.from(set);
  }, [customerOrders, products]);

  const availableYears = useMemo(() => {
    const yearsSet = new Set<string>();
    customerOrders.forEach((o) => {
      if (o.date) {
        const y = new Date(o.date).getFullYear();
        if (!isNaN(y)) yearsSet.add(String(y));
      }
    });
    yearsSet.add(String(new Date().getFullYear()));
    return Array.from(yearsSet).sort().reverse();
  }, [customerOrders]);

  const profitSummaryText = useMemo(() => {
    return isAr
      ? `📊 ملخص أرباح الزبون "${customer.name}" لدى "${storeName}":\n` +
          `• مجموع البيع: ${profitData.totalSales.toFixed(2)} ${currencySymbol}\n` +
          `• مجموع الربح الكلي: ${profitData.totalGrossProfit.toFixed(2)} ${currencySymbol}\n` +
          `• نسبة الربح: ${profitData.profitMarginPct}%\n` +
          `• ربح الفواتير المدفوعة: ${profitData.paidInvoicesProfit.toFixed(2)} ${currencySymbol}\n` +
          `• ربح الدين المعلق: ${profitData.creditInvoicesProfit.toFixed(2)} ${currencySymbol}\n` +
          `• عدد الفواتير: ${profitData.invoicesCount}\n` +
          `• متوسط قيمة الفاتورة: ${profitData.averageInvoiceValue.toFixed(2)} ${currencySymbol}\n` +
          `شكراً لثقتكم!`
      : `📊 Client Profit Summary for "${customer.name}" at "${storeName}":\n` +
          `• Total Sales: ${profitData.totalSales.toFixed(2)} ${currencySymbol}\n` +
          `• Gross Profit: ${profitData.totalGrossProfit.toFixed(2)} ${currencySymbol}\n` +
          `• Margin: ${profitData.profitMarginPct}%\n` +
          `• Invoices: ${profitData.invoicesCount}\n` +
          `Thank you!`;
  }, [customer.name, storeName, profitData, currencySymbol, isAr]);

  const handleShareSummary = () => {
    if (navigator.share) {
      navigator
        .share({
          title: `أرباح الزبون ${customer.name}`,
          text: profitSummaryText
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(profitSummaryText);
      setShareToast(true);
      setTimeout(() => setShareToast(false), 2500);
    }
  };

  const handlePrintSummary = () => {
    window.print();
  };

  const handleSaveMissingCost = (productName: string) => {
    const rawVal = missingCostInputs[productName];
    const costVal = parseFloat(rawVal);
    if (isNaN(costVal) || costVal < 0) return;

    updateProductPurchaseCostAndRecalculateProfit(productName, costVal);
    setSaveSuccessMsg(
      isAr
        ? `تم حفظ ثمن الشراء لـ "${productName}" وإعادة حساب أرباح جميع الفواتير بنجاح!`
        : `Saved cost for "${productName}" & recalculated all invoice profits!`
    );
    setTimeout(() => setSaveSuccessMsg(null), 3000);
    setMissingCostInputs((prev) => ({ ...prev, [productName]: '' }));
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-6 shadow-xl">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              {isAr ? `لوحة متابعة أرباح الزبون: ${customer.name}` : `Customer Profit Dashboard: ${customer.name}`}
            </h3>
            {profitData.missingCostItemsCount > 0 && (
              <button
                type="button"
                onClick={() => setShowMissingCostModal(true)}
                className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer animate-pulse"
                title={isAr ? 'اضغط لإدخال أثمان الشراء الناقصة وتحديث الأرباح' : 'Click to enter missing cost prices'}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{isAr ? `ثمن الشراء ناقص (${profitData.missingCostItemsCount}) — اضغط للإصلاح` : `Missing Cost (${profitData.missingCostItemsCount})`}</span>
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isAr
              ? 'حساب دقيق للأرباح بناءً على الفواتير المعروضة وثمن الشراء والبيع'
              : 'Precise item-level gross profit computation & analytics'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrintSummary}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>{isAr ? 'طباعة التقرير' : 'Print'}</span>
          </button>

          <button
            type="button"
            onClick={handleShareSummary}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <Share2 className="w-4 h-4" />
            <span>{isAr ? 'مشاركة الملخص' : 'Share'}</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Share Toast */}
      {shareToast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{isAr ? 'تم نسخ ملخص أرباح الزبون إلى الحافظة بنجاح' : 'Customer profit summary copied to clipboard'}</span>
        </div>
      )}

      {/* Success Save Toast */}
      {saveSuccessMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-2 shadow-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Alerts Section */}
      {(profitData.isDebtOverdue || profitData.lossSalesCount > 0 || profitData.missingCostItemsCount > 0) && (
        <div className="space-y-2">
          {profitData.isDebtOverdue && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2.5 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {isAr
                  ? `تنبيه: تأخر الزبون "${customer.name}" في أداء الدين المتبقي (أكثر من 15 يوم بدون سداد).`
                  : `Alert: Customer delayed debt repayment (>15 days inactive with debt).`}
              </span>
            </div>
          )}

          {profitData.lossSalesCount > 0 && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs flex items-center gap-2.5 font-bold">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {isAr
                  ? `تنبيه: تم تسجيل ${profitData.lossSalesCount} منتج بيع بثمن أقل من ثمن الشراء أو بربح ضعيف جداً!`
                  : `Warning: ${profitData.lossSalesCount} items sold below cost price or with very low margin.`}
              </span>
            </div>
          )}

          {profitData.missingCostItemsCount > 0 && (
            <div
              onClick={() => setShowMissingCostModal(true)}
              className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-3 font-bold cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors shadow-2xs"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {isAr
                    ? `تنبيه: ثمن الشراء ناقص (${profitData.missingCostItemsCount} منتج) — انقر هنا لإدخال أثمان الشراء وحساب الأرباح فوراً.`
                    : `Alert: Missing cost price (${profitData.missingCostItemsCount} items). Click here to fix.`}
                </span>
              </div>
              <span className="px-3 py-1 rounded-xl bg-amber-600 text-white text-xs font-extrabold shrink-0">
                {isAr ? 'إصلاح الآن' : 'Fix Now'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Missing Cost Repair Modal */}
      {showMissingCostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 overflow-y-auto">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h4 className="font-black text-slate-900 dark:text-white text-sm sm:text-base">
                  {isAr ? 'إصلاح أثمان الشراء الناقصة' : 'Fix Missing Cost Prices'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowMissingCostModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isAr
                ? 'أدخل ثمن الشراء لكل منتج أدناه. عند الحفظ، سيتم تخزين الثمن نهائياً في النظام وإعادة حساب ربح هذه الفاتورة وجميع الفواتير السابقة تلقائياً ليختفي التنبيه.'
                : 'Enter the cost price for each product below. Upon saving, profits for this and all past invoices will be automatically recalculated.'}
            </p>

            {missingCostProductNames.length === 0 ? (
              <div className="p-6 text-center text-xs text-emerald-600 font-bold">
                {isAr ? 'جميع أثمان الشراء متوفرة وليست ناقصة!' : 'All product cost prices are available!'}
              </div>
            ) : (
              <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                {missingCostProductNames.map((prodName) => (
                  <div
                    key={prodName}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {prodName}
                      </div>
                      <div className="text-[11px] text-amber-600 dark:text-amber-400 font-bold mt-0.5">
                        {isAr ? 'ثمن الشراء مفقود (0.00)' : 'Cost missing'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder={isAr ? 'ثمن الشراء' : 'Cost price'}
                        value={missingCostInputs[prodName] || ''}
                        onChange={(e) =>
                          setMissingCostInputs((prev) => ({ ...prev, [prodName]: e.target.value }))
                        }
                        className="w-28 px-3 py-2 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveMissingCost(prodName)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 shrink-0 shadow-xs"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isAr ? 'حفظ' : 'Save'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowMissingCostModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6 Customer Profit Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>{isAr ? 'مجموع البيع الكلي' : 'Total Sales'}</span>
            <DollarSign className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white mt-1.5">
            {profitData.totalSales.toFixed(2)} <span className="text-xs font-bold">{currencySymbol}</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr ? `منذ أول فاتورة (${profitData.invoicesCount} فاتورة)` : `Since first invoice (${profitData.invoicesCount} orders)`}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>{isAr ? 'مجموع الربح الكلي' : 'Total Gross Profit'}</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
            {profitData.totalGrossProfit.toFixed(2)} <span className="text-xs font-bold">{currencySymbol}</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr ? `نسبة الربح الإجمالية: ${profitData.profitMarginPct}%` : `Overall margin: ${profitData.profitMarginPct}%`}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>{isAr ? 'ربح الفواتير المدفوعة' : 'Paid Invoices Profit'}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white mt-1.5">
            {profitData.paidInvoicesProfit.toFixed(2)} <span className="text-xs font-bold">{currencySymbol}</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr ? 'مدفوعة كاش أو تحويل' : 'Cash or digital paid'}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>{isAr ? 'ربح الدين المعلق' : 'Pending Debt Profit'}</span>
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-amber-700 dark:text-amber-400 mt-1.5">
            {profitData.creditInvoicesProfit.toFixed(2)} <span className="text-xs font-bold">{currencySymbol}</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr ? 'أرباح في ذمة الكريدي' : 'Gross profit in credit'}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>{isAr ? 'متوسط قيمة الفاتورة' : 'Average Invoice Value'}</span>
            <Package className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white mt-1.5">
            {profitData.averageInvoiceValue.toFixed(2)} <span className="text-xs font-bold">{currencySymbol}</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr ? `لكل من أصل ${profitData.invoicesCount} فاتورة` : `Across ${profitData.invoicesCount} orders`}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>{isAr ? 'مقارنة الشهر الحالي' : 'MoM Comparison'}</span>
            {profitData.monthOverMonthGrowthPct >= 0 ? (
              <ArrowUpRight className="w-4 h-4 text-emerald-600" />
            ) : (
              <ArrowDownRight className="w-4 h-4 text-rose-600" />
            )}
          </div>
          <div
            className={`text-xl sm:text-2xl font-extrabold tabular-nums mt-1.5 ${
              profitData.monthOverMonthGrowthPct >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
            }`}
          >
            {profitData.monthOverMonthGrowthPct >= 0 ? '+' : ''}
            {profitData.monthOverMonthGrowthPct}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? `هذا الشهر: ${profitData.thisMonthProfit.toFixed(0)} | السابق: ${profitData.lastMonthProfit.toFixed(0)}`
              : `This: ${profitData.thisMonthProfit.toFixed(0)} | Last: ${profitData.lastMonthProfit.toFixed(0)}`}
          </div>
        </div>
      </div>

      {/* Filtering Toolbar: Year / Month */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
            {isAr ? 'تصفية الأرباح بالفترة:' : 'Filter Period:'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
          >
            <option value="all">{isAr ? 'كل السنوات' : 'All Years'}</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
          >
            <option value="all">{isAr ? 'كل الشهور' : 'All Months'}</option>
            {[
              { m: '01', name: isAr ? 'يناير' : 'January' },
              { m: '02', name: isAr ? 'فبراير' : 'February' },
              { m: '03', name: isAr ? 'مارس' : 'March' },
              { m: '04', name: isAr ? 'أبريل' : 'April' },
              { m: '05', name: isAr ? 'ماي' : 'May' },
              { m: '06', name: isAr ? 'يونيو' : 'June' },
              { m: '07', name: isAr ? 'يوليوز' : 'July' },
              { m: '08', name: isAr ? 'غشت' : 'August' },
              { m: '09', name: isAr ? 'شتنبر' : 'September' },
              { m: '10', name: isAr ? 'أكتوبر' : 'October' },
              { m: '11', name: isAr ? 'نونبر' : 'November' },
              { m: '12', name: isAr ? 'دجنبر' : 'December' }
            ].map((item) => (
              <option key={item.m} value={`${selectedYear !== 'all' ? selectedYear : new Date().getFullYear()}-${item.m}`}>
                {item.name}
              </option>
            ))}
          </select>

          {(selectedYear !== 'all' || selectedMonth !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSelectedYear('all');
                setSelectedMonth('all');
              }}
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline px-2"
            >
              {isAr ? 'إلغاء التصفية' : 'Reset Filter'}
            </button>
          )}
        </div>
      </div>

      {/* 6-Month Profit Trend Visual Chart */}
      <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
          <span>{isAr ? '📈 تطور أرباح آخر 6 أشهر مع هذا الزبون' : '6-Month Profit Trend'}</span>
          <span className="text-[11px] text-slate-400 font-mono">({currencySymbol})</span>
        </div>

        <div className="grid grid-cols-6 gap-2 pt-2 items-end h-32">
          {profitData.monthlyTrend.map((m) => {
            const maxProfit = Math.max(1, ...profitData.monthlyTrend.map((x) => x.profit));
            const heightPct = Math.max(10, Math.round((m.profit / maxProfit) * 100));
            return (
              <div key={m.monthKey} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {m.profit > 0 ? m.profit.toFixed(0) : ''}
                </div>
                <div
                  className="w-full bg-emerald-600/80 hover:bg-emerald-600 rounded-t-lg transition-all"
                  style={{ height: `${heightPct}%` }}
                  title={`${m.label}: ${m.profit} ${currencySymbol}`}
                />
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold truncate">
                  {m.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Products with Customer */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top 5 Most Profitable */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs font-black text-slate-900 dark:text-white">
            <span>{isAr ? '⭐ أكثر 5 منتجات ربحاً مع هذا الزبون' : 'Top 5 Most Profitable Products'}</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          {profitData.topProfitableProducts.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-2">
              {isAr ? 'لا توجد بيانات كافية بعد' : 'No product profit data yet'}
            </p>
          ) : (
            <div className="space-y-2">
              {profitData.topProfitableProducts.map((p, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-black text-[10px] flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums font-mono">
                    <span className="text-slate-500">×{p.qty}</span>
                    <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                      +{p.profit.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top 5 Most Frequently Bought */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs font-black text-slate-900 dark:text-white">
            <span>{isAr ? '🛒 أكثر 5 منتجات يشتريها' : 'Top 5 Most Bought Products'}</span>
            <Package className="w-4 h-4 text-blue-500" />
          </div>
          {profitData.topBoughtProducts.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-2">
              {isAr ? 'لا توجد بيانات مشتريات بعد' : 'No purchase data yet'}
            </p>
          ) : (
            <div className="space-y-2">
              {profitData.topBoughtProducts.map((p, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-black text-[10px] flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums font-mono">
                    <span className="font-bold text-slate-700 dark:text-slate-300">×{p.qty}</span>
                    <span className="text-slate-500">{p.spent.toFixed(2)} {currencySymbol}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Invoice Breakdown List with Item-Level Profit View */}
      <div className="space-y-3">
        <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
          {isAr ? `تفصيل فواتير الزبون (${profitData.invoices.length})` : `Invoice Breakdown (${profitData.invoices.length})`}
        </h4>

        {profitData.invoices.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-center text-xs text-slate-500">
            {isAr ? 'لا توجد فواتير مسجلة لهذا الزبون في الفترة المحددة' : 'No invoices found for this period'}
          </div>
        ) : (
          <div className="space-y-2">
            {profitData.invoices.map((inv) => {
              const isExpanded = expandedInvoiceId === inv.orderId;
              return (
                <div key={inv.orderId} className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-800/30">
                  <div
                    onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.orderId)}
                    className="p-3.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-black text-slate-900 dark:text-white">
                          {inv.orderNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {new Date(inv.date).toLocaleString(isAr ? 'ar-MA' : 'en-US')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 tabular-nums text-xs">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">{isAr ? 'المجموع: ' : 'Total: '}</span>
                        <strong className="text-slate-900 dark:text-white font-bold">{inv.total.toFixed(2)} {currencySymbol}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">{isAr ? 'الربح: ' : 'Profit: '}</span>
                        <strong className="text-emerald-700 dark:text-emerald-400 font-black">+{inv.profit.toFixed(2)} {currencySymbol}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">{isAr ? 'النسبة: ' : 'Margin: '}</span>
                        <strong className="text-amber-700 dark:text-amber-300 font-black">{inv.marginPct}%</strong>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          inv.status === 'credit'
                            ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                            : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                        }`}
                      >
                        {inv.status === 'credit' ? (isAr ? 'دين كريدي' : 'Credit') : isAr ? 'مدفوعة' : 'Paid'}
                      </span>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </div>
                  </div>

                  {/* Expanded Item-Level Profit Breakdown */}
                  {isExpanded && (
                    <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="text-[11px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
                        {isAr ? 'تفصيل ربح كل منتج في الفاتورة:' : 'Item-level profit breakdown:'}
                      </div>
                      <div className="space-y-1.5">
                        {inv.items.map((item, idx) => (
                          <div key={idx} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs font-mono">
                            <div className="flex items-center gap-2">
                              <span className="text-slate-500 font-bold">#{idx + 1}</span>
                              <span className="font-sans font-bold text-slate-900 dark:text-white">{item.productName}</span>
                              <span className="text-slate-500">×{item.quantity}</span>
                            </div>
                            <div className="flex items-center gap-3 tabular-nums">
                              <span>
                                {isAr ? 'بيع: ' : 'Sell: '}{item.sellingPrice.toFixed(2)}
                              </span>
                              <span>
                                {isAr ? 'شراء: ' : 'Cost: '}
                                {item.hasMissingCost ? (
                                  <button
                                    type="button"
                                    onClick={() => setShowMissingCostModal(true)}
                                    className="text-rose-600 font-bold underline hover:text-rose-700"
                                  >
                                    {isAr ? 'ثمن الشراء ناقص (إصلاح)' : 'Missing (Fix)'}
                                  </button>
                                ) : (
                                  item.costPrice.toFixed(2)
                                )}
                              </span>
                              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                {item.hasMissingCost ? '0.00' : `+${item.itemProfit.toFixed(2)} ${currencySymbol}`}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
