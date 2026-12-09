import { i as writeSync, n as utils } from "./vendor-xlsx-CFiObV0W.js";
import { t as E } from "./vendor-pdf-Dfnzflda.js";
import { D as saveCanvasAsPaginatedA4Pdf, b as drawStoreLogoBadge, k as triggerPdfDownload } from "./index-BVQnimW_.js";
import { An as calculateInventoryReport, At as computeExpenseMetrics, Mn as calculateOrderSalesMetrics, Nn as calculateSalesReport, kn as buildProductCostMap } from "./PosContext-Dmm9MgFt.js";
// src/utils/exportReports.ts
function downloadWorkbook(wb, filename) {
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
}
function exportOrdersToExcel(orders, currencySymbol, language, products = []) {
	const isAr = language === "ar";
	const productCostMap = buildProductCostMap(products);
	const rows = orders.map((o, idx) => {
		const metrics = calculateOrderSalesMetrics(o, productCostMap);
		return {
			"#": idx + 1,
			[isAr ? "رقم الفاتورة" : "Order #"]: o.orderNumber,
			[isAr ? "التاريخ" : "Date"]: o.date ? o.date.slice(0, 16).replace("T", " ") : "",
			[isAr ? "الفرع" : "Branch"]: o.branchName || "",
			[isAr ? "الكاشير" : "Cashier"]: o.cashierName || "",
			[isAr ? "العميل" : "Customer"]: o.customerName || (isAr ? "عميل نقدي" : "Walk-in"),
			[isAr ? "طريقة الدفع" : "Payment"]: o.paymentMethod,
			[isAr ? "عدد الأصناف" : "Items"]: o.items.length,
			[isAr ? `الإجمالي (${currencySymbol})` : `Total (${currencySymbol})`]: metrics.amount,
			[isAr ? `التكلفة (${currencySymbol})` : `Cost (${currencySymbol})`]: metrics.cost,
			[isAr ? `الربح (${currencySymbol})` : `Profit (${currencySymbol})`]: metrics.profit,
			[isAr ? "الحالة" : "Status"]: o.status
		};
	});
	const ws = utils.json_to_sheet(rows);
	const wb = utils.book_new();
	utils.book_append_sheet(wb, ws, isAr ? "المبيعات" : "Sales");
	const filename = `KadiPOS_Sales_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.xlsx`;
	downloadWorkbook(wb, filename);
	return filename;
}
function exportOrdersToPdf(params) {
	const { orders, products = [], settings, currencySymbol, language, filterSummary } = params;
	const isAr = language === "ar";
	const productCostMap = buildProductCostMap(products);
	const salesSummary = calculateSalesReport(orders, products);
	const capped = orders.slice(0, 80);
	const width = 794;
	const rowH = 28;
	const height = Math.max(1123, 300 + Math.max(1, capped.length) * rowH + 120);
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
	let curY = 36;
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
	ctx.fillRect(padX, curY, contentW, 84);
	const logoDrawn = drawStoreLogoBadge(ctx, settings.storeLogo, isAr ? 692 : 50, curY + 15, 54);
	const titleX = startEdge - (isAr ? 18 + (logoDrawn ? 64 : 0) : -(18 + (logoDrawn ? 64 : 0)));
	drawText(settings.storeName || "Kadi POS", titleX, curY + 32, {
		font: "bold 19px \"Cairo\", sans-serif",
		color: "#ffffff",
		maxWidth: 320
	});
	drawText(`${settings.address || ""} · ${settings.phone || ""}`, titleX, curY + 56, {
		font: "10px \"Cairo\", sans-serif",
		color: "#cbd5e1",
		maxWidth: 340
	});
	drawText(isAr ? "سجل المبيعات والفواتير المفصل" : "Sales & Orders Report", endEdge + (isAr ? 18 : -18), curY + 32, {
		font: "bold 14px \"Cairo\", sans-serif",
		color: "#34d399",
		align: isAr ? "left" : "right"
	});
	drawText(`${(/* @__PURE__ */ new Date()).toLocaleDateString(isAr ? "ar-MA" : "fr-FR")}${filterSummary ? ` · ${filterSummary}` : ""}`, endEdge + (isAr ? 18 : -18), curY + 56, {
		font: "10px \"Cairo\", sans-serif",
		color: "#e2e8f0",
		align: isAr ? "left" : "right"
	});
	curY += 104;
	const totalRev = salesSummary.totalAmount;
	const totalProfit = salesSummary.totalProfit;
	ctx.fillStyle = "#ecfdf5";
	ctx.fillRect(padX, curY, contentW, 44);
	ctx.strokeStyle = "#6ee7b7";
	ctx.strokeRect(padX, curY, contentW, 44);
	drawText(isAr ? `عدد الفواتير: ${salesSummary.totalInvoices} · إجمالي المبيعات: ${totalRev.toFixed(2)} ${currencySymbol} · الأرباح: ${totalProfit >= 0 ? "+" : ""}${totalProfit.toFixed(2)} ${currencySymbol}` : `Orders: ${salesSummary.totalInvoices} · Gross Sales: ${totalRev.toFixed(2)} ${currencySymbol} · Profit: ${totalProfit >= 0 ? "+" : ""}${totalProfit.toFixed(2)} ${currencySymbol}`, startEdge - (isAr ? 14 : -14), curY + 26, {
		font: "bold 12px \"Cairo\", sans-serif",
		color: "#065f46",
		maxWidth: 694
	});
	curY += 62;
	ctx.fillStyle = "#f1f5f9";
	ctx.fillRect(padX, curY, contentW, rowH);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(padX, curY, contentW, rowH);
	const cols = isAr ? {
		num: 744,
		date: 648,
		cust: 518,
		pay: 378,
		total: 248,
		profit: 50
	} : {
		num: 50,
		date: 146,
		cust: 276,
		pay: 416,
		total: 546,
		profit: 744
	};
	drawText(isAr ? "الفاتورة" : "Order", cols.num, curY + 18, { font: "bold 10px \"Cairo\", sans-serif" });
	drawText(isAr ? "التاريخ" : "Date", cols.date, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "العميل" : "Customer", cols.cust, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "الدفع" : "Payment", cols.pay, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "المبلغ" : "Total", cols.total, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "الربح" : "Profit", cols.profit, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: isAr ? "left" : "right"
	});
	curY += rowH;
	capped.forEach((o, idx) => {
		const metrics = calculateOrderSalesMetrics(o, productCostMap);
		ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
		ctx.fillRect(padX, curY, contentW, rowH);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(padX, curY, contentW, rowH);
		drawText(o.orderNumber, cols.num, curY + 18, { font: "bold 10px monospace" });
		drawText(o.date ? o.date.slice(0, 10) : "-", cols.date, curY + 18, {
			font: "10px monospace",
			align: "center",
			color: "#475569"
		});
		drawText(o.customerName || (isAr ? "عميل نقدي" : "Walk-in"), cols.cust, curY + 18, {
			font: "10px \"Cairo\", sans-serif",
			align: "center",
			maxWidth: 120
		});
		drawText(o.paymentMethod, cols.pay, curY + 18, {
			font: "10px monospace",
			align: "center",
			color: "#334155"
		});
		drawText(`${metrics.amount.toFixed(2)}`, cols.total, curY + 18, {
			font: "bold 10px monospace",
			align: "center"
		});
		drawText(`${metrics.profit >= 0 ? "+" : ""}${metrics.profit.toFixed(2)}`, cols.profit, curY + 18, {
			font: "bold 10px monospace",
			color: metrics.profit >= 0 ? "#059669" : "#dc2626",
			align: isAr ? "left" : "right"
		});
		curY += rowH;
	});
	const filename = `KadiPOS_Sales_Report_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
	saveCanvasAsPaginatedA4Pdf(canvas, width, height, filename);
	return filename;
}
function exportInventoryToExcel(products, categories, currencySymbol, language) {
	const isAr = language === "ar";
	const catMap = new Map(categories.map((c) => [c.id, isAr ? c.name : c.nameEn || c.name]));
	const rows = products.map((p, idx) => ({
		"#": idx + 1,
		[isAr ? "اسم المنتج" : "Product"]: p.name,
		[isAr ? "الاسم اللاتيني" : "Name En"]: p.nameEn || "",
		SKU: p.sku,
		[isAr ? "الباركود" : "Barcode"]: p.barcode,
		[isAr ? "الفئة" : "Category"]: catMap.get(p.categoryId) || "",
		[isAr ? "الوحدة" : "Unit"]: p.unitType,
		[isAr ? `التكلفة (${currencySymbol})` : `Cost (${currencySymbol})`]: Number(p.costPrice.toFixed(2)),
		[isAr ? `سعر البيع (${currencySymbol})` : `Price (${currencySymbol})`]: Number(p.price.toFixed(2)),
		[isAr ? "المخزون الحالي" : "Stock"]: p.stock,
		[isAr ? "حد التنبيه" : "Alert Threshold"]: p.lowStockThreshold,
		[isAr ? "قيمة المخزون بالتكلفة" : "Cost Value"]: Number((p.stock * p.costPrice).toFixed(2)),
		[isAr ? "تاريخ الصلاحية" : "Expiry"]: p.expiryDate || ""
	}));
	const ws = utils.json_to_sheet(rows);
	const wb = utils.book_new();
	utils.book_append_sheet(wb, ws, isAr ? "المخزون" : "Inventory");
	const filename = `KadiPOS_Inventory_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.xlsx`;
	downloadWorkbook(wb, filename);
	return filename;
}
function exportInventoryToPdf(params) {
	const { products, settings, currencySymbol, language } = params;
	const isAr = language === "ar";
	const capped = products.slice(0, 90);
	const width = 794;
	const rowH = 26;
	const height = Math.max(1123, 300 + Math.max(1, capped.length) * rowH + 100);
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
	let curY = 36;
	const drawText = (text, x, y, opts) => {
		ctx.save();
		ctx.font = opts?.font || "11px \"Cairo\", sans-serif";
		ctx.fillStyle = opts?.color || "#0f172a";
		ctx.textAlign = opts?.align || (isAr ? "right" : "left");
		ctx.direction = isAr ? "rtl" : "ltr";
		if (opts?.maxWidth) ctx.fillText(text, x, y, opts.maxWidth);
		else ctx.fillText(text, x, y);
		ctx.restore();
	};
	ctx.fillStyle = "#0f172a";
	ctx.fillRect(padX, curY, contentW, 84);
	const logoDrawn = drawStoreLogoBadge(ctx, settings.storeLogo, isAr ? 692 : 50, curY + 15, 54);
	const titleX = startEdge - (isAr ? 18 + (logoDrawn ? 64 : 0) : -(18 + (logoDrawn ? 64 : 0)));
	drawText(settings.storeName || "Kadi POS", titleX, curY + 32, {
		font: "bold 19px \"Cairo\", sans-serif",
		color: "#ffffff",
		maxWidth: 320
	});
	drawText(`${settings.address || ""} · ${settings.phone || ""}`, titleX, curY + 56, {
		font: "10px \"Cairo\", sans-serif",
		color: "#cbd5e1",
		maxWidth: 340
	});
	drawText(isAr ? "تقرير وجرد المخزون والتقييم" : "Inventory Stock & Valuation Report", endEdge + (isAr ? 18 : -18), curY + 32, {
		font: "bold 14px \"Cairo\", sans-serif",
		color: "#34d399",
		align: isAr ? "left" : "right"
	});
	drawText((/* @__PURE__ */ new Date()).toLocaleDateString(isAr ? "ar-MA" : "fr-FR"), endEdge + (isAr ? 18 : -18), curY + 56, {
		font: "10px monospace",
		color: "#e2e8f0",
		align: isAr ? "left" : "right"
	});
	curY += 104;
	const invSummary = calculateInventoryReport(products);
	const totalCostVal = invSummary.totalCostValue;
	const totalRetailVal = invSummary.totalSaleValue;
	ctx.fillStyle = "#f8fafc";
	ctx.fillRect(padX, curY, contentW, 42);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(padX, curY, contentW, 42);
	drawText(isAr ? `عدد الأصناف: ${products.length} · رأس مال المخزون (تكلفة): ${totalCostVal.toFixed(2)} ${currencySymbol} · قيمة البيع: ${totalRetailVal.toFixed(2)} ${currencySymbol}` : `Items: ${products.length} · Cost Value: ${totalCostVal.toFixed(2)} ${currencySymbol} · Retail Value: ${totalRetailVal.toFixed(2)} ${currencySymbol}`, startEdge - (isAr ? 14 : -14), curY + 25, {
		font: "bold 11px \"Cairo\", sans-serif",
		color: "#0f172a",
		maxWidth: 694
	});
	curY += 58;
	ctx.fillStyle = "#f1f5f9";
	ctx.fillRect(padX, curY, contentW, rowH);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(padX, curY, contentW, rowH);
	const cols = isAr ? {
		name: 746,
		sku: 478,
		cost: 378,
		price: 293,
		stock: 203,
		val: 48
	} : {
		name: 48,
		sku: 316,
		cost: 416,
		price: 501,
		stock: 591,
		val: 746
	};
	drawText(isAr ? "المنتج" : "Product", cols.name, curY + 17, { font: "bold 10px \"Cairo\", sans-serif" });
	drawText("SKU", cols.sku, curY + 17, {
		font: "bold 10px monospace",
		align: "center"
	});
	drawText(isAr ? "التكلفة" : "Cost", cols.cost, curY + 17, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "البيع" : "Price", cols.price, curY + 17, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "المخزون" : "Stock", cols.stock, curY + 17, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "القيمة" : "Value", cols.val, curY + 17, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: isAr ? "left" : "right"
	});
	curY += rowH;
	capped.forEach((p, idx) => {
		ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
		ctx.fillRect(padX, curY, contentW, rowH);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(padX, curY, contentW, rowH);
		drawText(p.name, cols.name, curY + 17, {
			font: "bold 10px \"Cairo\", sans-serif",
			maxWidth: 250
		});
		drawText(p.sku, cols.sku, curY + 17, {
			font: "9px monospace",
			align: "center",
			color: "#475569"
		});
		drawText(p.costPrice.toFixed(2), cols.cost, curY + 17, {
			font: "10px monospace",
			align: "center"
		});
		drawText(p.price.toFixed(2), cols.price, curY + 17, {
			font: "bold 10px monospace",
			align: "center"
		});
		drawText(String(p.stock), cols.stock, curY + 17, {
			font: "bold 10px monospace",
			align: "center",
			color: p.stock <= p.lowStockThreshold ? "#dc2626" : "#059669"
		});
		drawText((p.stock * p.costPrice).toFixed(2), cols.val, curY + 17, {
			font: "bold 10px monospace",
			align: isAr ? "left" : "right"
		});
		curY += rowH;
	});
	const filename = `KadiPOS_Inventory_Report_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
	saveCanvasAsPaginatedA4Pdf(canvas, width, height, filename);
	return filename;
}
function exportReplenishmentPoToExcel(lines, currencySymbol, language) {
	const isAr = language === "ar";
	const rows = lines.map((l, idx) => ({
		"#": idx + 1,
		[isAr ? "المنتج" : "Product"]: l.productName,
		SKU: l.sku,
		[isAr ? "المخزون الحالي" : "Current Stock"]: l.currentStock,
		[isAr ? "معدل البيع اليومي" : "Daily Velocity"]: Number(l.dailyVelocity.toFixed(2)),
		[isAr ? "الأيام المتبقية للنفاد" : "Days to Zero"]: l.daysLeft !== null ? l.daysLeft : "-",
		[isAr ? "الكمية المقترحة للطلب" : "Order Qty"]: l.recommendedQty,
		[isAr ? `تكلفة الوحدة (${currencySymbol})` : `Unit Cost (${currencySymbol})`]: Number(l.unitCost.toFixed(2)),
		[isAr ? `إجمالي الطلبية (${currencySymbol})` : `Est. Total (${currencySymbol})`]: Number(l.estimatedTotal.toFixed(2))
	}));
	const ws = utils.json_to_sheet(rows);
	const wb = utils.book_new();
	utils.book_append_sheet(wb, ws, isAr ? "أمر شراء تعويضي" : "Replenishment PO");
	const filename = `PO_Replenishment_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.xlsx`;
	downloadWorkbook(wb, filename);
	return filename;
}
function exportReplenishmentPoToPdf(params) {
	const { lines, settings, currencySymbol, language } = params;
	const isAr = language === "ar";
	const width = 794;
	const rowH = 28;
	const height = Math.max(1123, 300 + Math.max(1, lines.length) * rowH + 120);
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
	let curY = 36;
	const drawText = (text, x, y, opts) => {
		ctx.save();
		ctx.font = opts?.font || "11px \"Cairo\", sans-serif";
		ctx.fillStyle = opts?.color || "#0f172a";
		ctx.textAlign = opts?.align || (isAr ? "right" : "left");
		ctx.direction = isAr ? "rtl" : "ltr";
		if (opts?.maxWidth) ctx.fillText(text, x, y, opts.maxWidth);
		else ctx.fillText(text, x, y);
		ctx.restore();
	};
	ctx.fillStyle = "#0f172a";
	ctx.fillRect(padX, curY, contentW, 84);
	const logoDrawn = drawStoreLogoBadge(ctx, settings.storeLogo, isAr ? 692 : 50, curY + 15, 54);
	const titleX = startEdge - (isAr ? 18 + (logoDrawn ? 64 : 0) : -(18 + (logoDrawn ? 64 : 0)));
	drawText(settings.storeName || "Kadi POS", titleX, curY + 32, {
		font: "bold 19px \"Cairo\", sans-serif",
		color: "#ffffff",
		maxWidth: 320
	});
	drawText(`${settings.address || ""} · ${settings.phone || ""}`, titleX, curY + 56, {
		font: "10px \"Cairo\", sans-serif",
		color: "#cbd5e1",
		maxWidth: 340
	});
	drawText(isAr ? "أمر شراء تعويضي للموردين (تنبؤ AI)" : "AI Replenishment Purchase Order", endEdge + (isAr ? 18 : -18), curY + 32, {
		font: "bold 14px \"Cairo\", sans-serif",
		color: "#34d399",
		align: isAr ? "left" : "right"
	});
	drawText(`PO-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10).replace(/-/g, "")}`, endEdge + (isAr ? 18 : -18), curY + 56, {
		font: "bold 11px monospace",
		color: "#e2e8f0",
		align: isAr ? "left" : "right"
	});
	curY += 104;
	const totalCost = lines.reduce((s, l) => s + l.estimatedTotal, 0);
	ctx.fillStyle = "#ecfdf5";
	ctx.fillRect(padX, curY, contentW, 44);
	ctx.strokeStyle = "#6ee7b7";
	ctx.strokeRect(padX, curY, contentW, 44);
	drawText(isAr ? `عدد الأصناف المطلوبة: ${lines.length} · التكلفة التقديرية لأمر الشراء: ${totalCost.toFixed(2)} ${currencySymbol}` : `Items to Reorder: ${lines.length} · Estimated PO Total: ${totalCost.toFixed(2)} ${currencySymbol}`, startEdge - (isAr ? 14 : -14), curY + 26, {
		font: "bold 12px \"Cairo\", sans-serif",
		color: "#065f46"
	});
	curY += 62;
	ctx.fillStyle = "#f1f5f9";
	ctx.fillRect(padX, curY, contentW, rowH);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(padX, curY, contentW, rowH);
	const cols = isAr ? {
		name: 744,
		cur: 478,
		vel: 393,
		qty: 298,
		cost: 203,
		tot: 50
	} : {
		name: 50,
		cur: 316,
		vel: 401,
		qty: 496,
		cost: 591,
		tot: 744
	};
	drawText(isAr ? "الصنف" : "Product", cols.name, curY + 18, { font: "bold 10px \"Cairo\", sans-serif" });
	drawText(isAr ? "الرصيد" : "Stock", cols.cur, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "السحب/يوم" : "Vel/d", cols.vel, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "الكمية المقترحة" : "Order Qty", cols.qty, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "التكلفة" : "Unit Cost", cols.cost, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "الإجمالي" : "Total", cols.tot, curY + 18, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: isAr ? "left" : "right"
	});
	curY += rowH;
	lines.forEach((l, idx) => {
		ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
		ctx.fillRect(padX, curY, contentW, rowH);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(padX, curY, contentW, rowH);
		drawText(l.productName, cols.name, curY + 18, {
			font: "bold 10px \"Cairo\", sans-serif",
			maxWidth: 245
		});
		drawText(String(l.currentStock), cols.cur, curY + 18, {
			font: "bold 10px monospace",
			align: "center",
			color: "#dc2626"
		});
		drawText(l.dailyVelocity.toFixed(1), cols.vel, curY + 18, {
			font: "10px monospace",
			align: "center"
		});
		drawText(`${l.recommendedQty} ${l.unitType}`, cols.qty, curY + 18, {
			font: "bold 10px monospace",
			align: "center",
			color: "#059669"
		});
		drawText(l.unitCost.toFixed(2), cols.cost, curY + 18, {
			font: "10px monospace",
			align: "center"
		});
		drawText(`${l.estimatedTotal.toFixed(2)} ${currencySymbol}`, cols.tot, curY + 18, {
			font: "bold 10px monospace",
			align: isAr ? "left" : "right"
		});
		curY += rowH;
	});
	const filename = `PO_Replenishment_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
	saveCanvasAsPaginatedA4Pdf(canvas, width, height, filename);
	return filename;
}
function buildScheduledFinancialEmailHtml(params) {
	const { settings, orders, expenses, products, currencySymbol } = params;
	const salesReport = calculateSalesReport(orders, products);
	const invReport = calculateInventoryReport(products);
	const expMetrics = computeExpenseMetrics(expenses);
	const totalSales = salesReport.totalAmount;
	const grossProfit = salesReport.totalProfit;
	const totalExpenses = expMetrics.operatingAllTimeTotal;
	const netProfit = grossProfit - totalExpenses;
	const criticalCount = invReport.outOfStock;
	const lowCount = invReport.lowStock;
	return `
  <div dir="rtl" style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
    <div style="background: #0f172a; color: #ffffff; padding: 24px;">
      <h1 style="margin: 0; font-size: 20px;">${settings.storeName || "Kadi POS"}</h1>
      <p style="margin: 6px 0 0; color: #34d399; font-size: 13px;">التقرير المالي والمخزني التلقائي · ${(/* @__PURE__ */ new Date()).toLocaleDateString("ar-MA")}</p>
    </div>
    <div style="padding: 24px;">
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
        <tr>
          <td style="padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; width: 50%;">
            <div style="font-size: 12px; color: #64748b;">إجمالي المبيعات (${salesReport.totalInvoices} فاتورة)</div>
            <div style="font-size: 18px; font-weight: bold; color: #059669;">${totalSales.toFixed(2)} ${currencySymbol}</div>
          </td>
          <td style="padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; width: 50%;">
            <div style="font-size: 12px; color: #64748b;">صافي الربح بعد المصاريف</div>
            <div style="font-size: 18px; font-weight: bold; color: ${netProfit >= 0 ? "#059669" : "#dc2626"};">${netProfit.toFixed(2)} ${currencySymbol}</div>
          </td>
        </tr>
        <tr>
          <td style="padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0;">
            <div style="font-size: 12px; color: #64748b;">إجمالي المصاريف</div>
            <div style="font-size: 16px; font-weight: bold; color: #e11d48;">${totalExpenses.toFixed(2)} ${currencySymbol}</div>
          </td>
          <td style="padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0;">
            <div style="font-size: 12px; color: #64748b;">تنبيهات المخزون (&lt;20% حرج / منخفض)</div>
            <div style="font-size: 16px; font-weight: bold; color: #d97706;">${criticalCount} حرج / ${lowCount} منخفض</div>
          </td>
        </tr>
      </table>
      <p style="font-size: 12px; color: #64748b; margin-top: 20px;">
        تم إنشاء وإرسال هذا التقرير آلياً من نظام Kadi POS.
      </p>
    </div>
  </div>`;
}
function exportAiFinancialTaxPdf(params) {
	const { settings, currencySymbol, language, summary } = params;
	const isAr = language === "ar";
	const width = 794;
	const height = 1123;
	const scale = 2;
	const canvas = document.createElement("canvas");
	canvas.width = width * scale;
	canvas.height = height * scale;
	const ctx = canvas.getContext("2d");
	ctx.scale(scale, scale);
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, width, height);
	const padX = 36;
	const contentW = 722;
	const startEdge = isAr ? 758 : padX;
	const endEdge = isAr ? padX : 758;
	let curY = 36;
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
	const drawWrapped = (text, x, y, maxW, lineH, color = "#334155") => {
		const words = text.split(/\s+/);
		let line = "";
		let lineY = y;
		for (let i = 0; i < words.length; i++) {
			const testLine = line ? `${line} ${words[i]}` : words[i];
			if (ctx.measureText(testLine).width > maxW && line) {
				drawText(line, x, lineY, {
					font: "11px \"Cairo\", \"Segoe UI\", sans-serif",
					color
				});
				line = words[i];
				lineY += lineH;
			} else line = testLine;
		}
		if (line) {
			drawText(line, x, lineY, {
				font: "11px \"Cairo\", \"Segoe UI\", sans-serif",
				color
			});
			lineY += lineH;
		}
		return lineY;
	};
	ctx.fillStyle = "#0f172a";
	ctx.fillRect(padX, curY, contentW, 90);
	const textAnchor = drawStoreLogoBadge(ctx, settings.storeLogo, isAr ? 686 : 50, curY + 15, 58) ? isAr ? 674 : 120 : startEdge + (isAr ? -16 : 16);
	drawText(settings.storeName || "Kadi POS", textAnchor, curY + 34, {
		font: "bold 20px \"Cairo\", \"Segoe UI\", sans-serif",
		color: "#ffffff"
	});
	drawText(isAr ? "التقرير الشامل للمالية والضريبة والتدقيق السري" : "Comprehensive Financial, Tax & Audit Report", textAnchor, curY + 60, {
		font: "bold 12px \"Cairo\", \"Segoe UI\", sans-serif",
		color: "#34d399"
	});
	drawText((/* @__PURE__ */ new Date()).toLocaleDateString(isAr ? "ar-MA" : "en-US"), endEdge + (isAr ? 14 : -14), curY + 34, {
		font: "bold 11px monospace",
		color: "#cbd5e1",
		align: isAr ? "left" : "right"
	});
	curY += 110;
	drawText(isAr ? "1. الأداء المالي والأرباح" : "1. Financial P&L Summary", startEdge, curY, {
		font: "bold 13px \"Cairo\", sans-serif",
		color: "#0f172a"
	});
	curY += 14;
	const kpis = [
		{
			label: isAr ? "إجمالي المبيعات" : "Total Revenue",
			val: `${summary.totalRevenue.toFixed(2)} ${currencySymbol}`,
			color: "#0f172a"
		},
		{
			label: isAr ? "الربح الإجمالي والهامش" : "Gross Profit & Margin",
			val: `${summary.totalGrossProfit.toFixed(2)} ${currencySymbol} (${summary.marginPct.toFixed(1)}%)`,
			color: "#059669"
		},
		{
			label: isAr ? "إجمالي المصاريف" : "Total Expenses",
			val: `${summary.totalExpenses.toFixed(2)} ${currencySymbol}`,
			color: "#e11d48"
		},
		{
			label: isAr ? "الصافي قبل الضريبة" : "Net Profit (Pre-Tax)",
			val: `${summary.netProfitBeforeTax.toFixed(2)} ${currencySymbol}`,
			color: summary.netProfitBeforeTax >= 0 ? "#059669" : "#dc2626"
		}
	];
	const cardW = 352;
	kpis.forEach((k, idx) => {
		const col = idx % 2;
		const row = Math.floor(idx / 2);
		const cx = padX + col * 370;
		const cy = curY + row * 62;
		ctx.fillStyle = "#f8fafc";
		ctx.fillRect(cx, cy, cardW, 52);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(cx, cy, cardW, 52);
		drawText(k.label, isAr ? cx + cardW - 12 : cx + 12, cy + 20, {
			font: "bold 10px \"Cairo\", sans-serif",
			color: "#64748b"
		});
		drawText(k.val, isAr ? cx + cardW - 12 : cx + 12, cy + 40, {
			font: "bold 13px monospace",
			color: k.color
		});
	});
	curY += 144;
	drawText(isAr ? "2. الوضعية الضريبية (CPU + الباتنتا + زكاة التجارة)" : "2. Tax & Compliance Obligations", startEdge, curY, {
		font: "bold 13px \"Cairo\", sans-serif",
		color: "#0f172a"
	});
	curY += 14;
	const taxRows = [
		[isAr ? "ضرائب CPU و CNSS المؤداة" : "Paid CPU & CNSS", `${summary.paidCpuTotal.toFixed(2)} ${currencySymbol}`],
		[isAr ? "ضرائب CPU و CNSS غير المؤداة" : "Unpaid CPU & CNSS", `${summary.unpaidCpuTotal.toFixed(2)} ${currencySymbol}`],
		[isAr ? "الرسم المهني السنوي (الباتنتا)" : "Annual Patente Tax", `${summary.annualPatente.toFixed(2)} ${currencySymbol}`],
		[isAr ? "زكاة التجارة المستحقة (2.5%)" : "Trade Zakat Due (2.5%)", `${summary.zakatDue.toFixed(2)} ${currencySymbol}`],
		[isAr ? "مستحقات الكريدي لدى الزبائن" : "Customer Credit Receivables", `${summary.totalReceivables.toFixed(2)} ${currencySymbol}`],
		[isAr ? "قيمة المخزون بسعر التكلفة" : "Inventory Cost Valuation", `${summary.inventoryCostValuation.toFixed(2)} ${currencySymbol}`]
	];
	taxRows.forEach((r, i) => {
		const ry = curY + i * 26;
		ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#f8fafc";
		ctx.fillRect(padX, ry, contentW, 26);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(padX, ry, contentW, 26);
		drawText(r[0], startEdge + (isAr ? -12 : 12), ry + 17, { font: "bold 10px \"Cairo\", sans-serif" });
		drawText(r[1], endEdge + (isAr ? 12 : -12), ry + 17, {
			font: "bold 11px monospace",
			align: isAr ? "left" : "right"
		});
	});
	curY += taxRows.length * 26 + 26;
	drawText(isAr ? "3. خلاصة تدقيق المحقق السري والانضباط المالي" : "3. Secret Internal Auditor Summary", startEdge, curY, {
		font: "bold 13px \"Cairo\", sans-serif",
		color: "#0f172a"
	});
	curY += 14;
	ctx.fillStyle = summary.auditFlagsCount > 0 ? "#fff1f2" : "#ecfdf5";
	ctx.fillRect(padX, curY, contentW, 56);
	ctx.strokeStyle = summary.auditFlagsCount > 0 ? "#fecdd3" : "#a7f3d0";
	ctx.strokeRect(padX, curY, contentW, 56);
	drawText(isAr ? `مؤشر النزاهة والانضباط: ${summary.integrityScore}%  |  التجاوزات المرصودة: ${summary.auditFlagsCount}  |  تقدير التسرب المالي: ${summary.estimatedLeakage.toFixed(2)} ${currencySymbol}` : `Integrity Score: ${summary.integrityScore}%  |  Flags: ${summary.auditFlagsCount}  |  Estimated Leakage: ${summary.estimatedLeakage.toFixed(2)} ${currencySymbol}`, startEdge + (isAr ? -14 : 14), curY + 33, {
		font: "bold 11px \"Cairo\", sans-serif",
		color: summary.auditFlagsCount > 0 ? "#be123c" : "#047857"
	});
	curY += 78;
	if (summary.aiExecutiveSummary) {
		drawText(isAr ? "4. توصية الذكاء الاصطناعي التنفيذية والضريبية" : "4. Gemini AI Executive & Tax Advisory", startEdge, curY, {
			font: "bold 13px \"Cairo\", sans-serif",
			color: "#4c1d95"
		});
		curY += 20;
		ctx.font = "11px \"Cairo\", \"Segoe UI\", sans-serif";
		curY = drawWrapped(summary.aiExecutiveSummary, startEdge, curY, 712, 18, "#1e293b");
		if (summary.aiTaxAdvisory) {
			curY += 10;
			curY = drawWrapped(summary.aiTaxAdvisory, startEdge, curY, 712, 18, "#4c1d95");
		}
	}
	const filename = `KadiPOS_Financial_Tax_Audit_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
	saveCanvasAsPaginatedA4Pdf(canvas, width, height, filename);
	return filename;
}
function exportVoiceInvoicePdf(params) {
	const { settings, title, subtitle, kpis, rows, headers, filenamePrefix } = params;
	const width = 794;
	const rowH = 26;
	const height = Math.max(1123, 340 + Math.max(1, rows.length) * rowH + 80);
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
	let curY = 36;
	const drawText = (text, x, y, opts) => {
		ctx.save();
		ctx.font = opts?.font || "11px \"Cairo\", \"Segoe UI\", Tahoma, sans-serif";
		ctx.fillStyle = opts?.color || "#0f172a";
		ctx.textAlign = opts?.align || "right";
		ctx.direction = "rtl";
		if (opts?.maxWidth) ctx.fillText(text, x, y, opts.maxWidth);
		else ctx.fillText(text, x, y);
		ctx.restore();
	};
	ctx.fillStyle = "#0f172a";
	ctx.fillRect(padX, curY, contentW, 84);
	const anchor = drawStoreLogoBadge(ctx, settings.storeLogo, 688, curY + 13, 58) ? 676 : 742;
	drawText(settings.storeName || "Kadi POS", anchor, curY + 32, {
		font: "bold 18px \"Cairo\", sans-serif",
		color: "#ffffff"
	});
	drawText(title, anchor, curY + 56, {
		font: "bold 13px \"Cairo\", sans-serif",
		color: "#34d399"
	});
	drawText(subtitle, 52, curY + 46, {
		font: "bold 11px monospace",
		color: "#cbd5e1",
		align: "left"
	});
	curY += 102;
	const kpiW = (contentW - (kpis.length - 1) * 10) / Math.max(1, kpis.length);
	kpis.forEach((k, idx) => {
		const kx = padX + idx * (kpiW + 10);
		ctx.fillStyle = "#f8fafc";
		ctx.fillRect(kx, curY, kpiW, 50);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(kx, curY, kpiW, 50);
		drawText(k.label, kx + kpiW - 10, curY + 18, {
			font: "bold 10px \"Cairo\", sans-serif",
			color: "#64748b"
		});
		drawText(k.value, kx + kpiW - 10, curY + 38, {
			font: "bold 12px monospace",
			color: "#0f172a"
		});
	});
	curY += 68;
	ctx.fillStyle = "#f1f5f9";
	ctx.fillRect(padX, curY, contentW, rowH);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(padX, curY, contentW, rowH);
	drawText(headers[0], 746, curY + 17, { font: "bold 10px \"Cairo\", sans-serif" });
	drawText(headers[1], 397, curY + 17, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(headers[2], 48, curY + 17, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "left"
	});
	curY += rowH;
	rows.forEach((r, idx) => {
		ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
		ctx.fillRect(padX, curY, contentW, rowH);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(padX, curY, contentW, rowH);
		drawText(r.col1, 746, curY + 17, {
			font: "bold 10px \"Cairo\", sans-serif",
			maxWidth: 270
		});
		drawText(r.col2, 397, curY + 17, {
			font: "10px \"Cairo\", sans-serif",
			align: "center",
			maxWidth: 230
		});
		drawText(r.col3, 48, curY + 17, {
			font: "bold 10px monospace",
			align: "left",
			color: "#059669"
		});
		curY += rowH;
	});
	const filename = `${filenamePrefix}_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
	saveCanvasAsPaginatedA4Pdf(canvas, width, height, filename);
	return filename;
}
function exportShopEarWholesalePdf(params) {
	const { items, settings, currencySymbol, language, highDemandOnly } = params;
	const isAr = language === "ar";
	const rows = items.slice(0, 90);
	const width = 794;
	const rowH = 32;
	const height = Math.max(1123, 330 + Math.max(1, rows.length) * rowH + 120);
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
	let curY = 36;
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
	ctx.fillRect(padX, curY, contentW, 88);
	const anchor = drawStoreLogoBadge(ctx, settings.storeLogo, 686, curY + 15, 58) ? 674 : 740;
	drawText(settings.storeName || "Kadi POS", anchor, curY + 32, {
		font: "bold 18px \"Cairo\", sans-serif",
		color: "#ffffff",
		align: "right"
	});
	drawText(isAr ? highDemandOnly ? "قائمة تسوق الجملة — السلع المطلوبة بكثرة (ودن الحانوت)" : "ورقة ودن الحانوت — قائمة تسوق الجملة الجاهزة" : "Shop Ear Wholesale Shopping List", anchor, curY + 58, {
		font: "bold 13px \"Cairo\", sans-serif",
		color: "#fbbf24",
		align: "right"
	});
	drawText((/* @__PURE__ */ new Date()).toISOString().slice(0, 10), 52, curY + 48, {
		font: "bold 11px monospace",
		color: "#cbd5e1",
		align: "left"
	});
	curY += 106;
	const totalBudget = rows.reduce((s, r) => s + r.wholesaleUnitCost * r.recommendedQty, 0);
	const totalProfit = rows.reduce((s, r) => s + r.expectedTotalProfit, 0);
	const totalRequests = rows.reduce((s, r) => s + Math.max(r.weekCount, r.todayCount), 0);
	const kpis = [
		{
			label: isAr ? "عدد الأصناف" : "Items",
			value: String(rows.length)
		},
		{
			label: isAr ? "طلبات الزبناء" : "Requests",
			value: String(totalRequests)
		},
		{
			label: isAr ? "تكلفة تقديرية" : "Est. Cost",
			value: `${totalBudget.toFixed(0)} ${currencySymbol}`
		},
		{
			label: isAr ? "ربح متوقع" : "Est. Profit",
			value: `+${totalProfit.toFixed(0)} ${currencySymbol}`
		}
	];
	const kpiW = 173;
	kpis.forEach((k, idx) => {
		const kx = padX + idx * 183;
		ctx.fillStyle = "#f8fafc";
		ctx.fillRect(kx, curY, kpiW, 50);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(kx, curY, kpiW, 50);
		drawText(k.label, kx + kpiW - 10, curY + 18, {
			font: "bold 10px \"Cairo\", sans-serif",
			color: "#64748b",
			align: "right"
		});
		drawText(k.value, kx + kpiW - 10, curY + 38, {
			font: "bold 12px monospace",
			color: idx === 3 ? "#059669" : "#0f172a",
			align: "right"
		});
	});
	curY += 68;
	ctx.fillStyle = "#f1f5f9";
	ctx.fillRect(padX, curY, contentW, rowH);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(padX, curY, contentW, rowH);
	drawText(isAr ? "السلعة والمورد المقترح" : "Item & Supplier", 746, curY + 20, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "right"
	});
	drawText(isAr ? "الطلب (سيمانة)" : "Demand", 376, curY + 20, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "الكمية للجملة" : "Order Qty", 271, curY + 20, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "الهامش المتوقع" : "Est. Profit", 161, curY + 20, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "center"
	});
	drawText(isAr ? "تم" : "Done", 60, curY + 20, {
		font: "bold 10px \"Cairo\", sans-serif",
		align: "left"
	});
	curY += rowH;
	rows.forEach((r, idx) => {
		ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
		ctx.fillRect(padX, curY, contentW, rowH);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(padX, curY, contentW, rowH);
		const itemLine = r.supplierHint ? `${r.itemName} (${r.supplierHint})` : r.itemName;
		drawText(itemLine, 746, curY + 20, {
			font: "bold 10px \"Cairo\", sans-serif",
			align: "right",
			maxWidth: 270
		});
		drawText(`${r.weekCount} (${r.todayCount} ${isAr ? "اليوم" : "td"})`, 376, curY + 20, {
			font: "10px \"Cairo\", sans-serif",
			align: "center"
		});
		drawText(`${r.recommendedQty}`, 271, curY + 20, {
			font: "bold 11px monospace",
			align: "center",
			color: "#b45309"
		});
		drawText(r.expectedTotalProfit > 0 ? `+${r.expectedTotalProfit.toFixed(0)} ${currencySymbol} (${r.marginPct}%)` : "-", 161, curY + 20, {
			font: "bold 10px monospace",
			align: "center",
			color: "#059669"
		});
		ctx.strokeStyle = "#94a3b8";
		ctx.strokeRect(52, curY + 9, 14, 14);
		curY += rowH;
	});
	const filename = `KadiPOS_Wholesale_ShopEar_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
	saveCanvasAsPaginatedA4Pdf(canvas, width, height, filename);
	return filename;
}
function exportBourseThermalPdf(params) {
	const { snapshot, stocksToExport, settings, currencySymbol, language, filterLabel } = params;
	const { index: idx, counts } = snapshot;
	const isAr = language === "ar";
	const isFr = language === "fr";
	const paperWidth = settings.receiptPaperWidth === "58mm" ? "58mm" : "80mm";
	const paperWidthMm = paperWidth === "58mm" ? 58 : 80;
	const is58 = paperWidth === "58mm";
	const width = is58 ? 384 : 540;
	const padX = is58 ? 14 : 18;
	const contentW = width - padX * 2;
	const startEdge = isAr ? width - padX : padX;
	const endEdge = isAr ? padX : width - padX;
	const hasLogo = Boolean(settings.storeLogo);
	const logoSize = is58 ? 42 : 48;
	const headerH = (hasLogo ? logoSize + 10 : 0) + (settings.phone || settings.address ? 116 : 98) + (filterLabel ? 18 : 0);
	const indexSectionH = 248;
	const advisorSummaryH = 96;
	const rowH = is58 ? 48 : 44;
	const listHeaderH = 38;
	const rowsBlockH = stocksToExport.length === 0 ? 44 : stocksToExport.length * rowH;
	const height = headerH + indexSectionH + advisorSummaryH + listHeaderH + rowsBlockH + 152;
	const scale = Math.max(1.2, Math.min(2, 11800 / Math.max(1, height)));
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(width * scale);
	canvas.height = Math.round(height * scale);
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Could not initialize thermal PDF canvas context");
	ctx.scale(scale, scale);
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, width, height);
	const drawText = (text, x, y, opts) => {
		ctx.save();
		ctx.font = opts?.font || `${is58 ? 11 : 13}px "Cairo", "Segoe UI", Tahoma, sans-serif`;
		ctx.fillStyle = opts?.color || "#000000";
		ctx.textAlign = opts?.align || (isAr ? "right" : "left");
		ctx.direction = opts?.dir || (isAr ? "rtl" : "ltr");
		if (opts?.maxWidth) ctx.fillText(text, x, y, opts.maxWidth);
		else ctx.fillText(text, x, y);
		ctx.restore();
	};
	const drawDashedDivider = (y, thick = false) => {
		ctx.save();
		ctx.strokeStyle = "#000000";
		ctx.lineWidth = thick ? 1.5 : 1;
		ctx.setLineDash(thick ? [6, 4] : [4, 4]);
		ctx.beginPath();
		ctx.moveTo(padX, y);
		ctx.lineTo(width - padX, y);
		ctx.stroke();
		ctx.restore();
	};
	const drawKvRow = (label, value, y, boldValue = true) => {
		const labelFont = `${is58 ? 11 : 12.5}px "Cairo", "Segoe UI", Tahoma, sans-serif`;
		const valFont = `${boldValue ? "bold " : ""}${is58 ? 11 : 12.5}px monospace`;
		drawText(label, startEdge, y, {
			font: labelFont,
			color: "#000000",
			maxWidth: contentW * .56
		});
		drawText(value, endEdge, y, {
			font: valFont,
			color: "#000000",
			align: isAr ? "left" : "right",
			dir: "ltr",
			maxWidth: contentW * .44
		});
	};
	let curY = 18;
	if (hasLogo) {
		if (drawStoreLogoBadge(ctx, settings.storeLogo, Math.round((width - logoSize) / 2), curY, logoSize)) curY += logoSize + 10;
	}
	drawText(settings.storeName || "Kadi POS", width / 2, curY + 18, {
		font: `bold ${is58 ? 16 : 20}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
		align: "center",
		maxWidth: contentW
	});
	curY += 26;
	if (settings.phone || settings.address) {
		drawText([settings.phone, settings.address].filter(Boolean).join(" · "), width / 2, curY + 12, {
			font: `${is58 ? 10 : 11}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
			align: "center",
			maxWidth: contentW
		});
		curY += 18;
	}
	ctx.strokeStyle = "#000000";
	ctx.lineWidth = 1.5;
	ctx.strokeRect(padX, curY + 4, contentW, 30);
	drawText(isAr ? "بورصة الحانوت · تقرير المخزون والمبيعات" : isFr ? "BOURSE HANOUT · STOCK & VENTES" : "BOURSE HANOUT · STOCK & SALES", width / 2, curY + 23, {
		font: `bold ${is58 ? 11 : 13}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
		align: "center",
		maxWidth: contentW - 12
	});
	curY += 42;
	const now = /* @__PURE__ */ new Date();
	drawText(`${paperWidth} THERMAL · ${`${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString([], {
		hour: "2-digit",
		minute: "2-digit"
	})}`}`, width / 2, curY + 12, {
		font: `bold ${is58 ? 10 : 11}px monospace`,
		align: "center",
		dir: "ltr",
		maxWidth: contentW
	});
	curY += 20;
	if (filterLabel) {
		drawText(filterLabel, width / 2, curY + 11, {
			font: `bold ${is58 ? 10 : 11}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
			align: "center",
			maxWidth: contentW
		});
		curY += 18;
	}
	curY += 4;
	drawDashedDivider(curY, true);
	curY += 18;
	drawText(isAr ? "1. مؤشر الحانوت اليومي" : isFr ? "1. INDICE HANOUT DU JOUR" : "1. HANOUT MARKET INDEX", width / 2, curY, {
		font: `bold ${is58 ? 12 : 14}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
		align: "center"
	});
	curY += 22;
	const trendSign = idx.changePctVsYesterday >= 0 ? "+" : "";
	const trendGlyph = idx.indexTrend === "up" ? "▲" : idx.indexTrend === "down" ? "▼" : "=";
	drawKvRow(isAr ? `مبيعات اليوم (${idx.todayOrdersCount})` : `Today Sales (${idx.todayOrdersCount})`, `${idx.todaySales.toFixed(2)} ${currencySymbol}`, curY);
	curY += 20;
	drawKvRow(isAr ? "التغير عن البارح" : "vs Yesterday", `${trendGlyph} ${trendSign}${idx.changePctVsYesterday.toFixed(1)}%`, curY);
	curY += 20;
	drawKvRow(isAr ? "مبيعات البارح" : "Yesterday Sales", `${idx.yesterdaySales.toFixed(2)} ${currencySymbol}`, curY, false);
	curY += 20;
	drawKvRow(isAr ? "الربح الإجمالي اليوم" : "Gross Profit Today", `+${idx.todayGrossProfit.toFixed(2)} ${currencySymbol}`, curY);
	curY += 20;
	drawKvRow(isAr ? "مصاريف اليوم" : "Today Expenses", `-${idx.todayExpensesTotal.toFixed(2)} ${currencySymbol}`, curY, false);
	curY += 20;
	drawKvRow(isAr ? `اشتراكات (${idx.subscriptionsSalesPct}%)` : `Subs (${idx.subscriptionsSalesPct}%)`, `-${idx.todaySubscriptionsTotal.toFixed(2)} ${currencySymbol}`, curY, false);
	curY += 24;
	ctx.strokeStyle = "#000000";
	ctx.lineWidth = 1.5;
	ctx.strokeRect(padX, curY - 14, contentW, 26);
	drawText(isAr ? "صافي الربح اليوم" : "NET PROFIT TODAY", startEdge - (isAr ? 6 : -6), curY + 3, { font: `bold ${is58 ? 11.5 : 13}px "Cairo", "Segoe UI", Tahoma, sans-serif` });
	drawText(`${idx.netProfitToday >= 0 ? "+" : ""}${idx.netProfitToday.toFixed(2)} ${currencySymbol}`, endEdge + (isAr ? 6 : -6), curY + 3, {
		font: `bold ${is58 ? 12 : 13.5}px monospace`,
		align: isAr ? "left" : "right",
		dir: "ltr"
	});
	curY += 26;
	drawKvRow(isAr ? "نقطة التعادل 0" : "Break-even 0", idx.isBreakEvenReached ? isAr ? "مُحقق ✓" : "REACHED ✓" : `${isAr ? "باقي" : "Rem."} ${idx.remainingToBreakEven.toFixed(2)} ${currencySymbol}`, curY);
	curY += 20;
	drawKvRow(isAr ? "الهدف السنوي" : "Yearly Target", `${idx.yearlyProgressPct.toFixed(1)}% (${idx.yearNetProfit.toFixed(0)}/${idx.yearlyTarget.toFixed(0)})`, curY);
	curY += 16;
	drawDashedDivider(curY, true);
	curY += 18;
	drawText(isAr ? "2. ملخص توصيات المستشار" : "2. ADVISOR SUMMARY", width / 2, curY, {
		font: `bold ${is58 ? 12 : 14}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
		align: "center"
	});
	curY += 20;
	drawKvRow(isAr ? `▲ شري أكثر (BUY): ${counts.buyMore}` : `▲ BUY MORE: ${counts.buyMore}`, isAr ? `● بيع دابا (SELL): ${counts.sellNow}` : `● SELL NOW: ${counts.sellNow}`, curY);
	curY += 20;
	drawKvRow(isAr ? `▼ تخفيض (DISC): ${counts.discount}` : `▼ DISCOUNT: ${counts.discount}`, isAr ? `■ حبس (STOP): ${counts.stop}` : `■ STOP: ${counts.stop}`, curY);
	curY += 20;
	drawKvRow(isAr ? `▲ زيد فالثمن (INC): ${counts.increasePrice}` : `▲ INCREASE PRICE: ${counts.increasePrice}`, isAr ? `⚠ صلاحية قريبة: ${counts.expiring}` : `⚠ EXPIRING: ${counts.expiring}`, curY);
	curY += 16;
	drawDashedDivider(curY, true);
	curY += 18;
	drawText(isAr ? `3. تحليل المخزون والمبيعات (${stocksToExport.length})` : `3. STOCK & SALES ANALYSIS (${stocksToExport.length})`, width / 2, curY, {
		font: `bold ${is58 ? 12 : 14}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
		align: "center"
	});
	curY += 14;
	drawDashedDivider(curY, false);
	curY += 12;
	const actionTag = (action) => {
		if (isAr) {
			if (action === "BUY_MORE") return "[شري أكثر]";
			if (action === "SELL_NOW") return "[بيع دابا]";
			if (action === "INCREASE_PRICE") return "[زيد فالثمن]";
			if (action === "DISCOUNT") return "[تخفيض]";
			return "[حبس]";
		}
		if (action === "BUY_MORE") return "[BUY+]";
		if (action === "SELL_NOW") return "[SELL]";
		if (action === "INCREASE_PRICE") return "[PRICE+]";
		if (action === "DISCOUNT") return "[DISC]";
		return "[STOP]";
	};
	if (stocksToExport.length === 0) {
		drawText(isAr ? "لا توجد سلع مطابقة للفلتر الحالي" : "No matching products in current view", width / 2, curY + 18, {
			font: `${is58 ? 11 : 12}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
			align: "center"
		});
		curY += 40;
	} else stocksToExport.forEach((s, i) => {
		const topY = curY + 12;
		const subY = curY + (is58 ? 30 : 28);
		const tag = actionTag(s.advisor.action);
		const displayName = !isAr && s.nameEn ? s.nameEn : s.name;
		drawText(`${i + 1}. ${displayName}`, startEdge, topY, {
			font: `bold ${is58 ? 11 : 12.5}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
			maxWidth: contentW * .68
		});
		drawText(tag, endEdge, topY, {
			font: `bold ${is58 ? 10 : 11}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
			align: isAr ? "left" : "right",
			maxWidth: contentW * .3
		});
		const chgSign = s.changePct >= 0 ? "+" : "";
		const chgArrow = s.trend === "up" ? "▲" : s.trend === "down" ? "▼" : "=";
		const line2 = isAr ? `بيع:${s.salePrice.toFixed(1)} | هامش:${s.marginPct.toFixed(0)}% | ستوك:${s.stock} | اليوم:${s.todaySales.toFixed(0)} (${chgArrow}${chgSign}${s.changePct.toFixed(0)}%)` : `P:${s.salePrice.toFixed(1)} | M:${s.marginPct.toFixed(0)}% | Stk:${s.stock} | Td:${s.todaySales.toFixed(0)} (${chgArrow}${chgSign}${s.changePct.toFixed(0)}%)`;
		drawText(line2, startEdge, subY, {
			font: `${is58 ? 9.5 : 10.5}px "Cairo", monospace`,
			maxWidth: contentW
		});
		curY += rowH;
		if (i < stocksToExport.length - 1) {
			ctx.save();
			ctx.strokeStyle = "#475569";
			ctx.lineWidth = .75;
			ctx.setLineDash([2, 3]);
			ctx.beginPath();
			ctx.moveTo(padX, curY - 4);
			ctx.lineTo(width - padX, curY - 4);
			ctx.stroke();
			ctx.restore();
		}
	});
	curY += 6;
	drawDashedDivider(curY, true);
	curY += 18;
	const listedCostVal = stocksToExport.reduce((sum, s) => sum + s.stockCostValue, 0);
	const listedRetailVal = stocksToExport.reduce((sum, s) => sum + s.stockRetailValue, 0);
	const listedPotentialProfit = listedRetailVal - listedCostVal;
	drawText(isAr ? "4. خلاصة تقييم المخزون" : "4. INVENTORY VALUATION SUMMARY", width / 2, curY, {
		font: `bold ${is58 ? 11.5 : 13}px "Cairo", "Segoe UI", Tahoma, sans-serif`,
		align: "center"
	});
	curY += 20;
	drawKvRow(isAr ? "قيمة المخزون (ثمن الشراء)" : "Stock Cost Value", `${listedCostVal.toFixed(2)} ${currencySymbol}`, curY);
	curY += 20;
	drawKvRow(isAr ? "قيمة المخزون (ثمن البيع)" : "Stock Retail Value", `${listedRetailVal.toFixed(2)} ${currencySymbol}`, curY);
	curY += 20;
	drawKvRow(isAr ? "الربح الكامن في الستوك" : "Potential Stock Profit", `+${listedPotentialProfit.toFixed(2)} ${currencySymbol}`, curY);
	curY += 20;
	drawKvRow(isAr ? "متوسط هامش الربح" : "Avg Margin %", `${idx.averageMarginPct.toFixed(1)}%`, curY);
	curY += 22;
	drawDashedDivider(curY, false);
	curY += 16;
	drawText("Kadi POS · Bourse Hanout Thermal Report", width / 2, curY, {
		font: `bold ${is58 ? 9.5 : 10.5}px monospace`,
		align: "center",
		dir: "ltr",
		maxWidth: contentW
	});
	const usedHeight = Math.min(height, curY + 18);
	const totalHeightMm = Math.max(60, usedHeight * paperWidthMm / width);
	const maxPageMm = 1400;
	const pdf = new E({
		orientation: "portrait",
		unit: "mm",
		format: [paperWidthMm, Math.min(maxPageMm, totalHeightMm)]
	});
	if (totalHeightMm <= maxPageMm) {
		const croppedCanvas = document.createElement("canvas");
		croppedCanvas.width = canvas.width;
		croppedCanvas.height = Math.max(1, Math.round(usedHeight * scale));
		const cCtx = croppedCanvas.getContext("2d");
		if (cCtx) {
			cCtx.fillStyle = "#ffffff";
			cCtx.fillRect(0, 0, croppedCanvas.width, croppedCanvas.height);
			cCtx.drawImage(canvas, 0, 0, canvas.width, croppedCanvas.height, 0, 0, canvas.width, croppedCanvas.height);
			const imgData = croppedCanvas.toDataURL("image/png");
			pdf.addImage(imgData, "PNG", 0, 0, paperWidthMm, totalHeightMm);
		}
	} else {
		const pxPerMm = width * scale / paperWidthMm;
		const slicePixelH = Math.max(1, Math.floor(maxPageMm * pxPerMm));
		const maxSrcH = Math.round(usedHeight * scale);
		let offsetY = 0;
		let pageIdx = 0;
		while (offsetY < maxSrcH) {
			const remainingPx = Math.min(slicePixelH, maxSrcH - offsetY);
			const pageMmH = Math.max(20, remainingPx / pxPerMm);
			const pageCanvas = document.createElement("canvas");
			pageCanvas.width = canvas.width;
			pageCanvas.height = remainingPx;
			const pCtx = pageCanvas.getContext("2d");
			if (pCtx) {
				pCtx.fillStyle = "#ffffff";
				pCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
				pCtx.drawImage(canvas, 0, offsetY, canvas.width, remainingPx, 0, 0, canvas.width, remainingPx);
				const pageImg = pageCanvas.toDataURL("image/png");
				if (pageIdx > 0) pdf.addPage([paperWidthMm, pageMmH], "portrait");
				pdf.addImage(pageImg, "PNG", 0, 0, paperWidthMm, pageMmH);
			}
			offsetY += slicePixelH;
			pageIdx += 1;
		}
	}
	const blob = pdf.output("blob");
	const filename = `Bourse_Hanout_Thermal_${paperWidth}_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
	triggerPdfDownload(blob, filename, pdf);
	return {
		filename,
		paperWidth,
		itemsCount: stocksToExport.length
	};
}
function exportMarketRadarWeeklyPdf(params) {
	const { topItems, totalWeeklyMissingRequests, totalDistinctUnavailable, totalEstimatedLostRevenue, periodLabel, settings, currencySymbol, language } = params;
	const isAr = language === "ar";
	const width = 794;
	const rowH = 56;
	const tableHeaderH = 38;
	const rowsH = Math.max(1, topItems.length) * rowH;
	const height = Math.max(920, 328 + rowsH + 140);
	const scale = Math.min(2, 11800 / Math.max(1, height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(width * scale);
	canvas.height = Math.round(height * scale);
	const ctx = canvas.getContext("2d");
	ctx.scale(scale, scale);
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, width, height);
	const padX = 36;
	const contentW = 722;
	const rightEdge = 758;
	const leftEdge = padX;
	const drawText = (text, x, y, opts) => {
		ctx.save();
		ctx.font = opts?.font || "12px \"Cairo\", \"Segoe UI\", Tahoma, sans-serif";
		ctx.fillStyle = opts?.color || "#0f172a";
		ctx.textAlign = opts?.align || (isAr ? "right" : "left");
		ctx.direction = opts?.dir || (isAr ? "rtl" : "ltr");
		if (opts?.maxWidth) ctx.fillText(text, x, y, opts.maxWidth);
		else ctx.fillText(text, x, y);
		ctx.restore();
	};
	let curY = 28;
	const hasLogo = Boolean(settings.storeLogo);
	if (hasLogo) drawStoreLogoBadge(ctx, settings.storeLogo, isAr ? 710 : leftEdge, curY, 44);
	const titleX = isAr ? hasLogo ? 698 : rightEdge : hasLogo ? 92 : leftEdge;
	drawText(settings.storeName || "Kadi POS", titleX, curY + 18, {
		font: "bold 18px \"Cairo\", sans-serif",
		color: "#0f172a"
	});
	drawText(isAr ? "التقرير الأسبوعي لرادار اتجاهات السوق — أكثر 5 سلع طلباً وغير متوفرة" : "Weekly Market Trends Radar — Top 5 Unavailable Demand Report", titleX, curY + 42, {
		font: "bold 13px \"Cairo\", sans-serif",
		color: "#b45309"
	});
	drawText(`${isAr ? "الفترة:" : "Period:"} ${periodLabel} · ${(/* @__PURE__ */ new Date()).toLocaleDateString(isAr ? "ar-MA" : "en-GB")}`, titleX, curY + 64, {
		font: "11px \"Cairo\", sans-serif",
		color: "#64748b"
	});
	curY += 86;
	ctx.strokeStyle = "#cbd5e1";
	ctx.lineWidth = 1;
	ctx.beginPath();
	ctx.moveTo(padX, curY);
	ctx.lineTo(rightEdge, curY);
	ctx.stroke();
	curY += 20;
	ctx.fillStyle = "#fffbeb";
	ctx.fillRect(padX, curY, contentW, 68);
	ctx.strokeStyle = "#fde68a";
	ctx.strokeRect(padX, curY, contentW, 68);
	const colW = contentW / 3;
	[
		{
			label: isAr ? "مجموع طلبات السلع المفقودة" : "Total Missing Requests",
			val: String(totalWeeklyMissingRequests)
		},
		{
			label: isAr ? "عدد الأصناف غير المتوفرة" : "Unavailable Distinct Items",
			val: String(totalDistinctUnavailable)
		},
		{
			label: isAr ? "المبيعات الضائعة المقدرة" : "Est. Missed Sales",
			val: `${totalEstimatedLostRevenue.toFixed(0)} ${currencySymbol}`
		}
	].forEach((m, i) => {
		const cx = isAr ? rightEdge - colW * i - colW / 2 : leftEdge + colW * i + colW / 2;
		drawText(m.label, cx, curY + 24, {
			font: "bold 10.5px \"Cairo\", sans-serif",
			color: "#78350f",
			align: "center",
			maxWidth: 226.66666666666666
		});
		drawText(m.val, cx, curY + 50, {
			font: "bold 16px monospace",
			color: "#0f172a",
			align: "center"
		});
	});
	curY += 88;
	ctx.fillStyle = "#0f172a";
	ctx.fillRect(padX, curY, contentW, tableHeaderH);
	drawText(isAr ? "الرتبة والسلعة المفقودة" : "Rank & Missing Item", 744, curY + 23, {
		font: "bold 11px \"Cairo\", sans-serif",
		color: "#ffffff",
		align: "right"
	});
	drawText(isAr ? "التصنيف" : "Category", 446, curY + 23, {
		font: "bold 11px \"Cairo\", sans-serif",
		color: "#ffffff",
		align: "center"
	});
	drawText(isAr ? "تكرار الطلب" : "Requests", 321, curY + 23, {
		font: "bold 11px \"Cairo\", sans-serif",
		color: "#ffffff",
		align: "center"
	});
	drawText(isAr ? "الموردون المفترضون المقترحون" : "Suggested Suppliers", 161, curY + 23, {
		font: "bold 11px \"Cairo\", sans-serif",
		color: "#ffffff",
		align: "center"
	});
	curY += tableHeaderH;
	if (topItems.length === 0) {
		ctx.fillStyle = "#f8fafc";
		ctx.fillRect(padX, curY, contentW, rowH);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(padX, curY, contentW, rowH);
		drawText(isAr ? "لا توجد سلع مفقودة مسجلة في هذه الفترة" : "No missing item requests recorded in this period", width / 2, curY + 32, {
			font: "bold 12px \"Cairo\", sans-serif",
			color: "#64748b",
			align: "center"
		});
		curY += rowH;
	} else topItems.forEach((item, idx) => {
		ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
		ctx.fillRect(padX, curY, contentW, rowH);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(padX, curY, contentW, rowH);
		drawText(`#${item.rank} · ${item.itemName}`, 744, curY + 22, {
			font: "bold 12px \"Cairo\", sans-serif",
			color: "#0f172a",
			align: "right",
			maxWidth: 230
		});
		drawText(item.stockStatusLabel, 744, curY + 42, {
			font: "10px \"Cairo\", sans-serif",
			color: "#be123c",
			align: "right",
			maxWidth: 230
		});
		drawText(item.categoryLabel, 446, curY + 31, {
			font: "bold 10.5px \"Cairo\", sans-serif",
			color: "#334155",
			align: "center",
			maxWidth: 115
		});
		drawText(`${item.weeklyRequests}x`, 321, curY + 24, {
			font: "bold 13px monospace",
			color: "#b45309",
			align: "center"
		});
		drawText(item.missedRevenue > 0 ? `${item.missedRevenue.toFixed(0)} ${currencySymbol}` : "-", 321, curY + 42, {
			font: "10px monospace",
			color: "#64748b",
			align: "center"
		});
		drawText(item.suggestedSuppliers.join(" / "), 161, curY + 30, {
			font: "bold 10px \"Cairo\", sans-serif",
			color: "#0f766e",
			align: "center",
			maxWidth: 220
		});
		curY += rowH;
	});
	curY += 26;
	drawText(isAr ? "تم توليد هذا التقرير تلقائياً من صفحة رادار اتجاهات السوق — Kadi POS" : "Generated by Market Trends Radar — Kadi POS", width / 2, curY, {
		font: "10px \"Cairo\", sans-serif",
		color: "#94a3b8",
		align: "center"
	});
	const filename = `KadiPOS_Market_Radar_Weekly_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
	saveCanvasAsPaginatedA4Pdf(canvas, width, height, filename);
	return filename;
}
function exportFinMchaElMhalPdf(payload) {
	const { settings, currencySymbol, language, todaySales, todayExpenses, todayNetSalesMinusExpenses, todayTrueProfit, cashInBoxNow, totalCreditOwed, creditCustomersCount, top5BoursePrices, top5BestSellers, lowStockCount, taxToPayThisMonth, taxAlreadyPaid, monthlyBillsTotal, monthlyBills, monthExpensesTotal, todayVisitors = 0, todayBuyers = 0, conversionPct = 0, avgSpendPerBuyer = 0 } = payload;
	const isAr = language === "ar";
	const width = 794;
	const height = 1123;
	const scale = 2;
	const canvas = document.createElement("canvas");
	canvas.width = width * scale;
	canvas.height = height * scale;
	const ctx = canvas.getContext("2d");
	ctx.scale(scale, scale);
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, width, height);
	const padX = 34;
	const contentW = 726;
	const rightEdge = 760;
	const leftEdge = padX;
	const drawText = (text, x, y, opts) => {
		ctx.save();
		ctx.font = opts?.font || "13px \"Cairo\", \"Segoe UI\", Tahoma, sans-serif";
		ctx.fillStyle = opts?.color || "#0f172a";
		ctx.textAlign = opts?.align || (isAr ? "right" : "left");
		ctx.direction = isAr ? "rtl" : "ltr";
		if (opts?.maxWidth) ctx.fillText(text, x, y, opts.maxWidth);
		else ctx.fillText(text, x, y);
		ctx.restore();
	};
	let curY = 26;
	const hasLogo = Boolean(settings.storeLogo);
	if (hasLogo) drawStoreLogoBadge(ctx, settings.storeLogo, isAr ? 714 : leftEdge, curY, 44);
	const titleX = isAr ? hasLogo ? 702 : rightEdge : hasLogo ? 90 : leftEdge;
	drawText(`${settings.storeName || "Kadi POS"} — فين مشى المحال`, titleX, curY + 20, {
		font: "bold 19px \"Cairo\", sans-serif",
		color: "#0f172a"
	});
	drawText(`الملخص الشامل للمحال · ${(/* @__PURE__ */ new Date()).toLocaleDateString("ar-MA")} · ${(/* @__PURE__ */ new Date()).toLocaleTimeString("ar-MA", {
		hour: "2-digit",
		minute: "2-digit"
	})}`, titleX, curY + 44, {
		font: "11.5px \"Cairo\", sans-serif",
		color: "#475569"
	});
	curY += 66;
	ctx.strokeStyle = "#cbd5e1";
	ctx.lineWidth = 1;
	ctx.beginPath();
	ctx.moveTo(padX, curY);
	ctx.lineTo(rightEdge, curY);
	ctx.stroke();
	curY += 12;
	const summaryStripH = 38;
	ctx.fillStyle = "#f1f5f9";
	ctx.fillRect(padX, curY, contentW, summaryStripH);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(padX, curY, contentW, summaryStripH);
	drawText(todayVisitors === 0 && todayBuyers === 0 ? "حركة المحال اليوم: المحال اليوم باقي ما بدا، 0 مبيعات." : todayVisitors === 0 ? `دخلو اليوم: 0 (غير مسجل) · شراو: ${todayBuyers} كليان · معدل الشراء: ${avgSpendPerBuyer.toFixed(0)} ${currencySymbol}/كليان` : `دخلو اليوم: ${todayVisitors} · شراو: ${todayBuyers} (${conversionPct.toFixed(0)}%) · معدل الشراء: ${avgSpendPerBuyer.toFixed(0)} ${currencySymbol}/كليان`, isAr ? 748 : 46, curY + 23, {
		font: "bold 11.5px \"Cairo\", sans-serif",
		color: "#0f172a",
		maxWidth: 702
	});
	curY += 50;
	const cards = [
		{
			title: "1. اليوم (المبيعات - المصاريف)",
			main: `${todayNetSalesMinusExpenses.toFixed(2)} ${currencySymbol}`,
			sub: `المبيعات: ${todaySales.toFixed(2)} | المصاريف: ${todayExpenses.toFixed(2)}`,
			color: todayNetSalesMinusExpenses >= 0 ? "#059669" : "#dc2626"
		},
		{
			title: "2. الصندوق (الكاش دابا)",
			main: `${cashInBoxNow.toFixed(2)} ${currencySymbol}`,
			sub: "الفلوس المتوفرة في الصندوق حالياً",
			color: "#0f172a"
		},
		{
			title: "3. الكريدي عند الكليان",
			main: `${totalCreditOwed.toFixed(2)} ${currencySymbol}`,
			sub: `عدد الزبناء اللي عليهم الكريدي: ${creditCustomersCount}`,
			color: totalCreditOwed > 0 ? "#d97706" : "#059669"
		},
		{
			title: "6. الأرباح (ربح اليوم)",
			main: `${todayTrueProfit.toFixed(2)} ${currencySymbol}`,
			sub: "صافي الربح بعد تكلفة السلعة والمصاريف",
			color: todayTrueProfit >= 0 ? "#059669" : "#dc2626"
		},
		{
			title: "7. الضريبة (هاد الشهر / المخلصة)",
			main: `للدفع: ${taxToPayThisMonth.toFixed(2)} ${currencySymbol}`,
			sub: `تخلصات لحد الآن: ${taxAlreadyPaid.toFixed(2)} ${currencySymbol}`,
			color: "#b45309"
		},
		{
			title: "9. مصاريف هاد الشهر",
			main: `${monthExpensesTotal.toFixed(2)} ${currencySymbol}`,
			sub: "مجموع المصاريف المسجلة هاد الشهر",
			color: "#be123c"
		}
	];
	const cardW = 356;
	const cardH = 74;
	cards.forEach((c, i) => {
		const col = i % 2;
		const row = Math.floor(i / 2);
		const x = isAr ? 404 - col * 370 : leftEdge + col * 370;
		const y = curY + row * 84;
		ctx.fillStyle = "#f8fafc";
		ctx.fillRect(x, y, cardW, cardH);
		ctx.strokeStyle = "#e2e8f0";
		ctx.strokeRect(x, y, cardW, cardH);
		const tx = isAr ? x + cardW - 12 : x + 12;
		drawText(c.title, tx, y + 21, {
			font: "bold 11.5px \"Cairo\", sans-serif",
			color: "#475569"
		});
		drawText(c.main, tx, y + 45, {
			font: "bold 16px monospace",
			color: c.color
		});
		drawText(c.sub, tx, y + 63, {
			font: "10px \"Cairo\", sans-serif",
			color: "#64748b",
			maxWidth: 332
		});
	});
	curY += 266;
	const halfW = 356;
	const listH = 196;
	const bourseX = isAr ? 404 : leftEdge;
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(bourseX, curY, halfW, listH);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(bourseX, curY, halfW, listH);
	drawText("4. البورصة — أثمنة أهم 5 سلع اليوم", isAr ? bourseX + halfW - 12 : bourseX + 12, curY + 22, {
		font: "bold 12px \"Cairo\", sans-serif",
		color: "#0f172a"
	});
	top5BoursePrices.slice(0, 5).forEach((item, idx) => {
		const ry = curY + 48 + idx * 28;
		drawText(`${idx + 1}. ${item.name}`, isAr ? bourseX + halfW - 12 : bourseX + 12, ry, {
			font: "11.5px \"Cairo\", sans-serif",
			color: "#1e293b",
			maxWidth: halfW * .58
		});
		const chg = item.changePct >= 0 ? `+${item.changePct.toFixed(0)}%` : `${item.changePct.toFixed(0)}%`;
		drawText(`${item.price.toFixed(2)} ${currencySymbol} (${chg})`, isAr ? bourseX + 12 : bourseX + halfW - 12, ry, {
			font: "bold 11px monospace",
			color: item.changePct >= 0 ? "#059669" : "#dc2626",
			align: isAr ? "left" : "right"
		});
	});
	const invX = isAr ? leftEdge : 404;
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(invX, curY, halfW, listH);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(invX, curY, halfW, listH);
	drawText(`5. المخزون — الأكثر مبيعاً (ناقص: ${lowStockCount})`, isAr ? invX + halfW - 12 : invX + 12, curY + 22, {
		font: "bold 12px \"Cairo\", sans-serif",
		color: "#0f172a"
	});
	top5BestSellers.slice(0, 5).forEach((item, idx) => {
		const ry = curY + 48 + idx * 28;
		drawText(`${idx + 1}. ${item.name}`, isAr ? invX + halfW - 12 : invX + 12, ry, {
			font: "11.5px \"Cairo\", sans-serif",
			color: "#1e293b",
			maxWidth: halfW * .58
		});
		drawText(`بيع: ${item.soldQty} | باقي: ${item.stock}`, isAr ? invX + 12 : invX + halfW - 12, ry, {
			font: "bold 11px monospace",
			color: item.stock <= 5 ? "#dc2626" : "#0f172a",
			align: isAr ? "left" : "right"
		});
	});
	curY += 214;
	const billsH = 48 + monthlyBills.length * 32;
	ctx.fillStyle = "#f8fafc";
	ctx.fillRect(padX, curY, contentW, billsH);
	ctx.strokeStyle = "#cbd5e1";
	ctx.strokeRect(padX, curY, contentW, billsH);
	drawText(`8. الاشتراكات والفواتير هاد الشهر (المجموع: ${monthlyBillsTotal.toFixed(2)} ${currencySymbol})`, 748, curY + 24, {
		font: "bold 12.5px \"Cairo\", sans-serif",
		color: "#0f172a"
	});
	monthlyBills.forEach((b, i) => {
		const ry = curY + 52 + i * 32;
		drawText(`${b.name}`, 746, ry, {
			font: "bold 12px \"Cairo\", sans-serif",
			color: "#0f172a"
		});
		drawText(`تاريخ الأداء: ${b.dueDate}`, width / 2, ry, {
			font: "11px monospace",
			color: "#475569",
			align: "center"
		});
		drawText(`${b.amount.toFixed(2)} ${currencySymbol} (${b.paid ? "مخلص" : "للدفع"})`, 48, ry, {
			font: "bold 11.5px \"Cairo\", monospace",
			color: b.paid ? "#059669" : "#d97706",
			align: "left"
		});
	});
	curY += billsH + 26;
	drawText("تم إنشاء هذا التقرير بدون أنترنت من الصفحة الرئيسية \"فين مشى المحال\" — Kadi POS", width / 2, curY, {
		font: "10.5px \"Cairo\", sans-serif",
		color: "#94a3b8",
		align: "center"
	});
	const filename = `KadiPOS_Fin_Mcha_El_Mhal_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.pdf`;
	saveCanvasAsPaginatedA4Pdf(canvas, width, height, filename);
	return filename;
}
export { exportInventoryToExcel as a, exportOrdersToExcel as c, exportReplenishmentPoToPdf as d, exportShopEarWholesalePdf as f, exportFinMchaElMhalPdf as i, exportOrdersToPdf as l, exportAiFinancialTaxPdf as n, exportInventoryToPdf as o, exportVoiceInvoicePdf as p, exportBourseThermalPdf as r, exportMarketRadarWeeklyPdf as s, buildScheduledFinancialEmailHtml as t, exportReplenishmentPoToExcel as u };
