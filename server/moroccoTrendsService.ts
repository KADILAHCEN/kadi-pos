import { GoogleGenAI } from '@google/genai';

export type MoroccoTrendCategoryId =
  | 'all'
  | 'food'
  | 'cleaning'
  | 'beauty'
  | 'care'
  | 'home_baby';

export type MoroccoTrendSpecificCategory = Exclude<MoroccoTrendCategoryId, 'all'>;

export interface TrendSingleSourceSignal {
  detected: boolean;
  signalSummaryAr: string;
}

export interface TrendThreeSourceVerification {
  instagram: TrendSingleSourceSignal;
  facebook: TrendSingleSourceSignal;
  google: TrendSingleSourceSignal;
  confirmedSourcesCount: number;
  comparisonConclusionAr: string;
}

export interface MoroccoTrendItem {
  id: string;
  nameAr: string;
  nameFr: string;
  category: MoroccoTrendSpecificCategory;
  categoryLabelAr: string;
  trendReasonAr: string;
  whyFastMovingSmallShopAr: string;
  turnoverSpeed: 'very_fast' | 'fast';
  suggestedSellPriceMin: number;
  suggestedSellPriceMax: number;
  estimatedCostMin: number;
  estimatedCostMax: number;
  estimatedMarginPct: number;
  packSizeHint: string;
  sourcingHintAr: string;
  searchKeywords: string[];
  sourceVerification: TrendThreeSourceVerification;
}

export interface GroundedWebSource {
  url: string;
  title?: string;
  sourceChannel?: 'instagram' | 'facebook' | 'google';
}

export interface ThreeSourceChannelBreakdown {
  instagram: {
    labelAr: string;
    roleAr: string;
    sources: GroundedWebSource[];
  };
  facebook: {
    labelAr: string;
    roleAr: string;
    sources: GroundedWebSource[];
  };
  google: {
    labelAr: string;
    roleAr: string;
    sources: GroundedWebSource[];
  };
}

export interface MoroccoTrendsSearchResult {
  generatedAt: string;
  focusCategory: MoroccoTrendCategoryId;
  summaryAr: string;
  comparisonNoteAr: string;
  rejectedSingleSourceCount: number;
  items: MoroccoTrendItem[];
  webSources: GroundedWebSource[];
  sourceBreakdown: ThreeSourceChannelBreakdown;
}

export const MOROCCO_TREND_CATEGORY_LABELS: Record<MoroccoTrendCategoryId, string> = {
  all: 'جميع الفئات الاستهلاكية',
  food: 'المنتجات الغذائية والمشروبات',
  cleaning: 'مواد النظافة والغسيل',
  beauty: 'التجميل والعطور الاقتصادية',
  care: 'العناية الشخصية (البشرة والشعر)',
  home_baby: 'منتجات الدار والأطفال'
};

function safeParseJson<T>(rawText: string, fallback: T): T {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return fallback;
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

export function normalizeTrendCategory(raw: unknown): MoroccoTrendSpecificCategory {
  const s = String(raw || '').toLowerCase().trim();
  if (s === 'cleaning' || /(clean|hygiene|detergent|نظاف|غسيل)/.test(s)) return 'cleaning';
  if (s === 'beauty' || /(beauty|cosmetic|makeup|parfum|تجميل|مكياج|عطر)/.test(s)) return 'beauty';
  if (s === 'care' || /(care|skincare|hair|body|عناي|بشر|شعر)/.test(s)) return 'care';
  if (s === 'home_baby' || /(home|baby|kid|infant|دار|منزل|اطفال|رضع|حفاض)/.test(s)) return 'home_baby';
  return 'food';
}

export function extractGroundedWebSourcesFromSteps(
  steps: unknown,
  sourceChannel?: 'instagram' | 'facebook' | 'google'
): GroundedWebSource[] {
  if (!Array.isArray(steps)) return [];
  const dedup = new Map<string, GroundedWebSource>();

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const rec = step as Record<string, unknown>;
    if (rec.type === 'model_output' && Array.isArray(rec.content)) {
      for (const block of rec.content) {
        if (!block || typeof block !== 'object') continue;
        const b = block as Record<string, unknown>;
        if (b.type === 'text' && Array.isArray(b.annotations)) {
          for (const ann of b.annotations) {
            if (!ann || typeof ann !== 'object') continue;
            const a = ann as Record<string, unknown>;
            if (a.type === 'url_citation' && typeof a.url === 'string' && a.url.trim()) {
              const url = a.url.trim();
              if (!dedup.has(url)) {
                dedup.set(url, {
                  url,
                  title: typeof a.title === 'string' && a.title.trim() ? a.title.trim() : undefined,
                  ...(sourceChannel ? { sourceChannel } : {})
                });
              }
            }
          }
        }
      }
    }
  }

  return Array.from(dedup.values()).slice(0, 12);
}

