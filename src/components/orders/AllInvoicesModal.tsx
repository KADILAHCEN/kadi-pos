import React, { useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { Order } from '../../types';
import {
  calculateSalesReport,
  extractInvoiceLocalDateYMD,
  filterAndSortInvoices
} from '../../utils/posLedgerMath';
import { getLocalTodayYMD } from '../../utils/expenses';
import { resolveOrderPaymentStatus } from '../../utils/invoiceArchive';
import { EditOrderModal } from './EditOrderModal';
import { ReceiptModal } from '../pos/ReceiptModal';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CreditCard,
  Eye,
  Pencil,
  Receipt,
  Search,
  Trash2,
  User,
  X
} from 'lucide-react';

interface AllInvoicesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AllInvoicesModal: React.FC<AllInvoicesModalProps> = ({ isOpen, onClose }) => {
  const { orders, products, currencySymbol, language, deleteOrder } = usePos();
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [customerQuery, setCustomerQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | 'cash' | 'credit'>('all');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<Order | null>(null);
  const [deleteConfirmOrder, setDeleteConfirmOrder] = useState<Order | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const confirmDeleteNow = () => {
    if (!deleteConfirmOrder) return;
    const targetId = deleteConfirmOrder.id;
    const res = deleteOrder(targetId);
    if (res.success) {
      if (previewReceipt?.id === targetId) setPreviewReceipt(null);
      if (editingOrder?.id === targetId) setEditingOrder(null);
      setSavedToast(
        isAr
          ? res.message || `تم مسح الفاتورة ${deleteConfirmOrder.orderNumber}`
          : isFr
          ? `Facture ${deleteConfirmOrder.orderNumber} supprimée (${deleteConfirmOrder.grandTotal.toFixed(2)} ${currencySymbol})`
          : `Invoice ${deleteConfirmOrder.orderNumber} deleted (${deleteConfirmOrder.grandTotal.toFixed(2)} ${currencySymbol})`
      );
      setTimeout(() => setSavedToast(null), 5000);
    }
    setDeleteConfirmOrder(null);
  };

  const filteredInvoices = useMemo(
    () =>
      filterAndSortInvoices(orders, {
        query: customerQuery,
        date: dateFilter,
        paymentMethod: methodFilter
      }),
    [orders, customerQuery, dateFilter, methodFilter]
  );

  const summary = useMemo(() => {
    const salesReport = calculateSalesReport(filteredInvoices, products);
    let cashCount = 0;
    let creditCount = 0;
    for (const o of filteredInvoices) {
      if (o.paymentMethod === 'credit') creditCount++;
      else cashCount++;
    }
    return {
      totalAmount: salesReport.totalAmount,
      totalCost: salesReport.totalCost,
      totalProfit: salesReport.totalProfit,
      profitRatio: salesReport.profitRatio,
      cashCount,
      creditCount
    };
  }, [filteredInvoices, products]);

  if (!isOpen) return null;

  const todayYmd = getLocalTodayYMD();

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 animate-in fade-in duration-150"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/60 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-black text-base text-slate-900 dark:text-white truncate">
                  {isAr ? 'فواتير (كاش وكريدي)' : isFr ? 'Toutes les factures (Cash & Crédit)' : 'All Invoices (Cash & Credit)'}
                </h3>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {isAr
                    ? `${filteredInvoices.length} فاتورة · المجموع: ${summary.totalAmount.toFixed(2)} ${currencySymbol} · اضغط على أي فاتورة لتعديلها`
                    : isFr
                    ? `${filteredInvoices.length} factures · Total: ${summary.totalAmount.toFixed(2)} ${currencySymbol} · Cliquez pour modifier`
                    : `${filteredInvoices.length} invoices · Total: ${summary.totalAmount.toFixed(2)} ${currencySymbol} · Click any invoice to edit`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors shrink-0"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search by Customer & Date + Payment Method Filters */}
          <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 shrink-0">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              {/* Customer / Invoice search */}
              <div className="sm:col-span-7 relative">
                <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  inputMode="search"
                  dir="auto"
                  data-barcode-allow-input="true"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  value={customerQuery}
                  onChange={(e) => setCustomerQuery(e.target.value)}
                  autoFocus
                  placeholder={
                    isAr
                      ? 'ابحث بالزبون أو رقم الفاتورة أو السلعة...'
                      : isFr
                      ? 'Rechercher par client, n° facture ou produit...'
                      : 'Search by customer, invoice #, or product...'
                  }
                  className="w-full ps-9 pe-8 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
                {customerQuery && (
                  <button
                    type="button"
                    onClick={() => setCustomerQuery('')}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Date filter */}
              <div className="sm:col-span-5 flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    aria-label={isAr ? 'تصفية بالتاريخ' : isFr ? 'Filtrer par date' : 'Filter by date'}
                    className="w-full ps-8 pe-2 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setDateFilter((prev) => (prev === todayYmd ? '' : todayYmd))}
                  className={`px-2.5 py-2 rounded-xl text-[11px] font-extrabold border whitespace-nowrap transition-colors ${
                    dateFilter === todayYmd
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {isAr ? 'اليوم' : isFr ? "Aujourd'hui" : 'Today'}
                </button>
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => setDateFilter('')}
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 text-xs font-bold"
                    title={isAr ? 'كل التواريخ' : isFr ? 'Toutes les dates' : 'All dates'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Cash & Credit filter pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {[
                  {
                    id: 'all' as const,
                    label: isAr ? 'الكل (كاش + كريدي)' : isFr ? 'Toutes (Cash + Crédit)' : 'All (Cash + Credit)'
                  },
                  {
                    id: 'cash' as const,
                    label: isAr ? 'كاش' : 'Cash'
                  },
                  {
                    id: 'credit' as const,
                    label: isAr ? 'كريدي' : isFr ? 'Crédit' : 'Credit'
                  }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMethodFilter(tab.id)}
                    className={`px-3 py-1 rounded-xl text-[11px] font-black border transition-colors ${
                      methodFilter === tab.id
                        ? tab.id === 'credit'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {savedToast && (
                <div className="px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-black flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{savedToast}</span>
                </div>
              )}
            </div>
          </div>

          {/* Invoices List */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-2 bg-slate-50/60 dark:bg-slate-950/40">
            {filteredInvoices.length === 0 ? (
              <div className="py-16 text-center text-slate-400 space-y-2">
                <Receipt className="w-10 h-10 mx-auto opacity-30" />
                <div className="text-xs font-bold">
                  {isAr
                    ? 'لا توجد فواتير مطابقة للبحث أو التاريخ المحدد'
                    : isFr
                    ? 'Aucune facture trouvée pour ce filtre'
                    : 'No matching invoices found'}
                </div>
              </div>
            ) : (
              filteredInvoices.map((ord) => {
                const pay = resolveOrderPaymentStatus(ord);
                const isCredit = pay.status === 'credit';
                const isPartial = pay.status === 'partial';
                const isRefunded = ord.status === 'refunded';
                const itemsCount = (ord.items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0);
                const dateDisplay = extractInvoiceLocalDateYMD(ord.date);
                const timeDisplay = new Date(ord.date).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div
                    key={ord.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setEditingOrder(ord)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setEditingOrder(ord);
                      }
                    }}
                    className="w-full p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500 hover:shadow-xs transition-all cursor-pointer flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 group"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-black text-xs sm:text-sm text-slate-900 dark:text-white">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                            isCredit
                              ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-700'
                              : isPartial
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                              : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          }`}
                        >
                          {isCredit
                            ? isAr ? 'كريدي' : isFr ? 'Crédit' : 'Credit'
                            : isPartial
                            ? isAr ? 'دفع جزئي' : isFr ? 'Partiel' : 'Partial'
                            : isAr ? 'مدفوعة' : isFr ? 'Payée' : 'Paid'}
                        </span>
                        {ord.isEdited && (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                            {isAr ? 'تم التعديل' : isFr ? 'Modifiée' : 'Edited'}
                          </span>
                        )}
                        {isRefunded && (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                            {isAr ? 'مسترجع' : isFr ? 'Remboursée' : 'Refunded'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-100">
                          <User className="w-3 h-3 text-slate-400" />
                          {ord.customerName || (isAr ? 'عميل عام' : isFr ? 'Client comptoir' : 'Walk-in')}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-slate-500 dark:text-slate-400">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          {dateDisplay} {timeDisplay}
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          <CreditCard className="w-3 h-3 text-slate-400" />
                          {itemsCount} {isAr ? 'سلع' : isFr ? 'articles' : 'items'}
                        </span>
                      </div>

                      {ord.items && ord.items.length > 0 && (
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                          {ord.items.slice(0, 4).map((it) => `${it.productName} ×${it.quantity}`).join(' · ')}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ms-auto">
                      <div className="text-end">
                        <div
                          className={`font-mono font-black text-sm sm:text-base tabular-nums ${
                            isRefunded
                              ? 'line-through text-slate-400'
                              : isCredit
                              ? 'text-rose-600 dark:text-rose-400'
                              : isPartial
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {ord.grandTotal.toFixed(2)} {currencySymbol}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewReceipt(ord);
                        }}
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        title={isAr ? 'معاينة الفاتورة' : isFr ? 'Voir le reçu' : 'View Receipt'}
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteConfirmOrder(ord);
                        }}
                        className="p-2 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors"
                        title={isAr ? 'مسح الفاتورة الوهمية' : isFr ? 'Supprimer la facture' : 'Delete invoice'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <span className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 group-hover:bg-emerald-600 text-emerald-700 dark:text-emerald-300 group-hover:text-white text-[11px] font-black flex items-center gap-1 transition-colors">
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تعديل' : isFr ? 'Modifier' : 'Edit'}</span>
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Direct Post-Creation Invoice Editor */}
      <EditOrderModal
        order={editingOrder}
        isOpen={!!editingOrder}
        onClose={() => setEditingOrder(null)}
        onSaved={(updated) => {
          setSavedToast(
            isAr
              ? `تم تعديل الفاتورة ${updated.orderNumber} (${updated.grandTotal.toFixed(2)} ${currencySymbol})`
              : isFr
              ? `Facture ${updated.orderNumber} modifiée (${updated.grandTotal.toFixed(2)} ${currencySymbol})`
              : `Invoice ${updated.orderNumber} updated (${updated.grandTotal.toFixed(2)} ${currencySymbol})`
          );
          setTimeout(() => setSavedToast(null), 4000);
        }}
      />

      {previewReceipt && (
        <ReceiptModal
          order={previewReceipt}
          initialViewMode="detailed"
          onClose={() => setPreviewReceipt(null)}
        />
      )}

      {deleteConfirmOrder && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80"
          onClick={() => setDeleteConfirmOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl p-5 shadow-sm border border-red-300 dark:border-red-500/40 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-extrabold text-sm">
                  {isAr
                    ? 'تأكيد مسح الفاتورة الوهمية'
                    : isFr
                    ? 'Confirmer la suppression'
                    : 'Confirm Invoice Deletion'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {isAr
                    ? 'هل أنت متأكد من مسح هذه الفاتورة نهائياً؟ سيتم إرجاع كميات المنتجات للمخزون، وخصم مبلغها من دين الزبون، وحذف مبيعاتها وأرباحها من جميع التقارير والإحصائيات دون التأثير على باقي الفواتير.'
                    : isFr
                    ? 'Voulez-vous supprimer définitivement cette facture ? Les quantités seront remises en stock, la dette client sera réduite et son bénéfice sera retiré des rapports.'
                    : 'Delete this invoice permanently? Item quantities will return to stock, customer debt will decrease, and its sales/profit will be removed from all reports.'}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-bold">
                  {isAr ? 'رقم الفاتورة:' : isFr ? 'N° Facture :' : 'Invoice #:'}
                </span>
                <span className="font-mono font-black tabular-nums">
                  {deleteConfirmOrder.orderNumber}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-bold">
                  {isAr ? 'اسم الزبون:' : isFr ? 'Client :' : 'Customer:'}
                </span>
                <span className="font-extrabold text-sky-700 dark:text-sky-300 truncate">
                  {deleteConfirmOrder.customerName || (isAr ? 'عميل عام' : isFr ? 'Client comptoir' : 'Walk-in')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400 font-bold">
                  {isAr ? 'المبلغ:' : isFr ? 'Montant :' : 'Amount:'}
                </span>
                <span className="font-mono font-black text-sm text-red-600 dark:text-red-400 tabular-nums">
                  {deleteConfirmOrder.grandTotal.toFixed(2)} {currencySymbol}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteConfirmOrder(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isAr ? 'إلغاء' : isFr ? 'Annuler' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={confirmDeleteNow}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'تأكيد المسح' : isFr ? 'Supprimer' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
