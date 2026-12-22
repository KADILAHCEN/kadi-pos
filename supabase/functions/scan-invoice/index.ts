// Supabase Edge Function: scan-invoice
// Reads GEMINI_API_KEY exclusively from Supabase Secrets (`Deno.env.get('GEMINI_API_KEY')`).
// Fetches a validated Cloudinary invoice image URL and returns strict JSON:
// { ok: true, items: [{ name, barcode, qty, price }], model, sourceUrl }
//
// Setup & Deploy:
//   supabase secrets set GEMINI_API_KEY=your_key_here
//   supabase functions deploy scan-invoice

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const GEMINI_MODEL = 'gemini-2.5-flash';
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB safety limit
const ALLOWED_CLOUDINARY_HOSTS = new Set(['res.cloudinary.com']);

interface ScanInvoiceRequestBody {
  imageUrl?: string;
  image_url?: string;
  image?: string;
}

interface ScannedInvoiceItem {
  name: string;
  barcode: string;
  qty: number;
  price: number;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8'
    }
  });
}

function isAllowedCloudinaryUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Missing imageUrl / image_url / image in request body.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid imageUrl format.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'imageUrl must use HTTPS.' };
  }
  if (!ALLOWED_CLOUDINARY_HOSTS.has(parsed.hostname.toLowerCase())) {
    return {
      ok: false,
      error: `Only Cloudinary URLs (https://res.cloudinary.com/...) are allowed. Received host: ${parsed.hostname}`
    };
  }
  return { ok: true, url: parsed };
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function parseLocalizedNumber(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string') {
    const cleaned = raw
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[٬,\s]/g, (m) => (m === ',' ? '.' : ''))
      .replace(/[^\d.\-]/g, '');
    const parsed = Number.parseFloat(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function sanitizeBarcode(raw: unknown): string {
  const digits = String(raw ?? '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
  if (digits.length >= 6 && digits.length <= 18) return digits;
  return '';
}

function sanitizeItems(raw: unknown): ScannedInvoiceItem[] {
  let arr: unknown[] = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (raw && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    for (const key of ['items', 'products', 'lines', 'line_items', 'articles', 'data', 'result']) {
      if (Array.isArray(rec[key])) {
        arr = rec[key] as unknown[];
        break;
      }
    }
  }

  const result: ScannedInvoiceItem[] = [];
  for (const entry of arr) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const rawName = String(
      obj.name ??
        obj.productName ??
        obj.product_name ??
        obj.itemName ??
        obj.item_name ??
        obj.title ??
        obj.label ??
        obj.designation ??
        obj.description ??
        obj.nom ??
        ''
    ).trim();
    if (!rawName || rawName.length < 2) continue;
    // Skip placeholder lines
    if (/^(?:سلعة\s*جديدة|منتوج\s*جديد|new\s*(?:product|item)|item|product|\-+|\.+)$/i.test(rawName)) {
      continue;
    }

    const barcode = sanitizeBarcode(
      obj.barcode ?? obj.ean ?? obj.code_barre ?? obj.codeBarre ?? obj.code ?? obj.gtin ?? obj.upc
    );
    const parsedQty = parseLocalizedNumber(
      obj.qty ?? obj.quantity ?? obj.qte ?? obj.quantite ?? obj.count,
      1
    );
    const qty = parsedQty > 0 ? Number(parsedQty.toFixed(3)) : 1;
    let parsedPrice = parseLocalizedNumber(
      obj.price ??
        obj.unit_price ??
        obj.unitPrice ??
        obj.priceWithVAT ??
        obj.price_with_vat ??
        obj.price_ttc ??
        obj.prix_unitaire ??
        obj.prixUnitaire ??
        obj.prix ??
        obj.pu,
      Number.NaN
    );
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      const lineTotal = parseLocalizedNumber(obj.total ?? obj.line_total ?? obj.montant, Number.NaN);
      parsedPrice = Number.isFinite(lineTotal) && lineTotal >= 0 && qty > 0 ? lineTotal / qty : 0;
    }
    const price = parsedPrice >= 0 ? Number(parsedPrice.toFixed(2)) : 0;

    result.push({
      name: rawName.slice(0, 180),
      barcode,
      qty,
      price
    });
  }
  return result;
}

