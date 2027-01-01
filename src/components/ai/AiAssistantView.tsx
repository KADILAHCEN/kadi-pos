import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Send,
  RefreshCw,
  Sparkles,
  Package,
  TrendingUp,
  Users,
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  WifiOff,
  Wifi,
  Copy,
  Check,
  Volume2,
  VolumeX,
  X,
  Loader2,
  Database,
  ArrowRight,
  Palette,
  Camera,
  ChevronDown,
  ChevronUp,
  BarChart3,
  Crown,
  Bell,
  RotateCcw,
  Calendar,
  Target,
  Flame,
  ImageOff,
  ScanBarcode,
  CircleDollarSign,
  PackageX,
  FileBarChart2
} from 'lucide-react';
import {
  fetchLiveSupabaseStoreMetrics,
  buildSupabaseGeminiContext,
  SupabaseStoreMetrics
} from '../../utils/supabaseAssistantData';
import { speakAiText, stopAiSpeech, safeParseJsonResponse } from '../../utils/aiVoice';
import {
  EmptyStateCard,
  StickyPageHeader,
  useScrollRestore
} from '../ui/UnifiedLayout';
import { getSavedViewState, setSavedViewState } from '../../utils/viewStateMemory';
import { usePos, type AppTabId } from '../../context/PosContext';
import {
  answerQuestionOfflineFromAppData,
  buildFullAppContextForAi,
  computeLocalStoreTotals,
  reconcileLocalAndSupabaseMetrics,
  type AssistantReconciliationDiff,
  type AssistantSuggestedAction,
  type LocalStoreSnapshot
} from '../../utils/offlineAssistantEngine';
import { loadSavedDues } from '../../utils/duesLedger';
import { getImageRetryQueue } from '../../utils/imageRetryQueue';
import { findDuplicateCategoryGroups } from '../../utils/categoryDuplicateUtils';
import {
  extractSearchQueryKeywords,
  formatLocalSearchProductsReply,
  parseOfflineProductQuery,
  searchProductsLocalFromKadiDB,
  type LocalToolReceipt
} from '../../utils/localSearchTools';
import {
  filterVisibleControlShortcuts,
  findProductsByScannedBarcode,
  hasAnyProductImage,
  resolveEditableProductIdsForQuery,
  type MissingProductField
} from '../../utils/assistantProductEditor';
import { AgentSuggestionsPanel } from './AgentSuggestionsPanel';
import { StoreIntelligenceHub } from './StoreIntelligenceHub';
import { AssistantProductEditCard } from './AssistantProductEditCard';
import { SalesDirectorPanel } from './SalesDirectorPanel';
import {
  buildSalesDirectorChatReply,
  computeSalesDirectorReport,
  deliverScheduledSalesDirectorPlanIfDue,
  isSalesDirectorQuestion,
  loadSalesDirectorConfig,
  saveSalesDirectorConfig,
  type SalesDirectorConfig
} from '../../utils/salesDirectorEngine';
import {
  AI_ASSISTANT_THEME_EVENT,
  AI_ASSISTANT_THEMES,
  AiAssistantThemePrefs,
  getFontScaleConfig,
  loadAiAssistantThemePrefs,
  OPEN_AI_THEME_SETTINGS_EVENT,
  resolveEffectiveAiThemeId,
  saveAiAssistantThemePrefs
} from '../../utils/aiAssistantTheme';
import { playSound } from '../../utils/audio';

