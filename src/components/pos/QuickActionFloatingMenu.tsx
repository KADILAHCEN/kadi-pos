import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Zap,
  X,
  UserPlus,
  RotateCcw,
  Inbox,
  CheckCircle2,
  AlertTriangle,
  Search,
  Check
} from 'lucide-react';
import { usePosCart, usePosSales, usePosUi } from '../../context/PosContext';
import { bluetoothPrinter } from '../../utils/bluetoothPrinter';
import { playSound } from '../../utils/audio';

export interface QuickActionFloatingMenuProps {
  placement?: 'topbar' | 'floating';
}

export const QuickActionFloatingMenu: React.FC<QuickActionFloatingMenuProps> = ({
  placement = 'topbar'
}) => {
  const { currentUser, settings, currencySymbol, language } = usePosUi();
  const { setSelectedCustomer } = usePosCart();
  const { addCustomer, orders, refundOrder, addActivityLog } = usePosSales();

  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [isOpen, setIsOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<'add_customer' | 'quick_refund' | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Add Customer form state
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custCreditLimit, setCustCreditLimit] = useState('1000');
  const [custError, setCustError] = useState<string | null>(null);

  // Quick Refund search & confirm state
  const [refundSearch, setRefundSearch] = useState('');
  const [pendingRefundOrderId, setPendingRefundOrderId] = useState<string | null>(null);

  const showQuickToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const refundableOrders = useMemo(() => {
    const q = refundSearch.trim().toLowerCase();
    return orders
      .filter((o) => o.status === 'completed')
      .filter((o) => {
        if (!q) return true;
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          (o.customerName || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [orders, refundSearch]);

  const handleOpenCashDrawer = async () => {
    setIsOpen(false);
    const result = await bluetoothPrinter.openCashDrawer();
    if (settings.enableSoundEffects) playSound('success');
    addActivityLog({
      category: 'system',
      title: isAr ? 'فتح درج النقود (إجراء سريع)' : 'Open Cash Drawer (Quick Action)',
      description: result.sentViaPrinter
        ? isAr
          ? 'تم إرسال نبضة فتح الدرج إلى طابعة البلوتوث'
          : 'Cash drawer pulse sent to Bluetooth printer'
        : isAr
        ? 'تم فتح درج النقود يدوياً بدون طابعة بلوتوث متصلة'
        : 'Drawer opened manually (no BLE printer connected)',
      actor: currentUser.name,
      actorRole: currentUser.role,
      severity: 'info'
    });
    showQuickToast(
      'success',
      result.sentViaPrinter
        ? isAr
          ? 'تم فتح درج النقود وإرسال نبضة الطابعة'
          : isFr
          ? 'Tiroir-caisse ouvert (impulsion envoyée)'
          : 'Cash drawer opened & printer pulse sent'
        : isAr
        ? 'تم تسجيل فتح درج النقود'
        : isFr
        ? 'Ouverture du tiroir-caisse enregistrée'
        : 'Cash drawer opened'
    );
  };

  const handleCreateCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = custName.trim();
    if (!cleanName) {
      setCustError(
        isAr
          ? 'أدخل اسم الزبون أولاً.'
          : isFr
          ? 'Veuillez saisir le nom du client.'
          : 'Please enter the customer name.'
      );
      return;
    }

    const parsedLimit = Math.max(0, Number(custCreditLimit.replace(',', '.')) || 0);
    const created = addCustomer({
      name: cleanName,
      phone: custPhone.trim(),
      creditLimit: parsedLimit
    });
    setSelectedCustomer(created);
    if (settings.enableSoundEffects) playSound('success');
    setCustName('');
    setCustPhone('');
    setCustCreditLimit('1000');
    setCustError(null);
    setActiveModal(null);
    showQuickToast(
      'success',
      isAr
        ? `تمت إضافة "${created.name}" وتحديده للسلة`
        : isFr
        ? `Client "${created.name}" ajouté et sélectionné`
        : `Added "${created.name}" & selected for order`
    );
  };

  const handleConfirmRefund = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    refundOrder(orderId, true);
    if (settings.enableSoundEffects) playSound('success');
    setPendingRefundOrderId(null);
    setActiveModal(null);
    setRefundSearch('');
    showQuickToast(
      'success',
      isAr
        ? `تم استرجاع الفاتورة ${target?.orderNumber || ''} وإعادة الكميات للمخزون`
        : isFr
        ? `Remboursement effectué pour ${target?.orderNumber || ''}`
        : `Refunded ${target?.orderNumber || ''} & restocked items`
    );
  };

  const actionMenuItems = (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(false);
          setCustError(null);
          setActiveModal('add_customer');
        }}
        className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white shadow-sm hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-extrabold flex items-center gap-2.5 transition-all active:scale-95 whitespace-nowrap"
      >
        <span className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <UserPlus className="w-4 h-4" />
        </span>
        <span>{isAr ? 'إضافة زبون' : isFr ? 'Ajouter client' : 'Add Customer'}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setIsOpen(false);
          setPendingRefundOrderId(null);
          setActiveModal('quick_refund');
        }}
        className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white shadow-sm hover:border-amber-500 hover:bg-amber-50 dark:hover:bg-slate-800 text-xs font-extrabold flex items-center gap-2.5 transition-all active:scale-95 whitespace-nowrap"
      >
        <span className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
          <RotateCcw className="w-4 h-4" />
        </span>
        <span>{isAr ? 'استرجاع سريع' : isFr ? 'Remboursement rapide' : 'Quick Refund'}</span>
      </button>

      <button
        type="button"
        onClick={handleOpenCashDrawer}
        className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white shadow-sm hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-extrabold flex items-center gap-2.5 transition-all active:scale-95 whitespace-nowrap"
      >
        <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
          <Inbox className="w-4 h-4" />
        </span>
        <span>{isAr ? 'فتح الدرج' : isFr ? 'Ouvrir tiroir' : 'Open Cash Drawer'}</span>
      </button>
    </>
  );

  return (
    <>
      {toast && (
        <div
          className={`fixed top-14 start-3 z-50 px-3.5 py-2 rounded-2xl shadow-lg border text-xs font-bold flex items-center gap-2 max-w-xs animate-in fade-in slide-in-from-top-2 ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-rose-600 text-white border-rose-500'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {placement === 'topbar' ? (
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-label={isAr ? 'إجراءات سريعة' : 'Quick Actions'}
            title={isAr ? 'إجراءات سريعة (زبون، استرجاع، فتح الدرج)' : 'Quick Actions'}
            className={`w-8 h-8 rounded-xl shadow-xs font-black text-xs flex items-center justify-center transition-all active:scale-95 border cursor-pointer ${
              isOpen
                ? 'bg-slate-900 dark:bg-slate-800 text-white border-slate-700'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500'
            }`}
          >
            {isOpen ? <X className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
          </button>

          {isOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsOpen(false)}
              />
              <div className="absolute top-full start-0 mt-1.5 z-50 w-52 p-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col gap-1.5 animate-in fade-in slide-in-from-top-2 duration-150">
                {actionMenuItems}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="fixed bottom-24 lg:bottom-6 start-4 z-40 flex flex-col items-start gap-2.5">
          {isOpen && (
            <div className="flex flex-col items-start gap-2 w-48 animate-in fade-in slide-in-from-bottom-3 duration-150">
              {actionMenuItems}
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-label={isAr ? 'إجراءات سريعة' : 'Quick Actions'}
            className={`h-12 px-4 rounded-2xl shadow-xl font-black text-xs flex items-center gap-2 transition-all active:scale-95 border ${
              isOpen
                ? 'bg-slate-900 dark:bg-slate-800 text-white border-slate-700'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500'
            }`}
          >
            {isOpen ? <X className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {isAr ? 'إجراءات سريعة' : isFr ? 'Actions rapides' : 'Quick Actions'}
            </span>
          </button>
        </div>
      )}

      {/* Add Customer Modal */}
      {activeModal === 'add_customer' && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            noValidate
            onSubmit={handleCreateCustomerSubmit}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h3 className="font-black text-sm text-slate-900 dark:text-white">
                  {isAr ? 'إضافة زبون سريع' : isFr ? 'Nouveau client rapide' : 'Quick Add Customer'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {custError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
                {custError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'اسم الزبون *' : isFr ? 'Nom du client *' : 'Customer Name *'}
                </label>
                <input
                  type="text"
                  autoFocus
                  value={custName}
                  onChange={(e) => {
                    setCustName(e.target.value);
                    if (custError) setCustError(null);
                  }}
                  placeholder={isAr ? 'مثال: محمد العلمي' : 'Customer name'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? 'رقم الهاتف' : isFr ? 'Téléphone' : 'Phone'}
                  </label>
                  <input
                    type="tel"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="06..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? `سقف الكريدي (${currencySymbol})` : `Credit Limit (${currencySymbol})`}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={custCreditLimit}
                    onChange={(e) => setCustCreditLimit(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                {isAr ? 'إلغاء' : isFr ? 'Annuler' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isAr ? 'حفظ وتحديد الزبون' : isFr ? 'Enregistrer' : 'Save Customer'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Refund Modal */}
      {activeModal === 'quick_refund' && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[85vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white">
                    {isAr ? 'استرجاع سريع لفاتورة' : isFr ? 'Remboursement rapide' : 'Quick Invoice Refund'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isAr
                      ? 'اختر الفاتورة لاسترجاع المبلغ وإعادة السلع للمخزون'
                      : 'Select a recent completed invoice to refund & restock items'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100 dark:border-slate-800">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="search"
                  dir="auto"
                  data-barcode-allow-input="true"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  value={refundSearch}
                  onChange={(e) => setRefundSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث برقم الفاتورة أو اسم الزبون...' : 'Search by invoice # or customer...'}
                  className="w-full ps-9 pe-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:border-amber-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {refundableOrders.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  {isAr ? 'لا توجد فواتير مكتملة مطابقة للبحث' : 'No completed invoices found'}
                </div>
              ) : (
                refundableOrders.map((ord) => {
                  const isConfirming = pendingRefundOrderId === ord.id;
                  return (
                    <div
                      key={ord.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-black text-xs text-slate-900 dark:text-white flex items-center gap-2">
                          <span>{ord.orderNumber}</span>
                          {ord.customerName && (
                            <span className="text-[11px] font-sans font-bold text-slate-500 dark:text-slate-400 truncate">
                              · {ord.customerName}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {new Date(ord.date).toLocaleString()} · {ord.items.length}{' '}
                          {isAr ? 'أصناف' : 'items'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-xs text-slate-900 dark:text-white">
                          {ord.grandTotal.toFixed(2)} {currencySymbol}
                        </span>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleConfirmRefund(ord.id)}
                              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black"
                            >
                              {isAr ? 'تأكيد الاسترجاع' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingRefundOrderId(null)}
                              className="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold"
                            >
                              {isAr ? 'تراجع' : 'No'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingRefundOrderId(ord.id)}
                            className="px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-200 text-[11px] font-black flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{isAr ? 'استرجاع' : 'Refund'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
