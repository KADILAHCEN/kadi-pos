import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePos } from '../context/PosContext';
import { Product } from '../types';
import {
  AgentSuggestion,
  AgentSuggestionDomain,
  generateAgentSuggestions
} from '../utils/agentSuggestionsEngine';
import {
  AGENT_ROLLOUT_ORDER,
  AGENT_SUGGESTIONS_CHANGED_EVENT,
  AGENT_SUGGESTIONS_STORAGE_KEY,
  AgentRolloutType,
  AgentSuggestionsStoredState,
  AgentTypeRolloutState,
  AgentUndoRecord,
  FeedbackQuestionSpec,
  FeedbackQuickOption,
  LearnedAgentRule,
  PendingPermanentRuleProposal,
  SnoozeDurationKey,
  acceptPermanentRuleProposal,
  clearAllSnoozedAndDismissed,
  createDefaultRolloutTypes,
  declineRolloutPromotion,
  deleteLearnedRule,
  dismissPermanentRuleProposal,
  dismissSuggestion,
  getFeedbackQuestionForRollout,
  getRolloutTypeForAction,
  isRolloutTypeReadyForPromotion,
  isSuggestionHidden,
  loadAgentSuggestionsState,
  markAgentUndoExecuted,
  promoteRolloutTypeToReal,
  recordAgentUndoAction,
  recordCorrectionReasonFeedback,
  recordExecutionOutcome,
  recordRejectionWithFeedback,
  restoreDismissedOrSnoozedSuggestion,
  revertRolloutTypeToTrial,
  snoozeSuggestion
} from '../utils/agentSuggestionsState';
import {
  DUES_STORAGE_KEY,
  DueItem,
  loadSavedDues,
  markDueAsPaid,
  saveDuesToStorage
} from '../utils/duesLedger';
import { getLocalTodayYMD } from '../utils/expenses';
import { cleanPhoneForWhatsApp, openExternalLinkSafely } from '../utils/remoteCatalog';

export interface ConfirmExecutionOverrides {
  editedPrice?: number;
  editedName?: string;
  editedBarcode?: string;
  editedDescription?: string;
  editedExpiryDate?: string;
  editedQuantity?: number;
  editedPhone?: string;
  editedMessage?: string;
  reorderActionMode?: 'whatsapp_po' | 'copy_po' | 'receive_stock';
  shopEarActionMode?: 'copy_po' | 'mark_arrived_restock';
  unpublishInsteadOfRenew?: boolean;
}

export interface ExecutionResult {
  success: boolean;
  message: string;
  undoRecord?: AgentUndoRecord;
  rolloutType?: AgentRolloutType;
  wasCorrected?: boolean;
  correctionPatternKey?: string;
  triggeredProposal?: PendingPermanentRuleProposal;
}

function detectSuggestionCorrection(
  suggestion: AgentSuggestion,
  overrides: ConfirmExecutionOverrides
): {
  wasCorrected: boolean;
  correctionPatternKey?: string;
  correctionSummaryAr?: string;
  correctionDirection?: 'lower' | 'higher' | 'custom';
  correctionFactor?: number;
} {
  const rolloutType = getRolloutTypeForAction(suggestion.actionType, suggestion.payload);
  const p = suggestion.payload;

  const basePrice =
    typeof p.suggestedPrice === 'number'
      ? p.suggestedPrice
      : typeof p.zakatDue === 'number'
      ? p.zakatDue
      : undefined;
  if (
    typeof overrides.editedPrice === 'number' &&
    typeof basePrice === 'number' &&
    Math.abs(overrides.editedPrice - basePrice) > 0.01 &&
    basePrice > 0
  ) {
    const direction = overrides.editedPrice < basePrice ? 'lower' : 'higher';
    return {
      wasCorrected: true,
      correctionPatternKey: `${rolloutType}:${suggestion.actionType}:price_${direction}`,
      correctionSummaryAr:
        direction === 'lower'
          ? 'تعديل الثمن المقترح إلى قيمة أقل'
          : 'تعديل الثمن المقترح إلى قيمة أعلى',
      correctionDirection: direction,
      correctionFactor: Number((overrides.editedPrice / basePrice).toFixed(3))
    };
  }

  const baseQtyRaw =
    p.reorderQty ?? p.neededQty ?? p.quantity ?? p.prepQty ?? p.suggestedQty;
  const baseQty = typeof baseQtyRaw === 'number' ? baseQtyRaw : undefined;
  if (
    typeof overrides.editedQuantity === 'number' &&
    typeof baseQty === 'number' &&
    Math.abs(overrides.editedQuantity - baseQty) >= 1 &&
    baseQty > 0
  ) {
    const direction = overrides.editedQuantity < baseQty ? 'lower' : 'higher';
    return {
      wasCorrected: true,
      correctionPatternKey: `${rolloutType}:${suggestion.actionType}:qty_${direction}`,
      correctionSummaryAr:
        direction === 'lower'
          ? 'تقليل الكمية المقترحة للشراء/التجهيز'
          : 'زيادة الكمية المقترحة للشراء/التجهيز',
      correctionDirection: direction,
      correctionFactor: Number((overrides.editedQuantity / baseQty).toFixed(3))
    };
  }

  const origName = String(p.suggestedName ?? p.currentName ?? '').trim();
  const origBarcode = String(p.suggestedBarcode ?? p.currentBarcode ?? '').trim();
  const origDesc = String(p.suggestedDescription ?? p.oldDescription ?? '').trim();
  const origMsg = String(p.messageDraft ?? p.poMessage ?? '').trim();

  if (
    (overrides.editedName && overrides.editedName.trim() !== origName) ||
    (overrides.editedBarcode && overrides.editedBarcode.trim() !== origBarcode) ||
    (overrides.editedDescription && overrides.editedDescription.trim() !== origDesc) ||
    (overrides.editedMessage && origMsg && overrides.editedMessage.trim() !== origMsg) ||
    overrides.unpublishInsteadOfRenew
  ) {
    return {
      wasCorrected: true,
      correctionPatternKey: `${rolloutType}:${suggestion.actionType}:custom_edit`,
      correctionSummaryAr: overrides.unpublishInsteadOfRenew
        ? 'اختيار إيقاف النشر بدل التجديد'
        : 'تعديل بيانات الاقتراح يدوياً قبل التنفيذ',
      correctionDirection: 'custom'
    };
  }

  return { wasCorrected: false };
}

