import { Category, Product, StoreSettings, UnitType } from '../types';
import { saveOrShareFileToDevice } from './fileExport';

export interface ExportableCatalogItem {
  id: string;
  name: string;
  nameEn: string;
  sku: string;
  barcode: string;
  categoryId: string;
  categoryName: string;
  price: number;
  semiWholesalePrice?: number;
  semiWholesaleMinQty?: number;
  wholesalePrice?: number;
  wholesaleMinQty?: number;
  costPrice: number;
  stock: number;
  lowStockThreshold: number;
  unitType: UnitType | string;
  imageDataUrl?: string;
}

export interface UnifiedCatalogPayload {
  format: 'KadiPOS_Unified_Catalog_v2' | 'KadiPOS_Catalog_With_Images_v1';
  exportedAt: string;
  storeName: string;
  currencySymbol: string;
  count: number;
  products: ExportableCatalogItem[];
}

export function utf8StringToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(''));
}

async function compressImageUrlToDataUrl(src: string, maxDim = 200): Promise<string | undefined> {
  if (!src) return undefined;
  const fallbackPreserve = !src.startsWith('blob:') ? src : undefined;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => {
      resolve(fallbackPreserve);
    }, 3500);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const w0 = img.naturalWidth || img.width || 120;
        const h0 = img.naturalHeight || img.height || 120;
        const scale = Math.min(1, maxDim / Math.max(w0, h0));
        const w = Math.max(1, Math.round(w0 * scale));
        const h = Math.max(1, Math.round(h0 * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(fallbackPreserve);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      } catch {
        resolve(fallbackPreserve);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(fallbackPreserve);
    };

    img.src = src;
  });
}

