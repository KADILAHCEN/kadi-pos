function e(e){let t=new TextEncoder().encode(e),n=32768,r=[];for(let e=0;e<t.length;e+=n)r.push(String.fromCharCode(...t.subarray(e,e+n)));return btoa(r.join(``))}async function t(e,t=180){if(e)return new Promise(n=>{let r=new Image;r.crossOrigin=`anonymous`;let i=window.setTimeout(()=>{n(e.startsWith(`data:`)?e:void 0)},3500);r.onload=()=>{window.clearTimeout(i);try{let i=r.naturalWidth||r.width||120,a=r.naturalHeight||r.height||120,o=Math.min(1,t/Math.max(i,a)),s=Math.max(1,Math.round(i*o)),c=Math.max(1,Math.round(a*o)),l=document.createElement(`canvas`);l.width=s,l.height=c;let u=l.getContext(`2d`);if(!u){n(e.startsWith(`data:`)?e:void 0);return}u.fillStyle=`#ffffff`,u.fillRect(0,0,s,c),u.drawImage(r,0,0,s,c),n(l.toDataURL(`image/jpeg`,.78))}catch{n(e.startsWith(`data:`)?e:void 0)}},r.onerror=()=>{window.clearTimeout(i),n(e.startsWith(`data:`)?e:void 0)},r.src=e})}async function n(e,n,r=!0){let i=new Map;n.forEach(e=>i.set(e.id,e.name));let a=[];for(let n of e){let e;r&&n.image&&(e=await t(n.image,160)),a.push({id:n.id,name:n.name,nameEn:n.nameEn||n.name,sku:n.sku||``,barcode:n.barcode||``,categoryId:n.categoryId,categoryName:i.get(n.categoryId)||`عام`,price:Number((n.price||0).toFixed(2)),costPrice:Number((n.costPrice||0).toFixed(2)),stock:Number((n.stock||0).toFixed(2)),lowStockThreshold:Number(n.lowStockThreshold||5),unitType:n.unitType||`piece`,imageDataUrl:e})}return a}function r(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function i(e){let{items:t,settings:n,currencySymbol:i,note:a}=e,o=t.reduce((e,t)=>e+t.price*Math.max(0,t.stock),0),s=t.reduce((e,t)=>e+t.costPrice*Math.max(0,t.stock),0),c=t.filter(e=>!!e.imageDataUrl).length,l=new Date().toLocaleString(`ar-MA`),u=t.map((e,t)=>{let n=e.imageDataUrl?`<img src="${e.imageDataUrl}" alt="${r(e.name)}" style="width:56px;height:56px;object-fit:cover;border-radius:10px;border:1px solid #e2e8f0;background:#fff;" />`:`<div style="width:56px;height:56px;border-radius:10px;background:#ecfdf5;color:#059669;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;border:1px solid #a7f3d0;">${r(e.name.slice(0,2))}</div>`;return`
        <tr data-search="${r(`${e.name} ${e.nameEn} ${e.sku} ${e.barcode} ${e.categoryName}`.toLowerCase())}" style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:10px;text-align:center;color:#64748b;font-weight:700;">${t+1}</td>
          <td style="padding:10px;">${n}</td>
          <td style="padding:10px;">
            <div style="font-weight:800;color:#0f172a;font-size:14px;">${r(e.name)}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${r(e.categoryName)}${e.sku?` · SKU: ${r(e.sku)}`:``}${e.barcode?` · ${r(e.barcode)}`:``}</div>
          </td>
          <td style="padding:10px;font-weight:900;color:#059669;font-size:15px;white-space:nowrap;">${e.price.toFixed(2)} ${r(i)}</td>
          <td style="padding:10px;color:#475569;font-weight:700;white-space:nowrap;">${e.costPrice.toFixed(2)} ${r(i)}</td>
          <td style="padding:10px;font-weight:800;color:${e.stock<=e.lowStockThreshold?`#e11d48`:`#0f172a`};">${e.stock} ${r(e.unitType)}</td>
        </tr>
      `}).join(``);return`<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>كتالوج السلع والصور والأثمان - ${r(n.storeName)}</title>
  <style>
    body { font-family: Tahoma, Arial, sans-serif; background:#f8fafc; color:#0f172a; margin:0; padding:20px; }
    .container { max-width:1050px; margin:0 auto; background:#fff; border-radius:20px; border:1px solid #e2e8f0; overflow:hidden; box-shadow:0 10px 30px rgba(15,23,42,0.06); }
    .header { background:linear-gradient(135deg,#064e3b,#0f172a); color:#fff; padding:22px 24px; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; padding:16px 24px; background:#f1f5f9; border-bottom:1px solid #e2e8f0; }
    .kpi { background:#fff; border-radius:14px; padding:12px 14px; border:1px solid #e2e8f0; }
    .kpi-label { font-size:11px; color:#64748b; font-weight:700; }
    .kpi-val { font-size:18px; font-weight:900; margin-top:4px; color:#0f172a; }
    .toolbar { padding:14px 24px; display:flex; gap:10px; align-items:center; justify-content:space-between; flex-wrap:wrap; border-bottom:1px solid #e2e8f0; }
    .search { flex:1; min-width:220px; padding:10px 14px; border-radius:12px; border:1px solid #cbd5e1; font-size:13px; }
    .btn { padding:10px 16px; border-radius:12px; border:none; background:#059669; color:#fff; font-weight:800; font-size:12px; cursor:pointer; }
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
          <h1 style="margin:0;font-size:20px;">📦 سجل السلع بالصور والأثمان — ${r(n.storeName)}</h1>
          <div style="font-size:12px;color:#a7f3d0;margin-top:4px;">تاريخ التصدير: ${r(l)}</div>
        </div>
        ${n.phone?`<div style="font-size:12px;color:#e2e8f0;">📞 ${r(n.phone)}</div>`:``}
      </div>
      ${a?`<div style="margin-top:10px;padding:8px 12px;background:rgba(255,255,255,0.12);border-radius:10px;font-size:12px;">📝 ${r(a)}</div>`:``}
    </div>

    <div class="kpis">
      <div class="kpi"><div class="kpi-label">عدد السلع المسجلة</div><div class="kpi-val">${t.length}</div></div>
      <div class="kpi"><div class="kpi-label">سلع مرفقة بصور</div><div class="kpi-val" style="color:#059669;">${c}</div></div>
      <div class="kpi"><div class="kpi-label">قيمة البيع الإجمالية</div><div class="kpi-val" style="color:#059669;">${o.toFixed(2)} ${r(i)}</div></div>
      <div class="kpi"><div class="kpi-label">قيمة الشراء الإجمالية</div><div class="kpi-val">${s.toFixed(2)} ${r(i)}</div></div>
    </div>

    <div class="toolbar">
      <input class="search" type="text" placeholder="ابحث باسم السلعة، الفئة أو الباركود..." oninput="filterRows(this.value)" />
      <button class="btn" onclick="window.print()">🖨️ طباعة / حفظ PDF</button>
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
        <tbody id="catalog-body">${u}</tbody>
      </table>
    </div>
  </div>
  <script>
    function filterRows(q) {
      var val = (q || '').trim().toLowerCase();
      var rows = document.querySelectorAll('#catalog-body tr');
      for (var i = 0; i < rows.length; i++) {
        var hay = rows[i].getAttribute('data-search') || '';
        rows[i].style.display = !val || hay.indexOf(val) !== -1 ? '' : 'none';
      }
    }
  <\/script>
</body>
</html>`}function a(e){return JSON.stringify({format:`KadiPOS_Catalog_With_Images_v1`,exportedAt:new Date().toISOString(),storeName:e.settings.storeName,currencySymbol:e.currencySymbol,count:e.items.length,products:e.items},null,2)}function o(e){let t=e.items.slice(0,25).map(t=>`
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-weight:700;">${r(t.name)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;">${r(t.categoryName)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#059669;font-weight:800;">${t.price.toFixed(2)} ${r(e.currencySymbol)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${t.stock} ${r(t.unitType)}</td>
      </tr>`).join(``);return`
  <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#065f46;color:#ffffff;padding:18px 20px;">
      <h2 style="margin:0;font-size:18px;">📦 ملف السلع والصور والأثمان — ${r(e.settings.storeName)}</h2>
      <p style="margin:4px 0 0;font-size:12px;color:#d1fae5;">تم إرفاق الملف الكامل (${e.items.length} سلعة مع الصور والأثمان) في المرفقات أدناه.</p>
    </div>
    <div style="padding:18px 20px;font-size:13px;color:#1e293b;">
      ${e.note?`<p style="background:#f1f5f9;padding:10px 12px;border-radius:10px;margin-top:0;">📝 <strong>ملاحظة:</strong> ${r(e.note)}</p>`:``}
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#f8fafc;text-align:right;">
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">السلعة</th>
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">الفئة</th>
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">ثمن البيع</th>
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">الكمية</th>
          </tr>
        </thead>
        <tbody>${t}</tbody>
      </table>
      ${e.items.length>25?`<p style="font-size:11px;color:#64748b;margin-top:10px;">... والمزيد (${e.items.length-25} سلعة أخرى موجودة كاملة مع صورها في الملف المرفق).</p>`:``}
    </div>
  </div>`}function s(e,t,n){let r=new Blob([e],{type:n}),i=URL.createObjectURL(r),a=document.createElement(`a`);a.href=i,a.download=t,document.body.appendChild(a),a.click(),document.body.removeChild(a),window.dispatchEvent(new CustomEvent(`kadi:pdf-ready`,{detail:{blobUrl:i,filename:t}}))}export{s as a,n as i,i as n,e as o,a as r,o as t};