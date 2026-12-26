export type SnoozeDurationKey = '24h' | '3d' | '7d';

export type AgentRolloutType =
  | 'merge'
  | 'pricing'
  | 'purchase'
  | 'publish'
  | 'credit'
  | 'zakat'
  | 'taxes';

export type AgentRolloutMode = 'trial' | 'real';

export interface AgentRolloutTypeMeta {
  type: AgentRolloutType;
  labelAr: string;
  shortDescAr: string;
}

export const AGENT_ROLLOUT_ORDER: AgentRolloutType[] = [
  'merge',
  'pricing',
  'purchase',
  'publish',
  'credit',
  'zakat',
  'taxes'
];

export const AGENT_ROLLOUT_META: Record<AgentRolloutType, AgentRolloutTypeMeta> = {
  merge: {
    type: 'merge',
    labelAr: 'الدمج',
    shortDescAr: 'دمج البطاقات المكررة'
  },
  pricing: {
    type: 'pricing',
    labelAr: 'الثمن',
    shortDescAr: 'تعديل الأثمان والتخفيض والهامش'
  },
  purchase: {
    type: 'purchase',
    labelAr: 'الشراء',
    shortDescAr: 'طلبات الموردين والمواسم والمخزون'
  },
  publish: {
    type: 'publish',
    labelAr: 'النشر',
    shortDescAr: 'نشر وتحديث وإيقاف سلع الموقع'
  },
  credit: {
    type: 'credit',
    labelAr: 'الكريدي',
    shortDescAr: 'رسائل الدين واسترجاع الزبناء'
  },
  zakat: {
    type: 'zakat',
    labelAr: 'الزكاة',
    shortDescAr: 'تخصيص وإخراج زكاة التجارة'
  },
  taxes: {
    type: 'taxes',
    labelAr: 'الضرائب',
    shortDescAr: 'CPU والاستحقاقات والمصاريف'
  }
};

export interface AgentTypeRolloutState {
  type: AgentRolloutType;
  mode: AgentRolloutMode;
  succeededCount: number;
  rejectedCount: number;
  correctedCount: number;
  undoneCount: number;
  promotedAt?: number;
  revertedAt?: number;
  promotionDeclinedAtCount?: number;
}

export type LearnedRuleKind = 'block_suggestion' | 'preference_rule';

export interface LearnedAgentRule {
  ruleId: string;
  kind: LearnedRuleKind;
  rolloutType: AgentRolloutType;
  actionType?: string;
  suggestionId?: string;
  targetProductId?: string;
  targetCustomerId?: string;
  pairKey?: string;
  targetLabel: string;
  reasonKey: string;
  reasonLabel: string;
  customNote?: string;
  preferencePayload?: {
    priceFactor?: number;
    qtyFactor?: number;
    direction?: 'lower' | 'higher' | 'custom';
  };
  createdAt: number;
  permanent: boolean;
}

export interface CorrectionPatternEntry {
  patternKey: string;
  rolloutType: AgentRolloutType;
  actionType: string;
  reasonKey: string;
  summaryAr: string;
  count: number;
  lastUpdatedAt: number;
  sampleFactors: number[];
  direction?: 'lower' | 'higher' | 'custom';
  proposedAtCount?: number;
  acceptedRuleId?: string;
}

export interface PendingPermanentRuleProposal {
  proposalId: string;
  patternKey: string;
  rolloutType: AgentRolloutType;
  actionType: string;
  reasonKey: string;
  titleAr: string;
  descriptionAr: string;
  repeatCount: number;
  preferencePayload?: {
    priceFactor?: number;
    qtyFactor?: number;
    direction?: 'lower' | 'higher' | 'custom';
  };
  createdAt: number;
}

export interface FeedbackQuickOption {
  key: string;
  label: string;
  isDeferral?: boolean;
  deferralDuration?: SnoozeDurationKey;
  isProductHide?: boolean;
  isPublishHide?: boolean;
  isCustomerHide?: boolean;
  isOneTime?: boolean;
  needsTextInput?: boolean;
}

export interface FeedbackQuestionSpec {
  trigger: 'reject' | 'correct';
  rolloutType: AgentRolloutType;
  question: string;
  options: FeedbackQuickOption[];
}

export interface SnoozedSuggestionEntry {
  id: string;
  snoozedAt: number;
  until: number;
  durationKey: SnoozeDurationKey;
}

export interface DismissedSuggestionEntry {
  id: string;
  dismissedAt: number;
  reason?: string;
  reasonKey?: string;
}

export type AgentUndoActionKind =
  | 'merge_products'
  | 'merge_categories'
  | 'update_product'
  | 'adjust_stock'
  | 'transfer_branch_stock'
  | 'publish_product'
  | 'unpublish_product'
  | 'mark_cpu_paid'
  | 'mark_due_paid'
  | 'add_expense'
  | 'mark_shop_ear_arrived';