function normalizeSourceSignal(
  rawSignal: unknown,
  fallbackDetected: boolean,
  fallbackText: string
): TrendSingleSourceSignal {
  if (rawSignal && typeof rawSignal === 'object') {
    const rec = rawSignal as Record<string, unknown>;
    const summary = String(rec.signalSummaryAr || rec.summaryAr || rec.evidence || '').trim();
    const detected =
      typeof rec.detected === 'boolean'
        ? rec.detected
        : Boolean(summary && !/(غير مؤكد|ما لقيناش|لا يوجد|ضعيف)/i.test(summary));
    return {
      detected,
      signalSummaryAr: summary || (detected ? fallbackText : 'إشارة ضعيفة أو غير مؤكدة فهاد المصدر.')
    };
  }
  return {
    detected: fallbackDetected,
    signalSummaryAr: fallbackDetected ? fallbackText : 'غير مؤكد فهاد المصدر.'
  };
}

export interface SanitizeTrendsOutcome {
  items: MoroccoTrendItem[];
  rejectedSingleSourceCount: number;
}

export function sanitizeMoroccoTrendItemsWithStats(
  rawItems: unknown,
  focusCategory: MoroccoTrendCategoryId,
  options?: { minConfirmedSources?: number }
): SanitizeTrendsOutcome {
  if (!Array.isArray(rawItems)) return { items: [], rejectedSingleSourceCount: 0 };
  const minConfirmedSources = options?.minConfirmedSources ?? 2;
  const out: MoroccoTrendItem[] = [];
  const seenNames = new Set<string>();
  let rejectedSingleSourceCount = 0;

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;

    const nameAr = String(rec.nameAr || rec.name || '').trim().slice(0, 140);
    const nameFr = String(rec.nameFr || rec.brandName || nameAr).trim().slice(0, 140);
    if (!nameAr) continue;

    const category = normalizeTrendCategory(rec.category);
    if (focusCategory !== 'all' && category !== focusCategory) {
      continue;
    }

    const dedupKey = `${category}:${nameAr.toLowerCase()}`;
    if (seenNames.has(dedupKey)) continue;

    const sellMin = Math.max(1, Number(rec.suggestedSellPriceMin) || 10);
    const sellMax = Math.max(sellMin, Number(rec.suggestedSellPriceMax) || Math.round(sellMin * 1.4));

    // Reject expensive or bulky non-small-shop items
    if (sellMin > 220) continue;

    const rawVerif =
      rec.sourceVerification && typeof rec.sourceVerification === 'object'
        ? (rec.sourceVerification as Record<string, unknown>)
        : {};

    const instagram = normalizeSourceSignal(
      rawVerif.instagram,
      false,
      'طندونس مبكر ورواج فـ Reels وحسابات إنستغرام المغرب.'
    );
    const facebook = normalizeSourceSignal(
      rawVerif.facebook,
      false,
      'إعلانات نشطة ومبيعات فصفحات ومجموعات فيسبوك المغرب.'
    );
    const google = normalizeSourceSignal(
      rawVerif.google,
      false,
      'نية شراء وبحث متزايد على الثمن ونقط البيع فجوجل المغرب.'
    );

    const confirmedSourcesCount = [instagram.detected, facebook.detected, google.detected].filter(
      Boolean
    ).length;

    // Cross-source gate: reject single-source hype that wasn't confirmed across at least 2 sources
    if (confirmedSourcesCount < minConfirmedSources) {
      rejectedSingleSourceCount += 1;
      continue;
    }

    seenNames.add(dedupKey);

    const costMin = Math.max(
      0.5,
      Number(rec.estimatedCostMin) || Number((sellMin * 0.72).toFixed(2))
    );
    const costMax = Math.max(
      costMin,
      Number(rec.estimatedCostMax) || Number((sellMax * 0.75).toFixed(2))
    );
    const avgSell = (sellMin + sellMax) / 2;
    const avgCost = (costMin + costMax) / 2;
    const computedMargin =
      avgSell > 0 ? Math.max(5, Math.min(65, Math.round(((avgSell - avgCost) / avgSell) * 100))) : 20;
    const estimatedMarginPct =
      Number.isFinite(Number(rec.estimatedMarginPct)) && Number(rec.estimatedMarginPct) > 0
        ? Math.min(65, Math.round(Number(rec.estimatedMarginPct)))
        : computedMargin;

    const turnoverSpeed: 'very_fast' | 'fast' =
      String(rec.turnoverSpeed || '').toLowerCase() === 'very_fast' ? 'very_fast' : 'fast';

    const keywords = Array.isArray(rec.searchKeywords)
      ? rec.searchKeywords
          .filter((k): k is string => typeof k === 'string' && k.trim().length > 1)
          .slice(0, 8)
      : [];

    const activeSourceNames: string[] = [];
    if (instagram.detected) activeSourceNames.push('إنستغرام');
    if (facebook.detected) activeSourceNames.push('فيسبوك');
    if (google.detected) activeSourceNames.push('جوجل');

    const comparisonConclusionAr =
      String(rawVerif.comparisonConclusionAr || '').trim() ||
      `تأكدت صلاحيتو عبر ${confirmedSourcesCount}/3 مصادر (${activeSourceNames.join(' + ')}) بفضل رواج المحتوى وطلب الشراء الفعلي فالمغرب.`;

    out.push({
      id: `trend-${category}-${i + 1}-${Date.now().toString(36)}`,
      nameAr,
      nameFr,
      category,
      categoryLabelAr: MOROCCO_TREND_CATEGORY_LABELS[category],
      trendReasonAr:
        String(rec.trendReasonAr || 'طلب متزايد حالياً في السوق المغربي ومواقع التواصل الاجتماعي.').trim(),
      whyFastMovingSmallShopAr:
        String(
          rec.whyFastMovingSmallShopAr ||
            'ثمن اقتصادي، شراء يومي متكرر، وحجم صغير كيصلح لرفوف المحل الصغير.'
        ).trim(),
      turnoverSpeed,
      suggestedSellPriceMin: Number(sellMin.toFixed(2)),
      suggestedSellPriceMax: Number(sellMax.toFixed(2)),
      estimatedCostMin: Number(costMin.toFixed(2)),
      estimatedCostMax: Number(costMax.toFixed(2)),
      estimatedMarginPct,
      packSizeHint: String(rec.packSizeHint || 'حبة / عبوة اقتصادية').trim(),
      sourcingHintAr: String(
        rec.sourcingHintAr || 'متوفر عند تجار الجملة والموزعين المعتمدين (درب عمر / أسواق الجملة).'
      ).trim(),
      searchKeywords: Array.from(new Set([nameAr, nameFr, ...keywords])).slice(0, 8),
      sourceVerification: {
        instagram,
        facebook,
        google,
        confirmedSourcesCount,
        comparisonConclusionAr
      }
    });
  }

  // Always prioritize 3/3 confirmed trends before 2/3
  out.sort((a, b) => {
    const sc = b.sourceVerification.confirmedSourcesCount - a.sourceVerification.confirmedSourcesCount;
    if (sc !== 0) return sc;
    if (a.turnoverSpeed !== b.turnoverSpeed) return a.turnoverSpeed === 'very_fast' ? -1 : 1;
    return b.estimatedMarginPct - a.estimatedMarginPct;
  });

  return { items: out, rejectedSingleSourceCount };
}

