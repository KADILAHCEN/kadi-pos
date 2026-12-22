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
  ArrowRight
} from 'lucide-react';
import {
  fetchLiveSupabaseStoreMetrics,
  buildSupabaseGeminiContext,
  SupabaseStoreMetrics
} from '../../utils/supabaseAssistantData';
import { speakAiText, stopAiSpeech, safeParseJsonResponse } from '../../utils/aiVoice';

export interface AiAssistantViewProps {
  onClose?: () => void;
  isModal?: boolean;
  className?: string;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  onClose,
  isModal = false,
  className = ''
}) => {
  // 1. Live Supabase Metrics State (100% Real Database Numbers)
  const [metrics, setMetrics] = useState<SupabaseStoreMetrics | null>(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState<boolean>(true);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  // 2. Interactive Gemini Chat State
  const [chatHistory, setChatHistory] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; timestamp?: string }>
  >([
    {
      role: 'assistant',
      text: 'مرحباً بك! أنا مساعدك الذكي الحقيقي لمتجر Kadi POS.\nأنا متصل مباشرة بقاعدة بيانات Supabase الخاصة بمتجرك (جداول: المنتجات products، المبيعات sales، الزبائن customers، والديون credits).\nاسألني أي سؤال حول أرباحك، مبيعاتك، مخزونك، أو ديون الزبائن وسأجيبك بأرقامك الحقيقية.',
      timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  // 3. Audio & Table inspector
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [activeTableTab, setActiveTableTab] = useState<'overview' | 'products' | 'sales' | 'customers' | 'credits'>('overview');

  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Fetch real data from Supabase
  const loadSupabaseData = async () => {
    setIsLoadingMetrics(true);
    setMetricsError(null);
    try {
      const data = await fetchLiveSupabaseStoreMetrics();
      setMetrics(data);
      if (data.isOffline) {
        setMetricsError('أنت الآن في وضع عدم الاتصال (أوفلاين). تعذر جلب البيانات الحديثة من Supabase.');
      } else if (data.error) {
        setMetricsError(data.error);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل الاتصال بقاعدة بيانات Supabase';
      setMetricsError(msg);
    } finally {
      setIsLoadingMetrics(false);
    }
  };

  useEffect(() => {
    void loadSupabaseData();
    const handleOnline = () => void loadSupabaseData();
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
      stopAiSpeech();
    };
  }, []);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatHistory, isSendingChat]);

  // Handle Send Question to Gemini API
  const handleSendQuestion = async (customPrompt?: string) => {
    const q = (customPrompt ?? chatInput).trim();
    if (!q || isSendingChat) return;
    if (!customPrompt) setChatInput('');

    const nowTime = new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' });
    const nextHistory = [...chatHistory, { role: 'user' as const, text: q, timestamp: nowTime }];
    setChatHistory(nextHistory);
    setIsSendingChat(true);
    setChatError(null);

    try {
      // Build real context from Supabase metrics
      const storeContext = metrics ? buildSupabaseGeminiContext(metrics) : { note: 'Supabase offline/loading' };

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          history: chatHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          storeSummary: storeContext,
          language: 'ar',
          mode: 'advisor'
        })
      });

      const parsed = await safeParseJsonResponse<{ reply?: string; error?: string }>(res);

      if (!res.ok || !parsed.data) {
        const replyText = 'ما كايناش بيانات كافية حالياً للإجابة، يرجى المحاولة لاحقاً أو التأكد من إدخال المبيعات والزبائن.';
        const updatedHistory = [
          ...nextHistory,
          {
            role: 'assistant' as const,
            text: replyText,
            timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })
          }
        ];
        setChatHistory(updatedHistory);
        return;
      }

      const replyText =
        (parsed.data.reply || '').trim() ||
        'لم أتمكن من الحصول على إجابة مفصلة من Gemini حالياً، يرجى المحاولة مرة أخرى.';

      const updatedHistory = [
        ...nextHistory,
        {
          role: 'assistant' as const,
          text: replyText,
          timestamp: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })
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
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'تعذر إرسال السؤال. تأكد من اتصال الإنترنت.';
      setChatError(errMsg);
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
    'شحال بعت وشحال الأرباح الصافية فالمتجر؟',
    'شنو السلعة اللي قربات تسالي فالمخزون؟',
    'شكون هما الزبائن اللي عندهم أكبر كريدي؟',
    'عطيني نصيحة تجارية لتحسين مدخول المحل اليوم'
  ];

  return (
    <div
      dir="rtl"
      className={`flex flex-col h-full min-h-[600px] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${className} ${
        isModal ? 'max-w-5xl mx-auto rounded-3xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800' : ''
      }`}
    >
      {/* Header Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-600 flex items-center justify-center text-white shadow-xs">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                المساعد الذكي (Kadi AI Assistant)
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>Gemini API + Supabase</span>
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>جداول: products · sales · customers · credits</span>
              {metrics?.lastSyncedAt && (
                <span className="text-[11px] text-slate-400">
                  (آخر تحديث: {new Date(metrics.lastSyncedAt).toLocaleTimeString('ar-MA')})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadSupabaseData}
            disabled={isLoadingMetrics}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
            title="تحديث البيانات الحية من جداول Supabase"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMetrics ? 'animate-spin text-emerald-500' : ''}`} />
            <span className="hidden sm:inline">تحديث الأرقام</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
              title="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Connection & Offline Status Alert */}
      {metricsError && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="truncate">{metricsError}</span>
          </div>
          <button
            type="button"
            onClick={loadSupabaseData}
            className="px-2.5 py-1 rounded-lg bg-amber-200/80 dark:bg-amber-900/60 font-bold hover:bg-amber-300 transition-colors shrink-0"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Main Content Body */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left/Main Column: 4 Real KPI Cards & Live Supabase Data View */}
        <div className="w-full lg:w-[48%] border-b lg:border-b-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col min-h-0 overflow-y-auto p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-emerald-500" />
              <span>الأرقام الحقيقية من Supabase</span>
            </h2>
            <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
              <Wifi className="w-3 h-3" />
              <span>مباشر بدون أرقام وهمية</span>
            </div>
          </div>

          {/* 4 Real Metric KPI Cards */}
          <div className="grid grid-cols-2 gap-3">
            {/* Card 1: Products */}
            <div
              onClick={() => setActiveTableTab('products')}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                activeTableTab === 'products'
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 mb-1.5">
                <span className="text-xs font-black">المنتجات (products)</span>
                <Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
                {isLoadingMetrics ? '...' : `${metrics?.products.count || 0}`}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 space-y-0.5">
                <div>قيمة السلعة: <span className="font-bold text-slate-700 dark:text-slate-200">{metrics?.products.totalCostValuation || 0} د.م</span></div>
                <div className="text-amber-600 dark:text-amber-400 font-semibold">
                  {metrics?.products.outOfStockCount || 0} نافذ · {metrics?.products.lowStockCount || 0} قليل
                </div>
              </div>
            </div>

            {/* Card 2: Sales */}
            <div
              onClick={() => setActiveTableTab('sales')}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                activeTableTab === 'sales'
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 mb-1.5">
                <span className="text-xs font-black">المبيعات (sales)</span>
                <TrendingUp className="w-4 h-4" />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
                {isLoadingMetrics ? '...' : `${metrics?.sales.totalRevenue || 0} د.م`}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 space-y-0.5">
                <div>الربح الصافي: <span className="font-bold text-emerald-600 dark:text-emerald-400">+{metrics?.sales.totalProfit || 0} د.م</span></div>
                <div>عدد الطلبيات: <span className="font-bold">{metrics?.sales.count || 0} بيعة</span></div>
              </div>
            </div>

            {/* Card 3: Customers */}
            <div
              onClick={() => setActiveTableTab('customers')}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                activeTableTab === 'customers'
                  ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/40 dark:bg-blue-950/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-300'
              }`}
            >
              <div className="flex items-center justify-between text-blue-600 dark:text-blue-400 mb-1.5">
                <span className="text-xs font-black">الزبائن (customers)</span>
                <Users className="w-4 h-4" />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
                {isLoadingMetrics ? '...' : `${metrics?.customers.count || 0}`}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 space-y-0.5">
                <div>كريدي الزبائن: <span className="font-bold text-amber-600">{metrics?.customers.totalBalance || 0} د.م</span></div>
                <div>تجاوز السقف: <span className="font-bold text-rose-500">{metrics?.customers.overLimitCount || 0}</span></div>
              </div>
            </div>

            {/* Card 4: Credits */}
            <div
              onClick={() => setActiveTableTab('credits')}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                activeTableTab === 'credits'
                  ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/40 dark:bg-amber-950/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-300'
              }`}
            >
              <div className="flex items-center justify-between text-amber-700 dark:text-amber-400 mb-1.5">
                <span className="text-xs font-black">الكريدي (credits)</span>
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
                {isLoadingMetrics ? '...' : `${metrics?.credits.totalRemaining || 0} د.م`}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 space-y-0.5">
                <div>المسترد: <span className="font-bold text-emerald-600">{metrics?.credits.totalPaid || 0} د.م</span></div>
                <div>متأخرات: <span className="font-bold text-rose-500">{metrics?.credits.overdueCount || 0}</span></div>
              </div>
            </div>
          </div>

          {/* Table Rows Inspector */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex-1 min-h-[220px] flex flex-col">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>
                {activeTableTab === 'overview' && 'معاينة عينات البيانات المسجلة'}
                {activeTableTab === 'products' && `سجلات جدول المنتجات (${metrics?.products.count || 0})`}
                {activeTableTab === 'sales' && `سجلات جدول المبيعات (${metrics?.sales.count || 0})`}
                {activeTableTab === 'customers' && `سجلات جدول الزبائن (${metrics?.customers.count || 0})`}
                {activeTableTab === 'credits' && `سجلات جدول الكريدي (${metrics?.credits.count || 0})`}
              </span>
              <button
                type="button"
                onClick={() => setActiveTableTab('overview')}
                className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                الكل
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 text-xs">
              {isLoadingMetrics ? (
                <div className="h-32 flex items-center justify-center text-slate-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                  <span>جاري قراءة البيانات الحية من Supabase...</span>
                </div>
              ) : activeTableTab === 'products' ? (
                metrics?.products.items.length === 0 ? (
                  <p className="text-slate-400 text-center py-6">جدول المنتجات فارغ حالياً.</p>
                ) : (
                  metrics?.products.items.map((p) => (
                    <div key={p.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                      <div className="font-bold truncate max-w-[200px]">{p.name}</div>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-slate-500">المخزون: {p.stock}</span>
                        <span className="font-bold text-emerald-600">{p.price} د.م</span>
                      </div>
                    </div>
                  ))
                )
              ) : activeTableTab === 'sales' ? (
                metrics?.sales.items.length === 0 ? (
                  <p className="text-slate-400 text-center py-6">جدول المبيعات فارغ. المبيعات تسجل تلقائياً.</p>
                ) : (
                  metrics?.sales.items.map((s) => (
                    <div key={s.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                      <div>
                        <div className="font-bold">{s.order_number} · {s.customer_name || 'زبون عادي'}</div>
                        <div className="text-[10px] text-slate-400">{s.created_at ? new Date(s.created_at).toLocaleTimeString('ar-MA') : ''}</div>
                      </div>
                      <div className="font-black text-emerald-600 tabular-nums">{s.total_amount} د.م</div>
                    </div>
                  ))
                )
              ) : activeTableTab === 'customers' ? (
                metrics?.customers.items.length === 0 ? (
                  <p className="text-slate-400 text-center py-6">جدول الزبائن فارغ.</p>
                ) : (
                  metrics?.customers.items.map((c) => (
                    <div key={c.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                      <div>
                        <div className="font-bold">{c.name}</div>
                        <div className="text-[10px] text-slate-400">{c.phone || 'بدون هاتف'}</div>
                      </div>
                      <div className="font-bold text-amber-600 tabular-nums">الكريدي: {c.balance} د.م</div>
                    </div>
                  ))
                )
              ) : activeTableTab === 'credits' ? (
                metrics?.credits.items.length === 0 ? (
                  <p className="text-slate-400 text-center py-6">جدول الكريدي فارغ.</p>
                ) : (
                  metrics?.credits.items.map((cr) => (
                    <div key={cr.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                      <div>
                        <div className="font-bold">{cr.customer_name}</div>
                        <div className="text-[10px] text-slate-400">الحالة: {cr.status || 'pending'}</div>
                      </div>
                      <div className="font-bold text-amber-700 dark:text-amber-400 tabular-nums">{cr.remaining_amount} د.م متبقية</div>
                    </div>
                  ))
                )
              ) : (
                <div className="space-y-2 text-slate-600 dark:text-slate-300">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                    <span>حالة المنتجات:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{metrics?.products.count || 0} منتج مسجل في Supabase</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                    <span>المداخيل المسجلة:</span>
                    <span className="font-bold text-emerald-600">{metrics?.sales.totalRevenue || 0} د.م</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                    <span>زبائن عليهم ديون:</span>
                    <span className="font-bold text-amber-600">{metrics?.customers.totalBalance || 0} د.م</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                    <span>إجمالي الكريدي المتبقي:</span>
                    <span className="font-bold text-amber-700 dark:text-amber-400">{metrics?.credits.totalRemaining || 0} د.م</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Gemini Chat Grounded in Live Data */}
        <div className="w-full lg:w-[52%] flex flex-col min-h-0 bg-white dark:bg-slate-900">
          {/* Chat Messages Stream */}
          <div ref={chatScrollRef} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
            {chatHistory.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div key={idx} className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}>
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                      isUser
                        ? 'bg-slate-900 dark:bg-slate-700 text-white'
                        : 'bg-emerald-600 text-white shadow-sm'
                    }`}
                  >
                    {isUser ? 'أنا' : <Bot className="w-4 h-4" />}
                  </div>

                  <div className={`max-w-[85%] space-y-1 ${isUser ? 'items-end' : ''}`}>
                    <div
                      className={`p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-emerald-600 text-white rounded-tr-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-tl-xs border border-slate-200/60 dark:border-slate-700/60'
                      }`}
                    >
                      {msg.text}
                    </div>

                    <div className="flex items-center gap-2 px-1 text-[10px] text-slate-400">
                      {msg.timestamp && <span>{msg.timestamp}</span>}
                      {!isUser && (
                        <div className="flex items-center gap-1.5 ms-auto">
                          <button
                            type="button"
                            onClick={() => handleCopyText(msg.text, idx)}
                            className="hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                            title="نسخ الرد"
                          >
                            {copiedIdx === idx ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSpeak(msg.text, idx)}
                            className="hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                            title="قراءة صوتية"
                          >
                            {speakingIdx === idx ? (
                              <VolumeX className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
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
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                  <span>جاري تحليل أرقامك الحقيقية عبر Gemini API...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompts Bar */}
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 flex items-center gap-1.5 overflow-x-auto shrink-0">
            {quickPrompts.map((qp, i) => (
              <button
                key={i}
                type="button"
                onClick={() => void handleSendQuestion(qp)}
                disabled={isSendingChat}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:border-emerald-500 dark:hover:border-emerald-500 whitespace-nowrap transition-colors shrink-0"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Chat Error Bar */}
          {chatError && (
            <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/50 border-t border-rose-200 dark:border-rose-800 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300">
              <span className="truncate">{chatError}</span>
              <button
                type="button"
                onClick={() => handleSendQuestion()}
                className="font-bold underline shrink-0 ms-2"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {/* Input & Send Strip */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 shrink-0">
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
              className="flex-1 h-10 px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
            />

            <button
              type="button"
              onClick={() => void handleSendQuestion()}
              disabled={isSendingChat || !chatInput.trim()}
              className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
              title="إرسال السؤال"
            >
              <span>سول</span>
              <Send className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
