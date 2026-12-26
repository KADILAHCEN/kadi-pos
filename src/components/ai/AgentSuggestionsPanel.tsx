import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  EyeOff,
  Globe,
  HelpCircle,
  Landmark,
  MessageCircle,
  Package,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Undo2,
  X
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { ConfirmExecutionOverrides, useAgentSuggestions } from '../../hooks/useAgentSuggestions';
import {
  AGENT_DOMAIN_META,
  AgentSuggestion,
  AgentSuggestionDomain
} from '../../utils/agentSuggestionsEngine';
import {
  AGENT_ROLLOUT_META,
  AGENT_ROLLOUT_ORDER,
  AgentUndoRecord,
  FeedbackQuestionSpec,
  FeedbackQuickOption,
  SnoozeDurationKey,
  getRolloutTypeForAction
} from '../../utils/agentSuggestionsState';
import { EmptyStateCard } from '../ui/UnifiedLayout';

export interface AgentSuggestionsPanelProps {
  mode?: 'full' | 'compact';
  domainFilter?: AgentSuggestionDomain | 'all';
  maxCompactItems?: number;
  title?: string;
  onOpenAll?: () => void;
}

const DOMAIN_ORDER: Array<AgentSuggestionDomain | 'all'> = [
  'all',
  'inventory',
  'pricing',
  'customers',
  'website',
  'seasons',
  'finance'
];

function getDomainIcon(domain: AgentSuggestionDomain) {
  switch (domain) {
    case 'inventory':
      return Package;
    case 'pricing':
      return Tag;
    case 'customers':
      return MessageCircle;
    case 'website':
      return Globe;
    case 'seasons':
      return Calendar;
    case 'finance':
      return Landmark;
  }
}

function getSafetyNoticeText(s: AgentSuggestion): string {
  switch (s.safetyCategory) {
    case 'merge':
      return 'حماية الدمج: لن يُدمج أو يُحذف أي منتج تلقائياً إلا بعد مراجعتك وتأكيدك هنا.';
    case 'delete':
      return 'حماية الحذف: لا يوجد حذف تلقائي — المراجعة واجبة قبل التنفيذ.';
    case 'price':
      return 'حماية الثمن: لا يتغير أي سعر تلقائياً — راجع السعر الجديد والهامش ثم أكد.';
    case 'publish':
      return 'حماية النشر: لا يُنشر أو يُوقف أي منتج في الموقع تلقائياً إلا بموافقتك.';
    case 'money':
      return 'حماية الفلوس والضرائب: لا يُسجل أي أداء أو مصروف تلقائياً بدون تأكيدك.';
    case 'message':
      return 'حماية الرسائل: راجع نص الرسالة ورقم الهاتف وعدّلهما قبل فتح واتساب.';
    default:
      return 'ملخص المراجعة قبل التنفيذ: تأكد من الأرقام قبل تطبيق التعديل.';
  }
}