export function sanitizeMoroccoTrendItems(
  rawItems: unknown,
  focusCategory: MoroccoTrendCategoryId
): MoroccoTrendItem[] {
  return sanitizeMoroccoTrendItemsWithStats(rawItems, focusCategory).items;
}

const TRENDS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    summaryAr: {
      type: 'string',
      description:
        'Crisp 2-3 sentence Moroccan Darija summary comparing Instagram early trends, Facebook Morocco ads/selling, and Google buying intent.'
    },
    comparisonNoteAr: {
      type: 'string',
      description:
        'Short explanation of how weak 1-source hype items were filtered out after cross-comparing Instagram, Facebook, and Google.'
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          nameAr: { type: 'string' },
          nameFr: { type: 'string' },
          category: {
            type: 'string',
            enum: ['food', 'cleaning', 'beauty', 'care', 'home_baby']
          },
          trendReasonAr: { type: 'string' },
          whyFastMovingSmallShopAr: { type: 'string' },
          turnoverSpeed: {
            type: 'string',
            enum: ['very_fast', 'fast']
          },
          suggestedSellPriceMin: { type: 'number' },
          suggestedSellPriceMax: { type: 'number' },
          estimatedCostMin: { type: 'number' },
          estimatedCostMax: { type: 'number' },
          estimatedMarginPct: { type: 'number' },
          packSizeHint: { type: 'string' },
          sourcingHintAr: { type: 'string' },
          searchKeywords: {
            type: 'array',
            items: { type: 'string' }
          },
          sourceVerification: {
            type: 'object',
            properties: {
              instagram: {
                type: 'object',
                properties: {
                  detected: { type: 'boolean' },
                  signalSummaryAr: { type: 'string' }
                },
                required: ['detected', 'signalSummaryAr']
              },
              facebook: {
                type: 'object',
                properties: {
                  detected: { type: 'boolean' },
                  signalSummaryAr: { type: 'string' }
                },
                required: ['detected', 'signalSummaryAr']
              },
              google: {
                type: 'object',
                properties: {
                  detected: { type: 'boolean' },
                  signalSummaryAr: { type: 'string' }
                },
                required: ['detected', 'signalSummaryAr']
              },
              comparisonConclusionAr: { type: 'string' }
            },
            required: ['instagram', 'facebook', 'google', 'comparisonConclusionAr']
          }
        },
        required: [
          'nameAr',
          'nameFr',
          'category',
          'trendReasonAr',
          'whyFastMovingSmallShopAr',
          'turnoverSpeed',
          'suggestedSellPriceMin',
          'suggestedSellPriceMax',
          'estimatedCostMin',
          'estimatedCostMax',
          'packSizeHint',
          'sourcingHintAr',
          'sourceVerification'
        ]
      }
    }
  },
  required: ['summaryAr', 'comparisonNoteAr', 'items']
};

