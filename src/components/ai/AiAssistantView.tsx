import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Palette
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
import { loadFacebookPublishHistory } from '../../utils/facebookPublishUtils';
import {
  extractSearchQueryKeywords,
  formatLocalSearchProductsReply,
  parseOfflineProductQuery,
  searchProductsLocalFromKadiDB,
  type LocalToolReceipt
} from '../../utils/localSearchTools';
import { AgentSuggestionsPanel } from './AgentSuggestionsPanel';
import { StoreIntelligenceHub } from './StoreIntelligenceHub';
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
  const facebookPublishHistory = useMemo(
    () => loadFacebookPublishHistory(),
    [products, settings.facebookPageUrl]
  );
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
      facebookPublishHistory,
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
      facebookPublishHistory,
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
  };

  const [chatHistory, setChatHistory] = useState<ChatMessageItem[]>([
    {
      role: 'assistant',
      text: 'مرحباً بك! أنا المساعد الذكي الشامل (Kadi POS).\nعندي جميع صلاحيات البحث والقراءة في قاعدة البيانات كاملة (Supabase + التطبيق المحلي)، وما عنديش الصلاحيات التنفيذية: ما كنحذف، ما كنعدل، ما كنزيد، وما كننشر حتى حاجة بوحدي.\nسولني على أي معطى: المنتوجات اللي ثمن الشراء ديالها 0 أو خاوي، اللي ما عندهاش صورة أو باركود، المبيعات والمرتجعات، المخزون والصلاحية، الأقسام، الزبناء والكريدي، المصاريف والمستحقات، الموردين، طلبات الموقع، منشورات صفحة فيسبوك، ودن الحانوت، الضريبة CPU، الفروع، الشيفتات، أو الموظفين (بدون PIN).',
      timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
      source: 'offline',
      suggestedAction: { label: 'افتح الملخص الرئيسي', tab: 'home_summary' }
    }
  ]);

  // Compact, strictly sanitized local DB snapshot sent for server-side read-only tool searches.
  // Strips PINs/hashes/secrets and replaces inline base64 product images with a lightweight hasImage flag.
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
      facebookPublishHistory,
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
    facebookPublishHistory,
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

  const [assistantSection, setAssistantSection] = useState<'intelligence' | 'suggestions' | 'chat'>(() =>
    getSavedViewState<'intelligence' | 'suggestions' | 'chat'>('ai_assistant.section', 'intelligence')
  );
  useEffect(() => {
    setSavedViewState('ai_assistant.section', assistantSection);
  }, [assistantSection]);

  useEffect(() => {
    setSavedViewState('ai_assistant.activeTableTab', activeTableTab);
  }, [activeTableTab]);

  const { ref: dataPaneScrollRef, onScroll: onDataPaneScroll } = useScrollRestore(
    'ai_assistant:data_pane',
    activeTableTab
  );
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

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
    void loadSupabaseData();
    const handleOnline = () => {
      setIsOnline(true);
      void loadSupabaseData();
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

  const handleNavigateTab = (tab: string) => {
    setCurrentTab(tab as AppTabId);
    if (onClose) onClose();
  };

  const appendAssistantReply = (
    baseHistory: ChatMessageItem[],
    replyText: string,
    source: 'offline' | 'online',
    suggestedAction?: AssistantSuggestedAction,
    toolsUsed?: ChatToolReceipt[]
  ) => {
    const updatedHistory: ChatMessageItem[] = [
      ...baseHistory,
      {
        role: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
        source,
        suggestedAction,
        ...(toolsUsed && toolsUsed.length > 0 ? { toolsUsed } : {})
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

  // Handle Send Question — Offline-first across ALL app modules, with live AI fallback when online
  const handleSendQuestion = async (customPrompt?: string) => {
    const q = (customPrompt ?? chatInput).trim();
    if (!q || isSendingChat) return;
    if (!customPrompt) setChatInput('');

    const nowTime = new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' });
    const nextHistory = [...chatHistory, { role: 'user' as const, text: q, timestamp: nowTime }];
    setChatHistory(nextHistory);
    setChatError(null);

    const offlineAns = answerQuestionOfflineFromAppData(q, localSnapshot);

    // Always handle navigation, permission info, and strict read-only refusals locally immediately!
    if (
      (offlineAns.topic === 'navigate' && offlineAns.suggestedAction) ||
      offlineAns.topic === 'read_only_refusal' ||
      offlineAns.topic === 'permissions_info'
    ) {
      appendAssistantReply(nextHistory, offlineAns.reply, 'offline', offlineAns.suggestedAction);
      return;
    }

    const offlineNow =
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      Boolean(metrics?.isOffline);

    // Helper: execute real local IndexedDB `kadi_db` search tool offline (with fallback to offlineAns)
    const runOfflineLocalReply = async () => {
      const isProductSearchTopic =
        offlineAns.topic === 'product_filter_search' ||
        offlineAns.topic === 'product_filter_empty' ||
        offlineAns.topic === 'product_barcode' ||
        offlineAns.topic === 'barcode_not_found' ||
        offlineAns.topic === 'product_local_fallback_match' ||
        offlineAns.topic === 'not_found';

      if (isProductSearchTopic) {
        const parsedQuery = parseOfflineProductQuery(q);
        const args = parsedQuery.isExplicitFilter
          ? parsedQuery.args
          : { query: extractSearchQueryKeywords(q) || q };
        const dbResult = await searchProductsLocalFromKadiDB(
          localSnapshot.products,
          localSnapshot.categories,
          args,
          { defaultLimit: 50 }
        );
        const receipt: LocalToolReceipt = {
          tool: 'search_products',
          source: dbResult.source,
          total_scanned: dbResult.total_scanned,
          total_matched: dbResult.total_matched,
          args: dbResult.criteria_used
        };
        const formatted = formatLocalSearchProductsReply(dbResult, {
          currencySymbol: currencySymbol || 'د.م',
          maxDisplay: 25
        });
        appendAssistantReply(
          nextHistory,
          formatted,
          'offline',
          { label: 'افتح المخزون والمنتجات للتعديل يدوياً', tab: 'inventory' },
          [receipt]
        );
        return;
      }

      appendAssistantReply(
        nextHistory,
        offlineAns.reply,
        'offline',
        offlineAns.suggestedAction,
        offlineAns.toolsUsed
      );
    };

    // 1. Offline-first instant answer strictly from local database (`kadi_db`)
    if (offlineNow) {
      await runOfflineLocalReply();
      return;
    }

    setIsSendingChat(true);
    try {
      // Build full-app safe context combined with live Supabase metrics when available
      const fullAppContext = buildFullAppContextForAi(localSnapshot);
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

      appendAssistantReply(nextHistory, liveReply, 'online', offlineAns.suggestedAction, toolsUsed);
    } catch {
      // Network/server failed -> seamlessly answer from local app DB (`kadi_db`) offline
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

  const quickPrompts = [
    'جيب ليا السلعة اللي ما عندهاش ثمن الشراء',
    'جيب ليا المنتوجات اللي ما عندهاش صورة',
    'جيب ليا المنتوجات اللي ما عندهاش باركود',
    'جيب ليا السلعة اللي الكمية ديالها 0',
    'عطيني تقرير شامل على التطبيق كامل',
    'شنو هي منشورات صفحة فيسبوك؟',
    'شنو هي طلبات الموقع والمنشورات؟',
    'واش كاينين صور فشل رفعها؟',
    'شنو هما الأقسام المتكررة؟',
    'شنو خاصني نخلص: ضريبة، زكاة، ومستحقات؟',
    'شنو السلعة اللي قربات صلاحيتها؟',
    'شنو كيطلبو الزبائن فودن الحانوت؟',
    'فين مشات الفلوس؟ حسب ليا دورة الفلوس',
    'فين يدور الربح؟ شنو نشري دابا؟',
    'شنو هي السلعة الحابسة؟',
    'شكون هما الزبائن اللي عندهم أكبر كريدي؟',
    'شنو هي صلاحياتك؟'
  ];

  const controlShortcuts: Array<{ label: string; count?: number; tone: string; tab: AppTabId; prompt?: string }> = [
    {
      label: 'طلبات الموقع',
      count: remoteOrders.filter((o) => o.status === 'new').length,
      tone: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
      tab: 'remote_sales'
    },
    {
      label: 'صور إعادة الرفع',
      count: imageRetryQueue.length,
      tone: imageRetryQueue.length > 0
        ? 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
        : 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
      tab: 'scan_publish'
    },
    {
      label: 'أقسام متكررة',
      count: duplicateCategoryGroups.length,
      tone: duplicateCategoryGroups.length > 0
        ? 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
        : 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
      tab: 'inventory'
    },
    {
      label: 'ودن الحانوت',
      count: shopEarRequests.filter((r) => r.status === 'pending').length,
      tone: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800',
      tab: 'shop_ear'
    },
    {
      label: 'الضريبة CPU',
      count: cpuRecords.filter((r) => r.status === 'unpaid').length,
      tone: 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800',
      tab: 'cpu_tax'
    },
    {
      label: 'الفروع',
      count: branches.length,
      tone: 'text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
      tab: 'branch_stock'
    },
    {
      label: 'الإعدادات',
      tone: 'text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
      tab: 'settings'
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
        title="المساعد الذكي الشامل"
        subtitle={
          metrics?.lastSyncedAt
            ? `ستايل: ${activeTheme.nameAr} · قراءة فقط · آخر مزامنة: ${new Date(metrics.lastSyncedAt).toLocaleTimeString('ar-MA')}`
            : `ستايل: ${activeTheme.nameAr} · جمع المعطيات والقراءة فقط (بدون صلاحيات تنفيذية)`
        }
        subtitleTone={metricsError ? 'amber' : 'green'}
        isAr={true}
        bleed={false}
        onBack={onClose}
        backLabel={onClose ? 'إغلاق' : undefined}
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleOpenThemeSettings}
              style={{
                backgroundColor: themeTokens.accentSoftBg,
                borderColor: themeTokens.cardStrongBorder,
                color: themeTokens.accentBright
              }}
              className="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-opacity hover:opacity-85 shrink-0"
              title="تبديل ستايل المساعد الذكي من الإعدادات"
            >
              <Palette className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline whitespace-nowrap">{activeTheme.nameAr}</span>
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
              className="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-opacity hover:opacity-85 shrink-0"
              title="تحديث البيانات الحية من جداول Supabase"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingMetrics ? 'animate-spin' : ''}`} style={isLoadingMetrics ? { color: themeTokens.accentBright } : undefined} />
              <span className="hidden sm:inline">تحديث الأرقام</span>
            </button>
          </div>
        }
      />

      {/* Connection & Offline Status Alert */}
      {metricsError && (
        <div
          style={{
            backgroundColor: themeTokens.warningSoft,
            borderColor: themeTokens.cardBorder,
            color: themeTokens.warning
          }}
          className="border-b px-3 sm:px-4 py-2 flex items-center justify-between gap-2 text-[11px] sm:text-xs shrink-0 min-w-0"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span className="break-words sm:truncate min-w-0">{metricsError}</span>
          </div>
          <button
            type="button"
            onClick={loadSupabaseData}
            style={{ backgroundColor: themeTokens.cardBg, color: themeTokens.textPrimary }}
            className="px-2.5 py-1 rounded-lg font-bold hover:opacity-85 transition-opacity shrink-0 whitespace-nowrap"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Supabase Sync Reconciliation Banner */}
      {!metricsError && reconciliation?.hasDifferences && !dismissReconciliation && (
        <div className="bg-sky-50 dark:bg-sky-950/50 border-b border-sky-200 dark:border-sky-800 px-3 sm:px-4 py-2 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-sky-900 dark:text-sky-200 shrink-0 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <span className="break-words min-w-0">{reconciliation.summaryAr}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={loadSupabaseData}
              className="px-2 py-1 rounded-lg bg-sky-200/80 dark:bg-sky-900/70 font-bold hover:bg-sky-300 transition-colors whitespace-nowrap"
            >
              تحديث
            </button>
            <button
              type="button"
              onClick={() => setDismissReconciliation(true)}
              className="p-1 rounded-lg hover:bg-sky-200/60 dark:hover:bg-sky-900/60"
              title="إخفاء"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Full-App Command Control Strip */}
      <div
        style={{
          backgroundColor: themeTokens.headerBg,
          borderColor: themeTokens.cardBorder
        }}
        className="px-2 sm:px-4 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto overscroll-x-contain shrink-0 w-full min-w-0"
      >
        {controlShortcuts.map((item) => (
          <button
            key={item.tab}
            type="button"
            onClick={() => handleNavigateTab(item.tab)}
            style={{
              backgroundColor: themeTokens.cardSubtleBg,
              borderColor: themeTokens.cardBorder,
              color: themeTokens.textSecondary
            }}
            className="px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-opacity hover:opacity-85"
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span className="tabular-nums font-black" style={{ color: themeTokens.accentBright }}>
                {item.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Section Switcher: Store Intelligence vs Actionable Agent Suggestions vs Live Chat & Supabase Data */}
      <div
        style={{
          backgroundColor: themeTokens.headerBg,
          borderColor: themeTokens.cardBorder
        }}
        className="px-2 sm:px-4 py-2 border-b flex items-center gap-1.5 sm:gap-2 shrink-0 w-full min-w-0 overflow-x-auto overscroll-x-contain"
      >
        <button
          type="button"
          onClick={() => setAssistantSection('intelligence')}
          style={{
            backgroundColor: assistantSection === 'intelligence' ? themeTokens.tabActiveBg : themeTokens.tabIdleBg,
            color: assistantSection === 'intelligence' ? themeTokens.tabActiveText : themeTokens.tabIdleText
          }}
          className="min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 sm:gap-1.5 transition-colors shrink-0 whitespace-nowrap leading-tight shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>عقل التجارة (20 أداة)</span>
        </button>

        <button
          type="button"
          onClick={() => setAssistantSection('suggestions')}
          style={{
            backgroundColor: assistantSection === 'suggestions' ? themeTokens.tabActiveBg : themeTokens.tabIdleBg,
            color: assistantSection === 'suggestions' ? themeTokens.tabActiveText : themeTokens.tabIdleText
          }}
          className="min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 sm:gap-1.5 transition-colors shrink-0 whitespace-nowrap leading-tight shadow-xs"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>اقتراحات الوكيل السريعة</span>
        </button>

        <button
          type="button"
          onClick={() => setAssistantSection('chat')}
          style={{
            backgroundColor: assistantSection === 'chat' ? themeTokens.tabActiveBg : themeTokens.tabIdleBg,
            color: assistantSection === 'chat' ? themeTokens.tabActiveText : themeTokens.tabIdleText
          }}
          className="min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 sm:gap-1.5 transition-colors shrink-0 whitespace-nowrap leading-tight shadow-xs"
        >
          <Bot className="w-3.5 h-3.5 shrink-0" />
          <span>المحادثة والأرقام المباشرة</span>
        </button>
      </div>

      {/* Main Content Body */}
      {assistantSection === 'intelligence' ? (
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 pt-3 pb-24 sm:p-4 sm:pb-24 lg:pb-6 max-w-6xl w-full min-w-0 mx-auto">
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
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 pt-3 pb-24 sm:p-4 sm:pb-24 lg:pb-6 max-w-6xl w-full min-w-0 mx-auto">
          <AgentSuggestionsPanel mode="full" />
        </div>
      ) : (
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 w-full max-w-full min-w-0 overflow-y-auto overflow-x-hidden lg:overflow-hidden pb-24 lg:pb-0">
        {/* Left/Main Column: 4 Real KPI Cards & Live Supabase Data View */}
        <div
          ref={dataPaneScrollRef}
          onScroll={onDataPaneScroll}
          style={{ borderColor: themeTokens.cardBorder }}
          className="w-full min-w-0 lg:w-[48%] border-b lg:border-b-0 lg:border-l flex flex-col shrink-0 lg:shrink lg:min-h-0 lg:overflow-y-auto px-3 py-3 sm:p-4 space-y-3 sm:space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
            <h2 className="text-[11px] sm:text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5 min-w-0">
              <Database className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">
                {metrics && !metrics.isOffline && !metrics.error
                  ? 'الأرقام الحقيقية من Supabase'
                  : 'المعطيات المحلية (أوفلاين)'}
              </span>
            </h2>
            <div
              className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                isOnline && metrics && !metrics.isOffline && !metrics.error
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                  : 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40'
              }`}
            >
              {isOnline && metrics && !metrics.isOffline && !metrics.error ? (
                <>
                  <Wifi className="w-3 h-3 shrink-0" />
                  <span>مباشر · متزامن</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 shrink-0" />
                  <span>أوفلاين من التطبيق</span>
                </>
              )}
            </div>
          </div>

          {/* 4 Real Metric KPI Cards */}
          <div className="ai-two-col-grid sm:gap-3">
            {/* Card 1: Products */}
            <div
              onClick={() => setActiveTableTab('products')}
              className={`ai-card-contain p-2.5 sm:p-3.5 rounded-2xl border transition-all cursor-pointer ${
                activeTableTab === 'products'
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-slate-700 dark:text-slate-300 mb-1 sm:mb-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-black truncate">المنتجات (products)</span>
                <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </div>
              <div className="ai-fluid-number font-black text-slate-900 dark:text-white tabular-nums break-words">
                {metrics && !metrics.isOffline && !metrics.error ? metrics.products.count : localTotals.productsCount}
              </div>
              <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 space-y-0.5 break-words">
                <div>قيمة السلعة: <span className="font-bold text-slate-700 dark:text-slate-200">{(metrics && !metrics.isOffline && !metrics.error ? metrics.products.totalCostValuation : localTotals.totalCostValuation).toFixed(2).replace(/\.00$/, '')} {currencySymbol || 'د.م'}</span></div>
                <div className="text-amber-600 dark:text-amber-400 font-semibold">
                  {metrics && !metrics.isOffline && !metrics.error ? metrics.products.outOfStockCount : localTotals.outOfStockCount} نافذ · {metrics && !metrics.isOffline && !metrics.error ? metrics.products.lowStockCount : localTotals.lowStockCount} قليل
                </div>
              </div>
            </div>

            {/* Card 2: Sales */}
            <div
              onClick={() => setActiveTableTab('sales')}
              className={`ai-card-contain p-2.5 sm:p-3.5 rounded-2xl border transition-all cursor-pointer ${
                activeTableTab === 'sales'
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-emerald-600 dark:text-emerald-400 mb-1 sm:mb-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-black truncate">المبيعات (sales)</span>
                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              </div>
              <div className="ai-fluid-number font-black text-slate-900 dark:text-white tabular-nums break-words">
                {(metrics && !metrics.isOffline && !metrics.error ? metrics.sales.totalRevenue : localTotals.totalRevenue).toFixed(2).replace(/\.00$/, '')} {currencySymbol || 'د.م'}
              </div>
              <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 space-y-0.5 break-words">
                <div>الربح الصافي: <span className="font-bold text-emerald-600 dark:text-emerald-400">+{(metrics && !metrics.isOffline && !metrics.error ? metrics.sales.totalProfit : localTotals.totalProfit).toFixed(2).replace(/\.00$/, '')} {currencySymbol || 'د.م'}</span></div>
                <div>عدد الطلبيات: <span className="font-bold">{metrics && !metrics.isOffline && !metrics.error ? metrics.sales.count : localTotals.ordersCount} بيعة</span></div>
              </div>
            </div>

            {/* Card 3: Customers */}
            <div
              onClick={() => setActiveTableTab('customers')}
              className={`ai-card-contain p-2.5 sm:p-3.5 rounded-2xl border transition-all cursor-pointer ${
                activeTableTab === 'customers'
                  ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/40 dark:bg-blue-950/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-blue-600 dark:text-blue-400 mb-1 sm:mb-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-black truncate">الزبائن (customers)</span>
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              </div>
              <div className="ai-fluid-number font-black text-slate-900 dark:text-white tabular-nums break-words">
                {metrics && !metrics.isOffline && !metrics.error ? metrics.customers.count : localTotals.customersCount}
              </div>
              <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 space-y-0.5 break-words">
                <div>كريدي الزبائن: <span className="font-bold text-amber-600">{(metrics && !metrics.isOffline && !metrics.error ? metrics.customers.totalBalance : localTotals.totalCredit).toFixed(2).replace(/\.00$/, '')} {currencySymbol || 'د.م'}</span></div>
                <div>تجاوز السقف: <span className="font-bold text-rose-500">{metrics && !metrics.isOffline && !metrics.error ? metrics.customers.overLimitCount : customers.filter((c) => (c.creditLimit || 0) > 0 && (c.balance || 0) > (c.creditLimit || 0)).length}</span></div>
              </div>
            </div>

            {/* Card 4: Credits */}
            <div
              onClick={() => setActiveTableTab('credits')}
              className={`ai-card-contain p-2.5 sm:p-3.5 rounded-2xl border transition-all cursor-pointer ${
                activeTableTab === 'credits'
                  ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/40 dark:bg-amber-950/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-amber-700 dark:text-amber-400 mb-1 sm:mb-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-black truncate">الكريدي (credits)</span>
                <CreditCard className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              </div>
              <div className="ai-fluid-number font-black text-slate-900 dark:text-white tabular-nums break-words">
                {(metrics && !metrics.isOffline && !metrics.error ? metrics.credits.totalRemaining : localTotals.totalCredit).toFixed(2).replace(/\.00$/, '')} {currencySymbol || 'د.م'}
              </div>
              <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 space-y-0.5 break-words">
                <div>المسترد: <span className="font-bold text-emerald-600">{metrics?.credits.totalPaid || 0} {currencySymbol || 'د.م'}</span></div>
                <div>متأخرات: <span className="font-bold text-rose-500">{metrics?.credits.overdueCount || 0}</span></div>
              </div>
            </div>
          </div>

          {/* Table Rows Inspector */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2.5 sm:p-3.5 lg:flex-1 max-h-[260px] lg:max-h-none min-h-[160px] lg:min-h-[220px] flex flex-col min-w-0">
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300 min-w-0">
              <span className="truncate min-w-0">
                {activeTableTab === 'overview' && 'معاينة عينات البيانات المسجلة'}
                {activeTableTab === 'products' && `سجلات جدول المنتجات (${metrics?.products.count || 0})`}
                {activeTableTab === 'sales' && `سجلات جدول المبيعات (${metrics?.sales.count || 0})`}
                {activeTableTab === 'customers' && `سجلات جدول الزبائن (${metrics?.customers.count || 0})`}
                {activeTableTab === 'credits' && `سجلات جدول الكريدي (${metrics?.credits.count || 0})`}
              </span>
              <button
                type="button"
                onClick={() => setActiveTableTab('overview')}
                className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
              >
                الكل
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 text-xs min-w-0">
              {isLoadingMetrics ? (
                <div className="h-32 flex items-center justify-center text-slate-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                  <span>جاري قراءة البيانات الحية من Supabase...</span>
                </div>
              ) : activeTableTab === 'products' ? (
                metrics?.products.items.length === 0 ? (
                  <EmptyStateCard
                    icon={Package}
                    title="جدول المنتجات فارغ حالياً"
                    description="ستظهر المنتجات هنا فور توفرها."
                  />
                ) : (
                  metrics?.products.items.map((p) => (
                    <div key={p.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 min-w-0">
                      <div className="font-bold truncate min-w-0 flex-1">{p.name}</div>
                      <div className="flex items-center gap-2 sm:gap-3 tabular-nums shrink-0">
                        <span className="text-slate-500">المخزون: {p.stock}</span>
                        <span className="font-bold text-emerald-600">{p.price} د.م</span>
                      </div>
                    </div>
                  ))
                )
              ) : activeTableTab === 'sales' ? (
                metrics?.sales.items.length === 0 ? (
                  <EmptyStateCard
                    icon={TrendingUp}
                    title="جدول المبيعات فارغ"
                    description="المبيعات تسجل وتظهر هنا تلقائياً بعد عمليات البيع."
                  />
                ) : (
                  metrics?.sales.items.map((s) => (
                    <div key={s.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold truncate">{s.order_number} · {s.customer_name || 'زبون عادي'}</div>
                        <div className="text-[10px] text-slate-400">{s.created_at ? new Date(s.created_at).toLocaleTimeString('ar-MA') : ''}</div>
                      </div>
                      <div className="font-black text-emerald-600 tabular-nums shrink-0">{s.total_amount} د.م</div>
                    </div>
                  ))
                )
              ) : activeTableTab === 'customers' ? (
                metrics?.customers.items.length === 0 ? (
                  <EmptyStateCard
                    icon={Users}
                    title="جدول الزبائن فارغ"
                    description="أضف زبائنك لعرض بياناتهم هنا."
                  />
                ) : (
                  metrics?.customers.items.map((c) => (
                    <div key={c.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold truncate">{c.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{c.phone || 'بدون هاتف'}</div>
                      </div>
                      <div className="font-bold text-amber-600 tabular-nums shrink-0">الكريدي: {c.balance} د.م</div>
                    </div>
                  ))
                )
              ) : activeTableTab === 'credits' ? (
                metrics?.credits.items.length === 0 ? (
                  <EmptyStateCard
                    icon={CreditCard}
                    title="جدول الكريدي فارغ"
                    description="لا توجد ديون مسجلة حالياً."
                  />
                ) : (
                  metrics?.credits.items.map((cr) => (
                    <div key={cr.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold truncate">{cr.customer_name}</div>
                        <div className="text-[10px] text-slate-400 truncate">الحالة: {cr.status || 'pending'}</div>
                      </div>
                      <div className="font-bold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">{cr.remaining_amount} د.م متبقية</div>
                    </div>
                  ))
                )
              ) : (
                <div className="space-y-2 text-slate-600 dark:text-slate-300 min-w-0">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-2 min-w-0">
                    <span className="truncate">حالة المنتجات:</span>
                    <span className="font-bold text-slate-900 dark:text-white shrink-0">{metrics?.products.count || 0} منتج مسجل في Supabase</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-2 min-w-0">
                    <span className="truncate">المداخيل المسجلة:</span>
                    <span className="font-bold text-emerald-600 shrink-0">{metrics?.sales.totalRevenue || 0} د.م</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-2 min-w-0">
                    <span className="truncate">زبائن عليهم ديون:</span>
                    <span className="font-bold text-amber-600 shrink-0">{metrics?.customers.totalBalance || 0} د.م</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-2 min-w-0">
                    <span className="truncate">إجمالي الكريدي المتبقي:</span>
                    <span className="font-bold text-amber-700 dark:text-amber-400 shrink-0">{metrics?.credits.totalRemaining || 0} د.م</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Gemini Chat Grounded in Live Data */}
        <div
          style={{ backgroundColor: themeTokens.cardBg }}
          className="w-full min-w-0 lg:w-[52%] flex flex-col min-h-[380px] lg:min-h-0 flex-1"
        >
          {/* Chat Messages Stream */}
          <div ref={chatScrollRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-3 sm:p-4 space-y-3 sm:space-y-3.5">
            {chatHistory.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div key={idx} className={`flex items-start gap-2 sm:gap-2.5 min-w-0 ${isUser ? 'flex-row-reverse' : ''}`}>
                  <div
                    style={{
                      backgroundColor: isUser ? themeTokens.cardSubtleBg : themeTokens.accent,
                      color: isUser ? themeTokens.textPrimary : themeTokens.accentTextOnFill
                    }}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 text-[11px] sm:text-xs font-bold shadow-xs"
                  >
                    {isUser ? 'أنا' : <Bot className="w-4 h-4" />}
                  </div>

                  <div className={`max-w-[85%] min-w-0 space-y-1 ${isUser ? 'items-end' : ''}`}>
                    <div
                      style={
                        isUser
                          ? {
                              backgroundColor: themeTokens.accent,
                              color: themeTokens.accentTextOnFill
                            }
                          : {
                              backgroundColor: themeTokens.cardSubtleBg,
                              color: themeTokens.textPrimary,
                              borderColor: themeTokens.cardBorder
                            }
                      }
                      className={`p-2.5 sm:p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                        isUser ? 'rounded-tr-xs' : 'rounded-tl-xs border'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {!isUser && msg.toolsUsed && msg.toolsUsed.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 px-1 pt-0.5">
                        {msg.toolsUsed.map((tu, tidx) => (
                          <span
                            key={tidx}
                            style={{
                              backgroundColor: themeTokens.accentSoftBg,
                              borderColor: themeTokens.cardStrongBorder,
                              color: themeTokens.accentBright
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold tabular-nums"
                            title={tu.args && Object.keys(tu.args).length > 0 ? JSON.stringify(tu.args) : undefined}
                          >
                            <Database className="w-2.5 h-2.5 shrink-0" />
                            <span>{tu.tool}</span>
                            <span className="opacity-60">·</span>
                            <span>{tu.source}</span>
                            <span className="opacity-60">·</span>
                            <span>
                              {tu.total_matched}/{tu.total_scanned}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}

                    {!isUser && msg.suggestedAction && (
                      <button
                        type="button"
                        onClick={() => handleNavigateTab(msg.suggestedAction!.tab)}
                        style={{
                          backgroundColor: themeTokens.accentSoftBg,
                          borderColor: themeTokens.cardStrongBorder,
                          color: themeTokens.accentBright
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold hover:opacity-85 transition-opacity"
                      >
                        <ArrowRight className="w-3 h-3 rtl:rotate-180 shrink-0" />
                        <span>{msg.suggestedAction.label}</span>
                      </button>
                    )}

                    <div className="flex items-center gap-2 px-1 text-[10px]" style={{ color: themeTokens.textMuted }}>
                      {msg.timestamp && <span>{msg.timestamp}</span>}
                      {!isUser && msg.source === 'offline' && (
                        <span style={{ color: themeTokens.warning }} className="font-semibold">أوفلاين</span>
                      )}
                      {!isUser && (
                        <div className="flex items-center gap-1.5 ms-auto">
                          <button
                            type="button"
                            onClick={() => handleCopyText(msg.text, idx)}
                            className="hover:opacity-80 transition-opacity"
                            title="نسخ الرد"
                          >
                            {copiedIdx === idx ? <Check className="w-3 h-3" style={{ color: themeTokens.positive }} /> : <Copy className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSpeak(msg.text, idx)}
                            className="hover:opacity-80 transition-opacity"
                            title="قراءة صوتية"
                          >
                            {speakingIdx === idx ? (
                              <VolumeX className="w-3 h-3" style={{ color: themeTokens.accentBright }} />
                            ) : (
                              <Volume2 className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {isSendingChat && (
              <div className="flex items-start gap-2.5 min-w-0">
                <div
                  style={{ backgroundColor: themeTokens.accent, color: themeTokens.accentTextOnFill }}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0"
                >
                  <Bot className="w-4 h-4" />
                </div>
                <div
                  style={{
                    backgroundColor: themeTokens.cardSubtleBg,
                    borderColor: themeTokens.cardBorder,
                    color: themeTokens.textSecondary
                  }}
                  className="p-2.5 sm:p-3.5 rounded-2xl border text-xs flex items-center gap-2 min-w-0"
                >
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: themeTokens.accentBright }} />
                  <span>جاري تحليل معطيات المتجر...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompts Bar */}
          <div
            style={{
              backgroundColor: themeTokens.headerBg,
              borderColor: themeTokens.cardBorder
            }}
            className="w-full max-w-full min-w-0 px-2.5 sm:px-4 py-2 border-t flex items-center gap-1.5 overflow-x-auto overscroll-x-contain shrink-0"
          >
            {quickPrompts.map((qp, i) => (
              <button
                key={i}
                type="button"
                onClick={() => void handleSendQuestion(qp)}
                disabled={isSendingChat}
                style={{
                  backgroundColor: themeTokens.cardSubtleBg,
                  borderColor: themeTokens.cardBorder,
                  color: themeTokens.textSecondary
                }}
                className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-opacity hover:opacity-85 shrink-0"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Chat Error Bar */}
          {chatError && (
            <div className="px-2.5 sm:px-4 py-2 bg-rose-50 dark:bg-rose-950/50 border-t border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300 min-w-0">
              <span className="break-words min-w-0">{chatError}</span>
              <button
                type="button"
                onClick={() => handleSendQuestion()}
                className="font-bold underline shrink-0 ms-2 whitespace-nowrap"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {/* Input & Send Strip */}
          <div
            style={{
              backgroundColor: themeTokens.headerBg,
              borderColor: themeTokens.cardBorder
            }}
            className="px-3 py-2.5 sm:p-3 border-t flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0 w-full"
          >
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
              placeholder="اكتب سؤالك هنا (مثلاً: شحال المداخيل اليوم؟ شكون عليه الكريدي؟)..."
              disabled={isSendingChat}
              style={{
                backgroundColor: themeTokens.inputBg,
                borderColor: themeTokens.cardBorder,
                color: themeTokens.textPrimary
              }}
              className="flex-1 min-w-0 h-10 px-2.5 sm:px-3 text-xs border rounded-xl focus:outline-hidden"
            />

            <button
              type="button"
              onClick={() => void handleSendQuestion()}
              disabled={isSendingChat || !chatInput.trim()}
              style={{
                backgroundColor: themeTokens.accent,
                color: themeTokens.accentTextOnFill
              }}
              className="h-10 px-3 sm:px-4 rounded-xl disabled:opacity-50 text-xs font-bold flex items-center gap-1.5 transition-opacity hover:opacity-90 shadow-sm shrink-0"
              title="إرسال السؤال"
            >
              <span>سول</span>
              <Send className="w-3.5 h-3.5 rtl:rotate-180 shrink-0" />
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