export const AgentSuggestionsPanel: React.FC<AgentSuggestionsPanelProps> = ({
  mode = 'full',
  domainFilter: initialDomain = 'all',
  maxCompactItems = 3,
  title,
  onOpenAll
}) => {
  const { currencySymbol, setCurrentTab } = usePos();
  const [selectedDomain, setSelectedDomain] = useState<AgentSuggestionDomain | 'all'>(
    initialDomain
  );
  const effectiveDomain = mode === 'compact' ? initialDomain : selectedDomain;

  const {
    suggestions,
    visibleAll,
    hiddenSuggestions,
    domainCounts,
    activeUndoHistory,
    rolloutTypes,
    pendingRolloutPromotions,
    learnedRules,
    pendingRuleProposals,
    executeSuggestion,
    undoAction,
    snooze,
    rejectSuggestionWithReason,
    submitCorrectionReason,
    getFeedbackQuestion,
    deleteRule,
    acceptRuleProposal,
    dismissRuleProposal,
    promoteTypeToReal,
    declineTypePromotion,
    revertTypeToTrial,
    restoreHidden,
    resetAllHidden
  } = useAgentSuggestions(effectiveDomain);

  const [compactExpanded, setCompactExpanded] = useState(false);
  const [whySuggestion, setWhySuggestion] = useState<AgentSuggestion | null>(null);
  const [confirmSuggestion, setConfirmSuggestion] = useState<AgentSuggestion | null>(null);
  const [snoozeMenuId, setSnoozeMenuId] = useState<string | null>(null);
  const [showHiddenDrawer, setShowHiddenDrawer] = useState(false);
  const [showLearnedRules, setShowLearnedRules] = useState(false);
  const [showRolloutStatus, setShowRolloutStatus] = useState(true);
  const [feedbackModal, setFeedbackModal] = useState<{
    trigger: 'reject' | 'correct';
    suggestion: AgentSuggestion;
    spec: FeedbackQuestionSpec;
    patternKey?: string;
  } | null>(null);
  const [otherNoteActive, setOtherNoteActive] = useState(false);
  const [otherNoteText, setOtherNoteText] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [toast, setToast] = useState<{
    ok: boolean;
    text: string;
    undoRecord?: AgentUndoRecord;
  } | null>(null);

  // Editable draft fields inside the pre-execution Confirmation Modal
  const [draftPrice, setDraftPrice] = useState<string>('');
  const [draftName, setDraftName] = useState<string>('');
  const [draftBarcode, setDraftBarcode] = useState<string>('');
  const [draftDescription, setDraftDescription] = useState<string>('');
  const [draftExpiryDate, setDraftExpiryDate] = useState<string>('');
  const [draftQty, setDraftQty] = useState<string>('');
  const [draftPhone, setDraftPhone] = useState<string>('');
  const [draftMessage, setDraftMessage] = useState<string>('');
  const [draftReorderMode, setDraftReorderMode] = useState<
    'whatsapp_po' | 'copy_po' | 'receive_stock'
  >('copy_po');
  const [draftShopEarMode, setDraftShopEarMode] = useState<
    'copy_po' | 'mark_arrived_restock'
  >('copy_po');
  const [draftUnpublishInstead, setDraftUnpublishInstead] = useState(false);

  const openConfirmModal = (s: AgentSuggestion) => {
    const p = s.payload;
    setDraftPrice(
      p.suggestedPrice !== undefined
        ? String(p.suggestedPrice)
        : p.zakatDue !== undefined
        ? String(p.zakatDue)
        : ''
    );
    setDraftName(String(p.suggestedName ?? p.currentName ?? ''));
    setDraftBarcode(String(p.suggestedBarcode ?? p.currentBarcode ?? ''));
    setDraftDescription(String(p.suggestedDescription ?? p.oldDescription ?? ''));
    setDraftExpiryDate(String(p.suggestedExpiryDate ?? p.oldExpiryDate ?? ''));
    setDraftQty(
      String(p.reorderQty ?? p.neededQty ?? p.quantity ?? p.prepQty ?? p.suggestedQty ?? 5)
    );
    setDraftPhone(String(p.phone ?? p.supplierPhone ?? ''));
    setDraftMessage(String(p.messageDraft ?? p.poMessage ?? ''));
    setDraftReorderMode('copy_po');
    setDraftShopEarMode('copy_po');
    setDraftUnpublishInstead(false);
    setSnoozeMenuId(null);
    setConfirmSuggestion(s);
  };

  const handleConfirmExecute = async () => {
    if (!confirmSuggestion || isExecuting) return;
    setIsExecuting(true);
    try {
      const overrides: ConfirmExecutionOverrides = {
        editedPrice: draftPrice ? Number(draftPrice) : undefined,
        editedName: draftName || undefined,
        editedBarcode: draftBarcode || undefined,
        editedDescription: draftDescription || undefined,
        editedExpiryDate: draftExpiryDate || undefined,
        editedQuantity: draftQty ? Number(draftQty) : undefined,
        editedPhone: draftPhone,
        editedMessage: draftMessage,
        reorderActionMode: draftReorderMode,
        shopEarActionMode: draftShopEarMode,
        unpublishInsteadOfRenew: draftUnpublishInstead
      };
      const res = await executeSuggestion(confirmSuggestion, overrides);
      const executedTarget = confirmSuggestion;
      setConfirmSuggestion(null);
      setToast({
        ok: res.success,
        text: res.message,
        undoRecord: res.undoRecord
      });

      if (res.success && res.wasCorrected && res.correctionPatternKey) {
        const spec = getFeedbackQuestion(executedTarget, 'correct');
        setOtherNoteActive(false);
        setOtherNoteText('');
        setFeedbackModal({
          trigger: 'correct',
          suggestion: executedTarget,
          spec,
          patternKey: res.correctionPatternKey
        });
      }
    } finally {
      setIsExecuting(false);
    }
  };

  const openRejectPrompt = (s: AgentSuggestion) => {
    setSnoozeMenuId(null);
    setOtherNoteActive(false);
    setOtherNoteText('');
    setFeedbackModal({
      trigger: 'reject',
      suggestion: s,
      spec: getFeedbackQuestion(s, 'reject')
    });
  };

  const handleFeedbackOptionClick = (opt: FeedbackQuickOption) => {
    if (!feedbackModal) return;
    if (opt.needsTextInput && !otherNoteActive) {
      setOtherNoteActive(true);
      setOtherNoteText('');
      return;
    }
    const note = opt.needsTextInput ? otherNoteText.trim() : undefined;

    if (feedbackModal.trigger === 'reject') {
      const res = rejectSuggestionWithReason(feedbackModal.suggestion, opt, note);
      setFeedbackModal(null);
      setOtherNoteActive(false);
      setOtherNoteText('');
      setToast({
        ok: true,
        text: res.deferred
          ? 'تم التأجيل مؤقتاً — سيرجع الاقتراح في وقته.'
          : `تم حفظ السبب كقاعدة: "${opt.label}" — لن يُقترح مجدداً بنفس السبب.`
      });
    } else if (feedbackModal.patternKey) {
      const res = submitCorrectionReason(
        feedbackModal.suggestion,
        feedbackModal.patternKey,
        opt,
        note
      );
      setFeedbackModal(null);
      setOtherNoteActive(false);
      setOtherNoteText('');
      if (res.triggeredProposal) {
        setToast({
          ok: true,
          text: 'لاحظت تكرار نفس التصحيح — يمكنك تحويله إلى قاعدة دائمة من البطاقة أعلى القائمة.'
        });
      }
    }
  };

  const handleUndo = async (undoId: string) => {
    const res = await undoAction(undoId);
    setToast({
      ok: res.success,
      text: res.message
    });
  };

  const displayedSuggestions = useMemo(() => {
    if (mode === 'full') return suggestions;
    if (compactExpanded) return suggestions;
    return suggestions.slice(0, maxCompactItems);
  }, [compactExpanded, maxCompactItems, mode, suggestions]);

  const latestUndo = activeUndoHistory[0];

  if (mode === 'compact' && suggestions.length === 0 && activeUndoHistory.length === 0 && !toast) {
    return null;
  }

  return (
    <div dir="rtl" className="w-full max-w-full min-w-0 space-y-2.5 sm:space-y-3">
      {/* Execution Feedback + Immediate Undo Banner */}
      {toast && (
        <div
          className={`p-2.5 sm:p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-bold min-w-0 ${
            toast.ok
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
            {toast.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
            )}
            <span className="break-words whitespace-normal min-w-0">{toast.text}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {toast.undoRecord && !toast.undoRecord.undoneAt && (
              <button
                type="button"
                onClick={() => void handleUndo(toast.undoRecord!.undoId)}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black flex items-center gap-1.5 hover:opacity-90 transition-opacity"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>تراجع</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Persistent Active Undo Strip (Latest reversible actions) */}
      {activeUndoHistory.length > 0 && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 sm:px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
          <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
            <RotateCcw className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5 sm:mt-0" />
            <span className="font-bold text-slate-800 dark:text-slate-200 break-words whitespace-normal min-w-0">
              آخر تنفيذ: {latestUndo.summaryAfter}
            </span>
            {activeUndoHistory.length > 1 && (
              <span className="text-[11px] text-slate-500 font-mono tabular-nums shrink-0">
                · +{activeUndoHistory.length - 1} قابل للتراجع
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleUndo(latestUndo.undoId)}
            className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-black flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>تراجع عن الأخير</span>
          </button>
        </div>
      )}

      {/* Header & Domain Filters */}
      {mode === 'full' ? (
        <div className="space-y-2.5 sm:space-y-3 w-full max-w-full min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-[13px] sm:text-sm font-black text-slate-900 dark:text-white leading-snug break-words">
                  {title || 'اقتراحات الوكيل القابلة للتنفيذ'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug break-words">
                  <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200">
                    {visibleAll.length}
                  </span>{' '}
                  اقتراح مبني على أرقامك الحقيقية · بلا تنفيذ تلقائي في الحذف والدمج والثمن والنشر والفلوس
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto shrink-0">
              {learnedRules.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowLearnedRules((prev) => !prev)}
                  className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-xs font-bold text-blue-800 dark:text-blue-200 flex items-center justify-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>القواعد المتعلمة ({learnedRules.length})</span>
                </button>
              )}
              {hiddenSuggestions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHiddenDrawer((prev) => !prev)}
                  className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
                >
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  <span>المؤجلة والمرفوضة ({hiddenSuggestions.length})</span>
                </button>
              )}
            </div>
          </div>

          {/* Domain Tabs: single horizontally scrollable row contained inside viewport */}
          <div className="w-full max-w-full min-w-0 overflow-x-auto overscroll-x-contain pb-1">
            <div className="flex items-center gap-1.5 w-max min-w-full">
              {DOMAIN_ORDER.map((dom) => {
                const isSelected = selectedDomain === dom;
                const label = dom === 'all' ? 'الكل' : AGENT_DOMAIN_META[dom].labelAr;
                const count = domainCounts[dom];
                return (
                  <button
                    key={dom}
                    type="button"
                    onClick={() => setSelectedDomain(dom)}
                    className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-black whitespace-nowrap border transition-colors flex items-center gap-1.5 shrink-0 ${
                      isSelected
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span>{label}</span>
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        isSelected ? 'opacity-90' : 'text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hidden/Snoozed Drawer */}
          {showHiddenDrawer && hiddenSuggestions.length > 0 && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3 sm:p-3.5 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs min-w-0">
                <span className="font-black text-slate-700 dark:text-slate-200 truncate">
                  الاقتراحات المؤجلة أو المرفوضة ({hiddenSuggestions.length})
                </span>
                <button
                  type="button"
                  onClick={resetAllHidden}
                  className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline shrink-0"
                >
                  استعادة الكل
                </button>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-48 overflow-y-auto">
                {hiddenSuggestions.map((hs) => (
                  <div
                    key={hs.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs min-w-0"
                  >
                    <span className="font-semibold text-slate-700 dark:text-slate-300 break-words min-w-0 flex-1">
                      {hs.whatTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => restoreHidden(hs.id)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0"
                    >
                      إظهار مجدداً
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Promotion Proposals (Trial -> Real) when a type succeeds enough times */}
          {pendingRolloutPromotions.length > 0 && (
            <div className="space-y-2 min-w-0">
              {pendingRolloutPromotions.map((entry) => {
                const meta = AGENT_ROLLOUT_META[entry.type];
                return (
                  <div
                    key={entry.type}
                    className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 space-y-2 min-w-0"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-[13px] font-black text-emerald-950 dark:text-emerald-100 break-words">
                          اقتراح الانتقال للحقيقي: {meta.labelAr}
                        </div>
                        <p className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5 break-words">
                          نجحت تجارب «{meta.labelAr}» (
                          <span className="font-mono tabular-nums font-bold">
                            {entry.succeededCount} نجح · {entry.rejectedCount} رُفض
                          </span>
                          ). هل تنقل هذا النوع من التجربة إلى الحقيقي؟ القرار لك.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => promoteTypeToReal(entry.type)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>نقل إلى الحقيقي</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => declineTypePromotion(entry.type)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold"
                      >
                        إبقاء في التجربة
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Repeated Correction -> Permanent Rule Proposals */}
          {pendingRuleProposals.length > 0 && (
            <div className="space-y-2 min-w-0">
              {pendingRuleProposals.map((prop) => (
                <div
                  key={prop.proposalId}
                  className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 space-y-2 min-w-0"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-[13px] font-black text-amber-950 dark:text-amber-100 break-words">
                        {prop.titleAr}
                      </div>
                      <p className="text-[11px] text-amber-900 dark:text-amber-200 mt-0.5 break-words">
                        {prop.descriptionAr}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        acceptRuleProposal(prop.proposalId);
                        setShowLearnedRules(true);
                        setToast({ ok: true, text: 'تم حفظ التعديل كقاعدة دائمة.' });
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>نعم، اجعلها قاعدة دائمة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissRuleProposal(prop.proposalId)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-bold"
                    >
                      لا، فقط الآن
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Learned Rules Section ("القواعد التي تعلمها مني") */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2 min-w-0">
            <button
              type="button"
              onClick={() => setShowLearnedRules((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-start min-w-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                  القواعد التي تعلمها مني
                </span>
                <span className="text-[11px] font-mono tabular-nums font-bold text-slate-500 shrink-0">
                  ({learnedRules.length})
                </span>
              </div>
              {showLearnedRules ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {(showLearnedRules || learnedRules.length > 0) && (
              <div
                className={
                  showLearnedRules ? 'space-y-2 pt-1 min-w-0' : 'hidden'
                }
              >
                {learnedRules.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                    عند رفض أو تصحيح أي اقتراح بسبب ثابت، يُسجّل هنا كقاعدة لا تتكرر، ويمكنك حذف أي قاعدة في أي وقت.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
                    {learnedRules.map((rule) => (
                      <div
                        key={rule.ruleId}
                        className="py-2 flex items-start justify-between gap-2 text-xs min-w-0"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="font-bold text-slate-900 dark:text-white break-words">
                            {rule.targetLabel}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 break-words">
                            <span className="font-bold text-blue-700 dark:text-blue-400">
                              {AGENT_ROLLOUT_META[rule.rolloutType]?.labelAr || rule.rolloutType}:
                            </span>{' '}
                            {rule.reasonLabel}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            deleteRule(rule.ruleId);
                            setToast({ ok: true, text: 'تم حذف القاعدة المتعلمة.' });
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-center gap-1 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Per-Type Gradual Rollout Status (Trial vs Real for all 7 types) */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setShowRolloutStatus((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-start min-w-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                  حالة كل نوع: تجربة أو حقيقي
                </span>
              </div>
              {showRolloutStatus ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {showRolloutStatus && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 min-w-0">
                {AGENT_ROLLOUT_ORDER.map((typeKey) => {
                  const st = rolloutTypes[typeKey];
                  const meta = AGENT_ROLLOUT_META[typeKey];
                  const isReal = st.mode === 'real';
                  return (
                    <div
                      key={typeKey}
                      className={`rounded-xl border p-2 space-y-1.5 min-w-0 flex flex-col justify-between ${
                        isReal
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                          : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 min-w-0">
                        <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {meta.labelAr}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${
                            isReal
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200'
                          }`}
                        >
                          {isReal ? 'حقيقي' : 'تجربة'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 flex items-center justify-between gap-1">
                        <span>نجح: {st.succeededCount}</span>
                        <span>رُفض: {st.rejectedCount}</span>
                      </div>
                      {isReal ? (
                        <button
                          type="button"
                          onClick={() => revertTypeToTrial(typeKey)}
                          className="w-full min-h-[28px] px-1.5 py-0.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          إرجاع للتجربة
                        </button>
                      ) : st.succeededCount >= 3 && st.succeededCount > st.rejectedCount ? (
                        <button
                          type="button"
                          onClick={() => promoteTypeToReal(typeKey)}
                          className="w-full min-h-[28px] px-1.5 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black"
                        >
                          نقل للحقيقي
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Compact Contextual Header */
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Bot className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-xs font-black text-slate-900 dark:text-white truncate">
              {title ||
                (effectiveDomain === 'all'
                  ? 'اقتراحات الوكيل الجاهزة للتنفيذ'
                  : `اقتراحات الوكيل: ${AGENT_DOMAIN_META[effectiveDomain].labelAr}`)}
            </span>
            <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
              · {suggestions.length}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {suggestions.length > maxCompactItems && (
              <button
                type="button"
                onClick={() => setCompactExpanded((v) => !v)}
                className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1"
              >
                {compactExpanded ? (
                  <>
                    <span>طيّ</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>عرض الكل ({suggestions.length})</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => (onOpenAll ? onOpenAll() : setCurrentTab('ai_assistant'))}
              className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              لوحة الوكيل الكاملة
            </button>
          </div>
        </div>
      )}

      {/* Suggestions Feed */}
      {displayedSuggestions.length === 0 ? (
        mode === 'full' ? (
          <EmptyStateCard
            icon={ShieldCheck}
            title="الوضع مضبوط — لا توجد اقتراحات معلقة في هذا القسم"
            description="الوكيل يراقب المخزون، الهوامش، الكريدي، الموقع، الذروة، والضرائب باستمرار وسيعرض أي فرصة أو تنبيه مع الأرقام الحقيقية هنا."
          />
        ) : null
      ) : (
        <div
          className={
            mode === 'compact'
              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 w-full min-w-0'
              : 'grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-3.5 w-full min-w-0'
          }
        >
          {displayedSuggestions.map((s) => {
            const DomIcon = getDomainIcon(s.domain);
            const domainMeta = AGENT_DOMAIN_META[s.domain];
            const rType = getRolloutTypeForAction(s.actionType, s.payload);
            const rState = rolloutTypes[rType];
            const rMeta = AGENT_ROLLOUT_META[rType];
            const confidenceClass =
              s.confidence.level === 'high'
                ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                : s.confidence.level === 'medium'
                ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
                : 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';

            return (
              <article
                key={s.id}
                className="w-full min-w-0 max-w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 flex flex-col justify-between gap-2.5 sm:gap-3"
              >
                <div className="space-y-2 sm:space-y-2.5 min-w-0">
                  {/* Top meta line: Domain + Rollout Status + Confidence */}
                  <div className="flex items-center justify-between gap-1.5 text-[11px] min-w-0">
                    <div className="flex items-center gap-1 sm:gap-1.5 font-bold text-slate-500 dark:text-slate-400 min-w-0 flex-1">
                      <DomIcon className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300 shrink-0" />
                      <span className="truncate">{domainMeta.labelAr}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`shrink-0 font-bold ${
                          rState?.mode === 'real'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {rMeta.labelAr} ({rState?.mode === 'real' ? 'حقيقي' : 'تجربة'})
                      </span>
                    </div>
                    <span
                      className={`px-1.5 sm:px-2 py-0.5 rounded-md border font-bold text-[10px] sm:text-[11px] font-mono tabular-nums shrink-0 ${confidenceClass}`}
                    >
                      {s.confidence.label}
                    </span>
                  </div>

                  {/* شنو (What) */}
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500 mb-0.5">
                      شنو:
                    </div>
                    <h3 className="text-[13px] sm:text-sm font-black text-slate-900 dark:text-white leading-snug break-words">
                      {s.whatTitle}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed break-words">
                      {s.whatDetail}
                    </p>
                  </div>

                  {/* علاش بالأرقام + شنو غادي تربح */}
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-2 sm:p-2.5 space-y-1.5 text-[11px] sm:text-xs min-w-0">
                    <div className="break-words [overflow-wrap:anywhere]">
                      <span className="font-black text-slate-700 dark:text-slate-200">
                        علاش بالأرقام:{' '}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300 font-mono tabular-nums break-words [overflow-wrap:anywhere]">
                        {s.whySummary}
                      </span>
                    </div>
                    <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/70 break-words">
                      <span className="font-black text-emerald-700 dark:text-emerald-400">
                        شنو غادي تربح:{' '}
                      </span>
                      <span className="font-bold text-emerald-800 dark:text-emerald-300">
                        {s.expectedGainText}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4 Action Buttons: نفذ / أجل / رفض / علاش؟ — single full-width row on mobile */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-4 gap-1 w-full sm:flex sm:flex-wrap sm:items-center sm:gap-1.5 relative">
                  <button
                    type="button"
                    onClick={() => openConfirmModal(s)}
                    className="min-h-[42px] sm:min-h-[40px] w-full sm:w-auto px-1 sm:px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 shrink-0" />
                    <span>نفذ</span>
                  </button>

                  {/* أجل (Snooze) */}
                  <div className="relative w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setSnoozeMenuId((cur) => (cur === s.id ? null : s.id))}
                      className="min-h-[42px] sm:min-h-[40px] w-full sm:w-auto px-1 sm:px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>أجل</span>
                    </button>
                    {snoozeMenuId === s.id && (
                      <div className="absolute bottom-full mb-1.5 start-0 z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-1.5 flex flex-col min-w-[130px] text-xs">
                        {(
                          [
                            { key: '24h', label: 'تأجيل 24 ساعة' },
                            { key: '3d', label: 'تأجيل 3 أيام' },
                            { key: '7d', label: 'تأجيل أسبوع' }
                          ] as Array<{ key: SnoozeDurationKey; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              snooze(s.id, opt.key);
                              setSnoozeMenuId(null);
                            }}
                            className="text-start px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* رفض (Dismiss with 1-question learning prompt) */}
                  <button
                    type="button"
                    onClick={() => openRejectPrompt(s)}
                    className="min-h-[42px] sm:min-h-[40px] w-full sm:w-auto px-1 sm:px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-300 text-slate-600 dark:text-slate-300 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                  >
                    <X className="w-3.5 h-3.5 shrink-0" />
                    <span>رفض</span>
                  </button>

                  {/* علاش؟ (Why breakdown) */}
                  <button
                    type="button"
                    onClick={() => setWhySuggestion(s)}
                    className="min-h-[42px] sm:min-h-[40px] w-full sm:w-auto px-1 sm:px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:ms-auto whitespace-nowrap transition-colors"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>علاش؟</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal 1: "علاش؟" Numeric & Formula Breakdown */}
      {whySuggestion && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
          onClick={() => setWhySuggestion(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 sm:px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                  علاش هاد الاقتراح؟ (التفاصيل بالأرقام)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWhySuggestion(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
              <div className="font-black text-[13px] sm:text-sm text-slate-900 dark:text-white break-words">
                {whySuggestion.whatTitle}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                {whySuggestion.whyMetrics.map((m, i) => (
                  <div key={i} className="px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                    <span className="text-slate-500 dark:text-slate-400 font-semibold break-words">
                      {m.label}
                    </span>
                    <span className="font-black text-slate-900 dark:text-white font-mono tabular-nums text-end break-words [overflow-wrap:anywhere]">
                      {m.value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-1">
                <div className="font-black text-blue-900 dark:text-blue-300">طريقة الحساب:</div>
                <div className="text-blue-800 dark:text-blue-200 leading-relaxed">
                  {whySuggestion.whyFormula}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 space-y-1">
                <div className="font-black text-slate-800 dark:text-slate-200">
                  درجة الثقة: {whySuggestion.confidence.label}
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  الأساس: {whySuggestion.confidence.basis}
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setWhySuggestion(null)}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = whySuggestion;
                  setWhySuggestion(null);
                  openConfirmModal(target);
                }}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>الانتقال للمراجعة والتنفيذ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Pre-Execution Summary, Review & Confirmation (ZERO AUTO-EXECUTION) */}
      {confirmSuggestion && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
          onClick={() => !isExecuting && setConfirmSuggestion(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 sm:px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                  ملخص قبل التنفيذ — المراجعة والتأكيد
                </h3>
              </div>
              <button
                type="button"
                disabled={isExecuting}
                onClick={() => setConfirmSuggestion(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 space-y-3 sm:space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              {/* Guardrail Warning */}
              <div className="p-2.5 sm:p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-bold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span className="break-words">{getSafetyNoticeText(confirmSuggestion)}</span>
              </div>

              <div className="min-w-0">
                <div className="font-black text-[13px] sm:text-sm text-slate-900 dark:text-white break-words">
                  {confirmSuggestion.whatTitle}
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-1 break-words">
                  {confirmSuggestion.whatDetail}
                </p>
              </div>

              {/* Action-Specific Pre-Execution Summary & Review Inputs */}
              {confirmSuggestion.actionType === 'merge_duplicate_products' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-2.5 sm:p-3 space-y-2 min-w-0">
                  <div className="font-black text-slate-800 dark:text-slate-200">
                    قبل الدمج ← بعد الدمج:
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] min-w-0">
                    <div className="p-2 sm:p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 min-w-0">
                      <div className="font-bold text-slate-500">تُحفظ وتُحدّث:</div>
                      <div className="font-black text-slate-900 dark:text-white mt-0.5 break-words">
                        {String(confirmSuggestion.payload.keepName)}
                      </div>
                    </div>
                    <div className="p-2 sm:p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 min-w-0">
                      <div className="font-bold text-rose-700 dark:text-rose-400">
                        تُدمج وتُحذف (قابل للتراجع):
                      </div>
                      <div className="font-black text-slate-900 dark:text-white mt-0.5 break-words">
                        {String(confirmSuggestion.payload.dropName)}
                      </div>
                    </div>
                  </div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums break-words">
                    المخزون الموحد النهائي: {String(confirmSuggestion.payload.combinedStock)} وحدة ·
                    الباركود: {String(confirmSuggestion.payload.keepBarcode || '—')}
                  </div>
                </div>
              )}

              {confirmSuggestion.actionType === 'merge_duplicate_categories' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-2.5 sm:p-3 space-y-2 min-w-0">
                  <div className="font-black text-slate-800 dark:text-slate-200">
                    معاينة دمج الأقسام:
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] min-w-0">
                    <div className="p-2 sm:p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 min-w-0">
                      <div className="font-bold text-emerald-700 dark:text-emerald-400">القسم الرئيسي (يبقى):</div>
                      <div className="font-black text-slate-900 dark:text-white mt-0.5 break-words">
                        {String(confirmSuggestion.payload.keepName)}
                      </div>
                    </div>
                    <div className="p-2 sm:p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 min-w-0">
                      <div className="font-bold text-amber-700 dark:text-amber-400">
                        تُدمج وتُزال (قابل للتراجع):
                      </div>
                      <div className="font-black text-slate-900 dark:text-white mt-0.5 break-words">
                        {String(confirmSuggestion.payload.sourceNames)}
                      </div>
                    </div>
                  </div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums break-words">
                    المنتجات المنقولة: {String(confirmSuggestion.payload.movedCount)} ·
                    المجموع النهائي: {String(confirmSuggestion.payload.totalProducts)} منتج
                  </div>
                </div>
              )}

              {confirmSuggestion.actionType === 'fix_missing_product_data' && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      اسم المنتج
                    </label>
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      الكود بار المقترح
                    </label>
                    <input
                      type="text"
                      value={draftBarcode}
                      onChange={(e) => setDraftBarcode(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {(confirmSuggestion.actionType === 'apply_clearance_discount' ||
                confirmSuggestion.actionType === 'adjust_product_price' ||
                confirmSuggestion.actionType === 'fix_overhead_loss_price' ||
                confirmSuggestion.actionType === 'post_season_clearance' ||
                (confirmSuggestion.actionType === 'peak_hour_prep_or_quiet_promo' &&
                  confirmSuggestion.payload.mode === 'quiet_promo')) && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                      <div className="text-slate-500">الثمن الحالي</div>
                      <div className="text-base font-black font-mono tabular-nums text-slate-900 dark:text-white">
                        {String(confirmSuggestion.payload.oldPrice)} {currencySymbol}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                      <div className="text-slate-500">ثمن الشراء</div>
                      <div className="text-base font-black font-mono tabular-nums text-slate-900 dark:text-white">
                        {String(confirmSuggestion.payload.costPrice ?? '—')} {currencySymbol}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      ثمن البيع الجديد ({currencySymbol}) — يمكنك تعديله قبل الحفظ
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0.5"
                      value={draftPrice}
                      onChange={(e) => setDraftPrice(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-base font-mono font-black text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {confirmSuggestion.actionType === 'transfer_branch_stock' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-slate-500">من فرع</div>
                      <div className="font-black text-slate-900 dark:text-white">
                        {String(confirmSuggestion.payload.fromBranchName)} (
                        {String(confirmSuggestion.payload.sourceAvailable)})
                      </div>
                    </div>
                    <ArrowLeftRight className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <div className="text-slate-500">إلى فرع</div>
                      <div className="font-black text-slate-900 dark:text-white">
                        {String(confirmSuggestion.payload.toBranchName)} (
                        {String(confirmSuggestion.payload.destBefore)})
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      كمية التحويل
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={Number(confirmSuggestion.payload.sourceAvailable) || 999}
                      value={draftQty}
                      onChange={(e) => setDraftQty(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-base font-mono font-black text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {(confirmSuggestion.actionType === 'create_supplier_reorder' ||
                confirmSuggestion.actionType === 'seasonal_prestock_plan' ||
                (confirmSuggestion.actionType === 'peak_hour_prep_or_quiet_promo' &&
                  confirmSuggestion.payload.mode === 'peak_prep')) && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      طريقة التنفيذ
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'copy_po', label: 'نسخ طلب المورد' },
                          { id: 'whatsapp_po', label: 'إرسال عبر واتساب' },
                          { id: 'receive_stock', label: 'أدخلتها للمخزون (+)' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDraftReorderMode(opt.id)}
                          className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-black transition-colors ${
                            draftReorderMode === opt.id
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      الكمية المطلوبة
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={draftQty}
                      onChange={(e) => setDraftQty(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-black text-slate-900 dark:text-white"
                    />
                  </div>
                  {draftReorderMode !== 'receive_stock' && (
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        نص طلب المورد (قابل للتعديل)
                      </label>
                      <textarea
                        rows={3}
                        value={draftMessage}
                        onChange={(e) => setDraftMessage(e.target.value)}
                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>
              )}

              {(confirmSuggestion.actionType === 'send_credit_whatsapp' ||
                confirmSuggestion.actionType === 'send_winback_whatsapp') && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      رقم هاتف الزبون
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={draftPhone}
                      onChange={(e) => setDraftPhone(e.target.value)}
                      placeholder="06..."
                      className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      راجع أو عدّل الرسالة قبل فتح واتساب
                    </label>
                    <textarea
                      rows={4}
                      value={draftMessage}
                      onChange={(e) => setDraftMessage(e.target.value)}
                      className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold leading-relaxed text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {confirmSuggestion.actionType === 'optimize_zero_conversion_listing' && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      الثمن على الموقع ({currencySymbol})
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={draftPrice}
                      onChange={(e) => setDraftPrice(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-black text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      الوصف التسويقي المقترح
                    </label>
                    <textarea
                      rows={3}
                      value={draftDescription}
                      onChange={(e) => setDraftDescription(e.target.value)}
                      className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {confirmSuggestion.actionType === 'renew_web_listing' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftUnpublishInstead(false)}
                      className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-black ${
                        !draftUnpublishInstead
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      تحديث الصلاحية وتجديد النشر
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftUnpublishInstead(true)}
                      className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-black ${
                        draftUnpublishInstead
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      إيقاف النشر في الموقع
                    </button>
                  </div>
                  {!draftUnpublishInstead && confirmSuggestion.payload.oldExpiryDate !== undefined && (
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        تاريخ الصلاحية الجديد للدفعة الحالية
                      </label>
                      <input
                        type="date"
                        value={draftExpiryDate}
                        onChange={(e) => setDraftExpiryDate(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>
              )}

              {confirmSuggestion.actionType === 'fulfill_shop_ear_demand' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftShopEarMode('copy_po')}
                      className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-black ${
                        draftShopEarMode === 'copy_po'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      نسخ لورقة الجملة
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftShopEarMode('mark_arrived_restock')}
                      className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-black ${
                        draftShopEarMode === 'mark_arrived_restock'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      وصلت للمحل (سجل التوفر)
                    </button>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      الكمية
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={draftQty}
                      onChange={(e) => setDraftQty(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-black text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {(confirmSuggestion.actionType === 'pay_cpu_quarter' ||
                confirmSuggestion.actionType === 'pay_monthly_due' ||
                confirmSuggestion.actionType === 'record_zakat_reserve') && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2">
                  {confirmSuggestion.whyMetrics.map((m, i) => (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">{m.label}</span>
                      <span className="font-black font-mono tabular-nums text-slate-900 dark:text-white">
                        {m.value}
                      </span>
                    </div>
                  ))}
                  {confirmSuggestion.actionType === 'record_zakat_reserve' && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        مبلغ الزكاة المراد تسجيله ({currencySymbol})
                      </label>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={draftPrice}
                        onChange={(e) => setDraftPrice(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-black text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-2.5 text-emerald-800 dark:text-emerald-300 font-bold">
                النتيجة المتوقعة: {confirmSuggestion.expectedGainText}
              </div>
            </div>

            <div className="px-3 sm:px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                {confirmSuggestion.reversible ? 'قابل للتراجع بضغطة زر بعد التنفيذ' : 'يتطلب تأكيدك الصريح'}
              </span>
              <div className="flex items-center gap-2 ms-auto">
                <button
                  type="button"
                  disabled={isExecuting}
                  onClick={() => setConfirmSuggestion(null)}
                  className="min-h-[42px] px-3.5 sm:px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isExecuting}
                  onClick={() => void handleConfirmExecute()}
                  className="min-h-[42px] px-4 sm:px-5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{isExecuting ? 'جاري التنفيذ...' : 'تأكيد التنفيذ'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: 1-Question Quick Feedback Prompt (Rejection or Post-Correction Learning) */}
      {feedbackModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
          onClick={() => setFeedbackModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3.5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                  {feedbackModal.trigger === 'reject'
                    ? 'نتعلم من اختيارك (سؤال واحد)'
                    : 'نتعلم من تصحيحك (سؤال واحد)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 space-y-3 text-xs">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 break-words">
                {feedbackModal.suggestion.whatTitle}
              </div>
              <div className="text-sm font-black text-slate-900 dark:text-white break-words">
                {feedbackModal.spec.question}
              </div>

              <div className="flex flex-wrap gap-2">
                {feedbackModal.spec.options.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleFeedbackOptionClick(opt)}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors text-start ${
                      opt.needsTextInput && otherNoteActive
                        ? 'bg-blue-600 text-white border-blue-600'
                        : opt.isDeferral || opt.isOneTime
                        ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                        : 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/40'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {otherNoteActive && (
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={otherNoteText}
                    onChange={(e) => setOtherNoteText(e.target.value)}
                    placeholder="اكتب السبب باختصار (اختياري)..."
                    className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const otherOpt = feedbackModal.spec.options.find((o) => o.needsTextInput);
                      if (otherOpt) handleFeedbackOptionClick(otherOpt);
                    }}
                    className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black"
                  >
                    حفظ السبب
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

