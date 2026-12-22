import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Calendar,
  Ear,
  Landmark,
  Package,
  PackagePlus,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  VolumeX,
  WifiOff,
  Wrench,
  X,
  Zap
} from 'lucide-react';
import {
  AppTabId,
  usePos,
  usePosUi
} from '../../context/PosContext';
import {
  auditOldStockPrices,
  clearPriceAlerts,
  loadPriceAlerts,
  markPriceAlertFixed,
  OldStockPriceIssue,
  PRICE_ALERTS_CHANGED_EVENT,
  PriceAlertLogEntry
} from '../../utils/priceAlerts';
import { classifyProductStock } from '../../utils/posLedgerMath';
import { Product } from '../../types';

const EditProductModal = lazy(() =>
  import('../pos/EditProductModal').then((m) => ({ default: m.EditProductModal }))
);

interface BellAlertsButtonProps {
  onNavigateTab: (tab: AppTabId) => void;
  buttonClassName?: string;
}

export const BellAlertsButton: React.FC<BellAlertsButtonProps> = ({
  onNavigateTab,
  buttonClassName
}) => {
  const { language } = usePosUi();
  const isAr = language === 'ar';
  const [isOpen, setIsOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  return (
    <>
      <div className="relative">
        {/* Strictly clean Bell icon: NO red dot, NO count badge, NO bounce, NO red highlight */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={isAr ? 'التنبيهات' : 'Notifications'}
          title={isAr ? 'التنبيهات والإشعارات' : 'Notifications'}
          className={
            buttonClassName ||
            `w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              isOpen
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`
          }
        >
          <Bell className="w-4 h-4" />
        </button>

        {isOpen && (
          <BellAlertsPopover
            onClose={() => setIsOpen(false)}
            onNavigateTab={onNavigateTab}
            onEditProduct={(product) => {
              setIsOpen(false);
              setEditingProduct(product);
            }}
          />
        )}
      </div>

      {editingProduct && (
        <Suspense fallback={null}>
          <EditProductModal
            product={editingProduct}
            isOpen={!!editingProduct}
            onClose={() => setEditingProduct(null)}
          />
        </Suspense>
      )}
    </>
  );
};

interface BellAlertsPopoverProps {
  onClose: () => void;
  onNavigateTab: (tab: AppTabId) => void;
  onEditProduct: (product: Product) => void;
}

const BellAlertsPopover: React.FC<BellAlertsPopoverProps> = ({
  onClose,
  onNavigateTab,
  onEditProduct
}) => {
  const {
    language,
    currencySymbol,
    isOnline,
    products,
    lowStockProducts,
    criticalLowStockProducts,
    expiringSoonProducts,
    updateProduct,
    adjustStock,
    notificationPermission,
    requestNotificationPermission,
    dismissLowStockToast,
    currentShift,
    zakatSummary,
    remoteOrders,
    cpuAlerts,
    unresolvedTheftAlerts,
    isSirenActive,
    stopActiveSecuritySiren,
    currentEmergencySession,
    closeEmergencySession,
    shopEarRequests,
    cloudSyncState,
    offlineSalesQueue
  } = usePos();

  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [priceAlertLogs, setPriceAlertLogs] = useState<PriceAlertLogEntry[]>(() =>
    loadPriceAlerts()
  );

  useEffect(() => {
    const syncLogs = () => setPriceAlertLogs(loadPriceAlerts());
    window.addEventListener(PRICE_ALERTS_CHANGED_EVENT, syncLogs);
    window.addEventListener('storage', syncLogs);
    return () => {
      window.removeEventListener(PRICE_ALERTS_CHANGED_EVENT, syncLogs);
      window.removeEventListener('storage', syncLogs);
    };
  }, []);

  const oldStockIssues = useMemo(() => auditOldStockPrices(products), [products]);
  const needsPriceProducts = useMemo(
    () => products.filter((p) => p.needsPriceSetup),
    [products]
  );
  const arrivedShopEarItems = useMemo(
    () => shopEarRequests.filter((r) => r.status === 'arrived'),
    [shopEarRequests]
  );
  const newRemoteOrders = useMemo(
    () => remoteOrders.filter((r) => r.status === 'new'),
    [remoteOrders]
  );

  const criticalProductIdSet = useMemo(
    () => new Set(criticalLowStockProducts.map((p) => p.id)),
    [criticalLowStockProducts]
  );

  const sortedLowStock = useMemo(() => {
    const weight = (p: Product) => {
      const cls = classifyProductStock(p);
      if (cls === 'out_of_stock') return 0;
      if (criticalProductIdSet.has(p.id)) return 1;
      return 2;
    };
    return [...lowStockProducts].sort((a, b) => weight(a) - weight(b));
  }, [lowStockProducts, criticalProductIdSet]);

  const sortedExpiring = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return expiringSoonProducts
      .map((p) => {
        const expMs = p.expiryDate ? new Date(p.expiryDate).getTime() : NaN;
        const diffDays = Number.isFinite(expMs)
          ? Math.round((expMs - today.getTime()) / 86_400_000)
          : 999;
        return { product: p, diffDays };
      })
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [expiringSoonProducts]);

  const hasCloudSyncIssue =
    cloudSyncState.enabled &&
    isOnline &&
    cloudSyncState.isSignedIn &&
    cloudSyncState.status === 'error';
  const hasOfflineQueue = offlineSalesQueue.length > 0;
  const hasOfflineNotice = !isOnline;
  const isEmergencyOpen =
    currentShift.status === 'closed' && currentEmergencySession?.status === 'open';
  const zakatReached = zakatSummary.hasReachedNisab;

  const totalAlertsCount =
    oldStockIssues.length +
    priceAlertLogs.length +
    needsPriceProducts.length +
    sortedLowStock.length +
    sortedExpiring.length +
    cpuAlerts.length +
    unresolvedTheftAlerts.length +
    arrivedShopEarItems.length +
    newRemoteOrders.length +
    (zakatReached ? 1 : 0) +
    (isEmergencyOpen ? 1 : 0) +
    (hasOfflineQueue || hasCloudSyncIssue || hasOfflineNotice ? 1 : 0);

  const handleFixSingleIssue = (issue: OldStockPriceIssue) => {
    updateProduct(issue.product.id, {
      price: issue.suggestedPrice,
      costPrice: issue.suggestedCostPrice
    });
    markPriceAlertFixed(issue.product.id);
  };

  const handleFixAllLossProducts = () => {
    if (oldStockIssues.length === 0) return;
    for (const issue of oldStockIssues) {
      updateProduct(issue.product.id, {
        price: issue.suggestedPrice,
        costPrice: issue.suggestedCostPrice
      });
      markPriceAlertFixed(issue.product.id);
    }
  };

  const openAlertsCenter = () => {
    onClose();
    onNavigateTab('alerts');
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40"
        onClick={onClose}
      />
      <div className="fixed sm:absolute top-12 sm:top-full end-2 sm:end-0 sm:mt-1.5 z-50 w-[min(94vw,380px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden animate-in fade-in">
        {/* Popover Header */}
        <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
            <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              {isAr
                ? `الإشعارات والتنبيهات (${totalAlertsCount})`
                : isFr
                ? `Notifications (${totalAlertsCount})`
                : `Notifications (${totalAlertsCount})`}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={() => void requestNotificationPermission()}
                className="px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold flex items-center gap-1"
                title={isAr ? 'تفعيل إشعارات الهاتف' : 'Enable push'}
              >
                <BellRing className="w-3 h-3" />
                <span>{isAr ? 'تفعيل' : 'Push'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

              {/* Scrollable Complete List of All Alerts */}
              <div className="max-h-[70vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {totalAlertsCount === 0 && !isSirenActive && (
                  <div className="p-6 text-center text-slate-500 dark:text-slate-400 font-bold">
                    {isAr
                      ? 'لا توجد تنبيهات حالياً — كل شيء على ما يرام'
                      : isFr
                      ? 'Aucune alerte pour le moment'
                      : 'No alerts right now'}
                  </div>
                )}

                {/* 1. Siren & Anti-Theft Alerts */}
                {isSirenActive && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/50 flex items-center justify-between gap-2">
                    <span className="font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'صافرة إنذار السرقة مفعّلة!' : 'Anti-theft siren active!'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => stopActiveSecuritySiren()}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-black text-[11px] flex items-center gap-1 shrink-0"
                    >
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إيقاف' : 'Mute'}</span>
                    </button>
                  </div>
                )}

                {unresolvedTheftAlerts.length > 0 && (
                  <div className="p-3 space-y-2 bg-rose-50/40 dark:bg-rose-950/20">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-black text-rose-700 dark:text-rose-300">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>
                          {isAr
                            ? `تنبيهات الأمان والسرقة (${unresolvedTheftAlerts.length})`
                            : `Security alerts (${unresolvedTheftAlerts.length})`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          window.dispatchEvent(new CustomEvent('kadi:open-theft-security'));
                        }}
                        className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black shrink-0"
                      >
                        {isAr ? 'مركز الأمان' : 'Open Center'}
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {unresolvedTheftAlerts.map((alert) => (
                        <div
                          key={alert.id}
                          className="p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-rose-200 dark:border-rose-900/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 dark:text-white truncate">
                              {alert.title}
                            </span>
                            {alert.amountAtRisk !== undefined && alert.amountAtRisk > 0 && (
                              <span className="text-[10px] font-mono font-black text-rose-600 dark:text-rose-400 shrink-0">
                                {alert.amountAtRisk.toFixed(2)} {currencySymbol}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                            {alert.description}
                          </p>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {alert.actorName} ·{' '}
                            {new Date(alert.timestamp).toLocaleTimeString('ar-MA', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Loss / Zero-Profit Price Issues (All listed inside Bell with inline + batch fixes) */}
                {oldStockIssues.length > 0 && (
                  <div className="p-3 space-y-2 bg-rose-50/40 dark:bg-rose-950/20">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 font-black text-rose-700 dark:text-rose-300">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                          {isAr
                            ? `أثمنة الخسارة وبلا ربح (${oldStockIssues.length})`
                            : `Loss / Zero-Profit Prices (${oldStockIssues.length})`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleFixAllLossProducts}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black flex items-center gap-1 shrink-0"
                      >
                        <Wrench className="w-3 h-3 shrink-0" />
                        <span>
                          {isAr
                            ? 'صحح الكل تلقائياً'
                            : 'Fix All'}
                        </span>
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {oldStockIssues.map((issue) => (
                        <div
                          key={issue.product.id}
                          className="p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-rose-200 dark:border-rose-900/60 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white truncate">
                                {issue.product.name}
                              </div>
                              <div className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">
                                {issue.message}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                {isAr ? 'الشراء:' : 'Cost:'} {issue.product.costPrice.toFixed(2)} ·{' '}
                                {isAr ? 'البيع:' : 'Sell:'} {issue.product.price.toFixed(2)} {currencySymbol}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleFixSingleIssue(issue)}
                              className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black transition-colors"
                            >
                              {isAr
                                ? `تصحيح سريع (${issue.suggestedPrice} ${currencySymbol})`
                                : `Auto-Fix (${issue.suggestedPrice} ${currencySymbol})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProduct(issue.product)}
                              className="py-1 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-white text-[10px] font-bold"
                            >
                              {isAr ? 'تعديل' : 'Edit'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2b. Logged Historical Price Alerts */}
                {priceAlertLogs.length > 0 && (
                  <div className="p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isAr
                            ? `سجل تنبيهات الأثمنة (${priceAlertLogs.length})`
                            : `Price Alert Log (${priceAlertLogs.length})`}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => clearPriceAlerts()}
                        className="text-[10px] font-bold text-slate-400 hover:text-rose-600 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{isAr ? 'مسح' : 'Clear'}</span>
                      </button>
                    </div>
                    {priceAlertLogs.map((entry) => {
                      const matchedProd = products.find((p) => p.id === entry.productId);
                      return (
                        <div
                          key={entry.id}
                          className="p-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white truncate">
                              {entry.productName}
                            </div>
                            <div className="text-[10px] text-amber-800 dark:text-amber-300 font-mono">
                              {isAr ? 'شراء:' : 'Cost:'} {entry.costPrice.toFixed(2)} ·{' '}
                              {isAr ? 'بيع:' : 'Sell:'} {entry.sellPrice.toFixed(2)} {currencySymbol}
                            </div>
                          </div>
                          {matchedProd ? (
                            <button
                              type="button"
                              onClick={() => onEditProduct(matchedProd)}
                              className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-black shrink-0"
                            >
                              {isAr ? 'تعديل' : 'Edit'}
                            </button>
                          ) : entry.productId ? (
                            <button
                              type="button"
                              onClick={() => markPriceAlertFixed(entry.productId!)}
                              className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold shrink-0"
                            >
                              {isAr ? 'حذف' : 'Dismiss'}
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 3. Needs Price Setup Products */}
                {needsPriceProducts.length > 0 && (
                  <div className="p-3 space-y-1.5">
                    <div className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <span>
                        {isAr
                          ? `سلع تحتاج ضبط الثمن (${needsPriceProducts.length})`
                          : `Needs Price Setup (${needsPriceProducts.length})`}
                      </span>
                    </div>
                    {needsPriceProducts.map((np) => (
                      <div
                        key={np.id}
                        className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                      >
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {np.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditProduct(np)}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black shrink-0"
                        >
                          {isAr ? 'ضبط الثمن' : 'Set Price'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* 4. Low / Critical / Out-of-Stock Products */}
                {sortedLowStock.length > 0 && (
                  <div className="p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <Package className="w-4 h-4 shrink-0" />
                        <span>
                          {isAr
                            ? `تنبيه المخزون المنخفض (${sortedLowStock.length})`
                            : isFr
                            ? `Stock faible (${sortedLowStock.length})`
                            : `Low Stock (${sortedLowStock.length})`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateTab('inventory');
                        }}
                        className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        {isAr ? 'فتح المخزون' : 'Inventory'}
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {sortedLowStock.map((p) => {
                        const cls = classifyProductStock(p);
                        const isOut = cls === 'out_of_stock';
                        const isCrit = criticalProductIdSet.has(p.id);
                        return (
                          <div
                            key={p.id}
                            className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-black shrink-0 ${
                                    isOut
                                      ? 'bg-rose-600 text-white'
                                      : isCrit
                                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                  }`}
                                >
                                  {isOut
                                    ? isAr ? 'نفذ' : 'Out'
                                    : isCrit
                                    ? isAr ? 'حرج' : 'Crit'
                                    : isAr ? 'منخفض' : 'Low'}
                                </span>
                                <span className="font-bold text-slate-900 dark:text-white truncate">
                                  {p.name}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                {isAr ? 'المتبقي:' : 'Stock:'} {p.stock} / {p.lowStockThreshold}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                adjustStock(p.id, 10, 'توريد سريع (+10) من الجرس', 'restock');
                                dismissLowStockToast(p.id);
                              }}
                              className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black flex items-center gap-1 shrink-0"
                            >
                              <PackagePlus className="w-3 h-3" />
                              <span>+10</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 5. Expiring Soon / Expired Products */}
                {sortedExpiring.length > 0 && (
                  <div className="p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 shrink-0" />
                        <span>
                          {isAr
                            ? `انتهاء الصلاحية (${sortedExpiring.length})`
                            : `Expiry Alerts (${sortedExpiring.length})`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={openAlertsCenter}
                        className="text-[10px] font-black text-amber-600 hover:underline"
                      >
                        {isAr ? 'إدارة' : 'Manage'}
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {sortedExpiring.map(({ product: ep, diffDays }) => (
                        <div
                          key={ep.id}
                          className="p-2 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white truncate">
                              {ep.name}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {ep.expiryDate}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black shrink-0 ${
                              diffDays < 0
                                ? 'bg-rose-600 text-white'
                                : 'bg-amber-500 text-slate-950'
                            }`}
                          >
                            {diffDays < 0
                              ? isAr
                                ? `منتهي (${Math.abs(diffDays)}ي)`
                                : 'Expired'
                              : isAr
                              ? `باقي ${diffDays}ي`
                              : `${diffDays}d`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 6. CPU Tax Alerts */}
                {cpuAlerts.length > 0 && (
                  <div className="p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <Landmark className="w-4 h-4 shrink-0" />
                        <span>
                          {isAr
                            ? `تنبيهات الضريبة CPU (${cpuAlerts.length})`
                            : `CPU Tax Alerts (${cpuAlerts.length})`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateTab('cpu_tax');
                        }}
                        className="text-[10px] font-black text-amber-600 hover:underline"
                      >
                        {isAr ? 'فتح الضريبة' : 'Open CPU'}
                      </button>
                    </div>
                    {cpuAlerts.map((ca) => (
                      <div
                        key={ca.recordId}
                        className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white truncate">
                            {`${ca.quarter} ${ca.year}`}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {ca.isOverdue
                              ? isAr
                                ? 'متأخر عن الأداء'
                                : 'Overdue'
                              : isAr
                              ? `موعد الأداء: ${ca.dueDate}`
                              : `Due: ${ca.dueDate}`}
                          </div>
                        </div>
                        <span className="font-mono font-black text-amber-700 dark:text-amber-300 shrink-0">
                          {Number(ca.totalDue || 0).toFixed(0)} {currencySymbol}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* 7. Zakat Nisab */}
                {zakatReached && (
                  <button
                    type="button"
                    onClick={openAlertsCenter}
                    className="w-full p-3 text-start hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {isAr ? 'بلغ المال نصاب الزكاة' : 'Zakat Nisab Reached'}
                        </div>
                        <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono">
                          {isAr ? 'الزكاة التقديرية:' : 'Est. Zakat:'}{' '}
                          {Number(zakatSummary.zakatDue || 0).toFixed(2)} {currencySymbol}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-black text-emerald-600 shrink-0">
                      {isAr ? 'عرض' : 'View'}
                    </span>
                  </button>
                )}

                {/* 8a. New Remote Orders */}
                {newRemoteOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateTab('remote_sales');
                    }}
                    className="w-full p-3 text-start hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ShoppingBag className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="truncate font-bold text-slate-900 dark:text-white">
                        {isAr
                          ? `طلبات أونلاين جديدة (${newRemoteOrders.length})`
                          : `New Online Orders (${newRemoteOrders.length})`}
                      </span>
                    </div>
                    <span className="text-[10px] font-black text-emerald-600 shrink-0">
                      {isAr ? 'فتح' : 'Open'}
                    </span>
                  </button>
                )}

                {/* 8b. Arrived Shop Ear Requests */}
                {arrivedShopEarItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateTab('shop_ear');
                    }}
                    className="w-full p-3 text-start hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Ear className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="truncate font-bold text-slate-900 dark:text-white">
                        {isAr
                          ? `ودن الحانوت: وصلت ${arrivedShopEarItems.length} سلع`
                          : `Shop Ear: ${arrivedShopEarItems.length} arrived`}
                      </span>
                    </div>
                    <span className="text-[10px] font-black text-emerald-600 shrink-0">
                      {isAr ? 'فتح' : 'Open'}
                    </span>
                  </button>
                )}

                {/* 9. Emergency Session */}
                {isEmergencyOpen && (
                  <div className="p-3 bg-amber-50/60 dark:bg-amber-950/40 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="truncate font-bold text-amber-900 dark:text-amber-200">
                        {isAr ? 'الفتح الاستعجالي للصندوق مفعّل' : 'Emergency open active'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        closeEmergencySession();
                        onClose();
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black shrink-0"
                    >
                      {isAr ? 'إغلاق' : 'Close'}
                    </button>
                  </div>
                )}

                {/* 10. Offline / Sync Status */}
                {(hasOfflineQueue || hasCloudSyncIssue || hasOfflineNotice) && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      try {
                        sessionStorage.setItem('kadi_settings_subtab', 'devices');
                      } catch {
                        // ignore
                      }
                      onNavigateTab('settings');
                    }}
                    className="w-full p-3 text-start hover:bg-blue-50/70 dark:hover:bg-blue-950/30 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="truncate font-bold text-slate-900 dark:text-white">
                        {hasOfflineQueue
                          ? isAr
                            ? `${offlineSalesQueue.length} فواتير بانتظار المزامنة`
                            : `${offlineSalesQueue.length} queued offline sales`
                          : hasOfflineNotice
                          ? isAr
                            ? 'بدون أنترنت — التطبيق خدام محلياً أوفلاين'
                            : 'Offline — working from local cache'
                          : isAr
                          ? 'تحتاج مراجعة مزامنة السحابة'
                          : 'Cloud sync attention needed'}
                      </span>
                    </div>
                    <span className="text-[10px] font-black text-blue-600 shrink-0">
                      {isAr ? 'تفاصيل' : 'Details'}
                    </span>
                  </button>
                )}
              </div>

              {/* Popover Footer */}
              <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                <button
                  type="button"
                  onClick={openAlertsCenter}
                  className="w-full py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-black transition-colors"
                >
                  {isAr
                    ? 'فتح مركز التنبيهات الكامل'
                    : isFr
                    ? 'Voir toutes les alertes'
                    : 'Open Full Alerts Center'}
          </button>
        </div>
      </div>
    </>
  );
};