export function useAgentSuggestions(domainFilter?: AgentSuggestionDomain | 'all') {
  const {
    products,
    categories,
    orders,
    customers,
    creditTransactions,
    expenses,
    branches,
    supplierInvoices,
    shopEarRequests,
    remoteOrders,
    cpuRecords,
    cpuAlerts,
    zakatSummary,
    currentShift,
    settings,
    currencySymbol,
    addCategory,
    mergeCategories,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    transferStockBetweenBranches,
    markCpuQuarterPaid,
    addExpense,
    deleteExpense,
    markShopEarItemArrived,
    publishProductsToWeb,
    unpublishProductFromWeb,
    setCurrentTab
  } = usePos();

  const [storedState, setStoredState] = useState<AgentSuggestionsStoredState>(() =>
    loadAgentSuggestionsState()
  );
  const [dues, setDues] = useState<DueItem[]>(() => loadSavedDues());

  useEffect(() => {
    const syncState = () => setStoredState(loadAgentSuggestionsState());
    const syncDues = () => setDues(loadSavedDues());
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === AGENT_SUGGESTIONS_STORAGE_KEY) syncState();
      if (!e.key || e.key === DUES_STORAGE_KEY) syncDues();
    };
    window.addEventListener(AGENT_SUGGESTIONS_CHANGED_EVENT, syncState);
    window.addEventListener('kadi:dues-updated', syncDues);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(AGENT_SUGGESTIONS_CHANGED_EVENT, syncState);
      window.removeEventListener('kadi:dues-updated', syncDues);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const allGenerated = useMemo(
    () =>
      generateAgentSuggestions({
        products,
        categories,
        orders,
        customers,
        creditTransactions,
        expenses,
        branches,
        supplierInvoices,
        shopEarRequests,
        remoteOrders,
        cpuRecords,
        cpuAlerts,
        zakatSummary,
        dues,
        currentShift,
        settings,
        currencySymbol,
        learnedRules: storedState.learnedRules || []
      }),
    [
      products,
      categories,
      orders,
      customers,
      creditTransactions,
      expenses,
      branches,
      supplierInvoices,
      shopEarRequests,
      remoteOrders,
      cpuRecords,
      cpuAlerts,
      zakatSummary,
      dues,
      currentShift,
      settings,
      currencySymbol,
      storedState.learnedRules
    ]
  );

  const visibleAll = useMemo(() => {
    const now = Date.now();
    return allGenerated.filter((s) => !isSuggestionHidden(s.id, storedState, now));
  }, [allGenerated, storedState]);

  const hiddenSuggestions = useMemo(() => {
    const now = Date.now();
    return allGenerated.filter((s) => isSuggestionHidden(s.id, storedState, now));
  }, [allGenerated, storedState]);

  const suggestions = useMemo(() => {
    if (!domainFilter || domainFilter === 'all') return visibleAll;
    return visibleAll.filter((s) => s.domain === domainFilter);
  }, [visibleAll, domainFilter]);

  const domainCounts = useMemo(() => {
    const counts: Record<AgentSuggestionDomain | 'all', number> = {
      all: visibleAll.length,
      inventory: 0,
      pricing: 0,
      customers: 0,
      website: 0,
      seasons: 0,
      finance: 0
    };
    visibleAll.forEach((s) => {
      counts[s.domain] += 1;
    });
    return counts;
  }, [visibleAll]);

  const activeUndoHistory = useMemo(
    () => storedState.undoHistory.filter((u) => !u.undoneAt),
    [storedState.undoHistory]
  );

  const rolloutTypes = useMemo<Record<AgentRolloutType, AgentTypeRolloutState>>(
    () => storedState.rolloutTypes || createDefaultRolloutTypes(),
    [storedState.rolloutTypes]
  );

  const pendingRolloutPromotions = useMemo(
    () =>
      AGENT_ROLLOUT_ORDER.map((t) => rolloutTypes[t]).filter((entry) =>
        isRolloutTypeReadyForPromotion(entry)
      ),
    [rolloutTypes]
  );

  const learnedRules = useMemo<LearnedAgentRule[]>(
    () => storedState.learnedRules || [],
    [storedState.learnedRules]
  );

  const pendingRuleProposals = useMemo<PendingPermanentRuleProposal[]>(
    () => storedState.pendingRuleProposals || [],
    [storedState.pendingRuleProposals]
  );

  const getFeedbackQuestion = useCallback(
    (s: AgentSuggestion, trigger: 'reject' | 'correct'): FeedbackQuestionSpec => {
      const rType = getRolloutTypeForAction(s.actionType, s.payload);
      return getFeedbackQuestionForRollout(rType, trigger);
    },
    []
  );

  const rejectSuggestionWithReason = useCallback(
    (s: AgentSuggestion, option: FeedbackQuickOption, customNote?: string) => {
      const res = recordRejectionWithFeedback({
        suggestionId: s.id,
        actionType: s.actionType,
        payload: s.payload,
        targetProductId: s.targetProductId,
        targetCustomerId: s.targetCustomerId,
        targetLabel: s.whatTitle,
        reasonKey: option.key,
        reasonLabel: option.label,
        customNote,
        isDeferral: option.isDeferral,
        deferralDuration: option.deferralDuration,
        isProductHide: option.isProductHide,
        isPublishHide: option.isPublishHide,
        isCustomerHide: option.isCustomerHide
      });
      setStoredState(res.state);
      return res;
    },
    []
  );

  const submitCorrectionReason = useCallback(
    (
      s: AgentSuggestion,
      patternKey: string,
      option: FeedbackQuickOption,
      customNote?: string
    ) => {
      const rolloutType = getRolloutTypeForAction(s.actionType, s.payload);
      const res = recordCorrectionReasonFeedback({
        patternKey,
        rolloutType,
        actionType: s.actionType,
        reasonKey: option.key,
        reasonLabel: option.label,
        customNote,
        isOneTime: option.isOneTime
      });
      setStoredState(res.state);
      return res;
    },
    []
  );

  const deleteRule = useCallback((ruleId: string) => {
    setStoredState(deleteLearnedRule(ruleId));
  }, []);

  const acceptRuleProposal = useCallback((proposalId: string) => {
    setStoredState(acceptPermanentRuleProposal(proposalId));
  }, []);

  const dismissRuleProposal = useCallback((proposalId: string) => {
    setStoredState(dismissPermanentRuleProposal(proposalId));
  }, []);

  const promoteTypeToReal = useCallback((type: AgentRolloutType) => {
    setStoredState(promoteRolloutTypeToReal(type));
  }, []);

  const declineTypePromotion = useCallback((type: AgentRolloutType) => {
    setStoredState(declineRolloutPromotion(type));
  }, []);

  const revertTypeToTrial = useCallback((type: AgentRolloutType) => {
    setStoredState(revertRolloutTypeToTrial(type));
  }, []);

  const snooze = useCallback((id: string, duration: SnoozeDurationKey = '24h') => {
    setStoredState(snoozeSuggestion(id, duration));
  }, []);

  const dismiss = useCallback((id: string, reason?: string) => {
    setStoredState(dismissSuggestion(id, reason));
  }, []);

  const restoreHidden = useCallback((id: string) => {
    setStoredState(restoreDismissedOrSnoozedSuggestion(id));
  }, []);

  const resetAllHidden = useCallback(() => {
    setStoredState(clearAllSnoozedAndDismissed());
  }, []);

  const undoAction = useCallback(
    async (undoId: string): Promise<{ success: boolean; message: string }> => {
      const state = loadAgentSuggestionsState();
      const rec = state.undoHistory.find((u) => u.undoId === undoId && !u.undoneAt);
      if (!rec) {
        return { success: false, message: 'سجل التراجع غير متاح أو تم تنفيذه مسبقاً.' };
      }

      const p = rec.payload;
      try {
        switch (rec.kind) {
          case 'merge_products': {
            const keepId = String(p.keepId || '');
            const keepBefore = p.keepBefore as Partial<Product>;
            const dropSnapshot = p.dropSnapshot as Product;
            if (keepId && keepBefore) {
              updateProduct(keepId, {
                name: keepBefore.name,
                barcode: keepBefore.barcode,
                stock: keepBefore.stock,
                price: keepBefore.price,
                description: keepBefore.description
              });
            }
            if (dropSnapshot) {
              const { id: _ignoredId, ...rest } = dropSnapshot;
              addProduct({ ...rest, deleted: false });
            }
            break;
          }
          case 'merge_categories': {
            const removedCategories = (p.removedCategories || []) as Array<{
              category: { id: string; name: string; nameEn: string; nameFr?: string; image?: string; color?: string; iconName?: string };
              productIds: string[];
            }>;
            for (const entry of removedCategories) {
              const { id: _ignoredCatId, ...restCat } = entry.category;
              const restored = addCategory(restCat);
              for (const pid of entry.productIds) {
                updateProduct(pid, {
                  categoryId: restored.id,
                  categoryName: restored.name,
                  categoryNameFr: restored.nameFr || restored.nameEn || restored.name,
                  categoryNameEn: restored.nameEn || restored.name
                });
              }
            }
            break;
          }
          case 'update_product': {
            const productId = String(p.productId || '');
            const before = p.before as Partial<Product>;
            if (productId && before) {
              updateProduct(productId, before);
            }
            break;
          }
          case 'adjust_stock': {
            const productId = String(p.productId || '');
            const delta = Number(p.quantityAdded) || 0;
            if (productId && delta !== 0) {
              adjustStock(productId, -delta, 'تراجع عن اقتراح الوكيل', 'audit_adjustment');
            }
            break;
          }
          case 'transfer_branch_stock': {
            const productId = String(p.productId || '');
            const fromBranchId = String(p.fromBranchId || '');
            const toBranchId = String(p.toBranchId || '');
            const quantity = Number(p.quantity) || 0;
            if (productId && fromBranchId && toBranchId && quantity > 0) {
              transferStockBetweenBranches(
                productId,
                toBranchId,
                fromBranchId,
                quantity,
                'تراجع عن تحويل الوكيل'
              );
            }
            break;
          }
          case 'publish_product': {
            const productId = String(p.productId || '');
            if (productId) {
              await unpublishProductFromWeb(productId);
            }
            break;
          }
          case 'unpublish_product': {
            const productId = String(p.productId || '');
            if (productId) {
              await publishProductsToWeb([productId]);
            }
            break;
          }
          case 'mark_cpu_paid': {
            const recordId = String(p.recordId || '');
            if (recordId) {
              markCpuQuarterPaid(recordId, false);
            }
            break;
          }
          case 'mark_due_paid': {
            const previousDues = p.previousDues as DueItem[] | undefined;
            if (Array.isArray(previousDues)) {
              saveDuesToStorage(previousDues);
              setDues(previousDues);
            }
            break;
          }
          case 'add_expense': {
            const expenseId = String(p.expenseId || '');
            if (expenseId) {
              deleteExpense(expenseId);
            }
            break;
          }
          case 'mark_shop_ear_arrived': {
            const productId = p.productId ? String(p.productId) : undefined;
            const quantityAdded = Number(p.quantityAdded) || 0;
            if (productId && quantityAdded > 0) {
              adjustStock(productId, -quantityAdded, 'تراجع عن توريد ودن الحانوت', 'audit_adjustment');
            }
            break;
          }
        }

        const nextState = markAgentUndoExecuted(undoId);
        setStoredState(nextState);
        // Also un-dismiss/restore suggestion so user can review it again if desired
        setStoredState(restoreDismissedOrSnoozedSuggestion(rec.suggestionId));
        return { success: true, message: `تم التراجع بنجاح عن: ${rec.title}` };
      } catch (err) {
        return {
          success: false,
          message: err instanceof Error ? err.message : 'تعذر التراجع عن العملية'
        };
      }
    },
    [
      addCategory,
      addProduct,
      adjustStock,
      deleteExpense,
      markCpuQuarterPaid,
      publishProductsToWeb,
      transferStockBetweenBranches,
      unpublishProductFromWeb,
      updateProduct
    ]
  );

  // IMPORTANT: executeSuggestion MUST ONLY be called AFTER the user reviews the pre-execution summary modal and clicks Confirm!
  const executeSuggestion = useCallback(
    async (
      suggestion: AgentSuggestion,
      overrides: ConfirmExecutionOverrides = {}
    ): Promise<ExecutionResult> => {
      const p = suggestion.payload;
      const undoId = `undo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const rolloutType = getRolloutTypeForAction(suggestion.actionType, p);
      const correctionInfo = detectSuggestionCorrection(suggestion, overrides);

      const recordOutcomeAndReturn = (
        summaryAfter: string,
        undoRecord?: AgentUndoRecord
      ): ExecutionResult => {
        const outcome = recordExecutionOutcome({
          actionType: suggestion.actionType,
          payload: p,
          wasCorrected: correctionInfo.wasCorrected,
          correctionPatternKey: correctionInfo.correctionPatternKey,
          correctionSummaryAr: correctionInfo.correctionSummaryAr,
          correctionDirection: correctionInfo.correctionDirection,
          correctionFactor: correctionInfo.correctionFactor
        });
        setStoredState(outcome.state);
        return {
          success: true,
          message: summaryAfter,
          undoRecord,
          rolloutType: outcome.rolloutType,
          wasCorrected: correctionInfo.wasCorrected,
          correctionPatternKey: correctionInfo.correctionPatternKey,
          triggeredProposal: outcome.triggeredProposal
        };
      };

      const finalizeWithUndo = (
        kind: AgentUndoRecord['kind'],
        summaryAfter: string,
        undoPayload: Record<string, unknown>
      ): ExecutionResult => {
        const record: AgentUndoRecord = {
          undoId,
          suggestionId: suggestion.id,
          rolloutType,
          title: suggestion.whatTitle,
          kind,
          executedAt: Date.now(),
          summaryAfter,
          payload: undoPayload
        };
        recordAgentUndoAction(record);
        // Hide suggestion temporarily (snooze 24h) after execution so feed updates cleanly
        snoozeSuggestion(suggestion.id, '24h');
        return recordOutcomeAndReturn(summaryAfter, record);
      };

      switch (suggestion.actionType) {
        case 'merge_duplicate_products': {
          const keepId = String(p.keepId || '');
          const dropId = String(p.dropId || '');
          const keepProd = products.find((it) => it.id === keepId);
          const dropProd = products.find((it) => it.id === dropId);
          if (!keepProd || !dropProd) {
            return { success: false, message: 'إحدى البطاقتين لم تعد موجودة.' };
          }

          const keepBefore: Partial<Product> = {
            name: keepProd.name,
            barcode: keepProd.barcode,
            stock: keepProd.stock,
            price: keepProd.price,
            description: keepProd.description
          };
          const dropSnapshot: Product = { ...dropProd };
          const combinedStock = Number(((keepProd.stock || 0) + (dropProd.stock || 0)).toFixed(2));
          const mergedBarcode = keepProd.barcode?.trim() || dropProd.barcode?.trim() || '';
          const mergedImage = keepProd.image || dropProd.image;
          const mergedDescription = keepProd.description || dropProd.description;

          // Clear duplicate barcode first so tombstone/duplicate guards never collide
          if (dropProd.barcode) {
            updateProduct(dropProd.id, { barcode: '' });
          }
          updateProduct(keepProd.id, {
            stock: combinedStock,
            barcode: mergedBarcode,
            ...(mergedImage && !keepProd.image ? { image: mergedImage } : {}),
            ...(mergedDescription && !keepProd.description ? { description: mergedDescription } : {})
          });
          deleteProduct(dropProd.id);

          return finalizeWithUndo(
            'merge_products',
            `تم دمج "${dropProd.name}" داخل "${keepProd.name}" — المخزون الموحد: ${combinedStock}`,
            { keepId: keepProd.id, keepBefore, dropSnapshot }
          );
        }

        case 'merge_duplicate_categories': {
          const keepId = String(p.keepId || '');
          const sourceIds = Array.isArray(p.sourceIds)
            ? p.sourceIds.map((id) => String(id))
            : [];
          if (!keepId || sourceIds.length === 0) {
            return { success: false, message: 'بيانات دمج الأقسام غير مكتملة.' };
          }
          const productIdsBySource = new Map<string, string[]>();
          products.forEach((prod) => {
            if (sourceIds.includes(prod.categoryId)) {
              const list = productIdsBySource.get(prod.categoryId) || [];
              list.push(prod.id);
              productIdsBySource.set(prod.categoryId, list);
            }
          });
          const res = mergeCategories(keepId, sourceIds);
          if (!res.success) {
            return { success: false, message: 'الأقسام المختارة لم تعد متوفرة للدمج.' };
          }
          const removedCategoriesUndo = res.removedCategories.map((cat) => ({
            category: cat,
            productIds: productIdsBySource.get(cat.id) || []
          }));
          return finalizeWithUndo(
            'merge_categories',
            `تم دمج ${res.removedCategoriesCount} أقسام داخل "${res.targetName}" ونقل ${res.movedProductsCount} منتج بأمان.`,
            { keepId, removedCategories: removedCategoriesUndo }
          );
        }

        case 'fix_missing_product_data': {
          const productId = String(p.productId || '');
          const target = products.find((it) => it.id === productId);
          if (!target) return { success: false, message: 'المنتج غير موجود.' };

          const nextName = (overrides.editedName ?? target.name).trim() || target.name;
          const nextBarcode =
            (overrides.editedBarcode ?? String(p.suggestedBarcode || target.barcode || '')).trim();
          const before: Partial<Product> = {
            name: target.name,
            barcode: target.barcode
          };

          updateProduct(productId, {
            name: nextName,
            barcode: nextBarcode
          });

          return finalizeWithUndo(
            'update_product',
            `تم تحديث بيانات "${nextName}" (كود بار: ${nextBarcode || '—'})`,
            { productId, before }
          );
        }

        case 'create_supplier_reorder':
        case 'seasonal_prestock_plan': {
          const productId = String(p.productId || '');
          const prod = products.find((it) => it.id === productId);
          const qty = Math.max(
            1,
            Number(overrides.editedQuantity ?? p.reorderQty ?? p.neededQty ?? 5)
          );
          const mode = overrides.reorderActionMode || 'copy_po';

          if (mode === 'receive_stock' && prod) {
            adjustStock(
              prod.id,
              qty,
              suggestion.actionType === 'seasonal_prestock_plan'
                ? 'توريد موسمي من اقتراح الوكيل'
                : 'توريد مخزون من اقتراح الوكيل',
              'restock'
            );
            return finalizeWithUndo(
              'adjust_stock',
              `تم تسجيل دخول +${qty} وحدة لـ "${prod.name}"`,
              { productId: prod.id, quantityAdded: qty }
            );
          }

          const message =
            overrides.editedMessage ||
            String(
              p.poMessage ||
                `السلام عليكم، نرجو تجهيز طلبية: ${p.productName || prod?.name} × ${qty} وحدة.`
            );
          if (mode === 'whatsapp_po') {
            const cleanWa = cleanPhoneForWhatsApp(overrides.editedPhone || String(p.supplierPhone || ''));
            const url = cleanWa
              ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(message)}`
              : `https://wa.me/?text=${encodeURIComponent(message)}`;
            openExternalLinkSafely(url);
            snoozeSuggestion(suggestion.id, '24h');
            return recordOutcomeAndReturn('تم فتح طلب التوريد في واتساب للمراجعة والإرسال.');
          }

          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            await navigator.clipboard.writeText(message).catch(() => undefined);
          }
          snoozeSuggestion(suggestion.id, '24h');
          return recordOutcomeAndReturn(`تم نسخ طلب الشراء (${qty} وحدة) للحافظة.`);
        }

        case 'apply_clearance_discount':
        case 'adjust_product_price':
        case 'fix_overhead_loss_price':
        case 'post_season_clearance': {
          const productId = String(p.productId || '');
          const prod = products.find((it) => it.id === productId);
          if (!prod) return { success: false, message: 'المنتج غير موجود.' };
          const nextPrice = Number(overrides.editedPrice ?? p.suggestedPrice ?? prod.price);
          if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
            return { success: false, message: 'يرجى إدخال ثمن بيع صحيح أكبر من 0.' };
          }
          const before: Partial<Product> = { price: prod.price };
          updateProduct(prod.id, { price: Number(nextPrice.toFixed(2)) });

          return finalizeWithUndo(
            'update_product',
            `تم تحديث ثمن "${prod.name}" من ${prod.price} إلى ${nextPrice.toFixed(2)} ${currencySymbol}`,
            { productId: prod.id, before }
          );
        }

        case 'transfer_branch_stock': {
          const productId = String(p.productId || '');
          const fromBranchId = String(p.fromBranchId || '');
          const toBranchId = String(p.toBranchId || '');
          const qty = Math.max(1, Number(overrides.editedQuantity ?? p.quantity ?? 1));
          const ok = transferStockBetweenBranches(
            productId,
            fromBranchId,
            toBranchId,
            qty,
            'تحويل موازنة مخزون (اقتراح الوكيل)'
          );
          if (!ok) {
            return { success: false, message: 'تعذر تنفيذ التحويل بين الفروع.' };
          }
          return finalizeWithUndo(
            'transfer_branch_stock',
            `تم تحويل ${qty} من "${String(p.productName || '')}" من ${String(p.fromBranchName || '')} إلى ${String(p.toBranchName || '')}`,
            { productId, fromBranchId, toBranchId, quantity: qty }
          );
        }

        case 'send_credit_whatsapp':
        case 'send_winback_whatsapp': {
          const phone = overrides.editedPhone ?? String(p.phone || '');
          const msg = overrides.editedMessage ?? String(p.messageDraft || '');
          if (!msg.trim()) {
            return { success: false, message: 'نص الرسالة فارغ.' };
          }
          const cleanWa = cleanPhoneForWhatsApp(phone);
          const waUrl = cleanWa
            ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(msg)}`
            : `https://wa.me/?text=${encodeURIComponent(msg)}`;
          openExternalLinkSafely(waUrl);
          snoozeSuggestion(suggestion.id, '3d');
          return recordOutcomeAndReturn(
            `تم فتح واتساب برسالة مراجعة لـ ${String(p.customerName || 'الزبون')}.`
          );
        }

        case 'publish_product_web': {
          const productId = String(p.productId || '');
          const res = await publishProductsToWeb([productId]);
          if (!res.cloudSynced && res.error) {
            return { success: false, message: res.error };
          }
          return finalizeWithUndo(
            'publish_product',
            `تم نشر "${String(p.productName || '')}" في المتجر الإلكتروني`,
            { productId }
          );
        }

        case 'unpublish_product_web': {
          const productId = String(p.productId || '');
          const res = await unpublishProductFromWeb(productId);
          if (!res.cloudSynced && res.error) {
            return { success: false, message: res.error };
          }
          return finalizeWithUndo(
            'unpublish_product',
            `تم إيقاف نشر "${String(p.productName || '')}" وتحرير بلاصة الصور`,
            { productId }
          );
        }

        case 'renew_web_listing': {
          const productId = String(p.productId || '');
          const prod = products.find((it) => it.id === productId);
          if (!prod) return { success: false, message: 'المنتج غير موجود.' };

          if (overrides.unpublishInsteadOfRenew) {
            const res = await unpublishProductFromWeb(productId);
            if (!res.cloudSynced && res.error) return { success: false, message: res.error };
            return finalizeWithUndo(
              'unpublish_product',
              `تم إيقاف نشر "${prod.name}"`,
              { productId }
            );
          }

          const before: Partial<Product> = {
            expiryDate: prod.expiryDate,
            expiry_date: prod.expiry_date
          };
          if (overrides.editedExpiryDate) {
            updateProduct(productId, {
              expiryDate: overrides.editedExpiryDate,
              expiry_date: overrides.editedExpiryDate
            });
          }
          const res = await publishProductsToWeb([productId]);
          if (!res.cloudSynced && res.error) {
            return { success: false, message: res.error };
          }
          return finalizeWithUndo(
            'update_product',
            `تم تجديد ومزامنة منشور "${prod.name}" على الموقع`,
            { productId, before }
          );
        }

        case 'optimize_zero_conversion_listing': {
          const productId = String(p.productId || '');
          const prod = products.find((it) => it.id === productId);
          if (!prod) return { success: false, message: 'المنتج غير موجود.' };
          const nextPrice = Number(overrides.editedPrice ?? p.suggestedPrice ?? prod.price);
          const nextDesc = (overrides.editedDescription ?? String(p.suggestedDescription ?? prod.description ?? '')).trim();
          const before: Partial<Product> = {
            price: prod.price,
            description: prod.description || ''
          };
          updateProduct(productId, {
            price: Number(nextPrice.toFixed(2)),
            description: nextDesc
          });
          if (prod.published || prod.is_published) {
            void publishProductsToWeb([productId]);
          }
          return finalizeWithUndo(
            'update_product',
            `تم تحسين بطاقة "${prod.name}" (الثمن: ${nextPrice.toFixed(2)} ${currencySymbol})`,
            { productId, before }
          );
        }

        case 'fulfill_shop_ear_demand': {
          const itemName = String(p.itemName || '');
          const productId = p.productId ? String(p.productId) : undefined;
          const qty = Math.max(1, Number(overrides.editedQuantity ?? p.suggestedQty ?? 6));
          if (overrides.shopEarActionMode === 'mark_arrived_restock') {
            markShopEarItemArrived(itemName, productId, productId ? qty : undefined);
            return finalizeWithUndo(
              'mark_shop_ear_arrived',
              `تم تسجيل توفر "${itemName}"${productId ? ` وإضافة +${qty} للمخزون` : ''}`,
              { productId, quantityAdded: productId ? qty : 0 }
            );
          }
          const poMsg =
            overrides.editedMessage ||
            `طلب شراء من ودن الحانوت:\n- ${itemName}: ${qty} وحدة\n(سأل عنه ${Number(p.count || 1)} زبناء)`;
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            await navigator.clipboard.writeText(poMsg).catch(() => undefined);
          }
          snoozeSuggestion(suggestion.id, '24h');
          return recordOutcomeAndReturn(`تم نسخ طلب "${itemName}" (${qty} وحدة) لقائمة المشتريات.`);
        }

        case 'peak_hour_prep_or_quiet_promo': {
          const mode = String(p.mode || 'peak_prep');
          const productId = String(p.productId || '');
          const prod = products.find((it) => it.id === productId);
          if (!prod) return { success: false, message: 'المنتج غير موجود.' };

          if (mode === 'quiet_promo') {
            const nextPrice = Number(overrides.editedPrice ?? p.suggestedPrice ?? prod.price);
            const before: Partial<Product> = { price: prod.price };
            updateProduct(prod.id, { price: Number(nextPrice.toFixed(2)) });
            return finalizeWithUndo(
              'update_product',
              `تم تفعيل سعر الساعة الهادئة لـ "${prod.name}" (${nextPrice.toFixed(2)} ${currencySymbol})`,
              { productId: prod.id, before }
            );
          }

          const qty = Math.max(1, Number(overrides.editedQuantity ?? p.prepQty ?? 6));
          if (overrides.reorderActionMode === 'receive_stock') {
            adjustStock(prod.id, qty, 'تجهيز قبل ساعة الذروة (الوكيل)', 'restock');
            return finalizeWithUndo(
              'adjust_stock',
              `تم تجهيز +${qty} وحدة من "${prod.name}" قبل ساعة الذروة`,
              { productId: prod.id, quantityAdded: qty }
            );
          }
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            await navigator.clipboard
              .writeText(`تجهيز الذروة (${String(p.peakHour || '')}:00): ${prod.name} × ${qty} وحدة`)
              .catch(() => undefined);
          }
          snoozeSuggestion(suggestion.id, '24h');
          return recordOutcomeAndReturn(`تم تجهيز تذكير الذروة لـ "${prod.name}".`);
        }

        case 'pay_cpu_quarter': {
          const recordId = String(p.recordId || '');
          markCpuQuarterPaid(recordId, true);
          return finalizeWithUndo(
            'mark_cpu_paid',
            `تم تأكيد أداء تريمستر CPU (${recordId})`,
            { recordId }
          );
        }

        case 'pay_monthly_due': {
          const dueId = String(p.dueId || '');
          const previousDues = loadSavedDues();
          const nextDues = markDueAsPaid(previousDues, dueId);
          saveDuesToStorage(nextDues);
          setDues(nextDues);
          return finalizeWithUndo(
            'mark_due_paid',
            `تم تأشير استحقاق "${String(p.name || '')}" كمؤدى`,
            { previousDues }
          );
        }

        case 'record_zakat_reserve': {
          const amount = Number(overrides.editedPrice ?? p.zakatDue ?? 0);
          if (amount <= 0) return { success: false, message: 'مبلغ الزكاة غير صالح.' };
          const exp = addExpense({
            name: 'إخراج زكاة التجارة (2.5%)',
            amount: Number(amount.toFixed(2)),
            category: 'other',
            date: getLocalTodayYMD(),
            notes: `الوعاء الزكوي: ${Number(p.zakatableBase || 0).toFixed(2)} ${currencySymbol}`
          });
          return finalizeWithUndo(
            'add_expense',
            `تم تسجيل إخراج الزكاة بمبلغ ${amount.toFixed(2)} ${currencySymbol}`,
            { expenseId: exp.id }
          );
        }

        case 'review_expense_or_cash': {
          setCurrentTab('expenses');
          snoozeSuggestion(suggestion.id, '24h');
          return recordOutcomeAndReturn('تم فتح صفحة المصاريف للمراجعة.');
        }
      }
    },
    [
      addExpense,
      currencySymbol,
      deleteProduct,
      markCpuQuarterPaid,
      markShopEarItemArrived,
      mergeCategories,
      products,
      publishProductsToWeb,
      setCurrentTab,
      transferStockBetweenBranches,
      unpublishProductFromWeb,
      updateProduct,
      adjustStock
    ]
  );

  return {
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
    dismiss,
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
  };
}