export interface AgentUndoRecord {
  undoId: string;
  suggestionId: string;
  rolloutType?: AgentRolloutType;
  title: string;
  kind: AgentUndoActionKind;
  executedAt: number;
  undoneAt?: number;
  summaryAfter: string;
  payload: Record<string, unknown>;
}

export interface AgentSuggestionsStoredState {
  snoozed: Record<string, SnoozedSuggestionEntry>;
  dismissed: Record<string, DismissedSuggestionEntry>;
  undoHistory: AgentUndoRecord[];
  learnedRules?: LearnedAgentRule[];
  correctionPatterns?: Record<string, CorrectionPatternEntry>;
  pendingRuleProposals?: PendingPermanentRuleProposal[];
  rolloutTypes?: Record<AgentRolloutType, AgentTypeRolloutState>;
}

export const AGENT_SUGGESTIONS_STORAGE_KEY = 'kadi_pos_agent_suggestions_state_v1';
export const AGENT_SUGGESTIONS_CHANGED_EVENT = 'kadi:agent-suggestions-changed';
export const TRIAL_GRADUATION_MIN_SUCCESSES = 3;
export const REPEATED_CORRECTION_THRESHOLD = 2;

export function createDefaultRolloutTypes(): Record<AgentRolloutType, AgentTypeRolloutState> {
  return {
    merge: {
      type: 'merge',
      mode: 'trial',
      succeededCount: 0,
      rejectedCount: 0,
      correctedCount: 0,
      undoneCount: 0
    },
    pricing: {
      type: 'pricing',
      mode: 'trial',
      succeededCount: 0,
      rejectedCount: 0,
      correctedCount: 0,
      undoneCount: 0
    },
    purchase: {
      type: 'purchase',
      mode: 'trial',
      succeededCount: 0,
      rejectedCount: 0,
      correctedCount: 0,
      undoneCount: 0
    },
    publish: {
      type: 'publish',
      mode: 'trial',
      succeededCount: 0,
      rejectedCount: 0,
      correctedCount: 0,
      undoneCount: 0
    },
    credit: {
      type: 'credit',
      mode: 'trial',
      succeededCount: 0,
      rejectedCount: 0,
      correctedCount: 0,
      undoneCount: 0
    },
    zakat: {
      type: 'zakat',
      mode: 'trial',
      succeededCount: 0,
      rejectedCount: 0,
      correctedCount: 0,
      undoneCount: 0
    },
    taxes: {
      type: 'taxes',
      mode: 'trial',
      succeededCount: 0,
      rejectedCount: 0,
      correctedCount: 0,
      undoneCount: 0
    }
  };
}

let memoryFallbackState: AgentSuggestionsStoredState = {
  snoozed: {},
  dismissed: {},
  undoHistory: [],
  learnedRules: [],
  correctionPatterns: {},
  pendingRuleProposals: [],
  rolloutTypes: createDefaultRolloutTypes()
};

function normalizeRolloutTypes(
  raw?: Partial<Record<AgentRolloutType, Partial<AgentTypeRolloutState>>>
): Record<AgentRolloutType, AgentTypeRolloutState> {
  const defaults = createDefaultRolloutTypes();
  if (!raw || typeof raw !== 'object') return defaults;

  AGENT_ROLLOUT_ORDER.forEach((key) => {
    const item = raw[key];
    if (!item || typeof item !== 'object') return;
    defaults[key] = {
      type: key,
      mode: item.mode === 'real' ? 'real' : 'trial',
      succeededCount: Math.max(0, Number(item.succeededCount) || 0),
      rejectedCount: Math.max(0, Number(item.rejectedCount) || 0),
      correctedCount: Math.max(0, Number(item.correctedCount) || 0),
      undoneCount: Math.max(0, Number(item.undoneCount) || 0),
      promotedAt: typeof item.promotedAt === 'number' ? item.promotedAt : undefined,
      revertedAt: typeof item.revertedAt === 'number' ? item.revertedAt : undefined,
      promotionDeclinedAtCount:
        typeof item.promotionDeclinedAtCount === 'number'
          ? item.promotionDeclinedAtCount
          : undefined
    };
  });
  return defaults;
}

function hydrateState(parsed: Partial<AgentSuggestionsStoredState>): AgentSuggestionsStoredState {
  return {
    snoozed: parsed.snoozed && typeof parsed.snoozed === 'object' ? parsed.snoozed : {},
    dismissed: parsed.dismissed && typeof parsed.dismissed === 'object' ? parsed.dismissed : {},
    undoHistory: Array.isArray(parsed.undoHistory) ? parsed.undoHistory : [],
    learnedRules: Array.isArray(parsed.learnedRules) ? parsed.learnedRules : [],
    correctionPatterns:
      parsed.correctionPatterns && typeof parsed.correctionPatterns === 'object'
        ? parsed.correctionPatterns
        : {},
    pendingRuleProposals: Array.isArray(parsed.pendingRuleProposals)
      ? parsed.pendingRuleProposals
      : [],
    rolloutTypes: normalizeRolloutTypes(parsed.rolloutTypes)
  };
}

function notifyChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AGENT_SUGGESTIONS_CHANGED_EVENT));
  }
}

export function getRolloutTypeForAction(
  actionType: string,
  payload?: Record<string, unknown>
): AgentRolloutType {
  switch (actionType) {
    case 'merge_duplicate_products':
    case 'merge_duplicate_categories':
      return 'merge';
    case 'adjust_product_price':
    case 'fix_overhead_loss_price':
    case 'apply_clearance_discount':
    case 'post_season_clearance':
      return 'pricing';
    case 'peak_hour_prep_or_quiet_promo':
      return payload?.mode === 'quiet_promo' ? 'pricing' : 'purchase';
    case 'create_supplier_reorder':
    case 'seasonal_prestock_plan':
    case 'transfer_branch_stock':
    case 'fulfill_shop_ear_demand':
    case 'fix_missing_product_data':
      return 'purchase';
    case 'publish_product_web':
    case 'unpublish_product_web':
    case 'renew_web_listing':
    case 'optimize_zero_conversion_listing':
      return 'publish';
    case 'send_credit_whatsapp':
    case 'send_winback_whatsapp':
      return 'credit';
    case 'record_zakat_reserve':
      return 'zakat';
    case 'pay_cpu_quarter':
    case 'pay_monthly_due':
    case 'review_expense_or_cash':
    default:
      return 'taxes';
  }
}

export function inferRolloutTypeFromUndo(record: AgentUndoRecord): AgentRolloutType {
  if (record.rolloutType) return record.rolloutType;
  const sid = record.suggestionId || '';
  if (
    sid.startsWith('dup-merge:') ||
    sid.startsWith('cat-dup-merge:') ||
    record.kind === 'merge_products' ||
    record.kind === 'merge_categories'
  ) {
    return 'merge';
  }
  if (
    sid.startsWith('price-') ||
    sid.startsWith('overhead-loss:') ||
    sid.startsWith('clearance-') ||
    sid.startsWith('post-season:') ||
    sid.startsWith('quiet-hour-promo:')
  ) {
    return 'pricing';
  }
  if (
    sid.startsWith('web-') ||
    record.kind === 'publish_product' ||
    record.kind === 'unpublish_product'
  ) {
    return 'publish';
  }
  if (sid.startsWith('wa-')) return 'credit';
  if (sid.startsWith('zakat-due:')) return 'zakat';
  if (
    sid.startsWith('cpu-due:') ||
    sid.startsWith('monthly-due:') ||
    sid.startsWith('expense-spike:') ||
    record.kind === 'mark_cpu_paid' ||
    record.kind === 'mark_due_paid'
  ) {
    return 'taxes';
  }
  return 'purchase';
}

