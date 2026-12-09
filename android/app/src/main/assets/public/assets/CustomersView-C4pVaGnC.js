import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { B as sendGmailMessageWithAttachment, I as getWorkspaceAccessToken, L as initGoogleWorkspaceAuth, Nn as calculateSalesReport, Pt as toLocalDateYMD, V as signInWithGoogleWorkspace, cn as playSound, gt as isPriceBelowCost, lt as LOSS_SALE_ERROR_MSG, n as usePos, v as triggerTextFileDownload, xt as sanitizeDecimalInput, y as utf8StringToBase64, yt as parseMoroccanNumber } from "./PosContext-Dmm9MgFt.js";
import { t as getT } from "./translations-jEJC4bAN.js";
import { ReceiptModal } from "./ReceiptModal-DK9esqUF.js";
import { K as bluetoothPrinter, S as generateAndDownloadCustomerDebtInvoicePdf, v as downloadAndSendDebtInvoiceViaWhatsApp } from "./index-BVQnimW_.js";
import { t as BluetoothPrinterModal } from "./BluetoothPrinterModal-DJ2skAeb.js";
import { An as Copy, B as ShieldCheck, Cr as ArrowLeft, En as DollarSign, Ft as Lock, G as Send, Gn as CircleCheck, K as Search, Ln as Clock, Lt as LoaderCircle, Mt as Mail, N as Sparkles, Or as ArrowDownRight, Ot as MessageSquare, Qt as History, R as ShoppingBag, Rt as List, S as TrendingUp, Sn as ExternalLink, Sr as ArrowRight, Tn as Download, V as ShieldAlert, Vt as LayoutGrid, X as Save, Zn as Check, bn as Eye, dr as BookOpen, dt as Pencil, et as RefreshCw, f as Users, fr as Bluetooth, g as Upload, gn as FileJson, ht as Package, it as Printer, kn as CreditCard, kt as MessageCircle, lt as Phone, ot as Plus, p as User, pn as FileText, pt as PenLine, r as X, tr as Calendar, tt as Receipt, vn as FileCode2, w as Trash2, x as TriangleAlert, xn as EyeOff, xr as ArrowUpDown, yr as ArrowUpRight, z as Shield } from "./vendor-ui-BYzNiyuv.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
import { t as EditOrderModal } from "./EditOrderModal-BZOc5Cgg.js";
import { i as computeCreditLedgerAnalytics, n as buildPortableCreditLedgerHtml, r as buildPortableCreditLedgerJson, t as buildCreditLedgerEmailSummaryHtml } from "./creditLedgerGmailExport-CS5smc7n.js";
// src/utils/debtInvoice.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
function isDateWithinPeriod(isoOrDate, startDate, endDate) {
	if (!startDate && !endDate) return true;
	const ymd = toLocalDateYMD(isoOrDate);
	if (!ymd) return false;
	if (startDate && ymd < startDate) return false;
	if (endDate && ymd > endDate) return false;
	return true;
}
function buildCustomerDebtInvoiceData(customer, creditTransactions, orders, language = "ar", period) {
	const isAr = language === "ar";
	const periodStart = period?.startDate?.trim() || void 0;
	const periodEnd = period?.endDate?.trim() || void 0;
	const isFilteredByPeriod = Boolean(periodStart || periodEnd);
	const custTxs = creditTransactions.filter((tx) => tx.customerId === customer.id).filter((tx) => isDateWithinPeriod(tx.date, periodStart, periodEnd)).slice().sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
	const debtTxs = custTxs.filter((tx) => tx.type === "debt");
	const paymentTxs = custTxs.filter((tx) => tx.type === "payment");
	const purchaseItems = [];
	const invoices = [];
	const linkedOrderIds = /* @__PURE__ */ new Set();
	debtTxs.forEach((tx) => {
		const linkedOrder = tx.receiptNumber ? orders.find((o) => o.orderNumber === tx.receiptNumber && (o.status === "completed" || o.status === "partially_refunded")) : void 0;
		if (linkedOrder && linkedOrder.items.length > 0) {
			linkedOrderIds.add(linkedOrder.id);
			const groupItems = [];
			const itemsSubtotalSum = linkedOrder.items.reduce((sum, it) => sum + it.total, 0);
			linkedOrder.items.forEach((it, idx) => {
				const desc = [
					it.productName,
					it.variantName ? `(${it.variantName})` : "",
					it.modifiers && it.modifiers.length > 0 ? `[${it.modifiers.join("، ")}]` : ""
				].filter(Boolean).join(" ");
				const row = {
					id: `${tx.id}-ord-${idx}`,
					date: linkedOrder.date || tx.date,
					sourceLabel: linkedOrder.orderNumber,
					description: desc,
					quantity: it.quantity,
					unitPrice: it.price,
					discount: it.discount || 0,
					total: it.total,
					isLinkedOrderItem: true
				};
				purchaseItems.push(row);
				groupItems.push(row);
			});
			const taxOrAdjDiff = Number((linkedOrder.grandTotal - itemsSubtotalSum).toFixed(2));
			if (Math.abs(taxOrAdjDiff) >= .01) {
				const adjRow = {
					id: `${tx.id}-ord-adj`,
					date: linkedOrder.date || tx.date,
					sourceLabel: linkedOrder.orderNumber,
					description: taxOrAdjDiff > 0 ? isAr ? `الضريبة المضافة (${linkedOrder.orderNumber})` : `Tax Adjustment (${linkedOrder.orderNumber})` : isAr ? `خصم إضافي على الفاتورة (${linkedOrder.orderNumber})` : `Order Discount (${linkedOrder.orderNumber})`,
					quantity: 1,
					unitPrice: taxOrAdjDiff,
					discount: 0,
					total: taxOrAdjDiff,
					isLinkedOrderItem: true
				};
				purchaseItems.push(adjRow);
				groupItems.push(adjRow);
			}
			invoices.push({
				id: linkedOrder.id,
				orderNumber: linkedOrder.orderNumber,
				date: linkedOrder.date || tx.date,
				total: Number(linkedOrder.grandTotal.toFixed(2)),
				items: groupItems,
				isLinkedOrder: true
			});
		} else if (Array.isArray(tx.items) && tx.items.length > 0) {
			const groupItems = [];
			const refLabel = tx.receiptNumber || (isAr ? "تقييد مفصل" : "Détail crédit");
			tx.items.forEach((it, idx) => {
				const lineTotal = Number((it.total ?? it.price * it.quantity - (it.discount || 0)).toFixed(2));
				const row = {
					id: `${tx.id}-it-${idx}`,
					date: tx.date,
					sourceLabel: refLabel,
					description: it.variantName ? `${it.productName} (${it.variantName})` : it.productName,
					quantity: it.quantity,
					unitPrice: it.price,
					discount: it.discount || 0,
					total: lineTotal,
					isLinkedOrderItem: false
				};
				purchaseItems.push(row);
				groupItems.push(row);
			});
			invoices.push({
				id: tx.id,
				orderNumber: refLabel,
				date: tx.date,
				total: Number(tx.amount.toFixed(2)),
				items: groupItems,
				isLinkedOrder: false
			});
		} else {
			const refLabel = tx.receiptNumber || (isAr ? "تقييد يدوي" : "Ledger");
			const row = {
				id: tx.id,
				date: tx.date,
				sourceLabel: refLabel,
				description: tx.notes || (isAr ? "مشتريات سلع على الحساب (كناش الكريدي)" : "Credit merchandise purchase"),
				quantity: 1,
				unitPrice: tx.amount,
				discount: 0,
				total: tx.amount,
				isLinkedOrderItem: false
			};
			purchaseItems.push(row);
			invoices.push({
				id: tx.id,
				orderNumber: refLabel,
				date: tx.date,
				total: Number(tx.amount.toFixed(2)),
				items: [row],
				isLinkedOrder: false
			});
		}
	});
	orders.filter((o) => (o.status === "completed" || o.status === "partially_refunded") && o.paymentMethod === "credit" && !linkedOrderIds.has(o.id) && (o.customerId === customer.id || o.customerName && o.customerName === customer.name) && isDateWithinPeriod(o.date, periodStart, periodEnd)).forEach((ord) => {
		linkedOrderIds.add(ord.id);
		const groupItems = [];
		const itemsSum = ord.items.reduce((s, it) => s + it.total, 0);
		ord.items.forEach((it, idx) => {
			const desc = [
				it.productName,
				it.variantName ? `(${it.variantName})` : "",
				it.modifiers && it.modifiers.length > 0 ? `[${it.modifiers.join("، ")}]` : ""
			].filter(Boolean).join(" ");
			const row = {
				id: `${ord.id}-extra-${idx}`,
				date: ord.date,
				sourceLabel: ord.orderNumber,
				description: desc,
				quantity: it.quantity,
				unitPrice: it.price,
				discount: it.discount || 0,
				total: it.total,
				isLinkedOrderItem: true
			};
			purchaseItems.push(row);
			groupItems.push(row);
		});
		const diff = Number((ord.grandTotal - itemsSum).toFixed(2));
		if (Math.abs(diff) >= .01) {
			const adjRow = {
				id: `${ord.id}-extra-adj`,
				date: ord.date,
				sourceLabel: ord.orderNumber,
				description: diff > 0 ? isAr ? `الضريبة المضافة (${ord.orderNumber})` : `Tax Adjustment (${ord.orderNumber})` : isAr ? `خصم إضافي على الفاتورة (${ord.orderNumber})` : `Order Discount (${ord.orderNumber})`,
				quantity: 1,
				unitPrice: diff,
				discount: 0,
				total: diff,
				isLinkedOrderItem: true
			};
			purchaseItems.push(adjRow);
			groupItems.push(adjRow);
		}
		invoices.push({
			id: ord.id,
			orderNumber: ord.orderNumber,
			date: ord.date,
			total: Number(ord.grandTotal.toFixed(2)),
			items: groupItems,
			isLinkedOrder: true
		});
	});
	const paymentItems = paymentTxs.map((tx) => ({
		id: tx.id,
		date: tx.date,
		amount: tx.amount,
		notes: tx.notes || (isAr ? "دفعة سداد دين" : "Debt repayment"),
		recordedBy: tx.recordedBy || (isAr ? "الكاشير" : "Cashier")
	}));
	const recordedPurchasesTotal = Number(purchaseItems.reduce((sum, it) => sum + it.total, 0).toFixed(2));
	const totalPayments = Number(paymentItems.reduce((sum, it) => sum + it.amount, 0).toFixed(2));
	const customerCurrentBalance = Number(Math.max(0, customer.balance).toFixed(2));
	if (!isFilteredByPeriod) {
		const expectedGrossDebt = Number((customerCurrentBalance + totalPayments).toFixed(2));
		const missingPriorBalance = Number((expectedGrossDebt - recordedPurchasesTotal).toFixed(2));
		if (missingPriorBalance > .01) {
			const priorRow = {
				id: `prior-bal-${customer.id}`,
				date: customer.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
				sourceLabel: isAr ? "رصيد سابق" : "Prior Bal.",
				description: isAr ? "رصيد دين افتتاحي سابق ومشتريات سابقة غير مفصلة" : "Opening / prior unitemized credit balance",
				quantity: 1,
				unitPrice: missingPriorBalance,
				discount: 0,
				total: missingPriorBalance,
				isLinkedOrderItem: false
			};
			purchaseItems.unshift(priorRow);
			invoices.unshift({
				id: priorRow.id,
				orderNumber: priorRow.sourceLabel,
				date: priorRow.date,
				total: missingPriorBalance,
				items: [priorRow],
				isLinkedOrder: false
			});
		}
	}
	const totalPurchasesDebt = Number(purchaseItems.reduce((sum, it) => sum + it.total, 0).toFixed(2));
	invoices.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
	return {
		customer,
		purchaseItems,
		paymentItems,
		invoices,
		totalPurchasesDebt,
		totalPayments,
		remainingDebt: isFilteredByPeriod ? Number(Math.max(0, totalPurchasesDebt - totalPayments).toFixed(2)) : customerCurrentBalance,
		customerCurrentBalance,
		ordersCount: invoices.length,
		periodStart,
		periodEnd,
		isFilteredByPeriod
	};
}
// src/components/customers/CustomerDebtInvoiceModal.tsx
var import_jsx_runtime = require_jsx_runtime();
function escapeHtml(value) {
	return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
var CustomerDebtInvoiceModal = ({ customer, onClose }) => {
	const { creditTransactions, orders, settings, currencySymbol, language, updateSettings } = usePos();
	const isAr = language === "ar";
	const dir = isAr ? "rtl" : "ltr";
	const locale = isAr ? "ar-MA" : language === "fr" ? "fr-MA" : "en-US";
	const [viewMode, setViewMode] = (0, import_react.useState)("detailed");
	const [printerState, setPrinterState] = (0, import_react.useState)(() => bluetoothPrinter.getState());
	const [showBtPrinterModal, setShowBtPrinterModal] = (0, import_react.useState)(false);
	const [statusToast, setStatusToast] = (0, import_react.useState)(null);
	const [copied, setCopied] = (0, import_react.useState)(false);
	const [sendingWaPdf, setSendingWaPdf] = (0, import_react.useState)(false);
	const [periodStartDate, setPeriodStartDate] = (0, import_react.useState)("");
	const [periodEndDate, setPeriodEndDate] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		return bluetoothPrinter.subscribe(setPrinterState);
	}, []);
	const invoiceData = (0, import_react.useMemo)(() => buildCustomerDebtInvoiceData(customer, creditTransactions, orders, language, {
		startDate: periodStartDate || void 0,
		endDate: periodEndDate || void 0
	}), [
		customer,
		creditTransactions,
		orders,
		language,
		periodStartDate,
		periodEndDate
	]);
	const periodLabel = invoiceData.isFilteredByPeriod ? `${invoiceData.periodStart || "..."} → ${invoiceData.periodEnd || "..."}` : isAr ? "جميع الفترات" : language === "fr" ? "Toutes périodes" : "All Dates";
	const paperWidth = settings.receiptPaperWidth || "80mm";
	const isBtConnected = printerState.status === "connected" || printerState.status === "printing";
	const isPrintingBt = printerState.status === "printing";
	const issueDateStr = (/* @__PURE__ */ new Date()).toLocaleString(locale, {
		year: "numeric",
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit"
	});
	const formatShortDate = (iso) => {
		try {
			return new Date(iso).toLocaleDateString(locale, {
				month: "short",
				day: "numeric"
			});
		} catch {
			return iso;
		}
	};
	const showToast = (type, message) => {
		setStatusToast({
			type,
			message
		});
		setTimeout(() => {
			setStatusToast((prev) => prev?.message === message ? null : prev);
		}, 3500);
	};
	const handleSystemPrint = () => {
		const isThermal = viewMode === "thermal";
		const pageRule = isThermal ? `@page { size: ${paperWidth === "58mm" ? "58mm" : "80mm"} auto; margin: 3mm; }` : `@page { size: A4 portrait; margin: 12mm; }`;
		const purchaseRowsHtml = invoiceData.purchaseItems.length === 0 ? `<tr><td colspan="${isThermal ? 3 : 6}" style="text-align:center;padding:14px;color:#000000;">${isAr ? "لا توجد مشتريات مسجلة على الحساب" : "No credit purchases recorded"}</td></tr>` : invoiceData.purchaseItems.map((item) => {
			if (isThermal) return `
                  <tr>
                    <td style="padding:5px 2px;border-bottom:1px dashed #000000;color:#000000;">
                      <div style="font-weight:700;font-size:11px;color:#000000;">${escapeHtml(item.description)}</div>
                      <div style="font-size:9px;color:#000000;">${escapeHtml(formatShortDate(item.date))} · ${escapeHtml(item.sourceLabel)}</div>
                    </td>
                    <td style="padding:5px 2px;border-bottom:1px dashed #000000;text-align:center;font-family:monospace;font-size:11px;color:#000000;">
                      ${item.quantity} × ${item.unitPrice.toFixed(2)}
                    </td>
                    <td style="padding:5px 2px;border-bottom:1px dashed #000000;text-align:end;font-family:monospace;font-weight:700;font-size:11px;color:#000000;">
                      ${item.total.toFixed(2)}
                    </td>
                  </tr>
                `;
			return `
                <tr style="background:#ffffff;">
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;font-size:11px;color:#000000;">
                    ${escapeHtml(formatShortDate(item.date))}
                  </td>
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;font-size:10px;font-family:monospace;color:#000000;">
                    ${escapeHtml(item.sourceLabel)}
                  </td>
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;font-size:12px;font-weight:600;color:#000000;">
                    ${escapeHtml(item.description)}
                    ${item.discount > 0 ? `<div style="font-size:10px;color:#000000;">${isAr ? "خصم:" : "Disc:"} -${item.discount.toFixed(2)} ${escapeHtml(currencySymbol)}</div>` : ""}
                  </td>
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;text-align:center;font-family:monospace;font-size:12px;color:#000000;">
                    ${item.quantity}
                  </td>
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;text-align:center;font-family:monospace;font-size:12px;color:#000000;">
                    ${item.unitPrice.toFixed(2)}
                  </td>
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;text-align:end;font-family:monospace;font-weight:700;font-size:12px;color:#000000;">
                    ${item.total.toFixed(2)} ${escapeHtml(currencySymbol)}
                  </td>
                </tr>
              `;
		}).join("");
		const paymentsHtml = invoiceData.paymentItems.length > 0 ? `
          <div style="margin-top:16px;">
            <div style="font-weight:800;font-size:${isThermal ? "11px" : "13px"};margin-bottom:6px;color:#000000;">
              ${isAr ? "الدفعات المسددة سابقاً:" : "Recorded Payments:"}
            </div>
            <table style="width:100%;border-collapse:collapse;">
              ${invoiceData.paymentItems.map((p) => `
                  <tr>
                    <td style="padding:5px 4px;border-bottom:1px dashed #000000;font-size:${isThermal ? "10px" : "11px"};color:#000000;">
                      ${escapeHtml(formatShortDate(p.date))} — ${escapeHtml(p.notes)}
                    </td>
                    <td style="padding:5px 4px;border-bottom:1px dashed #000000;text-align:end;font-family:monospace;font-weight:700;color:#000000;font-size:${isThermal ? "11px" : "12px"};">
                      -${p.amount.toFixed(2)} ${escapeHtml(currencySymbol)}
                    </td>
                  </tr>
                `).join("")}
            </table>
          </div>
        ` : "";
		const html = `<!DOCTYPE html>
      <html lang="${isAr ? "ar" : language}" dir="${dir}">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(isAr ? `فاتورة الدين - ${customer.name}` : `Debt Invoice - ${customer.name}`)}</title>
        <style>
          ${pageRule}
          * { box-sizing: border-box; }
          body {
            margin: 0;
            padding: ${isThermal ? "4px" : "8px"};
            font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
            color: #000000;
            background: #ffffff;
            direction: ${dir};
          }
          table { width: 100%; border-collapse: collapse; }
        </style>
      </head>
      <body>
        <div style="max-width:${isThermal ? paperWidth === "58mm" ? "54mm" : "74mm" : "100%"};margin:0 auto;background:#ffffff;color:#000000;">
          <div style="text-align:center;padding-bottom:12px;border-bottom:2px solid #000000;">
            ${settings.storeLogo && (settings.storeLogo.startsWith("data:image/") || settings.storeLogo.startsWith("https://")) ? `<img src="${escapeHtml(settings.storeLogo)}" alt="${escapeHtml(settings.storeName)}" style="width:${isThermal ? "42px" : "58px"};height:${isThermal ? "42px" : "58px"};object-fit:contain;margin:0 auto 6px;display:block;border-radius:8px;" />` : ""}
            <div style="font-size:${isThermal ? "15px" : "22px"};font-weight:900;color:#000000;">${escapeHtml(settings.storeName)}</div>
            ${settings.address ? `<div style="font-size:${isThermal ? "10px" : "12px"};color:#000000;margin-top:2px;">${escapeHtml(settings.address)}</div>` : ""}
            ${settings.phone ? `<div style="font-size:${isThermal ? "10px" : "12px"};color:#000000;font-family:monospace;">${escapeHtml(settings.phone)}</div>` : ""}
            <div style="display:inline-block;margin-top:8px;padding:4px 12px;border:1px solid #000000;background:#ffffff;color:#000000;font-weight:900;font-size:${isThermal ? "11px" : "14px"};">
              ${isAr ? "فاتورة الدين بتفاصيل المشتريات" : "Customer Debt Invoice (Itemized)"}
            </div>
            ${(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() ? `<div style="margin-top:8px;padding:5px 10px;border:1px dashed #000000;background:#ffffff;color:#000000;font-weight:700;font-size:${isThermal ? "10px" : "12px"};">${escapeHtml(settings.receiptHeaderMsg)}</div>` : ""}
          </div>

          <div style="margin:12px 0;padding:10px;border:1px solid #000000;background:#ffffff;font-size:${isThermal ? "10px" : "12px"};color:#000000;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span><strong>${isAr ? "الزبون:" : "Customer:"}</strong> ${escapeHtml(customer.name)}</span>
              <span style="font-family:monospace;">${escapeHtml(customer.phone)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;color:#000000;font-size:${isThermal ? "9px" : "11px"};">
              <span>${isAr ? "تاريخ الطباعة:" : "Issued:"} ${escapeHtml(issueDateStr)}</span>
              <span>${isAr ? "الفترة:" : language === "fr" ? "Période:" : "Period:"} ${escapeHtml(periodLabel)}</span>
              <span>${isAr ? "الفواتير / البنود:" : "Invoices/Items:"} ${invoiceData.ordersCount} / ${invoiceData.purchaseItems.length}</span>
            </div>
          </div>

          <div style="font-weight:800;font-size:${isThermal ? "11px" : "13px"};margin-bottom:6px;color:#000000;">
            ${isAr ? "تفاصيل المشتريات على الحساب:" : "Credit Purchases Details:"}
          </div>

          <table>
            <thead>
              <tr style="background:#ffffff;color:#000000;border-top:1px solid #000000;border-bottom:2px solid #000000;font-size:${isThermal ? "10px" : "11px"};">
                ${isThermal ? `
                      <th style="padding:5px 3px;text-align:start;color:#000000;">${isAr ? "المنتج" : "Item"}</th>
                      <th style="padding:5px 3px;text-align:center;color:#000000;">${isAr ? "ك × ث" : "Qty×Price"}</th>
                      <th style="padding:5px 3px;text-align:end;color:#000000;">${isAr ? "المجموع" : "Total"}</th>
                    ` : `
                      <th style="padding:8px 6px;text-align:start;color:#000000;">${isAr ? "التاريخ" : "Date"}</th>
                      <th style="padding:8px 6px;text-align:start;color:#000000;">${isAr ? "رقم الفاتورة" : "Ref"}</th>
                      <th style="padding:8px 6px;text-align:start;color:#000000;">${isAr ? "السلعة / البيان" : "Item Description"}</th>
                      <th style="padding:8px 6px;text-align:center;color:#000000;">${isAr ? "الكمية" : "Qty"}</th>
                      <th style="padding:8px 6px;text-align:center;color:#000000;">${isAr ? "ثمن الوحدة" : "Unit Price"}</th>
                      <th style="padding:8px 6px;text-align:end;color:#000000;">${isAr ? "المجموع" : "Total"}</th>
                    `}
              </tr>
            </thead>
            <tbody>
              ${purchaseRowsHtml}
            </tbody>
          </table>

          ${paymentsHtml}

          <div style="margin-top:16px;padding:12px;border:2px solid #000000;background:#ffffff;color:#000000;">
            <div style="display:flex;justify-content:space-between;font-size:${isThermal ? "11px" : "12px"};margin-bottom:4px;">
              <span>${isAr ? "مجموع المشتريات بالكريدي:" : "Total Credit Purchases:"}</span>
              <strong style="font-family:monospace;">${invoiceData.totalPurchasesDebt.toFixed(2)} ${escapeHtml(currencySymbol)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:${isThermal ? "11px" : "12px"};color:#000000;margin-bottom:6px;">
              <span>${isAr ? "إجمالي الدفعات المسددة:" : "Total Payments:"}</span>
              <strong style="font-family:monospace;">-${invoiceData.totalPayments.toFixed(2)} ${escapeHtml(currencySymbol)}</strong>
            </div>
            <div style="border-top:2px solid #000000;padding-top:8px;display:flex;justify-content:space-between;font-size:${isThermal ? "14px" : "17px"};font-weight:900;color:#000000;">
              <span>${isAr ? "صافي الدين الباقي في الذمة:" : "Remaining Balance Due:"}</span>
              <span style="font-family:monospace;">${invoiceData.remainingDebt.toFixed(2)} ${escapeHtml(currencySymbol)}</span>
            </div>
          </div>

          ${(settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() ? `<div style="text-align:center;margin-top:16px;font-size:${isThermal ? "10px" : "11px"};color:#000000;white-space:pre-line;line-height:1.6;">
                  ${escapeHtml(settings.receiptFooterMsg)}
                </div>` : ""}
        </div>
      </body>
      </html>`;
		const iframe = document.createElement("iframe");
		iframe.style.position = "fixed";
		iframe.style.right = "0";
		iframe.style.bottom = "0";
		iframe.style.width = "0";
		iframe.style.height = "0";
		iframe.style.border = "0";
		iframe.style.visibility = "hidden";
		document.body.appendChild(iframe);
		const frameDoc = iframe.contentWindow?.document;
		if (!frameDoc || !iframe.contentWindow) {
			document.body.removeChild(iframe);
			showToast("error", isAr ? "تعذر فتح نافذة الطباعة" : "Could not prepare print frame");
			return;
		}
		frameDoc.open();
		frameDoc.write(html);
		frameDoc.close();
		setTimeout(() => {
			try {
				iframe.contentWindow?.focus();
				iframe.contentWindow?.print();
				playSound("success");
			} finally {
				setTimeout(() => {
					if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
				}, 1200);
			}
		}, 150);
	};
	const handleDownloadPdf = () => {
		try {
			const { filename } = generateAndDownloadCustomerDebtInvoicePdf({
				data: invoiceData,
				settings,
				currencySymbol,
				language
			});
			playSound("success");
			showToast("success", isAr ? `تم تحميل ملف PDF: ${filename}` : `Downloaded PDF: ${filename}`);
		} catch {
			playSound("error");
			showToast("error", isAr ? "حدث خطأ أثناء إنشاء PDF" : "Failed to generate PDF");
		}
	};
	const handleDownloadPdfAndWhatsApp = async () => {
		if (sendingWaPdf) return;
		setSendingWaPdf(true);
		try {
			const res = await downloadAndSendDebtInvoiceViaWhatsApp({
				data: invoiceData,
				settings,
				currencySymbol,
				language
			});
			playSound("success");
			showToast("success", res.mode === "native_file_share" ? isAr ? `تم تحميل ومشاركة فاتورة الدين PDF (${res.filename})` : `Shared Debt Invoice PDF (${res.filename})` : res.phoneTargeted ? isAr ? `تم تحميل PDF (${res.filename}) وفتح واتساب الزبون — أرفق الملف واضغط إرسال` : `PDF downloaded (${res.filename}) & WhatsApp opened` : isAr ? `تم تحميل PDF (${res.filename}) وفتح واتساب` : `PDF downloaded (${res.filename}) & WhatsApp opened`);
		} catch {
			playSound("error");
			showToast("error", isAr ? "تعذر تجهيز PDF أو فتح واتساب" : "Failed to share debt PDF");
		} finally {
			setSendingWaPdf(false);
		}
	};
	const executeBluetoothPrint = async () => {
		const res = await bluetoothPrinter.printCustomerDebtInvoice(invoiceData, settings, currencySymbol, language);
		if (res.success) {
			playSound("success");
			showToast("success", isAr ? `تمت طباعة فاتورة الدين عبر البلوتوث (${paperWidth})` : `Debt invoice printed via Bluetooth (${paperWidth})`);
		} else {
			playSound("error");
			showToast("error", res.error || (isAr ? "فشل الطباعة عبر البلوتوث" : "Bluetooth print failed"));
		}
	};
	const handleBluetoothPrintClick = async () => {
		if (!bluetoothPrinter.isConnected()) {
			setShowBtPrinterModal(true);
			return;
		}
		await executeBluetoothPrint();
	};
	const handleCopySummary = () => {
		const lines = [
			`${settings.storeName} — ${isAr ? "فاتورة الدين بالمشتريات" : "Debt Invoice"}`,
			`${isAr ? "الزبون:" : "Customer:"} ${customer.name} (${customer.phone})`,
			`${isAr ? "الفترة:" : "Period:"} ${periodLabel}`,
			`${isAr ? "التاريخ:" : "Date:"} ${issueDateStr}`,
			"--------------------------------",
			isAr ? "تفاصيل المشتريات:" : "Purchases:"
		];
		invoiceData.purchaseItems.forEach((it, idx) => {
			lines.push(`${idx + 1}. ${it.description} (${it.quantity} × ${it.unitPrice.toFixed(2)}) = ${it.total.toFixed(2)} ${currencySymbol}`);
		});
		if (invoiceData.paymentItems.length > 0) {
			lines.push("--------------------------------");
			lines.push(isAr ? "الدفعات المسددة:" : "Payments:");
			invoiceData.paymentItems.forEach((p) => {
				lines.push(`- ${formatShortDate(p.date)}: -${p.amount.toFixed(2)} ${currencySymbol}`);
			});
		}
		lines.push("--------------------------------");
		lines.push(`${isAr ? "مجموع المشتريات:" : "Total Purchases:"} ${invoiceData.totalPurchasesDebt.toFixed(2)} ${currencySymbol}`);
		lines.push(`${isAr ? "إجمالي المدفوع:" : "Total Paid:"} ${invoiceData.totalPayments.toFixed(2)} ${currencySymbol}`);
		lines.push(`${isAr ? "الدين الباقي بذمته:" : "Balance Due:"} ${invoiceData.remainingDebt.toFixed(2)} ${currencySymbol}`);
		navigator.clipboard.writeText(lines.join("\n")).then(() => {
			setCopied(true);
			setTimeout(() => setCopied(false), 2e3);
		});
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150",
		dir,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: `w-full ${viewMode === "detailed" ? "max-w-3xl" : "max-w-lg"} bg-white text-black rounded-3xl shadow-2xl border border-black/15 flex flex-col max-h-[94vh] overflow-hidden transition-all duration-200`,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-4 sm:px-6 py-3.5 border-b border-black/15 bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-2xl bg-black text-white flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-black text-sm sm:text-base text-black truncate",
								children: isAr ? "فاتورة الدين بتفاصيل المشتريات" : "Customer Debt Invoice (Itemized)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-[11px] text-neutral-700 truncate",
								children: [
									customer.name,
									" · ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono",
										children: customer.phone
									})
								]
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "inline-flex p-1 rounded-xl bg-white border border-black/20",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setViewMode("detailed"),
								className: `px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${viewMode === "detailed" ? "bg-black text-white" : "bg-white text-black hover:bg-neutral-100"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مفصلة A4" : "A4 Detailed" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setViewMode("thermal"),
								className: `px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${viewMode === "thermal" ? "bg-black text-white" : "bg-white text-black hover:bg-neutral-100"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `حراري (${paperWidth})` : `Thermal (${paperWidth})` })]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: onClose,
							className: "w-8 h-8 rounded-xl text-black hover:bg-neutral-100 flex items-center justify-center transition-colors",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-4 sm:px-6 py-2.5 border-b border-black/15 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleSystemPrint,
								className: "px-3.5 py-2 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طباعة الفاتورة" : "Print Invoice" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleDownloadPdf,
								className: "px-3 py-2 rounded-xl bg-white hover:bg-neutral-100 text-black border border-black/25 text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحميل PDF" : "Save PDF" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleDownloadPdfAndWhatsApp(),
								disabled: sendingWaPdf,
								className: "px-3 py-2 rounded-xl bg-white hover:bg-neutral-100 disabled:opacity-60 text-black border border-black/25 text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95",
								title: isAr ? "تحميل فاتورة الدين PDF وبعثها في واتساب" : "Download PDF & Send via WhatsApp",
								children: [sendingWaPdf ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: sendingWaPdf ? isAr ? "جاري التجهيز..." : "Preparing..." : isAr ? "PDF + واتساب" : "PDF + WhatsApp" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleBluetoothPrintClick,
								disabled: isPrintingBt,
								className: `px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all active:scale-95 ${isBtConnected ? "bg-black text-white border-black hover:bg-neutral-800" : "bg-white text-black border-black/25 hover:bg-neutral-100"}`,
								children: [isPrintingBt ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isBtConnected ? isAr ? `طباعة بلوتوث (${paperWidth})` : `BT Print (${paperWidth})` : isAr ? "طباعة بالبلوتوث" : "Bluetooth Print" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleCopySummary,
								className: "px-3 py-2 rounded-xl bg-white hover:bg-neutral-100 text-black border border-black/25 text-xs font-bold flex items-center gap-1.5 transition-colors",
								children: [copied ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copied ? isAr ? "تم النسخ" : "Copied" : isAr ? "نسخ التفاصيل" : "Copy" })]
							})
						]
					}), viewMode === "thermal" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "inline-flex items-center gap-1 bg-white p-1 rounded-xl border border-black/20",
						children: ["80mm", "58mm"].map((size) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => updateSettings({ receiptPaperWidth: size }),
							className: `px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-colors ${paperWidth === size ? "bg-black text-white" : "bg-white text-black hover:bg-neutral-100"}`,
							children: size
						}, size))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-4 sm:px-6 py-2.5 border-b border-black/15 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-extrabold text-black flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فترة الفاتورة:" : language === "fr" ? "Période :" : "Period:" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "date",
								value: periodStartDate,
								onChange: (e) => setPeriodStartDate(e.target.value),
								className: "px-2.5 py-1 rounded-lg bg-white border border-black/25 text-xs font-mono text-black",
								title: isAr ? "من تاريخ" : language === "fr" ? "Date début" : "From"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-black font-bold",
								children: "→"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "date",
								value: periodEndDate,
								onChange: (e) => setPeriodEndDate(e.target.value),
								className: "px-2.5 py-1 rounded-lg bg-white border border-black/25 text-xs font-mono text-black",
								title: isAr ? "إلى تاريخ" : language === "fr" ? "Date fin" : "To"
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-1.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setPeriodStartDate("");
									setPeriodEndDate("");
								},
								className: `px-2.5 py-1 rounded-lg font-bold border transition-colors ${!periodStartDate && !periodEndDate ? "bg-black text-white border-black" : "bg-white border-black/25 text-black hover:bg-neutral-100"}`,
								children: isAr ? "الكل" : language === "fr" ? "Tout" : "All"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									const now = /* @__PURE__ */ new Date();
									const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
									const toYmd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
									setPeriodStartDate(toYmd(firstDay));
									setPeriodEndDate(toYmd(now));
								},
								className: "px-2.5 py-1 rounded-lg font-bold bg-white border border-black/25 text-black hover:bg-neutral-100",
								children: isAr ? "هذا الشهر" : language === "fr" ? "Ce mois" : "This Month"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									const now = /* @__PURE__ */ new Date();
									const past = /* @__PURE__ */ new Date(now.getTime() - 25056e5);
									const toYmd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
									setPeriodStartDate(toYmd(past));
									setPeriodEndDate(toYmd(now));
								},
								className: "px-2.5 py-1 rounded-lg font-bold bg-white border border-black/25 text-black hover:bg-neutral-100",
								children: isAr ? "آخر 30 يوم" : language === "fr" ? "30 jours" : "30 Days"
							})
						]
					})]
				}),
				statusToast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mx-4 sm:mx-6 mt-3 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border border-black/25 bg-white text-black shrink-0",
					children: [statusToast.type === "success" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-black shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 text-black shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: statusToast.message })]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-6 bg-white",
					children: viewMode === "detailed" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white text-black rounded-2xl border border-black p-5 sm:p-7 space-y-5 max-w-2xl mx-auto",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-black",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start gap-3",
									children: [settings.storeLogo && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: settings.storeLogo,
										alt: settings.storeName,
										className: "w-14 h-14 object-contain rounded-xl border border-black bg-white p-1 shrink-0"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-xl font-black text-black",
											children: settings.storeName
										}),
										settings.address && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-black mt-0.5",
											children: settings.address
										}),
										settings.phone && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-xs text-black font-mono mt-0.5 flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: settings.phone })]
										})
									] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "inline-block px-3 py-1 border border-black bg-white text-black text-xs font-black",
										children: isAr ? "فاتورة الدين بتفاصيل المشتريات" : "Itemized Debt Invoice"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-black mt-1.5 flex items-center justify-end gap-1 font-mono",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: issueDateStr })]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 border border-black bg-white text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-semibold text-black",
											children: isAr ? "بيانات الزبون المدين" : "Customer Information"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-extrabold text-sm text-black",
											children: customer.name
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-mono text-black",
											children: customer.phone
										}),
										customer.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs text-black",
											children: customer.notes
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col justify-center sm:items-end space-y-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-semibold text-black",
											children: invoiceData.isFilteredByPeriod ? isAr ? "الواجب أداؤه خلال الفترة" : language === "fr" ? "Total à payer (Période)" : "Period Balance Due" : isAr ? "صافي الدين الباقي في الذمة" : language === "fr" ? "Total à payer" : "Remaining Balance Due"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-2xl font-extrabold text-black tabular-nums",
											children: [
												invoiceData.remainingDebt.toFixed(2),
												" ",
												currencySymbol
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs text-black tabular-nums",
											children: isAr ? `${invoiceData.ordersCount} فواتير · ${invoiceData.purchaseItems.length} بنود · ${invoiceData.paymentItems.length} دفعات` : `${invoiceData.ordersCount} invoices · ${invoiceData.purchaseItems.length} items · ${invoiceData.paymentItems.length} payments`
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] font-mono font-bold text-black",
											children: periodLabel
										})
									]
								})]
							}),
							(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "px-3.5 py-2 border border-dashed border-black bg-white text-black text-xs font-bold text-center",
								children: settings.receiptHeaderMsg
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 text-xs font-black text-black mb-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-4 h-4 text-black" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تفاصيل المشتريات على الحساب:" : "Itemized Credit Purchases:" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "overflow-x-auto border border-black",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-xs border-collapse",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "bg-white text-black border-b-2 border-black",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2.5 text-start font-bold",
												children: isAr ? "التاريخ" : "Date"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2.5 text-start font-bold",
												children: isAr ? "المرجع" : "Ref"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2.5 text-start font-bold",
												children: isAr ? "السلعة / البيان" : "Item Description"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-center font-bold",
												children: isAr ? "الكمية" : "Qty"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-center font-bold",
												children: isAr ? "ثمن الوحدة" : "Price"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2.5 text-end font-bold",
												children: isAr ? "المجموع" : "Total"
											})
										]
									}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: invoiceData.purchaseItems.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										colSpan: 6,
										className: "py-6 text-center text-black",
										children: isAr ? "لا توجد مشتريات مسجلة لهذا الزبون" : "No credit purchases found"
									}) }) : invoiceData.purchaseItems.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "bg-white border-b border-dashed border-black last:border-b-0",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-2.5 text-black whitespace-nowrap font-mono text-[11px]",
												children: formatShortDate(item.date)
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-2.5 text-black whitespace-nowrap font-mono text-[10px]",
												children: item.sourceLabel
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2 px-2.5 font-semibold text-black",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: item.description }), item.discount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] text-black font-bold",
													children: [
														isAr ? "خصم:" : "Discount:",
														" -",
														item.discount.toFixed(2),
														" ",
														currencySymbol
													]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-2 text-center font-mono tabular-nums text-black",
												children: item.quantity
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-2 text-center font-mono tabular-nums text-black",
												children: item.unitPrice.toFixed(2)
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2 px-2.5 text-end font-mono font-bold tabular-nums text-black whitespace-nowrap",
												children: [
													item.total.toFixed(2),
													" ",
													currencySymbol
												]
											})
										]
									}, item.id)) })]
								})
							})] }),
							invoiceData.paymentItems.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 text-xs font-black text-black mb-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-4 h-4 text-black" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الدفعات المسددة سابقاً:" : "Recorded Payments:" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "border border-black divide-y divide-dashed divide-black bg-white",
								children: invoiceData.paymentItems.map((pay) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "px-3 py-2 flex items-center justify-between gap-2 text-xs text-black",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono text-[11px] text-black shrink-0",
											children: formatShortDate(pay.date)
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-semibold text-black truncate",
											children: pay.notes
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-black tabular-nums text-black shrink-0",
										children: [
											"-",
											pay.amount.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}, pay.id))
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 bg-white border-2 border-black space-y-1.5 text-xs text-black",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-black",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مجموع المشتريات بالكريدي:" : "Total Credit Purchases:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono font-bold tabular-nums",
											children: [
												invoiceData.totalPurchasesDebt.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-black font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إجمالي الدفعات المسددة:" : "Total Payments Received:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums",
											children: [
												"-",
												invoiceData.totalPayments.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "pt-2 border-t-2 border-black flex justify-between items-center text-base font-black text-black",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صافي الدين الباقي في الذمة:" : "Remaining Balance Due:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono text-lg text-black tabular-nums",
											children: [
												invoiceData.remainingDebt.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							}),
							(settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-center text-[11px] text-black pt-1 whitespace-pre-line leading-relaxed",
								children: settings.receiptFooterMsg
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `bg-white text-black border border-black p-4 mx-auto font-sans ${paperWidth === "58mm" ? "max-w-[260px]" : "max-w-[340px]"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-center pb-3 border-b border-dashed border-black",
								children: [
									settings.storeLogo && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: settings.storeLogo,
										alt: settings.storeName,
										className: "w-11 h-11 object-contain mx-auto mb-1 rounded-lg"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-black text-sm text-black",
										children: settings.storeName
									}),
									settings.address && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-black mt-0.5",
										children: settings.address
									}),
									settings.phone && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-mono text-black",
										children: settings.phone
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mt-1.5 inline-block px-2 py-0.5 border border-black bg-white text-black text-[10px] font-black",
										children: isAr ? "فاتورة الدين بالمشتريات" : "DEBT INVOICE"
									}),
									(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mt-1.5 px-2 py-1 border border-dashed border-black bg-white text-black text-[10px] font-bold",
										children: settings.receiptHeaderMsg
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-2.5 border-b border-dashed border-black text-[11px] space-y-0.5 text-black",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الزبون:" : "Customer:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold",
											children: customer.name
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الهاتف:" : "Phone:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono",
											children: customer.phone
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الفترة:" : "Period:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono text-[10px]",
											children: periodLabel
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "التاريخ:" : "Date:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono text-[10px]",
											children: issueDateStr
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-2 border-b border-dashed border-black space-y-1.5 text-black",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[10px] font-black",
									children: isAr ? "تفاصيل المشتريات:" : "Purchases:"
								}), invoiceData.purchaseItems.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-center text-[10px] py-2",
									children: isAr ? "لا توجد مشتريات مسجلة" : "No purchases"
								}) : invoiceData.purchaseItems.map((it) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] flex justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-bold leading-snug",
											children: it.description
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[9px] font-mono",
											children: [
												formatShortDate(it.date),
												" · ",
												it.quantity,
												" × ",
												it.unitPrice.toFixed(2)
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono font-bold tabular-nums shrink-0",
										children: it.total.toFixed(2)
									})]
								}, it.id))]
							}),
							invoiceData.paymentItems.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-2 border-b border-dashed border-black space-y-1 text-black",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[10px] font-black",
									children: isAr ? "الدفعات المسددة:" : "Payments:"
								}), invoiceData.paymentItems.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[10px] flex justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "truncate",
										children: [
											formatShortDate(p.date),
											" · ",
											p.notes
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-bold shrink-0",
										children: ["-", p.amount.toFixed(2)]
									})]
								}, p.id))]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-2.5 space-y-1 text-[11px] text-black",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مجموع المشتريات:" : "Purchases:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono font-bold",
											children: [
												invoiceData.totalPurchasesDebt.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المسدد:" : "Paid:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												"-",
												invoiceData.totalPayments.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-sm font-black pt-1.5 border-y-2 border-black py-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الباقي بذمته:" : "Balance Due:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												invoiceData.remainingDebt.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							}),
							(settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-center pt-2 border-t border-dashed border-black text-[9px] text-black whitespace-pre-line leading-relaxed",
								children: settings.receiptFooterMsg
							})
						]
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "px-4 sm:px-6 py-3 border-t border-black/15 bg-white flex justify-end shrink-0",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "px-6 py-2 rounded-xl text-xs font-extrabold bg-black hover:bg-neutral-800 text-white transition-colors",
						children: isAr ? "إغلاق" : "Close"
					})
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BluetoothPrinterModal, {
			isOpen: showBtPrinterModal,
			onClose: () => setShowBtPrinterModal(false),
			onConnectedAndPrint: async () => {
				setShowBtPrinterModal(false);
				await executeBluetoothPrint();
			}
		})]
	});
};
// src/components/customers/CreditItemsEditor.tsx
var CreditItemsEditor = ({ items, onChange, products, currencySymbol, language }) => {
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [searchTerm, setSearchTerm] = (0, import_react.useState)("");
	const [selectedProd, setSelectedProd] = (0, import_react.useState)(null);
	const [qtyInput, setQtyInput] = (0, import_react.useState)("1");
	const [priceInput, setPriceInput] = (0, import_react.useState)("");
	const [costInput, setCostInput] = (0, import_react.useState)("0");
	const [showDropdown, setShowDropdown] = (0, import_react.useState)(false);
	const [replacingIndex, setReplacingIndex] = (0, import_react.useState)(null);
	const [replaceQuery, setReplaceQuery] = (0, import_react.useState)("");
	const [draftError, setDraftError] = (0, import_react.useState)(null);
	const productCostLookup = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		products.forEach((p) => map.set(p.id, p.costPrice || 0));
		return map;
	}, [products]);
	const candidates = (0, import_react.useMemo)(() => {
		const q = searchTerm.trim().toLowerCase();
		if (!q) return products.slice(0, 12);
		return products.filter((p) => p.name.toLowerCase().includes(q) || p.nameEn && p.nameEn.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode && p.barcode.toLowerCase().includes(q)).slice(0, 20);
	}, [products, searchTerm]);
	const replaceCandidates = (0, import_react.useMemo)(() => {
		const q = replaceQuery.trim().toLowerCase();
		return (!q ? products : products.filter((p) => p.name.toLowerCase().includes(q) || p.nameEn && p.nameEn.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode && p.barcode.toLowerCase().includes(q))).slice(0, 20);
	}, [products, replaceQuery]);
	const parsedDraftPrice = parseMoroccanNumber(priceInput);
	const resolvedDraftCost = selectedProd ? selectedProd.costPrice || 0 : parseMoroccanNumber(costInput);
	const draftBelowCost = priceInput.trim() !== "" && isPriceBelowCost(parsedDraftPrice, resolvedDraftCost);
	const handlePickProduct = (prod) => {
		setSelectedProd(prod);
		setSearchTerm(prod.name);
		setPriceInput(String(prod.price));
		setCostInput(String(prod.costPrice || 0));
		setShowDropdown(false);
		setDraftError(null);
	};
	const handleAddItem = () => {
		setDraftError(null);
		const name = (selectedProd ? selectedProd.name : searchTerm).trim();
		const qty = parseMoroccanNumber(qtyInput);
		const price = parseMoroccanNumber(priceInput);
		const cost = resolvedDraftCost;
		if (!name) {
			setDraftError(isAr ? "اختر منتوج أو كتب اسم السلعة" : isFr ? "Choisissez ou saisissez un produit" : "Select or enter item name");
			return;
		}
		if (!Number.isFinite(qty) || qty <= 0) {
			setDraftError(isAr ? "الكمية خاصها تكون أكبر من 0" : isFr ? "Quantité > 0 requise" : "Qty must be > 0");
			return;
		}
		if (isPriceBelowCost(price, cost)) {
			setDraftError(LOSS_SALE_ERROR_MSG);
			return;
		}
		if (price <= 0 && cost === 0) {
			setDraftError(isAr ? "أدخل ثمن البيع" : isFr ? "Saisissez le prix de vente" : "Enter selling price");
			return;
		}
		const total = Number((price * qty).toFixed(2));
		const newItem = {
			productId: selectedProd ? selectedProd.id : `credit-item-${Date.now()}`,
			productName: name,
			price: Number(price.toFixed(2)),
			costPrice: Number(cost.toFixed(2)),
			quantity: Number(qty.toFixed(3)),
			unitType: selectedProd?.unitType || "piece",
			discount: 0,
			total
		};
		onChange([...items, newItem]);
		setSelectedProd(null);
		setSearchTerm("");
		setQtyInput("1");
		setPriceInput("");
		setCostInput("0");
		setShowDropdown(false);
	};
	const handleUpdateLine = (idx, field, raw) => {
		const clean = sanitizeDecimalInput(raw);
		const num = parseMoroccanNumber(clean);
		onChange(items.map((it, i) => {
			if (i !== idx) return it;
			const nextQty = field === "quantity" ? Math.max(0, num) : it.quantity;
			const nextPrice = field === "price" ? Math.max(0, num) : it.price;
			return {
				...it,
				quantity: Number(nextQty.toFixed(3)),
				price: Number(nextPrice.toFixed(2)),
				total: Number(Math.max(0, nextPrice * nextQty - (it.discount || 0)).toFixed(2))
			};
		}));
	};
	const handleReplaceLine = (idx, prod) => {
		onChange(items.map((it, i) => {
			if (i !== idx) return it;
			const nextPrice = Number((prod.price || 0).toFixed(2));
			const nextCost = Number((prod.costPrice || 0).toFixed(2));
			return {
				...it,
				productId: prod.id,
				productName: prod.name,
				price: nextPrice,
				costPrice: nextCost,
				unitType: prod.unitType,
				total: Number((nextPrice * it.quantity).toFixed(2))
			};
		}));
		setReplacingIndex(null);
		setReplaceQuery("");
	};
	const hasAnyLineLoss = items.some((it) => {
		const cost = typeof it.costPrice === "number" && it.costPrice > 0 ? it.costPrice : productCostLookup.get(it.productId) ?? 0;
		return isPriceBelowCost(it.price, cost);
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between text-xs font-extrabold text-slate-800 dark:text-slate-100",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "flex items-center gap-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-4 h-4 text-amber-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `السلع المضافة (${items.length})` : isFr ? `Produits détaillés (${items.length})` : `Detailed Products (${items.length})` })]
				}), items.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "font-mono text-amber-700 dark:text-amber-400 tabular-nums",
					children: [
						items.reduce((s, it) => s + it.total, 0).toFixed(2),
						" ",
						currencySymbol
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-12 gap-2 items-end",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "sm:col-span-5 relative",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[10px] font-bold text-slate-500 mb-0.5",
								children: isAr ? "السلعة (بحث أو اسم حر)" : isFr ? "Produit (catalogue ou libre)" : "Product"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: searchTerm,
									onFocus: () => setShowDropdown(true),
									onBlur: () => setTimeout(() => setShowDropdown(false), 180),
									onChange: (e) => {
										setSearchTerm(e.target.value);
										setSelectedProd(null);
										setShowDropdown(true);
										setDraftError(null);
									},
									placeholder: isAr ? "ابحث عن سلعة..." : isFr ? "Chercher produit..." : "Search item...",
									className: "w-full ps-8 pe-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
								})]
							}),
							showDropdown && candidates.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute z-30 mt-1 w-full max-h-44 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg divide-y divide-slate-100 dark:divide-slate-800",
								children: candidates.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onMouseDown: (e) => {
										e.preventDefault();
										handlePickProduct(p);
									},
									className: "w-full px-2.5 py-1.5 text-start hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center justify-between gap-2 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-bold truncate text-slate-900 dark:text-white",
										children: p.name
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono text-[11px] text-slate-500 shrink-0",
										children: [
											p.price.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}, p.id))
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "sm:col-span-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-[10px] font-bold text-slate-500 mb-0.5",
							children: isAr ? "الكمية" : isFr ? "Qté" : "Qty"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							inputMode: "decimal",
							value: qtyInput,
							onChange: (e) => setQtyInput(sanitizeDecimalInput(e.target.value)),
							className: "w-full px-2 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "sm:col-span-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-[10px] font-bold text-slate-500 mb-0.5",
							children: isAr ? "البيع / الشراء" : isFr ? "Vente / Achat" : "Sell / Cost"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								inputMode: "decimal",
								value: priceInput,
								onChange: (e) => {
									setPriceInput(sanitizeDecimalInput(e.target.value));
									setDraftError(null);
								},
								placeholder: "0.00",
								className: `flex-1 min-w-[60px] px-2 py-1.5 text-xs font-mono font-black bg-white dark:bg-slate-900 border rounded-xl ${draftBelowCost ? "border-rose-600 text-rose-700" : "border-slate-300 dark:border-slate-700"}`
							}), selectedProd ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "px-1.5 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-[10px] font-mono font-bold whitespace-nowrap",
								children: [
									isAr ? "شراء:" : "Achat:",
									" ",
									(selectedProd.costPrice || 0).toFixed(2)
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								inputMode: "decimal",
								value: costInput,
								onChange: (e) => setCostInput(sanitizeDecimalInput(e.target.value)),
								placeholder: isAr ? "شراء" : "Achat",
								className: "w-14 px-1.5 py-1.5 text-[10px] font-mono font-bold bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg"
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "sm:col-span-2",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleAddItem,
							disabled: draftBelowCost,
							className: "w-full py-1.5 px-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-xs font-black flex items-center justify-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أضف" : isFr ? "Ajouter" : "Add" })]
						})
					})
				]
			}),
			(draftBelowCost || draftError) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-black flex items-center gap-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: draftBelowCost ? "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE" : draftError })]
			}),
			items.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "space-y-1.5 max-h-56 overflow-y-auto pt-1",
				children: items.map((it, idx) => {
					const cost = typeof it.costPrice === "number" && it.costPrice > 0 ? it.costPrice : productCostLookup.get(it.productId) ?? 0;
					const belowCost = isPriceBelowCost(it.price, cost);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-2 rounded-xl border bg-white dark:bg-slate-900 space-y-1.5 ${belowCost ? "border-rose-500 ring-1 ring-rose-500/40" : "border-slate-200 dark:border-slate-700"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2 text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 min-w-0 flex-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-bold text-slate-900 dark:text-white truncate",
									children: it.productName
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setReplacingIndex(replacingIndex === idx ? null : idx);
										setReplaceQuery("");
									},
									className: "p-1 rounded-md text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 shrink-0",
									title: isAr ? "استبدال السلعة" : isFr ? "Remplacer" : "Replace",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3 h-3" })
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										inputMode: "decimal",
										value: String(it.quantity),
										onChange: (e) => handleUpdateLine(idx, "quantity", e.target.value),
										className: "w-14 px-2 py-1 text-[11px] font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-center",
										title: isAr ? "الكمية" : "Qty"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-400",
										children: "×"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										inputMode: "decimal",
										value: String(it.price),
										onChange: (e) => handleUpdateLine(idx, "price", e.target.value),
										className: `w-16 px-2 py-1 text-[11px] font-mono font-black bg-slate-50 dark:bg-slate-800 border rounded-lg text-center ${belowCost ? "border-rose-600 text-rose-700" : "border-slate-200 dark:border-slate-700"}`,
										title: isAr ? "ثمن البيع" : "Sell price"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "px-1.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[10px] font-mono font-bold whitespace-nowrap",
										children: [
											isAr ? "الشراء:" : isFr ? "Achat:" : "Cost:",
											" ",
											cost.toFixed(2)
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono font-black text-slate-900 dark:text-white min-w-[54px] text-end tabular-nums",
										children: it.total.toFixed(2)
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => onChange(items.filter((_, i) => i !== idx)),
										className: "p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
									})
								]
							})]
						}), replacingIndex === idx && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-blue-200 dark:border-blue-800 space-y-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: replaceQuery,
								onChange: (e) => setReplaceQuery(e.target.value),
								placeholder: isAr ? "ابحث عن البديل..." : isFr ? "Remplacer par..." : "Replace with...",
								className: "w-full px-2.5 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg",
								autoFocus: true
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "max-h-32 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700",
								children: replaceCandidates.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => handleReplaceLine(idx, p),
									className: "w-full px-2 py-1 text-start hover:bg-blue-50 dark:hover:bg-blue-950/40 flex justify-between text-[11px]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-bold truncate",
										children: p.name
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono text-slate-500",
										children: [
											p.price.toFixed(2),
											" / ",
											isAr ? "شراء" : "Achat",
											" ",
											(p.costPrice || 0).toFixed(2)
										]
									})]
								}, p.id))
							})]
						})]
					}, `${it.productId}-${idx}`);
				})
			}),
			hasAnyLineLoss && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-3 py-2 rounded-xl bg-rose-600 text-white text-[11px] font-black flex items-center gap-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE" })]
			})
		]
	});
};
// src/utils/customerCreditFilter.ts
/**
* Determines paid vs unpaid status for each CreditTransaction of a customer.
* Walks debt transactions from newest to oldest against the customer's current balance:
* the newest `customerBalance` worth of debt remains 'unpaid' (باقي),
* while older settled debts are 'paid' (تخلص ✅).
*/
function computeCreditTransactionPaidStatusMap(transactions, customerBalance) {
	const statusMap = /* @__PURE__ */ new Map();
	let unpaidPool = Math.max(0, Number(customerBalance) || 0);
	const indexedDebts = transactions.map((tx, index) => ({
		tx,
		index
	})).filter(({ tx }) => tx.type === "debt").sort((a, b) => {
		const diff = new Date(b.tx.date).getTime() - new Date(a.tx.date).getTime();
		return diff !== 0 ? diff : a.index - b.index;
	});
	for (const { tx } of indexedDebts) if (unpaidPool > .005) {
		statusMap.set(tx.id, "unpaid");
		unpaidPool = Number(Math.max(0, unpaidPool - Math.max(0, Number(tx.amount) || 0)).toFixed(2));
	} else statusMap.set(tx.id, "paid");
	for (const tx of transactions) if (tx.type === "payment") statusMap.set(tx.id, "paid");
	return statusMap;
}
/**
* Determines paid vs unpaid status for customer orders/invoices.
* Cash/card/split or refunded orders are 'paid'; credit orders follow their linked debt status
* or the remaining customer balance.
*/
function computeCustomerOrderPaidStatusMap(customerOrders, transactions, txStatusMap, customerBalance) {
	const orderStatusMap = /* @__PURE__ */ new Map();
	const debtByReceipt = /* @__PURE__ */ new Map();
	for (const tx of transactions) if (tx.type === "debt" && tx.receiptNumber && !debtByReceipt.has(tx.receiptNumber)) debtByReceipt.set(tx.receiptNumber, tx);
	let fallbackUnpaidPool = Math.max(0, Number(customerBalance) || 0);
	const sortedOrders = [...customerOrders].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
	for (const ord of sortedOrders) {
		if (ord.paymentMethod !== "credit" || ord.status === "refunded") {
			orderStatusMap.set(ord.id, "paid");
			continue;
		}
		const linkedDebt = debtByReceipt.get(ord.orderNumber);
		if (linkedDebt) {
			orderStatusMap.set(ord.id, txStatusMap.get(linkedDebt.id) ?? "unpaid");
			continue;
		}
		if (fallbackUnpaidPool > .005) {
			orderStatusMap.set(ord.id, "unpaid");
			const net = Math.max(0, (Number(ord.grandTotal) || 0) - Math.max(0, Number(ord.refundedAmount) || 0));
			fallbackUnpaidPool = Number(Math.max(0, fallbackUnpaidPool - net).toFixed(2));
		} else orderStatusMap.set(ord.id, "paid");
	}
	return orderStatusMap;
}
function filterTransactionsByTab(transactions, txStatusMap, filter) {
	return transactions.filter((t) => {
		if (filter === "all") return true;
		if (filter === "debt") return t.type === "debt" && txStatusMap.get(t.id) !== "paid";
		if (filter === "payment") return t.type === "payment";
		return true;
	});
}
function filterUnpaidInvoices(customerOrders, orderStatusMap) {
	return customerOrders.filter((ord) => orderStatusMap.get(ord.id) !== "paid");
}
// src/components/customers/CustomerCreditPage.tsx
var buildWhatsAppHref = (phone, text) => {
	let cleanPhone = phone.replace(/[^\d]/g, "");
	if (cleanPhone.startsWith("0") && cleanPhone.length === 10) cleanPhone = "212" + cleanPhone.slice(1);
	return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
};
var formatRelativeDays = (isoDate, isAr) => {
	if (!isoDate) return isAr ? "لا توجد حركات بعد" : "No activity yet";
	const diffMs = Date.now() - new Date(isoDate).getTime();
	const days = Math.max(0, Math.floor(diffMs / 864e5));
	if (days === 0) return isAr ? "اليوم" : "Today";
	if (days === 1) return isAr ? "أمس" : "Yesterday";
	if (days < 30) return isAr ? `منذ ${days} يوم` : `${days}d ago`;
	const months = Math.floor(days / 30);
	return isAr ? `منذ ${months} شهر` : `${months}mo ago`;
};
var CustomerCreditPage = ({ customer, allCustomers, transactions, customerOrders, products = [], currencySymbol, language, storeName, onBack, onSelectCustomer, onAddDebt, onSettleDebt, onUpdateCustomer, onDeleteCustomer, onOpenDebtInvoice, onOpenOrderReceipt, onOpenWhatsAppReminder, onUpdateTransaction, onDeleteTransaction, onAddCustomEntry, onRebuildLedger }) => {
	const isAr = language === "ar";
	const [debtAmount, setDebtAmount] = (0, import_react.useState)("");
	const [debtNotes, setDebtNotes] = (0, import_react.useState)("");
	const [debtItems, setDebtItems] = (0, import_react.useState)([]);
	const [showDebtItemsEditor, setShowDebtItemsEditor] = (0, import_react.useState)(false);
	const [debtFormError, setDebtFormError] = (0, import_react.useState)(null);
	const [payAmount, setPayAmount] = (0, import_react.useState)("");
	const [payNotes, setPayNotes] = (0, import_react.useState)("");
	const [actionBanner, setActionBanner] = (0, import_react.useState)(null);
	const [isEditingProfile, setIsEditingProfile] = (0, import_react.useState)(false);
	const [editName, setEditName] = (0, import_react.useState)(customer.name);
	const [editPhone, setEditPhone] = (0, import_react.useState)(customer.phone);
	const [editEmail, setEditEmail] = (0, import_react.useState)(customer.email || "");
	const [editLimit, setEditLimit] = (0, import_react.useState)(customer.creditLimit ? String(customer.creditLimit) : "");
	const [editNotes, setEditNotes] = (0, import_react.useState)(customer.notes || "");
	const [showProfit, setShowProfit] = (0, import_react.useState)(false);
	const [editingOrder, setEditingOrder] = (0, import_react.useState)(null);
	const [editingTx, setEditingTx] = (0, import_react.useState)(null);
	const [txEditType, setTxEditType] = (0, import_react.useState)("debt");
	const [txEditAmount, setTxEditAmount] = (0, import_react.useState)("");
	const [txEditDate, setTxEditDate] = (0, import_react.useState)("");
	const [txEditNotes, setTxEditNotes] = (0, import_react.useState)("");
	const [txEditItems, setTxEditItems] = (0, import_react.useState)([]);
	const [txEditError, setTxEditError] = (0, import_react.useState)(null);
	const [confirmDeleteTxId, setConfirmDeleteTxId] = (0, import_react.useState)(null);
	const [showCustomEntryModal, setShowCustomEntryModal] = (0, import_react.useState)(false);
	const [customType, setCustomType] = (0, import_react.useState)("debt");
	const [customAmount, setCustomAmount] = (0, import_react.useState)("");
	const [customDate, setCustomDate] = (0, import_react.useState)(() => (/* @__PURE__ */ new Date()).toISOString().slice(0, 16));
	const [customNotes, setCustomNotes] = (0, import_react.useState)("");
	const [customItems, setCustomItems] = (0, import_react.useState)([]);
	const [customEntryError, setCustomEntryError] = (0, import_react.useState)(null);
	const [txFilter, setTxFilter] = (0, import_react.useState)("debt");
	const [txSearch, setTxSearch] = (0, import_react.useState)("");
	import_react.useEffect(() => {
		setEditName(customer.name);
		setEditPhone(customer.phone);
		setEditEmail(customer.email || "");
		setEditLimit(customer.creditLimit ? String(customer.creditLimit) : "");
		setEditNotes(customer.notes || "");
		setIsEditingProfile(false);
		setDebtAmount("");
		setDebtNotes("");
		setDebtItems([]);
		setShowDebtItemsEditor(false);
		setDebtFormError(null);
		setPayAmount("");
		setPayNotes("");
		setActionBanner(null);
		setShowProfit(false);
		setTxFilter("debt");
		setTxSearch("");
	}, [
		customer.id,
		customer.name,
		customer.phone,
		customer.email,
		customer.creditLimit,
		customer.notes
	]);
	const stats = (0, import_react.useMemo)(() => {
		const totalDebtTaken = transactions.filter((t) => t.type === "debt").reduce((sum, t) => sum + t.amount, 0);
		const totalPayments = transactions.filter((t) => t.type === "payment").reduce((sum, t) => sum + t.amount, 0);
		const baseDebt = Math.max(totalDebtTaken, customer.balance + totalPayments);
		const repaymentRate = baseDebt > 0 ? Math.min(100, Math.round(totalPayments / baseDebt * 100)) : 100;
		const latestTx = transactions[0];
		const limit = customer.creditLimit && customer.creditLimit > 0 ? customer.creditLimit : 0;
		const limitUsagePct = limit > 0 ? Math.round(customer.balance / limit * 100) : 0;
		const isOverLimit = limit > 0 && customer.balance > limit;
		const isNearLimit = limit > 0 && !isOverLimit && limitUsagePct >= 80;
		const remainingLimit = limit > 0 ? Math.max(0, limit - customer.balance) : 0;
		const completedCustOrders = customerOrders.filter((o) => o.status !== "refunded");
		const targetProfitOrders = completedCustOrders.some((o) => o.paymentMethod === "credit") ? completedCustOrders.filter((o) => o.paymentMethod === "credit") : completedCustOrders;
		const customerSalesReport = calculateSalesReport(targetProfitOrders, products);
		return {
			totalDebtTaken,
			totalPayments,
			repaymentRate,
			latestTx,
			limit,
			limitUsagePct,
			isOverLimit,
			isNearLimit,
			remainingLimit,
			totalOrderProfit: customerSalesReport.totalProfit,
			profitMarginPct: customerSalesReport.profitRatio
		};
	}, [
		transactions,
		customerOrders,
		products,
		customer.balance,
		customer.creditLimit
	]);
	const txStatusMap = (0, import_react.useMemo)(() => computeCreditTransactionPaidStatusMap(transactions, customer.balance), [transactions, customer.balance]);
	const orderStatusMap = (0, import_react.useMemo)(() => computeCustomerOrderPaidStatusMap(customerOrders, transactions, txStatusMap, customer.balance), [
		customerOrders,
		transactions,
		txStatusMap,
		customer.balance
	]);
	const unpaidDebtCount = (0, import_react.useMemo)(() => filterTransactionsByTab(transactions, txStatusMap, "debt").length, [transactions, txStatusMap]);
	const unpaidInvoicesCount = (0, import_react.useMemo)(() => filterUnpaidInvoices(customerOrders, orderStatusMap).length, [customerOrders, orderStatusMap]);
	const filteredTransactions = (0, import_react.useMemo)(() => {
		const q = txSearch.trim().toLowerCase();
		return filterTransactionsByTab(transactions, txStatusMap, txFilter).filter((tx) => {
			if (!q) return true;
			const inNotes = (tx.notes || "").toLowerCase().includes(q);
			const inReceipt = (tx.receiptNumber || "").toLowerCase().includes(q);
			const inActor = (tx.recordedBy || "").toLowerCase().includes(q);
			return inNotes || inReceipt || inActor;
		});
	}, [
		transactions,
		txStatusMap,
		txFilter,
		txSearch
	]);
	const filteredOrders = (0, import_react.useMemo)(() => {
		const q = txSearch.trim().toLowerCase();
		return filterUnpaidInvoices(customerOrders, orderStatusMap).filter((ord) => {
			if (!q) return true;
			const inNum = ord.orderNumber.toLowerCase().includes(q);
			const inItems = ord.items.some((i) => i.productName.toLowerCase().includes(q));
			return inNum || inItems;
		});
	}, [
		customerOrders,
		orderStatusMap,
		txSearch
	]);
	const activityBehavior = (0, import_react.useMemo)(() => {
		const completed = [...customerOrders].filter((o) => o.status === "completed").sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
		const totalOrdersValue = completed.reduce((s, o) => s + (o.grandTotal || 0), 0);
		const totalPaidOverall = completed.filter((o) => o.paymentMethod !== "credit").reduce((s, o) => s + (o.grandTotal || 0), 0) + stats.totalPayments;
		const avgTicket = completed.length > 0 ? totalOrdersValue / completed.length : 0;
		let avgDaysBetweenVisits = null;
		if (completed.length >= 2) {
			let totalGapMs = 0;
			for (let i = 1; i < completed.length; i++) totalGapMs += new Date(completed[i].date).getTime() - new Date(completed[i - 1].date).getTime();
			avgDaysBetweenVisits = Number((totalGapMs / (completed.length - 1) / 864e5).toFixed(1));
		}
		const itemCounts = /* @__PURE__ */ new Map();
		const paymentCounts = /* @__PURE__ */ new Map();
		completed.forEach((o) => {
			paymentCounts.set(o.paymentMethod, (paymentCounts.get(o.paymentMethod) || 0) + 1);
			o.items.forEach((it) => {
				const prev = itemCounts.get(it.productId) || {
					name: it.productName,
					qty: 0,
					spent: 0
				};
				prev.qty += it.quantity;
				prev.spent += it.total;
				itemCounts.set(it.productId, prev);
			});
		});
		const favoriteItems = Array.from(itemCounts.values()).sort((a, b) => b.qty - a.qty).slice(0, 5);
		let preferredMethod = "-";
		let topMethodCount = 0;
		paymentCounts.forEach((cnt, m) => {
			if (cnt > topMethodCount) {
				topMethodCount = cnt;
				preferredMethod = m;
			}
		});
		return {
			completedDesc: [...completed].reverse(),
			totalOrdersValue,
			totalPaidOverall,
			avgTicket,
			avgDaysBetweenVisits,
			favoriteItems,
			preferredMethod
		};
	}, [customerOrders, stats.totalPayments]);
	const productCostLookup = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		products.forEach((p) => map.set(p.id, p.costPrice || 0));
		return map;
	}, [products]);
	const hasLossInItems = (itemsList) => itemsList.some((it) => {
		const c = typeof it.costPrice === "number" && it.costPrice > 0 ? it.costPrice : productCostLookup.get(it.productId) ?? 0;
		return isPriceBelowCost(it.price, c);
	});
	const handleQuickDebtSubmit = (e) => {
		e.preventDefault();
		setDebtFormError(null);
		if (debtItems.length > 0 && hasLossInItems(debtItems)) {
			setDebtFormError(LOSS_SALE_ERROR_MSG);
			return;
		}
		const itemsTotal = Number(debtItems.reduce((s, it) => s + it.total, 0).toFixed(2));
		const val = debtItems.length > 0 ? itemsTotal : parseFloat(debtAmount);
		if (!val || val <= 0) return;
		const autoNotes = debtItems.length > 0 ? debtItems.map((it) => `${it.productName} ×${it.quantity}`).join(" + ") : void 0;
		const res = onAddDebt(val, debtNotes.trim() || autoNotes, debtItems.length > 0 ? debtItems : void 0);
		if (res && typeof res === "object" && "success" in res && !res.success) {
			setDebtFormError(res.message || "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE");
			return;
		}
		setActionBanner({
			type: "debt",
			text: isAr ? `تم تقييد دين جديد بقيمة +${val.toFixed(2)} ${currencySymbol} في صفحة ${customer.name}` : `Recorded +${val.toFixed(2)} ${currencySymbol} new credit debt`
		});
		setDebtAmount("");
		setDebtNotes("");
		setDebtItems([]);
		setShowDebtItemsEditor(false);
	};
	const handleQuickPaySubmit = (e) => {
		e.preventDefault();
		const raw = parseFloat(payAmount);
		if (!raw || raw <= 0 || customer.balance <= 0) return;
		const settled = Math.min(raw, customer.balance);
		if (onSettleDebt(settled, payNotes.trim() || void 0).success) {
			const nextBal = Math.max(0, Number((customer.balance - settled).toFixed(2)));
			setActionBanner({
				type: "payment",
				lastPaid: settled,
				text: isAr ? `تم تسجيل خلاص بقيمة ${settled.toFixed(2)} ${currencySymbol} — الباقي في الذمة: ${nextBal.toFixed(2)} ${currencySymbol}` : `Recorded payment of ${settled.toFixed(2)} ${currencySymbol} — Remaining: ${nextBal.toFixed(2)} ${currencySymbol}`
			});
			setPayAmount("");
			setPayNotes("");
		}
	};
	const handleSaveProfile = (e) => {
		e.preventDefault();
		if (!editName.trim() || !editPhone.trim()) return;
		const parsedLimit = parseFloat(editLimit);
		onUpdateCustomer({
			name: editName.trim(),
			phone: editPhone.trim(),
			email: editEmail.trim() || void 0,
			creditLimit: parsedLimit > 0 ? parsedLimit : void 0,
			notes: editNotes.trim() || void 0
		});
		setIsEditingProfile(false);
		setActionBanner({
			type: "edit",
			text: isAr ? "تم تحديث بيانات الزبون وسقف الكريدي بنجاح" : "Customer details updated"
		});
	};
	const paymentReceiptMsg = (0, import_react.useMemo)(() => {
		const paid = actionBanner?.lastPaid;
		if (paid) return isAr ? `السلام عليكم ${customer.name}،\nوصل خلاص من "${storeName}":\nتم تسديد مبلغ: ${paid.toFixed(2)} ${currencySymbol}.\nالرصيد المتبقي بذمتكم حالياً: ${customer.balance.toFixed(2)} ${currencySymbol}.\nشكراً جزيلاً على ثقتكم!` : `Bonjour ${customer.name},\nReçu de paiement de "${storeName}": ${paid.toFixed(2)} ${currencySymbol} payé. Solde restant: ${customer.balance.toFixed(2)} ${currencySymbol}. Merci!`;
		return isAr ? `السلام عليكم ${customer.name}،\nكشف حسابكم من "${storeName}":\nالرصيد الحالي في كناش الكريدي: ${customer.balance.toFixed(2)} ${currencySymbol}.\nمرحباً بكم دائماً!` : `Bonjour ${customer.name}, votre solde actuel chez "${storeName}" est de ${customer.balance.toFixed(2)} ${currencySymbol}.`;
	}, [
		actionBanner,
		customer.name,
		customer.balance,
		storeName,
		currencySymbol,
		isAr
	]);
	const initials = customer.name.split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-2xs",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: onBack,
						className: "min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors",
						children: [isAr ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الرجوع إلى كناش الكريدي" : "Back to Credit Ledger" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3 min-h-[38px]",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-semibold text-slate-600 dark:text-slate-300 hidden sm:inline",
								children: isAr ? "تبديل الزبون:" : "Switch:"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: customer.id,
								onChange: (e) => onSelectCustomer(e.target.value),
								className: "bg-transparent text-xs font-bold text-slate-900 dark:text-white focus:outline-hidden max-w-[200px]",
								children: allCustomers.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
									value: c.id,
									className: "bg-white dark:bg-slate-900",
									children: [
										c.name,
										" (",
										c.balance.toFixed(0),
										" ",
										currencySymbol,
										")"
									]
								}, c.id))
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setIsEditingProfile((v) => !v),
							className: `min-h-[38px] px-3 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors ${isEditingProfile ? "bg-emerald-600 text-white border-emerald-600" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PenLine, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تعديل البيانات والسقف" : "Edit Profile" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: onOpenDebtInvoice,
							className: `min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 transition-colors ${customer.balance > 0 ? "bg-amber-600 hover:bg-amber-700 text-white border-amber-600 shadow-xs" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فاتورة مفصلة بالفترة / الكريدي" : language === "fr" ? "Facture détaillée (Période)" : "Detailed Debt Invoice" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: onOpenWhatsAppReminder,
							className: "min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-2xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تذكير واتساب" : "WhatsApp" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: onDeleteCustomer,
							className: "min-h-[38px] px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-xs font-extrabold flex items-center gap-1.5 transition-colors",
							title: isAr ? "🔒 إلغاء زبون الكريدي (زر محمي برقم سري)" : "🔒 Cancel Credit Customer (Protected)",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5 shrink-0" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5 shrink-0" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إلغاء الزبون" : "Cancel" })
							]
						})
					]
				})]
			}),
			actionBanner && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `rounded-2xl px-4 py-3 border flex flex-wrap items-center justify-between gap-3 ${actionBanner.type === "debt" ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200" : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 text-xs sm:text-sm font-bold",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: actionBanner.text })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [actionBanner.type === "payment" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
						href: buildWhatsAppHref(customer.phone, paymentReceiptMsg),
						target: "_blank",
						rel: "noopener noreferrer",
						className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageSquare, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال وصل الخلاص واتساب" : "Send WA Receipt" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setActionBanner(null),
						className: "p-1 opacity-70 hover:opacity-100",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-start justify-between gap-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start gap-3.5 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `w-14 h-14 rounded-2xl flex items-center justify-center font-extrabold text-lg shrink-0 ${stats.isOverLimit ? "bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800" : customer.balance > 0 ? "bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800" : "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"}`,
								children: initials || /* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-6 h-6" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
												className: "text-xl font-extrabold text-slate-900 dark:text-white leading-snug",
												children: customer.name
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold",
												children: customer.tier
											}),
											stats.isOverLimit ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "px-2.5 py-0.5 rounded-lg bg-rose-600 text-white text-xs font-bold flex items-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تجاوز السقف المحدد" : "Over Credit Limit" })]
											}) : stats.isNearLimit ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2.5 py-0.5 rounded-lg bg-amber-600 text-white text-xs font-bold",
												children: isAr ? "قريب من السقف" : "Near Limit"
											}) : customer.balance === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حساب خالص" : "Settled" })]
											}) : null
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2 text-xs text-slate-600 dark:text-slate-300",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
												href: `tel:${customer.phone}`,
												className: "inline-flex items-center gap-1.5 font-mono tabular-nums font-semibold hover:text-emerald-600 dark:hover:text-emerald-400",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: customer.phone })]
											}),
											customer.email && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "inline-flex items-center gap-1 text-slate-600 dark:text-slate-300",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: customer.email })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "inline-flex items-center gap-1 text-slate-600 dark:text-slate-300",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													isAr ? "آخر حركة:" : "Last activity:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: "text-slate-800 dark:text-slate-100",
														children: formatRelativeDays(stats.latestTx?.date, isAr)
													})
												] })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "inline-flex items-center gap-1 text-slate-600 dark:text-slate-300",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													isAr ? "زبون منذ:" : "Since:",
													" ",
													new Date(customer.createdAt).toLocaleDateString(isAr ? "ar-MA" : "en-US")
												] })]
											})
										]
									}),
									customer.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-700 dark:text-slate-300 mt-2 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-xl inline-block leading-relaxed",
										children: customer.notes
									})
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `px-5 py-3.5 rounded-2xl border min-w-[235px] text-end ${stats.isOverLimit ? "bg-rose-50/70 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800" : customer.balance > 0 ? "bg-amber-50/70 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800" : "bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800"}`,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-semibold text-slate-700 dark:text-slate-200",
										children: isAr ? "الدين الحالي المعلق بذمة الزبون" : "Current Credit Balance"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setShowProfit((prev) => !prev),
										className: "p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100/80 dark:hover:bg-amber-900/50 transition-colors shrink-0",
										title: isAr ? showProfit ? "إخفاء الأرباح والنسبة" : "إظهار الأرباح والنسبة" : showProfit ? "Hide profit & margin" : "Show profit & margin",
										"aria-label": isAr ? "إظهار أو إخفاء الأرباح" : "Toggle profit visibility",
										children: showProfit ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-4 h-4" })
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `text-2xl sm:text-3xl font-extrabold tabular-nums mt-1 ${stats.isOverLimit ? "text-rose-600 dark:text-rose-400" : customer.balance > 0 ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}`,
									children: [
										customer.balance.toFixed(2),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm font-bold",
											children: currencySymbol
										})
									]
								}),
								showProfit && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-2.5 pt-2 border-t border-amber-300/70 dark:border-amber-700/60 space-y-1 text-xs font-bold tabular-nums",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-3 text-slate-800 dark:text-slate-100",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الأرباح:" : "Profit:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-emerald-700 dark:text-emerald-400 font-black",
											children: [
												stats.totalOrderProfit.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-3 text-slate-700 dark:text-slate-300",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "النسبة:" : "Margin:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-black text-amber-700 dark:text-amber-300",
											children: [stats.profitMarginPct, "%"]
										})]
									})]
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2 text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "tabular-nums",
									children: stats.limit > 0 ? isAr ? `سقف الكريدي المسموح: ${stats.limit.toFixed(2)} ${currencySymbol}` : `Credit Limit: ${stats.limit.toFixed(2)} ${currencySymbol}` : isAr ? "لم يتم تحديد سقف كريدي لهذا الزبون بعد" : "No credit limit configured"
								})]
							}), stats.limit > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-3 tabular-nums text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `font-bold ${stats.isOverLimit ? "text-rose-600 dark:text-rose-400" : stats.isNearLimit ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}`,
									children: isAr ? `الاستهلاك: ${stats.limitUsagePct}%` : `Used: ${stats.limitUsagePct}%`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-600 dark:text-slate-300",
									children: stats.isOverLimit ? isAr ? `تجاوز بـ ${(customer.balance - stats.limit).toFixed(2)} ${currencySymbol}` : `Over by ${(customer.balance - stats.limit).toFixed(2)} ${currencySymbol}` : isAr ? `المتاح للكريدي: ${stats.remainingLimit.toFixed(2)} ${currencySymbol}` : `Available: ${stats.remainingLimit.toFixed(2)} ${currencySymbol}`
								})]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setIsEditingProfile(true),
								className: "text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline",
								children: isAr ? "+ تحديد سقف الكريدي الآن" : "+ Set Limit"
							})]
						}), stats.limit > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `h-full transition-all duration-300 ${stats.isOverLimit ? "bg-rose-600" : stats.isNearLimit ? "bg-amber-600" : "bg-emerald-600"}`,
								style: { width: `${Math.min(100, stats.limitUsagePct)}%` }
							})
						})]
					}),
					isEditingProfile && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleSaveProfile,
						className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-emerald-300 dark:border-emerald-800 space-y-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
									className: "text-xs font-black text-slate-900 dark:text-white",
									children: isAr ? "تحديث معلومات الزبون وسقف الكريدي" : "Update Customer Info & Limit"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setIsEditingProfile(false),
									className: "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
										children: [isAr ? "الاسم الكامل" : "Name", " *"]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										required: true,
										value: editName,
										onChange: (e) => setEditName(e.target.value),
										className: "w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
										children: [isAr ? "رقم الهاتف" : "Phone", " *"]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "tel",
										required: true,
										value: editPhone,
										onChange: (e) => setEditPhone(e.target.value),
										className: "w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
										children: isAr ? `سقف الكريدي (${currencySymbol})` : `Credit Limit (${currencySymbol})`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: "0",
										step: "any",
										value: editLimit,
										onChange: (e) => setEditLimit(e.target.value),
										placeholder: isAr ? "بدون سقف" : "No limit",
										className: "w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
										children: isAr ? "البريد الإلكتروني" : "Email"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "email",
										value: editEmail,
										onChange: (e) => setEditEmail(e.target.value),
										className: "w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
									})] })
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: editNotes,
									onChange: (e) => setEditNotes(e.target.value),
									placeholder: isAr ? "ملاحظات أو عنوان الزبون بالحي..." : "Notes / address...",
									className: "flex-1 min-w-[220px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ التعديلات" : "Save Changes" })]
								})]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 lg:grid-cols-4 gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مجموع الكريدي المأخوذ" : "Total Credit Taken" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-4 h-4 text-amber-600 dark:text-amber-400" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-extrabold tabular-nums text-amber-700 dark:text-amber-400 mt-1.5",
								children: [
									stats.totalDebtTaken.toFixed(2),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
								children: isAr ? `${transactions.filter((t) => t.type === "debt").length} عملية تقييد دين` : `${transactions.filter((t) => t.type === "debt").length} debt entries`
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مجموع الدفعات المسددة" : "Total Payments Made" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5",
								children: [
									stats.totalPayments.toFixed(2),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
								children: isAr ? `نسبة الالتزام بالسداد: ${stats.repaymentRate}%` : `Repayment rate: ${stats.repaymentRate}%`
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فواتير الكاشير والمشتريات" : "Total Purchases" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-4 h-4 text-blue-600 dark:text-blue-400" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-extrabold tabular-nums text-slate-900 dark:text-white mt-1.5",
								children: [
									customer.totalSpent.toFixed(2),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
								children: isAr ? `${customer.ordersCount} فاتورة مسجلة (${customerOrders.length} محفوظة)` : `${customer.ordersCount} orders (${customerOrders.length} stored)`
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نقاط الولاء المكتسبة" : "Loyalty Points" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-amber-500" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-extrabold tabular-nums text-slate-900 dark:text-white mt-1.5",
								children: [
									customer.points,
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold text-slate-500",
										children: "pts"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
								children: isAr ? `تصنيف الزبون: ${customer.tier}` : `Tier: ${customer.tier}`
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 lg:grid-cols-2 gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleQuickDebtSubmit,
					className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 stroke-[2.5]" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-sm font-bold text-slate-900 dark:text-white",
									children: isAr ? "تقييد كريدي جديد مباشرة" : "Quick Record New Debt"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-slate-400",
									children: isAr ? "يضاف فوراً إلى كناش الزبون وحركات الكريدي" : "Adds immediately to customer balance"
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-1",
								children: [
									20,
									50,
									100,
									200
								].map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setDebtAmount(String(preset)),
									className: "px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 transition-colors",
									children: ["+", preset]
								}, preset))
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setShowDebtItemsEditor((v) => !v),
								className: `px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 transition-colors ${showDebtItemsEditor ? "bg-amber-600 text-white border-amber-600" : "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? showDebtItemsEditor ? "إخفاء اختيار السلع" : "+ إضافة / تعديل سلع مفصلة" : language === "fr" ? showDebtItemsEditor ? "Masquer les produits" : "+ Ajouter des produits" : showDebtItemsEditor ? "Hide Items" : "+ Add Detailed Items" })]
							})
						}),
						showDebtItemsEditor && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditItemsEditor, {
							items: debtItems,
							onChange: (nextItems) => {
								setDebtItems(nextItems);
								if (nextItems.length > 0) {
									const sum = nextItems.reduce((s, it) => s + it.total, 0);
									setDebtAmount(sum.toFixed(2));
								}
								setDebtFormError(null);
							},
							products,
							currencySymbol,
							language
						}),
						debtFormError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-2.5 rounded-xl bg-rose-600 text-white text-xs font-black",
							children: debtFormError
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-3 gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "sm:col-span-1",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: "0.01",
									step: "any",
									required: true,
									readOnly: debtItems.length > 0,
									value: debtAmount,
									onChange: (e) => setDebtAmount(e.target.value),
									placeholder: isAr ? `المبلغ (${currencySymbol})` : `Amount (${currencySymbol})`,
									className: "w-full px-3.5 py-2.5 text-sm font-extrabold tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-amber-700 dark:text-amber-400 focus:outline-hidden focus:border-amber-500"
								})
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "sm:col-span-2 flex gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: debtNotes,
									onChange: (e) => setDebtNotes(e.target.value),
									placeholder: isAr ? "تفاصيل السلع (مثلاً: خبز + حليب + زيت...)" : "Notes (e.g. groceries...)",
									className: "flex-1 px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-amber-500"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: !debtAmount || parseFloat(debtAmount) <= 0 || debtItems.length > 0 && hasLossInItems(debtItems),
									className: "min-h-[40px] px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-xs font-bold shrink-0 transition-all active:scale-95",
									children: isAr ? "+ تقييد" : "+ Add"
								})]
							})]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleQuickPaySubmit,
					className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DollarSign, { className: "w-4 h-4 stroke-[2.5]" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm font-bold text-slate-900 dark:text-white",
								children: isAr ? "تسجيل دفع / خلاص الدين" : "Quick Record Payment"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-slate-400 tabular-nums",
								children: customer.balance > 0 ? isAr ? `المتبقي حالياً: ${customer.balance.toFixed(2)} ${currencySymbol}` : `Due: ${customer.balance.toFixed(2)} ${currencySymbol}` : isAr ? "الحساب خالص حالياً (0.00)" : "Balance is currently settled (0.00)"
							})] })]
						}), customer.balance > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setPayAmount(customer.balance.toFixed(2)),
									className: "px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 hover:bg-emerald-100 text-xs font-bold text-emerald-700 dark:text-emerald-300 transition-colors",
									children: isAr ? "خلاص كلي" : "Full"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setPayAmount((customer.balance / 2).toFixed(2)),
									className: "px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 text-xs font-mono font-bold text-slate-700 dark:text-slate-200",
									children: "50%"
								}),
								[100, 200].filter((p) => p < customer.balance).map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setPayAmount(String(preset)),
									className: "px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold text-slate-700 dark:text-slate-200",
									children: preset
								}, preset))
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "sm:col-span-1",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								min: "0.01",
								step: "any",
								max: customer.balance > 0 ? customer.balance : void 0,
								disabled: customer.balance <= 0,
								required: true,
								value: payAmount,
								onChange: (e) => setPayAmount(e.target.value),
								placeholder: isAr ? `الدفعة (${currencySymbol})` : `Payment (${currencySymbol})`,
								className: "w-full px-3.5 py-2.5 text-sm font-extrabold tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-emerald-700 dark:text-emerald-400 focus:outline-hidden focus:border-emerald-500 disabled:opacity-50"
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "sm:col-span-2 flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								disabled: customer.balance <= 0,
								value: payNotes,
								onChange: (e) => setPayNotes(e.target.value),
								placeholder: isAr ? "ملاحظة الدفع (مثلاً: دفع نقدي في الصباح...)" : "Payment notes...",
								className: "flex-1 px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 disabled:opacity-50"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: customer.balance <= 0 || !payAmount || parseFloat(payAmount) <= 0,
								className: "min-h-[40px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-bold shrink-0 flex items-center gap-1 transition-all active:scale-95",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 stroke-[2.5]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل الخلاص" : "Record Pay" })]
							})]
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-4 h-4" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-sm sm:text-base font-bold text-slate-900 dark:text-white",
							children: isAr ? "سجل الحركات والفواتير المفصلة للزبون" : "Customer Credit History & Invoices"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-500 dark:text-slate-400 tabular-nums",
							children: isAr ? `${transactions.length} حركة كناش · ${customerOrders.length} فاتورة مشتريات` : `${transactions.length} ledger entries · ${customerOrders.length} itemized orders`
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: txSearch,
									onChange: (e) => setTxSearch(e.target.value),
									placeholder: isAr ? "بحث في الملاحظات أو رقم الفاتورة..." : "Search notes or #invoice...",
									className: "ps-8 pe-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white w-52 focus:outline-hidden focus:border-emerald-500"
								})]
							}),
							onAddCustomEntry && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									setCustomType("debt");
									setCustomAmount("");
									setCustomDate((/* @__PURE__ */ new Date()).toISOString().slice(0, 16));
									setCustomNotes("");
									setCustomItems([]);
									setCustomEntryError(null);
									setShowCustomEntryModal(true);
								},
								className: "min-h-[34px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1 shadow-2xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حركة مخصصة" : "Custom Entry" })]
							}),
							onRebuildLedger && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									onRebuildLedger();
									setActionBanner({
										type: "edit",
										text: isAr ? "تمت إعادة ترتيب وبناء أرصدة الكناش زمنياً بدقة ✓" : "Ledger balances rebuilt chronologically ✓"
									});
								},
								className: "min-h-[34px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200",
								title: isAr ? "إعادة حساب الترتيب الزمني للأرصدة" : "Rebuild Running Balances",
								children: isAr ? "إعادة بناء الكناش" : "Rebuild Ledger"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl",
								children: [
									{
										id: "debt",
										label: isAr ? `تقييد دين (${unpaidDebtCount})` : `Debts (${unpaidDebtCount})`
									},
									{
										id: "payment",
										label: isAr ? `دفعات الخلاص (${transactions.filter((t) => t.type === "payment").length})` : `Payments (${transactions.filter((t) => t.type === "payment").length})`
									},
									{
										id: "invoices",
										label: isAr ? `فواتير السلع (${unpaidInvoicesCount})` : `Invoices (${unpaidInvoicesCount})`
									},
									{
										id: "all",
										label: isAr ? `الكل (${transactions.length})` : `All (${transactions.length})`
									},
									{
										id: "activity",
										label: isAr ? "سجل النشاط" : "Activity Log"
									}
								].map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"data-filter": tab.id,
									onClick: () => setTxFilter(tab.id),
									className: `filter-btn px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${txFilter === tab.id ? "active bg-[#1e293b] dark:bg-emerald-600 text-white shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
									children: tab.label
								}, tab.id))
							})
						]
					})]
				}), txFilter === "activity" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-300",
										children: isAr ? "إجمالي المبالغ المدفوعة فعلياً" : "Total Amount Paid"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xl font-black text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1",
										children: [
											activityBehavior.totalPaidOverall.toFixed(2),
											" ",
											currencySymbol
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-slate-500 mt-0.5",
										children: isAr ? `مشتريات نقدية + دفعات الكريدي (${stats.totalPayments.toFixed(0)} ${currencySymbol})` : `Direct sales + ${stats.totalPayments.toFixed(0)} credit settled`
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-blue-700 dark:text-blue-300",
										children: isAr ? "متوسط توقيت الزيارات" : "Avg. Visit Interval"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xl font-black text-blue-700 dark:text-blue-400 font-mono tabular-nums mt-1",
										children: activityBehavior.avgDaysBetweenVisits !== null ? isAr ? `كل ${activityBehavior.avgDaysBetweenVisits} يوم` : `Every ${activityBehavior.avgDaysBetweenVisits}d` : isAr ? "زيارة واحدة" : "Single visit"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-slate-500 mt-0.5",
										children: isAr ? `بناءً على ${activityBehavior.completedDesc.length} فواتير شراء مكتملة` : `Based on ${activityBehavior.completedDesc.length} completed orders`
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-amber-700 dark:text-amber-300",
										children: isAr ? "متوسط قيمة سلة الشراء" : "Average Basket Size"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xl font-black text-amber-700 dark:text-amber-400 font-mono tabular-nums mt-1",
										children: [
											activityBehavior.avgTicket.toFixed(2),
											" ",
											currencySymbol
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-slate-500 mt-0.5",
										children: isAr ? `الدفع المفضل: ${activityBehavior.preferredMethod}` : `Preferred: ${activityBehavior.preferredMethod}`
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-slate-600 dark:text-slate-300",
									children: isAr ? "السلع المفضلة للزبون" : "Top Purchased Items"
								}), activityBehavior.favoriteItems.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-slate-400 mt-2",
									children: isAr ? "لا توجد بيانات" : "No data yet"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "mt-1.5 space-y-1",
									children: activityBehavior.favoriteItems.slice(0, 3).map((it, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between text-[11px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate font-semibold text-slate-800 dark:text-slate-200",
											children: it.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono font-bold text-emerald-600 shrink-0",
											children: ["×", it.qty]
										})]
									}, idx))
								})]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-black text-slate-800 dark:text-white flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سجل المشتريات التاريخية للزبون" : "Historical Purchases Timeline" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono text-[11px] text-slate-500",
								children: [
									activityBehavior.completedDesc.length,
									" ",
									isAr ? "عملية شراء" : "purchases"
								]
							})]
						}), activityBehavior.completedDesc.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "py-10 text-center text-xs text-slate-400",
							children: isAr ? "لا توجد مشتريات مسجلة لهذا الزبون حتى الآن" : "No historical purchases yet"
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "divide-y divide-slate-100 dark:divide-slate-800",
							children: activityBehavior.completedDesc.map((ord) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono font-black text-xs text-blue-600 dark:text-blue-400",
												children: ord.orderNumber
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300",
												children: ord.paymentMethod
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] text-slate-400 font-mono",
												children: new Date(ord.date).toLocaleString(isAr ? "ar-MA" : "fr-FR", {
													dateStyle: "medium",
													timeStyle: "short"
												})
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-600 dark:text-slate-300 mt-1 truncate max-w-xl",
										children: ord.items.map((i) => `${i.productName} (×${i.quantity})`).join(" · ")
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-black text-sm text-slate-900 dark:text-white tabular-nums",
										children: [
											ord.grandTotal.toFixed(2),
											" ",
											currencySymbol
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => onOpenOrderReceipt(ord),
										className: "px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[11px] font-bold hover:bg-blue-100",
										children: isAr ? "عرض" : "View"
									})]
								})]
							}, ord.id))
						})]
					})]
				}) : txFilter === "invoices" ? filteredOrders.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl",
					children: isAr ? "لا توجد فواتير مبيعات مفصلة مرتبطة بهذا الزبون بعد" : "No itemized invoices found for this customer"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-1 md:grid-cols-2 gap-3",
					children: filteredOrders.map((ord) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono font-black text-xs text-blue-600 dark:text-blue-400",
											children: ord.orderNumber
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `px-2 py-0.5 rounded text-[10px] font-black ${ord.paymentMethod === "credit" ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"}`,
											children: ord.paymentMethod === "credit" ? isAr ? "كريدي" : "Credit" : ord.paymentMethod
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `px-2 py-0.5 rounded text-[10px] font-black ${orderStatusMap.get(ord.id) === "paid" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"}`,
											children: orderStatusMap.get(ord.id) === "paid" ? isAr ? "تخلص ✅" : "Paid ✅" : isAr ? "باقي" : "Unpaid"
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] text-slate-400 font-mono mt-0.5",
									children: new Date(ord.date).toLocaleString(isAr ? "ar-MA" : "en-US", {
										dateStyle: "medium",
										timeStyle: "short"
									})
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end font-mono tabular-nums",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-sm font-black text-slate-900 dark:text-white",
										children: [
											ord.grandTotal.toFixed(2),
											" ",
											currencySymbol
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[10px] text-slate-400",
										children: [
											ord.items.length,
											" ",
											isAr ? "منتجات" : "items"
										]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-600 dark:text-slate-300 space-y-1 bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-200/70 dark:border-slate-800",
								children: [ord.items.slice(0, 4).map((item, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "truncate",
										children: [
											item.productName,
											" × ",
											item.quantity
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-bold shrink-0",
										children: [
											item.total.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}, idx)), ord.items.length > 4 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[10px] text-slate-400 pt-0.5",
									children: [
										"+",
										ord.items.length - 4,
										" ",
										isAr ? "سلع أخرى..." : "more items..."
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap justify-end gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setEditingOrder(ord),
									className: "px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تعديل الفاتورة" : language === "fr" ? "Modifier" : "Edit" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => onOpenOrderReceipt(ord),
									className: "px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح الفاتورة المفصلة" : "View Receipt" })]
								})]
							})
						]
					}, ord.id))
				}) : filteredTransactions.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-bold text-slate-600 dark:text-slate-300",
						children: isAr ? "لا توجد حركات كريدي مطابقة للعرض" : "No matching credit transactions"
					})]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
						className: "w-full text-xs text-start",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
							className: "bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-800",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3.5 text-start",
									children: isAr ? "التاريخ والوقت" : "Date & Time"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3.5 text-start",
									children: isAr ? "العملية" : "Type"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3.5 text-start",
									children: isAr ? "البيان / السلع والملاحظات" : "Details & Invoice"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3.5 text-start",
									children: isAr ? "الكاشير" : "By"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3.5 text-end",
									children: isAr ? "المبلغ" : "Amount"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3.5 text-end",
									children: isAr ? "الرصيد قبل ← بعد" : "Balance Impact"
								}),
								(onUpdateTransaction || onDeleteTransaction) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3 text-center",
									children: isAr ? "إدارة" : "Edit"
								})
							] })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
							className: "divide-y divide-slate-100 dark:divide-slate-800",
							children: filteredTransactions.map((tx) => {
								const isDebt = tx.type === "debt";
								const linkedOrder = tx.receiptNumber ? customerOrders.find((o) => o.orderNumber === tx.receiptNumber) : void 0;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
									className: "hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-3.5 px-3.5 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap",
											children: new Date(tx.date).toLocaleString(isAr ? "ar-MA" : "en-US", {
												month: "short",
												day: "numeric",
												hour: "2-digit",
												minute: "2-digit"
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-3.5 px-3.5 whitespace-nowrap",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "inline-flex items-center gap-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold ${isDebt ? "bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300"}`,
													children: [isDebt ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isDebt ? isAr ? "تقييد دين" : "Debt" : isAr ? "خلاص / دفع" : "Payment" })]
												}), isDebt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `text-[11px] font-bold ${txStatusMap.get(tx.id) === "paid" ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
													children: txStatusMap.get(tx.id) === "paid" ? isAr ? "تخلص ✅" : "Paid ✅" : isAr ? "باقي" : "Unpaid"
												})]
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: "py-3.5 px-3.5 max-w-xs",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-relaxed",
													children: tx.notes || (isDebt ? isAr ? "أخذ سلع على الحساب" : "Credit purchase" : isAr ? "دفعة نقدية" : "Cash payment")
												}),
												Array.isArray(tx.items) && tx.items.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "mt-1 flex flex-wrap gap-1",
													children: tx.items.map((it, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[10px] font-bold text-amber-900 dark:text-amber-200",
														children: [
															it.productName,
															" ×",
															it.quantity,
															" (",
															it.price.toFixed(2),
															")"
														]
													}, idx))
												}),
												linkedOrder && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "mt-1 flex flex-wrap items-center gap-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => onOpenOrderReceipt(linkedOrder),
														className: "px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold inline-flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
															linkedOrder.orderNumber,
															" (",
															linkedOrder.items.length,
															" ",
															isAr ? "سلع" : "items",
															")"
														] })]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setEditingOrder(linkedOrder),
														className: "px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-bold inline-flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تعديل" : language === "fr" ? "Modifier" : "Edit" })]
													})]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-3.5 px-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap",
											children: tx.recordedBy || (isAr ? "الكاشير" : "Cashier")
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: `py-3.5 px-3.5 text-end font-extrabold tabular-nums whitespace-nowrap ${isDebt ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`,
											children: [
												isDebt ? "+" : "-",
												tx.amount.toFixed(2),
												" ",
												currencySymbol
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: "py-3.5 px-3.5 text-end font-mono tabular-nums whitespace-nowrap text-xs",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-slate-500 dark:text-slate-400",
													children: tx.previousBalance.toFixed(2)
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "mx-1.5 text-slate-400",
													children: isAr ? "←" : "→"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-bold text-slate-900 dark:text-white",
													children: [
														tx.newBalance.toFixed(2),
														" ",
														currencySymbol
													]
												})
											]
										}),
										(onUpdateTransaction || onDeleteTransaction) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-3 px-3 text-center whitespace-nowrap",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "inline-flex items-center gap-1",
												children: [onUpdateTransaction && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														setEditingTx(tx);
														setTxEditType(tx.type);
														setTxEditAmount(String(tx.amount));
														setTxEditDate(tx.date ? tx.date.slice(0, 16) : (/* @__PURE__ */ new Date()).toISOString().slice(0, 16));
														setTxEditNotes(tx.notes || "");
														setTxEditItems(Array.isArray(tx.items) ? tx.items : []);
														setTxEditError(null);
													},
													className: "p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors",
													title: isAr ? "تعديل الحركة" : "Edit Entry",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PenLine, { className: "w-3.5 h-3.5" })
												}), onDeleteTransaction && (confirmDeleteTxId === tx.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														onDeleteTransaction(tx.id);
														setConfirmDeleteTxId(null);
														setActionBanner({
															type: "edit",
															text: isAr ? "تم حذف الحركة وإعادة حساب الرصيد" : "Deleted entry & rebuilt balance"
														});
													},
													className: "px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black",
													children: isAr ? "تأكيد" : "Confirm"
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setConfirmDeleteTxId(tx.id),
													className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors",
													title: isAr ? "حذف الحركة" : "Delete Entry",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
												}))]
											})
										})
									]
								}, tx.id);
							})
						})]
					})
				})]
			}),
			editingTx && onUpdateTransaction && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: (e) => {
						e.preventDefault();
						setTxEditError(null);
						if (txEditType === "debt" && txEditItems.length > 0 && hasLossInItems(txEditItems)) {
							setTxEditError("IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE");
							return;
						}
						const itemsSum = Number(txEditItems.reduce((s, it) => s + it.total, 0).toFixed(2));
						const amt = txEditType === "debt" && txEditItems.length > 0 ? itemsSum : parseFloat(txEditAmount);
						if (!amt || amt <= 0) return;
						const res = onUpdateTransaction(editingTx.id, {
							type: txEditType,
							amount: amt,
							date: txEditDate ? new Date(txEditDate).toISOString() : editingTx.date,
							notes: txEditNotes.trim() || void 0,
							items: txEditType === "debt" && txEditItems.length > 0 ? txEditItems : void 0
						});
						if (res && !res.success) {
							setTxEditError(res.message || "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE");
							return;
						}
						setEditingTx(null);
						setActionBanner({
							type: "edit",
							text: isAr ? "تم تعديل الحركة وإعادة حساب الأرصدة بنجاح" : "Updated entry & rebuilt balances"
						});
					},
					className: "w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "font-black text-slate-900 dark:text-white text-sm",
								children: isAr ? "تعديل حركة كناش الكريدي" : "Edit Ledger Transaction"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setEditingTx(null),
								className: "text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-2 gap-2",
							children: ["debt", "payment"].map((tp) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setTxEditType(tp),
								className: `py-2 rounded-xl text-xs font-black border ${txEditType === tp ? tp === "debt" ? "bg-rose-600 text-white border-rose-600" : "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600"}`,
								children: tp === "debt" ? isAr ? "تقييد دين (+)" : "Debt (+)" : isAr ? "خلاص (-)" : "Payment (-)"
							}, tp))
						}),
						txEditType === "debt" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditItemsEditor, {
							items: txEditItems,
							onChange: (nextItems) => {
								setTxEditItems(nextItems);
								if (nextItems.length > 0) {
									const sum = nextItems.reduce((s, it) => s + it.total, 0);
									setTxEditAmount(sum.toFixed(2));
								}
								setTxEditError(null);
							},
							products,
							currencySymbol,
							language
						}),
						txEditError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-2.5 rounded-xl bg-rose-600 text-white text-xs font-black",
							children: txEditError
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[11px] font-bold text-slate-500 mb-1",
								children: isAr ? `المبلغ (${currencySymbol})` : "Amount"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								step: "any",
								min: "0.01",
								required: true,
								readOnly: txEditType === "debt" && txEditItems.length > 0,
								value: txEditAmount,
								onChange: (e) => setTxEditAmount(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[11px] font-bold text-slate-500 mb-1",
								children: isAr ? "التاريخ والوقت" : "Date & Time"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "datetime-local",
								required: true,
								value: txEditDate,
								onChange: (e) => setTxEditDate(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-[11px] font-bold text-slate-500 mb-1",
							children: isAr ? "البيان / الملاحظات" : "Notes"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: txEditNotes,
							onChange: (e) => setTxEditNotes(e.target.value),
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-end gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setEditingTx(null),
								className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: txEditType === "debt" && txEditItems.length > 0 && hasLossInItems(txEditItems),
								className: "px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white text-xs font-black flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ وإعادة الحساب" : "Save & Rebuild" })]
							})]
						})
					]
				})
			}),
			showCustomEntryModal && onAddCustomEntry && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: (e) => {
						e.preventDefault();
						setCustomEntryError(null);
						if (customType === "debt" && customItems.length > 0 && hasLossInItems(customItems)) {
							setCustomEntryError("IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE");
							return;
						}
						const itemsSum = Number(customItems.reduce((s, it) => s + it.total, 0).toFixed(2));
						const amt = customType === "debt" && customItems.length > 0 ? itemsSum : parseFloat(customAmount);
						if (!amt || amt <= 0) return;
						const autoNotes = customType === "debt" && customItems.length > 0 ? customItems.map((it) => `${it.productName} ×${it.quantity}`).join(" + ") : void 0;
						const res = onAddCustomEntry({
							type: customType,
							amount: amt,
							date: customDate ? new Date(customDate).toISOString() : (/* @__PURE__ */ new Date()).toISOString(),
							notes: customNotes.trim() || autoNotes,
							items: customType === "debt" && customItems.length > 0 ? customItems : void 0
						});
						if (res && !res.success) {
							setCustomEntryError(res.message || "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE");
							return;
						}
						setShowCustomEntryModal(false);
						setActionBanner({
							type: customType,
							text: isAr ? "تمت إضافة الحركة المخصصة وترتيب الكناش زمنياً" : "Added custom entry & sorted chronologically"
						});
					},
					className: "w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "font-black text-slate-900 dark:text-white text-sm",
								children: isAr ? "بناء حركة كناش بتاريخ مخصص" : "Add Custom Dated Ledger Entry"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowCustomEntryModal(false),
								className: "text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-2 gap-2",
							children: ["debt", "payment"].map((tp) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setCustomType(tp),
								className: `py-2 rounded-xl text-xs font-black border ${customType === tp ? tp === "debt" ? "bg-rose-600 text-white border-rose-600" : "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600"}`,
								children: tp === "debt" ? isAr ? "دين قديم / جديد (+)" : "Debt (+)" : isAr ? "دفعة خلاص (-)" : "Payment (-)"
							}, tp))
						}),
						customType === "debt" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditItemsEditor, {
							items: customItems,
							onChange: (nextItems) => {
								setCustomItems(nextItems);
								if (nextItems.length > 0) {
									const sum = nextItems.reduce((s, it) => s + it.total, 0);
									setCustomAmount(sum.toFixed(2));
								}
								setCustomEntryError(null);
							},
							products,
							currencySymbol,
							language
						}),
						customEntryError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-2.5 rounded-xl bg-rose-600 text-white text-xs font-black",
							children: customEntryError
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[11px] font-bold text-slate-500 mb-1",
								children: isAr ? `المبلغ (${currencySymbol})` : "Amount"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								step: "any",
								min: "0.01",
								required: true,
								readOnly: customType === "debt" && customItems.length > 0,
								value: customAmount,
								onChange: (e) => setCustomAmount(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[11px] font-bold text-slate-500 mb-1",
								children: isAr ? "التاريخ المخصص" : "Custom Date"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "datetime-local",
								required: true,
								value: customDate,
								onChange: (e) => setCustomDate(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-[11px] font-bold text-slate-500 mb-1",
							children: isAr ? "التفاصيل والملاحظة" : "Details / Notes"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: customNotes,
							onChange: (e) => setCustomNotes(e.target.value),
							placeholder: isAr ? "مثال: رصيد مرحّل من الدفتر الورقي" : "e.g., Prior paper ledger balance",
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-end gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowCustomEntryModal(false),
								className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: customType === "debt" && customItems.length > 0 && hasLossInItems(customItems),
								className: "px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة وإعادة بناء الرصيد" : "Add & Rebuild" })]
							})]
						})
					]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EditOrderModal, {
				order: editingOrder,
				isOpen: !!editingOrder,
				onClose: () => setEditingOrder(null),
				onSaved: (updated) => {
					setActionBanner({
						type: "edit",
						text: isAr ? `✅ تم تعديل الفاتورة ${updated.orderNumber} وإعادة حساب كناش الكريدي (${updated.grandTotal.toFixed(2)} ${currencySymbol})` : `✅ Invoice ${updated.orderNumber} updated & credit ledger synced`
					});
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "tabular-nums",
						children: isAr ? `معدل الالتزام العام للزبون "${customer.name}": ${stats.repaymentRate}%` : `Overall repayment health: ${stats.repaymentRate}%`
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `متصل مباشرة بنقطة البيع وفواتير الكاشير (${storeName})` : `Synced live with POS & Receipts (${storeName})` })]
			})
		]
	});
};
// src/components/customers/ExportCreditLedgerGmailModal.tsx
var ExportCreditLedgerGmailModal = ({ isOpen, onClose }) => {
	const { customers, creditTransactions, settings, currencySymbol, importDatabaseJson, language } = usePos();
	const isAr = language === "ar";
	const [scope, setScope] = (0, import_react.useState)("all");
	const [format, setFormat] = (0, import_react.useState)("both");
	const [recipientEmail, setRecipientEmail] = (0, import_react.useState)(settings.scheduledReportEmail || settings.email || "");
	const [emailSubject, setEmailSubject] = (0, import_react.useState)(isAr ? `كناش الكريدي وحسابات الزبناء - ${settings.storeName}` : `Credit Ledger Backup & Statement - ${settings.storeName}`);
	const [customNote, setCustomNote] = (0, import_react.useState)("");
	const [wsUser, setWsUser] = (0, import_react.useState)(null);
	const [needsAuth, setNeedsAuth] = (0, import_react.useState)(() => !getWorkspaceAccessToken());
	const [isLoggingIn, setIsLoggingIn] = (0, import_react.useState)(false);
	const [isGenerating, setIsGenerating] = (0, import_react.useState)(false);
	const [confirmSendOpen, setConfirmSendOpen] = (0, import_react.useState)(false);
	const [pendingRestoreJson, setPendingRestoreJson] = (0, import_react.useState)(null);
	const [feedback, setFeedback] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		if (!isOpen) return;
		setFeedback(null);
		setConfirmSendOpen(false);
		setPendingRestoreJson(null);
	}, [isOpen]);
	(0, import_react.useEffect)(() => {
		const unsub = initGoogleWorkspaceAuth((user) => {
			setWsUser(user);
			setNeedsAuth(false);
			if (!recipientEmail && user.email) setRecipientEmail(user.email);
		}, () => {
			setNeedsAuth(true);
		});
		return () => unsub();
	}, [recipientEmail]);
	const analytics = (0, import_react.useMemo)(() => computeCreditLedgerAnalytics(customers, creditTransactions, scope), [
		customers,
		creditTransactions,
		scope
	]);
	const buildAttachmentsAndBody = () => {
		const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
		const attachments = [];
		const filenames = [];
		if (format === "html" || format === "both") {
			const htmlContent = buildPortableCreditLedgerHtml({
				customers,
				creditTransactions,
				settings,
				currencySymbol,
				scope,
				note: customNote.trim() || void 0
			});
			const htmlFilename = `KadiPOS_CreditLedger_${stamp}.html`;
			attachments.push({
				filename: htmlFilename,
				mimeType: "text/html; charset=utf-8",
				contentBase64: utf8StringToBase64(htmlContent)
			});
			filenames.push(htmlFilename);
		}
		if (format === "json" || format === "both") {
			const jsonContent = buildPortableCreditLedgerJson({
				customers,
				creditTransactions,
				settings,
				currencySymbol,
				scope
			});
			const jsonFilename = `KadiPOS_CreditLedger_Data_${stamp}.json`;
			attachments.push({
				filename: jsonFilename,
				mimeType: "application/json; charset=utf-8",
				contentBase64: utf8StringToBase64(jsonContent)
			});
			filenames.push(jsonFilename);
		}
		return {
			attachments,
			emailHtml: buildCreditLedgerEmailSummaryHtml({
				customers,
				creditTransactions,
				settings,
				currencySymbol,
				scope,
				note: customNote.trim() || void 0
			}),
			filenames
		};
	};
	const handleDownloadFilesLocally = () => {
		if (analytics.scopedCustomers.length === 0) return;
		setIsGenerating(true);
		setFeedback(null);
		try {
			const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
			const saved = [];
			if (format === "html" || format === "both") {
				const htmlContent = buildPortableCreditLedgerHtml({
					customers,
					creditTransactions,
					settings,
					currencySymbol,
					scope,
					note: customNote.trim() || void 0
				});
				const name = `KadiPOS_CreditLedger_${stamp}.html`;
				triggerTextFileDownload(htmlContent, name, "text/html;charset=utf-8");
				saved.push(name);
			}
			if (format === "json" || format === "both") {
				const jsonContent = buildPortableCreditLedgerJson({
					customers,
					creditTransactions,
					settings,
					currencySymbol,
					scope
				});
				const name = `KadiPOS_CreditLedger_Data_${stamp}.json`;
				triggerTextFileDownload(jsonContent, name, "application/json;charset=utf-8");
				saved.push(name);
			}
			setFeedback({
				type: "success",
				text: isAr ? `✓ تم حفظ ملف كناش الكريدي بنجاح: ${saved.join(" + ")}` : `✓ Credit ledger saved: ${saved.join(" + ")}`
			});
		} catch (err) {
			setFeedback({
				type: "error",
				text: err instanceof Error ? err.message : "Failed to export credit ledger"
			});
		} finally {
			setIsGenerating(false);
		}
	};
	const handleGoogleSignIn = async () => {
		setIsLoggingIn(true);
		setFeedback(null);
		try {
			const { user, redirected } = await signInWithGoogleWorkspace();
			if (redirected || !user) {
				setFeedback({
					type: "success",
					text: isAr ? "جاري التحويل لصفحة تسجيل الدخول بـ Google..." : "Redirecting to Google Sign-In..."
				});
				return;
			}
			setWsUser(user);
			setNeedsAuth(false);
			if (!recipientEmail && user.email) setRecipientEmail(user.email);
			setFeedback({
				type: "success",
				text: isAr ? `تم الاتصال بحساب Gmail (${user.email || "متصل"}) بنجاح` : `Connected to Google (${user.email || "active"})`
			});
		} catch (err) {
			setFeedback({
				type: "error",
				text: err instanceof Error ? err.message : "Google Sign-In failed"
			});
		} finally {
			setIsLoggingIn(false);
		}
	};
	const handleConfirmedSendGmail = async () => {
		setConfirmSendOpen(false);
		if (!recipientEmail.trim()) return;
		setIsGenerating(true);
		setFeedback(null);
		try {
			const { attachments, emailHtml, filenames } = buildAttachmentsAndBody();
			await sendGmailMessageWithAttachment({
				to: recipientEmail.trim(),
				subject: emailSubject.trim() || `Kadi POS Credit Ledger (${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)})`,
				htmlBody: emailHtml,
				attachments
			});
			setFeedback({
				type: "success",
				text: isAr ? `✓ تم إرسال كناش الكريدي (${filenames.join("، ")}) إلى ${recipientEmail.trim()} عبر Gmail بنجاح!` : `✓ Credit ledger (${filenames.join(", ")}) sent via Gmail to ${recipientEmail.trim()}!`
			});
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Gmail send failed";
			if (msg === "AUTH_REQUIRED" || msg === "AUTH_EXPIRED") {
				setNeedsAuth(true);
				setFeedback({
					type: "error",
					text: isAr ? "انتهت جلسة Gmail المؤقتة. اضغط Sign in with Google مجدداً للمتابعة." : "Google session expired. Please sign in again."
				});
			} else setFeedback({
				type: "error",
				text: msg
			});
		} finally {
			setIsGenerating(false);
		}
	};
	const handleSelectLedgerJson = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			try {
				const raw = String(reader.result || "{}");
				const parsed = JSON.parse(raw);
				if (!Array.isArray(parsed.customers)) throw new Error(isAr ? "ملف كناش الكريدي غير صالح (لا يحتوي على بيانات الزبناء)" : "Invalid ledger JSON");
				setPendingRestoreJson({
					raw,
					customersCount: parsed.customers.length,
					txCount: Array.isArray(parsed.creditTransactions) ? parsed.creditTransactions.length : 0,
					filename: file.name
				});
			} catch (err) {
				setFeedback({
					type: "error",
					text: err instanceof Error ? err.message : "Invalid JSON file"
				});
			}
		};
		reader.readAsText(file);
		e.target.value = "";
	};
	const confirmRestoreLedgerJson = () => {
		if (!pendingRestoreJson) return;
		if (importDatabaseJson(pendingRestoreJson.raw)) setFeedback({
			type: "success",
			text: isAr ? `✓ تم استيراد كناش الكريدي (${pendingRestoreJson.customersCount} زبون و ${pendingRestoreJson.txCount} حركة) بنجاح!` : `✓ Restored ${pendingRestoreJson.customersCount} customers and ${pendingRestoreJson.txCount} transactions!`
		});
		else setFeedback({
			type: "error",
			text: isAr ? "تعذر استيراد ملف كناش الكريدي" : "Failed to restore ledger JSON"
		});
		setPendingRestoreJson(null);
	};
	if (!isOpen) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "w-full max-w-xl max-h-[90vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-6 py-4 bg-gradient-to-r from-amber-700 via-slate-900 to-rose-800 text-white flex items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-4 h-4 text-amber-300" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-sm font-black",
							children: isAr ? "حفظ وتصدير كناش الكريدي إلى ملف و Gmail" : "Export Credit Ledger to File & Gmail"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-amber-200",
							children: isAr ? `${analytics.scopedCustomers.length} زبون · ${analytics.scopedTransactions.length} حركة · الباقي: ${analytics.totalOutstandingDebt.toFixed(2)} ${currencySymbol}` : `${analytics.scopedCustomers.length} customers · ${analytics.scopedTransactions.length} transactions`
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "p-1.5 text-slate-300 hover:text-white rounded-lg",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex-1 overflow-y-auto p-5 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-3 gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-center",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-bold text-amber-700 dark:text-amber-300",
										children: isAr ? "الكريدي المعلق" : "Outstanding"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-sm font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5",
										children: [
											analytics.totalOutstandingDebt.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-center",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-bold text-emerald-700 dark:text-emerald-300",
										children: isAr ? `المحصّل (${analytics.collectionRatePct}%)` : "Collected"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5",
										children: [
											analytics.totalPaymentsReceived.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-bold text-slate-600 dark:text-slate-400",
										children: isAr ? "عدد الحركات" : "Transactions"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-sm font-black text-slate-900 dark:text-white tabular-nums mt-0.5",
										children: analytics.scopedTransactions.length
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-black text-slate-700 dark:text-slate-300",
									children: isAr ? "نطاق الكناش:" : "Ledger Scope:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setScope("all"),
										className: `flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold border transition-colors ${scope === "all" ? "bg-amber-600 text-white border-amber-600" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
										children: isAr ? `الكل (${customers.length})` : `All (${customers.length})`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setScope("debtors"),
										className: `flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold border transition-colors ${scope === "debtors" ? "bg-amber-600 text-white border-amber-600" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
										children: isAr ? `المدينين فقط (${customers.filter((c) => c.balance > 0).length})` : "Debtors Only"
									})]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-black text-slate-700 dark:text-slate-300",
									children: isAr ? "صيغة الملف المرفق:" : "File Format:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex gap-1.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setFormat("both"),
											className: `flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold border ${format === "both" ? "bg-slate-900 dark:bg-amber-600 text-white border-slate-900" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
											children: "HTML + JSON"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setFormat("html"),
											className: `py-1.5 px-2.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 ${format === "html" ? "bg-slate-900 dark:bg-amber-600 text-white border-slate-900" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileCode2, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "HTML" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setFormat("json"),
											className: `py-1.5 px-2.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 ${format === "json" ? "bg-slate-900 dark:bg-amber-600 text-white border-slate-900" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileJson, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "JSON" })]
										})
									]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: isGenerating || analytics.scopedCustomers.length === 0,
								onClick: handleDownloadFilesLocally,
								className: "flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50",
								children: [isGenerating ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ كناش الكريدي في ملف" : "Download Ledger File" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "py-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-3.5 h-3.5 text-amber-600" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استيراد JSON للكناش" : "Restore JSON" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "file",
										accept: ".json,application/json",
										onChange: handleSelectLedgerJson,
										className: "hidden"
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-black text-rose-900 dark:text-rose-200 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-4 h-4 text-rose-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال كناش الكريدي مباشرة إلى Gmail" : "Send Credit Ledger to Gmail" })]
								}), wsUser?.email && !needsAuth && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300",
									children: ["✓ ", wsUser.email]
								})]
							}), needsAuth ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] font-bold text-slate-600 dark:text-slate-300",
									children: isAr ? "سجّل الدخول بحساب Google لإرسال ملف كناش الكريدي مباشرة إلى بريدك في Gmail:" : "Sign in with Google to attach and send the credit ledger via Gmail:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: handleGoogleSignIn,
									disabled: isLoggingIn,
									className: "gsi-material-button inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-xs font-bold shadow-2xs hover:bg-slate-50",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "gsi-material-button-content-wrapper flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "gsi-material-button-icon w-4 h-4 shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
												version: "1.1",
												xmlns: "http://www.w3.org/2000/svg",
												viewBox: "0 0 48 48",
												style: {
													display: "block",
													width: "100%",
													height: "100%"
												},
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
														fill: "#EA4335",
														d: "M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
														fill: "#4285F4",
														d: "M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
														fill: "#FBBC05",
														d: "M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
														fill: "#34A853",
														d: "M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
													})
												]
											})
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "gsi-material-button-contents",
											children: isLoggingIn ? isAr ? "جاري الربط..." : "Connecting..." : "Sign in with Google"
										})]
									})
								})]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
											children: isAr ? "البريد الإلكتروني (Gmail المستلم)" : "Recipient Gmail"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "email",
											value: recipientEmail,
											onChange: (e) => setRecipientEmail(e.target.value),
											placeholder: "name@gmail.com",
											dir: "ltr",
											className: "w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
											children: isAr ? "عنوان الرسالة" : "Email Subject"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: emailSubject,
											onChange: (e) => setEmailSubject(e.target.value),
											className: "w-full px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
										children: isAr ? "ملاحظة مرفقة (اختياري)" : "Optional Note"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: customNote,
										onChange: (e) => setCustomNote(e.target.value),
										placeholder: isAr ? "مثال: نسخة احتياطية لكناش الكريدي نهاية الأسبوع..." : "e.g. Weekly credit ledger...",
										className: "w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: isGenerating || !recipientEmail.trim() || analytics.scopedCustomers.length === 0,
										onClick: () => setConfirmSendOpen(true),
										className: "w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 transition-colors",
										children: [isGenerating ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `إرسال كناش الكريدي (${analytics.scopedCustomers.length} زبون) إلى Gmail` : `Send Credit Ledger (${analytics.scopedCustomers.length} customers) to Gmail` })]
									})
								]
							})]
						}),
						feedback && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-3 rounded-2xl text-xs font-bold flex items-center gap-2 border ${feedback.type === "success" ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300"}`,
							children: [feedback.type === "success" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: feedback.text })]
						})
					]
				})]
			}),
			confirmSendOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "p-2 rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
									className: "font-black text-sm text-slate-900 dark:text-white",
									children: isAr ? "تأكيد إرسال كناش الكريدي عبر Gmail" : "Confirm Credit Ledger Gmail Send"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setConfirmSendOpen(false),
								className: "p-1 text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs leading-relaxed text-slate-600 dark:text-slate-300",
							children: isAr ? `سيتم إرسال بريد إلكتروني عبر حسابك في Gmail إلى "${recipientEmail.trim()}" مرفقاً بملف كناش الكريدي (${analytics.scopedCustomers.length} زبون، ${analytics.scopedTransactions.length} حركة، بإجمالي دين معلق ${analytics.totalOutstandingDebt.toFixed(2)} ${currencySymbol}) بصيغة ${format.toUpperCase()}.` : `An email will be sent via Gmail to "${recipientEmail.trim()}" with ${analytics.scopedCustomers.length} customers and ${analytics.scopedTransactions.length} credit transactions (${format.toUpperCase()}).`
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-end gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setConfirmSendOpen(false),
								className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void handleConfirmedSendGmail(),
								className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black",
								children: isAr ? "تأكيد الإرسال الآن" : "Confirm & Send"
							})]
						})
					]
				})
			}),
			pendingRestoreJson && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "p-2 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
									className: "font-black text-sm text-slate-900 dark:text-white",
									children: isAr ? "تأكيد استيراد كناش الكريدي" : "Confirm Restore Credit Ledger"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setPendingRestoreJson(null),
								className: "p-1 text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs leading-relaxed text-slate-600 dark:text-slate-300",
							children: isAr ? `سيتم استبدال بيانات كناش الكريدي الحالية بمحتويات الملف "${pendingRestoreJson.filename}" (${pendingRestoreJson.customersCount} زبون و ${pendingRestoreJson.txCount} حركة).` : `Current credit ledger data will be replaced with "${pendingRestoreJson.filename}" (${pendingRestoreJson.customersCount} customers, ${pendingRestoreJson.txCount} transactions).`
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-end gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setPendingRestoreJson(null),
								className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: confirmRestoreLedgerJson,
								className: "px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black",
								children: isAr ? "تأكيد الاستيراد" : "Confirm Restore"
							})]
						})
					]
				})
			})
		]
	});
};
// src/components/customers/CustomersView.tsx
var CUSTOMERS_PAGE_SIZE = 40;
var CustomersView = () => {
	const { customers, addCustomer, updateCustomer, deleteCustomer, creditTransactions, addCreditDebt, settleCustomerCredit, updateCreditTransaction, deleteCreditTransaction, addCustomCreditEntry, rebuildCustomerCreditLedger, currencySymbol, language, settings, orders, products, isOnline, verifyManagerPin, verifyMahalPin } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const [activeTab, setActiveTab] = (0, import_react.useState)("ledger");
	const [selectedCustomerPageId, setSelectedCustomerPageId] = (0, import_react.useState)(null);
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [statusFilter, setStatusFilter] = (0, import_react.useState)("all");
	const [sortBy, setSortBy] = (0, import_react.useState)("debt_desc");
	const [viewMode, setViewMode] = (0, import_react.useState)("cards");
	const [showAddCustomerModal, setShowAddCustomerModal] = (0, import_react.useState)(false);
	const [showDebtorsDetailsModal, setShowDebtorsDetailsModal] = (0, import_react.useState)(false);
	const [debtorsModalSearch, setDebtorsModalSearch] = (0, import_react.useState)("");
	const [showCreatePaymentModal, setShowCreatePaymentModal] = (0, import_react.useState)(false);
	const [settleModalCustomer, setSettleModalCustomer] = (0, import_react.useState)(null);
	const [addDebtModalCustomer, setAddDebtModalCustomer] = (0, import_react.useState)(null);
	const [statementCustomer, setStatementCustomer] = (0, import_react.useState)(null);
	const [debtInvoiceCustomer, setDebtInvoiceCustomer] = (0, import_react.useState)(null);
	const [selectedCreditOrder, setSelectedCreditOrder] = (0, import_react.useState)(null);
	const [whatsappReminderCustomer, setWhatsappReminderCustomer] = (0, import_react.useState)(null);
	const [showBulkReminderModal, setShowBulkReminderModal] = (0, import_react.useState)(false);
	const [showCreditGmailModal, setShowCreditGmailModal] = (0, import_react.useState)(false);
	const [creditLimitModalCustomer, setCreditLimitModalCustomer] = (0, import_react.useState)(null);
	const [draftCreditLimit, setDraftCreditLimit] = (0, import_react.useState)("");
	const [deletingCustomer, setDeletingCustomer] = (0, import_react.useState)(null);
	const [isDeleteCustomerUnlocked, setIsDeleteCustomerUnlocked] = (0, import_react.useState)(false);
	const [deleteCustomerPinInput, setDeleteCustomerPinInput] = (0, import_react.useState)("");
	const [deleteCustomerPinError, setDeleteCustomerPinError] = (0, import_react.useState)(null);
	const openProtectedDeleteModal = (cust) => {
		setDeletingCustomer(cust);
		setIsDeleteCustomerUnlocked(false);
		setDeleteCustomerPinInput("");
		setDeleteCustomerPinError(null);
	};
	const [newName, setNewName] = (0, import_react.useState)("");
	const [newPhone, setNewPhone] = (0, import_react.useState)("");
	const [newEmail, setNewEmail] = (0, import_react.useState)("");
	const [newInitialBalance, setNewInitialBalance] = (0, import_react.useState)(0);
	const [newCreditLimit, setNewCreditLimit] = (0, import_react.useState)("");
	const [newNotes, setNewNotes] = (0, import_react.useState)("");
	const [settleAmount, setSettleAmount] = (0, import_react.useState)(0);
	const [settleNotes, setSettleNotes] = (0, import_react.useState)("");
	const [paymentToast, setPaymentToast] = (0, import_react.useState)(null);
	const [newDebtAmount, setNewDebtAmount] = (0, import_react.useState)(0);
	const [newDebtNotes, setNewDebtNotes] = (0, import_react.useState)("");
	const [newDebtItems, setNewDebtItems] = (0, import_react.useState)([]);
	const [newDebtError, setNewDebtError] = (0, import_react.useState)(null);
	const [customWhatsAppMsg, setCustomWhatsAppMsg] = (0, import_react.useState)("");
	const [copiedToast, setCopiedToast] = (0, import_react.useState)(false);
	const customerStatsMap = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		for (const c of customers) {
			const txs = creditTransactions.filter((tx) => tx.customerId === c.id).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
			const totalDebtTaken = txs.filter((tx) => tx.type === "debt").reduce((s, tx) => s + tx.amount, 0);
			const totalPaid = txs.filter((tx) => tx.type === "payment").reduce((s, tx) => s + tx.amount, 0);
			const baseDebt = Math.max(totalDebtTaken, c.balance + totalPaid);
			const repaymentRate = baseDebt > 0 ? Math.min(100, Math.round(totalPaid / baseDebt * 100)) : 100;
			const isOverLimit = Boolean(c.creditLimit && c.creditLimit > 0 && c.balance > c.creditLimit);
			const limitUsagePct = c.creditLimit && c.creditLimit > 0 ? Math.round(c.balance / c.creditLimit * 100) : 0;
			const refIso = txs[0]?.date || c.createdAt;
			const daysInactive = refIso ? Math.max(0, Math.floor((Date.now() - new Date(refIso).getTime()) / 864e5)) : 0;
			const isOverdue = c.balance > 0 && daysInactive >= 15;
			map.set(c.id, {
				latestTxDate: txs[0]?.date,
				daysInactive,
				isOverdue,
				txCount: txs.length,
				totalDebtTaken,
				totalPaid,
				repaymentRate,
				isOverLimit,
				limitUsagePct
			});
		}
		return map;
	}, [customers, creditTransactions]);
	const filteredCustomers = (0, import_react.useMemo)(() => {
		const query = searchQuery.trim().toLowerCase();
		const cleanDigits = query.replace(/[^\d+]/g, "");
		return [...customers.filter((c) => {
			const matchesName = c.name.toLowerCase().includes(query);
			const matchesPhone = cleanDigits ? c.phone.replace(/[^\d+]/g, "").includes(cleanDigits) : c.phone.toLowerCase().includes(query);
			const matchesNotes = c.notes ? c.notes.toLowerCase().includes(query) : false;
			const matchesEmail = c.email ? c.email.toLowerCase().includes(query) : false;
			const matchesSearch = !query || matchesName || matchesPhone || matchesNotes || matchesEmail;
			let matchesStatus = true;
			if (statusFilter === "debtors") matchesStatus = c.balance > 0;
			else if (statusFilter === "overdue") matchesStatus = Boolean(customerStatsMap.get(c.id)?.isOverdue);
			else if (statusFilter === "over_limit") matchesStatus = Boolean(c.creditLimit && c.creditLimit > 0 && c.balance > c.creditLimit);
			else if (statusFilter === "settled") matchesStatus = c.balance <= 0;
			return matchesSearch && matchesStatus;
		})].sort((a, b) => {
			if (activeTab === "loyalty") return b.totalSpent - a.totalSpent || b.points - a.points;
			if (sortBy === "overdue") {
				const aDays = a.balance > 0 ? customerStatsMap.get(a.id)?.daysInactive ?? 0 : -1;
				return (b.balance > 0 ? customerStatsMap.get(b.id)?.daysInactive ?? 0 : -1) - aDays || b.balance - a.balance;
			}
			if (sortBy === "over_limit") {
				const aOver = a.creditLimit && a.balance > a.creditLimit ? 1 : 0;
				return (b.creditLimit && b.balance > b.creditLimit ? 1 : 0) - aOver || b.balance - a.balance;
			}
			if (sortBy === "recent") {
				const aTime = customerStatsMap.get(a.id)?.latestTxDate ? new Date(customerStatsMap.get(a.id).latestTxDate).getTime() : 0;
				return (customerStatsMap.get(b.id)?.latestTxDate ? new Date(customerStatsMap.get(b.id).latestTxDate).getTime() : 0) - aTime || b.balance - a.balance;
			}
			if (sortBy === "name") return a.name.localeCompare(b.name, isAr ? "ar" : "en");
			return b.balance - a.balance || a.name.localeCompare(b.name, isAr ? "ar" : "en");
		});
	}, [
		customers,
		searchQuery,
		statusFilter,
		sortBy,
		activeTab,
		customerStatsMap,
		isAr
	]);
	const [visibleCustomersLimit, setVisibleCustomersLimit] = (0, import_react.useState)(CUSTOMERS_PAGE_SIZE);
	const loadMoreCustomersRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		setVisibleCustomersLimit(CUSTOMERS_PAGE_SIZE);
	}, [
		searchQuery,
		statusFilter,
		sortBy,
		activeTab,
		viewMode
	]);
	const visibleCustomers = (0, import_react.useMemo)(() => filteredCustomers.slice(0, visibleCustomersLimit), [filteredCustomers, visibleCustomersLimit]);
	(0, import_react.useEffect)(() => {
		const sentinel = loadMoreCustomersRef.current;
		if (!sentinel || visibleCustomersLimit >= filteredCustomers.length) return;
		if (typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) setVisibleCustomersLimit((prev) => Math.min(filteredCustomers.length, prev + CUSTOMERS_PAGE_SIZE));
		}, { rootMargin: "240px" });
		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [
		visibleCustomersLimit,
		filteredCustomers.length,
		viewMode
	]);
	const metrics = (0, import_react.useMemo)(() => {
		const totalDebt = customers.reduce((sum, c) => sum + (c.balance > 0 ? c.balance : 0), 0);
		const debtorsCount = customers.filter((c) => c.balance > 0).length;
		const overdueCount = customers.filter((c) => customerStatsMap.get(c.id)?.isOverdue).length;
		const overLimitCount = customers.filter((c) => c.creditLimit && c.creditLimit > 0 && c.balance > c.creditLimit).length;
		const settledCount = customers.filter((c) => c.balance <= 0).length;
		const totalPaymentsReceived = creditTransactions.filter((t) => t.type === "payment").reduce((sum, t) => sum + t.amount, 0);
		const collectionDenominator = totalDebt + totalPaymentsReceived;
		return {
			totalDebt,
			debtorsCount,
			overdueCount,
			overLimitCount,
			settledCount,
			totalPaymentsReceived,
			collectionRatePct: collectionDenominator > 0 ? Math.round(totalPaymentsReceived / collectionDenominator * 100) : 100,
			lastTransaction: creditTransactions[0] || null
		};
	}, [
		customers,
		creditTransactions,
		customerStatsMap
	]);
	const selectedPageCustomer = (0, import_react.useMemo)(() => {
		if (!selectedCustomerPageId) return null;
		return customers.find((c) => c.id === selectedCustomerPageId) || null;
	}, [customers, selectedCustomerPageId]);
	const selectedPageTransactions = (0, import_react.useMemo)(() => {
		if (!selectedPageCustomer) return [];
		return creditTransactions.filter((tx) => tx.customerId === selectedPageCustomer.id);
	}, [selectedPageCustomer, creditTransactions]);
	const selectedPageOrders = (0, import_react.useMemo)(() => {
		if (!selectedPageCustomer) return [];
		return orders.filter((o) => o.status === "completed" && (o.customerId === selectedPageCustomer.id || o.customerName && o.customerName === selectedPageCustomer.name));
	}, [selectedPageCustomer, orders]);
	const formatLastActivity = (isoDate) => {
		if (!isoDate) return isAr ? "بدون حركات" : "No activity";
		const days = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 864e5));
		if (days === 0) return isAr ? "اليوم" : "Today";
		if (days === 1) return isAr ? "أمس" : "Yesterday";
		return isAr ? `منذ ${days} يوم` : `${days}d ago`;
	};
	const debtorsList = (0, import_react.useMemo)(() => {
		return customers.filter((c) => c.balance > 0).sort((a, b) => b.balance - a.balance);
	}, [customers]);
	const filteredDebtorsInModal = (0, import_react.useMemo)(() => {
		const q = debtorsModalSearch.trim().toLowerCase();
		const digits = q.replace(/[^\d+]/g, "");
		if (!q) return debtorsList;
		return debtorsList.filter((c) => {
			const mName = c.name.toLowerCase().includes(q);
			const mPhone = digits ? c.phone.replace(/[^\d+]/g, "").includes(digits) : c.phone.toLowerCase().includes(q);
			const mNotes = c.notes ? c.notes.toLowerCase().includes(q) : false;
			return mName || mPhone || mNotes;
		});
	}, [debtorsList, debtorsModalSearch]);
	const openCreatePaymentModal = (customer) => {
		const target = customer || debtorsList[0] || null;
		setSettleModalCustomer(target);
		setSettleAmount(target ? target.balance : 0);
		setSettleNotes("");
		setShowCreatePaymentModal(true);
	};
	const handleAddCustomerSubmit = (e) => {
		e.preventDefault();
		if (!newName.trim() || !newPhone.trim()) return;
		addCustomer({
			name: newName.trim(),
			phone: newPhone.trim(),
			email: newEmail.trim() || void 0,
			balance: newInitialBalance > 0 ? newInitialBalance : 0,
			creditLimit: parseFloat(newCreditLimit) > 0 ? parseFloat(newCreditLimit) : void 0,
			notes: newNotes.trim() || void 0
		});
		setNewName("");
		setNewPhone("");
		setNewEmail("");
		setNewInitialBalance(0);
		setNewCreditLimit("");
		setNewNotes("");
		setShowAddCustomerModal(false);
	};
	const handleSettleSubmit = (e) => {
		e.preventDefault();
		if (!settleModalCustomer || settleAmount <= 0) return;
		const paidAmount = Math.min(settleAmount, settleModalCustomer.balance);
		if (settleCustomerCredit(settleModalCustomer.id, paidAmount, settleNotes.trim() || void 0).success) {
			const remaining = Math.max(0, Number((settleModalCustomer.balance - paidAmount).toFixed(2)));
			const offlineSuffix = !isOnline ? isAr ? " (محفوظ محلياً أوفلاين وسيتزامن تلقائياً)" : " (saved offline locally)" : "";
			setPaymentToast(isAr ? `تم تسجيل دفع الدين (${paidAmount.toFixed(2)} ${currencySymbol}) للزبون "${settleModalCustomer.name}" — المتبقي: ${remaining.toFixed(2)} ${currencySymbol}${offlineSuffix}` : `Debt payment (${paidAmount.toFixed(2)} ${currencySymbol}) recorded for "${settleModalCustomer.name}"${offlineSuffix}`);
			setTimeout(() => setPaymentToast(null), 4e3);
		}
		setShowCreatePaymentModal(false);
		setSettleModalCustomer(null);
		setSettleAmount(0);
		setSettleNotes("");
	};
	const handleAddDebtSubmit = (e) => {
		e.preventDefault();
		setNewDebtError(null);
		if (!addDebtModalCustomer) return;
		if (newDebtItems.some((it) => {
			const p = products.find((prod) => prod.id === it.productId);
			const cost = typeof it.costPrice === "number" && it.costPrice > 0 ? it.costPrice : p?.costPrice ?? 0;
			return isPriceBelowCost(it.price, cost);
		})) {
			setNewDebtError(LOSS_SALE_ERROR_MSG);
			return;
		}
		const itemsSum = Number(newDebtItems.reduce((s, it) => s + it.total, 0).toFixed(2));
		const effectiveAmount = newDebtItems.length > 0 ? itemsSum : newDebtAmount;
		if (effectiveAmount <= 0) return;
		const autoNotes = newDebtItems.length > 0 ? newDebtItems.map((it) => `${it.productName} ×${it.quantity}`).join(" + ") : void 0;
		const finalNotes = newDebtNotes.trim() || autoNotes;
		const res = addCreditDebt(addDebtModalCustomer.id, effectiveAmount, finalNotes, void 0, newDebtItems.length > 0 ? newDebtItems : void 0);
		if (!res.success) {
			setNewDebtError(res.message || "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE");
			return;
		}
		const offlineSuffix = !isOnline ? isAr ? " (محفوظ محلياً أوفلاين)" : " (saved offline)" : "";
		setPaymentToast(isAr ? `تم تقييد كريدي جديد (${effectiveAmount.toFixed(2)} ${currencySymbol}) على "${addDebtModalCustomer.name}"${offlineSuffix}` : `Added ${effectiveAmount.toFixed(2)} ${currencySymbol} credit for "${addDebtModalCustomer.name}"${offlineSuffix}`);
		setTimeout(() => setPaymentToast(null), 4e3);
		setAddDebtModalCustomer(null);
		setNewDebtAmount(0);
		setNewDebtNotes("");
		setNewDebtItems([]);
		setNewDebtError(null);
	};
	const openWhatsAppModal = (c) => {
		setWhatsappReminderCustomer(c);
		const store = settings.storeName || (isAr ? "البقالة" : "Store");
		const msg = isAr ? `السلام عليكم ورحمة الله وبركاته أخي/أختي ${c.name} المحترم(ة)،\n\nتذكير ودي من "${store}":\nنود إعلامكم بأن الرصيد المتبقي بذمتكم في كناش الكريدي هو: ${c.balance.toFixed(2)} ${currencySymbol}.\n\nنشكركم جزيلاً على ثقتكم وحسن تعاملكم، ومرحباً بكم في أي وقت!` : `Bonjour ${c.name},\nRappel amical de "${store}": le solde restant sur votre compte crédit est de ${c.balance.toFixed(2)} ${currencySymbol}. Merci de votre confiance!`;
		setCustomWhatsAppMsg(msg);
	};
	const buildCustomerWhatsAppHref = (phone, text) => {
		let cleanPhone = phone.replace(/[^\d]/g, "");
		if (cleanPhone.startsWith("0") && cleanPhone.length === 10) cleanPhone = "212" + cleanPhone.slice(1);
		return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
	};
	const buildPoliteDebtMessage = (c) => {
		const store = settings.storeName || (isAr ? "البقالة" : "Store");
		const overLimit = c.creditLimit && c.creditLimit > 0 && c.balance > c.creditLimit;
		return isAr ? `السلام عليكم ورحمة الله وبركاته أخي/أختي ${c.name} المحترم(ة)،\n\nتذكير ودي من "${store}":\nنود إعلامكم بأن الرصيد المتبقي بذمتكم في كناش الكريدي هو: ${c.balance.toFixed(2)} ${currencySymbol}${overLimit ? ` (وقد تجاوز السقف المحدد ${c.creditLimit?.toFixed(2)} ${currencySymbol})` : ""}.\n\nنشكركم جزيلاً على ثقتكم وحسن تعاملكم، ومرحباً بكم في أي وقت!` : `Bonjour ${c.name},\nRappel amical de "${store}": le solde restant sur votre compte crédit est de ${c.balance.toFixed(2)} ${currencySymbol}. Merci de votre confiance!`;
	};
	const handleCopyWhatsApp = () => {
		navigator.clipboard.writeText(customWhatsAppMsg);
		setCopiedToast(true);
		setTimeout(() => setCopiedToast(false), 2e3);
	};
	const selectedCustomerTransactions = (0, import_react.useMemo)(() => {
		if (!statementCustomer) return [];
		return creditTransactions.filter((tx) => tx.customerId === statementCustomer.id);
	}, [statementCustomer, creditTransactions]);
	const selectedCustomerCreditOrders = (0, import_react.useMemo)(() => {
		if (!statementCustomer) return [];
		return orders.filter((o) => o.status === "completed" && (o.customerId === statementCustomer.id || o.customerName && o.customerName === statementCustomer.name));
	}, [statementCustomer, orders]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-slate-950",
		children: [
			selectedPageCustomer ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CustomerCreditPage, {
				customer: selectedPageCustomer,
				allCustomers: customers,
				transactions: selectedPageTransactions,
				customerOrders: selectedPageOrders,
				products,
				currencySymbol,
				language,
				storeName: settings.storeName || (isAr ? "البقالة" : "Store"),
				onBack: () => setSelectedCustomerPageId(null),
				onSelectCustomer: (id) => setSelectedCustomerPageId(id),
				onAddDebt: (amount, notes, items) => addCreditDebt(selectedPageCustomer.id, amount, notes, void 0, items),
				onSettleDebt: (amount, notes) => settleCustomerCredit(selectedPageCustomer.id, amount, notes),
				onUpdateCustomer: (updates) => updateCustomer(selectedPageCustomer.id, updates),
				onDeleteCustomer: () => openProtectedDeleteModal(selectedPageCustomer),
				onOpenDebtInvoice: () => setDebtInvoiceCustomer(selectedPageCustomer),
				onOpenOrderReceipt: (order) => setSelectedCreditOrder(order),
				onOpenWhatsAppReminder: () => openWhatsAppModal(selectedPageCustomer),
				onUpdateTransaction: updateCreditTransaction,
				onDeleteTransaction: deleteCreditTransaction,
				onAddCustomEntry: (entry) => addCustomCreditEntry(selectedPageCustomer.id, entry),
				onRebuildLedger: () => rebuildCustomerCreditLedger(selectedPageCustomer.id)
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 flex flex-col h-full overflow-hidden p-4 sm:p-6",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-4 mb-5 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-5 h-5" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-normal leading-snug",
								children: isAr ? "كناش الكريدي والعملاء" : "Credit Ledger & Customers"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed",
								children: isAr ? "إدارة ديون الزبناء، تقييد الكريدي، تسديد الدفعات، والبحث السريع بالاسم أو الهاتف" : "Manage customer credit debts, record payments, and search by name or phone"
							})] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center p-1 bg-slate-200/80 dark:bg-slate-800 rounded-xl",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActiveTab("ledger"),
										className: `min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${activeTab === "ledger" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-3.5 h-3.5 text-amber-600 dark:text-amber-400" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "كناش الكريدي" : "Credit Ledger" }),
											metrics.debtorsCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-1.5 py-0.5 rounded-md text-xs bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold tabular-nums",
												children: metrics.debtorsCount
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActiveTab("loyalty"),
										className: `min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${activeTab === "loyalty" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "العملاء والولاء" : "Loyalty & All" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-xs text-slate-500 dark:text-slate-400 tabular-nums",
												children: [
													"(",
													customers.length,
													")"
												]
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowCreditGmailModal(true),
									disabled: customers.length === 0,
									className: "min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5",
									title: isAr ? "حفظ كناش الكريدي في ملف وإرساله إلى Gmail" : "Export Credit Ledger to File & Gmail",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-4 h-4 text-rose-600 dark:text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير Gmail" : "Ledger ➔ Gmail" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowBulkReminderModal(true),
									disabled: debtorsList.length === 0,
									className: "min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5",
									title: isAr ? "إرسال تذكير واتساب لأصحاب الديون والسقف المتجاوز" : "WhatsApp Reminders",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "tabular-nums",
										children: isAr ? `واتساب (${debtorsList.length})` : `WA Remind (${debtorsList.length})`
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => openCreatePaymentModal(),
									disabled: debtorsList.length === 0,
									className: "min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white transition-all shadow-xs flex items-center gap-1.5 active:scale-95",
									title: isAr ? "إنشاء وتسجيل دفع الدين لأي زبون" : "Create Debt Payment",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DollarSign, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل دفع الدين" : "+ Debt Payment" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowAddCustomerModal(true),
									className: "min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 transition-all shadow-xs flex items-center gap-1.5 active:scale-95",
									title: isAr ? "إضافة زبون جديد في الكناش" : "Add new customer",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة زبون" : "+ Add Customer" })]
								})
							]
						})]
					}),
					paymentToast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mb-4 px-4 py-3 rounded-2xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 shadow-sm shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: paymentToast })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setPaymentToast(null),
							className: "text-white/80 hover:text-white p-1",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4 shrink-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-semibold text-slate-600 dark:text-slate-300",
											children: isAr ? "إجمالي الكريدي المعلق" : "Total Outstanding Debt"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4" })
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xl sm:text-2xl font-extrabold text-amber-700 dark:text-amber-400 mt-1.5 tabular-nums",
										children: [
											metrics.totalDebt.toFixed(2),
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-bold text-amber-700/80 dark:text-amber-400/80",
												children: currencySymbol
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs text-slate-600 dark:text-slate-400 mt-1.5 flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "tabular-nums",
											children: isAr ? `في ذمة ${metrics.debtorsCount} زبون` : `${metrics.debtorsCount} debtors`
										}), metrics.overLimitCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setStatusFilter("over_limit"),
											className: "px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold tabular-nums hover:bg-rose-100",
											children: isAr ? `${metrics.overLimitCount} تجاوز السقف` : `${metrics.overLimitCount} over`
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									setStatusFilter("debtors");
									setShowDebtorsDetailsModal(true);
								},
								className: `text-start p-4 rounded-2xl border transition-all cursor-pointer shadow-2xs ${statusFilter === "debtors" ? "bg-rose-50/60 dark:bg-rose-950/30 border-rose-400 ring-2 ring-rose-500/20" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700"}`,
								title: isAr ? "اضغط لعرض تفاصيل الزبناء اللي عليهم الدين وإنشاء دفع الدين" : "Click to view debtor details & create payment",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-semibold text-slate-600 dark:text-slate-300",
											children: isAr ? "الزبناء المدينون" : "Debtors"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { className: "w-4 h-4" })
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-baseline gap-2 mt-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xl sm:text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums",
											children: metrics.debtorsCount
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums",
											children: [
												"(",
												metrics.totalDebt.toFixed(0),
												" ",
												currencySymbol,
												")"
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-semibold text-rose-700 dark:text-rose-400 mt-1.5",
										children: isAr ? "عرض القائمة وتسجيل الدفع ←" : "View list & record payment →"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setStatusFilter(statusFilter === "settled" ? "all" : "settled"),
								className: `text-start p-4 rounded-2xl border transition-all cursor-pointer shadow-2xs ${statusFilter === "settled" ? "bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-400 ring-2 ring-emerald-500/20" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700"}`,
								title: isAr ? "انقر لتصفية الزبناء الخالصين" : "Click to filter settled customers",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-semibold text-slate-600 dark:text-slate-300",
											children: isAr ? "الزبناء الخالصون" : "Settled Customers"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" })
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xl sm:text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1.5 tabular-nums",
										children: metrics.settledCount
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs text-slate-500 dark:text-slate-400 mt-1.5",
										children: isAr ? "حسابهم خالص (0.00 د.م)" : "Zero debt balance"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-semibold text-slate-600 dark:text-slate-300",
											children: isAr ? "التحصيل ونسبة الاستخلاص" : "Collected & Rate"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4" })
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-baseline justify-between gap-2 mt-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums",
											children: [
												metrics.totalPaymentsReceived.toFixed(0),
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-bold text-slate-500 dark:text-slate-400",
													children: currencySymbol
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold font-mono tabular-nums",
											children: [metrics.collectionRatePct, "%"]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2.5",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-full bg-emerald-600 transition-all",
											style: { width: `${metrics.collectionRatePct}%` }
										})
									})
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200 dark:border-slate-800 shadow-2xs mb-4 shrink-0 flex flex-wrap items-center justify-between gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1 min-w-[230px]",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: searchQuery,
										onChange: (e) => setSearchQuery(e.target.value),
										placeholder: isAr ? "ابحث بالاسم، رقم الهاتف، أو الملاحظات..." : "Search ledger by name, phone, or notes...",
										className: "w-full py-2.5 ps-10 pe-10 text-xs sm:text-sm font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden focus:border-emerald-500 text-slate-900 dark:text-white transition-colors"
									}),
									searchQuery && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setSearchQuery(""),
										className: "absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-300 dark:hover:text-white bg-slate-200 dark:bg-slate-700 rounded-full w-5 h-5 flex items-center justify-center transition-colors",
										children: "×"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0",
								children: [
									{
										id: "all",
										label: isAr ? "الكل" : "All",
										count: customers.length
									},
									{
										id: "debtors",
										label: isAr ? "عليهم الدين" : "Has Debt",
										count: metrics.debtorsCount
									},
									{
										id: "overdue",
										label: isAr ? "متأخر +15 يوم" : "Overdue 15d+",
										count: metrics.overdueCount
									},
									{
										id: "over_limit",
										label: isAr ? "تجاوز السقف" : "Over Limit",
										count: metrics.overLimitCount
									},
									{
										id: "settled",
										label: isAr ? "خالصين" : "Settled",
										count: metrics.settledCount
									}
								].map((chip) => {
									const isSelected = statusFilter === chip.id;
									const activeClass = chip.id === "over_limit" || chip.id === "overdue" ? "bg-rose-600 text-white shadow-xs" : chip.id === "debtors" ? "bg-amber-600 text-white shadow-xs" : "bg-emerald-600 text-white shadow-xs";
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setStatusFilter(chip.id),
										className: `min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5 ${isSelected ? activeClass : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: chip.label }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `px-1.5 py-0.5 rounded-md text-xs font-bold tabular-nums ${isSelected ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"}`,
											children: chip.count
										})]
									}, chip.id);
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl px-3 min-h-[36px] border border-slate-200 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpDown, { className: "w-3.5 h-3.5 text-slate-500 dark:text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: sortBy,
										onChange: (e) => setSortBy(e.target.value),
										className: "bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "debt_desc",
												className: "bg-white dark:bg-slate-900",
												children: isAr ? "الأعلى ديناً" : "Highest Debt"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "overdue",
												className: "bg-white dark:bg-slate-900",
												children: isAr ? "الأكثر تأخراً أولاً" : "Most Overdue First"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "recent",
												className: "bg-white dark:bg-slate-900",
												children: isAr ? "الأحدث حركة" : "Recent Activity"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "over_limit",
												className: "bg-white dark:bg-slate-900",
												children: isAr ? "تجاوز السقف أولاً" : "Over Limit First"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "name",
												className: "bg-white dark:bg-slate-900",
												children: isAr ? "الاسم أ - ي" : "Name A-Z"
											})
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setViewMode("cards"),
										className: `p-1.5 rounded-lg transition-colors ${viewMode === "cards" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-500 hover:text-slate-800 dark:hover:text-white"}`,
										title: isAr ? "عرض بطاقات" : "Cards View",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LayoutGrid, { className: "w-4 h-4" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setViewMode("table"),
										className: `p-1.5 rounded-lg transition-colors ${viewMode === "table" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-500 hover:text-slate-800 dark:hover:text-white"}`,
										title: isAr ? "عرض جدول الكناش المضغوط" : "Compact Ledger Table",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(List, { className: "w-4 h-4" })
									})]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex-1 overflow-y-auto",
						children: filteredCustomers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col items-center justify-center h-64 text-center p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-10 h-10 mb-2 stroke-1 text-slate-400 dark:text-slate-500" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm font-bold text-slate-800 dark:text-slate-200",
									children: searchQuery ? isAr ? `لا يوجد زبون مطابق للبحث: "${searchQuery}"` : `No customer matches: "${searchQuery}"` : isAr ? "لا يوجد زبناء في هذه الفئة" : "No customers in this category"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
									children: isAr ? "تأكد من كتابة الاسم أو رقم الهاتف أو أضف زبوناً جديداً" : "Check name or phone, or add a new customer"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										setSearchQuery("");
										setStatusFilter("all");
										setShowAddCustomerModal(true);
									},
									className: "mt-4 min-h-[40px] px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة زبون جديد الآن" : "Add New Customer" })]
								})
							]
						}) : viewMode === "table" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto shadow-2xs mb-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full text-xs text-start",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
									className: "bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3.5 px-4 text-start",
											children: isAr ? "الزبون" : "Customer"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3.5 px-3 text-start",
											children: isAr ? "الهاتف" : "Phone"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3.5 px-3 text-start",
											children: isAr ? "آخر حركة" : "Activity"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3.5 px-3 text-start",
											children: isAr ? "نسبة السداد" : "Repayment"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3.5 px-3 text-end",
											children: isAr ? "الدين الحالي / السقف" : "Balance / Limit"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3.5 px-4 text-end",
											children: isAr ? "إجراءات سريعة" : "Quick Actions"
										})
									] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
									className: "divide-y divide-slate-100 dark:divide-slate-800",
									children: visibleCustomers.map((cust) => {
										const hasDebt = cust.balance > 0;
										const cStats = customerStatsMap.get(cust.id);
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-4",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setSelectedCustomerPageId(cust.id),
														className: "text-sm font-bold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1.5 text-start",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: cust.name }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5 text-slate-400" })]
													}), cust.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px] mt-0.5",
														children: cust.notes
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-3 font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap",
													children: cust.phone
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: formatLastActivity(cStats?.latestTxDate) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-xs text-slate-500 dark:text-slate-400 tabular-nums",
														children: [
															cStats?.txCount || 0,
															" ",
															isAr ? "حركات" : "txs"
														]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-3 whitespace-nowrap",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "w-16 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden",
															children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "h-full bg-emerald-600",
																style: { width: `${cStats?.repaymentRate ?? 100}%` }
															})
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums",
															children: [cStats?.repaymentRate ?? 100, "%"]
														})]
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3 text-end tabular-nums whitespace-nowrap",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: `font-extrabold text-sm ${cStats?.isOverLimit ? "text-rose-600 dark:text-rose-400" : hasDebt ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}`,
														children: [
															cust.balance.toFixed(2),
															" ",
															currencySymbol
														]
													}), cust.creditLimit ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-xs text-slate-500 dark:text-slate-400",
														children: [
															isAr ? "السقف:" : "Max:",
															" ",
															cust.creditLimit.toFixed(0),
															" ",
															currencySymbol
														]
													}) : null]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-4 text-end whitespace-nowrap",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "inline-flex items-center gap-1.5",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																onClick: () => setSelectedCustomerPageId(cust.id),
																className: "min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-3.5 h-3.5 text-slate-600 dark:text-slate-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صفحة الزبون" : "Page" })]
															}),
															hasDebt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => openCreatePaymentModal(cust),
																className: "min-h-[34px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold",
																children: isAr ? "خلص" : "Pay"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																onClick: () => {
																	setAddDebtModalCustomer(cust);
																	setNewDebtAmount(0);
																	setNewDebtNotes("");
																	setNewDebtItems([]);
																	setNewDebtError(null);
																},
																className: "min-h-[34px] px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100 text-xs font-bold",
																title: isAr ? "تقييد كريدي جديد" : "Add debt",
																children: ["+ ", isAr ? "دين" : "Debt"]
															}),
															hasDebt && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																onClick: () => setDebtInvoiceCustomer(cust),
																className: "min-h-[34px] px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-bold flex items-center gap-1",
																title: isAr ? "فاتورة مفصلة للزبون حسب الفترة" : "Detailed Debt Invoice",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فاتورة مفصلة" : language === "fr" ? "Facture" : "Invoice" })]
															}),
															hasDebt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => openWhatsAppModal(cust),
																className: "min-h-[34px] p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100",
																title: isAr ? "واتساب" : "WhatsApp",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" })
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																onClick: () => openProtectedDeleteModal(cust),
																className: "min-h-[34px] px-2 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 flex items-center gap-1 text-xs font-bold",
																title: isAr ? "🔒 إلغاء زبون الكريدي (زر محمي برقم سري)" : "🔒 Cancel Credit Customer (Protected)",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3 h-3 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5 shrink-0" })]
															})
														]
													})
												})
											]
										}, cust.id);
									})
								})]
							}), filteredCustomers.length > visibleCustomers.length && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								ref: loadMoreCustomersRef,
								className: "px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-bold text-slate-500 dark:text-slate-400 tabular-nums",
									children: isAr ? `عرض ${visibleCustomers.length} من أصل ${filteredCustomers.length} زبون` : `Showing ${visibleCustomers.length} of ${filteredCustomers.length} customers`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setVisibleCustomersLimit((prev) => Math.min(filteredCustomers.length, prev + CUSTOMERS_PAGE_SIZE)),
										className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold",
										children: isAr ? `عرض +${CUSTOMERS_PAGE_SIZE}` : `Show +${CUSTOMERS_PAGE_SIZE}`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setVisibleCustomersLimit(filteredCustomers.length),
										className: "px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold",
										children: isAr ? "عرض الكل" : "Show All"
									})]
								})]
							})]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4 pb-6",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4",
								children: visibleCustomers.map((cust) => {
									const hasDebt = cust.balance > 0;
									const cStats = customerStatsMap.get(cust.id);
									const isCriticalAlert = Boolean(cStats?.isOverLimit || cStats?.isOverdue);
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `rounded-2xl p-5 bg-white dark:bg-slate-900 border transition-all flex flex-col justify-between shadow-2xs hover:shadow-sm ${isCriticalAlert ? "border-rose-300 dark:border-rose-800/80" : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-start justify-between gap-3 mb-3.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => setSelectedCustomerPageId(cust.id),
															className: "group flex items-center gap-1.5 text-start",
															title: isAr ? "فتح الصفحة الخاصة للزبون في كناش الكريدي" : "Open customer page",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
																className: "font-bold text-base text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 truncate transition-colors",
																children: cust.name
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-500 shrink-0" })]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 mt-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
																href: `tel:${cust.phone}`,
																className: "inline-flex items-center gap-1 font-mono tabular-nums font-semibold hover:underline hover:text-emerald-600 dark:hover:text-emerald-400",
																title: isAr ? "اتصال بالهاتف" : "Call",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: cust.phone })]
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatLastActivity(cStats?.latestTxDate) })]
															})]
														}),
														cust.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
															className: "text-xs text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-1 leading-relaxed",
															children: cust.notes
														})
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "shrink-0",
													children: cStats?.isOverLimit ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800 inline-flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-3.5 h-3.5 text-rose-600 dark:text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تجاوز السقف" : "Over Limit" })]
													}) : cStats?.isOverdue ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800 inline-flex items-center gap-1 tabular-nums",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5 text-rose-600 dark:text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `متأخر (${cStats.daysInactive} ي)` : `Overdue (${cStats.daysInactive}d)` })]
													}) : hasDebt ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800 inline-flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 text-amber-600 dark:text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "عليه كريدي" : "Debt Due" })]
													}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "خالص" : "Settled" })]
													})
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-3 mb-3.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between gap-3",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-xs font-medium text-slate-600 dark:text-slate-300",
														children: isAr ? "رصيد الكريدي المستحق" : "Outstanding Credit"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: `text-2xl font-extrabold tabular-nums mt-0.5 ${cStats?.isOverLimit ? "text-rose-600 dark:text-rose-400" : hasDebt ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}`,
														children: [
															cust.balance.toFixed(2),
															" ",
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "text-xs font-bold text-slate-500 dark:text-slate-400",
																children: currencySymbol
															})
														]
													})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-1.5 shrink-0",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => {
																setAddDebtModalCustomer(cust);
																setNewDebtAmount(0);
																setNewDebtNotes("");
																setNewDebtItems([]);
																setNewDebtError(null);
															},
															className: "min-h-[38px] px-3 py-1.5 text-xs font-bold rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 transition-colors flex items-center gap-1",
															title: isAr ? "تقييد كريدي جديد على الحساب" : "Record Credit",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: hasDebt ? isAr ? "دين" : "Debt" : isAr ? "تقييد كريدي" : "Add Credit" })]
														}), hasDebt && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => openCreatePaymentModal(cust),
															className: "min-h-[38px] px-3.5 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all active:scale-95 flex items-center gap-1",
															title: isAr ? "إنشاء دفع الدين وتسديد الكريدي" : "Settle Debt",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 stroke-[2.5]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "خلص" : "Settle" })]
														})]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "space-y-1.5 text-xs",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "tabular-nums font-medium",
															children: cust.creditLimit && cust.creditLimit > 0 ? `${isAr ? "السقف:" : "Limit:"} ${cust.creditLimit.toFixed(0)} ${currencySymbol} (${Math.min(999, cStats?.limitUsagePct || 0)}%)` : isAr ? "بدون سقف محدد" : "No limit set"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => {
																setCreditLimitModalCustomer(cust);
																setDraftCreditLimit(cust.creditLimit ? String(cust.creditLimit) : "");
															},
															className: "text-emerald-700 dark:text-emerald-400 font-semibold hover:underline",
															children: cust.creditLimit ? isAr ? "تعديل السقف" : "Edit Limit" : isAr ? "+ تحديد السقف" : "+ Set Limit"
														})]
													}), cStats && cStats.txCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "space-y-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center justify-between text-xs text-slate-600 dark:text-slate-300",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نسبة السداد والالتزام" : "Repayment rate" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums",
																children: [
																	cStats.repaymentRate,
																	"% (",
																	cStats.txCount,
																	")"
																]
															})]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden",
															children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "h-full bg-emerald-600 transition-all",
																style: { width: `${cStats.repaymentRate}%` }
															})
														})]
													})]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between gap-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 mb-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "tabular-nums",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-slate-500 dark:text-slate-400",
														children: [t.points, ": "]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "font-bold text-emerald-700 dark:text-emerald-400",
														children: [
															cust.points,
															" (",
															((cust.points || 0) * (settings.loyaltyPointValue ?? 1)).toFixed(0),
															" ",
															currencySymbol,
															")"
														]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "tabular-nums",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-slate-500 dark:text-slate-400",
														children: [isAr ? "المشتريات" : "Orders", ": "]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "font-bold text-slate-900 dark:text-white",
														children: [
															cust.ordersCount,
															" (",
															cust.totalSpent.toFixed(0),
															" ",
															currencySymbol,
															")"
														]
													})]
												})]
											})
										] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-1.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setSelectedCustomerPageId(cust.id),
														className: "min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors flex items-center gap-1.5",
														title: isAr ? "فتح الصفحة الكاملة للزبون في كناش الكريدي" : "Open Customer Page",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-3.5 h-3.5 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صفحة الزبون" : "Page" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setDebtInvoiceCustomer(cust),
														className: `min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 ${hasDebt ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs" : "text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"}`,
														title: isAr ? "طبع فاتورة الدين بتفاصيل المشتريات والفترة" : "Print Detailed Debt Invoice",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5" }), hasDebt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فاتورة مفصلة" : language === "fr" ? "Facture" : "Invoice" })]
													}),
													hasDebt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => openWhatsAppModal(cust),
														className: "min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 transition-colors flex items-center gap-1",
														title: isAr ? "إرسال تذكير بالكريدي عبر واتساب" : "Send WhatsApp Reminder",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4" })
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setStatementCustomer(cust),
														className: "min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors",
														title: isAr ? "كشف حساب سريع" : "Quick Ledger",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-4 h-4" })
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => openProtectedDeleteModal(cust),
												className: "min-h-[36px] px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-xs font-extrabold flex items-center gap-1 transition-colors",
												title: isAr ? "🔒 إلغاء زبون الكريدي (زر محمي برقم سري)" : "🔒 Cancel Credit Customer (Protected)",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3 h-3 shrink-0" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5 shrink-0" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إلغاء" : "Cancel" })
												]
											})]
										})]
									}, cust.id);
								})
							}), filteredCustomers.length > visibleCustomers.length && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								ref: loadMoreCustomersRef,
								className: "p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs shadow-2xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-bold text-slate-600 dark:text-slate-300 tabular-nums",
									children: isAr ? `عرض ${visibleCustomers.length} من أصل ${filteredCustomers.length} زبون (تمرير تدريجي سلس)` : `Showing ${visibleCustomers.length} of ${filteredCustomers.length} customers`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setVisibleCustomersLimit((prev) => Math.min(filteredCustomers.length, prev + CUSTOMERS_PAGE_SIZE)),
										className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold",
										children: isAr ? `عرض +${CUSTOMERS_PAGE_SIZE}` : `Show +${CUSTOMERS_PAGE_SIZE}`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setVisibleCustomersLimit(filteredCustomers.length),
										className: "px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold",
										children: isAr ? "عرض الكل" : "Show All"
									})]
								})]
							})]
						})
					})
				]
			}),
			showDebtorsDetailsModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] flex flex-col",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-extrabold text-slate-900 dark:text-white text-base",
									children: isAr ? "تفاصيل الزبناء اللي عليهم الدين" : "Debtors Details & Payment"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-slate-400",
									children: isAr ? `${debtorsList.length} زبون بذمتهم إجمالي ${metrics.totalDebt.toFixed(2)} ${currencySymbol}` : `${debtorsList.length} customers owing ${metrics.totalDebt.toFixed(2)} ${currencySymbol}`
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [debtorsList.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => openCreatePaymentModal(),
									className: "px-3.5 py-2 text-xs font-extrabold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all active:scale-95 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DollarSign, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ إنشاء دفع الدين" : "+ Create Debt Payment" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setShowDebtorsDetailsModal(false),
									className: "w-8 h-8 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-3 gap-2.5 shrink-0",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-semibold text-slate-600 dark:text-slate-300",
										children: isAr ? "إجمالي الدين المعلق" : "Total Debt"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-base sm:text-lg font-extrabold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5",
										children: [
											metrics.totalDebt.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-semibold text-slate-600 dark:text-slate-300",
										children: isAr ? "عدد اللي عليهم الدين" : "Debtors Count"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-base sm:text-lg font-extrabold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5",
										children: debtorsList.length
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-semibold text-slate-600 dark:text-slate-300",
										children: isAr ? "الدفعات المحصلة" : "Collected"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-base sm:text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5",
										children: [
											metrics.totalPaymentsReceived.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								})
							]
						}),
						debtorsList.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative shrink-0",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: debtorsModalSearch,
									onChange: (e) => setDebtorsModalSearch(e.target.value),
									placeholder: isAr ? "ابحث في قائمة المدينين بالاسم أو الهاتف..." : "Search debtors by name or phone...",
									className: "w-full py-2.5 ps-10 pe-9 text-xs sm:text-sm font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
								}),
								debtorsModalSearch && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setDebtorsModalSearch(""),
									className: "absolute end-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-slate-300 text-xs font-bold",
									children: "×"
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex-1 overflow-y-auto space-y-3 pe-1",
							children: filteredDebtorsInModal.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-12 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-10 h-10 text-emerald-500 mx-auto mb-2" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm font-bold text-slate-700 dark:text-slate-300",
									children: debtorsList.length === 0 ? isAr ? "لا يوجد أي زبون عليه دين حالياً!" : "No outstanding debtors!" : isAr ? "لا توجد نتائج مطابقة للبحث" : "No matching debtors"
								})]
							}) : filteredDebtorsInModal.map((cust) => {
								const custTxs = creditTransactions.filter((tx) => tx.customerId === cust.id);
								const totalDebtAdded = custTxs.filter((tx) => tx.type === "debt").reduce((sum, tx) => sum + tx.amount, 0);
								const totalPaid = custTxs.filter((tx) => tx.type === "payment").reduce((sum, tx) => sum + tx.amount, 0);
								const baseTotal = Math.max(totalDebtAdded, cust.balance + totalPaid);
								const paidPct = baseTotal > 0 ? Math.min(100, Math.round(totalPaid / baseTotal * 100)) : 0;
								const recentTxs = custTxs.slice(0, 3);
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-start justify-between gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
														className: "font-bold text-sm sm:text-base text-slate-900 dark:text-white",
														children: cust.name
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs font-mono tabular-nums font-medium text-slate-600 dark:text-slate-300",
														children: cust.phone
													})]
												}), cust.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed",
													children: cust.notes
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-end",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xs font-medium text-slate-500 dark:text-slate-400",
													children: isAr ? "الدين المتبقي بذمته" : "Remaining Debt"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-lg font-extrabold text-amber-700 dark:text-amber-400 tabular-nums",
													children: [
														cust.balance.toFixed(2),
														" ",
														currencySymbol
													]
												})]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
														isAr ? "إجمالي الكريدي:" : "Total Debt:",
														" ",
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
															className: "tabular-nums text-slate-900 dark:text-white",
															children: [
																baseTotal.toFixed(2),
																" ",
																currencySymbol
															]
														})
													] }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
														isAr ? "المسدد سابقاً:" : "Paid:",
														" ",
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
															className: "tabular-nums text-emerald-700 dark:text-emerald-400",
															children: [
																totalPaid.toFixed(2),
																" ",
																currencySymbol,
																" (",
																paidPct,
																"%)"
															]
														})
													] }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
														isAr ? "عدد العمليات:" : "Transactions:",
														" ",
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
															className: "font-mono tabular-nums",
															children: custTxs.length
														})
													] })
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "h-full bg-emerald-600 transition-all duration-300",
													style: { width: `${paidPct}%` }
												})
											})]
										}),
										recentTxs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "bg-slate-50 dark:bg-slate-900/70 rounded-xl border border-slate-200/80 dark:border-slate-700/70 divide-y divide-slate-100 dark:divide-slate-800",
											children: recentTxs.map((tx) => {
												const isDebtTx = tx.type === "debt";
												return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "px-3 py-2 flex items-center justify-between gap-2 text-xs",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-2 min-w-0",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: `font-bold shrink-0 ${isDebtTx ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`,
																children: isDebtTx ? isAr ? "دين" : "Debt" : isAr ? "دفع" : "Paid"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "text-slate-700 dark:text-slate-300 truncate",
																children: tx.notes || (isDebtTx ? "تقييد دين" : "سداد دين")
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "text-slate-500 dark:text-slate-400 font-mono shrink-0",
																children: new Date(tx.date).toLocaleDateString("ar-MA", {
																	month: "short",
																	day: "numeric"
																})
															})
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: `font-bold tabular-nums shrink-0 ${isDebtTx ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`,
														children: [
															isDebtTx ? "+" : "-",
															tx.amount.toFixed(2),
															" ",
															currencySymbol
														]
													})]
												}, tx.id);
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-2 pt-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-1.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => openCreatePaymentModal(cust),
														className: "min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all active:scale-95 flex items-center gap-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 stroke-[2.5]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إنشاء دفع الدين" : "Create Payment" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => {
															setShowDebtorsDetailsModal(false);
															setSelectedCustomerPageId(cust.id);
														},
														className: "min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white flex items-center gap-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-3.5 h-3.5 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صفحة الزبون" : "Customer Page" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setStatementCustomer(cust),
														className: "min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-3.5 h-3.5 text-slate-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "كشف الحساب" : "Statement" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setDebtInvoiceCustomer(cust),
														className: "min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5 text-slate-600 dark:text-slate-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طبع فاتورة" : "Print Debt Invoice" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => {
															setAddDebtModalCustomer(cust);
															setNewDebtAmount(0);
															setNewDebtNotes("");
														},
														className: "min-h-[36px] px-2.5 py-1.5 text-xs font-bold rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100 flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة دين" : "Add Debt" })]
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => openWhatsAppModal(cust),
												className: "min-h-[36px] px-2.5 py-1.5 text-xs font-semibold rounded-xl text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "واتساب" : "WhatsApp" })]
											})]
										})
									]
								}, cust.id);
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "pt-2 flex justify-end shrink-0 border-t border-slate-100 dark:border-slate-800",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowDebtorsDetailsModal(false),
								className: "min-h-[38px] px-5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl",
								children: isAr ? "إغلاق" : "Close"
							})
						})
					]
				})
			}),
			showCreatePaymentModal && settleModalCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSettleSubmit,
					className: "w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DollarSign, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-extrabold text-slate-900 dark:text-white text-base",
									children: isAr ? "إنشاء دفع الدين" : "Create Debt Payment"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-slate-500",
									children: [
										settleModalCustomer.name,
										" · ",
										settleModalCustomer.phone
									]
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setShowCreatePaymentModal(false);
									setSettleModalCustomer(null);
								},
								className: "w-8 h-8 rounded-xl text-slate-400 hover:text-slate-600 flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						debtorsList.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: isAr ? "اختر الزبون المدين:" : "Select Debtor:"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							value: settleModalCustomer.id,
							onChange: (e) => {
								const next = debtorsList.find((c) => c.id === e.target.value);
								if (next) {
									setSettleModalCustomer(next);
									setSettleAmount(next.balance);
								}
							},
							className: "w-full px-3 py-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500",
							children: debtorsList.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
								value: c.id,
								children: [
									c.name,
									" (",
									c.phone,
									") — ",
									c.balance.toFixed(2),
									" ",
									currencySymbol
								]
							}, c.id))
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-bold text-amber-900 dark:text-amber-300",
								children: isAr ? "الرصيد الكلي المستحق بذمته:" : "Current Debt:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-lg font-black text-amber-700 dark:text-amber-400 tabular-nums font-mono",
								children: [
									settleModalCustomer.balance.toFixed(2),
									" ",
									currencySymbol
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5",
							children: isAr ? "خيارات سريعة للمبلغ:" : "Quick Amount Presets:"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-5 gap-1.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSettleAmount(settleModalCustomer.balance),
									className: `py-2.5 px-1 text-xs font-bold rounded-xl border transition-all text-center ${settleAmount === settleModalCustomer.balance ? "bg-emerald-600 border-emerald-600 text-white shadow-xs" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"}`,
									children: isAr ? "كامل" : "Full"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSettleAmount(Number((settleModalCustomer.balance / 2).toFixed(2))),
									className: `py-2.5 px-1 text-xs font-bold rounded-xl border transition-all text-center ${settleAmount === Number((settleModalCustomer.balance / 2).toFixed(2)) ? "bg-emerald-600 border-emerald-600 text-white shadow-xs" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"}`,
									children: isAr ? "النصف" : "50%"
								}),
								[
									50,
									100,
									200
								].map((val) => {
									const capped = Math.min(val, settleModalCustomer.balance);
									return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setSettleAmount(capped),
										className: `py-2.5 px-1 text-xs font-bold rounded-xl border transition-all text-center tabular-nums ${settleAmount === capped ? "bg-emerald-600 border-emerald-600 text-white shadow-xs" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"}`,
										children: val
									}, val);
								})
							]
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: [
									isAr ? "مبلغ الدفعة الآن" : "Amount Paid",
									" (",
									currencySymbol,
									") *"
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "any",
									min: "0.1",
									max: settleModalCustomer.balance,
									required: true,
									value: settleAmount,
									onChange: (e) => setSettleAmount(parseFloat(e.target.value) || 0),
									className: "w-full px-4 py-2.5 text-xl font-extrabold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white tabular-nums focus:border-emerald-500"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "absolute end-4 top-1/2 -translate-y-1/2 font-bold text-slate-500 dark:text-slate-400",
									children: currencySymbol
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs text-slate-600 dark:text-slate-400 mt-1.5 flex justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المتبقي بعد هذا الدفع:" : "Remaining after payment:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-bold text-slate-800 dark:text-slate-200 tabular-nums",
									children: [
										Math.max(0, Number((settleModalCustomer.balance - settleAmount).toFixed(2))),
										" ",
										currencySymbol
									]
								})]
							})
						] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: isAr ? "ملاحظة أو طريقة الدفع (اختياري)" : "Payment Notes (Optional)"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap gap-1.5 mb-2",
								children: (isAr ? [
									"دفعة نقدية بالصندوق",
									"تحويل بنكي",
									"دفعة جزئية"
								] : [
									"Cash payment",
									"Bank transfer",
									"Partial payment"
								]).map((presetNote) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSettleNotes(presetNote),
									className: `px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${settleNotes === presetNote ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-700 dark:text-emerald-300" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"}`,
									children: presetNote
								}, presetNote))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: settleNotes,
								onChange: (e) => setSettleNotes(e.target.value),
								placeholder: isAr ? "مثال: دفعة نقدية بالصندوق، تسليم يدوي..." : "e.g. Cash payment at register...",
								className: "w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
							})
						] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-2 flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setShowCreatePaymentModal(false);
									setSettleModalCustomer(null);
								},
								className: "flex-1 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-2xl hover:bg-slate-200 dark:hover:bg-slate-700",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "flex-2 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-2xl shadow-sm transition-all active:scale-95 flex items-center justify-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 stroke-[3]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تأكيد إنشاء دفع الدين" : "Confirm Debt Payment" })]
							})]
						})
					]
				})
			}),
			addDebtModalCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleAddDebtSubmit,
					className: "w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-5 h-5 stroke-[2.5]" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-bold text-slate-900 dark:text-white text-base",
									children: isAr ? "تقييد كريدي جديد على الحساب" : "Record Credit Purchase"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-slate-600 dark:text-slate-400",
									children: [
										addDebtModalCustomer.name,
										" · ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono",
											children: addDebtModalCustomer.phone
										})
									]
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setAddDebtModalCustomer(null),
								className: "w-8 h-8 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-semibold text-slate-600 dark:text-slate-300",
								children: isAr ? "الرصيد السابق قبل التقييد:" : "Previous Debt:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-base font-extrabold text-slate-900 dark:text-white tabular-nums",
								children: [
									addDebtModalCustomer.balance.toFixed(2),
									" ",
									currencySymbol
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditItemsEditor, {
							items: newDebtItems,
							onChange: (nextItems) => {
								setNewDebtItems(nextItems);
								if (nextItems.length > 0) setNewDebtAmount(Number(nextItems.reduce((s, it) => s + it.total, 0).toFixed(2)));
								setNewDebtError(null);
							},
							products,
							currencySymbol,
							language
						}),
						newDebtError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-3 rounded-xl bg-rose-600 text-white text-xs font-black",
							children: newDebtError
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: [
									isAr ? "قيمة السلعة أو المبلغ المراد تقييده" : "Credit Amount",
									" (",
									currencySymbol,
									") *"
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "any",
									min: "0.1",
									required: true,
									readOnly: newDebtItems.length > 0,
									value: newDebtAmount || "",
									onChange: (e) => setNewDebtAmount(parseFloat(e.target.value) || 0),
									placeholder: "0.00",
									autoFocus: true,
									className: "w-full px-4 py-2.5 text-xl font-extrabold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white tabular-nums focus:border-amber-500"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "absolute end-4 top-1/2 -translate-y-1/2 font-bold text-slate-500 dark:text-slate-400",
									children: currencySymbol
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs text-amber-700 dark:text-amber-400 font-semibold mt-1.5 flex justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الرصيد الإجمالي الجديد:" : "New Total Debt:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "tabular-nums font-bold",
									children: [
										(addDebtModalCustomer.balance + (newDebtAmount || 0)).toFixed(2),
										" ",
										currencySymbol
									]
								})]
							})
						] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
							children: isAr ? "بيان السلع والملاحظات" : "Items Description / Notes"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							required: newDebtItems.length === 0,
							value: newDebtNotes,
							onChange: (e) => setNewDebtNotes(e.target.value),
							placeholder: isAr ? "مثال: أخذ 5 لتر زيت لوسيور + 2 قالب سكر + شاي..." : "e.g. 5L Olive oil, sugar, tea...",
							className: "w-full px-3.5 py-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-2 flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setAddDebtModalCustomer(null),
								className: "flex-1 min-h-[40px] py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-2xl hover:bg-slate-200 dark:hover:bg-slate-700",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "flex-2 min-h-[40px] py-2.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-2xl shadow-sm transition-all active:scale-95 flex items-center justify-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 stroke-[2.5]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تقييد في الكناش" : "Save to Ledger" })]
							})]
						})
					]
				})
			}),
			whatsappReminderCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-extrabold text-slate-900 dark:text-white text-base",
									children: isAr ? "إرسال تذكير بالكريدي عبر واتساب" : "WhatsApp Debt Reminder"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-slate-500",
									children: [
										whatsappReminderCustomer.name,
										" · ",
										whatsappReminderCustomer.phone
									]
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setWhatsappReminderCustomer(null),
								className: "w-8 h-8 rounded-xl text-slate-400 hover:text-slate-600 flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-center justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-bold text-amber-900 dark:text-amber-300",
								children: isAr ? "المبلغ المذكور في الرسالة:" : "Amount:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-black text-amber-700 dark:text-amber-400 tabular-nums text-sm",
								children: [
									whatsappReminderCustomer.balance.toFixed(2),
									" ",
									currencySymbol
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between mb-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "text-xs font-semibold text-slate-700 dark:text-slate-300",
								children: isAr ? "نص الرسالة (يمكنك تعديله قبل الإرسال):" : "Message Text:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleCopyWhatsApp,
								className: "text-[11px] text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedToast ? isAr ? "تم النسخ!" : "Copied!" : isAr ? "نسخ النص" : "Copy" })]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
							rows: 5,
							value: customWhatsAppMsg,
							onChange: (e) => setCustomWhatsAppMsg(e.target.value),
							className: "w-full p-3 text-xs leading-relaxed bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl focus:border-emerald-500 text-slate-900 dark:text-white"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-2 flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setWhatsappReminderCustomer(null),
								className: "flex-1 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-2xl hover:bg-slate-200",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
								href: buildCustomerWhatsAppHref(whatsappReminderCustomer.phone, customWhatsAppMsg),
								target: "_blank",
								rel: "noopener noreferrer",
								onClick: () => setWhatsappReminderCustomer(null),
								className: "flex-2 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-2xl shadow-sm transition-all active:scale-95 flex items-center justify-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح وتثبيت الإرسال عبر واتساب" : "Open in WhatsApp" })]
							})]
						})
					]
				})
			}),
			statementCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] flex flex-col",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shadow-xs",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-5 h-5 text-emerald-600" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-extrabold text-slate-900 dark:text-white text-base",
									children: isAr ? "كشف حساب كناش الكريدي" : "Credit Ledger Statement"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-slate-500",
									children: [
										statementCustomer.name,
										" · ",
										statementCustomer.phone
									]
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setStatementCustomer(null),
								className: "w-8 h-8 rounded-xl text-slate-400 hover:text-slate-600 flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/60 flex flex-wrap items-center justify-between gap-3 shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-semibold text-amber-900 dark:text-amber-300 block",
								children: isAr ? "الرصيد الحالي المعلق في الذمة:" : "Current Outstanding Balance:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-xl sm:text-2xl font-extrabold text-amber-700 dark:text-amber-400 tabular-nums",
								children: [
									statementCustomer.balance.toFixed(2),
									" ",
									currencySymbol
								]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap gap-2",
								children: [statementCustomer.balance > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										const cust = statementCustomer;
										setStatementCustomer(null);
										openCreatePaymentModal(cust);
									},
									className: "min-h-[38px] px-3.5 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs flex items-center gap-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل دفع الدين" : "Settle Now" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setDebtInvoiceCustomer(statementCustomer),
									className: "min-h-[38px] px-3.5 py-1.5 text-xs font-bold bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white rounded-xl shadow-xs flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طبع فاتورة الدين بالمشتريات" : "Print Debt Invoice" })]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex-1 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800",
							children: selectedCustomerTransactions.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "py-12 text-center text-slate-500 dark:text-slate-400 text-xs",
								children: isAr ? "لا توجد حركات كريدي مسجلة لهذا العميل حتى الآن" : "No credit transactions recorded yet."
							}) : selectedCustomerTransactions.map((tx) => {
								const isDebt = tx.type === "debt";
								const linkedOrder = tx.receiptNumber ? orders.find((o) => o.orderNumber === tx.receiptNumber) : void 0;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: `w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${isDebt ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"}`,
											children: isDebt ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-4 h-4" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `px-2 py-0.5 rounded-md text-xs font-bold ${isDebt ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"}`,
													children: isDebt ? isAr ? "تقييد دين" : "Debt" : isAr ? "سداد وخلاص" : "Payment"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs text-slate-500 dark:text-slate-400 font-mono",
													children: new Date(tx.date).toLocaleDateString("ar-MA", {
														month: "short",
														day: "numeric",
														hour: "2-digit",
														minute: "2-digit"
													})
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium mt-1 leading-relaxed",
												children: tx.notes || (isDebt ? isAr ? "أخذ سلعة على الحساب" : "Item purchase" : isAr ? "سداد نقدي" : "Cash repayment")
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													isAr ? "سجلها:" : "By:",
													" ",
													tx.recordedBy || "الكاشير"
												] }), linkedOrder && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => setSelectedCreditOrder(linkedOrder),
													className: "px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 font-semibold inline-flex items-center gap-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `فاتورة مفصلة (${linkedOrder.items.length} سلع)` : "Detailed Invoice" })]
												})]
											})
										] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-end",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `text-sm font-extrabold tabular-nums ${isDebt ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`,
											children: [
												isDebt ? "+" : "-",
												tx.amount.toFixed(2),
												" ",
												currencySymbol
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums",
											children: [
												isAr ? "الرصيد بعد العملية:" : "New Bal:",
												" ",
												tx.newBalance.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								}, tx.id);
							})
						}),
						selectedCustomerCreditOrders.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فواتير الزبون المفصلة بالمنتوجات والثمن:" : "Customer Detailed Invoices:" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap gap-1.5",
								children: selectedCustomerCreditOrders.slice(0, 6).map((ord) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setSelectedCreditOrder(ord),
									className: "px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 hover:bg-blue-50 text-xs font-bold font-mono flex items-center gap-1.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: ord.orderNumber }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-slate-400",
											children: "·"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "tabular-nums",
											children: [
												ord.grandTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})
									]
								}, ord.id))
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "pt-2 flex justify-end shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setStatementCustomer(null),
								className: "px-5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl",
								children: isAr ? "إغلاق" : "Close"
							})
						})
					]
				})
			}),
			selectedCreditOrder && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReceiptModal, {
				order: selectedCreditOrder,
				initialViewMode: "detailed",
				onClose: () => setSelectedCreditOrder(null)
			}),
			debtInvoiceCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CustomerDebtInvoiceModal, {
				customer: debtInvoiceCustomer,
				onClose: () => setDebtInvoiceCustomer(null)
			}),
			showAddCustomerModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleAddCustomerSubmit,
					className: "w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-5 h-5 stroke-[3]" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-extrabold text-slate-900 dark:text-white text-base",
									children: isAr ? "إضافة زبون جديد في الكناش" : "Add New Customer"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500",
									children: isAr ? "تسجيل زبون في دفتر الكريدي وبرنامج الولاء" : "Register for credit ledger & loyalty"
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowAddCustomerModal(false),
								className: "w-8 h-8 rounded-xl text-slate-400 hover:text-slate-600 flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
							children: [isAr ? "اسم الزبون الكامل" : "Customer Name", " *"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							required: true,
							value: newName,
							onChange: (e) => setNewName(e.target.value),
							placeholder: isAr ? "مثال: الحاج إدريس الشريف" : "e.g. Idriss Cherif",
							autoFocus: true,
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
							children: [isAr ? "رقم الهاتف / الواتساب" : "Phone / WhatsApp", " *"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "tel",
							required: true,
							value: newPhone,
							onChange: (e) => setNewPhone(e.target.value),
							placeholder: "0661000000",
							className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: [
									isAr ? "رصيد كريدي سابق (اختياري)" : "Initial Debt",
									" (",
									currencySymbol,
									")"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								step: "any",
								min: "0",
								value: newInitialBalance || "",
								onChange: (e) => setNewInitialBalance(parseFloat(e.target.value) || 0),
								placeholder: "0.00",
								className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: [
									isAr ? "سقف الكريدي الأقصى (اختياري)" : "Credit Limit",
									" (",
									currencySymbol,
									")"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								step: "any",
								min: "0",
								value: newCreditLimit,
								onChange: (e) => setNewCreditLimit(e.target.value),
								placeholder: isAr ? "مثال: 1000" : "e.g. 1000",
								className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
							children: isAr ? "ملاحظات الزبون أو العنوان بالحي (اختياري)" : "Address / Neighborhood Notes (Optional)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: newNotes,
							onChange: (e) => setNewNotes(e.target.value),
							placeholder: isAr ? "مثال: درب القاضي، نجار الحي، يسدد أسبوعياً..." : "e.g. Neighbor, carpenter...",
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
							children: [
								"Email (",
								isAr ? "اختياري" : "Optional",
								")"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "email",
							value: newEmail,
							onChange: (e) => setNewEmail(e.target.value),
							placeholder: "client@gmail.com",
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-2 flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowAddCustomerModal(false),
								className: "flex-1 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-2xl hover:bg-slate-200",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "flex-2 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-2xl shadow-sm transition-all active:scale-95 flex items-center justify-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 stroke-[3]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ وإضافة إلى الكناش" : "Save Customer" })]
							})]
						})
					]
				})
			}),
			creditLimitModalCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: (e) => {
						e.preventDefault();
						const val = parseFloat(draftCreditLimit);
						updateCustomer(creditLimitModalCustomer.id, { creditLimit: val > 0 ? val : void 0 });
						setCreditLimitModalCustomer(null);
					},
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-black text-sm text-slate-900 dark:text-white",
								children: isAr ? "تحديد سقف الكريدي الأقصى" : "Set Customer Credit Limit"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500",
								children: creditLimitModalCustomer.name
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setCreditLimitModalCustomer(null),
								className: "p-1 text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
							children: isAr ? `السقف الأقصى (${currencySymbol}) — اتركه فارغاً لإلغاء السقف` : `Max Credit Limit (${currencySymbol})`
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							min: "0",
							step: "any",
							value: draftCreditLimit,
							onChange: (e) => setDraftCreditLimit(e.target.value),
							placeholder: "1000",
							className: "w-full px-3.5 py-2.5 text-base font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setCreditLimitModalCustomer(null),
								className: "flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black",
								children: isAr ? "حفظ السقف" : "Save Limit"
							})]
						})
					]
				})
			}),
			showBulkReminderModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[88vh] flex flex-col",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-black text-sm text-slate-900 dark:text-white",
								children: isAr ? "حملة تذكير الزبناء بالكريدي عبر واتساب" : "Bulk WhatsApp Debt Reminders"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500",
								children: isAr ? `${debtorsList.length} زبون عليهم ديون — إرسال بنقرة واحدة مرتبة حسب الأولوية` : `${debtorsList.length} indebted customers prioritized by risk`
							})] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setShowBulkReminderModal(false),
							className: "p-1 text-slate-400 hover:text-slate-600",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl",
						children: [...debtorsList].sort((a, b) => {
							const aOver = a.creditLimit && a.balance > a.creditLimit ? 1 : 0;
							return (b.creditLimit && b.balance > b.creditLimit ? 1 : 0) - aOver || b.balance - a.balance;
						}).map((c) => {
							const isOver = Boolean(c.creditLimit && c.balance > c.creditLimit);
							const msg = buildPoliteDebtMessage(c);
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 flex flex-wrap items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold text-sm text-slate-900 dark:text-white",
											children: c.name
										}), isOver && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold",
											children: isAr ? "تجاوز السقف!" : "Over Limit"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs text-slate-600 dark:text-slate-300 font-mono mt-0.5",
										children: [
											c.phone,
											" ·",
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-bold text-amber-700 dark:text-amber-400",
												children: [
													c.balance.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											c.creditLimit ? ` / ${c.creditLimit} ${currencySymbol}` : ""
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => navigator.clipboard.writeText(msg),
										className: "min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نسخ" : "Copy" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
										href: buildCustomerWhatsAppHref(c.phone, msg),
										target: "_blank",
										rel: "noopener noreferrer",
										className: "min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال واتساب" : "Send WA" })]
									})]
								})]
							}, c.id);
						})
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExportCreditLedgerGmailModal, {
				isOpen: showCreditGmailModal,
				onClose: () => setShowCreditGmailModal(false)
			}),
			deletingCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				onClick: () => {
					setDeletingCustomer(null);
					setIsDeleteCustomerUnlocked(false);
					setDeleteCustomerPinInput("");
					setDeleteCustomerPinError(null);
				},
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-rose-200 dark:border-rose-900/60 space-y-4 animate-in fade-in zoom-in-95 duration-150",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-5 h-5" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0 flex-1",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
											className: "font-extrabold text-sm text-slate-900 dark:text-white",
											children: isAr ? "🔒 إلغاء زبون الكريدي (زر محمي)" : "🔒 Cancel Credit Customer (Protected)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `px-2 py-0.5 rounded-lg text-[10px] font-black flex items-center gap-1 shrink-0 ${isDeleteCustomerUnlocked ? "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300" : "bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-3 h-3 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isDeleteCustomerUnlocked ? isAr ? "مفتوح مؤقتاً" : "Unlocked" : isAr ? "مقفول للحماية" : "Locked" })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed",
										children: isAr ? `هل أنت متأكد من إلغاء وحذف "${deletingCustomer.name}" نهائياً من كناش الكريدي؟` : `Are you sure you want to permanently cancel and delete "${deletingCustomer.name}"?`
									}),
									deletingCustomer.balance > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "mt-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `تنبيه: ما زال بذمته ${deletingCustomer.balance.toFixed(2)} ${currencySymbol} كريدي!` : `Warning: Customer still owes ${deletingCustomer.balance.toFixed(2)} ${currencySymbol}!` })]
									})
								]
							})]
						}),
						!isDeleteCustomerUnlocked ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: (e) => {
								e.preventDefault();
								const cleanPin = deleteCustomerPinInput.trim();
								if (cleanPin.length > 0 && (verifyMahalPin(cleanPin) || verifyManagerPin(cleanPin))) {
									playSound("beep");
									setDeleteCustomerPinError(null);
									setIsDeleteCustomerUnlocked(true);
								} else {
									playSound("error");
									setDeleteCustomerPinError(isAr ? "❌ الرقم السري غالط! زر الإلغاء سيبقى مقفولاً." : "❌ Wrong PIN! Delete button remains locked.");
								}
							},
							className: "p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-extrabold text-slate-800 dark:text-slate-200",
									children: isAr ? "أدخل الرقم السري (PIN) لفك قفل زر إلغاء الزبون:" : "Enter PIN to unlock customer cancel button:"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "password",
										inputMode: "numeric",
										maxLength: 6,
										value: deleteCustomerPinInput,
										onChange: (e) => {
											setDeleteCustomerPinInput(e.target.value.replace(/\D/g, "").slice(0, 6));
											setDeleteCustomerPinError(null);
										},
										placeholder: "••••",
										autoFocus: true,
										className: "flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-base font-black tracking-widest text-slate-900 dark:text-white focus:border-amber-500 focus:outline-hidden"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "submit",
										className: "px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center gap-1.5 shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فك القفل" : "Unlock" })]
									})]
								}),
								deleteCustomerPinError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-black text-rose-600 dark:text-rose-400",
									children: deleteCustomerPinError
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "✅ تم فك القفل — يمكنك الآن تأكيد إلغاء زبون الكريدي" : "✅ Unlocked — you may now confirm deletion" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setIsDeleteCustomerUnlocked(false);
									setDeleteCustomerPinInput("");
								},
								className: "px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold border border-slate-200 dark:border-slate-700",
								children: isAr ? "إعادة قفل" : "Re-lock"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-end gap-2 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setDeletingCustomer(null);
									setIsDeleteCustomerUnlocked(false);
									setDeleteCustomerPinInput("");
									setDeleteCustomerPinError(null);
								},
								className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
								children: isAr ? "تراجع" : "Close"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: !isDeleteCustomerUnlocked,
								onClick: () => {
									const targetId = deletingCustomer.id;
									deleteCustomer(targetId);
									if (selectedCustomerPageId === targetId) setSelectedCustomerPageId(null);
									setDeletingCustomer(null);
									setIsDeleteCustomerUnlocked(false);
									setDeleteCustomerPinInput("");
									setDeleteCustomerPinError(null);
								},
								className: `px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition-colors ${isDeleteCustomerUnlocked ? "bg-rose-600 hover:bg-rose-700 text-white cursor-pointer" : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed"}`,
								children: [isDeleteCustomerUnlocked ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isDeleteCustomerUnlocked ? isAr ? "تأكيد إلغاء الزبون نهائياً" : "Confirm Cancel Customer" : isAr ? "مقفول للحماية" : "Locked" })]
							})]
						})
					]
				})
			})
		]
	});
};
export { CustomersView };
