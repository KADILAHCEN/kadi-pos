import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  createApiCallerProofMiddleware,
  createSecurityRouter,
  sameOriginGuard
} from './server/securityRouter.ts';
import { createCloudinaryRouter } from './server/cloudinaryRouter.ts';
import {
  ASSISTANT_READONLY_TOOLS,
  executeReadOnlyDatabaseTool,
  type AssistantLocalRecordsPayload,
  type ToolExecutionSummary
} from './server/assistantDbTools.ts';
import {
  extractGroundedWebSourcesFromSteps,
  searchMoroccoLiveTrends,
  type GroundedWebSource,
  type MoroccoTrendCategoryId
} from './server/moroccoTrendsService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_CHAT_MODEL = 'gemini-helium';
const GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const GEMINI_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

function safeParseGeminiJson<T>(rawText: string, fallback: T): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return fallback;
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');

    if (
      firstBracket !== -1 &&
      lastBracket > firstBracket &&
      (firstBrace === -1 || firstBracket < firstBrace)
    ) {
      try {
        return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1)) as T;
      } catch {
        // fall through to object extraction
      }
    }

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

const AI_RATE_LIMIT_WINDOW_MS = 60_000;
const AI_RATE_LIMIT_MAX_REQUESTS = 45;
const aiRateLimitMap = new Map<string, number[]>();