export function getFeedbackQuestionForRollout(
  rolloutType: AgentRolloutType,
  trigger: 'reject' | 'correct'
): FeedbackQuestionSpec {
  if (trigger === 'correct') {
    if (rolloutType === 'pricing') {
      return {
        trigger: 'correct',
        rolloutType,
        question: 'لاحظت تعديلك للثمن المقترح — علاش بدلتيه؟',
        options: [
          { key: 'prefer_lower_price', label: 'نفضل ثمن أقل للزبناء' },
          { key: 'prefer_higher_margin', label: 'بغيت هامش ربح أكبر' },
          { key: 'one_time_override', label: 'تعديل استثنائي لهاد المرة', isOneTime: true },
          { key: 'other', label: 'سبب آخر', needsTextInput: true }
        ]
      };
    }
    if (rolloutType === 'purchase') {
      return {
        trigger: 'correct',
        rolloutType,
        question: 'لاحظت تعديلك في الكمية أو الشراء — شنو السبب؟',
        options: [
          { key: 'prefer_smaller_qty', label: 'كنفضل نشري كميات أقل' },
          { key: 'prefer_larger_qty', label: 'كنفضل نزيد في الكمية' },
          { key: 'one_time_override', label: 'تعديل استثنائي لهاد المرة', isOneTime: true },
          { key: 'other', label: 'سبب آخر', needsTextInput: true }
        ]
      };
    }
    return {
      trigger: 'correct',
      rolloutType,
      question: 'علاش عدّلتي هاد الاقتراح قبل التنفيذ؟',
      options: [
        { key: 'custom_store_habit', label: 'هاد الطريقة مناسبة لنظامي ديما' },
        { key: 'one_time_override', label: 'تعديل استثنائي لهاد المرة', isOneTime: true },
        { key: 'other', label: 'سبب آخر', needsTextInput: true }
      ]
    };
  }

  switch (rolloutType) {
    case 'merge':
      return {
        trigger: 'reject',
        rolloutType,
        question: 'علاش رفضتي دمج هاد السلعتين؟',
        options: [
          { key: 'not_duplicates', label: 'ماشي مكررين' },
          { key: 'wrong_price', label: 'الثمن غلط' },
          { key: 'not_now', label: 'ماشي دابا', isDeferral: true, deferralDuration: '24h' },
          { key: 'not_selling', label: 'ما كنبيعهاش', isProductHide: true },
          { key: 'other', label: 'سبب آخر', needsTextInput: true }
        ]
      };
    case 'pricing':
      return {
        trigger: 'reject',
        rolloutType,
        question: 'علاش رفضتي تعديل الثمن؟',
        options: [
          { key: 'wrong_price', label: 'الثمن المقترح غلط' },
          { key: 'market_lock', label: 'ثمن السوق ثابت' },
          { key: 'not_now', label: 'ماشي دابا', isDeferral: true, deferralDuration: '24h' },
          { key: 'not_selling', label: 'ما كنبيعهاش', isProductHide: true },
          { key: 'other', label: 'سبب آخر', needsTextInput: true }
        ]
      };
    case 'purchase':
      return {
        trigger: 'reject',
        rolloutType,
        question: 'علاش رفضتي اقتراح الشراء / المخزون؟',
        options: [
          { key: 'stock_enough', label: 'الكمية كافية عندي' },
          { key: 'supplier_issue', label: 'المورد ما متوفرش دابا' },
          { key: 'not_now', label: 'ماشي دابا', isDeferral: true, deferralDuration: '24h' },
          { key: 'not_selling', label: 'ما كنبيعهاش', isProductHide: true },
          { key: 'other', label: 'سبب آخر', needsTextInput: true }
        ]
      };
    case 'publish':
      return {
        trigger: 'reject',
        rolloutType,
        question: 'علاش رفضتي اقتراح النشر في الموقع؟',
        options: [
          { key: 'not_for_web', label: 'هاد السلعة ماشي للموقع', isPublishHide: true },
          { key: 'listing_not_ready', label: 'الصورة أو الوصف ناقصين' },
          { key: 'not_now', label: 'ماشي دابا', isDeferral: true, deferralDuration: '3d' },
          { key: 'not_selling', label: 'ما كنبيعهاش', isProductHide: true },
          { key: 'other', label: 'سبب آخر', needsTextInput: true }
        ]
      };
    case 'credit':
      return {
        trigger: 'reject',
        rolloutType,
        question: 'علاش رفضتي التواصل مع هاد الزبون؟',
        options: [
          { key: 'already_settled', label: 'الحساب تسوى / غادي يخلص' },
          { key: 'stop_contact', label: 'ما تقترحش مراسلته', isCustomerHide: true },
          { key: 'not_now', label: 'ماشي دابا', isDeferral: true, deferralDuration: '3d' },
          { key: 'other', label: 'سبب آخر', needsTextInput: true }
        ]
      };
    case 'zakat':
      return {
        trigger: 'reject',
        rolloutType,
        question: 'علاش رفضتي تذكير الزكاة دابا؟',
        options: [
          { key: 'already_paid', label: 'مخرجة مسبقاً' },
          { key: 'custom_calc', label: 'عندي حساب خاص' },
          { key: 'not_now', label: 'ماشي دابا', isDeferral: true, deferralDuration: '7d' },
          { key: 'other', label: 'سبب آخر', needsTextInput: true }
        ]
      };
    case 'taxes':
    default:
      return {
        trigger: 'reject',
        rolloutType,
        question: 'علاش رفضتي هاد التذكير الضريبي/المالي؟',
        options: [
          { key: 'already_paid', label: 'مخلص مسبقاً' },
          { key: 'wrong_amount', label: 'المبلغ ماشي صحيح' },
          { key: 'not_now', label: 'ماشي دابا', isDeferral: true, deferralDuration: '3d' },
          { key: 'other', label: 'سبب آخر', needsTextInput: true }
        ]
      };
  }
}

export function isRolloutTypeReadyForPromotion(entry: AgentTypeRolloutState): boolean {
  if (entry.mode !== 'trial') return false;
  if (entry.succeededCount < TRIAL_GRADUATION_MIN_SUCCESSES) return false;
  if (entry.succeededCount <= entry.rejectedCount) return false;
  if (entry.promotionDeclinedAtCount === entry.succeededCount) return false;
  return true;
}

export function loadAgentSuggestionsState(): AgentSuggestionsStoredState {
  try {
    if (typeof localStorage === 'undefined') {
      return hydrateState(memoryFallbackState);
    }
    const raw = localStorage.getItem(AGENT_SUGGESTIONS_STORAGE_KEY);
    if (!raw) {
      return hydrateState({});
    }
    const parsed = JSON.parse(raw) as Partial<AgentSuggestionsStoredState>;
    return hydrateState(parsed);
  } catch {
    return hydrateState({});
  }
}