async function runSingleGroundedChannelDiscovery(params: {
  ai: GoogleGenAI;
  model: string;
  channel: 'instagram' | 'facebook' | 'google';
  focusCategory: MoroccoTrendCategoryId;
  customQuery: string;
  todayIso: string;
}): Promise<{ channel: 'instagram' | 'facebook' | 'google'; text: string; sources: GroundedWebSource[] }> {
  const { ai, model, channel, focusCategory, customQuery, todayIso } = params;

  const catHint =
    focusCategory === 'all'
      ? 'المنتجات الغذائية، النظافة، التجميل، العناية، منتجات الدار والأطفال'
      : MOROCCO_TREND_CATEGORY_LABELS[focusCategory];
  const customHint = customQuery ? ` (تخصيص: ${customQuery})` : '';

  const channelPrompt =
    channel === 'instagram'
      ? `Search live using Google Search (including site:instagram.com and Moroccan Instagram Reels / beauty / grocery / mom / home creators in Morocco around ${todayIso}) for EARLY TRENDING FMCG products in Morocco across: ${catHint}${customHint}.
Focus strictly on small, affordable fast-moving retail products (3-120 DH) gaining viral early traction on Moroccan Instagram. List 10-15 concrete products with exact commercial names and why they are emerging on Instagram Morocco.`
      : channel === 'facebook'
      ? `Search live using Google Search (including site:facebook.com, Moroccan Facebook Ads / pages / Marketplace / "الدفع عند الاستلام" / "التوصيل مجاني" / wholesale & retail promos in Morocco around ${todayIso}) for actively ADVERTISED AND SOLD FMCG products in Morocco across: ${catHint}${customHint}.
Focus on small, affordable fast-moving retail products (3-120 DH) that Moroccan merchants/pages are actively promoting and selling right now. List 10-15 concrete products with commercial names and Facebook selling signals.`
      : `Search live using Google Search (Moroccan shopping search intent: "ثمن ... المغرب", Jumia Maroc, Marjane, BIM, Carrefour Maroc, parapharmacies, and wholesale search demand around ${todayIso}) to confirm REAL BUYING INTENT in Morocco across: ${catHint}${customHint}.
Focus on compact, everyday fast-moving products (3-120 DH) that Moroccan shoppers actively search to buy. List 10-15 concrete products with approximate retail price in DH and buying-intent signals.`;

  try {
    const interaction = await ai.interactions.create({
      model,
      input: channelPrompt,
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: 'low' } as never,
      store: false
    });
    const text = (interaction.output_text || '').trim();
    const sources = extractGroundedWebSourcesFromSteps(interaction.steps, channel);
    return { channel, text, sources };
  } catch (err) {
    console.warn(`Grounded ${channel} discovery warning:`, err);
    return { channel, text: '', sources: [] };
  }
}

