const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-client-platform',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400'
};

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function toNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const clean = val
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/,/g, '.')
      .replace(/[^\d.\-]/g, '');
    const n = Number.parseFloat(clean);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

function sanitizeItems(raw: unknown): Array<{ name: string; barcode: string; qty: number; price: number }> {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const key of ['items', 'products', 'lines', 'data', 'result']) {
      if (Array.isArray(obj[key])) {
        list = obj[key] as unknown[];
        break;
      }
    }
  }

  const out: Array<{ name: string; barcode: string; qty: number; price: number }> = [];
  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Record<string, unknown>;
    const name = String(
      item.name ?? item.productName ?? item.product_name ?? item.designation ?? item.title ?? ''
    ).trim();
    if (!name || name.length < 2) continue;

    const barcode = String(item.barcode ?? item.ean ?? item.code ?? '')
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/\D/g, '');

    const rawQty = toNumber(item.qty ?? item.quantity ?? item.qte, 1);
    const qty = rawQty > 0 ? Number(rawQty.toFixed(3)) : 1;

    let rawPrice = toNumber(item.price ?? item.unit_price ?? item.unitPrice ?? item.pu, Number.NaN);
    if (!Number.isFinite(rawPrice) || rawPrice < 0) {
      const total = toNumber(item.total ?? item.montant, Number.NaN);
      rawPrice = Number.isFinite(total) && total >= 0 && qty > 0 ? total / qty : 0;
    }
    const price = rawPrice >= 0 ? Number(rawPrice.toFixed(2)) : 0;

    out.push({ name: name.slice(0, 180), barcode, qty, price });
  }
  return out;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  try {
    const apiKey = (Deno.env.get('GEMINI_API_KEY') ?? '').trim();
    if (!apiKey) {
      return jsonResponse({ ok: false, error: 'GEMINI_API_KEY missing in Secrets' }, 503);
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const rawUrl = String(body.imageUrl ?? body.image_url ?? body.image ?? '').trim();
    if (!rawUrl) {
      return jsonResponse({ ok: false, error: 'Missing imageUrl / image_url / image' }, 400);
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid image URL' }, 400);
    }

    if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname.toLowerCase() !== 'res.cloudinary.com') {
      return jsonResponse({ ok: false, error: 'Only https://res.cloudinary.com URLs are allowed' }, 400);
    }

    const imgRes = await fetch(parsedUrl.toString(), { redirect: 'error' });
    if (!imgRes.ok) {
      return jsonResponse({ ok: false, error: `Cloudinary fetch failed: HTTP ${imgRes.status}` }, 502);
    }

    const contentType = (imgRes.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/') && contentType !== 'application/pdf') {
      return jsonResponse({ ok: false, error: `Unsupported content-type: ${contentType}` }, 400);
    }

    const bytes = new Uint8Array(await imgRes.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
      return jsonResponse({ ok: false, error: 'Image is empty or exceeds 10 MB' }, 400);
    }

    const prompt = [
      'Read this invoice image carefully (Arabic, French, or English).',
      'Return ONLY a JSON array of purchased products: [{"name":"","barcode":"","qty":1,"price":0}].',
      'Rules: Do NOT include supplier names, customer names, delivery drivers, totals, or headers as items.',
      'barcode = digits next to product or "". qty = number (default 1). price = unit price.'
    ].join('\n');

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                { inlineData: { mimeType: contentType, data: uint8ToBase64(bytes) } }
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
      }
    );

    const geminiText = await geminiRes.text();
    if (!geminiRes.ok) {
      return jsonResponse(
        { ok: false, error: `Gemini error HTTP ${geminiRes.status}: ${geminiText.slice(0, 300)}` },
        502
      );
    }

    const geminiJson = JSON.parse(geminiText);
    const modelText =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p?.text ?? '')
        .join('\n')
        .trim() ?? '[]';

    const cleaned = modelText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsedItems = cleaned ? JSON.parse(cleaned) : [];
    const items = sanitizeItems(parsedItems);

    return jsonResponse({ ok: true, items });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      500
    );
  }
});