export function saveAgentSuggestionsState(state: AgentSuggestionsStoredState): void {
  const existing = hydrateState(state);
  const trimmed: AgentSuggestionsStoredState = {
    snoozed: existing.snoozed,
    dismissed: existing.dismissed,
    undoHistory: existing.undoHistory.slice(0, 30),
    learnedRules: existing.learnedRules?.slice(0, 120) || [],
    correctionPatterns: existing.correctionPatterns || {},
    pendingRuleProposals: existing.pendingRuleProposals?.slice(0, 20) || [],
    rolloutTypes: existing.rolloutTypes || createDefaultRolloutTypes()
  };
  memoryFallbackState = trimmed;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AGENT_SUGGESTIONS_STORAGE_KEY, JSON.stringify(trimmed));
    }
    notifyChanged();
  } catch {
    // ignore localStorage quota issues
  }
}

export function snoozeSuggestion(
  id: string,
  durationKey: SnoozeDurationKey = '24h',
  now: number = Date.now()
): AgentSuggestionsStoredState {
  const durationMs =
    durationKey === '7d'
      ? 7 * 86400000
      : durationKey === '3d'
      ? 3 * 86400000
      : 24 * 3600000;
  const current = loadAgentSuggestionsState();
  const next: AgentSuggestionsStoredState = {
    ...current,
    snoozed: {
      ...current.snoozed,
      [id]: {
        id,
        snoozedAt: now,
        until: now + durationMs,
        durationKey
      }
    }
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function dismissSuggestion(
  id: string,
  reason?: string,
  now: number = Date.now(),
  reasonKey?: string
): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const next: AgentSuggestionsStoredState = {
    ...current,
    dismissed: {
      ...current.dismissed,
      [id]: {
        id,
        dismissedAt: now,
        reason,
        reasonKey
      }
    }
  };
  saveAgentSuggestionsState(next);
  return next;
}

export interface RejectFeedbackInput {
  suggestionId: string;
  actionType: string;
  payload?: Record<string, unknown>;
  targetProductId?: string;
  targetCustomerId?: string;
  targetLabel: string;
  reasonKey: string;
  reasonLabel: string;
  customNote?: string;
  isDeferral?: boolean;
  deferralDuration?: SnoozeDurationKey;
  isProductHide?: boolean;
  isPublishHide?: boolean;
  isCustomerHide?: boolean;
  now?: number;
}

export function recordRejectionWithFeedback(
  input: RejectFeedbackInput
): { state: AgentSuggestionsStoredState; deferred: boolean; addedRule?: LearnedAgentRule } {
  const now = input.now ?? Date.now();
  const rolloutType = getRolloutTypeForAction(input.actionType, input.payload);

  // Temporary deferral ("ماشي دابا"): snooze and let it return on schedule without saving a permanent rule or penalizing trial rejections
  if (input.isDeferral) {
    const state = snoozeSuggestion(input.suggestionId, input.deferralDuration || '24h', now);
    return { state, deferred: true };
  }

  const current = loadAgentSuggestionsState();
  const rolloutTypes = normalizeRolloutTypes(current.rolloutTypes);
  rolloutTypes[rolloutType] = {
    ...rolloutTypes[rolloutType],
    rejectedCount: rolloutTypes[rolloutType].rejectedCount + 1
  };

  const fullReasonLabel = input.customNote?.trim()
    ? `${input.reasonLabel}: ${input.customNote.trim()}`
    : input.reasonLabel;

  const pairKey =
    input.actionType === 'merge_duplicate_products' && input.payload?.keepId && input.payload?.dropId
      ? [String(input.payload.keepId), String(input.payload.dropId)].sort().join(':')
      : undefined;

  const rule: LearnedAgentRule = {
    ruleId: `rule-${now}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'block_suggestion',
    rolloutType,
    actionType: input.actionType,
    suggestionId: input.suggestionId,
    targetProductId:
      input.isProductHide || input.isPublishHide
        ? input.targetProductId || (input.payload?.productId ? String(input.payload.productId) : undefined)
        : input.targetProductId,
    targetCustomerId: input.isCustomerHide
      ? input.targetCustomerId || (input.payload?.customerId ? String(input.payload.customerId) : undefined)
      : undefined,
    pairKey,
    targetLabel: input.targetLabel,
    reasonKey: input.reasonKey,
    reasonLabel: fullReasonLabel,
    customNote: input.customNote?.trim() || undefined,
    createdAt: now,
    permanent: true
  };

  // Deduplicate identical suggestionId+reasonKey rule
  const prevRules = (current.learnedRules || []).filter(
    (r) => !(r.kind === 'block_suggestion' && r.suggestionId === rule.suggestionId && r.reasonKey === rule.reasonKey)
  );

  const next: AgentSuggestionsStoredState = {
    ...current,
    dismissed: {
      ...current.dismissed,
      [input.suggestionId]: {
        id: input.suggestionId,
        dismissedAt: now,
        reason: fullReasonLabel,
        reasonKey: input.reasonKey
      }
    },
    learnedRules: [rule, ...prevRules],
    rolloutTypes
  };
  saveAgentSuggestionsState(next);
  return { state: next, deferred: false, addedRule: rule };
}

export interface ExecutionOutcomeInput {
  actionType: string;
  payload?: Record<string, unknown>;
  wasCorrected: boolean;
  correctionPatternKey?: string;
  correctionSummaryAr?: string;
  correctionDirection?: 'lower' | 'higher' | 'custom';
  correctionFactor?: number;
  now?: number;
}

export function recordExecutionOutcome(
  input: ExecutionOutcomeInput
): {
  state: AgentSuggestionsStoredState;
  rolloutType: AgentRolloutType;
  triggeredProposal?: PendingPermanentRuleProposal;
} {
  const now = input.now ?? Date.now();
  const rolloutType = getRolloutTypeForAction(input.actionType, input.payload);
  const current = loadAgentSuggestionsState();
  const rolloutTypes = normalizeRolloutTypes(current.rolloutTypes);

  rolloutTypes[rolloutType] = {
    ...rolloutTypes[rolloutType],
    succeededCount: rolloutTypes[rolloutType].succeededCount + 1,
    correctedCount: rolloutTypes[rolloutType].correctedCount + (input.wasCorrected ? 1 : 0)
  };

  const patterns = { ...(current.correctionPatterns || {}) };
  let proposals = [...(current.pendingRuleProposals || [])];
  let triggeredProposal: PendingPermanentRuleProposal | undefined;

  if (input.wasCorrected && input.correctionPatternKey) {
    const prev = patterns[input.correctionPatternKey];
    const nextFactors =
      typeof input.correctionFactor === 'number' && Number.isFinite(input.correctionFactor)
        ? [...(prev?.sampleFactors || []), input.correctionFactor].slice(-10)
        : prev?.sampleFactors || [];

    const nextEntry: CorrectionPatternEntry = {
      patternKey: input.correctionPatternKey,
      rolloutType,
      actionType: input.actionType,
      reasonKey: prev?.reasonKey || 'value_adjusted',
      summaryAr: input.correctionSummaryAr || prev?.summaryAr || 'تعديل متكرر في اقتراح الوكيل',
      count: (prev?.count || 0) + 1,
      lastUpdatedAt: now,
      sampleFactors: nextFactors,
      direction: input.correctionDirection || prev?.direction || 'custom',
      proposedAtCount: prev?.proposedAtCount,
      acceptedRuleId: prev?.acceptedRuleId
    };
    patterns[input.correctionPatternKey] = nextEntry;

    if (
      nextEntry.count >= REPEATED_CORRECTION_THRESHOLD &&
      !nextEntry.acceptedRuleId &&
      nextEntry.proposedAtCount !== nextEntry.count
    ) {
      const avgFactor =
        nextFactors.length > 0
          ? Number(
              (nextFactors.reduce((a, b) => a + b, 0) / nextFactors.length).toFixed(3)
            )
          : undefined;

      const preferencePayload =
        rolloutType === 'pricing'
          ? { priceFactor: avgFactor, direction: nextEntry.direction }
          : rolloutType === 'purchase'
          ? { qtyFactor: avgFactor, direction: nextEntry.direction }
          : { direction: nextEntry.direction };

      const proposal: PendingPermanentRuleProposal = {
        proposalId: `prop-${now}-${Math.random().toString(36).slice(2, 6)}`,
        patternKey: input.correctionPatternKey,
        rolloutType,
        actionType: input.actionType,
        reasonKey: nextEntry.reasonKey,
        titleAr: `تحويل التصحيح المتكرر لقاعدة دائمة (${AGENT_ROLLOUT_META[rolloutType].labelAr})`,
        descriptionAr: `تكرر "${nextEntry.summaryAr}" ${nextEntry.count} مرات. هل نطبقها كقاعدة دائمة في الاقتراحات القادمة؟`,
        repeatCount: nextEntry.count,
        preferencePayload,
        createdAt: now
      };
      nextEntry.proposedAtCount = nextEntry.count;
      patterns[input.correctionPatternKey] = nextEntry;
      proposals = [proposal, ...proposals.filter((p) => p.patternKey !== input.correctionPatternKey)];
      triggeredProposal = proposal;
    }
  }

  const next: AgentSuggestionsStoredState = {
    ...current,
    rolloutTypes,
    correctionPatterns: patterns,
    pendingRuleProposals: proposals
  };
  saveAgentSuggestionsState(next);
  return { state: next, rolloutType, triggeredProposal };
}

export function recordCorrectionReasonFeedback(input: {
  patternKey: string;
  rolloutType: AgentRolloutType;
  actionType: string;
  reasonKey: string;
  reasonLabel: string;
  customNote?: string;
  isOneTime?: boolean;
  now?: number;
}): { state: AgentSuggestionsStoredState; triggeredProposal?: PendingPermanentRuleProposal } {
  const now = input.now ?? Date.now();
  const current = loadAgentSuggestionsState();
  if (input.isOneTime) {
    return { state: current };
  }

  const patterns = { ...(current.correctionPatterns || {}) };
  let proposals = [...(current.pendingRuleProposals || [])];
  const fullSummary = input.customNote?.trim()
    ? `${input.reasonLabel}: ${input.customNote.trim()}`
    : input.reasonLabel;

  const existing = patterns[input.patternKey];
  const reasonPatternKey = `${input.rolloutType}:reason:${input.reasonKey}`;
  const reasonEntryPrev = patterns[reasonPatternKey];
  const nextCount = Math.max(existing?.count || 0, (reasonEntryPrev?.count || 0) + 1);

  const nextReasonEntry: CorrectionPatternEntry = {
    patternKey: reasonPatternKey,
    rolloutType: input.rolloutType,
    actionType: input.actionType,
    reasonKey: input.reasonKey,
    summaryAr: fullSummary,
    count: nextCount,
    lastUpdatedAt: now,
    sampleFactors: existing?.sampleFactors || reasonEntryPrev?.sampleFactors || [],
    direction:
      input.reasonKey === 'prefer_lower_price' || input.reasonKey === 'prefer_smaller_qty'
        ? 'lower'
        : input.reasonKey === 'prefer_higher_margin' || input.reasonKey === 'prefer_larger_qty'
        ? 'higher'
        : 'custom',
    proposedAtCount: reasonEntryPrev?.proposedAtCount,
    acceptedRuleId: reasonEntryPrev?.acceptedRuleId
  };
  patterns[reasonPatternKey] = nextReasonEntry;

  if (existing) {
    patterns[input.patternKey] = {
      ...existing,
      reasonKey: input.reasonKey,
      summaryAr: fullSummary
    };
  }

  let triggeredProposal: PendingPermanentRuleProposal | undefined;
  if (
    nextReasonEntry.count >= REPEATED_CORRECTION_THRESHOLD &&
    !nextReasonEntry.acceptedRuleId &&
    nextReasonEntry.proposedAtCount !== nextReasonEntry.count
  ) {
    const factors = nextReasonEntry.sampleFactors;
    const avgFactor =
      factors.length > 0
        ? Number((factors.reduce((a, b) => a + b, 0) / factors.length).toFixed(3))
        : nextReasonEntry.direction === 'lower'
        ? 0.92
        : nextReasonEntry.direction === 'higher'
        ? 1.08
        : undefined;

    const preferencePayload =
      input.rolloutType === 'pricing'
        ? { priceFactor: avgFactor, direction: nextReasonEntry.direction }
        : input.rolloutType === 'purchase'
        ? { qtyFactor: avgFactor, direction: nextReasonEntry.direction }
        : { direction: nextReasonEntry.direction };

    const proposal: PendingPermanentRuleProposal = {
      proposalId: `prop-${now}-${Math.random().toString(36).slice(2, 6)}`,
      patternKey: reasonPatternKey,
      rolloutType: input.rolloutType,
      actionType: input.actionType,
      reasonKey: input.reasonKey,
      titleAr: `قاعدة دائمة مقترحة (${AGENT_ROLLOUT_META[input.rolloutType].labelAr})`,
      descriptionAr: `تكرر سبب "${fullSummary}" ${nextReasonEntry.count} مرات. هل تحفظه كقاعدة دائمة للوكيل؟`,
      repeatCount: nextReasonEntry.count,
      preferencePayload,
      createdAt: now
    };
    nextReasonEntry.proposedAtCount = nextReasonEntry.count;
    patterns[reasonPatternKey] = nextReasonEntry;
    proposals = [proposal, ...proposals.filter((p) => p.patternKey !== reasonPatternKey)];
    triggeredProposal = proposal;
  }

  const next: AgentSuggestionsStoredState = {
    ...current,
    correctionPatterns: patterns,
    pendingRuleProposals: proposals
  };
  saveAgentSuggestionsState(next);
  return { state: next, triggeredProposal };
}

export function acceptPermanentRuleProposal(
  proposalId: string,
  now: number = Date.now()
): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const proposal = (current.pendingRuleProposals || []).find((p) => p.proposalId === proposalId);
  if (!proposal) return current;

  const newRule: LearnedAgentRule = {
    ruleId: `pref-${now}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'preference_rule',
    rolloutType: proposal.rolloutType,
    actionType: proposal.actionType,
    targetLabel: `كل اقتراحات ${AGENT_ROLLOUT_META[proposal.rolloutType].labelAr}`,
    reasonKey: proposal.reasonKey,
    reasonLabel: proposal.descriptionAr,
    preferencePayload: proposal.preferencePayload,
    createdAt: now,
    permanent: true
  };

  const patterns = { ...(current.correctionPatterns || {}) };
  if (patterns[proposal.patternKey]) {
    patterns[proposal.patternKey] = {
      ...patterns[proposal.patternKey],
      acceptedRuleId: newRule.ruleId
    };
  }

  const next: AgentSuggestionsStoredState = {
    ...current,
    learnedRules: [newRule, ...(current.learnedRules || [])],
    correctionPatterns: patterns,
    pendingRuleProposals: (current.pendingRuleProposals || []).filter(
      (p) => p.proposalId !== proposalId
    )
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function dismissPermanentRuleProposal(proposalId: string): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const next: AgentSuggestionsStoredState = {
    ...current,
    pendingRuleProposals: (current.pendingRuleProposals || []).filter(
      (p) => p.proposalId !== proposalId
    )
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function deleteLearnedRule(ruleId: string): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const target = (current.learnedRules || []).find((r) => r.ruleId === ruleId);
  const nextDismissed = { ...current.dismissed };
  const nextSnoozed = { ...current.snoozed };
  if (target?.suggestionId) {
    delete nextDismissed[target.suggestionId];
    delete nextSnoozed[target.suggestionId];
  }
  const nextPatterns = { ...(current.correctionPatterns || {}) };
  Object.keys(nextPatterns).forEach((k) => {
    if (nextPatterns[k]?.acceptedRuleId === ruleId) {
      nextPatterns[k] = { ...nextPatterns[k], acceptedRuleId: undefined };
    }
  });

  const next: AgentSuggestionsStoredState = {
    ...current,
    snoozed: nextSnoozed,
    dismissed: nextDismissed,
    correctionPatterns: nextPatterns,
    learnedRules: (current.learnedRules || []).filter((r) => r.ruleId !== ruleId)
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function promoteRolloutTypeToReal(
  rolloutType: AgentRolloutType,
  now: number = Date.now()
): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const rolloutTypes = normalizeRolloutTypes(current.rolloutTypes);
  rolloutTypes[rolloutType] = {
    ...rolloutTypes[rolloutType],
    mode: 'real',
    promotedAt: now
  };
  const next: AgentSuggestionsStoredState = {
    ...current,
    rolloutTypes
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function declineRolloutPromotion(rolloutType: AgentRolloutType): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const rolloutTypes = normalizeRolloutTypes(current.rolloutTypes);
  rolloutTypes[rolloutType] = {
    ...rolloutTypes[rolloutType],
    promotionDeclinedAtCount: rolloutTypes[rolloutType].succeededCount
  };
  const next: AgentSuggestionsStoredState = {
    ...current,
    rolloutTypes
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function revertRolloutTypeToTrial(
  rolloutType: AgentRolloutType,
  now: number = Date.now()
): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const rolloutTypes = normalizeRolloutTypes(current.rolloutTypes);
  rolloutTypes[rolloutType] = {
    ...rolloutTypes[rolloutType],
    mode: 'trial',
    revertedAt: now,
    promotionDeclinedAtCount: rolloutTypes[rolloutType].succeededCount
  };
  const next: AgentSuggestionsStoredState = {
    ...current,
    rolloutTypes
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function restoreDismissedOrSnoozedSuggestion(id: string): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const nextSnoozed = { ...current.snoozed };
  const nextDismissed = { ...current.dismissed };
  delete nextSnoozed[id];
  delete nextDismissed[id];
  const next: AgentSuggestionsStoredState = {
    ...current,
    snoozed: nextSnoozed,
    dismissed: nextDismissed
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function clearAllSnoozedAndDismissed(): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const next: AgentSuggestionsStoredState = {
    ...current,
    snoozed: {},
    dismissed: {}
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function recordAgentUndoAction(record: AgentUndoRecord): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const next: AgentSuggestionsStoredState = {
    ...current,
    undoHistory: [record, ...current.undoHistory].slice(0, 30)
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function markAgentUndoExecuted(undoId: string, now: number = Date.now()): AgentSuggestionsStoredState {
  const current = loadAgentSuggestionsState();
  const rec = current.undoHistory.find((item) => item.undoId === undoId);
  const rolloutTypes = normalizeRolloutTypes(current.rolloutTypes);
  if (rec && !rec.undoneAt) {
    const rType = inferRolloutTypeFromUndo(rec);
    rolloutTypes[rType] = {
      ...rolloutTypes[rType],
      succeededCount: Math.max(0, rolloutTypes[rType].succeededCount - 1),
      undoneCount: rolloutTypes[rType].undoneCount + 1
    };
  }
  const next: AgentSuggestionsStoredState = {
    ...current,
    rolloutTypes,
    undoHistory: current.undoHistory.map((item) =>
      item.undoId === undoId ? { ...item, undoneAt: now } : item
    )
  };
  saveAgentSuggestionsState(next);
  return next;
}

export function isSuggestionHidden(
  id: string,
  state: AgentSuggestionsStoredState,
  now: number = Date.now()
): boolean {
  if (id in state.dismissed) return true;
  const snooze = state.snoozed[id];
  if (snooze && snooze.until > now) return true;
  return false;
}