const BarcodeScannerModal = lazy(() =>
  import('../pos/BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal }))
);

export interface AiAssistantViewProps {
  onClose?: () => void;
  isModal?: boolean;
  publicStorefront?: boolean;
  className?: string;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  onClose,
  isModal = false,
  publicStorefront = false,
  className = ''
}) => {
  const {
    products,
    categories,
    orders,
    customers,
    creditTransactions,
    expenses,
    supplierInvoices,
    suppliers,
    currentShift,
    shiftsHistory,
    currencySymbol,
    branches,
    branchTransfers,
    remoteOrders,
    publishedWebProductIds,
    shopEarRequests,
    cpuRecords,
    cpuAlerts,
    zakatSummary,
    stockMovements,
    activityLogs,
    emergencySessions,
    users,
    settings,
    setCurrentTab
  } = usePos();

  // Dynamic 4-Style Theme & Font Scale State (persisted in localStorage)
  const [themePrefs, setThemePrefs] = useState<AiAssistantThemePrefs>(() =>
    loadAiAssistantThemePrefs()
  );
  const [themeClockTick, setThemeClockTick] = useState<number>(() => Date.now());

  useEffect(() => {
    const syncPrefs = () => setThemePrefs(loadAiAssistantThemePrefs());
    window.addEventListener(AI_ASSISTANT_THEME_EVENT, syncPrefs);
    window.addEventListener('storage', syncPrefs);
    const intervalId = window.setInterval(() => {
      setThemeClockTick(Date.now());
    }, 60_000);
    return () => {
      window.removeEventListener(AI_ASSISTANT_THEME_EVENT, syncPrefs);
      window.removeEventListener('storage', syncPrefs);
      window.clearInterval(intervalId);
    };
  }, []);

  const effectiveThemeId = useMemo(
    () => resolveEffectiveAiThemeId(themePrefs, new Date(themeClockTick)),
    [themePrefs, themeClockTick]
  );
  const activeTheme = AI_ASSISTANT_THEMES[effectiveThemeId];
  const themeTokens = activeTheme.tokens;
  const fontScaleCfg = getFontScaleConfig(themePrefs.fontScale);

  const handleUpdateMonthlyTarget = (newTarget: number) => {
    const updated = saveAiAssistantThemePrefs({
      ...themePrefs,
      monthlyTargetOverride: newTarget
    });
    setThemePrefs(updated);
  };

  const handleOpenThemeSettings = () => {
    try {
      sessionStorage.setItem('kadi_open_ai_theme_settings', '1');
    } catch {
      // ignore
    }
    setCurrentTab('settings');
    window.dispatchEvent(new CustomEvent(OPEN_AI_THEME_SETTINGS_EVENT));
    if (onClose) onClose();
  };

  const savedDues = useMemo(() => loadSavedDues(), [expenses, orders]);
  const imageRetryQueue = useMemo(() => getImageRetryQueue(), [products, publishedWebProductIds]);
  const duplicateCategoryGroups = useMemo(
    () => findDuplicateCategoryGroups(categories, products),
    [categories, products]
  );

  const localSnapshot = useMemo<LocalStoreSnapshot>(
    () => ({
      products,
      categories,
      orders,
      customers,
      creditTransactions,
      expenses,
      supplierInvoices,
      suppliers,
      currentShift,
      shiftsHistory,
      currencySymbol,
      branches,
      branchTransfers,
      remoteOrders,
      publishedWebProductIds,
      shopEarRequests,
      cpuRecords,
      cpuAlerts,
      zakatSummary,
      dues: savedDues,
      stockMovements,
      activityLogs,
      emergencySessions,
      users,
      settings,
      imageRetryQueue
    }),
    [
      products,
      categories,
      orders,
      customers,
      creditTransactions,
      expenses,
      supplierInvoices,
      suppliers,
      currentShift,
      shiftsHistory,
      currencySymbol,
      branches,
      branchTransfers,
      remoteOrders,
      publishedWebProductIds,
      shopEarRequests,
      cpuRecords,
      cpuAlerts,
      zakatSummary,
      savedDues,
      stockMovements,
      activityLogs,
      emergencySessions,
      users,
      settings,
      imageRetryQueue
    ]
  );

  const localSnapshotRef = useRef<LocalStoreSnapshot>(localSnapshot);
  useEffect(() => {
    localSnapshotRef.current = localSnapshot;
  }, [localSnapshot]);

  const localTotals = useMemo(
    () => computeLocalStoreTotals(localSnapshot),
    [localSnapshot]
  );

  // Live product quality counts for the 4 core quick questions
  const productMissingStats = useMemo(() => {
    let missingCost = 0;
    let missingBarcode = 0;
    let zeroStock = 0;
    let missingImage = 0;
    for (const p of products || []) {
      if (!p || p.deleted) continue;
      if (p.costPrice === undefined || p.costPrice === null || Number(p.costPrice) <= 0) {
        missingCost += 1;
      }
      if (!String(p.barcode || '').trim()) {
        missingBarcode += 1;
      }
      if (Number(p.stock ?? 0) <= 0) {
        zeroStock += 1;
      }
      if (!hasAnyProductImage(p)) {
        missingImage += 1;
      }
    }
    return { missingCost, missingBarcode, zeroStock, missingImage };
  }, [products]);

  // 1. Live Supabase Metrics State (100% Real Database Numbers) + Reconciliation
  const [metrics, setMetrics] = useState<SupabaseStoreMetrics | null>(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState<boolean>(true);
  const [metricsError, setMetricsError] = useState<string | null>(null);
  const [reconciliation, setReconciliation] = useState<AssistantReconciliationDiff | null>(null);
  const [dismissReconciliation, setDismissReconciliation] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  // 2. Interactive Offline-first Full-App Chat State
  type ChatToolReceipt = {
    tool: string;
    source: string;
    total_scanned: number;
    total_matched: number;
    args?: Record<string, unknown>;
  };

  type ChatMessageItem = {
    role: 'user' | 'assistant';
    text: string;
    timestamp?: string;
    source?: 'offline' | 'online';
    suggestedAction?: AssistantSuggestedAction;
    toolsUsed?: ChatToolReceipt[];
    productQueueIds?: string[];
    highlightFields?: MissingProductField[];
    criteriaLabelsAr?: string[];
  };

  const [chatHistory, setChatHistory] = useState<ChatMessageItem[]>([
    {
      role: 'assistant',
      text: 'أهلاً بك! سولني على السلعة اللي ناقصها ثمن الشراء، الباركود، الصورة، ولا الكمية 0، ولا صور باركود أي سلعة بالكاميرا — غادي نعطيك بطاقتها تعدلها وتحفظها من هنا مباشرة.',
      timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
      source: 'offline'
    }
  ]);

  // Compact, strictly sanitized local DB snapshot sent for server-side read-only tool searches.
  const sanitizedLocalRecords = useMemo(() => {
    const cleanProducts = (products || []).map((p) => {
      const pRec = p as unknown as Record<string, unknown>;
      const rawImg = typeof p.image === 'string' ? p.image.trim() : '';
      const hasAnySecondary = Boolean(
        (typeof p.imageProduct === 'string' && p.imageProduct.trim()) ||
          (typeof p.image_2 === 'string' && p.image_2.trim()) ||
          (typeof p.imageUsage === 'string' && p.imageUsage.trim()) ||
          (typeof p.image_3 === 'string' && p.image_3.trim())
      );
      const hasImage = Boolean((rawImg && rawImg !== 'null' && rawImg !== 'undefined') || hasAnySecondary);
      return {
        id: p.id,
        name: p.name,
        nameEn: p.nameEn || '',
        barcode: p.barcode,
        sku: p.sku || '',
        price: p.price,
        costPrice: p.costPrice,
        stock: p.stock,
        lowStockThreshold: p.lowStockThreshold,
        unitType: p.unitType,
        categoryId: p.categoryId,
        hasImage,
        image: rawImg && !rawImg.startsWith('data:') ? rawImg : '',
        is_published: Boolean(p.published || p.is_published),
        expiryDate: p.expiryDate || p.expiry_date || null,
        batches: Array.isArray(p.batches)
          ? p.batches.map((b) => ({
              lotNumber: b.lotNumber,
              expiryDate: b.expiryDate,
              supplierName: b.supplierName
            }))
          : undefined,
        notes: typeof pRec.notes === 'string' ? pRec.notes : undefined,
        description: typeof pRec.description === 'string' ? pRec.description : undefined,
        brand: typeof pRec.brand === 'string' ? pRec.brand : undefined,
        supplierName: typeof pRec.supplierName === 'string' ? pRec.supplierName : undefined,
        deleted: Boolean(p.deleted),
        updatedAt: p.updatedAt || null
      };
    });
    const cleanUsers = (users || []).map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      active: u.active
    }));
    const cleanShift = currentShift
      ? {
          shiftNumber: currentShift.shiftNumber,
          status: currentShift.status,
          cashierName: currentShift.cashierName,
          startingCash: currentShift.startingCash,
          expectedCash: currentShift.expectedCash,
          totalCashSales: currentShift.totalCashSales,
          openedAt: currentShift.openedAt
        }
      : null;
    return {
      products: cleanProducts,
      categories,
      orders: (orders || []).slice(0, 500),
      customers,
      creditTransactions: (creditTransactions || []).slice(0, 500),
      suppliers,
      supplierInvoices: (supplierInvoices || []).slice(0, 500),
      expenses: (expenses || []).slice(0, 500),
      dues: savedDues,
      branches,
      branchTransfers: (branchTransfers || []).slice(0, 300),
      shiftsHistory: (shiftsHistory || []).slice(0, 100),
      currentShift: cleanShift,
      remoteOrders: (remoteOrders || []).slice(0, 300),
      stockMovements: (stockMovements || []).slice(0, 300),
      activityLogs: (activityLogs || []).slice(0, 200),
      cpuRecords,
      shopEarRequests,
      users: cleanUsers
    };
  }, [
    products,
    categories,
    orders,
    customers,
    creditTransactions,
    suppliers,
    supplierInvoices,
    expenses,
    savedDues,
    branches,
    branchTransfers,
    shiftsHistory,
    currentShift,
    remoteOrders,
    stockMovements,
    activityLogs,
    cpuRecords,
    shopEarRequests,
    users
  ]);

  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [showSearchBarcodeScanner, setShowSearchBarcodeScanner] = useState(false);
  const [showMorePrompts, setShowMorePrompts] = useState(false);
  const [showStoreDataPanel, setShowStoreDataPanel] = useState(false);
  const [editConfirmationToast, setEditConfirmationToast] = useState<string | null>(null);
  const editToastTimerRef = useRef<number | null>(null);

  // 3. Audio & Table inspector
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [activeTableTab, setActiveTableTab] = useState<
    'overview' | 'products' | 'sales' | 'customers' | 'credits'
  >(() =>
    getSavedViewState<'overview' | 'products' | 'sales' | 'customers' | 'credits'>(
      'ai_assistant.activeTableTab',
      'overview'
    )
  );

  // Default strictly to 'chat' so conversation is primary and fills the screen
  const [assistantSection, setAssistantSection] = useState<
    'chat' | 'director' | 'intelligence' | 'suggestions'
  >(() => {
    const saved = getSavedViewState<string>('ai_assistant.section', 'chat');
    return saved === 'director' || saved === 'intelligence' || saved === 'suggestions'
      ? saved
      : 'chat';
  });
  useEffect(() => {
    setSavedViewState('ai_assistant.section', assistantSection);
  }, [assistantSection]);

  // Sales & Profit Director (Maestro) — strictly read-only proposals, day-24 first plan & day-30 monthly plan
  const [directorConfig, setDirectorConfig] = useState<SalesDirectorConfig>(() =>
    loadSalesDirectorConfig()
  );
  const directorReport = useMemo(
    () =>
      computeSalesDirectorReport({
        products,
        orders,
        config: directorConfig
      }),
    [products, orders, directorConfig]
  );

  useEffect(() => {
    if (publicStorefront || orders.length === 0) return;
    const { updatedConfig, deliveredPlan } = deliverScheduledSalesDirectorPlanIfDue({
      products,
      orders,
      config: directorConfig
    });
    if (deliveredPlan) {
      setDirectorConfig(updatedConfig);
    }
  }, [publicStorefront, orders.length, directorConfig.hasDeliveredFirstPlan, directorConfig.firstPlanDeliveredMonthKey, directorConfig.lastScheduledPlanMonthKey]);

  const handleAcknowledgeDirectorPlan = (planId: string) => {
    const next = saveSalesDirectorConfig({
      ...directorConfig,
      lastAcknowledgedPlanId: planId
    });
    setDirectorConfig(next);
  };

  useEffect(() => {
    setSavedViewState('ai_assistant.activeTableTab', activeTableTab);
  }, [activeTableTab]);

  const { ref: dataPaneScrollRef, onScroll: onDataPaneScroll } = useScrollRestore(
    'ai_assistant:data_pane',
    activeTableTab
  );
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const showEditConfirmation = (msg: string) => {
    setEditConfirmationToast(msg);
    if (editToastTimerRef.current) window.clearTimeout(editToastTimerRef.current);
    editToastTimerRef.current = window.setTimeout(() => setEditConfirmationToast(null), 3500);
  };

  useEffect(() => {
    return () => {
      if (editToastTimerRef.current) window.clearTimeout(editToastTimerRef.current);
    };
  }, []);

  // Fetch real data from Supabase and reconcile against local snapshot
  const loadSupabaseData = async () => {
    setIsLoadingMetrics(true);
    setMetricsError(null);
    const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
    setIsOnline(!offlineNow);
    if (offlineNow) {
      setMetricsError('أوفلاين: المساعد يجاوب دابا من المعطيات المحلية المسجلة فالتطبيق.');
      setIsLoadingMetrics(false);
      return;
    }
    try {
      const data = await fetchLiveSupabaseStoreMetrics({ publicStorefront });
      setMetrics(data);
      if (data.isOffline) {
        setIsOnline(false);
        setMetricsError('أوفلاين: المساعد يجاوب دابا من المعطيات المحلية المسجلة فالتطبيق.');
      } else if (data.error) {
        setMetricsError(`تعذر تحديث Supabase (${data.error}). المعطيات المحلية خدامة أوفلاين.`);
      } else {
        setIsOnline(true);
        const diff = reconcileLocalAndSupabaseMetrics(localSnapshotRef.current, data);
        setReconciliation(diff);
        if (diff?.hasDifferences) {
          setDismissReconciliation(false);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل الاتصال بقاعدة بيانات Supabase';
      setMetricsError(`${msg} — المعطيات المحلية خدامة أوفلاين.`);
    } finally {
      setIsLoadingMetrics(false);
    }
  };

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setMetricsError('أوفلاين: المساعد يجاوب دابا من المعطيات المحلية المسجلة فالتطبيق.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      stopAiSpeech();
    };
  }, []);

  // Re-run reconciliation automatically when local data changes while online metrics are loaded
  useEffect(() => {
    if (metrics && !metrics.isOffline && !metrics.error) {
      setReconciliation(reconcileLocalAndSupabaseMetrics(localSnapshot, metrics));
    }
  }, [localSnapshot, metrics]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatHistory, isSendingChat]);

  const handleNavigateTab = (tab: string, label?: string) => {
    if (tab === 'inventory' && (label?.includes('التلف') || label?.includes('damaged'))) {
      setSavedViewState('inv_active_tab', 'damaged');
      window.dispatchEvent(new CustomEvent('kadi:open-damaged-exchange'));
    }
    setCurrentTab(tab as AppTabId);
    if (onClose) onClose();
  };

  const appendAssistantReply = (
    baseHistory: ChatMessageItem[],
    replyText: string,
    source: 'offline' | 'online',
    options?: {
      suggestedAction?: AssistantSuggestedAction;
      toolsUsed?: ChatToolReceipt[];
      productQueueIds?: string[];
      highlightFields?: MissingProductField[];
      criteriaLabelsAr?: string[];
    }
  ) => {
    const updatedHistory: ChatMessageItem[] = [
      ...baseHistory,
      {
        role: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
        source,
        suggestedAction: options?.suggestedAction,
        ...(options?.toolsUsed && options.toolsUsed.length > 0 ? { toolsUsed: options.toolsUsed } : {}),
        ...(options?.productQueueIds && options.productQueueIds.length > 0
          ? {
              productQueueIds: options.productQueueIds,
              highlightFields: options.highlightFields || [],
              criteriaLabelsAr: options.criteriaLabelsAr || []
            }
          : {})
      }
    ];
    setChatHistory(updatedHistory);

    if (autoSpeak) {
      const lastIdx = updatedHistory.length - 1;
      setSpeakingIdx(lastIdx);
      void speakAiText(replyText, 'ar', {
        onEnd: () => setSpeakingIdx(null)
      });
    }
  };

  // Handle Camera Barcode Scan to search for a product and open its editable card in chat
  const handleBarcodeSearchScanned = (scannedCode: string) => {
    const cleanCode = String(scannedCode || '').trim();
    setShowSearchBarcodeScanner(false);
    if (!cleanCode) return;

    playSound('beep');
    const nowTime = new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' });
    const nextHistory: ChatMessageItem[] = [
      ...chatHistory,
      { role: 'user', text: `بحث بالباركود: ${cleanCode}`, timestamp: nowTime }
    ];

    const matches = findProductsByScannedBarcode(localSnapshotRef.current.products, cleanCode);
    setAssistantSection('chat');

    if (matches.length === 0) {
      appendAssistantReply(
        nextHistory,
        `ما لقيتش حتى سلعة مسجلة بالباركود «${cleanCode}». تقدر تقلب بالاسم ولا تمسح باركود آخر.`,
        'offline'
      );
      return;
    }

    appendAssistantReply(
      nextHistory,
      matches.length === 1
        ? `لقيت «${matches[0].name}» — تقدر تعدّل وتحفظ مباشرة من البطاقة:`
        : `لقيت ${matches.length} سلع مطابقة للباركود «${cleanCode}» — عدّل واحفظ مباشرة:`,
      'offline',
      {
        productQueueIds: matches.map((m) => m.id),
        highlightFields: ['barcode'],
        criteriaLabelsAr: [`باركود ${cleanCode}`]
      }
    );
  };

  // Handle Send Question — Offline-first across ALL app modules, with live AI fallback when online
  const handleSendQuestion = async (customPrompt?: string) => {
    const q = (customPrompt ?? chatInput).trim();
    if (!q || isSendingChat) return;
    if (!customPrompt) setChatInput('');
    setShowMorePrompts(false);

    if (!metrics && !metricsError && !isLoadingMetrics && isOnline && typeof navigator !== 'undefined' && navigator.onLine !== false) {
      await loadSupabaseData();
    }

    const nowTime = new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' });
    const nextHistory = [...chatHistory, { role: 'user' as const, text: q, timestamp: nowTime }];
    setChatHistory(nextHistory);
    setChatError(null);

    const snap = localSnapshotRef.current;

    if (!publicStorefront && isSalesDirectorQuestion(q)) {
      appendAssistantReply(
        nextHistory,
        buildSalesDirectorChatReply(directorReport, currencySymbol || 'درهم'),
        'offline',
        { suggestedAction: { label: 'فتح خطة المايسترو', tab: 'ai_assistant' } }
      );
      return;
    }

    const offlineAns = answerQuestionOfflineFromAppData(q, snap);

    // Handle explicit navigation or permissions info locally immediately
    if (
      (offlineAns.topic === 'navigate' && offlineAns.suggestedAction) ||
      offlineAns.topic === 'permissions_info'
    ) {
      appendAssistantReply(nextHistory, offlineAns.reply, 'offline', {
        suggestedAction: offlineAns.suggestedAction
      });
      return;
    }

    const offlineNow =
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      Boolean(metrics?.isOffline);

    const buildInteractiveProductIntro = (
      totalMatched: number,
      criteriaLabelsAr: string[]
    ): string => {
      const label = criteriaLabelsAr.length > 0 ? ` (${criteriaLabelsAr.join(' + ')})` : '';
      return `لقيت ${totalMatched} سلعة${label} — عدّل واحفظ مباشرة من البطاقة:`;
    };

    // Helper: execute real local IndexedDB `kadi_db` search tool offline (with editable product cards)
    const runOfflineLocalReply = async () => {
      const isProductSearchTopic =
        offlineAns.topic === 'product_filter_search' ||
        offlineAns.topic === 'product_filter_empty' ||
        offlineAns.topic === 'product_barcode' ||
        offlineAns.topic === 'barcode_not_found' ||
        offlineAns.topic === 'product_local_fallback_match' ||
        offlineAns.topic === 'product_lookup' ||
        offlineAns.topic === 'not_found';

      if (isProductSearchTopic) {
        const parsedQuery = parseOfflineProductQuery(q);
        const args = parsedQuery.isExplicitFilter
          ? { ...parsedQuery.args, limit: 5000 }
          : { query: extractSearchQueryKeywords(q) || q, limit: 5000 };
        const dbResult = await searchProductsLocalFromKadiDB(
          snap.products,
          snap.categories,
          args,
          { defaultLimit: 5000, maxLimit: 5000 }
        );
        const receipt: LocalToolReceipt = {
          tool: 'search_products',
          source: dbResult.source,
          total_scanned: dbResult.total_scanned,
          total_matched: dbResult.total_matched,
          args: dbResult.criteria_used
        };

        const editable = resolveEditableProductIdsForQuery({
          products: snap.products,
          categories: snap.categories,
          question: q,
          offlineTopic: offlineAns.topic,
          offlineLocalSearchResult: dbResult,
          toolsUsed: [receipt]
        });

        if (editable.productIds.length > 0) {
          appendAssistantReply(
            nextHistory,
            buildInteractiveProductIntro(editable.productIds.length, editable.criteriaLabelsAr),
            'offline',
            {
              toolsUsed: [receipt],
              productQueueIds: editable.productIds,
              highlightFields: editable.highlightFields,
              criteriaLabelsAr: editable.criteriaLabelsAr
            }
          );
          return;
        }

        const formatted = formatLocalSearchProductsReply(dbResult, {
          currencySymbol: currencySymbol || 'د.م',
          maxDisplay: 25
        });
        appendAssistantReply(nextHistory, formatted, 'offline', {
          toolsUsed: [receipt]
        });
        return;
      }

      const editable = resolveEditableProductIdsForQuery({
        products: snap.products,
        categories: snap.categories,
        question: q,
        offlineTopic: offlineAns.topic,
        offlineLocalSearchResult: offlineAns.localSearchResult,
        toolsUsed: offlineAns.toolsUsed
      });

      if (editable.productIds.length > 0) {
        appendAssistantReply(
          nextHistory,
          buildInteractiveProductIntro(editable.productIds.length, editable.criteriaLabelsAr),
          'offline',
          {
            toolsUsed: offlineAns.toolsUsed,
            productQueueIds: editable.productIds,
            highlightFields: editable.highlightFields,
            criteriaLabelsAr: editable.criteriaLabelsAr
          }
        );
        return;
      }

      appendAssistantReply(nextHistory, offlineAns.reply, 'offline', {
        suggestedAction: offlineAns.suggestedAction,
        toolsUsed: offlineAns.toolsUsed
      });
    };

    // Fast path: when question is an explicit local product filter (e.g. missing cost, missing barcode, zero stock, missing image),
    // answer immediately from local DB with editable cards so all items (e.g. 328) load instantaneously!
    const parsedFast = parseOfflineProductQuery(q);
    if (offlineNow || parsedFast.isExplicitFilter) {
      await runOfflineLocalReply();
      return;
    }

    setIsSendingChat(true);
    try {
      const fullAppContext = buildFullAppContextForAi(snap);
      const storeContext =
        metrics && !metrics.isOffline && !metrics.error
          ? {
              ...fullAppContext,
              supabaseLive: buildSupabaseGeminiContext(metrics)
            }
          : fullAppContext;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          question: q,
          history: chatHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          storeSummary: storeContext,
          localRecords: sanitizedLocalRecords,
          language: 'ar',
          mode: 'advisor'
        })
      });

      const parsed = await safeParseJsonResponse<{
        reply?: string;
        toolsUsed?: ChatToolReceipt[];
        error?: string;
      }>(res);
      const liveReply = (parsed.data?.reply || '').trim();
      const toolsUsed = Array.isArray(parsed.data?.toolsUsed) ? parsed.data.toolsUsed : undefined;

      if (!res.ok || !liveReply) {
        await runOfflineLocalReply();
        return;
      }

      const editable = resolveEditableProductIdsForQuery({
        products: snap.products,
        categories: snap.categories,
        question: q,
        offlineTopic: offlineAns.topic,
        offlineLocalSearchResult: offlineAns.localSearchResult,
        toolsUsed
      });

      if (editable.productIds.length > 0) {
        appendAssistantReply(
          nextHistory,
          buildInteractiveProductIntro(editable.productIds.length, editable.criteriaLabelsAr),
          'online',
          {
            toolsUsed,
            productQueueIds: editable.productIds,
            highlightFields: editable.highlightFields,
            criteriaLabelsAr: editable.criteriaLabelsAr
          }
        );
        return;
      }

      appendAssistantReply(nextHistory, liveReply, 'online', {
        suggestedAction: offlineAns.suggestedAction,
        toolsUsed
      });
    } catch {
      await runOfflineLocalReply();
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleCopyText = (text: string, idx: number) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    }
  };

  const handleToggleSpeak = (text: string, idx: number) => {
    if (speakingIdx === idx) {
      stopAiSpeech();
      setSpeakingIdx(null);
      return;
    }
    setSpeakingIdx(idx);
    void speakAiText(text, 'ar', {
      onEnd: () => setSpeakingIdx(null)
    });
  };

  // Primary 4 quick questions (shown cleanly in 1 clear row on desktop, 2x2 on narrow mobile)
  const primaryQuickPrompts = [
    {
      shortLabel: `بلا شراء (${productMissingStats.missingCost})`,
      prompt: 'جيب ليا السلعة اللي ما عندهاش ثمن الشراء'
    },
    {
      shortLabel: `بلا باركود (${productMissingStats.missingBarcode})`,
      prompt: 'جيب ليا المنتوجات اللي ما عندهاش باركود'
    },
    {
      shortLabel: `كمية 0 (${productMissingStats.zeroStock})`,
      prompt: 'جيب ليا السلعة اللي الكمية ديالها 0'
    },
    {
      shortLabel: `بلا صورة (${productMissingStats.missingImage})`,
      prompt: 'جيب ليا المنتوجات اللي ما عندهاش صورة'
    }
  ];

  // Additional report prompts tucked cleanly behind "أسئلة أخرى"
  const extraQuickPrompts = [
    'عطيني تقرير شامل على التطبيق كامل',
    'شنو خاصني نخلص: ضريبة، زكاة، ومستحقات؟',
    'شنو السلعة اللي قربات صلاحيتها؟',
    'فين مشات الفلوس؟ حسب ليا دورة الفلوس',
    'فين يدور الربح؟ شنو نشري دابا؟',
    'شنو هي السلعة الحابسة؟',
    'شكون هما الزبائن اللي عندهم أكبر كريدي؟',
    'شنو هما الأقسام المتكررة؟'
  ];

  // Shortcuts strip: STRICTLY hides every item with count === 0; only items with count > 0 or real active services appear!
  const visibleControlShortcuts = useMemo(() => {
    const rawShortcuts: Array<{
      label: string;
      count?: number;
      isService?: boolean;
      tab: AppTabId;
    }> = [
      {
        label: 'طلبات الموقع',
        count: remoteOrders.filter((o) => o.status === 'new').length,
        tab: 'remote_sales'
      },
      {
        label: 'صور إعادة الرفع',
        count: imageRetryQueue.length,
        tab: 'scan_publish'
      },
      {
        label: 'أقسام متكررة',
        count: duplicateCategoryGroups.length,
        tab: 'inventory'
      },
      {
        label: 'ودن الحانوت',
        count: shopEarRequests.filter((r) => r.status === 'pending').length,
        tab: 'shop_ear'
      },
      {
        label: 'الضريبة CPU',
        count: cpuRecords.filter((r) => r.status === 'unpaid').length,
        tab: 'cpu_tax'
      },
      {
        label: 'الفروع',
        count: branches.length,
        tab: 'branch_stock'
      }
    ];
    return filterVisibleControlShortcuts(rawShortcuts);
  }, [remoteOrders, imageRetryQueue, duplicateCategoryGroups, shopEarRequests, cpuRecords, branches]);

  const isFreshConversation = chatHistory.length === 1 && chatHistory[0]?.role === 'assistant';

  const handleResetChat = () => {
    stopAiSpeech();
    setSpeakingIdx(null);
    setChatError(null);
    setShowMorePrompts(false);
    setChatHistory([
      {
        role: 'assistant',
        text: 'أهلاً بك! سولني على السلعة اللي ناقصها ثمن الشراء، الباركود، الصورة، ولا الكمية 0، ولا صور باركود أي سلعة بالكاميرا — غادي نعطيك بطاقتها تعدلها وتحفظها من هنا مباشرة.',
        timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
        source: 'offline'
      }
    ]);
  };

  const quickFixActions = [
    {
      id: 'missing_cost',
      title: 'بلا ثمن الشراء',
      subtitle: 'تصحيح هامش الربح',
      count: productMissingStats.missingCost,
      prompt: 'جيب ليا السلعة اللي ما عندهاش ثمن الشراء',
      icon: CircleDollarSign,
      toneColor: themeTokens.danger,
      toneSoft: themeTokens.dangerSoft
    },
    {
      id: 'missing_barcode',
      title: 'بلا باركود',
      subtitle: 'ربط السكانر بسرعة',
      count: productMissingStats.missingBarcode,
      prompt: 'جيب ليا المنتوجات اللي ما عندهاش باركود',
      icon: ScanBarcode,
      toneColor: themeTokens.warning,
      toneSoft: themeTokens.warningSoft
    },
    {
      id: 'zero_stock',
      title: 'كمية 0',
      subtitle: 'مراجعة النواقص',
      count: productMissingStats.zeroStock,
      prompt: 'جيب ليا السلعة اللي الكمية ديالها 0',
      icon: PackageX,
      toneColor: themeTokens.accentBright,
      toneSoft: themeTokens.accentSoftBg
    },
    {
      id: 'missing_image',
      title: 'بلا صورة',
      subtitle: 'تحسين عرض الموقع',
      count: productMissingStats.missingImage,
      prompt: 'جيب ليا المنتوجات اللي ما عندهاش صورة',
      icon: ImageOff,
      toneColor: themeTokens.secondaryAccent,
      toneSoft: themeTokens.cardSubtleBg
    }
  ];

  return (
    <div
      dir="rtl"
      data-ai-theme={activeTheme.id}
      data-ai-font={fontScaleCfg.scale}
      style={{
        backgroundColor: themeTokens.canvasBg,
        color: themeTokens.textPrimary,
        borderColor: isModal ? themeTokens.cardBorder : undefined
      }}
      className={`ai-theme-root ${activeTheme.isDark ? 'dark' : ''} flex-1 flex flex-col w-full max-w-full min-w-0 h-full min-h-0 lg:min-h-[600px] overflow-hidden transition-colors ${className} ${
        isModal ? 'max-w-5xl mx-auto rounded-3xl shadow-sm border' : ''
      }`}
    >
      <StickyPageHeader
        title="المساعد الذكي"
        subtitle={
          metrics?.lastSyncedAt
            ? `متزامن ${new Date(metrics.lastSyncedAt).toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })}`
            : 'البحث والتعديل المباشر · المايسترو'
        }
        subtitleTone={metricsError ? 'amber' : 'green'}
        isAr={true}
        bleed={false}
        onBack={onClose}
        backLabel={onClose ? 'إغلاق' : undefined}
        rightSlot={
          <div className="flex items-center gap-1.5">
            {assistantSection === 'chat' && !isFreshConversation && (
              <button
                type="button"
                onClick={handleResetChat}
                style={{
                  backgroundColor: themeTokens.cardSubtleBg,
                  borderColor: themeTokens.cardBorder,
                  color: themeTokens.textSecondary
                }}
                className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-opacity hover:opacity-85 shrink-0 whitespace-nowrap cursor-pointer"
                title="محادثة جديدة"
                aria-label="محادثة جديدة"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline">جديد</span>
              </button>
            )}

            {assistantSection === 'chat' && (
              <button
                type="button"
                onClick={() => setShowStoreDataPanel((v) => !v)}
                style={{
                  backgroundColor: showStoreDataPanel ? themeTokens.tabActiveBg : themeTokens.cardSubtleBg,
                  borderColor: showStoreDataPanel ? themeTokens.tabActiveBg : themeTokens.cardBorder,
                  color: showStoreDataPanel ? themeTokens.tabActiveText : themeTokens.textPrimary
                }}
                className="min-h-[40px] px-2.5 sm:px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-opacity hover:opacity-85 shrink-0 whitespace-nowrap cursor-pointer"
                title="عرض أرقام المحل المباشرة"
                aria-label="أرقام المحل"
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">أرقام المحل</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenThemeSettings}
              style={{
                backgroundColor: themeTokens.accentSoftBg,
                borderColor: themeTokens.cardStrongBorder,
                color: themeTokens.accentBright
              }}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border text-xs font-black flex items-center justify-center transition-opacity hover:opacity-85 shrink-0 cursor-pointer"
              title="تبديل ستايل المساعد الذكي"
              aria-label="تبديل ستايل المساعد الذكي"
            >
              <Palette className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={loadSupabaseData}
              disabled={isLoadingMetrics}
              style={{
                backgroundColor: themeTokens.cardSubtleBg,
                borderColor: themeTokens.cardBorder,
                color: themeTokens.textPrimary
              }}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center transition-opacity hover:opacity-85 shrink-0 cursor-pointer"
              title="تحديث البيانات الحية"
              aria-label="تحديث البيانات الحية"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoadingMetrics ? 'animate-spin' : ''}`}
                style={isLoadingMetrics ? { color: themeTokens.accentBright } : undefined}
              />
            </button>
          </div>
        }
      />

      {/* Segmented Section Navigation */}
      <div
        style={{
          backgroundColor: themeTokens.headerBg,
          borderColor: themeTokens.cardBorder
        }}
        className="px-3 sm:px-4 py-2 border-b shrink-0 w-full min-w-0"
      >
        <div
          style={{
            backgroundColor: themeTokens.cardSubtleBg,
            borderColor: themeTokens.cardBorder
          }}
          className={`grid ${publicStorefront ? 'grid-cols-3' : 'grid-cols-4'} gap-1 p-1 rounded-2xl border max-w-2xl mx-auto w-full`}
        >
          <button
            type="button"
            onClick={() => setAssistantSection('chat')}
            style={{
              backgroundColor: assistantSection === 'chat' ? themeTokens.tabActiveBg : 'transparent',
              color: assistantSection === 'chat' ? themeTokens.tabActiveText : themeTokens.tabIdleText
            }}
            className="min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5 shrink-0" />
            <span>المحادثة</span>
          </button>

          {!publicStorefront && (
            <button
              type="button"
              onClick={() => setAssistantSection('director')}
              style={{
                backgroundColor: assistantSection === 'director' ? themeTokens.tabActiveBg : 'transparent',
                color: assistantSection === 'director' ? themeTokens.tabActiveText : themeTokens.tabIdleText
              }}
              className="relative min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>المايسترو</span>
              {directorReport.schedule.hasUnreadNotification && (
                <span
                  aria-label="خطة جديدة جاهزة"
                  className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full"
                  style={{ backgroundColor: themeTokens.warning }}
                />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setAssistantSection('intelligence')}
            style={{
              backgroundColor: assistantSection === 'intelligence' ? themeTokens.tabActiveBg : 'transparent',
              color: assistantSection === 'intelligence' ? themeTokens.tabActiveText : themeTokens.tabIdleText
            }}
            className="min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>عقل التجارة</span>
          </button>

          <button
            type="button"
            onClick={() => setAssistantSection('suggestions')}
            style={{
              backgroundColor: assistantSection === 'suggestions' ? themeTokens.tabActiveBg : 'transparent',
              color: assistantSection === 'suggestions' ? themeTokens.tabActiveText : themeTokens.tabIdleText
            }}
            className="min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>الاقتراحات</span>
          </button>
        </div>
      </div>

      {/* Scheduled Maestro Plan Notification Banner (day 24 first plan / day 30 monthly) */}
      {!publicStorefront &&
        assistantSection !== 'director' &&
        directorReport.schedule.hasUnreadNotification && (
          <div
            style={{
              backgroundColor: themeTokens.warningSoft,
              borderColor: themeTokens.cardBorder,
              color: themeTokens.textPrimary
            }}
            className="border-b px-3 sm:px-4 py-2 flex items-center justify-between gap-2 text-xs shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0 flex-1 font-bold">
              <Bell className="w-4 h-4 shrink-0" style={{ color: themeTokens.warning }} />
              <span className="truncate">
                {directorReport.schedule.nextPlanType === 'first_plan'
                  ? 'خطة المايسترو الأولى جاهزة (موعد يوم 24)'
                  : 'خطة المايسترو الشهرية جاهزة (موعد يوم 30)'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAssistantSection('director')}
              style={{
                backgroundColor: themeTokens.tabActiveBg,
                color: themeTokens.tabActiveText
              }}
              className="min-h-[32px] px-3 py-1 rounded-xl font-black text-[11px] shrink-0 whitespace-nowrap cursor-pointer"
            >
              عرض الخطة
            </button>
          </div>
        )}

      {/* Offline / Reconciliation compact bar */}
      {metricsError && (
        <div
          style={{
            backgroundColor: themeTokens.warningSoft,
            borderColor: themeTokens.cardBorder,
            color: themeTokens.warning
          }}
          className="border-b px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 text-[11px] shrink-0 min-w-0"
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span className="break-words min-w-0 font-semibold">{metricsError}</span>
          </div>
          <button
            type="button"
            onClick={loadSupabaseData}
            style={{ backgroundColor: themeTokens.cardBg, color: themeTokens.textPrimary, borderColor: themeTokens.cardBorder }}
            className="min-h-[30px] px-2.5 py-1 rounded-lg border font-bold hover:opacity-85 transition-opacity shrink-0 whitespace-nowrap cursor-pointer"
          >
            تحديث
          </button>
        </div>
      )}

      {!metricsError && reconciliation?.hasDifferences && !dismissReconciliation && (
        <div
          style={{
            backgroundColor: themeTokens.accentSoftBg,
            borderColor: themeTokens.cardBorder,
            color: themeTokens.textPrimary
          }}
          className="border-b px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 text-[11px] shrink-0 min-w-0"
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: themeTokens.accentBright }} />
            <span className="break-words min-w-0 font-semibold">{reconciliation.summaryAr}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissReconciliation(true)}
            className="p-1 rounded-lg hover:opacity-75 shrink-0 cursor-pointer"
            title="إخفاء"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Body */}
      {assistantSection === 'director' && !publicStorefront ? (
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 pt-4 pb-24 sm:px-5 sm:pt-5 sm:pb-24 lg:pb-8 max-w-6xl w-full min-w-0 mx-auto">
          <SalesDirectorPanel
            theme={activeTheme}
            report={directorReport}
            currencySymbol={currencySymbol || 'درهم'}
            onConfigChange={setDirectorConfig}
            onAcknowledgeNotification={handleAcknowledgeDirectorPlan}
          />
        </div>
      ) : assistantSection === 'intelligence' ? (
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 pt-4 pb-24 sm:px-5 sm:pt-5 sm:pb-24 lg:pb-8 max-w-6xl w-full min-w-0 mx-auto">
          <StoreIntelligenceHub
            theme={activeTheme}
            monthlyTargetOverride={themePrefs.monthlyTargetOverride}
            onUpdateMonthlyTarget={handleUpdateMonthlyTarget}
            onSelectAction={(actionText) => {
              setAssistantSection('chat');
              void handleSendQuestion(actionText);
            }}
          />
        </div>
      ) : assistantSection === 'suggestions' ? (
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 pt-4 pb-24 sm:px-5 sm:pt-5 sm:pb-24 lg:pb-8 max-w-6xl w-full min-w-0 mx-auto">
          <AgentSuggestionsPanel mode="full" />
        </div>
      ) : (
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 w-full max-w-full min-w-0 overflow-hidden">
        {/* Optional On-Demand Store Data Drawer (theme-harmonized, single-elevation flat design) */}
        {showStoreDataPanel && (
          <aside
            ref={dataPaneScrollRef}
            onScroll={onDataPaneScroll}
            style={{
              backgroundColor: themeTokens.headerBg,
              borderColor: themeTokens.cardBorder
            }}
            className="w-full min-w-0 lg:w-[340px] xl:w-[360px] max-h-[46vh] lg:max-h-none border-b lg:border-b-0 lg:border-l flex flex-col shrink-0 lg:min-h-0 overflow-y-auto px-4 py-3.5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 text-xs font-black min-w-0" style={{ color: themeTokens.textPrimary }}>
                <Database className="w-4 h-4 shrink-0" style={{ color: themeTokens.accentBright }} />
                <span className="truncate">
                  {metrics && !metrics.isOffline && !metrics.error
                    ? 'الأرقام المباشرة (سحابة)'
                    : 'معطيات المحل المحلية'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="flex items-center gap-1 text-[11px] font-bold"
                  style={{
                    color:
                      isOnline && metrics && !metrics.isOffline && !metrics.error
                        ? themeTokens.positive
                        : themeTokens.warning
                  }}
                >
                  {isOnline && metrics && !metrics.isOffline && !metrics.error ? (
                    <>
                      <Wifi className="w-3.5 h-3.5 shrink-0" />
                      <span>مباشر</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3.5 h-3.5 shrink-0" />
                      <span>أوفلاين</span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setShowStoreDataPanel(false)}
                  className="lg:hidden p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
                  style={{ color: themeTokens.textMuted }}
                  aria-label="إغلاق أرقام المحل"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Flat 2x2 KPI Grid with single-elevation borders */}
            <div
              style={{
                borderColor: themeTokens.cardBorder,
                backgroundColor: themeTokens.cardBg
              }}
              className="grid grid-cols-2 rounded-2xl border overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setActiveTableTab('products')}
                style={{
                  borderColor: themeTokens.cardBorder,
                  backgroundColor: activeTableTab === 'products' ? themeTokens.accentSoftBg : 'transparent'
                }}
                className="p-3 text-start border-b border-l transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1 mb-1" style={{ color: themeTokens.textMuted }}>
                  <span className="text-[11px] font-bold">المنتجات</span>
                  <Package className="w-3.5 h-3.5 shrink-0" style={{ color: themeTokens.accentBright }} />
                </div>
                <div className="text-base font-black tabular-nums" style={{ color: themeTokens.textPrimary }}>
                  {metrics && !metrics.isOffline && !metrics.error ? metrics.products.count : localTotals.productsCount}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTableTab('sales')}
                style={{
                  borderColor: themeTokens.cardBorder,
                  backgroundColor: activeTableTab === 'sales' ? themeTokens.accentSoftBg : 'transparent'
                }}
                className="p-3 text-start border-b transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1 mb-1" style={{ color: themeTokens.textMuted }}>
                  <span className="text-[11px] font-bold">المبيعات</span>
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" style={{ color: themeTokens.positive }} />
                </div>
                <div className="text-base font-black tabular-nums" style={{ color: themeTokens.textPrimary }}>
                  {(metrics && !metrics.isOffline && !metrics.error ? metrics.sales.totalRevenue : localTotals.totalRevenue)
                    .toFixed(2)
                    .replace(/\.00$/, '')}{' '}
                  <span className="text-[10px] font-bold" style={{ color: themeTokens.textMuted }}>
                    {currencySymbol || 'د.م'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTableTab('customers')}
                style={{
                  borderColor: themeTokens.cardBorder,
                  backgroundColor: activeTableTab === 'customers' ? themeTokens.accentSoftBg : 'transparent'
                }}
                className="p-3 text-start border-l transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1 mb-1" style={{ color: themeTokens.textMuted }}>
                  <span className="text-[11px] font-bold">الزبائن</span>
                  <Users className="w-3.5 h-3.5 shrink-0" style={{ color: themeTokens.secondaryAccent }} />
                </div>
                <div className="text-base font-black tabular-nums" style={{ color: themeTokens.textPrimary }}>
                  {metrics && !metrics.isOffline && !metrics.error ? metrics.customers.count : localTotals.customersCount}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTableTab('credits')}
                style={{
                  borderColor: themeTokens.cardBorder,
                  backgroundColor: activeTableTab === 'credits' ? themeTokens.accentSoftBg : 'transparent'
                }}
                className="p-3 text-start transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1 mb-1" style={{ color: themeTokens.textMuted }}>
                  <span className="text-[11px] font-bold">الكريدي</span>
                  <CreditCard className="w-3.5 h-3.5 shrink-0" style={{ color: themeTokens.warning }} />
                </div>
                <div className="text-base font-black tabular-nums" style={{ color: themeTokens.textPrimary }}>
                  {(metrics && !metrics.isOffline && !metrics.error ? metrics.credits.totalRemaining : localTotals.totalCredit)
                    .toFixed(2)
                    .replace(/\.00$/, '')}{' '}
                  <span className="text-[10px] font-bold" style={{ color: themeTokens.textMuted }}>
                    {currencySymbol || 'د.م'}
                  </span>
                </div>
              </button>
            </div>

            {/* Flat hairline-divided detail section */}
            <div className="space-y-2 text-xs">
              <div
                className="flex items-center justify-between gap-2 pb-2 border-b font-black text-[11px]"
                style={{ borderColor: themeTokens.cardBorder, color: themeTokens.textSecondary }}
              >
                <span>
                  {activeTableTab === 'overview' && 'ملخص قاعدة البيانات'}
                  {activeTableTab === 'products' && `المنتجات (${metrics?.products.count || localTotals.productsCount})`}
                  {activeTableTab === 'sales' && `المبيعات (${metrics?.sales.count || localTotals.ordersCount})`}
                  {activeTableTab === 'customers' && `الزبائن (${metrics?.customers.count || localTotals.customersCount})`}
                  {activeTableTab === 'credits' && `الكريدي (${metrics?.credits.count || 0})`}
                </span>
                {activeTableTab !== 'overview' && (
                  <button
                    type="button"
                    onClick={() => setActiveTableTab('overview')}
                    style={{ color: themeTokens.accentBright }}
                    className="hover:underline cursor-pointer"
                  >
                    ملخص
                  </button>
                )}
              </div>

              {isLoadingMetrics ? (
                <div className="py-6 flex items-center justify-center gap-2" style={{ color: themeTokens.textMuted }}>
                  <Loader2 className="w-4 h-4 animate-spin" style={{ color: themeTokens.accentBright }} />
                  <span>جاري التحديث...</span>
                </div>
              ) : activeTableTab === 'products' ? (
                (metrics?.products.items || []).length === 0 ? (
                  <EmptyStateCard icon={Package} title="اضغط تحديث للجلب السحابي" description="أرقامك المحلية جاهزة للمحادثة." />
                ) : (
                  <div className="divide-y" style={{ borderColor: themeTokens.cardBorder }}>
                    {(metrics?.products.items || []).slice(0, 8).map((p) => (
                      <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                        <span className="font-bold truncate" style={{ color: themeTokens.textPrimary }}>{p.name}</span>
                        <span className="font-black tabular-nums shrink-0" style={{ color: themeTokens.positive }}>
                          {p.price} {currencySymbol || 'د.م'}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="divide-y text-[12px]" style={{ borderColor: themeTokens.cardBorder }}>
                  <div className="py-2 flex items-center justify-between">
                    <span style={{ color: themeTokens.textMuted }}>المنتجات</span>
                    <span className="font-black tabular-nums">{metrics?.products.count ?? localTotals.productsCount}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span style={{ color: themeTokens.textMuted }}>الفواتير</span>
                    <span className="font-black tabular-nums">{metrics?.sales.count ?? localTotals.ordersCount}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span style={{ color: themeTokens.textMuted }}>المداخيل</span>
                    <span className="font-black tabular-nums" style={{ color: themeTokens.positive }}>
                      {(metrics?.sales.totalRevenue ?? localTotals.totalRevenue).toLocaleString('fr-MA', { maximumFractionDigits: 2 })}{' '}
                      {currencySymbol || 'د.م'}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span style={{ color: themeTokens.textMuted }}>الربح</span>
                    <span className="font-black tabular-nums" style={{ color: themeTokens.accentBright }}>
                      {(metrics?.sales.totalProfit ?? localTotals.totalProfit).toLocaleString('fr-MA', { maximumFractionDigits: 2 })}{' '}
                      {currencySymbol || 'د.م'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Primary Full-Height Chat Workspace */}
        <div
          style={{ backgroundColor: themeTokens.canvasBg }}
          className="flex-1 w-full min-w-0 flex flex-col min-h-0"
        >
          {/* Save Confirmation Banner */}
          {editConfirmationToast && (
            <div
              role="status"
              data-testid="assistant-save-confirmation-banner"
              style={{
                backgroundColor: themeTokens.accentSoftBg,
                borderColor: themeTokens.cardStrongBorder,
                color: themeTokens.accentBright
              }}
              className="px-4 py-2 border-b text-xs font-extrabold flex items-center justify-between gap-2 shrink-0"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="break-words">{editConfirmationToast}</span>
              </div>
              <button
                type="button"
                onClick={() => setEditConfirmationToast(null)}
                className="p-1 rounded-lg hover:opacity-75 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Chat Stream / Organized Command Hub */}
          <div
            ref={chatScrollRef}
            className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-4 sm:px-5 sm:py-5"
          >
            <div className="max-w-4xl mx-auto space-y-5">
              {isFreshConversation ? (
                /* Organized Welcome Command Hub */
                <div className="space-y-5 pt-1 pb-4">
                  {/* Hero Intro */}
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div
                      style={{
                        backgroundColor: themeTokens.accentSoftBg,
                        borderColor: themeTokens.cardStrongBorder,
                        color: themeTokens.accentBright
                      }}
                      className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0"
                    >
                      <Bot className="w-6 h-6" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-lg sm:text-xl font-black tracking-tight" style={{ color: themeTokens.textPrimary }}>
                        مركز قيادة المساعد الذكي
                      </h2>
                      <p className="text-xs sm:text-[13px] leading-relaxed" style={{ color: themeTokens.textSecondary }}>
                        ابحث وعدّل أي سلعة مباشرة من المحادثة، صوّر الباركود، أو راجع خطة المايسترو لتطوير الربح الشهري.
                      </p>
                    </div>
                  </div>

                  {/* Active Store Pending Shortcuts (only shown when count > 0) */}
                  {visibleControlShortcuts.length > 0 && (
                    <div
                      data-testid="assistant-active-shortcuts-grid"
                      style={{
                        backgroundColor: themeTokens.cardBg,
                        borderColor: themeTokens.cardBorder
                      }}
                      className="rounded-2xl border overflow-hidden"
                    >
                      <div
                        className="px-4 py-2.5 border-b text-[11px] font-black flex items-center gap-1.5"
                        style={{ borderColor: themeTokens.cardBorder, color: themeTokens.textMuted }}
                      >
                        <Flame className="w-3.5 h-3.5" style={{ color: themeTokens.warning }} />
                        <span>مهام تحتاج متابعة</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3">
                        {visibleControlShortcuts.map((item) => (
                          <button
                            key={item.tab}
                            type="button"
                            onClick={() => handleNavigateTab(item.tab)}
                            style={{
                              borderColor: themeTokens.cardBorder,
                              color: themeTokens.textPrimary
                            }}
                            className="min-h-[44px] px-4 py-2.5 border-b border-l text-xs font-bold flex items-center justify-between gap-2 text-start hover:opacity-80 transition-opacity cursor-pointer"
                          >
                            <span className="truncate">{item.label}</span>
                            {typeof item.count === 'number' && item.count > 0 && (
                              <span
                                className="tabular-nums font-black shrink-0 text-xs"
                                style={{ color: themeTokens.accentBright }}
                              >
                                {item.count}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Maestro Live Summary Strip (POS mode only) */}
                  {!publicStorefront && (
                    <div
                      style={{
                        backgroundColor: themeTokens.cardBg,
                        borderColor: themeTokens.cardStrongBorder
                      }}
                      className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Crown className="w-5 h-5 shrink-0" style={{ color: themeTokens.warning }} />
                          <div className="min-w-0">
                            <div className="text-sm font-black" style={{ color: themeTokens.textPrimary }}>
                              المايسترو — مدير المبيعات والربح
                            </div>
                            <div className="text-[11px] font-semibold flex items-center gap-1.5 mt-0.5" style={{ color: themeTokens.textMuted }}>
                              <Calendar className="w-3 h-3 shrink-0" />
                              <span>
                                {!directorReport.learning.isReady
                                  ? `في مرحلة التعلم (${directorReport.learning.distinctSalesDays}/${directorReport.config.minLearningDays} يوم) · ما كيزربش يعطي خطة`
                                  : directorReport.schedule.nextPlanType === 'first_plan'
                                  ? `أول خطة: يوم 24 (${directorReport.schedule.nextScheduledDateLabelAr})`
                                  : `الخطة الشهرية: يوم 30 (${directorReport.schedule.nextScheduledDateLabelAr})`}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setAssistantSection('director')}
                          style={{
                            backgroundColor: themeTokens.tabActiveBg,
                            color: themeTokens.tabActiveText
                          }}
                          className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                        >
                          <span>{directorReport.learning.isReady ? 'افتح خطة المايسترو' : 'متابعة التعلم'}</span>
                          <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180 shrink-0" />
                        </button>
                      </div>

                      <div
                        className="grid grid-cols-3 pt-3 border-t text-start"
                        style={{ borderColor: themeTokens.cardBorder }}
                      >
                        <div className="pe-2">
                          <div className="text-[10px] font-bold flex items-center gap-1" style={{ color: themeTokens.textMuted }}>
                            <Target className="w-3 h-3 shrink-0" />
                            <span>الهدف الشهري</span>
                          </div>
                          <div className="text-sm sm:text-base font-black tabular-nums mt-0.5">
                            {directorReport.goalTracking.monthlyProfitTarget.toLocaleString('fr-MA', { maximumFractionDigits: 0 })}{' '}
                            <span className="text-[10px] font-bold" style={{ color: themeTokens.textMuted }}>{currencySymbol || 'درهم'}</span>
                          </div>
                        </div>
                        <div className="px-2 border-s" style={{ borderColor: themeTokens.cardBorder }}>
                          <div className="text-[10px] font-bold" style={{ color: themeTokens.textMuted }}>
                            المعدل الفعلي
                          </div>
                          <div
                            className="text-sm sm:text-base font-black tabular-nums mt-0.5"
                            style={{
                              color:
                                directorReport.goalTracking.cumulativeAvgProfit >=
                                directorReport.goalTracking.monthlyProfitTarget
                                  ? themeTokens.positive
                                  : themeTokens.accentBright
                            }}
                          >
                            {directorReport.goalTracking.cumulativeAvgProfit.toLocaleString('fr-MA', { maximumFractionDigits: 0 })}{' '}
                            <span className="text-[10px] font-bold" style={{ color: themeTokens.textMuted }}>{currencySymbol || 'درهم'}</span>
                          </div>
                        </div>
                        <div className="ps-2 border-s" style={{ borderColor: themeTokens.cardBorder }}>
                          <div className="text-[10px] font-bold" style={{ color: themeTokens.textMuted }}>
                            {directorReport.goalTracking.cumulativeSurplusOrDeficit >= 0 ? 'فائض تراكمي' : 'عجز تراكمي'}
                          </div>
                          <div
                            className="text-sm sm:text-base font-black tabular-nums mt-0.5"
                            style={{
                              color:
                                directorReport.goalTracking.cumulativeSurplusOrDeficit >= 0
                                  ? themeTokens.positive
                                  : themeTokens.danger
                            }}
                          >
                            {directorReport.goalTracking.cumulativeSurplusOrDeficit >= 0 ? '+' : ''}
                            {directorReport.goalTracking.cumulativeSurplusOrDeficit.toLocaleString('fr-MA', { maximumFractionDigits: 0 })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Group 1: Product Data Quick Fixes */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-black" style={{ color: themeTokens.textSecondary }}>
                        إصلاح بيانات السلعة (تعديل مباشر)
                      </h3>
                      <span className="text-[11px] font-semibold" style={{ color: themeTokens.textMuted }}>
                        اختر لائحة لتعديلها
                      </span>
                    </div>

                    <div
                      data-testid="assistant-quick-prompts-bar"
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                    >
                      {quickFixActions.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void handleSendQuestion(item.prompt)}
                            disabled={isSendingChat}
                            style={{
                              backgroundColor: themeTokens.cardBg,
                              borderColor: themeTokens.cardBorder,
                              color: themeTokens.textPrimary
                            }}
                            className="min-h-[88px] p-3.5 rounded-2xl border text-start flex flex-col justify-between gap-2 transition-opacity hover:opacity-85 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2 w-full">
                              <Icon className="w-4 h-4 shrink-0" style={{ color: item.toneColor }} />
                              <span
                                className="text-lg font-black tabular-nums leading-none"
                                style={{ color: item.count > 0 ? item.toneColor : themeTokens.textMuted }}
                              >
                                {item.count}
                              </span>
                            </div>
                            <div>
                              <div className="text-xs font-black">{item.title}</div>
                              <div className="text-[10px] font-semibold mt-0.5" style={{ color: themeTokens.textMuted }}>
                                {item.subtitle}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Group 2: Smart Store Reports */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-black" style={{ color: themeTokens.textSecondary }}>
                      <FileBarChart2 className="w-3.5 h-3.5 shrink-0" style={{ color: themeTokens.accentBright }} />
                      <span>تقارير وأسئلة سريعة</span>
                    </div>

                    <div
                      style={{
                        backgroundColor: themeTokens.cardBg,
                        borderColor: themeTokens.cardBorder
                      }}
                      className="rounded-2xl border overflow-hidden grid grid-cols-1 sm:grid-cols-2"
                    >
                      {extraQuickPrompts.map((qp, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void handleSendQuestion(qp)}
                          disabled={isSendingChat}
                          style={{
                            borderColor: themeTokens.cardBorder,
                            color: themeTokens.textPrimary
                          }}
                          className={`min-h-[46px] px-4 py-3 text-xs font-bold flex items-center justify-between gap-3 text-start hover:opacity-80 transition-opacity cursor-pointer ${
                            idx < extraQuickPrompts.length - 1 ? 'border-b' : ''
                          } ${idx % 2 === 0 ? 'sm:border-l' : ''} ${
                            idx === extraQuickPrompts.length - 2 ? 'sm:border-b-0' : ''
                          }`}
                        >
                          <span className="leading-snug">{qp}</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 rtl:rotate-180 shrink-0"
                            style={{ color: themeTokens.textMuted }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* Active Conversation Stream */
                <div className="space-y-4">
                  {chatHistory.map((msg, idx) => {
                    const isUser = msg.role === 'user';
                    const hasProductCards = !isUser && Array.isArray(msg.productQueueIds) && msg.productQueueIds.length > 0;
                    return (
                      <div key={idx} className={`flex items-start gap-2.5 min-w-0 ${isUser ? 'flex-row-reverse' : ''}`}>
                        <div
                          style={{
                            backgroundColor: isUser ? themeTokens.cardSubtleBg : themeTokens.accentSoftBg,
                            borderColor: isUser ? themeTokens.cardBorder : themeTokens.cardStrongBorder,
                            color: isUser ? themeTokens.textPrimary : themeTokens.accentBright
                          }}
                          className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 text-[11px] font-black"
                        >
                          {isUser ? 'أنا' : <Bot className="w-4 h-4" />}
                        </div>

                        <div className={`${hasProductCards ? 'flex-1 max-w-2xl' : 'max-w-[88%] sm:max-w-[78%]'} min-w-0 space-y-2`}>
                          <div
                            style={
                              isUser
                                ? {
                                    backgroundColor: themeTokens.accent,
                                    color: themeTokens.accentTextOnFill
                                  }
                                : {
                                    backgroundColor: themeTokens.cardBg,
                                    color: themeTokens.textPrimary,
                                    borderColor: themeTokens.cardBorder
                                  }
                            }
                            className={`px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                              isUser ? 'rounded-tr-xs font-semibold' : 'rounded-tl-xs border'
                            }`}
                          >
                            {msg.text}
                          </div>

                          {/* Interactive Editable Product Card Queue right inside the chat reply */}
                          {hasProductCards && (
                            <AssistantProductEditCard
                              productQueueIds={msg.productQueueIds!}
                              highlightFields={msg.highlightFields}
                              criteriaLabelsAr={msg.criteriaLabelsAr}
                              themeTokens={themeTokens}
                              onEditConfirmed={(confirmationText) => {
                                showEditConfirmation(confirmationText);
                              }}
                            />
                          )}

                          {!isUser && msg.suggestedAction && !hasProductCards && (
                            <button
                              type="button"
                              onClick={() => handleNavigateTab(msg.suggestedAction!.tab, msg.suggestedAction!.label)}
                              style={{
                                backgroundColor: themeTokens.accentSoftBg,
                                borderColor: themeTokens.cardStrongBorder,
                                color: themeTokens.accentBright
                              }}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl border text-xs font-bold hover:opacity-85 transition-opacity cursor-pointer"
                            >
                              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180 shrink-0" />
                              <span>{msg.suggestedAction.label}</span>
                            </button>
                          )}

                          <div className="flex items-center gap-2.5 px-1 text-[10px]" style={{ color: themeTokens.textMuted }}>
                            {msg.timestamp && <span className="tabular-nums">{msg.timestamp}</span>}
                            {!isUser && msg.source === 'offline' && (
                              <span style={{ color: themeTokens.warning }} className="font-semibold">
                                · محلي
                              </span>
                            )}
                            {!isUser && (
                              <div className="flex items-center gap-2 ms-auto">
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(msg.text, idx)}
                                  className="p-1 rounded-lg hover:opacity-80 transition-opacity cursor-pointer"
                                  title="نسخ الرد"
                                  aria-label="نسخ الرد"
                                >
                                  {copiedIdx === idx ? (
                                    <Check className="w-3.5 h-3.5" style={{ color: themeTokens.positive }} />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleSpeak(msg.text, idx)}
                                  className="p-1 rounded-lg hover:opacity-80 transition-opacity cursor-pointer"
                                  title="قراءة صوتية"
                                  aria-label="قراءة صوتية"
                                >
                                  {speakingIdx === idx ? (
                                    <VolumeX className="w-3.5 h-3.5" style={{ color: themeTokens.accentBright }} />
                                  ) : (
                                    <Volume2 className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {isSendingChat && (
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    style={{
                      backgroundColor: themeTokens.accentSoftBg,
                      borderColor: themeTokens.cardStrongBorder,
                      color: themeTokens.accentBright
                    }}
                    className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
                  >
                    <Bot className="w-4 h-4" />
                  </div>
                  <div
                    style={{
                      backgroundColor: themeTokens.cardBg,
                      borderColor: themeTokens.cardBorder,
                      color: themeTokens.textSecondary
                    }}
                    className="px-3.5 py-2.5 rounded-2xl border text-xs flex items-center gap-2 min-w-0"
                  >
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: themeTokens.accentBright }} />
                    <span>جاري البحث فقاعدة البيانات...</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Expandable Extra Prompts Drawer (available mid-conversation) */}
          {!isFreshConversation && showMorePrompts && (
            <div
              style={{
                backgroundColor: themeTokens.headerBg,
                borderColor: themeTokens.cardBorder
              }}
              className="px-3 sm:px-5 py-2.5 border-t shrink-0"
            >
              <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {extraQuickPrompts.map((qp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void handleSendQuestion(qp)}
                    disabled={isSendingChat}
                    style={{
                      backgroundColor: themeTokens.cardBg,
                      borderColor: themeTokens.cardBorder,
                      color: themeTokens.textPrimary
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border text-[11px] font-bold text-start break-words hover:opacity-85 transition-opacity cursor-pointer"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mid-conversation Compact Quick Prompts Strip (hidden on fresh welcome hub to avoid clutter) */}
          {!isFreshConversation && (
            <div
              style={{
                backgroundColor: themeTokens.headerBg,
                borderColor: themeTokens.cardBorder
              }}
              data-testid="assistant-quick-prompts-bar"
              className="w-full max-w-full min-w-0 px-3 sm:px-5 py-1.5 border-t shrink-0"
            >
              <div className="max-w-4xl mx-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {primaryQuickPrompts.map((item, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => void handleSendQuestion(item.prompt)}
                    disabled={isSendingChat}
                    style={{
                      backgroundColor: themeTokens.cardBg,
                      borderColor: themeTokens.cardBorder,
                      color: themeTokens.textPrimary
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-xl border text-[11px] font-bold whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity cursor-pointer"
                  >
                    {item.shortLabel}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setShowMorePrompts((v) => !v)}
                  style={{
                    backgroundColor: showMorePrompts ? themeTokens.accentSoftBg : themeTokens.cardSubtleBg,
                    borderColor: showMorePrompts ? themeTokens.cardStrongBorder : themeTokens.cardBorder,
                    color: showMorePrompts ? themeTokens.accentBright : themeTokens.textSecondary
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-xl border text-[11px] font-black flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>أسئلة أخرى</span>
                  {showMorePrompts ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          {/* Chat Error Bar */}
          {chatError && (
            <div
              style={{
                backgroundColor: themeTokens.dangerSoft,
                borderColor: themeTokens.cardBorder,
                color: themeTokens.danger
              }}
              className="px-4 py-2 border-t flex items-center justify-between gap-2 text-xs min-w-0"
            >
              <span className="break-words min-w-0 font-semibold">{chatError}</span>
              <button
                type="button"
                onClick={() => handleSendQuestion()}
                className="font-black underline shrink-0 ms-2 whitespace-nowrap cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {/* Streamlined Bottom Composer */}
          <div
            style={{
              backgroundColor: themeTokens.headerBg,
              borderColor: themeTokens.cardBorder
            }}
            className="px-3 sm:px-5 py-2.5 pb-20 lg:pb-3.5 border-t shrink-0 min-w-0 w-full"
          >
            <div className="max-w-4xl mx-auto flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendQuestion();
                  }
                }}
                placeholder="سولني على أي سلعة، الربح، أو خطة المايسترو..."
                disabled={isSendingChat}
                style={{
                  backgroundColor: themeTokens.inputBg,
                  borderColor: themeTokens.cardBorder,
                  color: themeTokens.textPrimary
                }}
                className="flex-1 min-w-0 h-11 px-3.5 text-[13px] border rounded-xl focus:outline-hidden"
              />

              <button
                type="button"
                onClick={() => setShowSearchBarcodeScanner(true)}
                data-testid="assistant-search-barcode-scan-btn"
                style={{
                  backgroundColor: themeTokens.cardSubtleBg,
                  borderColor: themeTokens.cardStrongBorder,
                  color: themeTokens.accentBright
                }}
                className="h-11 min-w-[44px] px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-85 transition-opacity shrink-0 whitespace-nowrap cursor-pointer"
                title="سكان باركود سلعة بالكاميرا للبحث والتعديل"
                aria-label="سكان باركود"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">سكان</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSendQuestion()}
                disabled={isSendingChat || !chatInput.trim()}
                style={{
                  backgroundColor: themeTokens.accent,
                  color: themeTokens.accentTextOnFill
                }}
                className="h-11 px-4 rounded-xl disabled:opacity-45 text-xs font-black flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 shrink-0 whitespace-nowrap cursor-pointer"
                title="إرسال السؤال"
              >
                <span>سول</span>
                <Send className="w-3.5 h-3.5 rtl:rotate-180 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Camera Barcode Scanner Modal for Searching Any Product */}
      {showSearchBarcodeScanner && (
        <Suspense fallback={null}>
          <BarcodeScannerModal
            mode="field"
            title="صور باركود السلعة للتعديل"
            onClose={() => setShowSearchBarcodeScanner(false)}
            onScanned={(scannedCode) => handleBarcodeSearchScanned(scannedCode)}
          />
        </Suspense>
      )}
    </div>
  );
};