export async function prepareCatalogExportItems(
  products: Product[],
  categories: Category[],
  includeImages = true
): Promise<ExportableCatalogItem[]> {
  const catMap = new Map<string, string>();
  categories.forEach((c) => catMap.set(c.id, c.name));

  const items: ExportableCatalogItem[] = [];
  for (const p of products) {
    let imageDataUrl: string | undefined;
    if (includeImages && p.image) {
      imageDataUrl = await compressImageUrlToDataUrl(p.image, 200);
    }

    items.push({
      id: p.id,
      name: p.name,
      nameEn: p.nameEn || p.name,
      sku: p.sku || '',
      barcode: p.barcode || '',
      categoryId: p.categoryId,
      categoryName: catMap.get(p.categoryId) || 'عام',
      price: Number((p.price || 0).toFixed(2)),
      ...(typeof p.semiWholesalePrice === 'number' && p.semiWholesalePrice > 0
        ? {
            semiWholesalePrice: Number(p.semiWholesalePrice.toFixed(2)),
            semiWholesaleMinQty: p.semiWholesaleMinQty
          }
        : {}),
      ...(typeof p.wholesalePrice === 'number' && p.wholesalePrice > 0
        ? {
            wholesalePrice: Number(p.wholesalePrice.toFixed(2)),
            wholesaleMinQty: p.wholesaleMinQty
          }
        : {}),
      costPrice: Number((p.costPrice || 0).toFixed(2)),
      stock: Number((p.stock || 0).toFixed(2)),
      lowStockThreshold: Number(p.lowStockThreshold || 5),
      unitType: p.unitType || 'piece',
      imageDataUrl
    });
  }
  return items;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeEmbeddedJson(jsonStr: string): string {
  return jsonStr.replace(/<\/script/gi, '<\\/script');
}

export function buildPortableCatalogJson(params: {
  items: ExportableCatalogItem[];
  settings: StoreSettings;
  currencySymbol: string;
}): string {
  const payload: UnifiedCatalogPayload = {
    format: 'KadiPOS_Unified_Catalog_v2',
    exportedAt: new Date().toISOString(),
    storeName: params.settings.storeName,
    currencySymbol: params.currencySymbol,
    count: params.items.length,
    products: params.items
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Builds ONE self-contained unified file (.html) that includes:
 * - Visual searchable, printable catalog of product names, embedded photos, and all prices
 * - Embedded machine-readable JSON (`<script id="kadi-unified-catalog-json" type="application/json">`)
 *   so the exact same file can be re-imported into Kadi POS on any phone/APK/PC.
 */
export function buildPortableCatalogHtml(params: {
  items: ExportableCatalogItem[];
  settings: StoreSettings;
  currencySymbol: string;
  note?: string;
}): string {
  const { items, settings, currencySymbol, note } = params;
  const totalRetail = items.reduce((s, it) => s + it.price * Math.max(0, it.stock), 0);
  const totalCost = items.reduce((s, it) => s + it.costPrice * Math.max(0, it.stock), 0);
  const withPhotosCount = items.filter((it) => Boolean(it.imageDataUrl)).length;
  const dateLabel = new Date().toLocaleString('ar-MA');
  const embeddedJson = escapeEmbeddedJson(buildPortableCatalogJson({ items, settings, currencySymbol }));

  const categoryNames = Array.from(new Set(items.map((it) => it.categoryName).filter(Boolean)));
  const categoryOptions = categoryNames
    .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
    .join('');

  const rowsHtml = items
    .map((item, idx) => {
      const thumb = item.imageDataUrl
        ? `<img src="${escapeHtml(item.imageDataUrl)}" alt="${escapeHtml(item.name)}" style="width:60px;height:60px;object-fit:cover;border-radius:12px;border:1px solid #e2e8f0;background:#fff;" />`
        : `<div style="width:60px;height:60px;border-radius:12px;background:#ecfdf5;color:#059669;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;border:1px solid #a7f3d0;">${escapeHtml(
            item.name.slice(0, 2)
          )}</div>`;

      const wholesaleHints: string[] = [];
      if (item.semiWholesalePrice && item.semiWholesalePrice > 0) {
        wholesaleHints.push(
          `نصف الجملة: ${item.semiWholesalePrice.toFixed(2)} ${escapeHtml(currencySymbol)}${
            item.semiWholesaleMinQty ? ` (+${item.semiWholesaleMinQty})` : ''
          }`
        );
      }
      if (item.wholesalePrice && item.wholesalePrice > 0) {
        wholesaleHints.push(
          `الجملة: ${item.wholesalePrice.toFixed(2)} ${escapeHtml(currencySymbol)}${
            item.wholesaleMinQty ? ` (+${item.wholesaleMinQty})` : ''
          }`
        );
      }

      return `
        <tr data-cat="${escapeHtml(item.categoryName)}" data-search="${escapeHtml(`${item.name} ${item.nameEn} ${item.sku} ${item.barcode} ${item.categoryName}`.toLowerCase())}" style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:10px;text-align:center;color:#64748b;font-weight:700;">${idx + 1}</td>
          <td style="padding:10px;">${thumb}</td>
          <td style="padding:10px;">
            <div style="font-weight:800;color:#0f172a;font-size:14px;">${escapeHtml(item.name)}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(item.categoryName)}${
              item.sku ? ` · SKU: ${escapeHtml(item.sku)}` : ''
            }${item.barcode ? ` · ${escapeHtml(item.barcode)}` : ''}</div>
            ${
              wholesaleHints.length > 0
                ? `<div style="font-size:11px;color:#0369a1;margin-top:3px;font-weight:700;">${wholesaleHints.join(' · ')}</div>`
                : ''
            }
          </td>
          <td style="padding:10px;font-weight:900;color:#059669;font-size:15px;white-space:nowrap;">${item.price.toFixed(
            2
          )} ${escapeHtml(currencySymbol)}</td>
          <td style="padding:10px;color:#475569;font-weight:700;white-space:nowrap;">${item.costPrice.toFixed(
            2
          )} ${escapeHtml(currencySymbol)}</td>
          <td style="padding:10px;font-weight:800;color:${item.stock <= item.lowStockThreshold ? '#e11d48' : '#0f172a'};">${
            item.stock
          } ${escapeHtml(String(item.unitType))}</td>
        </tr>
      `;
    })
    .join('');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>النسخة الموحدة للسلع بالصور والأثمان - ${escapeHtml(settings.storeName)}</title>
  <style>
    body { font-family: Tahoma, Arial, sans-serif; background:#f8fafc; color:#0f172a; margin:0; padding:16px; }
    .container { max-width:1100px; margin:0 auto; background:#fff; border-radius:20px; border:1px solid #e2e8f0; overflow:hidden; box-shadow:0 10px 30px rgba(15,23,42,0.06); }
    .header { background:linear-gradient(135deg,#064e3b,#0f172a); color:#fff; padding:22px 24px; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; padding:16px 24px; background:#f1f5f9; border-bottom:1px solid #e2e8f0; }
    .kpi { background:#fff; border-radius:14px; padding:12px 14px; border:1px solid #e2e8f0; }
    .kpi-label { font-size:11px; color:#64748b; font-weight:700; }
    .kpi-val { font-size:18px; font-weight:900; margin-top:4px; color:#0f172a; }
    .toolbar { padding:14px 24px; display:flex; gap:10px; align-items:center; justify-content:space-between; flex-wrap:wrap; border-bottom:1px solid #e2e8f0; }
    .search, .cat-select { padding:10px 14px; border-radius:12px; border:1px solid #cbd5e1; font-size:13px; background:#fff; }
    .search { flex:1; min-width:200px; }
    .btn { padding:10px 16px; border-radius:12px; border:none; background:#059669; color:#fff; font-weight:800; font-size:12px; cursor:pointer; }
    .btn-sec { background:#0f172a; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th { background:#f8fafc; text-align:right; padding:12px 10px; font-size:12px; color:#475569; border-bottom:2px solid #e2e8f0; }
    @media print { .toolbar { display:none; } body { padding:0; background:#fff; } .container { border:none; box-shadow:none; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h1 style="margin:0;font-size:20px;">📦 النسخة الموحدة للسلع بالصور والأثمان — ${escapeHtml(settings.storeName)}</h1>
          <div style="font-size:12px;color:#a7f3d0;margin-top:4px;">ملف واحد موحّد يجمع الأسماء والصور والأثمان وقابل للاستيراد المباشر داخل Kadi POS · ${escapeHtml(dateLabel)}</div>
        </div>
        ${settings.phone ? `<div style="font-size:12px;color:#e2e8f0;">📞 ${escapeHtml(settings.phone)}</div>` : ''}
      </div>
      ${note ? `<div style="margin-top:10px;padding:8px 12px;background:rgba(255,255,255,0.12);border-radius:10px;font-size:12px;">📝 ${escapeHtml(note)}</div>` : ''}
    </div>

    <div class="kpis">
      <div class="kpi"><div class="kpi-label">عدد السلع المسجلة</div><div class="kpi-val">${items.length}</div></div>
      <div class="kpi"><div class="kpi-label">سلع مرفقة بصور</div><div class="kpi-val" style="color:#059669;">${withPhotosCount}</div></div>
      <div class="kpi"><div class="kpi-label">قيمة البيع الإجمالية</div><div class="kpi-val" style="color:#059669;">${totalRetail.toFixed(2)} ${escapeHtml(currencySymbol)}</div></div>
      <div class="kpi"><div class="kpi-label">قيمة الشراء الإجمالية</div><div class="kpi-val">${totalCost.toFixed(2)} ${escapeHtml(currencySymbol)}</div></div>
    </div>

    <div class="toolbar">
      <input id="q" class="search" type="text" placeholder="ابحث باسم السلعة، الفئة أو الباركود..." oninput="filterRows()" />
      <select id="cat" class="cat-select" onchange="filterRows()">
        <option value="">كل التصنيفات (${items.length})</option>
        ${categoryOptions}
      </select>
      <button class="btn" onclick="window.print()">🖨️ طباعة / حفظ PDF</button>
      <button class="btn btn-sec" onclick="downloadEmbeddedJson()">💾 استخراج JSON</button>
    </div>

    <div style="overflow-x:auto;">
      <table>
        <thead>
          <tr>
            <th style="text-align:center;">#</th>
            <th>الصورة</th>
            <th>السلعة والتصنيف</th>
            <th>ثمن البيع</th>
            <th>ثمن الشراء</th>
            <th>الرصيد</th>
          </tr>
        </thead>
        <tbody id="catalog-body">${rowsHtml}</tbody>
      </table>
    </div>
  </div>
  <script id="kadi-unified-catalog-json" type="application/json">${embeddedJson}</script>
  <script>
    function filterRows() {
      var val = (document.getElementById('q').value || '').trim().toLowerCase();
      var cat = document.getElementById('cat').value || '';
      var rows = document.querySelectorAll('#catalog-body tr');
      for (var i = 0; i < rows.length; i++) {
        var hay = rows[i].getAttribute('data-search') || '';
        var rCat = rows[i].getAttribute('data-cat') || '';
        var matchText = !val || hay.indexOf(val) !== -1;
        var matchCat = !cat || rCat === cat;
        rows[i].style.display = matchText && matchCat ? '' : 'none';
      }
    }
    function downloadEmbeddedJson() {
      var el = document.getElementById('kadi-unified-catalog-json');
      if (!el) return;
      var blob = new Blob([el.textContent || '{}'], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'KadiPOS_Unified_Catalog.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  </script>
</body>
</html>`;
}

/**
 * Extracts unified catalog items from EITHER a single unified HTML file
 * (`<script id="kadi-unified-catalog-json" type="application/json">...</script>`)
 * OR a unified JSON catalog / backup file.
 */
export function parseUnifiedCatalogContent(rawText: string): UnifiedCatalogPayload | null {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return null;

  let jsonCandidate = trimmed;

  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    const match = trimmed.match(
      /<script[^>]+id=["']kadi-unified-catalog-json["'][^>]*>([\s\S]*?)<\/script>/i
    );
    if (!match || !match[1]) {
      return null;
    }
    jsonCandidate = match[1].replace(/<\\\/script/gi, '</script').trim();
  }

  try {
    const parsed = JSON.parse(jsonCandidate) as {
      format?: string;
      exportedAt?: string;
      storeName?: string;
      currencySymbol?: string;
      products?: unknown[];
    };

    const rawProducts = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.products)
      ? parsed.products
      : null;

    if (!rawProducts || rawProducts.length === 0) {
      return null;
    }

    const items: ExportableCatalogItem[] = rawProducts
      .filter((entry): entry is Record<string, unknown> => entry !== null && typeof entry === 'object')
      .map((entry, idx) => ({
        id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : `unified-${idx}`,
        name:
          typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : `سلعة ${idx + 1}`,
        nameEn:
          typeof entry.nameEn === 'string' && entry.nameEn.trim()
            ? entry.nameEn.trim()
            : typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : `Item ${idx + 1}`,
        sku: typeof entry.sku === 'string' ? entry.sku : '',
        barcode: typeof entry.barcode === 'string' ? entry.barcode : '',
        categoryId: typeof entry.categoryId === 'string' ? entry.categoryId : '',
        categoryName: typeof entry.categoryName === 'string' ? entry.categoryName : 'عام',
        price: Number(Number(entry.price || 0).toFixed(2)),
        ...(typeof entry.semiWholesalePrice === 'number' && entry.semiWholesalePrice > 0
          ? {
              semiWholesalePrice: Number(entry.semiWholesalePrice.toFixed(2)),
              semiWholesaleMinQty:
                typeof entry.semiWholesaleMinQty === 'number' ? entry.semiWholesaleMinQty : undefined
            }
          : {}),
        ...(typeof entry.wholesalePrice === 'number' && entry.wholesalePrice > 0
          ? {
              wholesalePrice: Number(entry.wholesalePrice.toFixed(2)),
              wholesaleMinQty:
                typeof entry.wholesaleMinQty === 'number' ? entry.wholesaleMinQty : undefined
            }
          : {}),
        costPrice: Number(Number(entry.costPrice || 0).toFixed(2)),
        stock: Number(Number(entry.stock || 0).toFixed(2)),
        lowStockThreshold: Number(entry.lowStockThreshold || 5),
        unitType: typeof entry.unitType === 'string' && entry.unitType ? entry.unitType : 'piece',
        imageDataUrl:
          typeof entry.imageDataUrl === 'string' && entry.imageDataUrl.trim()
            ? entry.imageDataUrl.trim()
            : typeof entry.image === 'string' && entry.image.trim()
            ? entry.image.trim()
            : undefined
      }));

    if (items.length === 0) return null;

    return {
      format:
        parsed?.format === 'KadiPOS_Catalog_With_Images_v1'
          ? 'KadiPOS_Catalog_With_Images_v1'
          : 'KadiPOS_Unified_Catalog_v2',
      exportedAt: typeof parsed?.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      storeName: typeof parsed?.storeName === 'string' ? parsed.storeName : '',
      currencySymbol: typeof parsed?.currencySymbol === 'string' ? parsed.currencySymbol : 'د.م',
      count: items.length,
      products: items
    };
  } catch {
    return null;
  }
}

export function buildCatalogEmailSummaryHtml(params: {
  items: ExportableCatalogItem[];
  settings: StoreSettings;
  currencySymbol: string;
  note?: string;
}): string {
  const previewRows = params.items
    .slice(0, 25)
    .map(
      (it) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-weight:700;">${escapeHtml(it.name)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">${escapeHtml(it.categoryName)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#059669;font-weight:800;">${it.price.toFixed(
          2
        )} ${escapeHtml(params.currencySymbol)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${it.stock} ${escapeHtml(String(it.unitType))}</td>
      </tr>`
    )
    .join('');

  return `
  <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#065f46;color:#ffffff;padding:18px 20px;">
      <h2 style="margin:0;font-size:18px;">📦 النسخة الموحدة للسلع والصور والأثمان — ${escapeHtml(params.settings.storeName)}</h2>
      <p style="margin:4px 0 0;font-size:12px;color:#d1fae5;">تم إرفاق الملف الموحد الكامل (${params.items.length} سلعة بأسمائها وصورها وأثمانها) في المرفقات أدناه.</p>
    </div>
    <div style="padding:18px 20px;font-size:13px;color:#1e293b;">
      ${params.note ? `<p style="background:#f1f5f9;padding:10px 12px;border-radius:10px;margin-top:0;">📝 <strong>ملاحظة:</strong> ${escapeHtml(params.note)}</p>` : ''}
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#f8fafc;text-align:right;">
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">السلعة</th>
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">الفئة</th>
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">ثمن البيع</th>
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">الكمية</th>
          </tr>
        </thead>
        <tbody>${previewRows}</tbody>
      </table>
      ${
        params.items.length > 25
          ? `<p style="font-size:11px;color:#64748b;margin-top:10px;">... والمزيد (${params.items.length - 25} سلعة أخرى موجودة كاملة مع صورها في الملف الموحد المرفق).</p>`
          : ''
      }
    </div>
  </div>`;
}

export function triggerTextFileDownload(content: string, filename: string, mimeType: string) {
  void saveOrShareFileToDevice({
    content,
    filename,
    mimeType,
    title: filename,
    dispatchReadyEvent: true
  });
}