setInterval(() => {
  const cutoff = Date.now() - AI_RATE_LIMIT_WINDOW_MS;
  for (const [key, timestamps] of aiRateLimitMap.entries()) {
    const recent = timestamps.filter((t) => t > cutoff);
    if (recent.length === 0) {
      aiRateLimitMap.delete(key);
    } else {
      aiRateLimitMap.set(key, recent);
    }
  }
}, 120_000).unref?.();

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function aiRateLimiter(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const now = Date.now();
  const cutoff = now - AI_RATE_LIMIT_WINDOW_MS;
  const ip = getClientIp(req);
  const recent = (aiRateLimitMap.get(ip) || []).filter((t) => t > cutoff);

  if (recent.length >= AI_RATE_LIMIT_MAX_REQUESTS) {
    const oldest = recent[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + AI_RATE_LIMIT_WINDOW_MS - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      error: 'Too many AI requests. Please wait a moment and try again.',
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfterSeconds: retryAfterSec
    });
  }

  recent.push(now);
  aiRateLimitMap.set(ip, recent);
  return next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '25mb' }));
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const targetPath =
      process.env.NODE_ENV === 'production'
        ? path.resolve(__dirname, 'dist/.well-known/assetlinks.json')
        : path.resolve(__dirname, 'public/.well-known/assetlinks.json');
    res.sendFile(targetPath, (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'assetlinks.json not found' });
      }
    });
  });
  if (process.env.NODE_ENV === 'production') {
    app.get('/app-version.json', (_req, res) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.sendFile(path.resolve(__dirname, 'dist/app-version.json'), (err) => {
        if (err && !res.headersSent) {
          res.status(404).json({ error: 'app-version.json not found' });
        }
      });
    });
  }
  const securityStatePath = path.resolve(__dirname, '.kadi-security-state.json');
  const { router: securityRouter, state: securityState } = createSecurityRouter(undefined, {
    persistencePath: securityStatePath
  });
  const apiCallerProofGuard = createApiCallerProofMiddleware(securityState);
  app.use('/api', securityRouter);
  app.use(
    '/api',
    createCloudinaryRouter({
      securityState,
      enforceCallerProof: true
    })
  );
  app.use('/api/ai', sameOriginGuard, apiCallerProofGuard, aiRateLimiter);

  app.post('/api/ai/analyze', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'MISSING_API_KEY'
      });
    }

    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        storeSummary?: Record<string, unknown>;
        language?: 'ar' | 'fr' | 'en';
      };
      const storeSummary =
        body.storeSummary && typeof body.storeSummary === 'object' && !Array.isArray(body.storeSummary)
          ? body.storeSummary
          : {};
      const language: 'ar' | 'fr' | 'en' =
        body.language === 'fr' || body.language === 'en' ? body.language : 'ar';

      const summaryJson = JSON.stringify(storeSummary, null, 2);
      if (summaryJson.length > 150_000) {
        return res.status(413).json({ error: 'storeSummary payload is too large' });
      }

      const langLabel =
        language === 'ar' ? 'Arabic (Moroccan business & retail finance context)' : language === 'fr' ? 'French' : 'English';

      const systemInstruction = `You are a senior retail financial analyst, Moroccan tax consultant (CPU / Patente / CNSS AMO & Retirement / Trade Zakat), and grocery POS profitability strategist.
Respond strictly in ${langLabel}.
Analyze the store's real POS numbers provided in JSON and deliver concrete, high-ROI, actionable recommendations focused on:
1) Increasing net profit margins & pricing/mix optimization
2) Reducing inventory waste & expiring/dead stock
3) Financial & tax planning (Moroccan CPU tax, annual Patente, CNSS AMO/Retirement, Zakat Nisab, expense control)
4) Customer credit ledger risk & cashflow acceleration.
Keep every point specific to the actual metrics provided, concise, and practical.`;

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Store Financial & Operational Snapshot:\n${JSON.stringify(storeSummary || {}, null, 2)}`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              healthScore: {
                type: Type.INTEGER,
                description: 'Overall financial & operational health score from 0 to 100.'
              },
              executiveSummary: {
                type: Type.STRING,
                description: '2-3 sentence executive diagnosis of store performance.'
              },
              taxAdvisory: {
                type: Type.STRING,
                description: 'Specific tax & Patente & CNSS optimization guidance.'
              },
              growthForecast: {
                type: Type.STRING,
                description: 'Short 30-day revenue and net profit growth forecast.'
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    category: {
                      type: Type.STRING,
                      description: 'One of: margin, tax, waste, growth, cashflow'
                    },
                    impact: {
                      type: Type.STRING,
                      description: 'One of: high, medium'
                    },
                    driver: {
                      type: Type.STRING,
                      description: 'The specific metric or root cause driving this insight.'
                    },
                    action: {
                      type: Type.STRING,
                      description: 'Exact concrete step for the store owner to take.'
                    },
                    estimatedMonthlyImpact: {
                      type: Type.STRING,
                      description: 'Estimated financial impact in store currency.'
                    }
                  }
                }
              }
            }
          }
        }
      });

      const rawText = (response.text || '{}').trim();
      const parsed = safeParseGeminiJson<Record<string, unknown>>(rawText, {});
      return res.json({ analysis: parsed });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate AI financial analysis';
      console.error('Gemini analyze error:', error);
      return res.status(500).json({ error: message });
    }
  });

  const ALLOWED_READONLY_TOOLS = new Set(ASSISTANT_READONLY_TOOLS.map((t) => t.name));

  // Strictly READ-ONLY direct database search endpoint (used by automated tests & diagnostics)
  app.post('/api/ai/db-search', async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        tool?: unknown;
        args?: unknown;
        localRecords?: unknown;
      };
      const toolName = typeof body.tool === 'string' ? body.tool.trim() : '';
      if (!toolName || !ALLOWED_READONLY_TOOLS.has(toolName)) {
        return res.status(400).json({
          error: `Unsupported read-only tool: ${toolName || '(empty)'}`,
          allowedTools: Array.from(ALLOWED_READONLY_TOOLS)
        });
      }
      const args =
        body.args && typeof body.args === 'object' && !Array.isArray(body.args)
          ? (body.args as Record<string, unknown>)
          : {};
      const localRecords =
        body.localRecords && typeof body.localRecords === 'object' && !Array.isArray(body.localRecords)
          ? (body.localRecords as AssistantLocalRecordsPayload)
          : {};

      const result = await executeReadOnlyDatabaseTool(toolName, args, localRecords);
      return res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Database search failed';
      console.error('Read-only db-search error:', error);
      return res.status(500).json({ error: message });
    }
  });

  // Live Google Search grounded Moroccan FMCG trends scout for small retail shops
  app.post('/api/ai/morocco-trends', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'MISSING_API_KEY'
      });
    }

    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        category?: unknown;
        customQuery?: unknown;
        existingProductNames?: unknown;
      };

      const rawCat = typeof body.category === 'string' ? body.category.trim() : 'all';
      const allowedCategories = new Set<MoroccoTrendCategoryId>([
        'all',
        'food',
        'cleaning',
        'beauty',
        'care',
        'home_baby'
      ]);
      const focusCategory: MoroccoTrendCategoryId = allowedCategories.has(
        rawCat as MoroccoTrendCategoryId
      )
        ? (rawCat as MoroccoTrendCategoryId)
        : 'all';

      const customQuery =
        typeof body.customQuery === 'string' ? body.customQuery.trim().slice(0, 300) : '';

      const existingProductNamesSample = Array.isArray(body.existingProductNames)
        ? body.existingProductNames
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .slice(0, 50)
        : [];

      const result = await searchMoroccoLiveTrends({
        ai,
        model: GEMINI_CHAT_MODEL,
        focusCategory,
        customQuery,
        existingProductNamesSample
      });

      return res.json(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to search Moroccan market trends online';
      console.error('Morocco trends search error:', error);
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'MISSING_API_KEY'
      });
    }

    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        question?: unknown;
        history?: unknown;
        storeSummary?: Record<string, unknown>;
        localRecords?: unknown;
        language?: unknown;
        mode?: unknown;
      };
      const question = typeof body.question === 'string' ? body.question.trim().slice(0, 4000) : '';
      const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
      const history = rawHistory
        .filter(
          (m): m is { role: 'user' | 'assistant'; text: string } =>
            Boolean(m) &&
            typeof m === 'object' &&
            ((m as { role?: unknown }).role === 'user' || (m as { role?: unknown }).role === 'assistant') &&
            typeof (m as { text?: unknown }).text === 'string'
        )
        .map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
      const supabaseData =
        body.storeSummary && typeof body.storeSummary === 'object' && !Array.isArray(body.storeSummary)
          ? body.storeSummary
          : {};
      const localRecords: AssistantLocalRecordsPayload =
        body.localRecords && typeof body.localRecords === 'object' && !Array.isArray(body.localRecords)
          ? (body.localRecords as AssistantLocalRecordsPayload)
          : {};
      const language: 'ar' | 'fr' | 'en' =
        body.language === 'fr' || body.language === 'en' ? body.language : 'ar';

      if (!question) {
        return res.status(400).json({ error: 'Question is required' });
      }

      const langLabel =
        language === 'ar'
          ? 'Arabic (Moroccan retail Darija-friendly clear business Arabic)'
          : language === 'fr'
          ? 'French'
          : 'English';

      const transcript = history
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Store Owner' : 'AI Assistant'}: ${m.text}`)
        .join('\n');

      const systemInstruction = `You are Kadi POS Smart Store Assistant ("المساعد الذكي — باحث وقارئ لقاعدة البيانات فقط").
You have real READ-ONLY database search tools connected directly to Supabase (kadi_products, kadi_product_images, kadi_categories, sales, customers, credits, ear_requests, ear_archive) and the full local Kadi POS database (orders, customers, creditTransactions, suppliers, supplierInvoices, expenses, dues, remoteOrders, facebookPublishHistory, branches, branchTransfers, shifts, stockMovements, activityLogs, cpuRecords, staff without PINs).

Always respond in ${langLabel}.

CRITICAL MANDATORY RULES:
1. ALWAYS CALL A SEARCH TOOL BEFORE ANSWERING any question about products, prices, purchase cost (cost / prix_achat = 0 or NULL), missing images, missing barcodes, zero stock, low stock, expiring goods, selling below cost, categories, sales, purchases, customers, debts/credits, suppliers, expenses, dues, Shop Ear, remote orders, Facebook posts, branches, shifts, logs, staff, or row counts. NEVER answer from memory or say "ما كايناش هاد المعلومة مسجلة" without running the local search tool FIRST.
2. search_products executes the exact same local READ-ONLY search tool directly against the app's local database across ALL product fields (with Supabase fallback only if no local products snapshot was provided). Use search_products({ missing_cost: true }) for "ما عندهاش ثمن الشراء / 0 أو خاوي". Use search_products({ missing_image: true }) for "ما عندهاش صورة". Use search_products({ missing_barcode: true }) for "ما عندهاش باركود". Use search_products({ zero_stock: true }) for "الكمية ديالها 0".
2b. For ANY question about similar products, duplicate products, typos, or comparing two names (e.g. "فرماج hollande و hollandaids", "السلع المتشابهة", "المنتجات المكررة"), ALWAYS call find_similar_products FIRST. Explain the similarity percentage and reasons clearly, show product details (name, barcode, cost, price, stock, image status), and NEVER merge or edit automatically.
3. PRODUCT RESULT FORMAT: For every product returned from search_products, ALWAYS clearly include these exact details:
   - الاسم
   - الباركود
   - ثمن الشراء (specify "0" or "غير مسجل/خاوي" when null)
   - ثمن البيع
   - الكمية
   - الصورة: "كاينة" أو "ما كايناش"
   Also report the exact total_matched out of total_scanned, and if has_more is true explicitly state that these are the first returned_count results out of total_matched.
4. ZERO RESULTS RULE: If the tool returns total_matched === 0, you MUST explicitly say: "قلبت محلياً وما لقيت حتى نتيجة" and clearly show what criteria (criteria_used) you searched for.
5. STRICT READ-ONLY PERMISSION: You ONLY have read/search permissions and ZERO edit/delete/create/publish/execute permissions. If asked to modify, delete, add, publish, merge, or pay anything, refuse clearly: "عندي صلاحيات البحث والقراءة فقط، ممنوع التعديل أو الحذف أو التنفيذ بلا إذن منك."
6. INTERNET MOROCCO MARKET TRENDS (3-SOURCE COMPARISON): When the store owner asks about current trends in Morocco, internet consumer trends, or fast-moving products to bring into a small retail shop (الغذائية، النظافة، التجميل، العناية، الدار والأطفال), ALWAYS use google_search across THREE distinct signals and compare between them BEFORE suggesting ANY product:
   - Source 1 (إنستغرام): Early trend & viral Reels in Morocco.
   - Source 2 (فيسبوك): Active paid ads & direct selling on Moroccan Facebook pages/Marketplace.
   - Source 3 (جوجل): Google Morocco search & buying intent ("ثمن ...", Jumia/Marjane/BIM/Parapharmacie demand).
   Reject single-source hype; only recommend fast-turnover products suitable for a small neighborhood shop (affordable 3-120 DH retail, compact shelf space, repeat purchase) confirmed by at least 2 of the 3 sources (prioritize 3/3), clearly showing the comparison across Instagram vs Facebook vs Google for each item.
7. NEVER ask for, reveal, or fabricate PINs, pinHash, passwords, tokens, or API keys.`;

      const wantsWebTrends =
        /(طندونس|ترند|رائج|إنترنت|انترنت|النت|جوجل|إنستغرام|انستغرام|انستقرام|نية الشراء|السوق المغربي|شنو نجيب|تجميل|عناية|نظافة|أطفال|دار|trending|trend|tendance|maroc|internet|google|instagram)/i.test(
          question
        );

      const promptInput = `${
        Object.keys(supabaseData).length > 0
          ? `=== HIGH-LEVEL APP OVERVIEW (for orientation only — ALWAYS verify details with tools) ===\n${JSON.stringify(
              supabaseData
            ).slice(0, 12_000)}\n\n`
          : ''
      }${transcript ? `=== RECENT CONVERSATION ===\n${transcript}\n\n` : ''}=== STORE OWNER QUESTION ===\n${question}`;

      const shrinkToolOutputForLlm = (raw: Record<string, unknown>): Record<string, unknown> => {
        const clone: Record<string, unknown> = { ...raw };
        if (Array.isArray(raw.items)) {
          const maxForLlm = 30;
          clone.items = raw.items.slice(0, maxForLlm).map((item) => {
            if (!item || typeof item !== 'object') return item;
            const rec = item as Record<string, unknown>;
            const { image_url: _omitUrl, ...rest } = rec;
            return rest;
          });
          if (raw.items.length > maxForLlm) {
            clone.returned_count = maxForLlm;
            clone.has_more = true;
          }
        }
        return clone;
      };

      const toolsUsed: ToolExecutionSummary[] = [];
      const webSourcesMap = new Map<string, GroundedWebSource>();
      let replyText = '';
      const MAX_TOOL_ROUNDS = 4;
      const interactionTools = wantsWebTrends
        ? ([{ type: 'google_search' }, ...ASSISTANT_READONLY_TOOLS] as never)
        : (ASSISTANT_READONLY_TOOLS as never);

      try {
        if (ai.interactions && typeof ai.interactions.create === 'function') {
          type InteractionStep = Record<string, unknown>;
          const accumulatedSteps: InteractionStep[] = [];
          let currentInput: unknown = promptInput;

          for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
            const interaction = await ai.interactions.create({
              model: GEMINI_CHAT_MODEL,
              input: currentInput as never,
              system_instruction: systemInstruction,
              generation_config: { thinking_level: 'low' } as never,
              tools: interactionTools,
              store: false
            });

            const steps = (Array.isArray(interaction.steps) ? interaction.steps : []) as InteractionStep[];
            for (const src of extractGroundedWebSourcesFromSteps(steps)) {
              if (!webSourcesMap.has(src.url)) {
                webSourcesMap.set(src.url, src);
              }
            }
            const functionCalls = steps.filter(
              (s): s is { type: 'function_call'; id: string; name: string; arguments?: Record<string, unknown> } =>
                s && s.type === 'function_call' && typeof s.name === 'string' && typeof s.id === 'string'
            );

            if (functionCalls.length === 0) {
              replyText = (interaction.output_text || '').trim();
              break;
            }

            const resultSteps: InteractionStep[] = [];
            for (const call of functionCalls) {
              const executed = await executeReadOnlyDatabaseTool(call.name, call.arguments, localRecords);
              toolsUsed.push(executed.summary);
              resultSteps.push({
                type: 'function_result',
                call_id: call.id,
                name: call.name,
                result: JSON.stringify(shrinkToolOutputForLlm(executed.output))
              });
            }

            accumulatedSteps.push(...steps, ...resultSteps);
            currentInput = [
              { type: 'user_input', content: [{ type: 'text', text: promptInput }] },
              ...accumulatedSteps
            ];
          }
        }
      } catch (interactionsErr) {
        console.warn('Interactions tool loop error, trying generateContent function-calling fallback:', interactionsErr);
      }

      // Fallback using ai.models.generateContent with real function declarations (never fakes answers)
      if (!replyText) {
        const functionDeclarations = ASSISTANT_READONLY_TOOLS.map((t) => ({
          name: t.name,
          description: t.description,
          parametersJsonSchema: t.parameters
        }));

        const contents: Array<Record<string, unknown>> = [{ role: 'user', parts: [{ text: promptInput }] }];
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          const response = await ai.models.generateContent({
            model: GEMINI_CHAT_MODEL,
            contents: contents as never,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              tools: [{ functionDeclarations }]
            } as never
          });

          const fnCalls = Array.isArray(response.functionCalls) ? response.functionCalls : [];
          if (fnCalls.length === 0) {
            replyText = (response.text || '').trim();
            break;
          }

          const modelContent = response.candidates?.[0]?.content;
          if (modelContent) {
            contents.push(modelContent as unknown as Record<string, unknown>);
          }

          const fnResponseParts: Array<Record<string, unknown>> = [];
          for (const fc of fnCalls) {
            if (!fc?.name) continue;
            const executed = await executeReadOnlyDatabaseTool(
              fc.name,
              (fc.args as Record<string, unknown>) || {},
              localRecords
            );
            toolsUsed.push(executed.summary);
            fnResponseParts.push({
              functionResponse: {
                name: fc.name,
                response: shrinkToolOutputForLlm(executed.output)
              }
            });
          }
          contents.push({ role: 'user', parts: fnResponseParts });
        }
      }

      const webSources = Array.from(webSourcesMap.values());
      return res.json({
        reply: replyText,
        toolsUsed,
        ...(webSources.length > 0 ? { webSources } : {})
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate AI reply';
      console.error('Gemini chat error:', error);
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/voice-command', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'MISSING_API_KEY'
      });
    }

    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        transcript?: unknown;
        audioBase64?: unknown;
        audioMimeType?: unknown;
        existingProducts?: unknown;
        existingCustomers?: unknown;
      };
      const transcript = typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 4000) : '';
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : undefined;
      const audioMimeType =
        typeof body.audioMimeType === 'string' && body.audioMimeType.startsWith('audio/')
          ? body.audioMimeType
          : undefined;
      const existingProducts = Array.isArray(body.existingProducts)
        ? body.existingProducts.filter((v): v is string => typeof v === 'string').slice(0, 500)
        : [];
      const existingCustomers = Array.isArray(body.existingCustomers)
        ? body.existingCustomers.filter((v): v is string => typeof v === 'string').slice(0, 500)
        : [];

      if (!transcript && !audioBase64) {
        return res.status(400).json({ error: 'Transcript or audio is required' });
      }
      if (audioBase64 && audioBase64.length > 10_000_000) {
        return res.status(413).json({ error: 'Audio payload is too large' });
      }

      const systemInstruction = `You are a Moroccan Darija, Arabic, and French Voice POS Parser for Kadi POS.
Convert spoken Moroccan Darija commands (from text OR audio) into strict structured JSON with ZERO unnecessary rejections.
UNRESTRICTED RECORDING RULES:
- Accept ANY spoken customer name and ANY spoken product/item name (Moroccan Darija, Standard Arabic, Amazigh, French, English, brand names, weights, decimals like 0.5 or 1.5).
- NEVER reject an entry just because a price was omitted ("محمد خدا التيد" -> intent "record_sale", amountDirham: 0, let POS use catalog price).
- If the merchant speaks a free-form reminder, memo, name, or note that is not a structured transaction ("خصنا السكر غدا", "حسن بنعلي"), use intent "record_note" with "transcript" and "explanation" — NEVER return "unknown" unless the audio/text is completely empty!
- Support recording MULTIPLE products in one sentence via the "items" array.

CRITICAL CURRENCY RULE:
- Moroccan Riyal (ريال): 1 Dirham = 20 Riyal, so 100 Riyal = 5 Dirham (divide Riyal amount by 20 to get amountDirham).
- Example: "100 ريال" -> originalAmount: 100, originalCurrency: "riyal", amountDirham: 5.
- Example: "25 درهم" -> originalAmount: 25, originalCurrency: "dirham", amountDirham: 25.

SUPPORTED INTENTS:
1) "record_sale": Any purchase/credit/sale ("محمد خدا التيد ب 100 ريال", "فاطمة خدات 2 كيلو سكر ب 20 درهم والحليب ب 5 درهم", "محمد خدا التيد", "حليب 5 درهم").
2) "record_payment": e.g. "محمد خلص 200 ريال" -> customerName + amountDirham.
3) "set_cost_price": e.g. "التيد شريتو ب 60 ريال" -> productName + amountDirham.
4) "add_product": e.g. "زيد سلعة عصير ب 10 درهم" -> productName + optional amountDirham.
5) "add_customer": e.g. "زيد زبون رشيد بنعلي" -> customerName.
6) "record_note": Any free-form spoken memo, reminder, name, or unstructured voice entry.
7) "capture_photo": e.g. "زيد تصويرة ل التيد" -> productName.
8) "invoice_daily": e.g. "عطيني فاكتورة اليوم".
9) "invoice_monthly": e.g. "عطيني فاكتورة الشهر".
10) "invoice_customer": e.g. "عطيني فاكتورة محمد" -> customerName.
11) "ask_ai": Any question or request for advice/analysis/answer from the AI ("شحال ربحت اليوم؟", "شنو خاصني نشري؟", "واش عندي شي مشكل فالمخزون؟", "عطيني نصيحة", "كيفاش نحسب الضريبة؟"). Put the cleaned question in "transcript".

Known products (hint only, new goods allowed): ${existingProducts.slice(0, 500).join(', ')}
Known customers (hint only, new names allowed): ${existingCustomers.slice(0, 500).join(', ')}
If audio is provided, transcribe what was said verbatim into "transcript" in Arabic/Darija script.`;

      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
      if (audioBase64 && audioMimeType) {
        parts.push({
          inlineData: {
            data: audioBase64,
            mimeType: audioMimeType
          }
        });
      }
      if (transcript?.trim()) {
        parts.push({ text: `Spoken command transcript: ${transcript.trim()}` });
      } else {
        parts.push({ text: 'Transcribe and parse the Moroccan Darija voice recording without restrictions.' });
      }

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: parts,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intent: {
                type: Type.STRING,
                description:
                  'One of: record_sale, record_payment, set_cost_price, add_product, add_customer, record_note, capture_photo, invoice_daily, invoice_monthly, invoice_customer, ask_ai, unknown'
              },
              transcript: { type: Type.STRING },
              customerName: { type: Type.STRING },
              productName: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              amountDirham: { type: Type.NUMBER },
              originalAmount: { type: Type.NUMBER },
              originalCurrency: { type: Type.STRING, description: 'riyal or dirham' },
              paymentMethod: { type: Type.STRING, description: 'credit or cash' },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productName: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    amountDirham: { type: Type.NUMBER },
                    originalAmount: { type: Type.NUMBER },
                    originalCurrency: { type: Type.STRING }
                  }
                }
              },
              explanation: { type: Type.STRING, description: 'Short Arabic summary of understood action or note' }
            }
          }
        }
      });

      const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text || '{}', {
        intent: 'unknown'
      });
      return res.json({ command: parsed });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to parse voice command';
      console.error('Gemini voice command error:', error);
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/tts', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'MISSING_API_KEY'
      });
    }

    try {
      const { text, voiceName = 'Kore' } = req.body as {
        text?: string;
        voiceName?: string;
      };

      const cleaned = (text || '')
        .replace(/[`*_#>-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1400);

      if (!cleaned) {
        return res.status(400).json({ error: 'Text is required for TTS' });
      }

      const response = await ai.models.generateContent({
        model: GEMINI_TTS_MODEL,
        contents: cleaned,
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName }
            }
          }
        }
      });

      const part = response.candidates?.[0]?.content?.parts?.[0];
      const audioBase64 = part?.inlineData?.data;
      const mimeType = part?.inlineData?.mimeType || 'audio/wav';

      if (!audioBase64) {
        return res.status(500).json({ error: 'No audio returned from Gemini TTS' });
      }

      return res.json({ audioBase64, mimeType });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to synthesize AI speech';
      console.error('Gemini TTS error:', error);
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/transcribe', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'MISSING_API_KEY'
      });
    }

    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        audioBase64?: unknown;
        audioMimeType?: unknown;
        language?: unknown;
      };
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
      const audioMimeType =
        typeof body.audioMimeType === 'string' && body.audioMimeType.startsWith('audio/')
          ? body.audioMimeType
          : 'audio/webm';
      const language: 'ar' | 'fr' | 'en' =
        body.language === 'fr' || body.language === 'en' ? body.language : 'ar';

      if (!audioBase64) {
        return res.status(400).json({ error: 'audioBase64 is required' });
      }
      if (audioBase64.length > 10_000_000) {
        return res.status(413).json({ error: 'Audio payload is too large' });
      }

      const promptText =
        language === 'ar'
          ? 'فرّغ هذا التسجيل الصوتي نصياً بدقة بالدارجة المغربية أو العربية الفصحى كما نطق به المتحدث دون إضافة تعليقات.'
          : language === 'fr'
          ? 'Transcris fidèlement cet audio en texte sans commentaire.'
          : 'Transcribe this audio accurately into text without extra commentary.';

      const response = await ai.models.generateContent({
        model: GEMINI_TRANSCRIBE_MODEL,
        contents: [
          {
            inlineData: {
              mimeType: audioMimeType,
              data: audioBase64
            }
          },
          { text: promptText }
        ]
      });

      return res.json({ transcript: (response.text || '').trim() });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to transcribe audio';
      console.error('Gemini transcribe error:', error);
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/scan-purchase-invoice', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'خدمة الذكاء الاصطناعي غير مفعلة على السيرفر حالياً.',
        code: 'MISSING_API_KEY'
      });
    }

    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        imageBase64?: unknown;
        mimeType?: unknown;
        returnRawArray?: unknown;
        learningContext?: {
          sellMultiplier?: unknown;
          aliases?: { invoiceText?: unknown; preferredName?: unknown; unitType?: unknown; barcode?: unknown }[];
          knownSuppliers?: { name?: unknown; ice?: unknown; phone?: unknown; address?: unknown; city?: unknown }[];
          preferredCatalogNames?: unknown[];
        };
      };
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'image/jpeg';
      const returnRawArray = Boolean(body.returnRawArray);
      const learningContext = body.learningContext && typeof body.learningContext === 'object'
        ? body.learningContext
        : undefined;

      if (!imageBase64) {
        return res.status(400).json({ error: 'imageBase64 is required' });
      }
      if (imageBase64.length > 18_000_000) {
        return res.status(413).json({ error: 'Invoice image or PDF exceeds maximum allowed size' });
      }

      const normalizedMime =
        mimeType === 'application/pdf' || mimeType.startsWith('image/')
          ? mimeType
          : 'image/jpeg';

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

      const safeAliases = Array.isArray(learningContext?.aliases)
        ? learningContext.aliases
            .slice(0, 60)
            .map((a) => ({
              from: String(a?.invoiceText || '').trim().slice(0, 80),
              to: String(a?.preferredName || '').trim().slice(0, 80),
              unit: String(a?.unitType || '').trim().slice(0, 16)
            }))
            .filter((a) => a.from && a.to)
        : [];

      const safeSuppliers = Array.isArray(learningContext?.knownSuppliers)
        ? learningContext.knownSuppliers
            .slice(0, 40)
            .map((s) => ({
              name: String(s?.name || '').trim().slice(0, 80),
              ice: String(s?.ice || '').replace(/[^0-9]/g, '').slice(0, 15),
              phone: String(s?.phone || '').trim().slice(0, 24),
              address: String(s?.address || '').trim().slice(0, 120),
              city: String(s?.city || '').trim().slice(0, 50)
            }))
            .filter((s) => s.name)
        : [];

      const safeCatalogNames = Array.isArray(learningContext?.preferredCatalogNames)
        ? learningContext.preferredCatalogNames
            .slice(0, 120)
            .map((n) => String(n || '').trim().slice(0, 80))
            .filter(Boolean)
        : [];

      const memoryGuidanceSections: string[] = [];
      if (safeAliases.length > 0) {
        memoryGuidanceSections.push(
          `MERCHANT LEARNED PRODUCT MAPPINGS (ALWAYS obey these exact user corrections and use "to" as "nom" instead of raw abbreviated invoice text):\n${safeAliases
            .map((a) => `- "${a.from}" => "${a.to}"${a.unit ? ` (unit: ${a.unit})` : ''}`)
            .join('\n')}`
        );
      }
      if (safeCatalogNames.length > 0) {
        memoryGuidanceSections.push(
          `MERCHANT PREFERRED STORE PRODUCT NAMES (when an invoice line refers to any of these store products, output the merchant's exact spelling in "nom"):\n${safeCatalogNames.join(' | ')}`
        );
      }
      if (safeSuppliers.length > 0) {
        memoryGuidanceSections.push(
          `MERCHANT KNOWN SUPPLIERS (match header/stamp/ICE/phone to recognize supplier and fill missing Name/ICE/Phone/Address/City):\n${safeSuppliers
            .map(
              (s) =>
                `- ${s.name}${s.ice ? ` | ICE: ${s.ice}` : ''}${s.phone ? ` | Tel: ${s.phone}` : ''}${
                  s.address ? ` | Addr: ${s.address}` : ''
                }${s.city ? ` | City: ${s.city}` : ''}`
            )
            .join('\n')}`
        );
      }

      const visionInvoiceInstruction = `You are a world-class self-learning multimodal document Vision AI specialized in reading ANY Moroccan invoice (photo or PDF), wholesale receipt, dairy delivery slip, thermal supermarket ticket, or handwritten hanout carnet/bon.
Understand the FULL document visually:
1. AUTO-CORRECT SCENE & GEOMETRY:
   - The paper may be tilted, skewed, upside-down, crumpled, wrinkled, blurry, dark, cut off, folded, a multi-page PDF, or photographed on a patterned Moroccan carpet (زربية), wooden counter, or tiled floor.
   - Mentally straighten, crop, sharpen, and normalize contrast. Read the full document regardless of visual imperfections.
2. ROBUST MULTILINGUAL SUPPORT (ARABIC, FRENCH & DARIJA):
   - Flawlessly read Arabic (العربية), French, or mixed Darija terms (e.g. سنطرال، جبال، دانون، كولينور، جودة، شرقي، لوسيور، سكر، زيت، أتاي، فرينة، بيم، أسواق السلام، مرجان، أتاكاداو، خبز طاكوس، مطيشة معلبة).
   - Read printed text, dot-matrix receipts, thermal paper, and handwritten cursive/Arabic scripts.
3. RESILIENT EXTRACTION & NO-FAIL BEHAVIOR:
   - If any cell, product name, or price is torn, smudged, or partially illegible, DO NOT ABORT OR HALT the reading process.
   - Leave the unreadable field as empty string or 0, and set "unreadableNotice" to "ما تقراتش - عمرها يدوي" so the merchant can easily fill it manually.
4. ITEM MATH, CONSOLIDATION & ANOMALY DETECTION:
   - Extract every purchased product line: barcode (digits or empty if not printed), nom, quantite (>0, default 1), unitType ('piece' | 'kg' | 'liter' | 'box'), prix (unit cost MAD), total (line total MAD), tva (% or MAD if printed, else 0).
   - If the SAME product appears twice on the invoice, consolidate it cleanly or extract exact lines so nothing is missed.
   - Double-check line totals and handwritten digits against sum = TTC; if a digit looks like an off-by-10 decimal slip (e.g. 100 instead of 10), verify against lineTotal / quantite and optionally fill "suggestedAltPrice" + "suspectReason".
   - If "prix" is missing but "total" and "quantite" are visible, calculate prix = total / quantite.
   - If "total" is missing but "quantite" and "prix" are visible, calculate total = quantite * prix.
    - Skip summary/footer rows (TOTAL, TOTAL BRUT, TVA, SOUS-TOTAL, DROIT DE TIMBRE, TIMBRE, ICE, NET A PAYER) from "items", placing them accurately in "invoice".
5. HEADER, TAX BREAKDOWN & SUPPLIER METADATA ("invoice"):
   - Extract supplierName, supplierIce (15 digits if printed), supplierPhone, supplierAddress, supplierCity, invoiceNumber, invoiceDate (YYYY-MM-DD), paymentMethod ('cash' | 'cheque' | 'transfer' | 'credit'), discountAmount (remise), hasOfficialMarkers, isHandwritten, totalBrut (TOTAL BRUT / Sous-Total / HT), totalHt, tvaAmount (TVA), droitTimbre (Droit de Timbre / Timbre / التمبر — set 0 if not present on the invoice), netAPayer (NET A PAYER / TTC), totalTtc, totalAmount.
   - Verify footer equation when printed: TOTAL BRUT + TVA + Droit Timbre - Remise ≈ NET A PAYER.
${memoryGuidanceSections.length > 0 ? `\n${memoryGuidanceSections.join('\n\n')}` : ''}`;

      const callUnifiedVision = () =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: normalizedMime,
                  data: cleanBase64
                }
              },
              {
                text: 'Read the full Moroccan invoice document (photo or PDF: ATACADAO, dairy/الحليبة, wholesale, or handwritten bon in Arabic or French; auto-correct tilt, blur, darkness, or wrinkles). Apply any matching merchant product names & known suppliers. Extract supplier/invoice details (including supplierName, supplierIce, supplierPhone, invoiceNumber, invoiceDate, totalBrut, totalHt, tvaAmount, droitTimbre, netAPayer, totalTtc) into "invoice" and all purchased lines into "items" with barcode, nom, quantite, unitType, prix, total, tva, optional suggestedAltPrice / suspectReason, and unreadableNotice if any field is unreadable.'
              }
            ]
          },
          config: {
            systemInstruction: visionInvoiceInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                invoice: {
                  type: Type.OBJECT,
                  properties: {
                    supplierName: { type: Type.STRING },
                    supplierIce: { type: Type.STRING },
                    supplierPhone: { type: Type.STRING },
                    supplierAddress: { type: Type.STRING },
                    supplierCity: { type: Type.STRING },
                    invoiceNumber: { type: Type.STRING },
                    invoiceDate: { type: Type.STRING },
                    paymentMethod: { type: Type.STRING, description: 'cash, cheque, transfer, or credit' },
                    discountAmount: { type: Type.NUMBER, description: 'Remise or discount in MAD' },
                    hasOfficialMarkers: { type: Type.BOOLEAN },
                    isHandwritten: { type: Type.BOOLEAN },
                    totalBrut: { type: Type.NUMBER, description: 'TOTAL BRUT or Sous-Total before TVA and Timbre' },
                    totalHt: { type: Type.NUMBER },
                    tvaAmount: { type: Type.NUMBER },
                    droitTimbre: { type: Type.NUMBER, description: 'Droit de Timbre / Timbre tax amount in MAD (0 if absent)' },
                    netAPayer: { type: Type.NUMBER, description: 'NET A PAYER final payable total in MAD' },
                    totalTtc: { type: Type.NUMBER },
                    totalAmount: { type: Type.NUMBER }
                  }
                },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      barcode: {
                        type: Type.STRING,
                        description: 'EAN barcode or article code printed on the line item, or empty string if absent'
                      },
                      nom: {
                        type: Type.STRING,
                        description: 'Clean product name preferring merchant naming conventions if matched'
                      },
                      quantite: {
                        type: Type.NUMBER,
                        description: 'Purchased quantity (> 0)'
                      },
                      unitType: {
                        type: Type.STRING,
                        description: 'One of: piece, kg, liter, box'
                      },
                      prix: {
                        type: Type.NUMBER,
                        description: 'Unit price in MAD'
                      },
                      total: {
                        type: Type.NUMBER,
                        description: 'Total line price in MAD'
                      },
                      tva: {
                        type: Type.NUMBER,
                        description: 'TVA percentage or line amount in MAD, or 0'
                      },
                      suggestedAltPrice: {
                        type: Type.NUMBER,
                        description: 'Optional alternative price if ink/decimal on invoice is ambiguous (e.g. 10 instead of 100)'
                      },
                      suspectReason: {
                        type: Type.STRING,
                        description: 'Optional short Darija/Arabic warning if price or quantity seems unusual'
                      },
                      unreadableNotice: {
                        type: Type.STRING,
                        description: 'Set to "ما تقراتش - عمرها يدوي" if any field on this line could not be determined, else empty string'
                      }
                    },
                    required: ['nom', 'quantite', 'prix', 'total']
                  }
                }
              },
              required: ['invoice', 'items']
            }
          }
        });

      const runVisionWithRetry = async () => {
        try {
          return await callUnifiedVision();
        } catch (firstErr) {
          console.warn('Retrying Gemini Vision invoice scan after transient error:', firstErr);
          await new Promise((r) => setTimeout(r, 450));
          return await callUnifiedVision();
        }
      };

      const visionResult = await runVisionWithRetry();

      type RawVisionItem = {
        barcode?: unknown;
        nom?: unknown;
        quantite?: unknown;
        prix?: unknown;
        total?: unknown;
        unitType?: unknown;
        tva?: unknown;
        suggestedAltPrice?: unknown;
        suspectReason?: unknown;
        unreadableNotice?: unknown;
      };

      type RawMeta = {
        supplierName?: unknown;
        supplierIce?: unknown;
        supplierPhone?: unknown;
        supplierAddress?: unknown;
        supplierCity?: unknown;
        invoiceNumber?: unknown;
        invoiceDate?: unknown;
        paymentMethod?: unknown;
        discountAmount?: unknown;
        hasOfficialMarkers?: unknown;
        isHandwritten?: unknown;
        totalBrut?: unknown;
        totalHt?: unknown;
        tvaAmount?: unknown;
        droitTimbre?: unknown;
        netAPayer?: unknown;
        totalTtc?: unknown;
        totalAmount?: unknown;
      };

      const parsedUnified = safeParseGeminiJson<
        { invoice?: RawMeta; items?: RawVisionItem[] } | RawVisionItem[]
      >(visionResult.text || '{}', { invoice: {}, items: [] });

      const rawItems: RawVisionItem[] = Array.isArray(parsedUnified)
        ? parsedUnified
        : Array.isArray(parsedUnified?.items)
        ? parsedUnified.items
        : [];

      const normalizedItems = rawItems
        .map((it) => {
          const barcode = String(it?.barcode ?? '')
            .replace(/[^0-9A-Za-z-]/g, '')
            .trim()
            .slice(0, 32);
          const nom = String(it?.nom ?? '').trim();
          const rawQty = Number(it?.quantite);
          const quantite = Number.isFinite(rawQty) && rawQty > 0 ? Number(rawQty.toFixed(3)) : 1;
          let prix = Number(it?.prix);
          let total = Number(it?.total);
          prix = Number.isFinite(prix) && prix >= 0 ? prix : 0;
          total = Number.isFinite(total) && total >= 0 ? total : 0;

          if (prix === 0 && total > 0 && quantite > 0) {
            prix = Number((total / quantite).toFixed(2));
          } else if (total === 0 && prix > 0) {
            total = Number((quantite * prix).toFixed(2));
          } else {
            prix = Number(prix.toFixed(2));
            total = Number(total.toFixed(2));
          }

          const rawUnit = String(it?.unitType || '').toLowerCase().trim();
          const unitType =
            rawUnit === 'kg' || rawUnit === 'كيلو'
              ? 'kg'
              : rawUnit === 'liter' || rawUnit === 'litre' || rawUnit === 'l' || rawUnit === 'لتر'
              ? 'liter'
              : rawUnit === 'box' || rawUnit === 'carton' || rawUnit === 'كرتون' || rawUnit === 'صندوق'
              ? 'box'
              : 'piece';

          const tva = Number.isFinite(Number(it?.tva)) && Number(it?.tva) >= 0 ? Number(it?.tva) : 0;
          const suggestedAltPrice =
            Number.isFinite(Number(it?.suggestedAltPrice)) && Number(it?.suggestedAltPrice) > 0
              ? Number(Number(it?.suggestedAltPrice).toFixed(2))
              : undefined;
          const suspectReason = String(it?.suspectReason || '').trim() || undefined;
          const unreadableNotice = String(it?.unreadableNotice || '').trim();

          return {
            barcode,
            nom,
            quantite,
            prix,
            total,
            unitType,
            tva,
            ...(suggestedAltPrice ? { suggestedAltPrice } : {}),
            ...(suspectReason ? { suspectReason } : {}),
            unreadableNotice
          };
        })
        .filter((it) => it.nom.length > 0 || it.unreadableNotice.length > 0 || it.total > 0 || it.prix > 0);

      if (returnRawArray || req.query.raw === '1') {
        return res.json(normalizedItems);
      }

      const meta: RawMeta = !Array.isArray(parsedUnified) && parsedUnified?.invoice ? parsedUnified.invoice : {};

      const itemsSum = Number(
        normalizedItems.reduce((sum, it) => sum + (it.total || it.quantite * it.prix), 0).toFixed(2)
      );

      const rawBrut = Number(meta.totalBrut) > 0 ? Number(meta.totalBrut) : Number(meta.totalHt);
      const totalHt = Number.isFinite(rawBrut) && rawBrut > 0 ? Number(rawBrut.toFixed(2)) : 0;
      const tvaAmount = Number(meta.tvaAmount) >= 0 ? Number(Number(meta.tvaAmount).toFixed(2)) : 0;
      const droitTimbre = Number(meta.droitTimbre) > 0 ? Number(Number(meta.droitTimbre).toFixed(2)) : 0;
      const discountAmount = Number(meta.discountAmount) > 0 ? Number(Number(meta.discountAmount).toFixed(2)) : 0;
      const rawTtc =
        Number(meta.netAPayer) > 0
          ? Number(meta.netAPayer)
          : Number(meta.totalTtc) > 0
          ? Number(meta.totalTtc)
          : Number(meta.totalAmount);
      const resolvedTotal =
        Number.isFinite(rawTtc) && rawTtc > 0 ? Number(rawTtc.toFixed(2)) : itemsSum;
      const cleanedIce = String(meta.supplierIce || '')
        .replace(/[^0-9]/g, '')
        .slice(0, 15);

      const rawPayMethod = String(meta.paymentMethod || '').toLowerCase().trim();
      const paymentMethod =
        rawPayMethod.includes('espece') || rawPayMethod.includes('cash') || rawPayMethod.includes('كاش')
          ? 'cash'
          : rawPayMethod.includes('cheque') || rawPayMethod.includes('شيك')
          ? 'cheque'
          : rawPayMethod.includes('virement') || rawPayMethod.includes('transfer') || rawPayMethod.includes('تحويل')
          ? 'transfer'
          : rawPayMethod.includes('credit') || rawPayMethod.includes('كريدي') || rawPayMethod.includes('dette')
          ? 'credit'
          : 'cash';

      return res.json({
        items: normalizedItems,
        invoice: {
          supplierName: String(meta.supplierName || '').trim(),
          supplierIce: cleanedIce,
          supplierPhone: String(meta.supplierPhone || '').trim(),
          supplierAddress: String(meta.supplierAddress || '').trim(),
          supplierCity: String(meta.supplierCity || '').trim(),
          invoiceNumber: String(meta.invoiceNumber || '').trim(),
          invoiceDate: String(meta.invoiceDate || '').trim(),
          paymentMethod,
          discountAmount,
          hasOfficialMarkers: Boolean(meta.hasOfficialMarkers),
          isHandwritten: Boolean(meta.isHandwritten),
          totalBrut: totalHt,
          totalHt,
          tvaAmount,
          droitTimbre,
          netAPayer: resolvedTotal,
          totalTtc: resolvedTotal,
          totalAmount: resolvedTotal,
          items: normalizedItems
        }
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to analyze purchase invoice image';
      console.error('Gemini scan purchase invoice error:', error);
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/parse-invoice', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'خدمة Gemini Vision غير مفعلة على السيرفر حالياً.',
        code: 'MISSING_API_KEY'
      });
    }

    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        rawText?: unknown;
        fileBase64?: unknown;
        mimeType?: unknown;
        knownCustomerNames?: unknown[];
        knownSupplierNames?: unknown[];
      };

      const rawText = typeof body.rawText === 'string' ? body.rawText.trim().slice(0, 30_000) : '';
      const fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64 : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'image/jpeg';

      if (!rawText && !fileBase64) {
        return res.status(400).json({ error: 'أدخل نص الفاتورة أو ارفع صورة / PDF أولاً.' });
      }
      if (fileBase64.length > 18_000_000) {
        return res.status(413).json({ error: 'حجم الملف كبير جداً.' });
      }

      const knownCustomers = Array.isArray(body.knownCustomerNames)
        ? body.knownCustomerNames.slice(0, 60).map((n) => String(n || '').trim()).filter(Boolean)
        : [];
      const knownSuppliers = Array.isArray(body.knownSupplierNames)
        ? body.knownSupplierNames.slice(0, 60).map((n) => String(n || '').trim()).filter(Boolean)
        : [];

      const systemInstruction = `You are a universal, company-agnostic invoice analyzer for Kadi POS using Gemini Vision.
It must work for ANY supplier/company, ANY language (Arabic, French, English, Darija, mixed), and ANY format (photo, dark/tilted/handwritten scan, PDF, or WhatsApp text).

Return STRICT JSON ONLY with this exact schema:
{
  "supplierName": "اسم الشركة الموجود في أعلى الفاتورة",
  "customerName": "اسم الزبون الموجود في الفاتورة",
  "deliveryPerson": "اسم عميل التوصيل إن وجد، لا تحفظه كمنتوج",
  "invoiceNumber": "",
  "date": "YYYY-MM-DD",
  "items": [
    {
      "barcode": "",
      "productName": "",
      "qty": 1,
      "unit": "كرتونة | حبات | كيلو | لتر",
      "priceWithVAT": 0
    }
  ]
}

STRICT UNIVERSAL RULES (for ANY company):
1. supplierName: MUST come from the TOP header / logo / issuer block of the invoice (company/store name issuing the bill). NEVER take it from the items table, and NEVER use the delivery person's name.
2. customerName: MUST come from the Client / الزبون / Destinataire / Facturé à / Billed To section ONLY. NEVER put it inside items. Leave "" if absent.
3. deliveryPerson: MUST capture any delivery driver / courier / livreur / chauffeur / الموزع / عميل التوصيل / السائق mentioned on the invoice or WhatsApp message. NEVER save deliveryPerson inside items and NEVER use it as supplierName. Leave "" if absent.
4. invoiceNumber: invoice / BL / bon / facture number only ("" if absent).
5. date: ISO format YYYY-MM-DD ("" if absent).
6. items: ONLY real commercial products/merchandise rows from the line-item table or message:
   - barcode: the long numeric barcode (8-14 digits, EAN/UPC/code-barres) next to the product if present; otherwise "".
   - productName: clean product name ONLY. STRICTLY FORBIDDEN to put a person's name, customer name, supplier name, delivery driver name, phone number, address, ICE/RC, header label, footer label, or placeholder like "سلعة جديدة".
   - qty: positive numeric quantity (default 1).
   - unit: infer from the invoice and return strictly one of these exact Arabic values: "كرتونة", "حبات", "كيلو", "لتر". (carton/crt/caisse/box/كرطونة/صندوق -> "كرتونة"; kg/kilo/كلغ/كغ -> "كيلو"; L/ltr/litre/لتر -> "لتر"; pcs/piece/unite/قطعة/حبة/باكي/كيس -> "حبات").
   - priceWithVAT: numeric UNIT price WITH VAT (TTC). If the invoice shows unit price HT + TVA rate, compute priceWithVAT = unitPriceHT * (1 + tvaRate/100). If only line total TTC and qty are shown, compute priceWithVAT = lineTotalTTC / qty.
7. Skip all subtotal/total/VAT/discount/header/footer/signature/bank/thank-you rows.
8. If the image is tilted, blurry, dark, or handwritten, do your best to read it accurately. Omit completely unreadable non-product noise instead of inventing placeholders.
${knownCustomers.length ? `Known customers (NEVER place in items): ${knownCustomers.join(' | ')}` : ''}
${knownSuppliers.length ? `Known suppliers (belong in supplierName, NEVER in items): ${knownSuppliers.join(' | ')}` : ''}`;

      const inputBlocks: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'document'; mime_type: string; data: string }
      > = [];

      if (fileBase64) {
        const cleanBase64 = fileBase64.replace(/^data:[^;]+;base64,/, '');
        if (mimeType === 'application/pdf') {
          inputBlocks.push({
            type: 'document',
            mime_type: 'application/pdf',
            data: cleanBase64
          });
        } else {
          inputBlocks.push({
            type: 'image',
            mime_type: mimeType.startsWith('image/') ? mimeType : 'image/jpeg',
            data: cleanBase64
          });
        }
      }

      inputBlocks.push({
        type: 'text',
        text: rawText
          ? `Analyze this invoice/WhatsApp text and return strict JSON only:\n\n${rawText}`
          : 'Analyze this invoice image/PDF with Gemini Vision and return strict JSON only.'
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: inputBlocks,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              supplierName: { type: 'string' },
              customerName: { type: 'string' },
              deliveryPerson: { type: 'string' },
              invoiceNumber: { type: 'string' },
              date: { type: 'string' },
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    barcode: { type: 'string' },
                    productName: { type: 'string' },
                    qty: { type: 'number' },
                    unit: {
                      type: 'string',
                      description: 'Strictly one of: كرتونة, حبات, كيلو, لتر'
                    },
                    priceWithVAT: { type: 'number' }
                  },
                  required: ['barcode', 'productName', 'qty', 'unit', 'priceWithVAT']
                }
              }
            },
            required: ['supplierName', 'customerName', 'deliveryPerson', 'invoiceNumber', 'date', 'items']
          }
        }
      });

      const rawJson = interaction.output_text?.trim() || '{}';
      const parsed = safeParseGeminiJson<{
        supplierName?: unknown;
        customerName?: unknown;
        deliveryPerson?: unknown;
        invoiceNumber?: unknown;
        date?: unknown;
        items?: Array<{
          barcode?: unknown;
          productName?: unknown;
          qty?: unknown;
          unit?: unknown;
          priceWithVAT?: unknown;
        }>;
      }>(rawJson, {
        supplierName: '',
        customerName: '',
        deliveryPerson: '',
        invoiceNumber: '',
        date: '',
        items: []
      });

      const normToken = (v: string) =>
        String(v || '')
          .toLowerCase()
          .replace(/[\u064B-\u065F\u0670]/g, '')
          .replace(/[أإآ]/g, 'ا')
          .replace(/ة/g, 'ه')
          .replace(/ى/g, 'ي')
          .replace(/\s+/g, ' ')
          .trim();

      const deliveryPerson = String(parsed.deliveryPerson || '').trim().slice(0, 100);
      let supplierName = String(parsed.supplierName || '').trim().slice(0, 120);
      const customerName = String(parsed.customerName || '').trim().slice(0, 120);

      if (
        supplierName &&
        deliveryPerson &&
        normToken(supplierName) === normToken(deliveryPerson)
      ) {
        supplierName = '';
      }

      const normSupplier = normToken(supplierName);
      const normCustomer = normToken(customerName);
      const normDelivery = normToken(deliveryPerson);

      const normalizeUnit = (u: string): 'كرتونة' | 'حبات' | 'كيلو' | 'لتر' => {
        const s = normToken(u);
        if (/(?:كرتون|كرطون|صندوق|carton|crt|ctn|caisse|box|pack|fardeau)/i.test(s)) return 'كرتونة';
        if (/(?:كيلو|كلغ|كغ|kg|kilo)/i.test(s)) return 'كيلو';
        if (/(?:لتر|ليتر|ltr|lt|litre|liter)/i.test(s) || /(?:^|\s)l(?:\s|$)/i.test(s)) return 'لتر';
        return 'حبات';
      };

      const cleanItems = (Array.isArray(parsed.items) ? parsed.items : [])
        .map((it) => {
          let barcode = String(it?.barcode || '').replace(/\D/g, '');
          if (barcode.length < 6 || barcode.length > 18) barcode = '';
          let productName = String(it?.productName || '').trim();

          if (!barcode && productName) {
            const m = productName.match(/(?:^|[\s|;,\-])(\d{8,14})(?=[\s|;,\-]|$)/);
            if (m) {
              barcode = m[1];
              productName = productName.replace(m[1], ' ').replace(/\s+/g, ' ').trim();
            }
          }

          const qtyRaw = Number(it?.qty);
          const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Number(qtyRaw.toFixed(3)) : 1;
          const priceRaw = Number(it?.priceWithVAT);
          const priceWithVAT =
            Number.isFinite(priceRaw) && priceRaw >= 0 ? Number(priceRaw.toFixed(2)) : 0;

          return {
            barcode,
            productName: productName.slice(0, 180),
            qty,
            unit: normalizeUnit(String(it?.unit || 'حبات')),
            priceWithVAT
          };
        })
        .filter((it) => {
          const n = normToken(it.productName);
          if (!n || n.length < 2) return false;
          if (/^[\d\s]+$/.test(n)) return false;
          if (/^(?:سلعه جديده|سلعه|منتوج جديد|منتج جديد|new item|produit)\s*\d*$/i.test(n)) {
            return false;
          }
          if (normDelivery && (n === normDelivery || (normDelivery.length >= 4 && n.includes(normDelivery)))) {
            return false;
          }
          if (normSupplier && (n === normSupplier || (normSupplier.length >= 4 && n.includes(normSupplier)))) {
            return false;
          }
          if (normCustomer && (n === normCustomer || (normCustomer.length >= 4 && n.includes(normCustomer)))) {
            return false;
          }
          return true;
        });

      const rawDate = String(parsed.date || '').trim();
      const dateMatch = rawDate.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
      const date = dateMatch ? `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}` : '';

      return res.json({
        supplierName,
        customerName,
        deliveryPerson,
        invoiceNumber: String(parsed.invoiceNumber || '').trim().slice(0, 64),
        date,
        items: cleanItems
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to parse invoice';
      console.error('Gemini parse invoice error:', error);
      return res.status(500).json({ error: message });
    }
  });

  app.use('/api', (_req, res) => {
    return res.status(404).json({ error: 'API route not found' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        const message = err instanceof Error ? err.message : 'Invalid API request';
        return res.status(400).json({ error: message });
      }
      return next(err);
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {}
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        dotfiles: 'allow',
        setHeaders: (res, filePath) => {
          const normalizedPath = filePath.replace(/\\/g, '/');
          const fileName = path.basename(normalizedPath);

          if (fileName === 'sw.js') {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Service-Worker-Allowed', '/');
          } else if (
            fileName === 'registerSW.js' ||
            fileName === 'manifest.webmanifest' ||
            fileName === 'app-version.json' ||
            fileName === 'index.html' ||
            /^workbox-.*\.js$/i.test(fileName)
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (normalizedPath.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        }
      })
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/assets/')) {
        return res.status(404).end();
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kadi POS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
