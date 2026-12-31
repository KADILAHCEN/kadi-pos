import React, { useState } from 'react';
import {
  Bell,
  Building2,
  Camera,
  Check,
  Globe,
  Grid,
  Lock,
  MessageSquare,
  Mic,
  Monitor,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Tag,
  X,
  Zap,
  SlidersHorizontal,
  User
} from 'lucide-react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth } from '../firebase';
import {
  isTechnicalMonitorAccessGranted,
  TECHNICAL_MONITOR_ADMIN_EVENT
} from '../utils/technicalMonitor';
import {
  AppTabId,
  usePosSales,
  usePosUi
} from '../context/PosContext';
import {
  FOCUSED_CASHIER_TAB_IDS,
  POS_TAB_CATALOG,
  resolveTabVisual
} from '../utils/tabCustomization';
import { PWAInstallButton } from './pwa/PWAInstallButton';
import { MosqueIcon } from './icons/MosqueIcon';

interface MobileBottomNavProps {
  onSelectProtectedTab: (tab: AppTabId) => void;
}

export const MobileBottomNav = React.memo<MobileBottomNavProps>(({ onSelectProtectedTab }) => {
  const {
    currentTab,
    isTabProtected,
    settings,
    updateSettings,
    language,
    toggleLanguage,
    isDark,
    toggleTheme,
    branches,
    activeBranch,
    setActiveBranchId,
    users,
    currentUser,
    setCurrentUserId,
    verifyUserPin
  } = usePosUi();
  const {
    currentShift,
    currentEmergencySession,
    openEmergencySession,
    closeEmergencySession,
    unseenRemoteOrdersCount
  } = usePosSales();

  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [pendingSwitchUserId, setPendingSwitchUserId] = useState<string | null>(null);
  const [switchPinInput, setSwitchPinInput] = useState('');
  const [switchPinError, setSwitchPinError] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = React.useState<FirebaseUser | null>(() => auth.currentUser);
  const [monitorSessionTick, setMonitorSessionTick] = React.useState(0);

  React.useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setFirebaseUser(u));
    const onSessionChange = () => setMonitorSessionTick((t) => t + 1);
    window.addEventListener(TECHNICAL_MONITOR_ADMIN_EVENT, onSessionChange);
    return () => {
      unsub();
      window.removeEventListener(TECHNICAL_MONITOR_ADMIN_EVENT, onSessionChange);
    };
  }, []);
  const isMonitorAdmin = React.useMemo(
    () => isTechnicalMonitorAccessGranted(firebaseUser),
    [firebaseUser, monitorSessionTick]
  );

  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const customizations = settings.tabCustomizations;

  const primaryTabs: AppTabId[] = ['home_summary', 'pos', 'inventory', 'customers'];
  const isMoreTabActive = !primaryTabs.includes(currentTab);

  const navigateTab = (tabId: AppTabId) => {
    setShowMoreSheet(false);
    onSelectProtectedTab(tabId);
  };

  return (
    <>
      {/* Compact Centered Mobile Bottom Tab Bar (<1024px) */}
      <nav
        aria-label={isAr ? 'التنقل السريع للهاتف' : 'Mobile Navigation'}
        className="lg:hidden fixed bottom-2 left-1/2 -translate-x-1/2 z-40 w-[min(97vw,416px)] h-[52px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-1 flex items-center justify-around gap-0.5 shadow-md"
      >
        {primaryTabs.map((tabId) => {
          const { definition, IconComponent, colorPreset } = resolveTabVisual(tabId, customizations);
          const isActive = currentTab === tabId;
          const isProtected = isTabProtected(tabId);
          const label = isAr
            ? definition.shortLabelAr
            : isFr
            ? definition.shortLabelFr
            : definition.shortLabelEn;

          return (
            <React.Fragment key={tabId}>
              <button
                type="button"
                onClick={() => navigateTab(tabId)}
                className={`relative flex-1 min-h-[44px] py-1 px-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive
                    ? `${colorPreset.mobileActiveBgClass} ${colorPreset.mobileActiveTextClass} font-extrabold`
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-semibold'
                }`}
              >
                <div className="relative">
                  <IconComponent className="w-4 h-4" />
                  {isProtected && (
                    <Lock className="w-2.5 h-2.5 text-amber-500 absolute -top-1 -end-1.5" />
                  )}
                </div>
                <span className="text-[9px] leading-tight whitespace-nowrap truncate max-w-full">
                  {label}
                </span>
              </button>

              {tabId === 'pos' && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    window.dispatchEvent(new CustomEvent('kadi:open-price-checker'));
                  }}
                  aria-label={isAr ? 'شحال الثمن - فحص السعر بالكاميرا والباركود' : 'Price Checker'}
                  className="relative flex-1 min-h-[44px] py-1 px-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors bg-amber-100/90 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-700/60 hover:bg-amber-200/80 dark:hover:bg-amber-900/60 active:scale-95 font-extrabold"
                >
                  <Tag className="w-4 h-4 shrink-0" />
                  <span className="text-[9px] leading-tight whitespace-nowrap truncate max-w-full">
                    {isAr ? 'شحال الثمن' : isFr ? 'Prix' : 'Price'}
                  </span>
                </button>
              )}
            </React.Fragment>
          );
        })}

        {/* 5th Slot: "More" Drawer Sheet */}
        <button
          type="button"
          onClick={() => setShowMoreSheet(true)}
          className={`relative flex-1 min-h-[44px] py-1 px-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
            isMoreTabActive || showMoreSheet
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-extrabold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-semibold'
          }`}
        >
          <div className="relative">
            <Grid className="w-4 h-4" />
            {unseenRemoteOrdersCount > 0 && (
              <span className="absolute -top-1.5 -end-2.5 min-w-[16px] h-4 px-1 rounded-md bg-rose-600 text-white text-[9px] font-black flex items-center justify-center tabular-nums leading-none">
                {unseenRemoteOrdersCount}
              </span>
            )}
          </div>
          <span className="text-[9px] leading-tight whitespace-nowrap">
            {isAr ? 'المزيد' : isFr ? 'Plus' : 'More'}
          </span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet (All Tabs + Quick Tools) */}
      {showMoreSheet && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 animate-in fade-in duration-150"
          onClick={() => setShowMoreSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[86vh] bg-white dark:bg-slate-900 rounded-t-2xl border-t border-slate-200 dark:border-slate-800 shadow-lg flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
          >
            {/* Bottom Sheet Drag Handle */}
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            {/* Header */}
            <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {settings.simpleCashierMode
                    ? isAr
                      ? 'وضع الكاشير المبسط'
                      : 'Simple Cashier Mode'
                    : isAr
                    ? 'جميع أقسام kadi pos'
                    : isFr
                    ? 'Tous les modules'
                    : 'All kadi pos Modules'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeBranch.name} · {currentUser.name}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateSettings({ simpleCashierMode: !settings.simpleCashierMode })}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 border transition-colors ${
                    settings.simpleCashierMode
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>
                    {settings.simpleCashierMode
                      ? isAr
                        ? 'عرض الكل'
                        : 'Show All'
                      : isAr
                      ? 'مبسط'
                      : 'Simple'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowMoreSheet(false)}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center"
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-8">
              {/* Dedicated Clear Entry: الأذان وأوقات الصلاة */}
              <button
                type="button"
                onClick={() => navigateTab('prayer_times')}
                className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors active:scale-[0.99] ${
                  currentTab === 'prayer_times'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-100 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      currentTab === 'prayer_times'
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    <MosqueIcon className="w-5 h-5" />
                  </span>
                  <div className="text-start min-w-0">
                    <div className="text-sm font-black truncate">
                      {isAr ? 'الأذان وأوقات الصلاة' : isFr ? 'Adhan & Prières' : 'Adhan & Prayer Times'}
                    </div>
                    <div
                      className={`text-[11px] font-bold truncate ${
                        currentTab === 'prayer_times'
                          ? 'text-emerald-100'
                          : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {isAr ? 'توقيت صفرو · وزارة الأوقاف (أوفلاين)' : 'Sefrou, Morocco · Offline'}
                    </div>
                  </div>
                </div>
              </button>

              {/* Featured Admin-Only Technical Monitor Shortcut (Hidden from non-admins) */}
              {isMonitorAdmin && (
                <button
                  type="button"
                  onClick={() => navigateTab('technical_monitor')}
                  className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors active:scale-[0.99] ${
                    currentTab === 'technical_monitor'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-100/90 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white hover:bg-slate-200/80 dark:hover:bg-slate-700/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        currentTab === 'technical_monitor'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-900 dark:bg-emerald-600 text-emerald-400 dark:text-white'
                      }`}
                    >
                      <ShieldCheck className="w-5 h-5" />
                    </span>
                    <div className="text-start min-w-0">
                      <div className="text-sm font-black truncate">
                        {isAr ? 'المراقب التقني' : 'Technical Monitor'}
                      </div>
                      <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                        {isAr ? 'فحص Supabase وCloudinary وCloudflare (مشرف فقط)' : 'Admin-only health check'}
                      </div>
                    </div>
                  </div>
                </button>
              )}

              {/* All Customized Tabs Grid */}
              <div className="grid grid-cols-3 gap-2.5">
                {POS_TAB_CATALOG.filter(
                  (tab) =>
                    tab.id !== 'prayer_times' &&
                    tab.adminOnly !== true &&
                    (!settings.simpleCashierMode ||
                      FOCUSED_CASHIER_TAB_IDS.has(tab.id) ||
                      tab.id === currentTab)
                ).map((tab) => {
                  const tabId = tab.id as AppTabId;
                  const { IconComponent, colorPreset } = resolveTabVisual(tabId, customizations);
                  const isActive = currentTab === tabId;
                  const isProtected = isTabProtected(tabId);
                  const label = isAr ? tab.shortLabelAr : isFr ? tab.shortLabelFr : tab.shortLabelEn;

                  return (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() => navigateTab(tabId)}
                      className={`relative min-h-[76px] p-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-colors ${
                        isActive
                          ? `${colorPreset.activeNavClass} ${colorPreset.ringClass}`
                          : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                          isActive ? colorPreset.badgeSolidClass : colorPreset.softCardClass
                        } border`}
                      >
                        <IconComponent className="w-4 h-4" />
                      </span>
                      <span className="text-[11px] font-extrabold leading-tight line-clamp-1">
                        {label}
                      </span>

                      {tabId === 'remote_sales' && unseenRemoteOrdersCount > 0 && (
                        <span className="absolute top-1.5 start-1.5 min-w-[18px] h-[18px] px-1 rounded-md bg-rose-600 text-white text-[10px] font-black flex items-center justify-center tabular-nums">
                          {unseenRemoteOrdersCount}
                        </span>
                      )}

                      {isProtected && (
                        <Lock className="w-3 h-3 text-amber-500 absolute top-2 end-2" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Quick Tools Row */}
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
                  {isAr ? 'أدوات سريعة' : 'Quick Tools'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      window.dispatchEvent(new CustomEvent('kadi:toggle-voice-assistant'));
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold flex items-center gap-2"
                  >
                    <Mic className="w-4 h-4 shrink-0" />
                    <span className="truncate">{isAr ? 'التسجيل الصوتي' : 'Voice POS'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      window.dispatchEvent(new CustomEvent('kadi:toggle-ai-chat'));
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" />
                    <span className="truncate">{isAr ? 'محادثة AI' : 'AI Chat'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      window.dispatchEvent(new CustomEvent('kadi:open-theft-security'));
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-extrabold flex items-center gap-2"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span className="truncate">{isAr ? 'تنبيهات السرقة' : 'Anti-Theft'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      window.dispatchEvent(new CustomEvent('kadi:open-customer-display'));
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 text-sky-700 dark:text-sky-300 text-xs font-extrabold flex items-center gap-2"
                  >
                    <Monitor className="w-4 h-4 shrink-0" />
                    <span className="truncate">{isAr ? 'شاشة العميل' : 'Customer Screen'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      window.dispatchEvent(new CustomEvent('kadi:open-price-checker'));
                    }}
                    className="min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center justify-center gap-2 shadow-xs"
                  >
                    <Tag className="w-4 h-4 shrink-0" />
                    <span className="truncate">{isAr ? 'شحال الثمن' : 'Price Checker'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTab('invoice_ocr')}
                    className="min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-xs"
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {isAr ? 'استيراد فاتورة ذكي' : isFr ? 'Import Facture' : 'Smart Import'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Branch & User Quick Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
                  <div className="text-[11px] font-extrabold text-slate-500 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isAr ? 'الفرع النشط:' : 'Active Branch:'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {branches.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setActiveBranchId(b.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border ${
                          b.id === activeBranch.id
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {b.id === activeBranch.id && <Check className="w-3 h-3" />}
                        <span>{b.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
                  <div className="text-[11px] font-extrabold text-slate-500">
                    {isAr ? 'تبديل المستخدم:' : 'Switch User:'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {users.map((u) => {
                      const isSelected = u.id === currentUser.id;
                      const needsPinPrompt =
                        !isSelected && u.role === 'manager' && currentUser.role !== 'manager';
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            if (needsPinPrompt) {
                              setPendingSwitchUserId(u.id);
                              setSwitchPinInput('');
                              setSwitchPinError(null);
                              return;
                            }
                            setPendingSwitchUserId(null);
                            setCurrentUserId(u.id);
                          }}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border ${
                            isSelected
                              ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <User className="w-3.5 h-3.5 shrink-0" />
                          <span>{u.name}</span>
                          {needsPinPrompt && <Lock className="w-3 h-3 text-amber-500" />}
                        </button>
                      );
                    })}
                  </div>
                  {pendingSwitchUserId && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (verifyUserPin(pendingSwitchUserId, switchPinInput)) {
                          setCurrentUserId(pendingSwitchUserId);
                          setPendingSwitchUserId(null);
                          setSwitchPinInput('');
                          setSwitchPinError(null);
                        } else {
                          setSwitchPinError(isAr ? 'الرمز السري غير صحيح' : 'Invalid PIN');
                        }
                      }}
                      className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1.5"
                    >
                      <div className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                        {isAr ? 'أدخل رمز المدير للتحويل:' : 'Enter Manager PIN:'}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={8}
                          value={switchPinInput}
                          onChange={(e) => {
                            setSwitchPinInput(e.target.value);
                            setSwitchPinError(null);
                          }}
                          placeholder="••••"
                          className="flex-1 px-2.5 py-1.5 text-xs font-mono text-center bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                        >
                          {isAr ? 'تأكيد' : 'Unlock'}
                        </button>
                      </div>
                      {switchPinError && (
                        <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                          {switchPinError}
                        </div>
                      )}
                    </form>
                  )}
                </div>
              </div>

              {/* Theme, Language, Alerts, PWA, EOD */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2"
                >
                  {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                  <span>{isDark ? (isAr ? 'الوضع الفاتح' : 'Light Mode') : isAr ? 'الوضع الليلي' : 'Dark Mode'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Globe className="w-4 h-4" />
                  <span>{language === 'ar' ? 'English' : 'العربية'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTab('alerts')}
                  className="min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Bell className="w-4 h-4" />
                  <span>{isAr ? 'التنبيهات' : 'Alerts'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <PWAInstallButton variant="navbar" />
                {currentShift.status === 'open' ? (
                  <button
                    type="button"
                    onClick={() => {
                      sessionStorage.setItem('kadi_open_eod_modal', '1');
                      navigateTab('shifts');
                      window.setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('kadi:open-eod-closing'));
                      }, 60);
                    }}
                    className="min-h-[44px] flex-1 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إغلاق صندوق آخر النهار' : 'End-of-Day Close'}</span>
                  </button>
                ) : currentEmergencySession?.status === 'open' ? (
                  <button
                    type="button"
                    onClick={() => {
                      closeEmergencySession();
                      setShowMoreSheet(false);
                    }}
                    className="min-h-[44px] flex-1 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إغلاق الفتح الاستعجالي' : 'Close Emergency'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      openEmergencySession();
                      setShowMoreSheet(false);
                    }}
                    className="min-h-[44px] flex-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{isAr ? 'فتح استعجالي (بلا مدة)' : 'Emergency Open'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