export async function searchMoroccoLiveTrends(params: {
  ai: GoogleGenAI;
  model?: string;
  focusCategory?: MoroccoTrendCategoryId;
  customQuery?: string;
  existingProductNamesSample?: string[];
}): Promise<MoroccoTrendsSearchResult> {
  const {
    ai,
    model = 'gemini-helium',
    focusCategory = 'all',
    customQuery = '',
    existingProductNamesSample = []
  } = params;

  const todayIso = new Date().toISOString().slice(0, 10);

  // Step 1: Run 3 parallel live Google Search grounded discoveries (Instagram, Facebook, Google)
  const [igPass, fbPass, googlePass] = await Promise.all([
    runSingleGroundedChannelDiscovery({
      ai,
      model,
      channel: 'instagram',
      focusCategory,
      customQuery,
      todayIso
    }),
    runSingleGroundedChannelDiscovery({
      ai,
      model,
      channel: 'facebook',
      focusCategory,
      customQuery,
      todayIso
    }),
    runSingleGroundedChannelDiscovery({
      ai,
      model,
      channel: 'google',
      focusCategory,
      customQuery,
      todayIso
    })
  ]);

  const categoryScopeText =
    focusCategory === 'all'
      ? `Cover ALL 5 Moroccan consumer categories (at least 2-3 verified products per category = 12 to 18 items total):
1) "food": المنتجات الغذائية والمشروبات والسناك
2) "cleaning": مواد النظافة والغسيل
3) "beauty": التجميل والعطور الاقتصادية
4) "care": العناية الشخصية (الشعر والبشرة والأسنان)
5) "home_baby": منتجات الدار والأطفال والرضع`
      : `Focus deeply ONLY on category "${focusCategory}" (${MOROCCO_TREND_CATEGORY_LABELS[focusCategory]}) and select 8 to 12 verified fast-moving products.`;

  const sampleContext =
    existingProductNamesSample.length > 0
      ? `\nExisting small shop items (for context): ${existingProductNamesSample.slice(0, 35).join('، ')}.`
      : '';

  const customDirective = customQuery.trim()
    ? `\nMerchant focus query: "${customQuery.trim()}"`
    : '';

  // Step 2: Cross-compare the 3 sources (with Google Search tool available for extra verification) BEFORE suggesting any product
  const systemInstruction = `You are a Moroccan Retail & FMCG Market Verification Analyst for a small neighborhood retail shop ("محل تجاري صغير / حانوت / مينيماركت / مواد التجميل والنظافة").
Today's date is ${todayIso}.

You just gathered live findings from THREE distinct Moroccan signals:
1. Instagram (الطندونس المبكر / Reels & creators)
2. Facebook (الإعلانات الممولة والبيع المباشر في المغرب)
3. Google (تأكيد نية الشراء والبحث على الثمن ونقط البيع في المغرب)

MANDATORY CROSS-COMPARISON PROTOCOL BEFORE SUGGESTING ANY PRODUCT:
- Compare every candidate across ALL THREE sources (Instagram, Facebook, Google).
- REJECT weak single-source hype products that have viral attention in only 1 place without active Facebook selling or Google buying intent.
- Only suggest products confirmed across AT LEAST 2 of the 3 sources (ideally all 3/3!), AND strictly fast-moving ("كيدور بسرعة") and fit for a small neighborhood shop (compact shelf footprint, affordable 3–120 DH Moroccan retail price, repeat purchase).
- In "sourceVerification", honestly fill instagram/facebook/google { detected, signalSummaryAr } + "comparisonConclusionAr" explaining the 3-source comparison result.

Output ONLY valid JSON matching the schema, written in clear Moroccan retail Arabic/Darija with exact commercial French/brand names in "nameFr".`;

  const comparisonPrompt = `قارن بين نتائج هاد الثلاثة مصادر اللي تقلبو دابا في الإنترنت المغربي (${todayIso}) قبل ما تقترح أي منتج:

=== 1) إنستغرام (الطندونس المبكر في المغرب) ===
${igPass.text || '(نتائج إنستغرام غير متوفرة — استعمل أداة google_search للتحقق)'}

=== 2) فيسبوك (الإعلانات والبيع الفعلي في المغرب) ===
${fbPass.text || '(نتائج فيسبوك غير متوفرة — استعمل أداة google_search للتحقق)'}

=== 3) جوجل المغرب (تأكيد نية الشراء والأسعار) ===
${googlePass.text || '(نتائج جوجل غير متوفرة — استعمل أداة google_search للتحقق)'}

المطلوب:
${categoryScopeText}${customDirective}${sampleContext}
اختر غير المنتجات السريعة الدوران اللي كتصلح لمحل تجاري صغير واللي تثبتت بالمقارنة بين المصادر الثلاثة (على الأقل 2 من 3 مصادر، والأولوية لـ 3/3).`;

  let rawText = '';
  let synthesisSteps: unknown[] = [];

  try {
    const interaction = await ai.interactions.create({
      model,
      input: comparisonPrompt,
      system_instruction: systemInstruction,
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: 'low' } as never,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: TRENDS_RESPONSE_SCHEMA
      } as never,
      store: false
    });
    rawText = (interaction.output_text || '').trim();
    synthesisSteps = Array.isArray(interaction.steps) ? interaction.steps : [];
  } catch (structuredErr) {
    console.warn('Structured 3-source synthesis fell back to plain JSON prompt:', structuredErr);
    const interaction = await ai.interactions.create({
      model,
      input: `${comparisonPrompt}\n\nReturn ONLY raw JSON with keys "summaryAr", "comparisonNoteAr", and "items" (including sourceVerification.instagram/facebook/google { detected, signalSummaryAr } and comparisonConclusionAr).`,
      system_instruction: systemInstruction,
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: 'low' } as never,
      store: false
    });
    rawText = (interaction.output_text || '').trim();
    synthesisSteps = Array.isArray(interaction.steps) ? interaction.steps : [];
  }

  const parsed = safeParseJson<{
    summaryAr?: string;
    comparisonNoteAr?: string;
    items?: unknown[];
  }>(rawText, {});

  const { items, rejectedSingleSourceCount } = sanitizeMoroccoTrendItemsWithStats(
    parsed.items,
    focusCategory,
    { minConfirmedSources: 2 }
  );

  const synthesisGoogleSources = extractGroundedWebSourcesFromSteps(synthesisSteps, 'google');

  const dedupByUrl = (list: GroundedWebSource[]) => {
    const m = new Map<string, GroundedWebSource>();
    for (const s of list) {
      if (s?.url && !m.has(s.url)) m.set(s.url, s);
    }
    return Array.from(m.values());
  };

  const igSources = dedupByUrl(igPass.sources);
  const fbSources = dedupByUrl(fbPass.sources);
  const ggSources = dedupByUrl([...googlePass.sources, ...synthesisGoogleSources]);
  const allWebSources = dedupByUrl([...igSources, ...fbSources, ...ggSources]).slice(0, 18);

  const threeOfThreeCount = items.filter(
    (it) => it.sourceVerification.confirmedSourcesCount === 3
  ).length;

  return {
    generatedAt: new Date().toISOString(),
    focusCategory,
    summaryAr:
      String(parsed.summaryAr || '').trim() ||
      (items.length > 0
        ? `تمت مقارنة إنستغرام وفيسبوك وجوجل: ${items.length} منتوج سريع الدوران مؤكد لمحل صغير (${threeOfThreeCount} مؤكد فالمصادر الثلاثة).`
        : 'تعذر إيجاد منتجات مؤكدة عبر المصادر الثلاثة دابا، عاود المحاولة.'),
    comparisonNoteAr:
      String(parsed.comparisonNoteAr || '').trim() ||
      `تمت مقارنة كل منتج بين الطندونس المبكر (إنستغرام)، الإعلانات والبيع الفعلي (فيسبوك)، ونية الشراء (جوجل)${
        rejectedSingleSourceCount > 0
          ? ` — وتم استبعاد ${rejectedSingleSourceCount} منتج ضعيف ظاهر في مصدر واحد فقط.`
          : '.'
      }`,
    rejectedSingleSourceCount,
    items,
    webSources: allWebSources,
    sourceBreakdown: {
      instagram: {
        labelAr: 'إنستغرام',
        roleAr: 'طندونس مبكر وReels',
        sources: igSources
      },
      facebook: {
        labelAr: 'فيسبوك',
        roleAr: 'إعلانات وبيع في المغرب',
        sources: fbSources
      },
      google: {
        labelAr: 'جوجل',
        roleAr: 'تأكيد نية الشراء',
        sources: ggSources
      }
    }
  };
}
