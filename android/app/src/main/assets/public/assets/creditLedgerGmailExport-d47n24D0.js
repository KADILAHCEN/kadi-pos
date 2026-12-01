function e(e){return String(e||``).replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function t(e,t,n=`all`){let r=new Map;for(let e of t){let t=r.get(e.customerId)||[];t.push(e),r.set(e.customerId,t)}let i=n===`debtors`?e.filter(e=>e.balance>0):[...e],a=new Set(i.map(e=>e.id)),o=t.filter(e=>a.has(e.customerId)).sort((e,t)=>new Date(t.date).getTime()-new Date(e.date).getTime()),s=i.map(e=>{let t=r.get(e.id)||[],n=0,i=0,a;for(let e of t)e.type===`debt`?n+=e.amount:i+=e.amount,(!a||new Date(e.date)>new Date(a))&&(a=e.date);let o=!!(e.creditLimit&&e.creditLimit>0&&e.balance>e.creditLimit);return{customer:e,totalDebtTaken:n,totalPaid:i,txCount:t.length,latestTxDate:a,isOverLimit:o}}).sort((e,t)=>t.customer.balance-e.customer.balance||e.customer.name.localeCompare(t.customer.name)),c=s.reduce((e,t)=>e+Math.max(0,t.customer.balance),0),l=s.filter(e=>e.customer.balance>0).length,u=s.filter(e=>e.isOverLimit).length,d=o.filter(e=>e.type===`debt`).reduce((e,t)=>e+t.amount,0),f=o.filter(e=>e.type===`payment`).reduce((e,t)=>e+t.amount,0);return{customerRows:s,scopedCustomers:i,scopedTransactions:o,totalOutstandingDebt:c,debtorsCount:l,overLimitCount:u,totalDebtsRecorded:d,totalPaymentsReceived:f,collectionRatePct:d>0?Math.min(100,Math.round(f/d*100)):c===0?100:0}}function n(n){let{customers:r,creditTransactions:i,settings:a,currencySymbol:o,scope:s=`all`,note:c}=n,l=t(r,i,s),u=new Date().toLocaleString(`ar-MA`),d=l.customerRows.map((t,n)=>{let r=t.customer,i=t.isOverLimit?`<span style="background:#ffe4e6;color:#be123c;padding:3px 8px;border-radius:8px;font-size:11px;font-weight:800;">تجاوز السقف</span>`:r.balance>0?`<span style="background:#fef3c7;color:#b45309;padding:3px 8px;border-radius:8px;font-size:11px;font-weight:800;">عليه كريدي</span>`:`<span style="background:#d1fae5;color:#047857;padding:3px 8px;border-radius:8px;font-size:11px;font-weight:800;">خالص</span>`,a=t.latestTxDate?new Date(t.latestTxDate).toLocaleDateString(`ar-MA`):`—`;return`
        <tr data-kind="${t.isOverLimit?`over`:r.balance>0?`debtor`:`settled`}" data-search="${e(`${r.name} ${r.phone} ${r.notes||``}`.toLowerCase())}" style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:10px;text-align:center;color:#64748b;font-weight:700;">${n+1}</td>
          <td style="padding:10px;">
            <div style="font-weight:800;color:#0f172a;font-size:14px;">${e(r.name)}</div>
            ${r.notes?`<div style="font-size:11px;color:#64748b;margin-top:2px;">${e(r.notes)}</div>`:``}
          </td>
          <td style="padding:10px;font-family:monospace;color:#334155;" dir="ltr">${e(r.phone||`—`)}</td>
          <td style="padding:10px;color:#b45309;font-weight:700;white-space:nowrap;">${t.totalDebtTaken.toFixed(2)} ${e(o)}</td>
          <td style="padding:10px;color:#059669;font-weight:700;white-space:nowrap;">${t.totalPaid.toFixed(2)} ${e(o)}</td>
          <td style="padding:10px;font-weight:900;font-size:14px;color:${r.balance>0?`#d97706`:`#059669`};white-space:nowrap;">${r.balance.toFixed(2)} ${e(o)}</td>
          <td style="padding:10px;color:#64748b;font-size:12px;">${r.creditLimit?`${r.creditLimit.toFixed(2)} ${e(o)}`:`مفتوح`}</td>
          <td style="padding:10px;color:#64748b;font-size:12px;">${e(a)} (${t.txCount})</td>
          <td style="padding:10px;">${i}</td>
        </tr>`}).join(``),f=l.scopedTransactions.map((t,n)=>{let r=t.type===`debt`;return`
        <tr data-search="${e(`${t.customerName} ${t.notes||``} ${t.receiptNumber||``}`.toLowerCase())}" style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:9px;text-align:center;color:#64748b;font-size:12px;">${n+1}</td>
          <td style="padding:9px;font-size:12px;color:#334155;white-space:nowrap;">${e(new Date(t.date).toLocaleString(`ar-MA`))}</td>
          <td style="padding:9px;font-weight:800;color:#0f172a;">${e(t.customerName)}</td>
          <td style="padding:9px;">
            <span style="padding:3px 8px;border-radius:8px;font-size:11px;font-weight:800;background:${r?`#fef3c7`:`#d1fae5`};color:${r?`#b45309`:`#047857`};">
              ${r?`تقييد كريدي (+)`:`تسديد دفعة (-)`}
            </span>
          </td>
          <td style="padding:9px;font-weight:900;color:${r?`#d97706`:`#059669`};white-space:nowrap;">${r?`+`:`-`}${t.amount.toFixed(2)} ${e(o)}</td>
          <td style="padding:9px;font-size:12px;color:#64748b;white-space:nowrap;">${t.previousBalance.toFixed(2)} ➔ <strong>${t.newBalance.toFixed(2)}</strong> ${e(o)}</td>
          <td style="padding:9px;font-size:12px;color:#475569;">${e([t.receiptNumber,t.notes].filter(Boolean).join(` · `)||`—`)}</td>
        </tr>`}).join(``);return`<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>كناش الكريدي — ${e(a.storeName)}</title>
  <style>
    body { font-family: Tahoma, Arial, sans-serif; background:#f8fafc; color:#0f172a; margin:0; padding:20px; }
    .container { max-width:1100px; margin:0 auto; background:#fff; border-radius:20px; border:1px solid #e2e8f0; overflow:hidden; box-shadow:0 10px 30px rgba(15,23,42,0.06); }
    .header { background:linear-gradient(135deg,#92400e,#0f172a); color:#fff; padding:22px 24px; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(175px,1fr)); gap:12px; padding:16px 24px; background:#fffbeb; border-bottom:1px solid #fde68a; }
    .kpi { background:#fff; border-radius:14px; padding:12px 14px; border:1px solid #fde68a; }
    .kpi-label { font-size:11px; color:#64748b; font-weight:700; }
    .kpi-val { font-size:18px; font-weight:900; margin-top:4px; color:#0f172a; }
    .toolbar { padding:14px 24px; display:flex; gap:10px; align-items:center; justify-content:space-between; flex-wrap:wrap; border-bottom:1px solid #e2e8f0; }
    .search { flex:1; min-width:220px; padding:10px 14px; border-radius:12px; border:1px solid #cbd5e1; font-size:13px; }
    .btn { padding:9px 14px; border-radius:12px; border:1px solid #cbd5e1; background:#fff; color:#0f172a; font-weight:800; font-size:12px; cursor:pointer; }
    .btn-primary { background:#d97706; color:#fff; border-color:#d97706; }
    .section-title { padding:14px 24px 8px; font-size:15px; font-weight:900; color:#0f172a; border-top:1px solid #e2e8f0; background:#f8fafc; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th { background:#f8fafc; text-align:right; padding:11px 10px; font-size:12px; color:#475569; border-bottom:2px solid #e2e8f0; }
    @media print { .toolbar { display:none; } body { padding:0; background:#fff; } .container { border:none; box-shadow:none; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h1 style="margin:0;font-size:20px;">📒 كناش الكريدي وحسابات الزبناء — ${e(a.storeName)}</h1>
          <div style="font-size:12px;color:#fde68a;margin-top:4px;">تاريخ التصدير: ${e(u)} · النطاق: ${s===`debtors`?`المدينون فقط (الرصيد > 0)`:`كافة الزبناء وسجل الحركات`}</div>
        </div>
        ${a.phone?`<div style="font-size:12px;color:#e2e8f0;">📞 ${e(a.phone)}</div>`:``}
      </div>
      ${c?`<div style="margin-top:10px;padding:8px 12px;background:rgba(255,255,255,0.12);border-radius:10px;font-size:12px;">📝 ${e(c)}</div>`:``}
    </div>

    <div class="kpis">
      <div class="kpi"><div class="kpi-label">إجمالي الكريدي المعلق بالمحل</div><div class="kpi-val" style="color:#d97706;">${l.totalOutstandingDebt.toFixed(2)} ${e(o)}</div></div>
      <div class="kpi"><div class="kpi-label">عدد الزبناء المدينين</div><div class="kpi-val">${l.debtorsCount} <span style="font-size:12px;color:#64748b;">من ${l.scopedCustomers.length}</span></div></div>
      <div class="kpi"><div class="kpi-label">إجمالي الديون المقيدة</div><div class="kpi-val">${l.totalDebtsRecorded.toFixed(2)} ${e(o)}</div></div>
      <div class="kpi"><div class="kpi-label">المحصّل (نسبة الاستخلاص)</div><div class="kpi-val" style="color:#059669;">${l.totalPaymentsReceived.toFixed(2)} ${e(o)} <span style="font-size:12px;">(${l.collectionRatePct}%)</span></div></div>
    </div>

    <div class="toolbar">
      <input id="qInput" class="search" type="text" placeholder="ابحث باسم الزبون، الهاتف أو الملاحظة..." oninput="applyFilters()" />
      <button class="btn" onclick="setKind('all')">الكل</button>
      <button class="btn" onclick="setKind('debtor')">المدينون فقط</button>
      <button class="btn" onclick="setKind('over')">تجاوزوا السقف (${l.overLimitCount})</button>
      <button class="btn btn-primary" onclick="window.print()">🖨️ طباعة / حفظ PDF</button>
    </div>

    <div class="section-title">👥 قائمة حسابات الزبناء في كناش الكريدي (${l.customerRows.length})</div>
    <div style="overflow-x:auto;">
      <table>
        <thead>
          <tr>
            <th style="text-align:center;">#</th>
            <th>الزبون</th>
            <th>الهاتف</th>
            <th>مجموع الديون</th>
            <th>مجموع الدفعات</th>
            <th>الباقي بذمته</th>
            <th>سقف الكريدي</th>
            <th>آخر حركة</th>
            <th>الحالة</th>
          </tr>
        </thead>
        <tbody id="customers-body">${d}</tbody>
      </table>
    </div>

    <div class="section-title">🧾 سجل حركات الكريدي والأداء (${l.scopedTransactions.length} عملية)</div>
    <div style="overflow-x:auto;">
      <table>
        <thead>
          <tr>
            <th style="text-align:center;">#</th>
            <th>التاريخ والوقت</th>
            <th>الزبون</th>
            <th>نوع العملية</th>
            <th>المبلغ</th>
            <th>تطور الرصيد</th>
            <th>الوصل / ملاحظات</th>
          </tr>
        </thead>
        <tbody id="tx-body">${f}</tbody>
      </table>
    </div>
  </div>
  <script>
    var activeKind = 'all';
    function setKind(k) { activeKind = k; applyFilters(); }
    function applyFilters() {
      var val = (document.getElementById('qInput').value || '').trim().toLowerCase();
      var cRows = document.querySelectorAll('#customers-body tr');
      for (var i = 0; i < cRows.length; i++) {
        var hay = cRows[i].getAttribute('data-search') || '';
        var kind = cRows[i].getAttribute('data-kind') || '';
        var matchText = !val || hay.indexOf(val) !== -1;
        var matchKind = activeKind === 'all' || (activeKind === 'debtor' && (kind === 'debtor' || kind === 'over')) || kind === activeKind;
        cRows[i].style.display = (matchText && matchKind) ? '' : 'none';
      }
      var tRows = document.querySelectorAll('#tx-body tr');
      for (var j = 0; j < tRows.length; j++) {
        var tHay = tRows[j].getAttribute('data-search') || '';
        tRows[j].style.display = !val || tHay.indexOf(val) !== -1 ? '' : 'none';
      }
    }
  <\/script>
</body>
</html>`}function r(e){let{customers:n,creditTransactions:r,settings:i,currencySymbol:a,scope:o=`all`}=e,s=t(n,r,o);return JSON.stringify({format:`KadiPOS_CreditLedger_v1`,exportedAt:new Date().toISOString(),storeName:i.storeName,currencySymbol:a,scope:o,summary:{totalOutstandingDebt:Number(s.totalOutstandingDebt.toFixed(2)),debtorsCount:s.debtorsCount,totalCustomers:s.scopedCustomers.length,overLimitCount:s.overLimitCount,totalDebtsRecorded:Number(s.totalDebtsRecorded.toFixed(2)),totalPaymentsReceived:Number(s.totalPaymentsReceived.toFixed(2)),collectionRatePct:s.collectionRatePct},customers:s.scopedCustomers,creditTransactions:s.scopedTransactions},null,2)}function i(n){let{customers:r,creditTransactions:i,settings:a,currencySymbol:o,scope:s=`all`,note:c}=n,l=t(r,i,s),u=l.customerRows.slice(0,30).map(t=>`
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-weight:700;">${e(t.customer.name)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b;" dir="ltr">${e(t.customer.phone||`—`)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#059669;">${t.totalPaid.toFixed(2)} ${e(o)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-weight:900;color:${t.customer.balance>0?`#d97706`:`#059669`};">${t.customer.balance.toFixed(2)} ${e(o)}</td>
      </tr>`).join(``);return`
  <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#92400e;color:#ffffff;padding:18px 20px;">
      <h2 style="margin:0;font-size:18px;">📒 كناش الكريدي — ${e(a.storeName)}</h2>
      <p style="margin:4px 0 0;font-size:12px;color:#fef3c7;">مرفق ملف كناش الكريدي الكامل (${l.scopedCustomers.length} زبون · ${l.scopedTransactions.length} حركة دين/أداء).</p>
    </div>
    <div style="padding:18px 20px;font-size:13px;color:#1e293b;">
      ${c?`<p style="background:#f8fafc;padding:10px 12px;border-radius:10px;margin-top:0;">📝 <strong>ملاحظة:</strong> ${e(c)}</p>`:``}
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
        <div style="flex:1;min-width:140px;background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:10px;">
          <div style="font-size:11px;color:#92400e;">إجمالي الكريدي المعلق</div>
          <div style="font-size:17px;font-weight:900;color:#d97706;">${l.totalOutstandingDebt.toFixed(2)} ${e(o)}</div>
        </div>
        <div style="flex:1;min-width:140px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:10px;">
          <div style="font-size:11px;color:#065f46;">إجمالي المحصّل (${l.collectionRatePct}%)</div>
          <div style="font-size:17px;font-weight:900;color:#059669;">${l.totalPaymentsReceived.toFixed(2)} ${e(o)}</div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#f8fafc;text-align:right;">
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">الزبون</th>
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">الهاتف</th>
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">المسدد</th>
            <th style="padding:8px;border-bottom:2px solid #cbd5e1;">الباقي بذمته</th>
          </tr>
        </thead>
        <tbody>${u}</tbody>
      </table>
      ${l.customerRows.length>30?`<p style="font-size:11px;color:#64748b;margin-top:10px;">... وبقية الزبناء (${l.customerRows.length-30} زبون) وسجل كل الحركات موجودة بالكامل في الملفات المرفقة.</p>`:``}
    </div>
  </div>`}export{t as i,n,r,i as t};