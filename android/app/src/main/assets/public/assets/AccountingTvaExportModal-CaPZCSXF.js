import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Ut as Landmark, dn as FileText, fn as FileSpreadsheet, r as X } from "./vendor-ui-cArkjv07.js";
import { n as usePos } from "./PosContext-Bp79RfsZ.js";
import { i as writeSync, n as utils } from "./vendor-xlsx-CFiObV0W.js";
import { t as E } from "./vendor-pdf-BeE-tCWx.js";
import { E as saveCanvasAsPaginatedA4Pdf, O as triggerPdfDownload, y as drawStoreLogoBadge } from "./index-CvydgY-j.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/utils/accountingExport.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
function getMonthRange(yearMonth) {
	const [yStr, mStr] = yearMonth.split("-");
	const y = parseInt(yStr, 10) || (/* @__PURE__ */ new Date()).getFullYear();
	const m = parseInt(mStr, 10) || 1;
	const lastDay = new Date(y, m, 0).getDate();
	const mm = String(m).padStart(2, "0");
	const dd = String(lastDay).padStart(2, "0");
	return {
		start: `${y}-${mm}-01`,
		end: `${y}-${mm}-${dd}`,
		label: `${y}-${mm}`
	};
}
function getQuarterRangeForAccounting(year, quarter) {
	const [start, end] = {
		Q1: [`${year}-01-01`, `${year}-03-31`],
		Q2: [`${year}-04-01`, `${year}-06-30`],
		Q3: [`${year}-07-01`, `${year}-09-30`],
		Q4: [`${year}-10-01`, `${year}-12-31`]
	}[quarter];
	return {
		start,
		end,
		label: `${year} ${quarter}`
	};
}
function computeAccountingTvaReport(params) {
	const { orders, products, supplierInvoices, expenses, cpuSettings, reportParams } = params;
	const { startDate, endDate, vatRatePct, periodLabel } = reportParams;
	const startMs = (/* @__PURE__ */ new Date(`${startDate}T00:00:00`)).getTime();
	const endMs = (/* @__PURE__ */ new Date(`${endDate}T23:59:59.999`)).getTime();
	const productById = /* @__PURE__ */ new Map();
	products.forEach((p) => productById.set(p.id, p));
	const vatMultiplier = 1 + Math.max(0, vatRatePct) / 100;
	let totalSalesTtc = 0;
	let taxableSalesTtc = 0;
	let exemptSalesTtc = 0;
	let salesHt = 0;
	let tvaCollectee = 0;
	const orderRows = [];
	orders.forEach((o) => {
		if (o.status === "refunded") return;
		const ms = new Date(o.date).getTime();
		if (Number.isNaN(ms) || ms < startMs || ms > endMs) return;
		const netOrderTtc = Math.max(0, Number(((o.grandTotal || 0) - (o.refundedAmount || 0)).toFixed(2)));
		if (netOrderTtc <= 0) return;
		let rawTaxable = 0;
		let rawExempt = 0;
		o.items.forEach((it) => {
			const prod = productById.get(it.productId);
			const effectiveQty = Math.max(0, it.quantity - (it.returnedQty || 0));
			const lineShare = it.quantity > 0 ? it.total * effectiveQty / it.quantity : it.total;
			if (prod?.taxExempt) rawExempt += lineShare;
			else rawTaxable += lineShare;
		});
		const rawSum = rawTaxable + rawExempt;
		const orderTaxableTtc = rawSum > 0 ? Number((netOrderTtc * rawTaxable / rawSum).toFixed(2)) : netOrderTtc;
		const orderExemptTtc = Number(Math.max(0, netOrderTtc - orderTaxableTtc).toFixed(2));
		const orderTaxableHt = vatRatePct > 0 ? orderTaxableTtc / vatMultiplier : orderTaxableTtc;
		const orderTva = orderTaxableTtc - orderTaxableHt;
		const orderTotalHt = Number((orderTaxableHt + orderExemptTtc).toFixed(2));
		const orderTvaClean = Number(orderTva.toFixed(2));
		totalSalesTtc += netOrderTtc;
		taxableSalesTtc += orderTaxableTtc;
		exemptSalesTtc += orderExemptTtc;
		salesHt += orderTotalHt;
		tvaCollectee += orderTvaClean;
		orderRows.push({
			orderNumber: o.orderNumber,
			date: o.date.slice(0, 16).replace("T", " "),
			customerName: o.customerName || "-",
			paymentMethod: o.paymentMethod,
			ttcNet: netOrderTtc,
			taxableTtc: orderTaxableTtc,
			exemptTtc: orderExemptTtc,
			ht: orderTotalHt,
			tvaCollectee: orderTvaClean
		});
	});
	const officialInvoiceRows = [];
	let officialPurchasesTtc = 0;
	let officialPurchasesHt = 0;
	let tvaDeductible = 0;
	let informalInvoicesCount = 0;
	let informalPurchasesTotal = 0;
	supplierInvoices.forEach((inv) => {
		const ms = (/* @__PURE__ */ new Date(`${inv.date}T12:00:00`)).getTime();
		if (Number.isNaN(ms) || ms < startMs || ms > endMs) return;
		const cleanIce = (inv.supplierIce || "").trim();
		const isOfficial = inv.invoiceType === "official_ice" || cleanIce.length >= 5;
		const ttc = Math.max(0, Number(inv.totalAmount) || 0);
		if (isOfficial) {
			const ht = Number((vatRatePct > 0 ? ttc / vatMultiplier : ttc).toFixed(2));
			const tva = Number((ttc - ht).toFixed(2));
			officialPurchasesTtc += ttc;
			officialPurchasesHt += ht;
			tvaDeductible += tva;
			officialInvoiceRows.push({
				id: inv.id,
				date: inv.date,
				invoiceNumber: inv.invoiceNumber,
				supplierName: inv.supplierName,
				supplierIce: cleanIce || "-",
				ttc,
				ht,
				tvaDeductible: tva,
				status: inv.status
			});
		} else {
			informalInvoicesCount++;
			informalPurchasesTotal += ttc;
		}
	});
	const periodExpenses = expenses.filter((e) => {
		const ms = (/* @__PURE__ */ new Date(`${e.date}T12:00:00`)).getTime();
		return !Number.isNaN(ms) && ms >= startMs && ms <= endMs;
	});
	const operatingExpensesTotal = Number(periodExpenses.reduce((s, e) => s + (e.amount || 0), 0).toFixed(2));
	const coeffPct = cpuSettings?.professionCoeffPct ?? 6;
	const cpuRatePct = cpuSettings?.taxRatePct ?? 10;
	const estimatedCpuTax = Number((totalSalesTtc * (coeffPct / 100) * (cpuRatePct / 100)).toFixed(2));
	const cleanTvaCol = Number(tvaCollectee.toFixed(2));
	const cleanTvaDed = Number(tvaDeductible.toFixed(2));
	return {
		periodLabel,
		startDate,
		endDate,
		vatRatePct,
		ordersCount: orderRows.length,
		totalSalesTtc: Number(totalSalesTtc.toFixed(2)),
		taxableSalesTtc: Number(taxableSalesTtc.toFixed(2)),
		exemptSalesTtc: Number(exemptSalesTtc.toFixed(2)),
		salesHt: Number(salesHt.toFixed(2)),
		tvaCollectee: cleanTvaCol,
		officialInvoicesCount: officialInvoiceRows.length,
		officialPurchasesTtc: Number(officialPurchasesTtc.toFixed(2)),
		officialPurchasesHt: Number(officialPurchasesHt.toFixed(2)),
		tvaDeductible: cleanTvaDed,
		informalInvoicesCount,
		informalPurchasesTotal: Number(informalPurchasesTotal.toFixed(2)),
		netTvaPayable: Number((cleanTvaCol - cleanTvaDed).toFixed(2)),
		operatingExpensesTotal,
		estimatedCpuTax,
		orderRows,
		officialInvoiceRows,
		periodExpenses
	};
}
function exportAccountingTvaExcel(report, settings, currencySymbol, language) {
	const isAr = language === "ar";
	const wb = utils.book_new();
	const summaryRows = [
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? "المتجر / الشركة" : "Entreprise",
			[isAr ? "القيمة" : "Valeur"]: settings.storeName
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: "ICE / Identifiant Fiscal",
			[isAr ? "القيمة" : "Valeur"]: settings.taxNumber || "-"
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? "السجل التجاري / Patente" : "RC / Patente",
			[isAr ? "القيمة" : "Valeur"]: settings.commercialRegistration || "-"
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? "الفترة المحاسبية" : "Période",
			[isAr ? "القيمة" : "Valeur"]: `${report.periodLabel} (${report.startDate} → ${report.endDate})`
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? "سعر الضريبة TVA المعتمد" : "Taux TVA (%)",
			[isAr ? "القيمة" : "Valeur"]: `${report.vatRatePct}%`
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `رقم المعاملات الإجمالي TTC (${currencySymbol})` : `CA Total TTC (${currencySymbol})`,
			[isAr ? "القيمة" : "Valeur"]: report.totalSalesTtc
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `مبيعات معفاة من TVA (${currencySymbol})` : `Ventes Exonérées (${currencySymbol})`,
			[isAr ? "القيمة" : "Valeur"]: report.exemptSalesTtc
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `صافي المبيعات HT (${currencySymbol})` : `Total Ventes HT (${currencySymbol})`,
			[isAr ? "القيمة" : "Valeur"]: report.salesHt
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `TVA المحصلة على المبيعات (${currencySymbol})` : `TVA Collectée (${currencySymbol})`,
			[isAr ? "القيمة" : "Valeur"]: report.tvaCollectee
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `المشتريات الرسمية بـ ICE (TTC)` : `Achats Officiels ICE (TTC)`,
			[isAr ? "القيمة" : "Valeur"]: report.officialPurchasesTtc
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `TVA القابلة للاسترجاع (${currencySymbol})` : `TVA Déductible (${currencySymbol})`,
			[isAr ? "القيمة" : "Valeur"]: report.tvaDeductible
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `صافي TVA الواجب أداؤها (${currencySymbol})` : `TVA Nette à Payer (${currencySymbol})`,
			[isAr ? "القيمة" : "Valeur"]: report.netTvaPayable
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `فواتير غير رسمية / نوار (خارج TVA)` : `Achats Informels (Hors TVA)`,
			[isAr ? "القيمة" : "Valeur"]: report.informalPurchasesTotal
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `مصاريف التشغيل العامة (${currencySymbol})` : `Charges Générales (${currencySymbol})`,
			[isAr ? "القيمة" : "Valeur"]: report.operatingExpensesTotal
		},
		{
			[isAr ? "البيان المحاسبي" : "Rubrique"]: isAr ? `تقدير الضريبة الموحدة CPU (${currencySymbol})` : `Estimation CPU (${currencySymbol})`,
			[isAr ? "القيمة" : "Valeur"]: report.estimatedCpuTax
		}
	];
	utils.book_append_sheet(wb, utils.json_to_sheet(summaryRows), "TVA_Summary");
	const iceRows = report.officialInvoiceRows.map((r, i) => ({
		"#": i + 1,
		[isAr ? "التاريخ" : "Date"]: r.date,
		[isAr ? "رقم الفاتورة" : "N° Facture"]: r.invoiceNumber,
		[isAr ? "المورد" : "Fournisseur"]: r.supplierName,
		ICE: r.supplierIce,
		[`TTC (${currencySymbol})`]: r.ttc,
		[`HT (${currencySymbol})`]: r.ht,
		[`TVA Déductible (${currencySymbol})`]: r.tvaDeductible,
		[isAr ? "الحالة" : "Statut"]: r.status
	}));
	utils.book_append_sheet(wb, utils.json_to_sheet(iceRows), "Achats_ICE");
	const salesRows = report.orderRows.map((r, i) => ({
		"#": i + 1,
		[isAr ? "رقم الفاتورة" : "Ticket"]: r.orderNumber,
		[isAr ? "التاريخ" : "Date"]: r.date,
		[isAr ? "الزبون" : "Client"]: r.customerName,
		[isAr ? "الدفع" : "Mode"]: r.paymentMethod,
		[`TTC (${currencySymbol})`]: r.ttcNet,
		[`HT (${currencySymbol})`]: r.ht,
		[`TVA Collectée (${currencySymbol})`]: r.tvaCollectee,
		[`Exonéré (${currencySymbol})`]: r.exemptTtc
	}));
	utils.book_append_sheet(wb, utils.json_to_sheet(salesRows), "Journal_Ventes");
	const expRows = report.periodExpenses.map((e, i) => ({
		"#": i + 1,
		[isAr ? "التاريخ" : "Date"]: e.date,
		[isAr ? "البيان" : "Libellé"]: e.name,
		[isAr ? "التصنيف" : "Catégorie"]: e.category,
		[`Montant (${currencySymbol})`]: e.amount,
		[isAr ? "ملاحظات" : "Notes"]: e.notes || ""
	}));
	utils.book_append_sheet(wb, utils.json_to_sheet(expRows), "Charges");
	const filename = `KadiPOS_Compta_TVA_${report.periodLabel.replace(/\s+/g, "_")}.xlsx`;
	const wbout = writeSync(wb, {
		bookType: "xlsx",
		type: "array"
	});
	const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	link.style.display = "none";
	document.body.appendChild(link);
	link.dispatchEvent(new MouseEvent("click", {
		bubbles: true,
		cancelable: true,
		view: window
	}));
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("kadi:pdf-ready", { detail: {
		blobUrl: url,
		filename
	} }));
	setTimeout(() => {
		if (link.parentNode) link.parentNode.removeChild(link);
	}, 2e3);
	setTimeout(() => URL.revokeObjectURL(url), 6e4);
	return filename;
}
function exportAccountingTvaPdf(report, settings, currencySymbol, language) {
	const isAr = language === "ar";
	const rows = report.officialInvoiceRows.slice(0, 60);
	const width = 794;
	const rowH = 26;
	const height = Math.max(1123, 500 + Math.max(1, rows.length) * rowH + 140);
	const scale = Math.min(2, 12e3 / Math.max(1, height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(width * scale);
	canvas.height = Math.round(height * scale);
	const ctx = canvas.getContext("2d");
	ctx.scale(scale, scale);
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, width, height);
	const padX = 36;
	const contentW = 722;
	const startEdge = isAr ? 758 : padX;
	const endEdge = isAr ? padX : 758;
	let curY = 34;
	const drawText = (text, x, y, opts) => {
		ctx.save();
		ctx.font = opts?.font || "11px \"Cairo\", \"Segoe UI\", Tahoma, sans-serif";
		ctx.fillStyle = opts?.color || "#0f172a";
		ctx.textAlign = opts?.align || (isAr ? "right" : "left");
		ctx.direction = isAr ? "rtl" : "ltr";
		if (opts?.maxWidth) ctx.fillText(text, x, y, opts.maxWidth);
		else ctx.fillText(text, x, y);
		ctx.restore();
	};
	ctx.fillStyle = "#0f172a";
	ctx.fillRect(padX, curY, contentW, 92);
	const logoDrawn = drawStoreLogoBadge(ctx, settings.storeLogo, isAr ? 692 : 50, curY + 18, 54);
	const titleX = startEdge - (isAr ? 16 + (logoDrawn ? 64 : 0) : -(16 + (logoDrawn ? 64 : 0)));
	drawText(settings.storeName || "Kadi POS", titleX, curY + 32, {
		font: "bold 18px \"Cairo\", sans-serif",
		color: "#ffffff",
		maxWidth: 320
	});
	drawText(`ICE: ${settings.taxNumber || "-"} · RC: ${settings.commercialRegistration || "-"}`, titleX, curY + 54, {
		font: "10px \"Cairo\", monospace",
		color: "#cbd5e1",
		maxWidth: 340
	});
	drawText(`${settings.address || ""} · ${settings.phone || ""}`, titleX, curY + 72, {
		font: "10px \"Cairo\", sans-serif",
		color: "#94a3b8",
		maxWidth: 340
	});
	drawText(isAr ? "بيان المحاسبة والـ TVA الرسمي" : "Déclaration Comptable TVA & ICE", endEdge + (isAr ? 16 : -16), curY + 34, {
		font: "bold 14px \"Cairo\", sans-serif",
		color: "#34d399",
		align: isAr ? "left" : "right"
	});
	drawText(`${report.periodLabel} (${report.startDate} → ${report.endDate})`, endEdge + (isAr ? 16 : -16), curY + 56, {
		font: "10px \"Cairo\", sans-serif",
		color: "#e2e8f0",
		align: isAr ? "left" : "right"
	});
	drawText(`${isAr ? "معدل TVA" : "TVA"}: ${report.vatRatePct}%`, endEdge + (isAr ? 16 : -16), curY + 74, {
		font: "bold 10px \"Cairo\", sans-serif",
		color: "#fbbf24",
		align: isAr ? "left" : "right"
	});
	curY += 112;
	const cardW = 698 / 3;
	[
		{
			label: isAr ? "إجمالي المبيعات (TTC)" : "CA Ventes (TTC)",
			val: `${report.totalSalesTtc.toFixed(2)} ${currencySymbol}`,
			sub: `HT: ${report.salesHt.toFixed(2)} · ${report.ordersCount} ${isAr ? "فاتورة" : "tickets"}`,
			bg: "#f8fafc",
			border: "#cbd5e1",
			valColor: "#0f172a"
		},
		{
			label: isAr ? "TVA المحصلة - TVA المسترجعة" : "TVA Collectée / Déductible",
			val: `${report.tvaCollectee.toFixed(2)} / ${report.tvaDeductible.toFixed(2)}`,
			sub: `${isAr ? "فواتير رسمية ICE:" : "Factures ICE:"} ${report.officialInvoicesCount}`,
			bg: "#eff6ff",
			border: "#bfdbfe",
			valColor: "#1d4ed8"
		},
		{
			label: report.netTvaPayable >= 0 ? isAr ? "صافي TVA المستحقة للدولة" : "TVA Nette à Payer" : isAr ? "فائض / رصيد TVA مسترجع" : "Crédit de TVA",
			val: `${Math.abs(report.netTvaPayable).toFixed(2)} ${currencySymbol}`,
			sub: `${isAr ? "تقدير CPU:" : "CPU Est.:"} ${report.estimatedCpuTax.toFixed(2)} ${currencySymbol}`,
			bg: report.netTvaPayable >= 0 ? "#fef2f2" : "#ecfdf5",
			border: report.netTvaPayable >= 0 ? "#fecaca" : "#a7f3d0",
			valColor: report.netTvaPayable >= 0 ? "#b91c1c" : "#047857"
		}
	].forEach((k, idx) => {
		const kx = padX + idx * 244.66666666666666;
		ctx.fillStyle = k.bg;
		ctx.fillRect(kx, curY, cardW, 64);
		ctx.strokeStyle = k.border;
		ctx.lineWidth = 1;
		ctx.strokeRect(kx, curY, cardW, 64);
		drawText(k.label, kx + cardW / 2, curY + 18, {
			font: "bold 10px \"Cairo\", sans-serif",
			color: "#475569",
			align: "center"
		});
		drawText(k.val, kx + cardW / 2, curY + 38, {
			font: "bold 13px \"Cairo\", monospace",
			color: k.valColor,
			align: "center"
		});
		drawText(k.sub, kx + cardW / 2, curY + 54, {
			font: "9.5px \"Cairo\", sans-serif",
			color: "#64748b",
			align: "center"
		});
	});
	curY += 84;
	drawText(isAr ? `سجل فواتير المشتريات الرسمية (ICE) القابلة لاسترجاع TVA (${rows.length})` : `Relevé des Factures Fournisseurs ICE (${rows.length})`, startEdge, curY, {
		font: "bold 13px \"Cairo\", sans-serif",
		color: "#0f172a"
	});
	curY += 12;
	ctx.fillStyle = "#0f172a";
	ctx.fillRect(padX, curY, contentW, 28);
	const cols = isAr ? [
		{
			label: "التاريخ",
			x: 748,
			align: "right"
		},
		{
			label: "رقم الفاتورة",
			x: 653,
			align: "right"
		},
		{
			label: "المورد / ICE",
			x: 538,
			align: "right"
		},
		{
			label: "HT",
			x: 221,
			align: "left"
		},
		{
			label: "TVA",
			x: 136,
			align: "left"
		},
		{
			label: "TTC",
			x: 48,
			align: "left"
		}
	] : [
		{
			label: "Date",
			x: 46,
			align: "left"
		},
		{
			label: "Facture",
			x: 131,
			align: "left"
		},
		{
			label: "Fournisseur / ICE",
			x: 231,
			align: "left"
		},
		{
			label: "HT",
			x: 578,
			align: "right"
		},
		{
			label: "TVA",
			x: 658,
			align: "right"
		},
		{
			label: "TTC",
			x: 746,
			align: "right"
		}
	];
	cols.forEach((c) => drawText(c.label, c.x, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		color: "#ffffff",
		align: c.align
	}));
	curY += 28;
	if (rows.length === 0) {
		ctx.fillStyle = "#f8fafc";
		ctx.fillRect(padX, curY, contentW, 44);
		drawText(isAr ? "لا توجد فواتير شراء رسمية (ICE) مسجلة ضمن هذه الفترة." : "Aucune facture ICE officielle enregistrée sur cette période.", width / 2, curY + 26, {
			align: "center",
			color: "#64748b"
		});
		curY += 54;
	} else rows.forEach((r, idx) => {
		ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
		ctx.fillRect(padX, curY, contentW, rowH);
		ctx.strokeStyle = "#e2e8f0";
		ctx.lineWidth = .6;
		ctx.beginPath();
		ctx.moveTo(padX, curY + rowH);
		ctx.lineTo(758, curY + rowH);
		ctx.stroke();
		drawText(r.date, cols[0].x, curY + 17, {
			align: cols[0].align,
			font: "10px monospace"
		});
		drawText(r.invoiceNumber, cols[1].x, curY + 17, {
			align: cols[1].align,
			font: "bold 10px monospace",
			maxWidth: 100
		});
		drawText(`${r.supplierName} (${r.supplierIce})`, cols[2].x, curY + 17, {
			align: cols[2].align,
			font: "10px \"Cairo\", sans-serif",
			maxWidth: 230
		});
		drawText(r.ht.toFixed(2), cols[3].x, curY + 17, {
			align: cols[3].align,
			font: "10px monospace"
		});
		drawText(r.tvaDeductible.toFixed(2), cols[4].x, curY + 17, {
			align: cols[4].align,
			font: "bold 10px monospace",
			color: "#047857"
		});
		drawText(r.ttc.toFixed(2), cols[5].x, curY + 17, {
			align: cols[5].align,
			font: "bold 10px monospace"
		});
		curY += rowH;
	});
	curY += 20;
	drawText(`${isAr ? "ملاحظة: المصاريف العامة المسجلة:" : "Charges générales:"} ${report.operatingExpensesTotal.toFixed(2)} ${currencySymbol} · ${isAr ? "المشتريات غير الرسمية (نوار):" : "Achats informels:"} ${report.informalPurchasesTotal.toFixed(2)} ${currencySymbol}`, width / 2, curY, {
		font: "10px \"Cairo\", sans-serif",
		color: "#64748b",
		align: "center"
	});
	const filename = `KadiPOS_Compta_TVA_${report.periodLabel.replace(/\s+/g, "_")}.pdf`;
	const pdf = new E({
		orientation: "portrait",
		unit: "pt",
		format: "a4"
	});
	const { blob } = (() => {
		const pdfWidth = pdf.internal.pageSize.getWidth();
		const pdfHeight = pdf.internal.pageSize.getHeight();
		const renderedH = height * pdfWidth / width;
		if (renderedH <= pdfHeight + 2) {
			pdf.addImage(canvas.toDataURL("image/jpeg", .95), "JPEG", 0, 0, pdfWidth, renderedH);
			return { blob: pdf.output("blob") };
		}
		saveCanvasAsPaginatedA4Pdf(canvas, width, height, filename);
		return { blob: null };
	})();
	if (blob) triggerPdfDownload(blob, filename, pdf);
	return filename;
}
// src/components/cpu/AccountingTvaExportModal.tsx
var import_jsx_runtime = require_jsx_runtime();
var AccountingTvaExportModal = ({ isOpen, onClose }) => {
	const { orders, products, supplierInvoices, expenses, cpuSettings, settings, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const now = /* @__PURE__ */ new Date();
	const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
	const defaultQuarter = now.getMonth() < 3 ? "Q1" : now.getMonth() < 6 ? "Q2" : now.getMonth() < 9 ? "Q3" : "Q4";
	const [periodType, setPeriodType] = (0, import_react.useState)("monthly");
	const [selectedMonth, setSelectedMonth] = (0, import_react.useState)(defaultMonth);
	const [selectedYear, setSelectedYear] = (0, import_react.useState)(now.getFullYear());
	const [selectedQuarter, setSelectedQuarter] = (0, import_react.useState)(defaultQuarter);
	const [customStart, setCustomStart] = (0, import_react.useState)(`${now.getFullYear()}-01-01`);
	const [customEnd, setCustomEnd] = (0, import_react.useState)(now.toISOString().slice(0, 10));
	const [vatRatePct, setVatRatePct] = (0, import_react.useState)(20);
	const [feedbackMsg, setFeedbackMsg] = (0, import_react.useState)(null);
	const reportParams = (0, import_react.useMemo)(() => {
		if (periodType === "monthly") {
			const r = getMonthRange(selectedMonth);
			return {
				startDate: r.start,
				endDate: r.end,
				periodLabel: r.label,
				vatRatePct
			};
		}
		if (periodType === "quarterly") {
			const r = getQuarterRangeForAccounting(selectedYear, selectedQuarter);
			return {
				startDate: r.start,
				endDate: r.end,
				periodLabel: r.label,
				vatRatePct
			};
		}
		return {
			startDate: customStart,
			endDate: customEnd,
			periodLabel: `${customStart} → ${customEnd}`,
			vatRatePct
		};
	}, [
		periodType,
		selectedMonth,
		selectedYear,
		selectedQuarter,
		customStart,
		customEnd,
		vatRatePct
	]);
	const report = (0, import_react.useMemo)(() => computeAccountingTvaReport({
		orders,
		products,
		supplierInvoices,
		expenses,
		cpuSettings,
		reportParams
	}), [
		orders,
		products,
		supplierInvoices,
		expenses,
		cpuSettings,
		reportParams
	]);
	if (!isOpen) return null;
	const handleExportExcel = () => {
		const file = exportAccountingTvaExcel(report, settings, currencySymbol, language);
		setFeedbackMsg(isAr ? `تم تصدير ملف المحاسب Excel: ${file}` : `Fichier Excel exporté : ${file}`);
	};
	const handleExportPdf = () => {
		const file = exportAccountingTvaPdf(report, settings, currencySymbol, language);
		setFeedbackMsg(isAr ? `تم تصدير بيان المحاسبة PDF: ${file}` : `Déclaration PDF exportée : ${file}`);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 backdrop-blur-xs",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-2xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-base sm:text-lg font-black text-slate-900 dark:text-white truncate",
								children: isAr ? "تصدير المحاسبة المغربية والـ TVA و ICE" : "Export Comptable Maroc TVA & ICE"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-slate-400 truncate",
								children: isAr ? "ملف متكامل للمحاسب (TVA المحصلة والمسترجعة وفواتير ICE والـ CPU)" : "TVA Collectée, TVA Déductible ICE, Journal des Ventes et Charges"
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
						"aria-label": "Close",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-5 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [
									{
										id: "monthly",
										label: isAr ? "شهري" : "Mensuel"
									},
									{
										id: "quarterly",
										label: isAr ? "ربع سنوي (تريمستر)" : "Trimestriel"
									},
									{
										id: "custom",
										label: isAr ? "فترة مخصصة" : "Personnalisé"
									}
								].map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setPeriodType(tab.id),
									className: `px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${periodType === tab.id ? "bg-slate-900 dark:bg-emerald-600 border-slate-900 dark:border-emerald-600 text-white" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
									children: tab.label
								}, tab.id))
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
								children: [
									periodType === "monthly" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "اختر الشهر" : "Mois"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "month",
										value: selectedMonth,
										onChange: (e) => setSelectedMonth(e.target.value),
										className: "w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
									})] }),
									periodType === "quarterly" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
											children: isAr ? "السنة" : "Année"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											min: 2020,
											max: 2040,
											value: selectedYear,
											onChange: (e) => setSelectedYear(Number(e.target.value) || now.getFullYear()),
											className: "w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
											children: isAr ? "الربع" : "Trimestre"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: selectedQuarter,
											onChange: (e) => setSelectedQuarter(e.target.value),
											className: "w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Q1",
													children: "Q1 (01-03)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Q2",
													children: "Q2 (04-06)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Q3",
													children: "Q3 (07-09)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Q4",
													children: "Q4 (10-12)"
												})
											]
										})] })]
									}),
									periodType === "custom" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
											children: isAr ? "من تاريخ" : "Du"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "date",
											value: customStart,
											onChange: (e) => setCustomStart(e.target.value),
											className: "w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
											children: isAr ? "إلى تاريخ" : "Au"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "date",
											value: customEnd,
											onChange: (e) => setCustomEnd(e.target.value),
											className: "w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
										})] })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "نسبة TVA المطبقة" : "Taux TVA appliqué"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-4 gap-1.5",
										children: [
											20,
											14,
											10,
											0
										].map((rate) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setVatRatePct(rate),
											className: `py-2 rounded-xl text-xs font-mono font-bold border transition-colors ${vatRatePct === rate ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
											children: [rate, "%"]
										}, rate))
									})] })
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500 dark:text-slate-400",
											children: isAr ? "مبيعات الفترة (TTC)" : "CA Ventes TTC"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-mono tabular-nums text-base font-black text-slate-900 dark:text-white mt-0.5",
											children: [
												report.totalSalesTtc.toFixed(2),
												" ",
												currencySymbol
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] font-mono tabular-nums text-slate-500 mt-0.5",
											children: [
												"HT: ",
												report.salesHt.toFixed(2),
												" · ",
												report.ordersCount,
												" ",
												isAr ? "فاتورة" : "tickets"
											]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500 dark:text-slate-400",
											children: isAr ? "TVA المحصلة" : "TVA Collectée"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-mono tabular-nums text-base font-black text-blue-700 dark:text-blue-400 mt-0.5",
											children: [
												report.tvaCollectee.toFixed(2),
												" ",
												currencySymbol
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] font-mono tabular-nums text-slate-500 mt-0.5",
											children: [
												isAr ? "معفاة:" : "Exonéré:",
												" ",
												report.exemptSalesTtc.toFixed(2)
											]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500 dark:text-slate-400",
											children: isAr ? "TVA المسترجعة (فواتير ICE)" : "TVA Déductible (ICE)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-mono tabular-nums text-base font-black text-emerald-700 dark:text-emerald-400 mt-0.5",
											children: [
												report.tvaDeductible.toFixed(2),
												" ",
												currencySymbol
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] font-mono tabular-nums text-slate-500 mt-0.5",
											children: [
												report.officialInvoicesCount,
												" ",
												isAr ? "فاتورة رسمية" : "factures ICE"
											]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-slate-500 dark:text-slate-400",
										children: report.netTvaPayable >= 0 ? isAr ? "صافي TVA المستحقة للدولة" : "TVA Nette à Payer" : isAr ? "رصيد TVA فائض (Crédit TVA)" : "Crédit de TVA"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `font-mono tabular-nums text-base font-black mt-0.5 ${report.netTvaPayable >= 0 ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`,
										children: [
											Math.abs(report.netTvaPayable).toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-slate-500 dark:text-slate-400",
										children: isAr ? "مشتريات غير رسمية (نوار)" : "Achats informels"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-mono tabular-nums text-base font-black text-slate-800 dark:text-slate-200 mt-0.5",
										children: [
											report.informalPurchasesTotal.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-slate-500 dark:text-slate-400",
										children: isAr ? "تقدير الضريبة الموحدة CPU" : "Estimation CPU"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-mono tabular-nums text-base font-black text-amber-700 dark:text-amber-400 mt-0.5",
										children: [
											report.estimatedCpuTax.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								})
							]
						}),
						feedbackMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300",
							children: feedbackMsg
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: onClose,
							className: "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800",
							children: isAr ? "إغلاق" : "Fermer"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleExportExcel,
							className: "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 whitespace-nowrap transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير إكسل المحاسب (.xlsx)" : "Exporter Excel (.xlsx)" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleExportPdf,
							className: "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white flex items-center gap-1.5 whitespace-nowrap transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير بيان المحاسبة PDF" : "Exporter Déclaration PDF" })]
						})
					]
				})
			]
		})
	});
};
export { AccountingTvaExportModal as t };