function extractJsonText(candidateText: string): unknown {
  const trimmed = candidateText.trim();
  if (!trimmed) return [];
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(withoutFences);
  } catch {
    const startBracket = withoutFences.indexOf('[');
    const endBracket = withoutFences.lastIndexOf(']');
    if (startBracket !== -1 && endBracket > startBracket) {
      return JSON.parse(withoutFences.slice(startBracket, endBracket + 1));
    }
    const startBrace = withoutFences.indexOf('{');
    const endBrace = withoutFences.lastIndexOf('}');
    if (startBrace !== -1 && endBrace > startBrace) {
      return JSON.parse(withoutFences.slice(startBrace, endBrace + 1));
    }
    throw new Error(`Gemini returned non-JSON output: ${withoutFences.slice(0, 200)}`);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed. Use POST.' }, 405);
  }

  const geminiApiKey = (Deno.env.get('GEMINI_API_KEY') ?? '').trim();
  if (!geminiApiKey) {
    return jsonResponse(
      {
        ok: false,
        error:
          'GEMINI_API_KEY is missing from Supabase Secrets. Run: supabase secrets set GEMINI_API_KEY=YOUR_KEY'
      },
      503
    );
  }

  let body: ScanInvoiceRequestBody;
  try {
    body = (await req.json()) as ScanInvoiceRequestBody;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
  }

  const incomingImageUrl = body?.imageUrl ?? body?.image_url ?? body?.image ?? '';
  const validated = isAllowedCloudinaryUrl(incomingImageUrl);
  if (!validated.ok) {
    return jsonResponse({ ok: false, error: validated.error }, 400);
  }

  // 1. Download enhanced invoice image from Cloudinary (SSRF-validated host)
  let imageBytes: Uint8Array;
  let mimeType = 'image/jpeg';
  try {
    const imgRes = await fetch(validated.url.toString(), {
      method: 'GET',
      redirect: 'error'
    });
    if (!imgRes.ok) {
      return jsonResponse(
        {
          ok: false,
          error: `Failed to fetch Cloudinary image (HTTP ${imgRes.status} ${imgRes.statusText}).`
        },
        502
      );
    }

    const contentType = (imgRes.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/') && contentType !== 'application/pdf') {
      return jsonResponse(
        {
          ok: false,
          error: `Unsupported Cloudinary asset content-type: ${contentType || 'unknown'}`
        },
        400
      );
    }
    mimeType = contentType;

    const declaredLength = Number(imgRes.headers.get('content-length') || 0);
    if (declaredLength > MAX_IMAGE_BYTES) {
      return jsonResponse(
        { ok: false, error: 'Invoice image exceeds the 10 MB limit.' },
        413
      );
    }

    const buf = new Uint8Array(await imgRes.arrayBuffer());
    if (buf.byteLength === 0) {
      return jsonResponse({ ok: false, error: 'Cloudinary image is empty.' }, 400);
    }
    if (buf.byteLength > MAX_IMAGE_BYTES) {
      return jsonResponse(
        { ok: false, error: 'Invoice image exceeds the 10 MB limit.' },
        413
      );
    }
    imageBytes = buf;
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: `Error fetching image from Cloudinary: ${err instanceof Error ? err.message : String(err)}`
      },
      502
    );
  }

  // 2. Call Gemini Vision with strict JSON array schema: [{ name, barcode, qty, price }]
  const base64Image = uint8ToBase64(imageBytes);
  const prompt = [
    'Read this invoice/receipt image carefully (even if skewed, wrinkled, handwritten, faded, Arabic, French, or bilingual).',
    'Extract ONLY the purchased product line items as a strict JSON array of objects with exactly these keys:',
    '[{ "name": "product name only", "barcode": "digits barcode if printed next to item else empty string", "qty": 1, "price": 0 }]',
    'Strict rules:',
    '- NEVER include supplier/company names, customer/client names, delivery driver names, phone numbers, addresses, totals, taxes, discounts, or invoice headers as product items.',
    '- "barcode" must contain only the numeric barcode digits (EAN/UPC/Code128) printed beside that product, or "" if none.',
    '- "qty" is the numeric quantity (default 1 if unclear).',
    '- "price" is the numeric unit price (with VAT/TTC if available, otherwise unit price shown).',
    '- Convert Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) to standard digits (0-9).',
    '- Return JSON array ONLY. No markdown, no explanations.'
  ].join('\n');

  const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

  let geminiRes: Response;
  try {
    geminiRes = await fetch(geminiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Image
                }
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                barcode: { type: 'STRING' },
                qty: { type: 'NUMBER' },
                price: { type: 'NUMBER' }
              },
              required: ['name', 'barcode', 'qty', 'price']
            }
          }
        }
      })
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: `Failed to reach Gemini Vision API: ${err instanceof Error ? err.message : String(err)}`
      },
      502
    );
  }

  const geminiRawText = await geminiRes.text();
  if (!geminiRes.ok) {
    let errDetail = geminiRawText.slice(0, 400);
    try {
      const parsedErr = JSON.parse(geminiRawText) as { error?: { message?: string } };
      if (parsedErr?.error?.message) {
        errDetail = parsedErr.error.message;
      }
    } catch {
      // keep raw snippet
    }
    return jsonResponse(
      {
        ok: false,
        error: `Gemini Vision error (HTTP ${geminiRes.status}): ${errDetail}`
      },
      geminiRes.status >= 400 && geminiRes.status < 600 ? geminiRes.status : 502
    );
  }

  try {
    const geminiJson = JSON.parse(geminiRawText) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };
    const modelText =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('\n')
        .trim() ?? '';

    const extractedRaw = extractJsonText(modelText);
    const items = sanitizeItems(extractedRaw);

    return jsonResponse({
      ok: true,
      success: true,
      items,
      model: GEMINI_MODEL,
      sourceUrl: validated.url.toString()
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: `Failed to parse Gemini Vision JSON output: ${err instanceof Error ? err.message : String(err)}`
      },
      502
    );
  }
});
