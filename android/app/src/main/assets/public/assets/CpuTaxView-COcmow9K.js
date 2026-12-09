import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { _ as ResponsiveContainer, c as Bar, d as CartesianGrid, f as ReferenceLine, g as Legend, h as Tooltip, i as BarChart, l as Area, m as Cell, n as AreaChart, o as YAxis, p as Pie, r as PieChart, s as XAxis, t as ComposedChart, u as Line, y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Nn as extractInvoiceLocalDateYMD, b as saveOrShareFileToDevice, cn as DEFAULT_CNSS_BRACKETS, dn as getQuarterDateRange, fn as getQuarterLabel, jn as calculateSalesReport, ln as calculateCpuBreakdown, n as usePos, on as playSound, un as calculateCpuBreakdownByAnnualTax } from "./PosContext-D12rrcE0.js";
import { b as generateAndDownloadCpuTaxPdf } from "./index-C1L5AVYO.js";
import { An as Coins, B as ShieldAlert, Cn as Download, Dr as Activity, Hn as CircleCheck, Jn as Check, Lt as ListChecks, M as Sparkles, P as SlidersHorizontal, Qn as Calendar, Qt as HeartPulse, S as TrendingUp, T as Target, Ut as Landmark, Xn as ChartColumn, Yn as ChartPie, Z as RotateCcw, at as Plus, dr as BellRing, fn as FileSpreadsheet, gr as ArrowUpRight, it as Power, mr as Award, nr as Calculator, on as Gauge, w as Trash2, wr as ArrowDownToLine, x as TriangleAlert, xr as ArrowLeftRight, z as ShieldCheck } from "./vendor-ui-cArkjv07.js";
import { t as AccountingTvaExportModal } from "./AccountingTvaExportModal-BvBGKKqn.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/utils/fecExport.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var FEC_CSV_HEADER = "JournalCode;EcritureNum;EcritureDate;CompteNum;CompteLib;PieceRef;PieceDate;EcritureLib;Debit;Credit";
var FEC_EXPORT_FILENAME = "FEC_2026.csv";
function sanitizeFecField(value) {
	return String(value ?? "").replace(/[\r\n]+/g, " ").replace(/;/g, " - ").trim();
}
function normalizeFecDateYMD(rawDate) {
	if (typeof rawDate === "string") {
		const trimmed = rawDate.trim();
		if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
		if (trimmed) return extractInvoiceLocalDateYMD(trimmed);
	}
	return extractInvoiceLocalDateYMD((/* @__PURE__ */ new Date()).toISOString());
}
function formatFecAmount(amount) {
	return (Number.isFinite(amount) ? Math.max(0, amount) : 0).toFixed(2);
}
function safeParseLocalStorageArray(key) {
	try {
		if (typeof localStorage === "undefined") return [];
		const raw = localStorage.getItem(key);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed.filter((item) => Boolean(item && typeof item === "object")) : [];
	} catch {
		return [];
	}
}
function toFiniteAmount(val) {
	if (typeof val === "number") return Number.isFinite(val) ? val : 0;
	if (typeof val === "string") {
		const cleaned = val.replace(",", ".").trim();
		const num = parseFloat(cleaned);
		return Number.isFinite(num) ? num : 0;
	}
	return 0;
}
function buildFecCsvData(params) {
	const { orders = [], expenses = [], supplierInvoices = [], cpuRecords = [], includeLocalStorageFallback = true } = params;
	const lsVentes = includeLocalStorageFallback ? safeParseLocalStorageArray("ventes") : [];
	const lsOrders = includeLocalStorageFallback ? safeParseLocalStorageArray("kadi_pos_orders") : [];
	const lsDepenses = includeLocalStorageFallback ? safeParseLocalStorageArray("depenses") : [];
	const lsExpenses = includeLocalStorageFallback ? safeParseLocalStorageArray("kadi_pos_expenses_v1") : [];
	const lsInvoices = includeLocalStorageFallback ? safeParseLocalStorageArray("kadi_pos_supplier_invoices_v1") : [];
	const lsCpuRecords = includeLocalStorageFallback ? safeParseLocalStorageArray("kadi_pos_cpu_records_v1") : [];
	const salesMap = /* @__PURE__ */ new Map();
	const registerOrderLike = (raw, idx, sourcePrefix) => {
		if ((typeof raw.status === "string" ? raw.status : "completed") === "refunded") return;
		const rawAmount = raw.grandTotal !== void 0 ? toFiniteAmount(raw.grandTotal) - Math.max(0, toFiniteAmount(raw.refundedAmount)) : toFiniteAmount(raw.total ?? raw.montant ?? raw.amount);
		const amount = Number(rawAmount.toFixed(2));
		if (!Number.isFinite(amount) || amount <= 0) return;
		const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : "";
		const orderNumber = typeof raw.orderNumber === "string" && raw.orderNumber.trim() ? raw.orderNumber.trim() : typeof raw.numero === "string" && raw.numero.trim() ? raw.numero.trim() : typeof raw.ref === "string" && raw.ref.trim() ? raw.ref.trim() : id || `${sourcePrefix}-${idx + 1}`;
		const dedupKey = id || orderNumber;
		if (salesMap.has(dedupKey)) return;
		const date = normalizeFecDateYMD(raw.date ?? raw.createdAt ?? raw.timestamp);
		salesMap.set(dedupKey, {
			key: dedupKey,
			ref: orderNumber,
			date,
			amount,
			label: `Vente ${orderNumber}`
		});
	};
	orders.forEach((ord, idx) => registerOrderLike(ord, idx, "VNT"));
	lsOrders.forEach((ord, idx) => registerOrderLike(ord, idx, "VNT"));
	lsVentes.forEach((v, idx) => registerOrderLike(v, idx, "VNT-LS"));
	const normalizedSales = Array.from(salesMap.values());
	if (normalizedSales.length === 0) return {
		hasSales: false,
		csvContent: "",
		rows: [],
		salesCount: 0,
		expensesCount: 0,
		invoicesCount: 0,
		cpuCount: 0,
		totalDebit: 0,
		totalCredit: 0
	};
	const expensesMap = /* @__PURE__ */ new Map();
	const registerExpenseLike = (raw, idx, sourcePrefix) => {
		const amount = Number(toFiniteAmount(raw.amount ?? raw.montant ?? raw.total).toFixed(2));
		if (!Number.isFinite(amount) || amount <= 0) return;
		const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : "";
		const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : typeof raw.label === "string" && raw.label.trim() ? raw.label.trim() : typeof raw.libelle === "string" && raw.libelle.trim() ? raw.libelle.trim() : "Depense";
		const date = normalizeFecDateYMD(raw.date ?? raw.createdAt);
		const dedupKey = id || `${sourcePrefix}-${date}-${name}-${amount}-${idx}`;
		if (expensesMap.has(dedupKey)) return;
		expensesMap.set(dedupKey, {
			key: dedupKey,
			ref: id || `DEP-${idx + 1}`,
			date,
			amount,
			label: `Depense ${name}`
		});
	};
	expenses.forEach((exp, idx) => registerExpenseLike(exp, idx, "DEP"));
	lsExpenses.forEach((exp, idx) => registerExpenseLike(exp, idx, "DEP"));
	lsDepenses.forEach((exp, idx) => registerExpenseLike(exp, idx, "DEP-LS"));
	const normalizedExpenses = Array.from(expensesMap.values());
	const effectiveInvoices = supplierInvoices.length > 0 ? supplierInvoices : lsInvoices;
	const invoicesMap = /* @__PURE__ */ new Map();
	effectiveInvoices.forEach((inv) => {
		if (!inv || !inv.id) return;
		if (Number(toFiniteAmount(inv.totalAmount).toFixed(2)) <= 0) return;
		if (!invoicesMap.has(inv.id)) invoicesMap.set(inv.id, inv);
	});
	const normalizedInvoices = Array.from(invoicesMap.values());
	const effectiveCpuRecords = cpuRecords.length > 0 ? cpuRecords : lsCpuRecords;
	const cpuMap = /* @__PURE__ */ new Map();
	effectiveCpuRecords.forEach((rec) => {
		if (!rec || !rec.id) return;
		if (!cpuMap.has(rec.id)) cpuMap.set(rec.id, rec);
	});
	const normalizedCpuRecords = Array.from(cpuMap.values());
	const rows = [];
	let seq = 1;
	let totalDebit = 0;
	let totalCredit = 0;
	const pushBalancedPair = (entry) => {
		const cleanAmt = Number(entry.amount.toFixed(2));
		if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) return;
		const ecritureNum = `EC-${String(seq).padStart(5, "0")}`;
		seq += 1;
		const amtStr = formatFecAmount(cleanAmt);
		const zeroStr = "0.00";
		const cleanDate = normalizeFecDateYMD(entry.date);
		const cleanRef = sanitizeFecField(entry.pieceRef) || ecritureNum;
		const cleanLib = sanitizeFecField(entry.ecritureLib) || ecritureNum;
		rows.push({
			journalCode: entry.journalCode,
			ecritureNum,
			ecritureDate: cleanDate,
			compteNum: entry.debitCompteNum,
			compteLib: sanitizeFecField(entry.debitCompteLib),
			pieceRef: cleanRef,
			pieceDate: cleanDate,
			ecritureLib: cleanLib,
			debit: amtStr,
			credit: zeroStr
		});
		rows.push({
			journalCode: entry.journalCode,
			ecritureNum,
			ecritureDate: cleanDate,
			compteNum: entry.creditCompteNum,
			compteLib: sanitizeFecField(entry.creditCompteLib),
			pieceRef: cleanRef,
			pieceDate: cleanDate,
			ecritureLib: cleanLib,
			debit: zeroStr,
			credit: amtStr
		});
		totalDebit = Number((totalDebit + cleanAmt).toFixed(2));
		totalCredit = Number((totalCredit + cleanAmt).toFixed(2));
	};
	for (const sale of normalizedSales) pushBalancedPair({
		journalCode: "VE",
		date: sale.date,
		pieceRef: sale.ref,
		ecritureLib: sale.label,
		debitCompteNum: "4111",
		debitCompteLib: "Clients",
		creditCompteNum: "7111",
		creditCompteLib: "Ventes",
		amount: sale.amount
	});
	for (const exp of normalizedExpenses) pushBalancedPair({
		journalCode: "CA",
		date: exp.date,
		pieceRef: exp.ref,
		ecritureLib: exp.label,
		debitCompteNum: "6171",
		debitCompteLib: "Charges",
		creditCompteNum: "5300",
		creditCompteLib: "Caisse",
		amount: exp.amount
	});
	for (const inv of normalizedInvoices) {
		const invRef = inv.invoiceNumber || inv.id;
		pushBalancedPair({
			journalCode: "AC",
			date: normalizeFecDateYMD(inv.date),
			pieceRef: invRef,
			ecritureLib: `Facture ${inv.supplierName || invRef}`,
			debitCompteNum: "6111",
			debitCompteLib: "Achats",
			creditCompteNum: "4411",
			creditCompteLib: "Fournisseurs",
			amount: toFiniteAmount(inv.totalAmount)
		});
	}
	for (const rec of normalizedCpuRecords) {
		const recDate = normalizeFecDateYMD(rec.paidAt || rec.dueDate);
		const cpuAmt = toFiniteAmount(rec.calculatedTax);
		const amoAmt = toFiniteAmount(rec.quarterlyAmo);
		const retAmt = rec.retirementEnabled ? toFiniteAmount(rec.quarterlyRetirement) : 0;
		if (cpuAmt > 0) pushBalancedPair({
			journalCode: "OD",
			date: recDate,
			pieceRef: rec.id,
			ecritureLib: `CPU ${rec.id}`,
			debitCompteNum: "6171",
			debitCompteLib: "Charges CPU",
			creditCompteNum: "4461",
			creditCompteLib: "Etat CPU",
			amount: cpuAmt
		});
		if (amoAmt > 0) pushBalancedPair({
			journalCode: "OD",
			date: recDate,
			pieceRef: rec.id,
			ecritureLib: `AMO ${rec.id}`,
			debitCompteNum: "6174",
			debitCompteLib: "Charges AMO",
			creditCompteNum: "4462",
			creditCompteLib: "CNSS AMO",
			amount: amoAmt
		});
		if (retAmt > 0) pushBalancedPair({
			journalCode: "OD",
			date: recDate,
			pieceRef: rec.id,
			ecritureLib: `Retraite ${rec.id}`,
			debitCompteNum: "6175",
			debitCompteLib: "Charges Retraite",
			creditCompteNum: "4463",
			creditCompteLib: "CNSS Retraite",
			amount: retAmt
		});
	}
	return {
		hasSales: true,
		csvContent: [FEC_CSV_HEADER, ...rows.map((r) => [
			r.journalCode,
			r.ecritureNum,
			r.ecritureDate,
			r.compteNum,
			r.compteLib,
			r.pieceRef,
			r.pieceDate,
			r.ecritureLib,
			r.debit,
			r.credit
		].join(";"))].join("\r\n"),
		rows,
		salesCount: normalizedSales.length,
		expensesCount: normalizedExpenses.length,
		invoicesCount: normalizedInvoices.length,
		cpuCount: normalizedCpuRecords.length,
		totalDebit,
		totalCredit
	};
}
async function exportFecCsvFile(params) {
	const result = buildFecCsvData(params);
	if (!result.hasSales) return {
		exported: false,
		filename: FEC_EXPORT_FILENAME,
		result
	};
	await saveOrShareFileToDevice({
		content: result.csvContent,
		filename: FEC_EXPORT_FILENAME,
		mimeType: "text/csv;charset=utf-8;",
		title: FEC_EXPORT_FILENAME
	});
	return {
		exported: true,
		filename: FEC_EXPORT_FILENAME,
		result
	};
}
// src/components/cpu/CpuTaxView.tsx
var import_jsx_runtime = require_jsx_runtime();
var CpuTaxView = () => {
	const { orders, expenses, supplierInvoices, products, settings, currencySymbol, language, cpuSettings, updateCpuSettings, cpuRecords, upsertCpuQuarterTurnover, toggleCpuQuarterRetirement, markCpuQuarterPaid, deleteCpuQuarterRecord, cpuAlerts, retirementProgress, isDark } = usePos();
	const isAr = language === "ar";
	const [subTab, setSubTab] = (0, import_react.useState)("overview");
	const [showAccountingModal, setShowAccountingModal] = (0, import_react.useState)(false);
	const [toast, setToast] = (0, import_react.useState)(null);
	const currentYear = (/* @__PURE__ */ new Date()).getFullYear();
	const [formYear, setFormYear] = (0, import_react.useState)(2026);
	const [formQuarter, setFormQuarter] = (0, import_react.useState)("Q4");
	const [formInputScope, setFormInputScope] = (0, import_react.useState)("quarterly");
	const [formTurnover, setFormTurnover] = (0, import_react.useState)(() => {
		const existing = cpuRecords.find((r) => r.year === 2026 && r.quarter === "Q4");
		return existing ? String(existing.turnover) : "41500";
	});
	const [formRetirementEnabled, setFormRetirementEnabled] = (0, import_react.useState)(cpuSettings.retirementEnabled);
	const [formNotes, setFormNotes] = (0, import_react.useState)("");
	const [v4DailySales, setV4DailySales] = (0, import_react.useState)(3600);
	const lastThresholdToastKeyRef = (0, import_react.useRef)("");
	const [selectedDashboardBracketId, setSelectedDashboardBracketId] = (0, import_react.useState)(null);
	const [selectedRecordIds, setSelectedRecordIds] = (0, import_react.useState)([]);
	const [simInputPeriod, setSimInputPeriod] = (0, import_react.useState)("quarterly");
	const [simTurnover, setSimTurnover] = (0, import_react.useState)(5e4);
	const [simRetirementOn, setSimRetirementOn] = (0, import_react.useState)(cpuSettings.retirementEnabled);
	const [taxContribChartMode, setTaxContribChartMode] = (0, import_react.useState)("stacked");
	const [taxContribScope, setTaxContribScope] = (0, import_react.useState)("all");
	const [estQuartersPerYear, setEstQuartersPerYear] = (0, import_react.useState)(4);
	const [estBracketId, setEstBracketId] = (0, import_react.useState)("");
	const [draftTaxRate, setDraftTaxRate] = (0, import_react.useState)(String(cpuSettings.taxRatePct));
	const [draftProfCoeff, setDraftProfCoeff] = (0, import_react.useState)(String(cpuSettings.professionCoeffPct));
	const [draftRetCoeff, setDraftRetCoeff] = (0, import_react.useState)(String(cpuSettings.retirementCoeff));
	const [draftAlertDays, setDraftAlertDays] = (0, import_react.useState)(String(cpuSettings.alertDaysBeforeDue));
	const [draftPriorDays, setDraftPriorDays] = (0, import_react.useState)(String(cpuSettings.priorAccumulatedDays));
	const [draftAnnualPatente, setDraftAnnualPatente] = (0, import_react.useState)(String(cpuSettings.annualPatenteTax || 0));
	const [draftRetDefault, setDraftRetDefault] = (0, import_react.useState)(cpuSettings.retirementEnabled);
	const [draftBrackets, setDraftBrackets] = (0, import_react.useState)(() => cpuSettings.cnssBrackets.map((b) => ({ ...b })));
	(0, import_react.useEffect)(() => {
		setDraftTaxRate(String(cpuSettings.taxRatePct));
		setDraftProfCoeff(String(cpuSettings.professionCoeffPct));
		setDraftRetCoeff(String(cpuSettings.retirementCoeff));
		setDraftAlertDays(String(cpuSettings.alertDaysBeforeDue));
		setDraftPriorDays(String(cpuSettings.priorAccumulatedDays));
		setDraftAnnualPatente(String(cpuSettings.annualPatenteTax || 0));
		setDraftRetDefault(cpuSettings.retirementEnabled);
		setDraftBrackets(cpuSettings.cnssBrackets.map((b) => ({ ...b })));
	}, [cpuSettings]);
	const showToast = (text, ok = true, warn = false) => {
		setToast({
			ok,
			warn,
			text
		});
		setTimeout(() => setToast(null), warn ? 5200 : 3500);
	};
	const sortedRecordsAsc = (0, import_react.useMemo)(() => {
		const qOrder = {
			Q1: 1,
			Q2: 2,
			Q3: 3,
			Q4: 4
		};
		return [...cpuRecords].sort((a, b) => a.year - b.year || qOrder[a.quarter] - qOrder[b.quarter]);
	}, [cpuRecords]);
	const sortedRecordsDesc = (0, import_react.useMemo)(() => [...sortedRecordsAsc].reverse(), [sortedRecordsAsc]);
	const activePreviewCalc = (0, import_react.useMemo)(() => {
		return calculateCpuBreakdown(Math.max(0, parseFloat(formTurnover) || 0), cpuSettings, formRetirementEnabled);
	}, [
		formTurnover,
		cpuSettings,
		formRetirementEnabled
	]);
	const latestRecord = sortedRecordsDesc[0];
	const projectionAndThresholdAnalysis = (0, import_react.useMemo)(() => {
		const coeffPct = Math.max(0, Number(cpuSettings.professionCoeffPct) || 6);
		const taxPct = Math.max(0, Number(cpuSettings.taxRatePct) || 10);
		const factor = coeffPct / 100 * (taxPct / 100);
		const retCoeff = Math.max(0, Number(cpuSettings.retirementCoeff) || 1.57);
		const nowMs = Date.now();
		const dayMs = 864e5;
		const last30Start = nowMs - 30 * dayMs;
		const prev30Start = nowMs - 60 * dayMs;
		let last30Sales = 0;
		let last30OrdersCount = 0;
		let prev30Sales = 0;
		orders.forEach((o) => {
			if (o.status !== "completed") return;
			const ms = new Date(o.date).getTime();
			if (!Number.isFinite(ms)) return;
			if (ms >= last30Start && ms <= nowMs) {
				last30Sales += Number(o.grandTotal) || 0;
				last30OrdersCount += 1;
			} else if (ms >= prev30Start && ms < last30Start) prev30Sales += Number(o.grandTotal) || 0;
		});
		const hasPosSalesLast30 = last30Sales > 0;
		const rawPosDailyAvg = Number((last30Sales / 30).toFixed(2));
		const fallbackDailyAvg = Number(((activePreviewCalc.turnover || 0) / 90).toFixed(2));
		const effectiveDailyAvg = hasPosSalesLast30 ? rawPosDailyAvg : fallbackDailyAvg;
		let growthRatePct = 0;
		if (prev30Sales > 0 && hasPosSalesLast30) growthRatePct = Number(((last30Sales - prev30Sales) / prev30Sales * 100).toFixed(1));
		else if (sortedRecordsAsc.length >= 2) {
			const prevQ = sortedRecordsAsc[sortedRecordsAsc.length - 2];
			const lastQ = sortedRecordsAsc[sortedRecordsAsc.length - 1];
			if (prevQ.turnover > 0) growthRatePct = Number(((lastQ.turnover - prevQ.turnover) / prevQ.turnover * 100).toFixed(1));
		}
		const currentAnnualTurnover = Number((activePreviewCalc.turnover * 4).toFixed(2));
		const projectedAnnualTurnover = Number((effectiveDailyAvg * 365).toFixed(2));
		const projectedCalc = calculateCpuBreakdown(projectedAnnualTurnover / 4, cpuSettings, formRetirementEnabled);
		const cappedGrowthRatio = Math.max(-.5, Math.min(1, growthRatePct / 100));
		const nextMonthDailyProjected = Number((effectiveDailyAvg * (1 + cappedGrowthRatio)).toFixed(2));
		const nextMonthTurnover = Number((nextMonthDailyProjected * 30).toFixed(2));
		const nextMonthAnnualized = Number((nextMonthTurnover * 12).toFixed(2));
		const nextMonthCalc = calculateCpuBreakdown(nextMonthAnnualized / 4, cpuSettings, formRetirementEnabled);
		const nextMonthProfitEst = Number((nextMonthTurnover * (coeffPct / 100)).toFixed(2));
		const nextMonthCpuTax = Number((nextMonthTurnover * factor).toFixed(2));
		const currentMonthTurnoverEst = Number((effectiveDailyAvg * 30).toFixed(2));
		const currentMonthProfitEst = Number((currentMonthTurnoverEst * (coeffPct / 100)).toFixed(2));
		const currentMonthCpuTax = Number((currentMonthTurnoverEst * factor).toFixed(2));
		const sortedBrackets = [...cpuSettings.cnssBrackets].sort((a, b) => a.minAnnualTax - b.minAnnualTax);
		const fifthBracketMaxTax = sortedBrackets.length >= 2 && sortedBrackets[sortedBrackets.length - 2]?.maxAnnualTax ? Number(sortedBrackets[sortedBrackets.length - 2].maxAnnualTax) : 1e4;
		const limitCaCeiling = factor > 0 ? Math.round(fifthBracketMaxTax / factor) : 1666665;
		const activeMatchedBracket = sortedBrackets[Math.max(0, sortedBrackets.findIndex((b) => b.id === activePreviewCalc.matchedBracket.id))] || sortedBrackets[0];
		const activeMonthlyAmoRef = Number((activeMatchedBracket?.monthlyAmo || 0).toFixed(2));
		const activeMonthlyRetRef = formRetirementEnabled ? Number((activeMonthlyAmoRef * retCoeff).toFixed(2)) : 0;
		const currentAnnualCpuTax = Number((currentAnnualTurnover * factor).toFixed(2));
		const bracketRows = sortedBrackets.map((b, idx) => {
			const minCa = idx === 0 || factor <= 0 ? 0 : Math.ceil(b.minAnnualTax / factor);
			const maxCa = b.maxAnnualTax !== null && factor > 0 ? Math.floor(b.maxAnnualTax / factor) : null;
			const minQuarterCa = Math.round(minCa / 4);
			const maxQuarterCa = maxCa !== null ? Math.round(maxCa / 4) : null;
			const minCpuTax = Number(b.minAnnualTax || 0);
			const maxCpuTax = b.maxAnnualTax !== null ? Number(b.maxAnnualTax) : null;
			const prevMax = idx > 0 && sortedBrackets[idx - 1].maxAnnualTax !== null && factor > 0 ? Math.floor((sortedBrackets[idx - 1].maxAnnualTax || 0) / factor) : 0;
			const span = maxCa !== null ? Math.max(1, maxCa - minCa) : Math.max(1, prevMax);
			const calcFillPct = (val) => {
				if (maxCa === null) {
					if (val <= prevMax) return 0;
					return Math.min(100, Number(((val - prevMax) / Math.max(1, prevMax * .5) * 100).toFixed(1)));
				}
				if (val >= maxCa) return 100;
				if (val <= minCa) return idx === 0 && val > 0 ? Math.min(100, Number((val / maxCa * 100).toFixed(1))) : 0;
				return Math.min(100, Math.max(2, Number(((val - minCa) / span * 100).toFixed(1))));
			};
			const pctCurrent = calcFillPct(currentAnnualTurnover);
			const pctProjected = calcFillPct(projectedAnnualTurnover);
			const isCurrentBracket = b.id === activePreviewCalc.matchedBracket.id;
			const isProjectedBracket = b.id === projectedCalc.matchedBracket.id;
			const isPassed = maxCa !== null && currentAnnualTurnover > maxCa;
			const remainingCaToCeiling = maxCa !== null ? Math.max(0, maxCa - currentAnnualTurnover) : 0;
			const remainingCpuToCeiling = maxCpuTax !== null ? Math.max(0, Number((maxCpuTax - currentAnnualCpuTax).toFixed(2))) : 0;
			const remainingDaysToCeiling = maxCa !== null && !isPassed && effectiveDailyAvg > 0 ? Math.max(0, Math.ceil(remainingCaToCeiling / effectiveDailyAvg)) : null;
			const monthlyAmo = Number((b.monthlyAmo || 0).toFixed(2));
			const monthlyRetFull = Number((monthlyAmo * retCoeff).toFixed(2));
			const quarterlyRetFull = Number((monthlyRetFull * 3).toFixed(2));
			const annualRetFull = Number((monthlyRetFull * 12).toFixed(2));
			const monthlyRet = formRetirementEnabled ? monthlyRetFull : 0;
			const quarterlyAmo = Number((monthlyAmo * 3).toFixed(2));
			const quarterlyRet = Number((monthlyRet * 3).toFixed(2));
			const quarterlyTotalContrib = Number(((monthlyAmo + monthlyRet) * 3).toFixed(2));
			const totalMonthlyProtection = Number((monthlyAmo + monthlyRet).toFixed(2));
			const deltaMonthlyAmo = Number((monthlyAmo - activeMonthlyAmoRef).toFixed(2));
			const deltaMonthlyRet = Number((monthlyRet - activeMonthlyRetRef).toFixed(2));
			const deltaMonthlyRetFull = Number((monthlyRetFull - Number((activeMonthlyAmoRef * retCoeff).toFixed(2))).toFixed(2));
			const deltaMonthlyTotal = Number((deltaMonthlyAmo + deltaMonthlyRet).toFixed(2));
			const deltaQuarterlyContrib = Number((deltaMonthlyTotal * 3).toFixed(2));
			const deltaAnnualContrib = Number((deltaMonthlyTotal * 12).toFixed(2));
			const statusTone = isPassed ? "passed" : pctCurrent >= 90 || pctProjected >= 95 ? "critical" : pctCurrent >= 70 || pctProjected >= 80 ? "approaching" : isCurrentBracket ? "safe" : "upcoming";
			const caUsageOfMaxPct = maxCa !== null && maxCa > 0 ? Number((currentAnnualTurnover / maxCa * 100).toFixed(1)) : 100;
			return {
				index: idx + 1,
				bracket: b,
				shortName: isAr ? `شطر ${idx + 1}` : `Tr. ${idx + 1}`,
				minCa,
				maxCa,
				minQuarterCa,
				maxQuarterCa,
				minCpuTax,
				maxCpuTax,
				pctCurrent,
				pctProjected,
				isCurrentBracket,
				isProjectedBracket,
				isPassed,
				remainingCaToCeiling,
				remainingCpuToCeiling,
				remainingDaysToCeiling,
				caUsageOfMaxPct,
				monthlyAmo,
				monthlyRet,
				monthlyRetFull,
				quarterlyAmo,
				quarterlyRet,
				quarterlyRetFull,
				annualRetFull,
				quarterlyTotalContrib,
				totalMonthlyProtection,
				deltaMonthlyAmo,
				deltaMonthlyRet,
				deltaMonthlyRetFull,
				deltaMonthlyTotal,
				deltaQuarterlyContrib,
				deltaAnnualContrib,
				statusTone
			};
		});
		const currentBracketIdx = Math.max(0, bracketRows.findIndex((r) => r.isCurrentBracket));
		const activeRow = bracketRows[currentBracketIdx];
		const nextRow = currentBracketIdx < bracketRows.length - 1 ? bracketRows[currentBracketIdx + 1] : null;
		const currentInBracketPct = activeRow?.maxCa ? Math.min(100, Number((currentAnnualTurnover / activeRow.maxCa * 100).toFixed(1))) : 100;
		const projectedInBracketPct = activeRow?.maxCa ? Math.min(200, Number((projectedAnnualTurnover / activeRow.maxCa * 100).toFixed(1))) : 100;
		const thresholdRiskPct = limitCaCeiling > 0 ? Number((currentAnnualTurnover / limitCaCeiling * 100).toFixed(1)) : 0;
		const projectedThresholdRiskPct = limitCaCeiling > 0 ? Number((projectedAnnualTurnover / limitCaCeiling * 100).toFixed(1)) : 0;
		const effectiveRiskPct = Math.max(thresholdRiskPct, projectedThresholdRiskPct);
		const riskZone = effectiveRiskPct >= 99 ? "danger" : effectiveRiskPct >= 90 ? "warning" : effectiveRiskPct >= 70 ? "moderate" : "safe";
		const chartRows = bracketRows.map((row) => ({
			name: row.shortName,
			fullLabel: row.bracket.label,
			amoMonthly: row.monthlyAmo,
			retMonthly: row.monthlyRet,
			totalMonthlyContrib: Number((row.monthlyAmo + row.monthlyRet).toFixed(2)),
			maxCaK: row.maxCa !== null ? Math.round(row.maxCa / 1e3) : Math.round(limitCaCeiling * 1.25 / 1e3),
			isCurrent: row.isCurrentBracket,
			isProjected: row.isProjectedBracket
		}));
		return {
			hasPosSalesLast30,
			last30Sales: Number(last30Sales.toFixed(2)),
			last30OrdersCount,
			rawPosDailyAvg,
			effectiveDailyAvg,
			growthRatePct,
			currentAnnualTurnover,
			projectedAnnualTurnover,
			projectedCalc,
			currentMonthTurnoverEst,
			currentMonthProfitEst,
			currentMonthCpuTax,
			nextMonthTurnover,
			nextMonthProfitEst,
			nextMonthCpuTax,
			nextMonthCalc,
			limitCaCeiling,
			thresholdRiskPct,
			projectedThresholdRiskPct,
			riskZone,
			bracketRows,
			activeRow,
			nextRow,
			currentInBracketPct,
			projectedInBracketPct,
			chartRows
		};
	}, [
		orders,
		cpuSettings,
		activePreviewCalc,
		formRetirementEnabled,
		sortedRecordsAsc,
		isAr
	]);
	(0, import_react.useEffect)(() => {
		const active = projectionAndThresholdAnalysis.activeRow;
		const next = projectionAndThresholdAnalysis.nextRow;
		if (!active || !next || !active.maxCa) return;
		const curPct = projectionAndThresholdAnalysis.currentInBracketPct;
		const projPct = projectionAndThresholdAnalysis.projectedInBracketPct;
		const nearingCurrent = curPct >= 85 && curPct < 100;
		const projectedToCross = projPct >= 90;
		if (!nearingCurrent && !projectedToCross) return;
		const triggerKey = `${active.bracket.id}-${nearingCurrent ? "cur" : "proj"}-${Math.round(Math.max(curPct, projPct) / 5)}`;
		if (lastThresholdToastKeyRef.current === triggerKey) return;
		lastThresholdToastKeyRef.current = triggerKey;
		const remaining = Math.max(0, Math.round(active.remainingCaToCeiling));
		const msg = isAr ? projectedToCross && projPct >= 100 ? `⚠️ تنبيه العتبة: التوقع السنوي (${projectionAndThresholdAnalysis.projectedAnnualTurnover.toLocaleString("en-US")} ${currencySymbol}) سيتجاوز ${active.shortName} نحو ${next.shortName} (AMO سيرتفع إلى ${next.monthlyAmo} ${currencySymbol}/شهر).` : `⚠️ تنبيه العتبة: رقم الأعمال يقترب من سقف ${active.shortName} (${Math.max(curPct, projPct).toFixed(0)}%) — متبقي ${remaining.toLocaleString("en-US")} ${currencySymbol} قبل الانتقال لـ ${next.shortName}.` : `⚠️ Threshold Alert: Approaching ceiling of ${active.shortName} (${Math.max(curPct, projPct).toFixed(0)}%). ${remaining.toLocaleString("en-US")} ${currencySymbol} left before AMO rises to ${next.monthlyAmo}/mo.`;
		showToast(msg, false, true);
	}, [
		projectionAndThresholdAnalysis.activeRow,
		projectionAndThresholdAnalysis.nextRow,
		projectionAndThresholdAnalysis.currentInBracketPct,
		projectionAndThresholdAnalysis.projectedInBracketPct,
		projectionAndThresholdAnalysis.projectedAnnualTurnover,
		currencySymbol,
		isAr
	]);
	const quarterChannelStats = (0, import_react.useMemo)(() => {
		const { start, end } = getQuarterDateRange(formYear, formQuarter);
		const startMs = (/* @__PURE__ */ new Date(start + "T00:00:00")).getTime();
		const endMs = (/* @__PURE__ */ new Date(end + "T23:59:59")).getTime();
		let posRevenue = 0;
		let posCount = 0;
		let remoteRevenue = 0;
		let remoteCount = 0;
		orders.forEach((o) => {
			if (o.status !== "completed") return;
			const ms = new Date(o.date).getTime();
			if (ms < startMs || ms > endMs) return;
			if (o.remoteOrderId) {
				remoteRevenue += o.grandTotal || 0;
				remoteCount += 1;
			} else {
				posRevenue += o.grandTotal || 0;
				posCount += 1;
			}
		});
		const total = posRevenue + remoteRevenue;
		const posPct = total > 0 ? Number((posRevenue / total * 100).toFixed(1)) : 0;
		const remotePct = total > 0 ? Number((remoteRevenue / total * 100).toFixed(1)) : 0;
		const rate = Math.max(0, cpuSettings.professionCoeffPct) / 100 * (Math.max(0, cpuSettings.taxRatePct) / 100);
		const posTaxEst = Number((posRevenue * rate).toFixed(2));
		const remoteTaxEst = Number((remoteRevenue * rate).toFixed(2));
		return {
			start,
			end,
			posRevenue,
			posCount,
			remoteRevenue,
			remoteCount,
			total,
			posPct,
			remotePct,
			posTaxEst,
			remoteTaxEst
		};
	}, [
		orders,
		formYear,
		formQuarter,
		cpuSettings.professionCoeffPct,
		cpuSettings.taxRatePct
	]);
	const pocketProfitSummary = (0, import_react.useMemo)(() => {
		const grossProfit = calculateSalesReport(orders, products).totalProfit;
		const totalExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0);
		const totalCpuObligations = cpuRecords.reduce((s, r) => s + (r.totalDue || 0), 0);
		const paidCpuObligations = cpuRecords.filter((r) => r.status === "paid").reduce((s, r) => s + (r.totalDue || 0), 0);
		const unpaidCpuObligations = Math.max(0, totalCpuObligations - paidCpuObligations);
		const annualPatente = Math.max(0, Number(cpuSettings.annualPatenteTax) || 0);
		return {
			grossProfit,
			totalExpenses,
			totalCpuObligations,
			paidCpuObligations,
			unpaidCpuObligations,
			annualPatente,
			netPocketProfit: grossProfit - totalExpenses - totalCpuObligations - annualPatente
		};
	}, [
		orders,
		products,
		expenses,
		cpuRecords,
		cpuSettings.annualPatenteTax
	]);
	const chartData = (0, import_react.useMemo)(() => {
		return sortedRecordsAsc.map((r) => ({
			period: `${r.year} ${r.quarter}`,
			turnover: r.turnover,
			tax: r.calculatedTax,
			amo: r.quarterlyAmo,
			retirement: r.retirementEnabled ? r.quarterlyRetirement : 0,
			paidTotal: r.status === "paid" ? r.totalDue : 0,
			dueTotal: r.totalDue
		}));
	}, [sortedRecordsAsc]);
	const taxContribChartData = (0, import_react.useMemo)(() => {
		return (taxContribScope === "paid" ? sortedRecordsAsc.filter((r) => r.status === "paid") : sortedRecordsAsc).map((r) => {
			const ret = r.retirementEnabled ? r.quarterlyRetirement : 0;
			const subscriptions = Number((r.quarterlyAmo + ret).toFixed(2));
			return {
				period: `${r.year} ${r.quarter}`,
				tax: Number(r.calculatedTax.toFixed(2)),
				amo: Number(r.quarterlyAmo.toFixed(2)),
				retirement: Number(ret.toFixed(2)),
				subscriptions,
				totalDue: Number(r.totalDue.toFixed(2)),
				status: r.status
			};
		});
	}, [sortedRecordsAsc, taxContribScope]);
	const taxContribDistribution = (0, import_react.useMemo)(() => {
		const totalTax = Number(taxContribChartData.reduce((sum, item) => sum + item.tax, 0).toFixed(2));
		const totalAmo = Number(taxContribChartData.reduce((sum, item) => sum + item.amo, 0).toFixed(2));
		const totalRet = Number(taxContribChartData.reduce((sum, item) => sum + item.retirement, 0).toFixed(2));
		const totalSubscriptions = Number((totalAmo + totalRet).toFixed(2));
		return {
			totalTax,
			totalAmo,
			totalRet,
			totalSubscriptions,
			grandTotal: Number((totalTax + totalSubscriptions).toFixed(2)),
			slices: [
				{
					id: "tax",
					name: isAr ? "الضريبة CPU" : "CPU Tax",
					value: totalTax,
					color: "#2563eb"
				},
				{
					id: "amo",
					name: isAr ? "اشتراك الصحة AMO" : "AMO Health",
					value: totalAmo,
					color: "#f59e0b"
				},
				{
					id: "retirement",
					name: isAr ? "اشتراك التقاعد CNSS" : "CNSS Retirement",
					value: totalRet,
					color: "#7c3aed"
				}
			].filter((s) => s.value > 0)
		};
	}, [taxContribChartData, isAr]);
	const effectiveSimQuarterlyTurnover = (0, import_react.useMemo)(() => {
		const raw = Math.max(0, Number(simTurnover) || 0);
		if (simInputPeriod === "monthly") return Number((raw * 3).toFixed(2));
		if (simInputPeriod === "annual") return Number((raw / 4).toFixed(2));
		if (simInputPeriod === "annual_cpu") {
			const factor = Math.max(0, cpuSettings.professionCoeffPct) / 100 * (Math.max(0, cpuSettings.taxRatePct) / 100);
			return factor > 0 ? Number((raw / (4 * factor)).toFixed(2)) : 0;
		}
		return raw;
	}, [
		simTurnover,
		simInputPeriod,
		cpuSettings.professionCoeffPct,
		cpuSettings.taxRatePct
	]);
	const simCalc = (0, import_react.useMemo)(() => simInputPeriod === "annual_cpu" ? calculateCpuBreakdownByAnnualTax(simTurnover, cpuSettings, simRetirementOn) : calculateCpuBreakdown(effectiveSimQuarterlyTurnover, cpuSettings, simRetirementOn), [
		simInputPeriod,
		simTurnover,
		effectiveSimQuarterlyTurnover,
		cpuSettings,
		simRetirementOn
	]);
	const simCalcNoRet = (0, import_react.useMemo)(() => simInputPeriod === "annual_cpu" ? calculateCpuBreakdownByAnnualTax(simTurnover, cpuSettings, false) : calculateCpuBreakdown(effectiveSimQuarterlyTurnover, cpuSettings, false), [
		simInputPeriod,
		simTurnover,
		effectiveSimQuarterlyTurnover,
		cpuSettings
	]);
	const simCalcWithRet = (0, import_react.useMemo)(() => simInputPeriod === "annual_cpu" ? calculateCpuBreakdownByAnnualTax(simTurnover, cpuSettings, true) : calculateCpuBreakdown(effectiveSimQuarterlyTurnover, cpuSettings, true), [
		simInputPeriod,
		simTurnover,
		effectiveSimQuarterlyTurnover,
		cpuSettings
	]);
	const nextBracketInfo = (0, import_react.useMemo)(() => {
		const sorted = [...cpuSettings.cnssBrackets].sort((a, b) => a.minAnnualTax - b.minAnnualTax);
		const curIdx = sorted.findIndex((b) => b.id === simCalc.matchedBracket.id);
		const nextB = curIdx >= 0 && curIdx < sorted.length - 1 ? sorted[curIdx + 1] : null;
		if (!nextB) return null;
		const annualTaxGap = Math.max(0, nextB.minAnnualTax - simCalc.annualizedTax);
		const coeffFactor = Math.max(0, cpuSettings.professionCoeffPct) / 100 * (Math.max(0, cpuSettings.taxRatePct) / 100);
		const quarterlyTurnoverGap = coeffFactor > 0 ? Number((annualTaxGap / (4 * coeffFactor)).toFixed(0)) : 0;
		const deltaMonthlyAmo = Number((nextB.monthlyAmo - simCalc.monthlyAmo).toFixed(2));
		const deltaQuarterlyTotal = Number((deltaMonthlyAmo * 3 * (simRetirementOn ? 1 + cpuSettings.retirementCoeff : 1)).toFixed(2));
		return {
			bracket: nextB,
			annualTaxGap: Number(annualTaxGap.toFixed(2)),
			quarterlyTurnoverGap,
			deltaMonthlyAmo,
			deltaQuarterlyTotal
		};
	}, [
		cpuSettings,
		simCalc,
		simRetirementOn
	]);
	const simulatorBracketCurve = (0, import_react.useMemo)(() => {
		return cpuSettings.cnssBrackets.map((b) => {
			const amoQ = Number((b.monthlyAmo * 3).toFixed(2));
			const retQ = simRetirementOn ? Number((b.monthlyAmo * cpuSettings.retirementCoeff * 3).toFixed(2)) : 0;
			return {
				id: b.id,
				name: b.label.split("(")[0].trim(),
				amoQ,
				retQ,
				isCurrent: b.id === simCalc.matchedBracket.id
			};
		});
	}, [
		cpuSettings.cnssBrackets,
		cpuSettings.retirementCoeff,
		simRetirementOn,
		simCalc.matchedBracket.id
	]);
	const simSensitivityCurve = (0, import_react.useMemo)(() => {
		const pointsSet = /* @__PURE__ */ new Set([
			1e4,
			2e4,
			4e4,
			75e3,
			12e4,
			2e5,
			35e4,
			6e5
		]);
		if (effectiveSimQuarterlyTurnover > 0) pointsSet.add(Math.round(effectiveSimQuarterlyTurnover));
		return Array.from(pointsSet).sort((a, b) => a - b).map((t) => {
			const c = calculateCpuBreakdown(t, cpuSettings, simRetirementOn);
			return {
				turnoverLabel: t >= 1e3 ? `${Math.round(t / 1e3)}k` : String(t),
				turnover: t,
				tax: c.quarterlyTax,
				amo: c.quarterlyAmo,
				retirement: c.quarterlyRetirement,
				totalDue: c.totalQuarterlyDue,
				isSimulated: Math.abs(t - Math.round(effectiveSimQuarterlyTurnover)) < 1
			};
		});
	}, [
		effectiveSimQuarterlyTurnover,
		cpuSettings,
		simRetirementOn
	]);
	const handleApplySimulationToDeclaration = () => {
		setFormTurnover(effectiveSimQuarterlyTurnover.toFixed(2));
		setFormRetirementEnabled(simRetirementOn);
		setSubTab("overview");
		if (settings.enableSoundEffects) playSound("success");
		showToast(isAr ? `✅ تم نقل رقم المعاملات المحاكى (${effectiveSimQuarterlyTurnover.toLocaleString("en-US")} ${currencySymbol}) إلى نموذج التصريح!` : `Applied simulated turnover (${effectiveSimQuarterlyTurnover.toLocaleString("en-US")}) to form!`);
	};
	const handleImportPosSalesForQuarter = () => {
		const { start, end } = getQuarterDateRange(formYear, formQuarter);
		const startMs = (/* @__PURE__ */ new Date(start + "T00:00:00")).getTime();
		const endMs = (/* @__PURE__ */ new Date(end + "T23:59:59")).getTime();
		const revenueSum = orders.filter((o) => {
			if (o.status !== "completed") return false;
			const ms = new Date(o.date).getTime();
			return ms >= startMs && ms <= endMs;
		}).reduce((sum, o) => sum + (o.grandTotal || 0), 0);
		setFormTurnover(revenueSum.toFixed(2));
		if (settings.enableSoundEffects) playSound("beep");
		showToast(isAr ? `تم استيراد رقم المعاملات من مبيعات التطبيق (${start} ← ${end}): ${revenueSum.toFixed(2)} ${currencySymbol}` : `Imported POS sales for ${formYear}-${formQuarter}: ${revenueSum.toFixed(2)} ${currencySymbol}`);
	};
	const handleSaveQuarterTurnover = (e) => {
		e.preventDefault();
		const saved = upsertCpuQuarterTurnover(formYear, formQuarter, Math.max(0, parseFloat(formTurnover) || 0), formRetirementEnabled, formNotes.trim() || void 0);
		showToast(isAr ? `✅ تم حساب وحفظ ${saved.year}-${saved.quarter}: المجموع الكلي ${saved.totalDue.toFixed(2)} ${currencySymbol}` : `Saved ${saved.year}-${saved.quarter}: Total ${saved.totalDue.toFixed(2)} ${currencySymbol}`);
	};
	const handleToggleRowSelection = (id) => {
		setSelectedRecordIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
	};
	const handleDownloadCpuPdf = () => {
		const targetRecords = selectedRecordIds.length > 0 ? sortedRecordsAsc.filter((r) => selectedRecordIds.includes(r.id)) : sortedRecordsAsc;
		const res = generateAndDownloadCpuTaxPdf({
			records: targetRecords,
			cpuSettings,
			retirementSummary: retirementProgress,
			settings,
			currencySymbol,
			language,
			titleSuffix: selectedRecordIds.length > 0 ? isAr ? `${targetRecords.length} تريمستر محدد` : `${targetRecords.length} selected` : isAr ? "كامل التريمسترات" : "All Quarters"
		});
		if (settings.enableSoundEffects) playSound("success");
		showToast(isAr ? `📄 تم تحميل تقرير PDF: ${res.filename}` : `Downloaded PDF: ${res.filename}`);
	};
	const handleExportFec = async () => {
		if (!(await exportFecCsvFile({
			orders,
			expenses,
			supplierInvoices,
			cpuRecords
		})).exported) {
			if (settings.enableSoundEffects) playSound("error");
			showToast("ماكاين حتى بيع باش تصدرو", false, true);
			return;
		}
		if (settings.enableSoundEffects) playSound("success");
		showToast("تم تصدير ملف FEC بنجاح ✅");
	};
	const handleGlobalRetirementToggle = () => {
		const next = !formRetirementEnabled;
		setFormRetirementEnabled(next);
		setSimRetirementOn(next);
		updateCpuSettings({ retirementEnabled: next });
		showToast(next ? isAr ? "✅ تم تفعيل احتساب بريم التقاعد (CNSS × 1.57) في المجموع" : "Retirement calculation enabled" : isAr ? "⏸️ تم إيقاف بريم التقاعد — لن يُحسب في المجموع الكلي" : "Retirement calculation disabled");
	};
	const handleSaveCpuSettingsTab = (e) => {
		e.preventDefault();
		updateCpuSettings({
			taxRatePct: Math.max(0, parseFloat(draftTaxRate) || 10),
			professionCoeffPct: Math.max(0, parseFloat(draftProfCoeff) || 6),
			retirementCoeff: Math.max(0, parseFloat(draftRetCoeff) || 1.57),
			alertDaysBeforeDue: Math.max(1, parseInt(draftAlertDays, 10) || 7),
			priorAccumulatedDays: Math.max(0, parseInt(draftPriorDays, 10) || 0),
			annualPatenteTax: Math.max(0, parseFloat(draftAnnualPatente) || 0),
			retirementEnabled: draftRetDefault,
			cnssBrackets: draftBrackets
		});
		setFormRetirementEnabled(draftRetDefault);
		setSimRetirementOn(draftRetDefault);
		showToast(isAr ? "✅ تم حفظ إعدادات ضرائبي CPU وجدول CNSS والرسم المهني بنجاح" : "CPU & Patente settings saved");
	};
	const handleUpdateBracketField = (idx, field, value) => {
		setDraftBrackets((prev) => prev.map((b, i) => {
			if (i !== idx) return b;
			if (field === "label") return {
				...b,
				label: value
			};
			if (field === "maxAnnualTax") return {
				...b,
				maxAnnualTax: value === "" ? null : Math.max(0, parseFloat(value) || 0)
			};
			return {
				...b,
				[field]: Math.max(0, parseFloat(value) || 0)
			};
		}));
	};
	const handleAddBracket = () => {
		const last = draftBrackets[draftBrackets.length - 1];
		const nextMin = last ? (last.maxAnnualTax ?? last.minAnnualTax + 1e4) + .01 : 0;
		setDraftBrackets((prev) => [...prev, {
			id: `cnss-${Date.now()}`,
			label: isAr ? `الشريحة ${prev.length + 1}` : `Bracket ${prev.length + 1}`,
			minAnnualTax: Number(nextMin.toFixed(2)),
			maxAnnualTax: null,
			monthlyAmo: last ? last.monthlyAmo + 200 : 100
		}]);
	};
	const handleResetDefaultBrackets = () => {
		setDraftTaxRate("10");
		setDraftProfCoeff("6");
		setDraftRetCoeff("1.57");
		setDraftAlertDays("7");
		setDraftAnnualPatente("0");
		setDraftBrackets(DEFAULT_CNSS_BRACKETS.map((b) => ({ ...b })));
		showToast(isAr ? "تمت استعادة الجدول والمعاملات الافتراضية (اضغط حفظ للتأكيد)" : "Restored defaults");
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
					className: "text-xl font-black text-slate-900 dark:text-white flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ضرائبي CPU — المساهمة المهنية الموحدة و CNSS" : "CPU Tax, AMO & CNSS Retirement" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
					children: isAr ? `AMO كيتحسب على مبلغ الضريبة CPU السنوية (ماشي رقم المعاملات) · التقاعد = AMO × ${cpuSettings.retirementCoeff} · التريمستر = CPU + (AMO × 3) + (التقاعد × 3)` : `AMO is calculated from Annual CPU Tax (not turnover) · Retirement = AMO × ${cpuSettings.retirementCoeff} · Total = CPU + AMO×3 + Ret×3`
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleGlobalRetirementToggle,
							className: `px-3.5 py-2 rounded-xl text-xs font-black border flex items-center gap-2 transition-colors ${formRetirementEnabled ? "bg-violet-50 dark:bg-violet-950/50 border-violet-300 dark:border-violet-800 text-violet-800 dark:text-violet-300" : "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Power, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? formRetirementEnabled ? "التقاعد: مفعّل (×" + cpuSettings.retirementCoeff + ")" : "التقاعد: متوقف (لا يُحسب)" : formRetirementEnabled ? "Retirement: ON" : "Retirement: OFF" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowAccountingModal(true),
							className: "px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير المحاسبة (TVA + ICE)" : "Accounting Export (TVA + ICE)" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => void handleExportFec(),
							className: "px-4 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-black flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "📁 تصدير FEC" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleDownloadCpuPdf,
							className: "px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 shadow-sm transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 text-emerald-400 dark:text-white" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [isAr ? "تحميل التقرير PDF" : "Download PDF Report", selectedRecordIds.length > 0 ? ` (${selectedRecordIds.length})` : ""] })]
						})
					]
				})]
			}),
			toast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `px-4 py-3 rounded-2xl text-xs font-bold border flex items-center gap-2.5 shadow-sm ${toast.warn ? "bg-amber-50 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200" : toast.ok ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"}`,
				children: [toast.warn ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 text-amber-600 shrink-0" }) : toast.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-emerald-600 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-4 h-4 text-rose-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: toast.text })]
			}),
			cpuAlerts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start sm:items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 animate-pulse",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BellRing, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-xs font-black text-amber-950 dark:text-amber-200",
						children: isAr ? `تنبيه موعد دفع CPU (${cpuSettings.alertDaysBeforeDue} أيام قبل الأجل أو متأخر)` : `CPU Payment Alert (${cpuSettings.alertDaysBeforeDue}d reminder)`
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-xs text-amber-800 dark:text-amber-300 mt-0.5 space-y-0.5",
						children: cpuAlerts.map((a) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "font-semibold",
							children: [
								a.year,
								" - ",
								getQuarterLabel(a.quarter, language),
								" ·",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono font-black",
									children: [
										a.totalDue.toFixed(2),
										" ",
										currencySymbol
									]
								}),
								" ",
								"·",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: a.isOverdue ? "text-rose-700 dark:text-rose-300 font-black" : "font-bold",
									children: a.isOverdue ? isAr ? `متأخر بـ ${Math.abs(a.daysLeft)} يوم (الاستحقاق: ${a.dueDate})` : `Overdue by ${Math.abs(a.daysLeft)}d` : a.daysLeft === 0 ? isAr ? "آخر يوم للدفع اليوم!" : "Due today!" : isAr ? `باقي ${a.daysLeft} يوم للدفع (${a.dueDate})` : `${a.daysLeft} days left (${a.dueDate})`
								})
							]
						}, a.recordId))
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => markCpuQuarterPaid(cpuAlerts[0].recordId, true),
					className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-xs shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `لقد دفعت (${cpuAlerts[0].year}-${cpuAlerts[0].quarter})` : "Mark as Paid" })]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900/60 shadow-2xs flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-center justify-between text-xs font-bold text-blue-700 dark:text-blue-300",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الضريبة CPU (للتريمستر)" : "CPU Tax (Quarterly)" })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums",
									children: [
										activePreviewCalc.quarterlyTax.toFixed(2),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-blue-600",
											children: currencySymbol
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] text-slate-500 mt-1 font-mono tabular-nums",
									children: isAr ? `CPU السنوية (أساس الشطر): ${activePreviewCalc.annualizedTax.toFixed(2)} ${currencySymbol}` : `Annual CPU (base): ${activePreviewCalc.annualizedTax.toFixed(2)} ${currencySymbol}`
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 shadow-2xs flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeartPulse, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-center justify-between text-xs font-bold text-amber-700 dark:text-amber-300",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الصحة AMO (×3 أشهر)" : "AMO Health (Quarterly)" })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums",
									children: [
										activePreviewCalc.quarterlyAmo.toFixed(2),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-amber-600",
											children: currencySymbol
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-slate-500 mt-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono font-bold text-amber-700 dark:text-amber-300",
											children: [
												activePreviewCalc.monthlyAmo.toFixed(0),
												" ",
												currencySymbol,
												"/",
												isAr ? "شهر" : "mo",
												" × 3"
											]
										}),
										" ",
										"· ",
										projectionAndThresholdAnalysis.activeRow?.shortName || activePreviewCalc.matchedBracket.label.split("(")[0].trim()
									]
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-4 rounded-2xl border shadow-2xs transition-colors flex items-start gap-3 ${formRetirementEnabled ? "bg-white dark:bg-slate-900 border-violet-200 dark:border-violet-900/60" : "bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-80"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-11 h-11 rounded-xl bg-violet-100 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-1 text-xs font-bold text-violet-700 dark:text-violet-300",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "truncate",
										children: isAr ? `التقاعد (×${cpuSettings.retirementCoeff})` : "CNSS Retirement"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: handleGlobalRetirementToggle,
										className: `px-2 py-0.5 rounded-lg text-[10px] font-black border shrink-0 ${formRetirementEnabled ? "bg-violet-600 text-white border-violet-600" : "bg-white dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700"}`,
										children: formRetirementEnabled ? isAr ? "مفعّل ✓" : "ON" : isAr ? "متوقف" : "OFF"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums",
									children: [
										activePreviewCalc.quarterlyRetirement.toFixed(2),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-violet-600",
											children: currencySymbol
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] text-slate-500 mt-1 font-mono tabular-nums",
									children: formRetirementEnabled ? `${activePreviewCalc.monthlyRetirement.toFixed(2)} ${currencySymbol}/${isAr ? "شهر" : "mo"} × 3` : isAr ? "متوقف — غير محسوب في المجموع" : "Excluded from total"
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-emerald-600 text-white shadow-sm flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Coins, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-center justify-between text-xs font-bold text-emerald-100",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المجموع (CPU + AMO + التقاعد)" : "Total (CPU + AMO + Ret)" })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl font-black mt-1 font-mono tabular-nums",
									children: [
										activePreviewCalc.totalQuarterlyDue.toFixed(2),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-emerald-100",
											children: currencySymbol
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] text-emerald-100 mt-1 font-mono tabular-nums",
									children: activePreviewCalc.annualPatenteTax > 0 ? isAr ? `مع الباتنتا (÷4): ${activePreviewCalc.combinedQuarterlyWithPatente.toFixed(2)} ${currencySymbol}` : `With Patente: ${activePreviewCalc.combinedQuarterlyWithPatente.toFixed(2)} ${currencySymbol}` : `${isAr ? "المعادل الشهري:" : "Monthly eq.:"} ${activePreviewCalc.totalMonthlyEquivalent.toFixed(2)} ${currencySymbol}`
								})
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 md:grid-cols-3 gap-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-4 h-4" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-slate-500",
								children: isAr ? "رقم الأعمال الحالي (المعدّل السنوي)" : "Current Annualized Turnover"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-base font-black font-mono text-slate-900 dark:text-white tabular-nums",
								children: [
									projectionAndThresholdAnalysis.currentAnnualTurnover.toLocaleString("en-US"),
									" ",
									currencySymbol
								]
							})] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-black text-slate-700 dark:text-slate-300",
							children: projectionAndThresholdAnalysis.activeRow?.shortName
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900/60 flex items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, { className: "w-4 h-4" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-sky-700 dark:text-sky-300",
								children: isAr ? `التوقع السنوي (${projectionAndThresholdAnalysis.effectiveDailyAvg.toFixed(0)} ${currencySymbol}/يوم × 365)` : `Annual Projection (${projectionAndThresholdAnalysis.effectiveDailyAvg.toFixed(0)}/day × 365)`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-base font-black font-mono text-slate-900 dark:text-white tabular-nums",
								children: [
									projectionAndThresholdAnalysis.projectedAnnualTurnover.toLocaleString("en-US", { maximumFractionDigits: 0 }),
									" ",
									currencySymbol
								]
							})] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: `px-2 py-0.5 rounded-lg text-[10px] font-black font-mono ${projectionAndThresholdAnalysis.growthRatePct >= 0 ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300" : "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300"}`,
							children: [
								projectionAndThresholdAnalysis.growthRatePct >= 0 ? "+" : "",
								projectionAndThresholdAnalysis.growthRatePct,
								"%"
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${projectionAndThresholdAnalysis.riskZone === "danger" ? "bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800" : projectionAndThresholdAnalysis.riskZone === "warning" ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800" : "bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${projectionAndThresholdAnalysis.riskZone === "danger" ? "bg-rose-600 text-white" : projectionAndThresholdAnalysis.riskZone === "warning" ? "bg-amber-500 text-white" : "bg-emerald-600 text-white"}`,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Gauge, { className: "w-4 h-4" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-slate-600 dark:text-slate-300",
								children: isAr ? `العتبة القصوى (${projectionAndThresholdAnalysis.limitCaCeiling.toLocaleString("en-US")})` : `Max Ceiling (${projectionAndThresholdAnalysis.limitCaCeiling.toLocaleString("en-US")})`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-black text-slate-900 dark:text-white mt-0.5",
								children: projectionAndThresholdAnalysis.riskZone === "danger" ? isAr ? "⛔ خطر عالي - تجاوز / قرب العتبة القصوى" : "⛔ High Risk — Ceiling Reached" : projectionAndThresholdAnalysis.riskZone === "warning" ? isAr ? "⚠️ خطر متوسط - قربتي للعتبة" : "⚠️ Warning — Approaching Limit" : projectionAndThresholdAnalysis.riskZone === "moderate" ? isAr ? "✅ خطر منخفض - نمو مزيان" : "✅ Low Risk — Healthy Growth" : isAr ? "✅ آمن 100% - بعيد عن العتبة" : "✅ 100% Safe"
							})] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "font-mono text-sm font-black text-slate-900 dark:text-white tabular-nums",
							children: [projectionAndThresholdAnalysis.projectedThresholdRiskPct.toFixed(1), "%"]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit",
				children: [
					{
						id: "overview",
						label: isAr ? "التصريح والجدول والرسوم البيانية" : "Trimesters & Charts",
						icon: TrendingUp
					},
					{
						id: "simulator",
						label: isAr ? "محاكاة رقم المعاملات المتوقع" : "Turnover Simulator",
						icon: Sparkles
					},
					{
						id: "retirement",
						label: isAr ? "جدول وبرامج التقاعد (1320 / 3240 يوم)" : "Retirement Schedule (1320 / 3240d)",
						icon: Award
					},
					{
						id: "settings",
						label: isAr ? "إعدادات CPU وجدول CNSS" : "CPU & CNSS Settings",
						icon: SlidersHorizontal
					}
				].map((tab) => {
					const Icon = tab.icon;
					const active = subTab === tab.id;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setSubTab(tab.id),
						className: `px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${active ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tab.label })]
					}, tab.id);
				})
			}),
			subTab === "overview" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: handleSaveQuarterTurnover,
							className: "lg:col-span-4 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-center justify-between",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إدخال رقم المعاملات في التريمستر" : "Enter Quarterly Turnover" })]
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
										children: isAr ? "السنة" : "Year"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
										value: formYear,
										onChange: (e) => setFormYear(Number(e.target.value)),
										className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl",
										children: [
											currentYear - 1,
											currentYear,
											currentYear + 1,
											2026
										].filter((v, i, a) => a.indexOf(v) === i).sort().map((y) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: y,
											children: y
										}, y))
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
										children: isAr ? "التريمستر" : "Quarter"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: formQuarter,
										onChange: (e) => setFormQuarter(e.target.value),
										className: "w-full px-3 py-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "Q1",
												children: getQuarterLabel("Q1", language)
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "Q2",
												children: getQuarterLabel("Q2", language)
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "Q3",
												children: getQuarterLabel("Q3", language)
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "Q4",
												children: getQuarterLabel("Q4", language)
											})
										]
									})] })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 mb-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setFormInputScope("quarterly"),
												className: `px-2 py-1 rounded-md transition-colors ${formInputScope === "quarterly" ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs" : "text-slate-500"}`,
												children: isAr ? "تريمستر" : "Quarterly"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setFormInputScope("annual"),
												className: `px-2 py-1 rounded-md transition-colors ${formInputScope === "annual" ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs" : "text-slate-500"}`,
												children: isAr ? "رقم الأعمال السنوي (÷4)" : "Annual (÷4)"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: handleImportPosSalesForQuarter,
											className: "text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownToLine, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استيراد المبيعات" : "Import POS" })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
										children: formInputScope === "annual" ? isAr ? `رقم الأعمال السنوي (${currencySymbol}) *` : `Annual Turnover (${currencySymbol}) *` : isAr ? `رقم المعاملات في التريمستر (${currencySymbol}) *` : `Quarterly Turnover (${currencySymbol}) *`
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										step: "any",
										min: "0",
										required: true,
										value: formInputScope === "annual" ? String(Number(((parseFloat(formTurnover) || 0) * 4).toFixed(2))) : formTurnover,
										onChange: (e) => {
											const val = e.target.value;
											if (formInputScope === "annual") setFormTurnover(String(Number((Math.max(0, parseFloat(val) || 0) / 4).toFixed(2))));
											else setFormTurnover(val);
										},
										className: "w-full px-3.5 py-2.5 text-base font-mono font-black bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-300 dark:border-emerald-800 rounded-xl tabular-nums"
									}),
									formInputScope === "annual" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-emerald-700 dark:text-emerald-400 font-mono mt-1",
										children: [
											isAr ? "حصة التريمستر (÷4):" : "Quarterly share (÷4):",
											" ",
											activePreviewCalc.turnover.toLocaleString("en-US"),
											" ",
											currencySymbol
										]
									})
								] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-extrabold text-slate-900 dark:text-white",
										children: isAr ? "احتساب بريم التقاعد (اختياري)" : "Include CNSS Retirement"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-slate-500",
										children: isAr ? `التقاعد = AMO × ${cpuSettings.retirementCoeff} (يُضاف للمجموع عند التشغيل)` : `Retirement = AMO × ${cpuSettings.retirementCoeff}`
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setFormRetirementEnabled((p) => !p),
										className: `w-12 h-6 rounded-full transition-colors relative shrink-0 ${formRetirementEnabled ? "bg-violet-600" : "bg-slate-300 dark:bg-slate-700"}`,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${formRetirementEnabled ? "translate-x-6.5 rtl:-translate-x-6.5" : "translate-x-0.5 rtl:-translate-x-0.5"}` })
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: formNotes,
									onChange: (e) => setFormNotes(e.target.value),
									placeholder: isAr ? "ملاحظة اختيارية لهذا التريمستر..." : "Optional note...",
									className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-900 text-white space-y-1 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between text-[11px] text-slate-400 pb-1 border-b border-slate-800",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الضريبة CPU السنوية (أساس AMO):" : "Annual CPU (AMO Base):" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-bold text-slate-200",
												children: [
													activePreviewCalc.annualizedTax.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-slate-300",
												children: isAr ? "الضريبة CPU (للتريمستر):" : "CPU Tax:"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-bold text-sky-400",
												children: [
													activePreviewCalc.quarterlyTax.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-slate-300",
												children: isAr ? `الصحة AMO (${activePreviewCalc.monthlyAmo.toFixed(0)} × 3 أشهر):` : `AMO (${activePreviewCalc.monthlyAmo.toFixed(0)} × 3):`
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-bold text-amber-400",
												children: [
													activePreviewCalc.quarterlyAmo.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-slate-300",
												children: isAr ? `التقاعد (${activePreviewCalc.monthlyRetirement.toFixed(2)} × 3 أشهر):` : "Retire (3 mo):"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono font-bold text-violet-300",
												children: formRetirementEnabled ? `${activePreviewCalc.quarterlyRetirement.toFixed(2)} ${currencySymbol}` : isAr ? "0.00 (متوقف)" : "0.00 (OFF)"
											})]
										}),
										activePreviewCalc.annualPatenteTax > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-slate-300",
												children: isAr ? "الرسم المهني - الباتنتا (÷4):" : "Patente (Quarterly):"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-bold text-rose-300",
												children: [
													activePreviewCalc.quarterlyPatenteTax.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "pt-1.5 border-t border-slate-700 flex justify-between font-black text-sm",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المجموع (CPU + AMO + التقاعد):" : "Total (CPU + AMO + Ret):" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-emerald-400",
												children: [
													activePreviewCalc.totalQuarterlyDue.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										activePreviewCalc.annualPatenteTax > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between text-[11px] text-amber-300 font-bold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الإجمالي شاملاً حصة الباتنتا:" : "Combined w/ Patente:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono",
												children: [
													activePreviewCalc.combinedQuarterlyWithPatente.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									className: "w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ واحتساب التريمستر" : "Save & Calculate Quarter" })]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-8 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تطور رقم المعاملات والمبالغ الضريبية و CNSS عبر التريمسترات" : "Turnover & CPU/CNSS Payments Evolution Across Trimesters" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-slate-500 mt-0.5",
										children: isAr ? "مقارنة رقم المعاملات مع الضريبة المدفوعة ومستحقات الصحة والتقاعد" : "Comparing turnover against tax, AMO & retirement contributions"
									})] })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-72 w-full",
									dir: "ltr",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
										width: "100%",
										height: "100%",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ComposedChart, {
											data: chartData,
											margin: {
												top: 10,
												right: 12,
												left: 0,
												bottom: 4
											},
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
													strokeDasharray: "3 3",
													stroke: isDark ? "#1e293b" : "#e2e8f0",
													opacity: isDark ? .85 : .5
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
													dataKey: "period",
													tick: {
														fontSize: 11,
														fill: isDark ? "#b7c6db" : "#64748b"
													},
													axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
													yAxisId: "left",
													tick: {
														fontSize: 11,
														fill: isDark ? "#b7c6db" : "#64748b"
													},
													axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
													yAxisId: "right",
													orientation: "right",
													tick: {
														fontSize: 11,
														fill: isDark ? "#34d399" : "#059669"
													},
													axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { contentStyle: {
													backgroundColor: "#0f172a",
													border: "none",
													borderRadius: "12px",
													color: "#ffffff",
													fontSize: "12px"
												} }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { wrapperStyle: { fontSize: "11px" } }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
													yAxisId: "left",
													dataKey: "turnover",
													name: isAr ? "رقم المعاملات" : "Turnover",
													fill: "#cbd5e1",
													radius: [
														6,
														6,
														0,
														0
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
													yAxisId: "right",
													dataKey: "tax",
													name: isAr ? "الضريبة CPU" : "CPU Tax",
													fill: "#2563eb",
													radius: [
														6,
														6,
														0,
														0
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
													yAxisId: "right",
													dataKey: "amo",
													name: isAr ? "الصحة AMO" : "AMO",
													fill: "#f59e0b",
													radius: [
														6,
														6,
														0,
														0
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
													yAxisId: "right",
													dataKey: "retirement",
													name: isAr ? "التقاعد CNSS" : "Retirement",
													fill: "#7c3aed",
													radius: [
														6,
														6,
														0,
														0
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
													yAxisId: "right",
													type: "monotone",
													dataKey: "paidTotal",
													name: isAr ? "المدفوع فعلياً" : "Paid Total",
													stroke: "#10b981",
													strokeWidth: 3,
													dot: { r: 4 }
												})
											]
										})
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-black text-emerald-950 dark:text-emerald-200",
											children: isAr ? "محاكاة سريعة لرقم معاملات مستقبلي متوقع" : "Quick Future Turnover Simulator"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] text-emerald-800 dark:text-emerald-300 font-mono tabular-nums",
											children: [
												isAr ? "الضريبة:" : "Tax:",
												" ",
												simCalc.quarterlyTax.toFixed(0),
												" · AMO: ",
												simCalc.quarterlyAmo.toFixed(0),
												" · ",
												isAr ? "التقاعد:" : "Ret:",
												" ",
												simCalc.quarterlyRetirement.toFixed(0),
												" →",
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-black",
													children: [
														simCalc.totalQuarterlyDue.toFixed(2),
														" ",
														currencySymbol
													]
												})
											]
										})] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											min: "0",
											step: "1000",
											value: simTurnover,
											onChange: (e) => {
												setSimInputPeriod("quarterly");
												setSimTurnover(Math.max(0, Number(e.target.value) || 0));
											},
											className: "w-32 px-3 py-1.5 text-xs font-mono font-black bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl tabular-nums",
											title: isAr ? "أدخل رقم معاملات متوقع" : "Expected turnover"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setSubTab("simulator"),
											className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المحاكي التفصيلي" : "Full Simulator" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3.5 h-3.5" })]
										})]
									})]
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "xl:col-span-7 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Target, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "لوحة الشطور الضريبية الستة — المسافة المتبقية وتأثير AMO والتقاعد" : "6-Bracket Thresholds Dashboard (Remaining Distance & AMO/Retirement Impact)" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-slate-500 mt-0.5",
											children: isAr ? "انقر على أي شطر لمقارنة الفارق الدقيق في AMO والتقاعد والمسافة المتبقية رقم أعمالاً وضريبةً" : "Click any bracket to inspect exact AMO/Retirement impact & remaining CA/CPU distance"
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-1.5 text-[10px] font-bold",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
													children: isAr ? "● آمن / مكتمل" : "● Safe"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
													children: isAr ? "● اقتراب ≥70%" : "● ≥70%"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
													children: isAr ? "● حرج ≥90%" : "● ≥90%"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800",
													children: isAr ? "│ التوقع السنوي" : "│ Projected"
												})
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-2.5",
										children: projectionAndThresholdAnalysis.bracketRows.map((row) => {
											const isSelected = (selectedDashboardBracketId || projectionAndThresholdAnalysis.nextRow?.bracket.id || projectionAndThresholdAnalysis.activeRow?.bracket.id) === row.bracket.id;
											const barColor = row.statusTone === "critical" ? "bg-gradient-to-r from-rose-500 to-rose-600" : row.statusTone === "approaching" ? "bg-gradient-to-r from-amber-400 to-amber-500" : row.statusTone === "safe" ? "bg-gradient-to-r from-emerald-500 to-emerald-600" : row.statusTone === "passed" ? "bg-emerald-600/75" : "bg-slate-400 dark:bg-slate-600";
											const pctTextTone = row.statusTone === "critical" ? "text-rose-600 dark:text-rose-400" : row.statusTone === "approaching" ? "text-amber-600 dark:text-amber-400" : row.statusTone === "safe" || row.statusTone === "passed" ? "text-emerald-700 dark:text-emerald-400" : "text-slate-500";
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setSelectedDashboardBracketId(row.bracket.id),
												className: `w-full text-start p-3 rounded-2xl border transition-all ${isSelected ? "bg-emerald-50/75 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-600 ring-2 ring-emerald-200/80 dark:ring-emerald-900/60 shadow-xs" : row.isCurrentBracket ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-700" : row.isProjectedBracket ? "bg-sky-50/50 dark:bg-sky-950/20 border-sky-200 dark:border-sky-800 hover:border-sky-400" : "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"}`,
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex flex-wrap items-center gap-1.5",
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-black text-slate-900 dark:text-white",
																	children: row.shortName
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: "text-[11px] font-mono text-slate-500 dark:text-slate-400",
																	children: [
																		"(",
																		row.maxCa !== null ? `${row.minCa.toLocaleString("en-US")} – ${row.maxCa.toLocaleString("en-US")} ${currencySymbol}` : `> ${row.minCa.toLocaleString("en-US")} ${currencySymbol}`,
																		")"
																	]
																}),
																row.isCurrentBracket && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black",
																	children: isAr ? "موقعك الحالي" : "Current"
																}),
																row.isProjectedBracket && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-black",
																	children: isAr ? "توقعك السنوي" : "Projected"
																}),
																!row.isCurrentBracket && row.deltaMonthlyTotal !== 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: `px-2 py-0.5 rounded-md text-[10px] font-mono font-black ${row.deltaMonthlyTotal > 0 ? "bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300" : "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300"}`,
																	children: [
																		row.deltaMonthlyTotal > 0 ? "+" : "",
																		row.deltaMonthlyTotal.toFixed(0),
																		" ",
																		currencySymbol,
																		"/",
																		isAr ? "ش فرق" : "mo Δ"
																	]
																})
															]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-2 font-mono text-[11px] tabular-nums",
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: "font-bold text-amber-700 dark:text-amber-400",
																	children: [
																		"AMO: ",
																		row.monthlyAmo.toFixed(0),
																		"/",
																		isAr ? "ش" : "mo"
																	]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "text-slate-300 dark:text-slate-600",
																	children: "|"
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: "font-bold text-violet-700 dark:text-violet-300",
																	children: [
																		isAr ? "تقاعد:" : "Ret:",
																		" ",
																		row.monthlyRet.toFixed(2),
																		"/",
																		isAr ? "ش" : "mo"
																	]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: `font-black ${pctTextTone}`,
																	children: [row.pctCurrent.toFixed(0), "%"]
																})
															]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "relative w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden",
														children: [
															row.pctProjected > row.pctCurrent && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "absolute inset-y-0 left-0 rounded-full bg-sky-300/60 dark:bg-sky-700/45 transition-all duration-300",
																style: { width: `${row.pctProjected}%` }
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: `relative h-full rounded-full transition-all duration-300 ${barColor}`,
																style: { width: `${row.pctCurrent}%` }
															}),
															row.pctProjected > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "absolute top-0 bottom-0 w-1 bg-sky-600 dark:bg-sky-400 shadow-xs",
																style: { left: `calc(${Math.min(99, row.pctProjected)}% - 2px)` },
																title: isAr ? `التوقع السنوي: ${projectionAndThresholdAnalysis.projectedAnnualTurnover.toLocaleString("en-US")} ${currencySymbol}` : `Projected: ${projectionAndThresholdAnalysis.projectedAnnualTurnover}`
															})
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 font-mono",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: row.maxCa !== null ? row.isPassed ? isAr ? "تم تجاوز هذا الشطر (100%)" : "Passed (100%)" : isAr ? `المتبقي للسقف: ${row.remainingCaToCeiling.toLocaleString("en-US")} ${currencySymbol} (${row.remainingCpuToCeiling.toFixed(0)} CPU${row.remainingDaysToCeiling !== null ? ` · ~${row.remainingDaysToCeiling} يوم` : ""})` : `Left: ${row.remainingCaToCeiling.toLocaleString("en-US")} ${currencySymbol} (${row.remainingCpuToCeiling.toFixed(0)} CPU${row.remainingDaysToCeiling !== null ? ` · ~${row.remainingDaysToCeiling}d` : ""})` : isAr ? "الشطر الأعلى (مفتوح فوق 1,666,665)" : "Top Bracket (> 1,666,665)" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "font-bold text-slate-700 dark:text-slate-300",
															children: [
																isAr ? "التريمستر (AMO+تقاعد):" : "Q (AMO+Ret):",
																" ",
																row.quarterlyTotalContrib.toFixed(2),
																" ",
																currencySymbol
															]
														})]
													})
												]
											}, row.bracket.id);
										})
									}),
									(() => {
										const inspected = projectionAndThresholdAnalysis.bracketRows.find((r) => r.bracket.id === (selectedDashboardBracketId || projectionAndThresholdAnalysis.nextRow?.bracket.id || projectionAndThresholdAnalysis.activeRow?.bracket.id)) || projectionAndThresholdAnalysis.activeRow;
										if (!inspected) return null;
										const targetAnnualCa = inspected.maxCa !== null ? inspected.minCa === 0 ? Math.round(inspected.maxCa * .6) : Math.round((inspected.minCa + inspected.maxCa) / 2) : Math.round(inspected.minCa * 1.15);
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3.5 rounded-2xl bg-slate-900 dark:bg-slate-950 text-white border border-slate-800 space-y-2.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xs font-black flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `أثر ${inspected.shortName} المباشر على AMO والتقاعد` : `${inspected.shortName} Direct AMO & Retirement Impact` })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => {
														setSimInputPeriod("annual");
														setSimTurnover(targetAnnualCa);
														setSubTab("simulator");
														if (settings.enableSoundEffects) playSound("beep");
													},
													className: "px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black inline-flex items-center gap-1 transition-colors",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "محاكاة هذا الشطر" : "Simulate Bracket" })]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "p-2 rounded-xl bg-white/5 border border-white/10",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "text-[10px] font-sans text-slate-400",
																children: isAr ? "تأثير AMO (شهر / 3ش)" : "AMO (Mo / 3Mo)"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "font-black text-amber-400 mt-0.5",
																children: [
																	inspected.monthlyAmo.toFixed(0),
																	" / ",
																	inspected.quarterlyAmo.toFixed(0),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "text-[10px] text-slate-300",
																children: inspected.deltaMonthlyAmo === 0 ? isAr ? "نفس الشطر الحالي" : "Same as current" : `${inspected.deltaMonthlyAmo > 0 ? "+" : ""}${inspected.deltaMonthlyAmo.toFixed(0)} ${currencySymbol}/${isAr ? "ش" : "mo"}`
															})
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "p-2 rounded-xl bg-white/5 border border-white/10",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "text-[10px] font-sans text-slate-400",
																children: isAr ? "تأثير التقاعد (شهر / 3ش)" : "Ret (Mo / 3Mo)"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "font-black text-violet-300 mt-0.5",
																children: [
																	inspected.monthlyRet.toFixed(2),
																	" / ",
																	inspected.quarterlyRet.toFixed(2)
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "text-[10px] text-slate-300",
																children: inspected.deltaMonthlyRet === 0 ? isAr ? "نفس الشطر الحالي" : "Same as current" : `${inspected.deltaMonthlyRet > 0 ? "+" : ""}${inspected.deltaMonthlyRet.toFixed(2)} ${currencySymbol}/${isAr ? "ش" : "mo"}`
															})
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "p-2 rounded-xl bg-white/5 border border-white/10",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "text-[10px] font-sans text-slate-400",
																children: isAr ? "فارق الالتزام الربع سنوي" : "Quarterly Impact Δ"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: `font-black mt-0.5 ${inspected.deltaQuarterlyContrib > 0 ? "text-rose-400" : inspected.deltaQuarterlyContrib < 0 ? "text-emerald-400" : "text-slate-200"}`,
																children: [
																	inspected.deltaQuarterlyContrib > 0 ? "+" : "",
																	inspected.deltaQuarterlyContrib.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "text-[10px] text-slate-400",
																children: isAr ? `السنوي: ${inspected.deltaAnnualContrib > 0 ? "+" : ""}${inspected.deltaAnnualContrib.toFixed(0)} ${currencySymbol}` : `Yr: ${inspected.deltaAnnualContrib.toFixed(0)}`
															})
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "p-2 rounded-xl bg-white/5 border border-white/10",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "text-[10px] font-sans text-slate-400",
																children: isAr ? "المسافة المتبقية" : "Distance Left"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "font-black text-sky-300 mt-0.5",
																children: inspected.maxCa !== null ? inspected.isPassed ? isAr ? "مُجتاز (100%)" : "Passed" : `${inspected.remainingCaToCeiling.toLocaleString("en-US")} ${currencySymbol}` : isAr ? "مفتوح" : "Open"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "text-[10px] text-slate-400",
																children: inspected.remainingDaysToCeiling !== null ? isAr ? `~${inspected.remainingDaysToCeiling} يوم عمل متبقي` : `~${inspected.remainingDaysToCeiling}d at pace` : isAr ? `CPU: ${inspected.minCpuTax}–${inspected.maxCpuTax ?? "∞"}` : `CPU: ${inspected.minCpuTax}–${inspected.maxCpuTax ?? "∞"}`
															})
														]
													})
												]
											})]
										});
									})()
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "xl:col-span-5 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs flex flex-col justify-between",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "w-4 h-4 text-violet-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مخطط الشطور الستة وموقع التوقع السنوي" : "Interactive 6-Bracket Position & Projection Chart" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-slate-500 mt-0.5",
										children: isAr ? "توزيع اشتراكات AMO والتقاعد الشهرية عبر الشطور الستة مع تحديد موقعك الحالي والمتوقع" : "Monthly AMO & retirement scale across all 6 brackets with current & projected markers"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-64 w-full",
										dir: "ltr",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
											width: "100%",
											height: "100%",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ComposedChart, {
												data: projectionAndThresholdAnalysis.chartRows,
												margin: {
													top: 14,
													right: 12,
													left: 0,
													bottom: 4
												},
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
														strokeDasharray: "3 3",
														stroke: isDark ? "#1e293b" : "#e2e8f0",
														opacity: isDark ? .85 : .5
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
														dataKey: "name",
														tick: {
															fontSize: 11,
															fill: isDark ? "#b7c6db" : "#64748b"
														},
														axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
														tick: {
															fontSize: 10,
															fill: isDark ? "#b7c6db" : "#64748b"
														},
														axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
														if (!active || !payload || !payload.length) return null;
														const row = payload[0].payload;
														return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 font-mono border border-slate-700",
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																	className: "font-sans font-bold text-slate-100",
																	children: row.fullLabel
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																	className: "text-amber-400",
																	children: [
																		"AMO: ",
																		row.amoMonthly,
																		" ",
																		currencySymbol,
																		"/",
																		isAr ? "ش" : "mo"
																	]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																	className: "text-violet-300",
																	children: [
																		isAr ? "التقاعد:" : "Ret:",
																		" ",
																		row.retMonthly,
																		" ",
																		currencySymbol,
																		"/",
																		isAr ? "ش" : "mo"
																	]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																	className: "text-emerald-400 font-black pt-1 border-t border-slate-700",
																	children: [
																		isAr ? "المجموع الشهري:" : "Total/mo:",
																		" ",
																		row.totalMonthlyContrib,
																		" ",
																		currencySymbol
																	]
																})
															]
														});
													} }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { wrapperStyle: { fontSize: "11px" } }),
													projectionAndThresholdAnalysis.activeRow && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
														x: projectionAndThresholdAnalysis.activeRow.shortName,
														stroke: "#10b981",
														strokeWidth: 2.5,
														strokeDasharray: "4 4",
														label: {
															value: isAr ? "الحالي" : "Now",
															position: "top",
															fill: "#10b981",
															fontSize: 10,
															fontWeight: 700
														}
													}),
													(() => {
														const projRow = projectionAndThresholdAnalysis.bracketRows.find((r) => r.isProjectedBracket);
														if (!projRow) return null;
														return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
															x: projRow.shortName,
															stroke: "#0284c7",
															strokeWidth: 2,
															strokeDasharray: "2 2",
															label: {
																value: isAr ? "التوقع" : "Proj.",
																position: "insideTopRight",
																fill: "#0284c7",
																fontSize: 10,
																fontWeight: 700
															}
														});
													})(),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
														dataKey: "amoMonthly",
														stackId: "cnss",
														name: isAr ? "AMO / شهر" : "AMO/mo",
														radius: [
															0,
															0,
															0,
															0
														],
														children: projectionAndThresholdAnalysis.chartRows.map((entry, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
															fill: entry.isCurrent ? "#d97706" : entry.isProjected ? "#0284c7" : "#f59e0b",
															opacity: entry.isCurrent || entry.isProjected ? 1 : .65
														}, `amo-cell-${i}`))
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
														dataKey: "retMonthly",
														stackId: "cnss",
														name: isAr ? "التقاعد / شهر" : "Ret/mo",
														radius: [
															6,
															6,
															0,
															0
														],
														children: projectionAndThresholdAnalysis.chartRows.map((entry, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
															fill: entry.isCurrent ? "#6d28d9" : entry.isProjected ? "#38bdf8" : "#8b5cf6",
															opacity: entry.isCurrent || entry.isProjected ? 1 : .65
														}, `ret-cell-${i}`))
													})
												]
											})
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3 text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-slate-500",
												children: isAr ? "الشطر الحالي" : "Current Bracket"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-black text-emerald-700 dark:text-emerald-400 mt-0.5",
												children: [
													projectionAndThresholdAnalysis.activeRow?.shortName,
													" ·",
													" ",
													activePreviewCalc.monthlyAmo.toFixed(0),
													" ",
													currencySymbol,
													" AMO"
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[10px] font-mono text-slate-500",
												children: [
													isAr ? "التقاعد:" : "Ret:",
													" ",
													activePreviewCalc.monthlyRetirement.toFixed(2),
													" ",
													currencySymbol
												]
											})
										] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-sky-600 dark:text-sky-400",
												children: isAr ? "شطر التوقع السنوي" : "Projected Bracket"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-black text-sky-700 dark:text-sky-300 mt-0.5",
												children: [
													projectionAndThresholdAnalysis.bracketRows.find((r) => r.isProjectedBracket)?.shortName,
													" ·",
													" ",
													projectionAndThresholdAnalysis.projectedCalc.monthlyAmo.toFixed(0),
													" ",
													currencySymbol,
													" AMO"
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[10px] font-mono text-slate-500",
												children: [
													isAr ? "التقاعد:" : "Ret:",
													" ",
													projectionAndThresholdAnalysis.projectedCalc.monthlyRetirement.toFixed(2),
													" ",
													currencySymbol
												]
											})
										] })]
									})
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
									className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 text-sky-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الجدول التحليلي لتوقعات الشهر القادم (حسب معدل النمو اليومي)" : "Next Month Analytical Forecast Table (By Daily Growth Rate)" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 mt-0.5",
									children: isAr ? `متوسط المبيعات اليومي (آخر 30 يوم): ${projectionAndThresholdAnalysis.effectiveDailyAvg.toFixed(2)} ${currencySymbol}/يوم · معدل النمو: ${projectionAndThresholdAnalysis.growthRatePct >= 0 ? "+" : ""}${projectionAndThresholdAnalysis.growthRatePct}%` : `Daily Avg (30d): ${projectionAndThresholdAnalysis.effectiveDailyAvg.toFixed(2)} ${currencySymbol}/d · Growth: ${projectionAndThresholdAnalysis.growthRatePct}%`
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "px-3 py-1 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-xs font-black text-sky-700 dark:text-sky-300 font-mono",
									children: [
										isAr ? "توقع الشهر القادم:" : "Next Month:",
										" ",
										projectionAndThresholdAnalysis.nextMonthTurnover.toLocaleString("en-US"),
										" ",
										currencySymbol
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-start border-collapse text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
										className: "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-start",
												children: isAr ? "الفترة / المقارنة" : "Period"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-end",
												children: isAr ? "رقم الأعمال الشهري" : "Monthly CA"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-end",
												children: isAr ? "الربح المفترض (6%)" : "Assumed Profit"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-end",
												children: isAr ? "الضريبة CPU (0.6%)" : "CPU Tax"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-center",
												children: isAr ? "الشطر المتوقع" : "Bracket"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-end",
												children: isAr ? "الصحة AMO / شهر" : "AMO / mo"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-end",
												children: isAr ? "التقاعد / شهر" : "Retire / mo"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-end",
												children: isAr ? "مجموع الالتزام الشهري" : "Total Monthly"
											})
										] })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", {
										className: "divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 px-3 font-sans font-bold text-slate-700 dark:text-slate-300",
												children: isAr ? "الوتيرة الحالية (آخر 30 يوم)" : "Current Pace (Last 30d)"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end font-bold",
												children: [
													projectionAndThresholdAnalysis.currentMonthTurnoverEst.toLocaleString("en-US"),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end text-emerald-700 dark:text-emerald-400",
												children: [
													projectionAndThresholdAnalysis.currentMonthProfitEst.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end text-blue-600 font-bold",
												children: [
													projectionAndThresholdAnalysis.currentMonthCpuTax.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 px-3 text-center font-sans font-bold",
												children: projectionAndThresholdAnalysis.projectedCalc.matchedBracket.label.split("(")[0].trim()
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end text-amber-700 dark:text-amber-400 font-bold",
												children: [
													projectionAndThresholdAnalysis.projectedCalc.monthlyAmo.toFixed(0),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end text-violet-700 dark:text-violet-300 font-bold",
												children: [
													projectionAndThresholdAnalysis.projectedCalc.monthlyRetirement.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end font-black text-slate-900 dark:text-white",
												children: [
													(projectionAndThresholdAnalysis.currentMonthCpuTax + projectionAndThresholdAnalysis.projectedCalc.monthlyAmo + projectionAndThresholdAnalysis.projectedCalc.monthlyRetirement).toFixed(2),
													" ",
													currencySymbol
												]
											})
										] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "bg-sky-50/60 dark:bg-sky-950/25 font-bold",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-2.5 px-3 font-sans font-black text-sky-800 dark:text-sky-300",
													children: isAr ? "توقع الشهر القادم (مع النمو)" : "Next Month Forecast"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-3 text-end font-black text-slate-900 dark:text-white",
													children: [
														projectionAndThresholdAnalysis.nextMonthTurnover.toLocaleString("en-US"),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-3 text-end text-emerald-700 dark:text-emerald-400",
													children: [
														projectionAndThresholdAnalysis.nextMonthProfitEst.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-3 text-end text-blue-600 font-black",
													children: [
														projectionAndThresholdAnalysis.nextMonthCpuTax.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-2.5 px-3 text-center font-sans",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-black",
														children: projectionAndThresholdAnalysis.nextMonthCalc.matchedBracket.label.split("(")[0].trim()
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-3 text-end text-amber-700 dark:text-amber-400 font-black",
													children: [
														projectionAndThresholdAnalysis.nextMonthCalc.monthlyAmo.toFixed(0),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-3 text-end text-violet-700 dark:text-violet-300 font-black",
													children: [
														projectionAndThresholdAnalysis.nextMonthCalc.monthlyRetirement.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-3 text-end font-black text-sky-700 dark:text-sky-300",
													children: [
														(projectionAndThresholdAnalysis.nextMonthCpuTax + projectionAndThresholdAnalysis.nextMonthCalc.monthlyAmo + projectionAndThresholdAnalysis.nextMonthCalc.monthlyRetirement).toFixed(2),
														" ",
														currencySymbol
													]
												})
											]
										})]
									})]
								})
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-7 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs flex flex-col justify-between",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-start justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "w-4 h-4 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رسم بياني للضريبة والاشتراكات (CPU · AMO · التقاعد)" : "Tax & Social Contributions Chart (CPU · AMO · CNSS)" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-slate-500 mt-0.5",
										children: isAr ? "مقارنة صافية بين مبلغ الضريبة CPU واشتراكات الصحة والتقاعد CNSS لكل تريمستر" : "Clear comparison between CPU tax, AMO health, and CNSS retirement per quarter"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-[11px] font-bold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setTaxContribScope("all"),
												className: `px-2.5 py-1 rounded-lg transition-colors ${taxContribScope === "all" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-500"}`,
												children: isAr ? "الكل" : "All"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setTaxContribScope("paid"),
												className: `px-2.5 py-1 rounded-lg transition-colors ${taxContribScope === "paid" ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs" : "text-slate-500"}`,
												children: isAr ? "المدفوعة" : "Paid"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-[11px] font-bold",
											children: [
												{
													id: "stacked",
													label: isAr ? "مكدس" : "Stacked"
												},
												{
													id: "grouped",
													label: isAr ? "متجاور" : "Grouped"
												},
												{
													id: "area",
													label: isAr ? "منحنى" : "Trend"
												}
											].map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setTaxContribChartMode(m.id),
												className: `px-2.5 py-1 rounded-lg transition-colors ${taxContribChartMode === m.id ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs" : "text-slate-500"}`,
												children: m.label
											}, m.id))
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-3 gap-2.5 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/60",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-blue-700 dark:text-blue-300",
												children: isAr ? "إجمالي الضريبة CPU" : "Total CPU Tax"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-mono font-black text-sm text-slate-900 dark:text-white mt-0.5 tabular-nums",
												children: [
													taxContribDistribution.totalTax.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-amber-700 dark:text-amber-300",
												children: isAr ? "مجموع الاشتراكات (CNSS)" : "Total Subscriptions"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-mono font-black text-sm text-slate-900 dark:text-white mt-0.5 tabular-nums",
												children: [
													taxContribDistribution.totalSubscriptions.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-emerald-700 dark:text-emerald-300",
												children: isAr ? "الإجمالي الكلي" : "Grand Total"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-mono font-black text-sm text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums",
												children: [
													taxContribDistribution.grandTotal.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-64 w-full",
									dir: "ltr",
									children: taxContribChartData.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-full flex items-center justify-center text-xs text-slate-400",
										children: isAr ? "لا توجد سجلات تريمستر مطابقة للتصفية الحالية" : "No quarters matching current filter"
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
										width: "100%",
										height: "100%",
										children: taxContribChartMode === "area" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(AreaChart, {
											data: taxContribChartData,
											margin: {
												top: 10,
												right: 10,
												left: 0,
												bottom: 4
											},
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
													strokeDasharray: "3 3",
													stroke: isDark ? "#1e293b" : "#e2e8f0",
													opacity: isDark ? .85 : .5
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
													dataKey: "period",
													tick: {
														fontSize: 11,
														fill: isDark ? "#b7c6db" : "#64748b"
													},
													axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
													tick: {
														fontSize: 11,
														fill: isDark ? "#b7c6db" : "#64748b"
													},
													axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
													if (!active || !payload || !payload.length) return null;
													const d = payload[0].payload;
													return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 font-mono border border-slate-700",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "font-bold text-slate-200 font-sans mb-1",
																children: d.period
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-sky-400",
																children: [
																	isAr ? "الضريبة CPU:" : "Tax:",
																	" ",
																	d.tax.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-amber-400",
																children: [
																	isAr ? "اشتراك الصحة AMO:" : "AMO:",
																	" ",
																	d.amo.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-violet-300",
																children: [
																	isAr ? "اشتراك التقاعد:" : "Retirement:",
																	" ",
																	d.retirement.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "pt-1 border-t border-slate-700 text-emerald-400 font-black",
																children: [
																	isAr ? "المجموع:" : "Total:",
																	" ",
																	d.totalDue.toFixed(2),
																	" ",
																	currencySymbol
																]
															})
														]
													});
												} }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { wrapperStyle: { fontSize: "11px" } }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Area, {
													type: "monotone",
													dataKey: "tax",
													stackId: "due",
													name: isAr ? "الضريبة CPU" : "CPU Tax",
													stroke: "#2563eb",
													fill: "#2563eb",
													fillOpacity: .65
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Area, {
													type: "monotone",
													dataKey: "amo",
													stackId: "due",
													name: isAr ? "اشتراك الصحة AMO" : "AMO",
													stroke: "#f59e0b",
													fill: "#f59e0b",
													fillOpacity: .65
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Area, {
													type: "monotone",
													dataKey: "retirement",
													stackId: "due",
													name: isAr ? "اشتراك التقاعد CNSS" : "Retirement",
													stroke: "#7c3aed",
													fill: "#7c3aed",
													fillOpacity: .65
												})
											]
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
											data: taxContribChartData,
											margin: {
												top: 10,
												right: 10,
												left: 0,
												bottom: 4
											},
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
													strokeDasharray: "3 3",
													stroke: isDark ? "#1e293b" : "#e2e8f0",
													opacity: isDark ? .85 : .5
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
													dataKey: "period",
													tick: {
														fontSize: 11,
														fill: isDark ? "#b7c6db" : "#64748b"
													},
													axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
													tick: {
														fontSize: 11,
														fill: isDark ? "#b7c6db" : "#64748b"
													},
													axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
													if (!active || !payload || !payload.length) return null;
													const d = payload[0].payload;
													return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 font-mono border border-slate-700",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "font-bold text-slate-200 font-sans mb-1",
																children: d.period
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-sky-400",
																children: [
																	isAr ? "الضريبة CPU:" : "Tax:",
																	" ",
																	d.tax.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-amber-400",
																children: [
																	isAr ? "اشتراك الصحة AMO:" : "AMO:",
																	" ",
																	d.amo.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-violet-300",
																children: [
																	isAr ? "اشتراك التقاعد:" : "Retirement:",
																	" ",
																	d.retirement.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "pt-1 border-t border-slate-700 text-emerald-400 font-black",
																children: [
																	isAr ? "المجموع:" : "Total:",
																	" ",
																	d.totalDue.toFixed(2),
																	" ",
																	currencySymbol
																]
															})
														]
													});
												} }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { wrapperStyle: { fontSize: "11px" } }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
													dataKey: "tax",
													stackId: taxContribChartMode === "stacked" ? "due" : void 0,
													name: isAr ? "الضريبة CPU" : "CPU Tax",
													fill: "#2563eb",
													radius: taxContribChartMode === "stacked" ? [
														0,
														0,
														0,
														0
													] : [
														6,
														6,
														0,
														0
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
													dataKey: "amo",
													stackId: taxContribChartMode === "stacked" ? "due" : void 0,
													name: isAr ? "اشتراك الصحة AMO" : "AMO",
													fill: "#f59e0b",
													radius: taxContribChartMode === "stacked" ? [
														0,
														0,
														0,
														0
													] : [
														6,
														6,
														0,
														0
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
													dataKey: "retirement",
													stackId: taxContribChartMode === "stacked" ? "due" : void 0,
													name: isAr ? "اشتراك التقاعد CNSS" : "Retirement",
													fill: "#7c3aed",
													radius: [
														6,
														6,
														0,
														0
													]
												})
											]
										})
									})
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-5 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs flex flex-col justify-between",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
									className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartPie, { className: "w-4 h-4 text-violet-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "توزيع الضريبة مقابل الاشتراكات" : "Tax vs Subscriptions Share" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 mt-0.5",
									children: isAr ? "حصة كل من الضريبة وبريم الصحة وبريم التقاعد من المجموع الكلي" : "Percentage share of CPU tax, AMO health & retirement"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "relative h-52 w-full",
									dir: "ltr",
									children: taxContribDistribution.slices.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-full flex items-center justify-center text-xs text-slate-400",
										children: isAr ? "لا توجد بيانات كافية للرسم الدائري" : "No data available"
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
										width: "100%",
										height: "100%",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(PieChart, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pie, {
											data: taxContribDistribution.slices,
											dataKey: "value",
											nameKey: "name",
											cx: "50%",
											cy: "50%",
											innerRadius: 56,
											outerRadius: 84,
											paddingAngle: 3,
											children: taxContribDistribution.slices.map((slice) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, { fill: slice.color }, slice.id))
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
											if (!active || !payload || !payload.length) return null;
											const entry = payload[0].payload;
											const pct = taxContribDistribution.grandTotal > 0 ? (entry.value / taxContribDistribution.grandTotal * 100).toFixed(1) : "0";
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "bg-slate-900 text-white px-3 py-2 rounded-xl shadow-xl text-xs font-mono border border-slate-700",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-sans font-bold text-slate-200",
													children: entry.name
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-black text-emerald-400 mt-0.5",
													children: [
														Number(entry.value).toFixed(2),
														" ",
														currencySymbol,
														" (",
														pct,
														"%)"
													]
												})]
											});
										} })] })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] font-bold text-slate-400",
												children: isAr ? "الإجمالي" : "Total"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-sm font-black font-mono text-slate-900 dark:text-white tabular-nums",
												children: taxContribDistribution.grandTotal.toFixed(0)
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] font-bold text-emerald-600",
												children: currencySymbol
											})
										]
									})] })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "space-y-2.5 text-xs",
									children: [
										{
											id: "tax",
											label: isAr ? "الضريبة المهنية CPU" : "CPU Tax",
											val: taxContribDistribution.totalTax,
											barClass: "bg-blue-600",
											dotClass: "bg-blue-600"
										},
										{
											id: "amo",
											label: isAr ? "اشتراك الصحة (AMO)" : "AMO Health",
											val: taxContribDistribution.totalAmo,
											barClass: "bg-amber-500",
											dotClass: "bg-amber-500"
										},
										{
											id: "ret",
											label: isAr ? "اشتراك التقاعد (CNSS)" : "CNSS Retirement",
											val: taxContribDistribution.totalRet,
											barClass: "bg-violet-600",
											dotClass: "bg-violet-600"
										}
									].map((row) => {
										const pct = taxContribDistribution.grandTotal > 0 ? row.val / taxContribDistribution.grandTotal * 100 : 0;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-2.5 h-2.5 rounded-full ${row.dotClass}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: row.label })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono font-black text-slate-900 dark:text-white tabular-nums",
													children: [
														row.val.toFixed(2),
														" ",
														currencySymbol,
														" ",
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-[10px] font-bold text-slate-400",
															children: [
																"(",
																pct.toFixed(1),
																"%)"
															]
														})
													]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: `h-full rounded-full ${row.barClass} transition-all duration-300`,
													style: { width: `${Math.min(100, pct).toFixed(1)}%` }
												})
											})]
										}, row.id);
									})
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-6 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs flex flex-col justify-between",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-start justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeftRight, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `تفصيل مبيعات التريمستر (${formYear} ${formQuarter}): حضوري مقابل عن بعد` : `Quarter Channel Split (${formYear} ${formQuarter})` })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-slate-500 mt-0.5",
										children: isAr ? `من ${quarterChannelStats.start} إلى ${quarterChannelStats.end}` : `${quarterChannelStats.start} → ${quarterChannelStats.end}`
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleImportPosSalesForQuarter,
										className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center gap-1.5 shadow-2xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownToLine, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استيراد المجموع للضريبة" : "Import Total" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-3 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نقطة البيع الحضورية (POS)" : "In-Store POS" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono text-emerald-600 dark:text-emerald-400",
													children: [quarterChannelStats.posPct, "%"]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-lg font-black font-mono text-slate-900 dark:text-white tabular-nums",
												children: [
													quarterChannelStats.posRevenue.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-slate-500 flex items-center justify-between font-mono",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													quarterChannelStats.posCount,
													" ",
													isAr ? "فاتورة" : "inv"
												] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-sky-600 dark:text-sky-400 font-bold",
													children: ["CPU ≈ ", quarterChannelStats.posTaxEst.toFixed(2)]
												})]
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-300",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "البيع عن بعد / واتساب" : "Remote / WhatsApp" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono",
													children: [quarterChannelStats.remotePct, "%"]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-lg font-black font-mono text-emerald-800 dark:text-emerald-300 tabular-nums",
												children: [
													quarterChannelStats.remoteRevenue.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-emerald-700/80 dark:text-emerald-300/80 flex items-center justify-between font-mono",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													quarterChannelStats.remoteCount,
													" ",
													isAr ? "طلب" : "orders"
												] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-sky-700 dark:text-sky-300 font-bold",
													children: ["CPU ≈ ", quarterChannelStats.remoteTaxEst.toFixed(2)]
												})]
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-full bg-slate-800 dark:bg-sky-500 transition-all duration-300",
											style: { width: `${quarterChannelStats.posPct}%` }
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-full bg-emerald-500 transition-all duration-300",
											style: { width: `${quarterChannelStats.remotePct}%` }
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between text-[11px] font-bold text-slate-500 font-mono",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المجموع الموحّد للتريمستر:" : "Combined Quarter Total:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-900 dark:text-white font-black",
											children: [
												quarterChannelStats.total.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `lg:col-span-6 p-5 rounded-3xl border shadow-xs flex flex-col justify-between space-y-4 ${pocketProfitSummary.netPocketProfit >= 0 ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/80" : "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/80"}`,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صافي الربح الحقيقي في الجيب (بعد المصاريف والضرائب)" : "Real Net Pocket Profit" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
										children: isAr ? "الربح الإجمالي للمبيعات − مصاريف المحل − واجبات الضريبة CPU والصحة والتقاعد" : "Gross sales profit minus store expenses and CPU/AMO/CNSS obligations"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `text-2xl font-black font-mono tabular-nums ${pocketProfitSummary.netPocketProfit >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
										children: [
											pocketProfitSummary.netPocketProfit >= 0 ? "+" : "",
											pocketProfitSummary.netPocketProfit.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/70",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-slate-500",
												children: isAr ? "(+) أرباح المبيعات" : "(+) Gross Profit"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-mono font-black text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums",
												children: ["+", pocketProfitSummary.grossProfit.toFixed(2)]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/70",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-slate-500",
												children: isAr ? "(-) مصاريف المحل" : "(-) Expenses"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-mono font-black text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums",
												children: ["-", pocketProfitSummary.totalExpenses.toFixed(2)]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/70",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-slate-500",
												children: isAr ? "(-) CPU + CNSS" : "(-) CPU + CNSS"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-mono font-black text-indigo-700 dark:text-indigo-400 mt-0.5 tabular-nums",
												children: ["-", pocketProfitSummary.totalCpuObligations.toFixed(2)]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/70",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-slate-500",
												children: isAr ? "(-) الباتنتا السنوية" : "(-) Annual Patente"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-mono font-black text-amber-700 dark:text-amber-400 mt-0.5 tabular-nums",
												children: ["-", pocketProfitSummary.annualPatente.toFixed(2)]
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `المدفوع من التزامات CPU/CNSS: ${pocketProfitSummary.paidCpuObligations.toFixed(2)} ${currencySymbol}` : `Paid CPU/CNSS: ${pocketProfitSummary.paidCpuObligations.toFixed(2)} ${currencySymbol}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-amber-700 dark:text-amber-300 font-mono",
										children: isAr ? `متبقي للأداء: ${pocketProfitSummary.unpaidCpuObligations.toFixed(2)} ${currencySymbol}` : `Pending: ${pocketProfitSummary.unpaidCpuObligations.toFixed(2)} ${currencySymbol}`
									})]
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm font-black text-slate-900 dark:text-white",
								children: isAr ? "سجل التريمسترات — الضريبة، الصحة AMO والتقاعد" : "Quarterly CPU Tax & CNSS Records"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-500 mt-0.5",
								children: isAr ? "حدد التريمسترات المطلوبة لتحميل تقرير PDF مخصص، أو اضغط \"لقد دفعت\" لتسجيل الأداء وإضافة 90 يوم للتقاعد." : "Select quarters for PDF export or click \"I Paid\" to log payment and earn 90 retirement days."
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSelectedRecordIds(selectedRecordIds.length === sortedRecordsDesc.length ? [] : sortedRecordsDesc.map((r) => r.id)),
									className: "px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800",
									children: selectedRecordIds.length === sortedRecordsDesc.length ? isAr ? "إلغاء تحديد الكل" : "Deselect All" : isAr ? "تحديد الكل للتقرير" : "Select All"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleDownloadCpuPdf,
									className: "px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? selectedRecordIds.length > 0 ? `تحميل التقرير للمحدد (${selectedRecordIds.length})` : "تحميل التقرير PDF" : "Export PDF" })]
								})]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full text-start border-collapse text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
									className: "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3 text-center w-10",
											children: "#"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3 text-start",
											children: isAr ? "التريمستر" : "Quarter"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3 text-end",
											children: isAr ? "رقم المعاملات" : "Turnover"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3 text-end",
											children: isAr ? "الضريبة CPU" : "CPU Tax"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3 text-end",
											children: isAr ? "الصحة AMO" : "AMO (3m/1m)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3 text-center",
											children: isAr ? "التقاعد (اختياري)" : "Retirement"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3 text-end",
											children: isAr ? "المجموع الكلي" : "Total Due"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3 text-center",
											children: isAr ? "الحالة والدفع" : "Status / Action"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3 text-center",
											children: isAr ? "حذف" : "Del"
										})
									] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
									className: "divide-y divide-slate-100 dark:divide-slate-800",
									children: sortedRecordsDesc.map((r) => {
										const checked = selectedRecordIds.includes(r.id);
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "hover:bg-slate-50/70 dark:hover:bg-slate-800/40",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-3 text-center",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "checkbox",
														checked,
														onChange: () => handleToggleRowSelection(r.id),
														className: "w-4 h-4 rounded text-emerald-600 cursor-pointer"
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "font-extrabold text-slate-900 dark:text-white",
														children: [
															r.year,
															" · ",
															getQuarterLabel(r.quarter, language)
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[10px] text-slate-400 font-mono flex items-center gap-1 mt-0.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `الاستحقاق: ${r.dueDate}` : `Due: ${r.dueDate}` })]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3 text-end font-mono font-bold tabular-nums",
													children: [
														r.turnover.toLocaleString("en-US", { minimumFractionDigits: 2 }),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3 text-end font-mono font-black text-blue-600 dark:text-blue-400 tabular-nums",
													children: [
														r.calculatedTax.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3 text-end font-mono tabular-nums",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "font-bold text-amber-700 dark:text-amber-400",
														children: [
															r.quarterlyAmo.toFixed(2),
															" ",
															currencySymbol
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[10px] text-slate-400",
														children: [
															"(",
															r.monthlyAmo.toFixed(0),
															"/",
															isAr ? "شهر" : "mo",
															")"
														]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-3 text-center",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => toggleCpuQuarterRetirement(r.id, !r.retirementEnabled),
														className: `px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors ${r.retirementEnabled ? "bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300" : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500"}`,
														children: r.retirementEnabled ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "font-mono tabular-nums",
															children: [
																r.quarterlyRetirement.toFixed(2),
																" ",
																currencySymbol,
																" ✓"
															]
														}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "متوقف (تشغيل)" : "OFF (Enable)" })
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3 text-end font-mono font-black text-sm text-slate-900 dark:text-white tabular-nums",
													children: [
														r.totalDue.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-3 text-center",
													children: r.status === "paid" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "inline-flex flex-col items-center gap-0.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "px-2.5 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-[11px] font-black flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تم الدفع" : "Paid" })]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => markCpuQuarterPaid(r.id, false),
															className: "text-[10px] text-slate-400 hover:underline",
															children: isAr ? `بتاريخ ${r.paidAt || "-"} · تراجع` : "Undo"
														})]
													}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => markCpuQuarterPaid(r.id, true),
														className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black shadow-2xs transition-colors",
														children: isAr ? "✓ لقد دفعت" : "✓ I Paid"
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-3 text-center",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => deleteCpuQuarterRecord(r.id),
														className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40",
														title: isAr ? "حذف السجل" : "Delete",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
													})
												})
											]
										}, r.id);
									})
								})]
							})
						})]
					})
				]
			}),
			subTab === "simulator" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5 shadow-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أداة محاكاة رقم المعاملات المستقبلي المتوقع" : "Interactive Future Turnover Simulator" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 mt-0.5",
								children: isAr ? "جرّب رقم معاملات شهري أو ربع سنوي أو سنوي متوقع لرؤية أثره الفوري على الضريبة وشريحة CNSS والصحة والتقاعد." : "Test expected monthly, quarterly or annual turnover to preview immediate tax, AMO & retirement impact."
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold",
								children: [
									{
										id: "quarterly",
										label: isAr ? "ربع سنوي (تريمستر)" : "Quarterly"
									},
									{
										id: "monthly",
										label: isAr ? "شهري (×3)" : "Monthly (×3)"
									},
									{
										id: "annual",
										label: isAr ? "سنوي (÷4)" : "Annual (÷4)"
									},
									{
										id: "annual_cpu",
										label: isAr ? "ضريبة CPU السنوية" : "Annual CPU Tax"
									}
								].map((mode) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										if (mode.id === simInputPeriod) return;
										if (mode.id === "monthly") setSimTurnover(Math.round(effectiveSimQuarterlyTurnover / 3));
										else if (mode.id === "annual") setSimTurnover(Math.round(effectiveSimQuarterlyTurnover * 4));
										else if (mode.id === "annual_cpu") setSimTurnover(Math.round(simCalc.annualizedTax));
										else setSimTurnover(Math.round(effectiveSimQuarterlyTurnover));
										setSimInputPeriod(mode.id);
									},
									className: `py-2 px-2 rounded-xl transition-colors text-center ${simInputPeriod === mode.id ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs" : "text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white"}`,
									children: mode.label
								}, mode.id))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "text-xs font-extrabold text-slate-700 dark:text-slate-300",
											children: simInputPeriod === "monthly" ? isAr ? `رقم المعاملات الشهري المتوقع (${currencySymbol}):` : `Monthly Turnover (${currencySymbol}):` : simInputPeriod === "annual" ? isAr ? `رقم المعاملات السنوي المتوقع (${currencySymbol}):` : `Annual Turnover (${currencySymbol}):` : simInputPeriod === "annual_cpu" ? isAr ? `مبلغ الضريبة CPU السنوية (${currencySymbol}):` : `Annual CPU Tax (${currencySymbol}):` : isAr ? `رقم المعاملات المتوقع في التريمستر (${currencySymbol}):` : `Quarterly Turnover (${currencySymbol}):`
										}), simInputPeriod !== "quarterly" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400",
											children: [
												"= ",
												effectiveSimQuarterlyTurnover.toLocaleString("en-US"),
												" ",
												currencySymbol,
												"/",
												isAr ? "تريمستر" : "Q"
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: "0",
										step: simInputPeriod === "annual_cpu" ? "50" : "500",
										value: simTurnover,
										onChange: (e) => setSimTurnover(Math.max(0, Number(e.target.value) || 0)),
										className: "w-full px-4 py-3 text-xl font-mono font-black bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-300 dark:border-emerald-800 rounded-2xl tabular-nums"
									}),
									(() => {
										const sliderMax = simInputPeriod === "annual" ? 2e6 : simInputPeriod === "monthly" ? 2e5 : simInputPeriod === "annual_cpu" ? 2e4 : 6e5;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "range",
											min: 0,
											max: sliderMax,
											step: simInputPeriod === "annual" ? 5e3 : simInputPeriod === "monthly" ? 500 : simInputPeriod === "annual_cpu" ? 50 : 1e3,
											value: Math.min(sliderMax, simTurnover),
											onChange: (e) => setSimTurnover(Number(e.target.value)),
											className: "w-full accent-emerald-600 cursor-pointer"
										});
									})(),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex flex-wrap gap-1.5",
										children: (simInputPeriod === "monthly" ? [
											5e3,
											1e4,
											2e4,
											35e3,
											5e4,
											8e4
										] : simInputPeriod === "annual" ? [
											6e4,
											12e4,
											24e4,
											4e5,
											6e5,
											1e6
										] : simInputPeriod === "annual_cpu" ? [
											400,
											750,
											1500,
											3500,
											7500,
											15e3
										] : [
											15e3,
											3e4,
											5e4,
											8e4,
											15e4,
											3e5
										]).map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setSimTurnover(preset),
											className: `px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border ${simTurnover === preset ? "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400"}`,
											children: preset.toLocaleString("en-US")
										}, preset))
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-2xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 space-y-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-black text-violet-900 dark:text-violet-200",
										children: isAr ? "محاكاة مع بريم التقاعد (اختياري)" : "Simulate with CNSS Retirement"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-violet-700 dark:text-violet-300",
										children: isAr ? `معامل × ${cpuSettings.retirementCoeff} من AMO` : `Coeff × ${cpuSettings.retirementCoeff}`
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setSimRetirementOn((v) => !v),
										className: `px-3 py-1 rounded-xl text-xs font-black ${simRetirementOn ? "bg-violet-600 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`,
										children: simRetirementOn ? isAr ? "مفعّل" : "ON" : isAr ? "متوقف" : "OFF"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-violet-800 dark:text-violet-300 font-mono flex items-center justify-between pt-1 border-t border-violet-200/70 dark:border-violet-800/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الفرق عند إيقاف التقاعد:" : "Retirement part:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-bold",
										children: [
											simCalcWithRet.quarterlyRetirement.toFixed(2),
											" ",
											currencySymbol,
											"/",
											isAr ? "تريمستر" : "Q"
										]
									})]
								})]
							}),
							nextBracketInfo ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1.5 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "font-black text-amber-900 dark:text-amber-300 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "عتبة الصعود للشريحة الموالية في CNSS:" : "Next CNSS Bracket Threshold:" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed",
									children: isAr ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
										"إذا زاد رقم معاملاتك الفصلي بـ",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono font-black underline",
											children: [
												"+",
												nextBracketInfo.quarterlyTurnoverGap.toLocaleString("en-US"),
												" ",
												currencySymbol
											]
										}),
										" ",
										"ستنتقل إلى ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold",
											children: nextBracketInfo.bracket.label.split("(")[0].trim()
										}),
										" ",
										"وسيرتفع المجموع الكلي بـ",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono font-black text-rose-700 dark:text-rose-300",
											children: [
												"+",
												nextBracketInfo.deltaQuarterlyTotal.toFixed(2),
												" ",
												currencySymbol
											]
										}),
										" ",
										"في التريمستر."
									] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
										"+",
										nextBracketInfo.quarterlyTurnoverGap.toLocaleString("en-US"),
										" ",
										currencySymbol,
										"/Q moves to",
										" ",
										nextBracketInfo.bracket.label,
										" (+",
										nextBracketInfo.deltaQuarterlyTotal.toFixed(2),
										" ",
										currencySymbol,
										"/Q)."
									] })
								})]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300",
								children: isAr ? "أنت حالياً في أعلى شريحة في جدول CNSS المحدد." : "Highest CNSS bracket reached."
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleApplySimulationToDeclaration,
								className: "w-full py-3 rounded-2xl bg-slate-900 hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeftRight, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "اعتماد هذا الرقم المتوقع في نموذج التصريح" : "Apply to Quarter Declaration Form" })]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-7 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900/60",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs font-bold text-blue-700 dark:text-blue-300",
												children: isAr ? "الضريبة المتوقعة (للتريمستر / سنوياً)" : "Expected CPU Tax"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums mt-1",
												children: [
													simCalc.quarterlyTax.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-slate-500 font-mono mt-1",
												children: [
													isAr ? "سنوياً (×4):" : "Annualized:",
													" ",
													simCalc.annualizedTax.toFixed(2),
													" ",
													currencySymbol
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs font-bold text-amber-700 dark:text-amber-300",
												children: isAr ? "الشريحة المطبقة وبريم الصحة AMO" : "Matched CNSS Bracket & AMO"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums mt-1",
												children: [
													simCalc.monthlyAmo.toFixed(2),
													" ",
													currencySymbol,
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-xs font-sans text-slate-500 ms-1",
														children: ["/", isAr ? "شهر" : "mo"]
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-amber-700 dark:text-amber-300 font-bold mt-1",
												children: [
													simCalc.matchedBracket.label,
													" · (",
													simCalc.quarterlyAmo.toFixed(2),
													" / ",
													isAr ? "تريمستر" : "Q",
													")"
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-violet-200 dark:border-violet-900/60",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs font-bold text-violet-700 dark:text-violet-300",
												children: isAr ? "بريم التقاعد المتوقع (AMO × " + cpuSettings.retirementCoeff + ")" : "Expected Retirement"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums mt-1",
												children: [
													simCalc.monthlyRetirement.toFixed(2),
													" ",
													currencySymbol,
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-xs font-sans text-slate-500 ms-1",
														children: ["/", isAr ? "شهر" : "mo"]
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-slate-500 font-mono mt-1",
												children: [
													isAr ? "في التريمستر (3 أشهر):" : "Quarterly:",
													" ",
													simCalc.quarterlyRetirement.toFixed(2),
													" ",
													currencySymbol
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-2xl bg-emerald-600 text-white",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs font-bold text-emerald-100",
												children: isAr ? "المجموع الكلي المتوقع للدفع" : "Simulated Total Due"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-2xl font-black font-mono tabular-nums mt-1",
												children: [
													simCalc.totalQuarterlyDue.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-emerald-100 font-mono mt-1 flex items-center justify-between",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													isAr ? "سنوياً:" : "Annual:",
													" ",
													(simCalc.totalQuarterlyDue * 4).toFixed(0),
													" ",
													currencySymbol
												] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [effectiveSimQuarterlyTurnover > 0 ? (simCalc.totalQuarterlyDue / effectiveSimQuarterlyTurnover * 100).toFixed(2) : "0.00", "%"] })]
											})
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 shadow-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-black text-slate-900 dark:text-white flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مقارنة فورية للسيناريوهات (في التريمستر)" : "Instant Scenario Comparison (Quarterly)" }), latestRecord && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-mono text-slate-500",
										children: isAr ? `المرجع: ${latestRecord.year}-${latestRecord.quarter}` : `Ref: ${latestRecord.year}-${latestRecord.quarter}`
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
										className: "w-full text-start border-collapse text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
											className: "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-bold",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-3 text-start",
													children: isAr ? "السيناريو" : "Scenario"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-3 text-end",
													children: isAr ? "رقم المعاملات" : "Turnover"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-3 text-end",
													children: isAr ? "الضريبة" : "Tax"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-3 text-end",
													children: isAr ? "الصحة AMO" : "AMO"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-3 text-end",
													children: isAr ? "التقاعد" : "Retire"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-3 text-end",
													children: isAr ? "المجموع" : "Total"
												})
											] })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", {
											className: "divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums",
											children: [
												latestRecord && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
													className: "text-slate-500",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 font-sans font-bold",
															children: isAr ? `آخر تريمستر (${latestRecord.quarter})` : "Latest"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end",
															children: latestRecord.turnover.toLocaleString("en-US")
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end",
															children: latestRecord.calculatedTax.toFixed(0)
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end",
															children: latestRecord.quarterlyAmo.toFixed(0)
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end",
															children: latestRecord.quarterlyRetirement.toFixed(0)
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end font-bold",
															children: latestRecord.totalDue.toFixed(2)
														})
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
													className: "bg-emerald-50/60 dark:bg-emerald-950/20 font-bold text-slate-900 dark:text-white",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 font-sans text-emerald-700 dark:text-emerald-300",
															children: isAr ? "المتوقع (التقاعد مفعّل)" : "Simulated (Ret ON)"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end",
															children: effectiveSimQuarterlyTurnover.toLocaleString("en-US")
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end text-blue-600",
															children: simCalcWithRet.quarterlyTax.toFixed(0)
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end text-amber-600",
															children: simCalcWithRet.quarterlyAmo.toFixed(0)
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end text-violet-600",
															children: simCalcWithRet.quarterlyRetirement.toFixed(0)
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2 px-3 text-end text-emerald-700 dark:text-emerald-400",
															children: simCalcWithRet.totalQuarterlyDue.toFixed(2)
														})
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2 px-3 font-sans font-bold text-slate-600 dark:text-slate-300",
														children: isAr ? "المتوقع (بدون التقاعد)" : "Simulated (Ret OFF)"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2 px-3 text-end",
														children: effectiveSimQuarterlyTurnover.toLocaleString("en-US")
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2 px-3 text-end text-blue-600",
														children: simCalcNoRet.quarterlyTax.toFixed(0)
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2 px-3 text-end text-amber-600",
														children: simCalcNoRet.quarterlyAmo.toFixed(0)
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2 px-3 text-end text-slate-400",
														children: "0"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2 px-3 text-end font-bold",
														children: simCalcNoRet.totalQuarterlyDue.toFixed(2)
													})
												] })
											]
										})]
									})
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 xl:grid-cols-2 gap-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 shadow-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-black text-slate-900 dark:text-white",
										children: isAr ? "منحنى تأثير تغير رقم المعاملات على الواجبات" : "Turnover Sensitivity Curve"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-52 w-full",
										dir: "ltr",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
											width: "100%",
											height: "100%",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ComposedChart, {
												data: simSensitivityCurve,
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
														strokeDasharray: "3 3",
														stroke: isDark ? "#1e293b" : "#e2e8f0",
														opacity: isDark ? .85 : .5
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
														dataKey: "turnoverLabel",
														tick: {
															fontSize: 10,
															fill: isDark ? "#b7c6db" : "#64748b"
														},
														axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
														tick: {
															fontSize: 10,
															fill: isDark ? "#b7c6db" : "#64748b"
														},
														axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { contentStyle: {
														backgroundColor: "#0f172a",
														border: "none",
														borderRadius: "12px",
														color: "#ffffff",
														fontSize: "12px"
													} }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { wrapperStyle: { fontSize: "10px" } }),
													effectiveSimQuarterlyTurnover > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
														x: effectiveSimQuarterlyTurnover >= 1e3 ? `${Math.round(effectiveSimQuarterlyTurnover / 1e3)}k` : String(Math.round(effectiveSimQuarterlyTurnover)),
														stroke: "#10b981",
														strokeDasharray: "4 4",
														strokeWidth: 2
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Area, {
														type: "monotone",
														dataKey: "totalDue",
														name: isAr ? "المجموع الكلي" : "Total Due",
														fill: "#10b981",
														fillOpacity: .18,
														stroke: "#10b981",
														strokeWidth: 2.5
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
														type: "monotone",
														dataKey: "tax",
														name: isAr ? "الضريبة" : "Tax",
														stroke: "#2563eb",
														strokeWidth: 2,
														dot: false
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
														type: "monotone",
														dataKey: "amo",
														name: "AMO",
														stroke: "#f59e0b",
														strokeWidth: 2,
														dot: false
													})
												]
											})
										})
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 shadow-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-black text-slate-900 dark:text-white",
										children: isAr ? "الشريحة المختارة ضمن جدول CNSS" : "Active Bracket in CNSS Scale"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-52 w-full",
										dir: "ltr",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
											width: "100%",
											height: "100%",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
												data: simulatorBracketCurve,
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
														strokeDasharray: "3 3",
														stroke: isDark ? "#1e293b" : "#e2e8f0",
														opacity: isDark ? .85 : .5
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
														dataKey: "name",
														tick: {
															fontSize: 10,
															fill: isDark ? "#b7c6db" : "#64748b"
														},
														axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
														tick: {
															fontSize: 10,
															fill: isDark ? "#b7c6db" : "#64748b"
														},
														axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" }
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { contentStyle: {
														backgroundColor: "#0f172a",
														border: "none",
														borderRadius: "12px",
														color: "#ffffff",
														fontSize: "12px"
													} }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { wrapperStyle: { fontSize: "10px" } }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
														dataKey: "amoQ",
														name: isAr ? "الصحة AMO" : "AMO",
														radius: [
															4,
															4,
															0,
															0
														],
														children: simulatorBracketCurve.map((entry, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
															fill: entry.isCurrent ? "#ea580c" : "#fbbf24",
															opacity: entry.isCurrent ? 1 : .55
														}, entry.id || idx))
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
														dataKey: "retQ",
														name: isAr ? "التقاعد" : "Retire",
														radius: [
															4,
															4,
															0,
															0
														],
														children: simulatorBracketCurve.map((entry, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
															fill: entry.isCurrent ? "#6d28d9" : "#a78bfa",
															opacity: entry.isCurrent ? 1 : .55
														}, `ret-${entry.id || idx}`))
													})
												]
											})
										})
									})]
								})]
							})
						]
					})]
				}), (() => {
					const v9Limit = projectionAndThresholdAnalysis.limitCaCeiling || 1666665;
					const coeffPct = Math.max(.01, Number(cpuSettings.professionCoeffPct) || 6);
					const taxPct = Math.max(.01, Number(cpuSettings.taxRatePct) || 10);
					const taxFactor = coeffPct / 100 * (taxPct / 100);
					const retCoeff = Math.max(0, Number(cpuSettings.retirementCoeff) || 1.57);
					const v9Monthly = Math.max(0, Number(v4DailySales) || 0) * 30;
					const v9Annual = v9Monthly * 12;
					const v9ProfitMonthly = v9Monthly * (coeffPct / 100);
					const v9TaxMonthly = v9ProfitMonthly * (taxPct / 100);
					const v9Calc = calculateCpuBreakdown(v9Annual / 4, cpuSettings, simRetirementOn);
					const v9AmoMonthly = v9Calc.monthlyAmo;
					const v9RetMonthly = v9Calc.monthlyRetirement;
					const v9TotalCharges = v9TaxMonthly + v9AmoMonthly + v9RetMonthly;
					const v9NetProfit = v9ProfitMonthly - v9TotalCharges;
					const v9PctLimit = v9Limit > 0 ? Number((v9Annual / v9Limit * 100).toFixed(1)) : 0;
					const pTaxCa = v9Monthly > 0 ? v9TaxMonthly / v9Monthly * 100 : 0;
					const pAmoCa = v9Monthly > 0 ? v9AmoMonthly / v9Monthly * 100 : 0;
					const pRetCa = v9Monthly > 0 ? v9RetMonthly / v9Monthly * 100 : 0;
					const pTotalCa = v9Monthly > 0 ? v9TotalCharges / v9Monthly * 100 : 0;
					const pNetCa = v9Monthly > 0 ? v9NetProfit / v9Monthly * 100 : 0;
					const pTaxProf = v9ProfitMonthly > 0 ? v9TaxMonthly / v9ProfitMonthly * 100 : 0;
					const pAmoProf = v9ProfitMonthly > 0 ? v9AmoMonthly / v9ProfitMonthly * 100 : 0;
					const pRetProf = v9ProfitMonthly > 0 ? v9RetMonthly / v9ProfitMonthly * 100 : 0;
					const pTotalProf = v9ProfitMonthly > 0 ? v9TotalCharges / v9ProfitMonthly * 100 : 0;
					const pNetProf = v9ProfitMonthly > 0 ? v9NetProfit / v9ProfitMonthly * 100 : 0;
					const v9ActiveBracketIdx = Math.max(1, projectionAndThresholdAnalysis.bracketRows.findIndex((r) => r.bracket.id === v9Calc.matchedBracket.id) + 1);
					const v9BarColor = v9PctLimit >= 90 ? "bg-rose-500" : v9PctLimit >= 70 ? "bg-amber-400" : "bg-blue-600";
					const ratioScheduleRows = projectionAndThresholdAnalysis.bracketRows.map((row) => {
						const monthlyCaRef = row.maxCa !== null ? Math.round(row.maxCa / 12) : Math.max(Math.round(row.minCa * 1.25 / 12), Math.round(v9Monthly));
						const mProfit = monthlyCaRef * (coeffPct / 100);
						const mTax = mProfit * (taxPct / 100);
						const mAmo = row.monthlyAmo;
						const mRet = simRetirementOn ? Number((mAmo * retCoeff).toFixed(2)) : 0;
						const mTotal = mTax + mAmo + mRet;
						const mNet = mProfit - mTotal;
						return {
							index: row.index,
							bracket: row.bracket,
							isOpenTop: row.maxCa === null,
							monthlyCaRef,
							mProfit,
							taxP: monthlyCaRef > 0 ? mTax / monthlyCaRef * 100 : 0,
							amoP: monthlyCaRef > 0 ? mAmo / monthlyCaRef * 100 : 0,
							retP: monthlyCaRef > 0 ? mRet / monthlyCaRef * 100 : 0,
							totalP: monthlyCaRef > 0 ? mTotal / monthlyCaRef * 100 : 0,
							netP: mProfit > 0 ? mNet / mProfit * 100 : 0,
							isActive: row.bracket.id === v9Calc.matchedBracket.id
						};
					});
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5 shadow-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-5 h-5 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حاسبة العتبة ونسب المصاريف V9 — بيع اليوم (درهم)" : "Kadi POS V9 — Daily Sales Threshold & Expense Ratio" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 mt-0.5",
										children: isAr ? `الربح = CA × ${coeffPct}% | الضريبة = الربح × ${taxPct}% = CA × ${(taxFactor * 100).toFixed(1)}% | الصافي = الربح - المصاريف` : `Profit = CA × ${coeffPct}% | Tax = CA × ${(taxFactor * 100).toFixed(1)}% | Net = Profit - Charges`
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "text-xs font-black text-slate-700 dark:text-slate-300",
											children: isAr ? `بيع اليوم (${currencySymbol}):` : `Daily Sales (${currencySymbol}):`
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											min: "0",
											step: "100",
											placeholder: isAr ? "مثال: 3600" : "e.g. 3600",
											value: v4DailySales,
											onChange: (e) => setV4DailySales(Math.max(0, Number(e.target.value) || 0)),
											className: "w-36 px-3 py-2 text-lg font-mono font-black text-center bg-blue-50/70 dark:bg-blue-950/30 border-2 border-blue-500 dark:border-blue-600 rounded-xl tabular-nums"
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-1.5",
									children: [[
										500,
										1200,
										2500,
										3600,
										4500,
										5e3
									].map((val) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setV4DailySales(val),
										className: `px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors ${v4DailySales === val ? "bg-blue-600 text-white border-blue-600" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400"}`,
										children: [
											val.toLocaleString("en-US"),
											" ",
											currencySymbol,
											"/",
											isAr ? "يوم" : "d"
										]
									}, val)), projectionAndThresholdAnalysis.hasPosSalesLast30 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setV4DailySales(Math.round(projectionAndThresholdAnalysis.rawPosDailyAvg)),
										className: "px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100",
										children: isAr ? `استعمال معدل المبيعات (${Math.round(projectionAndThresholdAnalysis.rawPosDailyAvg)} ${currencySymbol})` : `Use POS Avg (${Math.round(projectionAndThresholdAnalysis.rawPosDailyAvg)})`
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-2 text-xs font-bold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-slate-900 dark:text-white font-black",
												children: [
													v9PctLimit,
													"% ",
													isAr ? "من العتبة" : "of ceiling",
													" —",
													" ",
													isAr ? `شطر ${v9ActiveBracketIdx}` : `Bracket ${v9ActiveBracketIdx}`,
													" (",
													v9Calc.matchedBracket.label.split("(")[0].trim(),
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-black text-slate-700 dark:text-slate-200",
												children: [
													isAr ? "CA سنوي:" : "Annual CA:",
													" ",
													v9Annual.toLocaleString("en-US"),
													" /",
													" ",
													v9Limit.toLocaleString("en-US"),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-full h-5 rounded-xl bg-slate-200 dark:bg-slate-800 overflow-hidden",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: `h-full rounded-xl transition-all duration-300 ${v9BarColor}`,
												style: { width: `${Math.min(100, v9PctLimit)}%` }
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-2 text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-mono text-slate-600 dark:text-slate-300",
												children: [
													isAr ? "CA شهري:" : "Monthly CA:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
														className: "text-slate-900 dark:text-white",
														children: [
															v9Monthly.toLocaleString("en-US"),
															" ",
															currencySymbol
														]
													}),
													" ",
													"| ",
													isAr ? `ربح (${coeffPct}%):` : `Profit (${coeffPct}%):`,
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
														className: "text-emerald-700 dark:text-emerald-400",
														children: [
															v9ProfitMonthly.toFixed(0),
															" ",
															currencySymbol
														]
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-xs font-black font-mono text-slate-900 dark:text-white",
												children: [
													"Total: ",
													v9TotalCharges.toFixed(0),
													" ",
													currencySymbol,
													" =",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-blue-600 dark:text-blue-400",
														children: [pTotalCa.toFixed(2), "%"]
													}),
													" ",
													isAr ? "من CA" : "of CA",
													" =",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-amber-600 dark:text-amber-400",
														children: [pTotalProf.toFixed(2), "%"]
													}),
													" ",
													isAr ? "من الربح" : "of Profit",
													" |",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: v9NetProfit >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
														children: [
															isAr ? "صافي:" : "Net:",
															" ",
															v9NetProfit.toFixed(0),
															" ",
															currencySymbol,
															" (",
															pNetProf.toFixed(2),
															"%)"
														]
													})
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: `p-3 rounded-xl border text-xs font-black text-center ${v9Monthly === 0 ? "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500" : pTotalCa >= 4 || v9PctLimit >= 100 ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300" : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"}`,
											children: v9Monthly === 0 ? isAr ? "أدخل مبيعات اليوم لحساب النسب ومراقبة عتبة 4% من رقم الأعمال" : "Enter daily sales to calculate expense ratios vs 4% CA target" : pTotalCa >= 4 ? isAr ? `⛔ Total فات 4% من CA (${pTotalCa.toFixed(2)}%) - رد البال` : `⛔ Total exceeded 4% of CA (${pTotalCa.toFixed(2)}%)` : v9PctLimit >= 100 ? isAr ? `⚠️ Total تحت 4% (${pTotalCa.toFixed(2)}%) ولكن رقم الأعمال السنوي تجاوز العتبة القصوى للشطر 5!` : `⚠️ Under 4% CA (${pTotalCa.toFixed(2)}%) but Annual CA exceeded max ceiling` : isAr ? `✅ Total ${pTotalCa.toFixed(2)}% من CA - باقي تحت 4%، مزيان` : `✅ Total ${pTotalCa.toFixed(2)}% of CA — Safely under 4% target`
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
										className: "w-full text-xs text-start border-collapse",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
											className: "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3 text-start",
													children: isAr ? "المصروف" : "Item"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3 text-end",
													children: isAr ? "درهم / شهر" : `${currencySymbol} / mo`
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3 text-end",
													children: isAr ? "% من CA" : "% of CA"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3 text-end",
													children: isAr ? "% من الربح" : "% of Profit"
												})
											] })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", {
											className: "divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2.5 px-3 font-sans font-bold text-blue-700 dark:text-blue-400",
														children: isAr ? `الضريبة CPU (${(taxFactor * 100).toFixed(1)}%)` : "CPU Tax"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-end font-bold",
														children: [
															v9TaxMonthly.toFixed(0),
															" ",
															currencySymbol
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-end",
														children: [pTaxCa.toFixed(2), "%"]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-end",
														children: [pTaxProf.toFixed(2), "%"]
													})
												] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2.5 px-3 font-sans font-bold text-amber-700 dark:text-amber-400",
														children: "AMO"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-end font-bold",
														children: [
															v9AmoMonthly.toFixed(0),
															" ",
															currencySymbol
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-end",
														children: [pAmoCa.toFixed(2), "%"]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-end",
														children: [pAmoProf.toFixed(2), "%"]
													})
												] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2.5 px-3 font-sans font-bold text-violet-700 dark:text-violet-300",
														children: isAr ? "تقاعد CNSS" : "Retirement"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-end font-bold",
														children: [
															v9RetMonthly.toFixed(0),
															" ",
															currencySymbol
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-end",
														children: [pRetCa.toFixed(2), "%"]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-end",
														children: [pRetProf.toFixed(2), "%"]
													})
												] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
													className: "bg-slate-50/90 dark:bg-slate-800/50 font-black",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: "py-2.5 px-3 font-sans text-slate-900 dark:text-white",
															children: [
																"Total (",
																isAr ? "مجموع المصاريف" : "Total Charges",
																")"
															]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: "py-2.5 px-3 text-end text-rose-600 dark:text-rose-400",
															children: [
																v9TotalCharges.toFixed(0),
																" ",
																currencySymbol
															]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: `py-2.5 px-3 text-end ${pTotalCa >= 4 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`,
															children: [pTotalCa.toFixed(2), "%"]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: "py-2.5 px-3 text-end",
															children: [pTotalProf.toFixed(2), "%"]
														})
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
													className: "bg-emerald-50/75 dark:bg-emerald-950/30 font-black",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2.5 px-3 font-sans text-emerald-800 dark:text-emerald-300",
															children: isAr ? "صافي الربح (الربح - المصاريف)" : "Net Profit (Profit - Charges)"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: `py-2.5 px-3 text-end ${v9NetProfit >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
															children: [
																v9NetProfit.toFixed(0),
																" ",
																currencySymbol
															]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: "py-2.5 px-3 text-end text-emerald-700 dark:text-emerald-400",
															children: [pNetCa.toFixed(2), "%"]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: "py-2.5 px-3 text-end text-emerald-700 dark:text-emerald-400",
															children: [pNetProf.toFixed(2), "%"]
														})
													]
												})
											]
										})]
									})
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "w-5 h-5 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جدول نسبة % المصاريف في كل رقم أعمال" : "Expense Ratio (%) Reference Table Across Brackets" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 mt-0.5",
										children: isAr ? "السطر المضاء هو شطرك الحالي — انقر على أي شطر لمحاكاة مبيعاته اليومية مباشرة" : "Highlighted row is your active bracket — click any row to simulate its daily pace"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-[11px] font-bold text-blue-700 dark:text-blue-300",
										children: isAr ? "الهدف: Total أقل من 4% من CA" : "Goal: Total < 4% of CA"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
										className: "w-full text-xs text-center border-collapse",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
											className: "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3",
													children: isAr ? "شطر" : "Bracket"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3",
													children: isAr ? "CA شهري" : "Monthly CA"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3",
													children: isAr ? "ضريبة %" : "Tax %"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3",
													children: "AMO %"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3",
													children: isAr ? "تقاعد %" : "Ret %"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3",
													children: "Total %"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2.5 px-3",
													children: isAr ? "صافي % من الربح" : "Net % of Profit"
												})
											] })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
											className: "divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums",
											children: ratioScheduleRows.map((r) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
												onClick: () => setV4DailySales(Math.max(100, Math.round(r.monthlyCaRef / 30))),
												className: `cursor-pointer transition-colors ${r.isActive ? "bg-blue-100/80 dark:bg-blue-950/60 font-black ring-2 ring-inset ring-blue-500 text-slate-900 dark:text-white" : "hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300"}`,
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-2.5 px-3 font-sans",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: r.index }), r.isActive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "px-1.5 py-0.5 rounded bg-blue-600 text-white text-[9px] font-black",
																children: isAr ? "دابا" : "Now"
															})]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 font-bold",
														children: [r.isOpenTop ? "> " : "", r.monthlyCaRef.toLocaleString("en-US")]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-blue-700 dark:text-blue-400",
														children: [r.taxP.toFixed(2), "%"]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-amber-700 dark:text-amber-400",
														children: [r.amoP.toFixed(2), "%"]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 text-violet-700 dark:text-violet-300",
														children: [r.retP.toFixed(2), "%"]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: `py-2.5 px-3 font-black ${r.totalP >= 4 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`,
														children: [r.totalP.toFixed(2), "%"]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-2.5 px-3 font-black text-emerald-700 dark:text-emerald-400",
														children: [r.netP.toFixed(2), "%"]
													})
												]
											}, r.bracket.id))
										})]
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 text-center pt-1",
									children: isAr ? `القاعدة: الربح = CA × ${coeffPct}% | الضريبة = الربح × ${taxPct}% = CA × ${(taxFactor * 100).toFixed(1)}% | الهدف: Total أقل من 4% من CA` : `Rule: Profit = CA × ${coeffPct}% | Tax = CA × ${(taxFactor * 100).toFixed(1)}% | Target: Total < 4% of CA`
								})
							]
						})]
					});
				})()]
			}),
			subTab === "retirement" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 lg:grid-cols-3 gap-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-violet-600 text-white space-y-2 shadow-sm",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-bold text-violet-100 flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Award, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إجمالي أيام التقاعد المجمعة (CNSS)" : "Total Accumulated CNSS Days" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-4xl font-black font-mono tabular-nums",
									children: [
										retirementProgress.totalAccumulatedDays.toLocaleString("en-US"),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-base font-bold",
											children: isAr ? "يوم" : "days"
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-violet-100 font-mono",
									children: isAr ? `السابقة: ${retirementProgress.priorDays} يوم + من التطبيق: ${retirementProgress.earnedFromAppDays} يوم (${retirementProgress.paidQuartersWithRetirement} تريمستر مدفوع)` : `Prior: ${retirementProgress.priorDays}d + App: ${retirementProgress.earnedFromAppDays}d (${retirementProgress.paidQuartersWithRetirement} paid Q)`
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 shadow-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1 max-w-md",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-sm font-black text-slate-900 dark:text-white",
									children: isAr ? "الأيام المصرح بها سابقاً لدى CNSS (قبل التطبيق)" : "Prior CNSS Accumulated Days"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500",
									children: isAr ? "كل تريمستر تضغط فيه \"لقد دفعت\" والتقاعد مفعّل يضيف تلقائياً +90 يوماً إلى رصيد التقاعد الخاص بك." : "Every paid quarter with retirement enabled automatically credits +90 days."
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: "0",
									value: cpuSettings.priorAccumulatedDays,
									onChange: (e) => updateCpuSettings({ priorAccumulatedDays: Math.max(0, parseInt(e.target.value, 10) || 0) }),
									className: "w-28 px-3.5 py-2.5 text-sm font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-center"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs font-bold text-slate-500",
									children: isAr ? "يوم" : "days"
								})]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 md:grid-cols-2 gap-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 space-y-4 shadow-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "px-2.5 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[11px] font-black",
										children: isAr ? "العتبة الأولى (الحد الأدنى للمعاش)" : "Threshold 1 (Minimum Pension)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
										className: "text-lg font-black text-slate-900 dark:text-white mt-2",
										children: isAr ? "هدف 1,320 يوم" : "1,320 Days Target"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-2xl font-black font-mono text-emerald-600 tabular-nums",
										children: [retirementProgress.pct1320, "%"]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-full h-4 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-full bg-emerald-600 rounded-full transition-all duration-300",
										style: { width: `${retirementProgress.pct1320}%` }
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-3 text-xs pt-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500",
											children: isAr ? "المتبقي لـ 1320 يوم:" : "Remaining to 1320d:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-lg font-black font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums",
											children: [
												retirementProgress.remainingTo1320,
												" ",
												isAr ? "يوم" : "days"
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500",
											children: isAr ? "ما يعادل بالتريمسترات:" : "Quarters Left:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-lg font-black font-mono text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums",
											children: [
												retirementProgress.quartersLeftTo1320,
												" ",
												isAr ? "تريمستر" : "quarters"
											]
										})]
									})]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900/60 space-y-4 shadow-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "px-2.5 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 text-[11px] font-black",
										children: isAr ? "العتبة الثانية (المعاش الكامل)" : "Threshold 2 (Full Pension)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
										className: "text-lg font-black text-slate-900 dark:text-white mt-2",
										children: isAr ? "هدف 3,240 يوم" : "3,240 Days Target"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400 tabular-nums",
										children: [retirementProgress.pct3240, "%"]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-full h-4 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-full bg-indigo-600 rounded-full transition-all duration-300",
										style: { width: `${retirementProgress.pct3240}%` }
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-3 text-xs pt-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500",
											children: isAr ? "المتبقي لـ 3240 يوم:" : "Remaining to 3240d:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-lg font-black font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums",
											children: [
												retirementProgress.remainingTo3240,
												" ",
												isAr ? "يوم" : "days"
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500",
											children: isAr ? "ما يعادل بالتريمسترات:" : "Quarters Left:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-lg font-black font-mono text-indigo-700 dark:text-indigo-400 mt-0.5 tabular-nums",
											children: [
												retirementProgress.quartersLeftTo3240,
												" ",
												isAr ? "تريمستر" : "quarters"
											]
										})]
									})]
								})
							]
						})]
					}),
					(() => {
						const currentBracketId = latestRecord ? calculateCpuBreakdown(latestRecord.turnover, cpuSettings, latestRecord.retirementEnabled).matchedBracket.id : activePreviewCalc.matchedBracket.id;
						Math.max(0, cpuSettings.professionCoeffPct) / 100 * (Math.max(0, cpuSettings.taxRatePct) / 100);
						const sortedBrackets = [...cpuSettings.cnssBrackets].sort((a, b) => a.minAnnualTax - b.minAnnualTax);
						let runningDays = retirementProgress.priorDays;
						const timelineRows = sortedRecordsAsc.map((r) => {
							const earned = r.status === "paid" && r.retirementEnabled ? r.retirementDaysCredited > 0 ? r.retirementDaysCredited : 90 : 0;
							runningDays += earned;
							return {
								record: r,
								earned,
								cumulativeDays: runningDays,
								rem1320: Math.max(0, 1320 - runningDays),
								rem3240: Math.max(0, 3240 - runningDays)
							};
						});
						const totalPaidRetirementAmount = sortedRecordsAsc.filter((r) => r.status === "paid" && r.retirementEnabled).reduce((sum, r) => sum + (r.quarterlyRetirement || 0), 0);
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5 shadow-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-5 h-5 text-violet-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "لوحة الشطور الضريبية التفاعلية وبريمات AMO والتقاعد CNSS" : "Interactive Tax Brackets, AMO & CNSS Retirement Dashboard" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 mt-0.5",
											children: isAr ? `شرائط تقدم ملونة ديناميكياً حسب القرب من حافة كل شطر، مع توضيح المسافة المتبقية وأثر كل شطر على AMO والتقاعد (×${cpuSettings.retirementCoeff} · +90 يوم/تريمستر).` : `Dynamic color-coded progress bars showing remaining threshold distance & direct AMO/Retirement impact (×${cpuSettings.retirementCoeff}).`
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: handleGlobalRetirementToggle,
													className: `px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 transition-colors ${cpuSettings.retirementEnabled ? "bg-violet-50 dark:bg-violet-950/60 border-violet-300 dark:border-violet-800 text-violet-800 dark:text-violet-300" : "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400"}`,
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Power, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: cpuSettings.retirementEnabled ? isAr ? `التقاعد مفعّل (×${cpuSettings.retirementCoeff})` : `Retirement ON (×${cpuSettings.retirementCoeff})` : isAr ? "التقاعد متوقف حالياً" : "Retirement OFF" })]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: handleDownloadCpuPdf,
													className: "px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 transition-colors",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحميل تقرير التقاعد PDF" : "Export PDF" })]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => setSubTab("settings"),
													className: "px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تعديل الشرائح" : "Edit Brackets" })]
												})
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3 text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-4 font-mono tabular-nums",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[10px] font-sans font-bold text-slate-500 block",
													children: isAr ? "رقم الأعمال السنوي المعتمد" : "Annual Turnover Base"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-black text-slate-900 dark:text-white",
													children: [
														projectionAndThresholdAnalysis.currentAnnualTurnover.toLocaleString("en-US"),
														" ",
														currencySymbol
													]
												})] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-6 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[10px] font-sans font-bold text-sky-600 dark:text-sky-400 block",
													children: isAr ? "التوقع السنوي (×365 يوم)" : "Projected Annual (×365d)"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-black text-sky-700 dark:text-sky-300",
													children: [
														projectionAndThresholdAnalysis.projectedAnnualTurnover.toLocaleString("en-US"),
														" ",
														currencySymbol
													]
												})] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-6 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[10px] font-sans font-bold text-amber-600 dark:text-amber-400 block",
													children: isAr ? "المتوسط اليومي للمبيعات" : "Daily Sales Pace"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-black text-amber-700 dark:text-amber-300",
													children: [
														projectionAndThresholdAnalysis.effectiveDailyAvg.toLocaleString("en-US"),
														" ",
														currencySymbol,
														"/",
														isAr ? "يوم" : "d"
													]
												})] })
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-1.5 text-[10px] font-bold",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-1 rounded-lg bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
													children: isAr ? "● آمن (<70%)" : "● Safe (<70%)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-1 rounded-lg bg-amber-100/80 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
													children: isAr ? "● اقتراب (70–89%)" : "● Near (70–89%)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-1 rounded-lg bg-rose-100/80 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300",
													children: isAr ? "● حافة الشطر (≥90%)" : "● Critical (≥90%)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-1 rounded-lg bg-sky-100/80 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300",
													children: isAr ? "│ علامة التوقع" : "│ Projection"
												})
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 lg:grid-cols-2 gap-4",
										children: projectionAndThresholdAnalysis.bracketRows.map((row) => {
											const b = row.bracket;
											const isCurrent = b.id === currentBracketId || row.isCurrentBracket;
											const isInspected = (estBracketId || currentBracketId) === b.id;
											const barColor = row.statusTone === "critical" ? "bg-gradient-to-r from-rose-500 to-rose-600" : row.statusTone === "approaching" ? "bg-gradient-to-r from-amber-400 to-amber-500" : row.statusTone === "safe" ? "bg-gradient-to-r from-emerald-500 to-emerald-600" : row.statusTone === "passed" ? "bg-emerald-600/75" : "bg-slate-400 dark:bg-slate-600";
											const effectiveMonthlyRet = cpuSettings.retirementEnabled ? row.monthlyRetFull : 0;
											const effectiveQuarterlyRet = cpuSettings.retirementEnabled ? row.quarterlyRetFull : 0;
											const totalMonthlyProtection = Number((row.monthlyAmo + effectiveMonthlyRet).toFixed(2));
											const cpuRangeLabel = b.maxAnnualTax === null ? `> ${(b.minAnnualTax === 10001 ? 1e4 : Math.floor(b.minAnnualTax)).toLocaleString("en-US")} ${currencySymbol}` : b.minAnnualTax === 0 && b.maxAnnualTax < 500 && b.maxAnnualTax >= 499 ? `< 500 ${currencySymbol}` : `${Math.floor(b.minAnnualTax).toLocaleString("en-US")} – ${b.maxAnnualTax.toLocaleString("en-US")} ${currencySymbol}`;
											const qTurnRangeLabel = row.maxQuarterCa === null ? `> ${row.minQuarterCa.toLocaleString("en-US")} ${currencySymbol}` : `${row.minQuarterCa.toLocaleString("en-US")} – ${row.maxQuarterCa.toLocaleString("en-US")} ${currencySymbol}`;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												onClick: () => {
													setEstBracketId(b.id);
													setSelectedDashboardBracketId(b.id);
												},
												className: `cursor-pointer p-4 rounded-2xl border transition-all space-y-3 ${isCurrent ? "bg-violet-50/75 dark:bg-violet-950/25 border-violet-400 dark:border-violet-700 ring-2 ring-violet-200 dark:ring-violet-900/60 shadow-xs" : isInspected ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-400 dark:border-emerald-700 ring-1 ring-emerald-200 dark:ring-emerald-900" : row.isProjectedBracket ? "bg-sky-50/50 dark:bg-sky-950/20 border-sky-300 dark:border-sky-800 hover:border-sky-400" : "bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"}`,
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex flex-wrap items-start justify-between gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "space-y-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex flex-wrap items-center gap-1.5",
																children: [
																	/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																		className: "text-sm font-black text-slate-900 dark:text-white",
																		children: b.label.split("(")[0].trim()
																	}),
																	isCurrent && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																		className: "px-2 py-0.5 rounded-md bg-violet-600 text-white text-[10px] font-black",
																		children: isAr ? "شريحتك الحالية" : "Current"
																	}),
																	row.isProjectedBracket && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																		className: "px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-black",
																		children: isAr ? "التوقع السنوي" : "Projected"
																	}),
																	!isCurrent && row.deltaMonthlyTotal !== 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																		className: `px-2 py-0.5 rounded-md text-[10px] font-mono font-black ${row.deltaMonthlyTotal > 0 ? "bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300" : "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300"}`,
																		children: [
																			row.deltaMonthlyTotal > 0 ? "+" : "",
																			row.deltaMonthlyTotal.toFixed(0),
																			" ",
																			currencySymbol,
																			"/",
																			isAr ? "ش فرق" : "mo Δ"
																		]
																	})
																]
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-[11px] font-mono text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2",
																children: [
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
																		isAr ? "CPU سنوية:" : "Annual CPU:",
																		" ",
																		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
																			className: "text-slate-700 dark:text-slate-200",
																			children: cpuRangeLabel
																		})
																	] }),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
																		isAr ? "CA فصلي:" : "Q CA:",
																		" ",
																		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
																			className: "text-slate-700 dark:text-slate-200",
																			children: qTurnRangeLabel
																		})
																	] })
																]
															})]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "text-end font-mono tabular-nums",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-sm font-black text-emerald-700 dark:text-emerald-400",
																children: [
																	totalMonthlyProtection.toFixed(2),
																	" ",
																	currencySymbol,
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																		className: "text-[10px] font-sans font-bold text-slate-500",
																		children: ["/", isAr ? "ش" : "mo"]
																	})
																]
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-[10px] font-bold text-slate-500",
																children: [
																	isAr ? "نسبة الامتلاء:" : "Fill:",
																	" ",
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																		className: row.statusTone === "critical" ? "text-rose-600 dark:text-rose-400 font-black" : row.statusTone === "approaching" ? "text-amber-600 dark:text-amber-400 font-black" : "text-emerald-600 dark:text-emerald-400 font-black",
																		children: [row.pctCurrent.toFixed(0), "%"]
																	})
																]
															})]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "space-y-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "relative w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden",
															children: [
																row.pctProjected > row.pctCurrent && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																	className: "absolute inset-y-0 left-0 rounded-full bg-sky-300/60 dark:bg-sky-700/45 transition-all duration-300",
																	style: { width: `${row.pctProjected}%` }
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																	className: `relative h-full rounded-full transition-all duration-300 ${barColor}`,
																	style: { width: `${row.pctCurrent}%` }
																}),
																row.pctProjected > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																	className: "absolute top-0 bottom-0 w-1 bg-sky-600 dark:bg-sky-400 shadow-xs",
																	style: { left: `calc(${Math.min(99, row.pctProjected)}% - 2px)` }
																})
															]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-600 dark:text-slate-400",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: row.maxCa !== null ? row.isPassed ? isAr ? "✓ تم تجاوز سقف هذا الشطر (100%)" : "✓ Bracket Passed (100%)" : isAr ? `المسافة المتبقية: ${row.remainingCaToCeiling.toLocaleString("en-US")} ${currencySymbol} رقم أعمال (${row.remainingCpuToCeiling.toFixed(0)} ${currencySymbol} CPU)` : `Remaining: ${row.remainingCaToCeiling.toLocaleString("en-US")} CA (${row.remainingCpuToCeiling.toFixed(0)} CPU)` : isAr ? "الشطر الأعلى (مفتوح بدون سقف)" : "Top Bracket (No Ceiling)" }), row.remainingDaysToCeiling !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "font-bold text-slate-700 dark:text-slate-300",
																children: isAr ? `~${row.remainingDaysToCeiling} يوم متبقي` : `~${row.remainingDaysToCeiling}d left`
															})]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "grid grid-cols-3 gap-2 pt-1 text-[11px] font-mono tabular-nums",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80",
																children: [
																	/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																		className: "text-[10px] font-sans font-bold text-slate-500",
																		children: isAr ? "الصحة AMO" : "AMO Health"
																	}),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "font-black text-amber-700 dark:text-amber-400 mt-0.5",
																		children: [
																			Number.isInteger(row.monthlyAmo) ? row.monthlyAmo.toFixed(0) : row.monthlyAmo.toFixed(2),
																			"/",
																			isAr ? "ش" : "mo"
																		]
																	}),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "text-[10px] text-slate-400",
																		children: [
																			Number.isInteger(row.quarterlyAmo) ? row.quarterlyAmo.toFixed(0) : row.quarterlyAmo.toFixed(2),
																			"/",
																			isAr ? "تريمستر" : "Q"
																		]
																	})
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80",
																children: [
																	/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																		className: "text-[10px] font-sans font-bold text-slate-500",
																		children: isAr ? `التقاعد (×${cpuSettings.retirementCoeff})` : "CNSS Pension"
																	}),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: `font-black mt-0.5 ${cpuSettings.retirementEnabled ? "text-violet-700 dark:text-violet-300" : "text-slate-400 line-through"}`,
																		children: [
																			row.monthlyRetFull.toFixed(2),
																			"/",
																			isAr ? "ش" : "mo"
																		]
																	}),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "text-[10px] text-slate-400",
																		children: [
																			effectiveQuarterlyRet.toFixed(2),
																			"/",
																			isAr ? "تريمستر" : "Q"
																		]
																	})
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80",
																children: [
																	/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																		className: "text-[10px] font-sans font-bold text-slate-500",
																		children: isAr ? "التقاعد السنوي (12ش)" : "Annual Ret (12m)"
																	}),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: `font-black mt-0.5 ${cpuSettings.retirementEnabled ? "text-indigo-700 dark:text-indigo-300" : "text-slate-400"}`,
																		children: [
																			row.annualRetFull.toLocaleString("en-US", {
																				minimumFractionDigits: 0,
																				maximumFractionDigits: 0
																			}),
																			" ",
																			currencySymbol
																		]
																	}),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																		className: `text-[10px] font-bold ${row.deltaQuarterlyContrib > 0 ? "text-rose-600 dark:text-rose-400" : row.deltaQuarterlyContrib < 0 ? "text-emerald-600 dark:text-emerald-400" : "text-violet-600 dark:text-violet-400"}`,
																		children: row.deltaQuarterlyContrib === 0 ? isAr ? "المرجع الحالي" : "Current ref" : `${row.deltaQuarterlyContrib > 0 ? "+" : ""}${row.deltaQuarterlyContrib.toFixed(0)} ${currencySymbol}/Q`
																	})
																]
															})
														]
													})
												]
											}, b.id);
										})
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ListChecks, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الجدول الزمني للتقاعد واحتساب الأيام التراكمية (1320 / 3240 يوم)" : "Retirement Days & Quarters Timeline Table" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 mt-0.5",
										children: isAr ? "تتبع تفصيلي للأيام المكتسبة في كل تريمستر مقارنة بعتبتي المعاش الأدنى (1,320 يوم) والمعاش الكامل (3,240 يوم)." : "Quarter-by-quarter retirement day accumulation against 1,320d and 3,240d thresholds."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex flex-wrap items-center gap-2 text-xs",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-3 py-1.5 rounded-xl bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-800 font-black text-violet-800 dark:text-violet-300 font-mono",
											children: isAr ? `مجموع التقاعد المدفوع: ${totalPaidRetirementAmount.toFixed(2)} ${currencySymbol}` : `Paid Retirement: ${totalPaidRetirementAmount.toFixed(2)} ${currencySymbol}`
										})
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "overflow-x-auto",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
										className: "w-full text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-3 px-3 text-start font-black",
													children: isAr ? "الفترة / التريمستر" : "Period"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-3 px-3 text-start font-black",
													children: isAr ? "حالة التقاعد والدفع" : "Status"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-3 px-3 text-start font-black",
													children: isAr ? "بريم التقاعد (3 أشهر)" : "Retirement (3mo)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-3 px-3 text-start font-black",
													children: isAr ? "الأيام المكتسبة" : "Earned Days"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-3 px-3 text-start font-black",
													children: isAr ? "الرصيد التراكمي" : "Total Days"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-3 px-3 text-start font-black",
													children: isAr ? "المتبقي لـ 1,320 يوم" : "Left to 1,320d"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-3 px-3 text-start font-black",
													children: isAr ? "المتبقي لـ 3,240 يوم" : "Left to 3,240d"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-3 px-3 text-end font-black",
													children: isAr ? "إجراء" : "Action"
												})
											]
										}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", {
											className: "divide-y divide-slate-100 dark:divide-slate-800",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
												className: "bg-slate-50/60 dark:bg-slate-800/30",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 font-black text-slate-800 dark:text-slate-200",
														children: isAr ? "الرصيد السابق (قبل التطبيق)" : "Opening Balance (Prior Days)"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold",
															children: isAr ? "مصرح به سابقاً" : "Declared"
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 font-mono text-slate-400",
														children: "—"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-3 px-3 font-mono font-black text-slate-700 dark:text-slate-300 tabular-nums",
														children: [
															retirementProgress.priorDays,
															" ",
															isAr ? "يوم" : "d"
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-3 px-3 font-mono font-black text-violet-700 dark:text-violet-300 tabular-nums",
														children: [
															retirementProgress.priorDays.toLocaleString("en-US"),
															" ",
															isAr ? "يوم" : "d"
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 font-mono text-slate-600 dark:text-slate-300 tabular-nums",
														children: Math.max(0, 1320 - retirementProgress.priorDays) === 0 ? isAr ? "مكتمل ✓" : "Reached ✓" : `${Math.max(0, 1320 - retirementProgress.priorDays)} ${isAr ? "يوم" : "d"}`
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 font-mono text-slate-600 dark:text-slate-300 tabular-nums",
														children: Math.max(0, 3240 - retirementProgress.priorDays) === 0 ? isAr ? "مكتمل ✓" : "Reached ✓" : `${Math.max(0, 3240 - retirementProgress.priorDays)} ${isAr ? "يوم" : "d"}`
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 text-end text-[11px] text-slate-400",
														children: isAr ? "نقطة البداية" : "Baseline"
													})
												]
											}), timelineRows.map(({ record: r, earned, cumulativeDays, rem1320, rem3240 }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
												className: "hover:bg-slate-50/70 dark:hover:bg-slate-800/40",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-3 px-3",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "font-black text-slate-900 dark:text-white",
															children: [
																r.year,
																" · ",
																r.quarter
															]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "text-[10px] text-slate-400 font-mono",
															children: r.status === "paid" && r.paidAt ? `${isAr ? "دفع:" : "Paid:"} ${r.paidAt}` : `${isAr ? "أجل:" : "Due:"} ${r.dueDate}`
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex flex-wrap items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: `px-2 py-0.5 rounded-md text-[10px] font-black ${r.status === "paid" ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300" : "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300"}`,
																children: r.status === "paid" ? isAr ? "مدفوع" : "Paid" : isAr ? "في الانتظار" : "Pending"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: `px-2 py-0.5 rounded-md text-[10px] font-bold ${r.retirementEnabled ? "bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`,
																children: r.retirementEnabled ? isAr ? "تقاعد مفعّل" : "Pension ON" : isAr ? "متوقف" : "Paused"
															})]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 font-mono font-bold tabular-nums",
														children: r.retirementEnabled ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-violet-700 dark:text-violet-300",
															children: [
																r.quarterlyRetirement.toFixed(2),
																" ",
																currencySymbol
															]
														}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-slate-400",
															children: ["0.00 ", currencySymbol]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 font-mono font-black tabular-nums",
														children: earned > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-emerald-600 dark:text-emerald-400",
															children: [
																"+",
																earned,
																" ",
																isAr ? "يوم" : "d"
															]
														}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-slate-400",
															children: ["+0 ", isAr ? "يوم" : "d"]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-3 px-3 font-mono font-black text-slate-900 dark:text-white tabular-nums",
														children: [
															cumulativeDays.toLocaleString("en-US"),
															" ",
															isAr ? "يوم" : "d"
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 font-mono tabular-nums",
														children: rem1320 === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black",
															children: isAr ? "تم بلوغ العتبة ✓" : "Reached ✓"
														}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-slate-700 dark:text-slate-300 font-bold",
															children: [
																rem1320.toLocaleString("en-US"),
																" ",
																isAr ? "يوم" : "d"
															]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 font-mono tabular-nums",
														children: rem3240 === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-black",
															children: isAr ? "المعاش الكامل ✓" : "Full ✓"
														}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-slate-700 dark:text-slate-300 font-bold",
															children: [
																rem3240.toLocaleString("en-US"),
																" ",
																isAr ? "يوم" : "d"
															]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-3 text-end",
														children: r.status === "unpaid" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => {
																markCpuQuarterPaid(r.id, true);
																if (settings.enableSoundEffects) playSound("success");
																showToast(isAr ? r.retirementEnabled ? `✅ تم تأكيد دفع ${r.year}-${r.quarter} وإضافة +90 يوم لرصيد التقاعد` : `✅ تم تأكيد دفع ${r.year}-${r.quarter}` : `Marked ${r.year}-${r.quarter} as paid`);
															},
															className: "px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: r.retirementEnabled ? isAr ? "دفع (+90 يوم)" : "Pay (+90d)" : isAr ? "تأكيد الدفع" : "Mark Paid" })]
														}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-[11px] font-bold text-emerald-600 dark:text-emerald-400",
															children: ["✓ ", isAr ? "محتسب" : "Credited"]
														})
													})
												]
											}, r.id))]
										})]
									})
								})]
							}),
							(() => {
								const selectedBr = sortedBrackets.find((b) => b.id === (estBracketId || currentBracketId)) || sortedBrackets[0];
								const quarterlyRetCost = selectedBr ? Number((selectedBr.monthlyAmo * cpuSettings.retirementCoeff * 3).toFixed(2)) : 0;
								const quartersPerYear = Math.max(1, Math.min(4, estQuartersPerYear));
								const estimateTarget = (remainingDays) => {
									const qNeeded = remainingDays > 0 ? Math.ceil(remainingDays / 90) : 0;
									const yearsNeeded = qNeeded / quartersPerYear;
									const monthsNeeded = Math.round(yearsNeeded * 12);
									const targetDate = /* @__PURE__ */ new Date();
									targetDate.setMonth(targetDate.getMonth() + monthsNeeded);
									return {
										qNeeded,
										yearsNeeded,
										monthLabel: targetDate.toLocaleDateString(isAr ? "ar-MA" : "fr-FR", {
											month: "long",
											year: "numeric"
										}),
										remainingBudget: Number((qNeeded * quarterlyRetCost).toFixed(2))
									};
								};
								const est1320 = estimateTarget(retirementProgress.remainingTo1320);
								const est3240 = estimateTarget(retirementProgress.remainingTo3240);
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-violet-200 dark:border-violet-900/60 space-y-4 shadow-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-5 h-5 text-violet-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "محاكي تاريخ التقاعد المتوقع وتكلفة المسار (CNSS)" : "Retirement Timeline & Cost Estimator" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 mt-0.5",
											children: isAr ? "احسب السنة والشهر المتوقعين لبلوغ عتبة المعاش مع تقدير تكلفة الاشتراكات المتبقية بناءً على شريحتك وعدد التريمسترات السنوية." : "Estimate target month/year and remaining pension contribution budget."
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-3 text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-bold text-slate-600 dark:text-slate-300",
													children: isAr ? "وتيرة الدفع/السنة:" : "Quarters/yr:"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-black",
													children: [
														1,
														2,
														3,
														4
													].map((q) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setEstQuartersPerYear(q),
														className: `px-2.5 py-1 rounded-lg transition-colors ${quartersPerYear === q ? "bg-violet-600 text-white" : "text-slate-600 dark:text-slate-400"}`,
														children: q
													}, q))
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
												value: selectedBr?.id || "",
												onChange: (e) => setEstBracketId(e.target.value),
												className: "px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold",
												children: sortedBrackets.map((b) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
													value: b.id,
													children: [
														b.label.split("(")[0].trim(),
														" —",
														" ",
														(b.monthlyAmo * cpuSettings.retirementCoeff * 3).toFixed(0),
														" ",
														currencySymbol,
														"/Q"
													]
												}, b.id))
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 md:grid-cols-2 gap-4",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-black text-emerald-800 dark:text-emerald-300",
													children: isAr ? "تقدير بلوغ 1,320 يوم (الحد الأدنى)" : "1,320 Days Target Estimate"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black font-mono",
													children: [
														est1320.qNeeded,
														" ",
														isAr ? "تريمستر متبقي" : "Q left"
													]
												})]
											}), est1320.qNeeded === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-sm font-black text-emerald-700 dark:text-emerald-300",
												children: isAr ? "✅ مبروك! تم استيفاء شرط 1,320 يوم بالفعل" : "✅ Already reached 1,320 days!"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid grid-cols-2 gap-3 text-xs pt-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-slate-500",
														children: isAr ? "التاريخ المتوقع:" : "Est. Date:"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-base font-black text-slate-900 dark:text-white mt-0.5",
														children: est1320.monthLabel
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[11px] text-slate-500 font-mono",
														children: [
															"(",
															est1320.yearsNeeded.toFixed(1),
															" ",
															isAr ? "سنة" : "yrs",
															")"
														]
													})
												] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-slate-500",
														children: isAr ? "التكلفة المتبقية للتقاعد:" : "Est. Remaining Cost:"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-base font-black font-mono text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums",
														children: [
															est1320.remainingBudget.toLocaleString("en-US", { minimumFractionDigits: 2 }),
															" ",
															currencySymbol
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[11px] text-slate-500 font-mono",
														children: [
															"(",
															quarterlyRetCost.toFixed(2),
															" ",
															currencySymbol,
															"/",
															isAr ? "تريمستر" : "Q",
															")"
														]
													})
												] })]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-800/70 space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-black text-indigo-800 dark:text-indigo-300",
													children: isAr ? "تقدير بلوغ 3,240 يوم (المعاش الكامل)" : "3,240 Days Target Estimate"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-black font-mono",
													children: [
														est3240.qNeeded,
														" ",
														isAr ? "تريمستر متبقي" : "Q left"
													]
												})]
											}), est3240.qNeeded === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-sm font-black text-indigo-700 dark:text-indigo-300",
												children: isAr ? "✅ مبروك! تم استيفاء شرط المعاش الكامل 3,240 يوم" : "✅ Already reached 3,240 days!"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid grid-cols-2 gap-3 text-xs pt-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-slate-500",
														children: isAr ? "التاريخ المتوقع:" : "Est. Date:"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-base font-black text-slate-900 dark:text-white mt-0.5",
														children: est3240.monthLabel
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[11px] text-slate-500 font-mono",
														children: [
															"(",
															est3240.yearsNeeded.toFixed(1),
															" ",
															isAr ? "سنة" : "yrs",
															")"
														]
													})
												] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-slate-500",
														children: isAr ? "التكلفة المتبقية للتقاعد:" : "Est. Remaining Cost:"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-base font-black font-mono text-indigo-700 dark:text-indigo-400 mt-0.5 tabular-nums",
														children: [
															est3240.remainingBudget.toLocaleString("en-US", { minimumFractionDigits: 2 }),
															" ",
															currencySymbol
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[11px] text-slate-500 font-mono",
														children: [
															"(",
															quarterlyRetCost.toFixed(2),
															" ",
															currencySymbol,
															"/",
															isAr ? "تريمستر" : "Q",
															")"
														]
													})
												] })]
											})]
										})]
									})]
								});
							})()
						] });
					})()
				]
			}),
			subTab === "settings" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: handleSaveCpuSettingsTab,
				className: "space-y-5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5 shadow-xs",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إعدادات نسب الضريبة ومعاملات CPU" : "CPU Tax Rates & Coefficients" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 mt-0.5",
								children: isAr ? "عدّل نسبة الضريبة (10%)، معامل المهنة (6%)، معامل التقاعد (1.57)، والتنبيه قبل الدفع." : "Customize tax rate, profession coefficient, retirement multiplier & alert window."
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleResetDefaultBrackets,
								className: "px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استعادة الافتراضي" : "Restore Defaults" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "نسبة الضريبة (%)" : "Tax Rate (%)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "any",
									min: "0",
									value: draftTaxRate,
									onChange: (e) => setDraftTaxRate(e.target.value),
									className: "w-full px-3 py-2 text-sm font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "معامل المهنة (%)" : "Profession Coeff (%)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "any",
									min: "0",
									value: draftProfCoeff,
									onChange: (e) => setDraftProfCoeff(e.target.value),
									className: "w-full px-3 py-2 text-sm font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "معامل التقاعد (× AMO)" : "Retirement Coeff"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "any",
									min: "0",
									value: draftRetCoeff,
									onChange: (e) => setDraftRetCoeff(e.target.value),
									className: "w-full px-3 py-2 text-sm font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "التنبيه قبل الدفع (أيام)" : "Alert Before Due (d)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: "1",
									value: draftAlertDays,
									onChange: (e) => setDraftAlertDays(e.target.value),
									className: "w-full px-3 py-2 text-sm font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "أيام CNSS السابقة" : "Prior CNSS Days"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: "0",
									value: draftPriorDays,
									onChange: (e) => setDraftPriorDays(e.target.value),
									className: "w-full px-3 py-2 text-sm font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-rose-700 dark:text-rose-300 mb-1",
									children: isAr ? `الرسم المهني السنوي - الباتنتا في السنة (${currencySymbol})` : `Annual Patente Tax (${currencySymbol}/yr)`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "any",
									min: "0",
									value: draftAnnualPatente,
									onChange: (e) => setDraftAnnualPatente(e.target.value),
									className: "w-full px-3 py-2 text-sm font-mono font-black bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300"
								})] })
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-3 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								id: "cpuDefaultRetCheck",
								type: "checkbox",
								checked: draftRetDefault,
								onChange: (e) => setDraftRetDefault(e.target.checked),
								className: "w-4 h-4 text-emerald-600 rounded cursor-pointer"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								htmlFor: "cpuDefaultRetCheck",
								className: "text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer",
								children: isAr ? "تفعيل بريم التقاعد افتراضياً عند حساب التريمسترات الجديدة" : "Enable retirement contribution by default for new calculations"
							})]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "text-sm font-black text-slate-900 dark:text-white",
								children: isAr ? "تحديث جدول بريمات CNSS (الشرائح حسب الضريبة السنوية)" : "Manual CNSS AMO Brackets Table"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-500 mt-0.5",
								children: isAr ? "عدّل مبالغ بريم الصحة AMO الشهري لكل شريحة ضريبية؛ ويُحسب التقاعد تلقائياً بضرب AMO × المعامل." : "Edit monthly AMO per annual tax bracket; retirement auto-scales by multiplier."
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleAddBracket,
								className: "px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ إضافة شريحة" : "+ Add Bracket" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full text-start border-collapse text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
									className: "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-start",
											children: isAr ? "اسم الشريحة" : "Label"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: isAr ? "من ضريبة سنوية" : "Min Annual Tax"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: isAr ? "إلى ضريبة (فارغ = مفتوح)" : "Max Annual Tax"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: isAr ? `AMO شهري (${currencySymbol})` : "Monthly AMO"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: isAr ? "التقاعد الشهري (تلقائي)" : "Auto Ret./mo"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: isAr ? "حذف" : "Del"
										})
									] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
									className: "divide-y divide-slate-100 dark:divide-slate-800",
									children: draftBrackets.map((b, idx) => {
										const retPreview = (b.monthlyAmo * (parseFloat(draftRetCoeff) || 1.57)).toFixed(2);
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-3",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													value: b.label,
													onChange: (e) => handleUpdateBracketField(idx, "label", e.target.value),
													className: "w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-3",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													step: "any",
													value: b.minAnnualTax,
													onChange: (e) => handleUpdateBracketField(idx, "minAnnualTax", e.target.value),
													className: "w-24 mx-auto block px-2 py-1.5 text-xs font-mono text-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-3",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													step: "any",
													placeholder: "∞",
													value: b.maxAnnualTax === null ? "" : b.maxAnnualTax,
													onChange: (e) => handleUpdateBracketField(idx, "maxAnnualTax", e.target.value),
													className: "w-24 mx-auto block px-2 py-1.5 text-xs font-mono text-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-3",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													step: "any",
													value: b.monthlyAmo,
													onChange: (e) => handleUpdateBracketField(idx, "monthlyAmo", e.target.value),
													className: "w-24 mx-auto block px-2 py-1.5 text-xs font-mono font-black text-center bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-lg"
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2 px-3 text-center font-mono font-bold text-violet-700 dark:text-violet-300 tabular-nums",
												children: [
													retPreview,
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-3 text-center",
												children: draftBrackets.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setDraftBrackets((prev) => prev.filter((_, i) => i !== idx)),
													className: "p-1 text-slate-400 hover:text-rose-600",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
												})
											})
										] }, b.id);
									})
								})]
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex justify-end",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 shadow-sm",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ إعدادات CPU وجدول CNSS" : "Save CPU Settings & Brackets" })]
							})
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountingTvaExportModal, {
				isOpen: showAccountingModal,
				onClose: () => setShowAccountingModal(false)
			})
		]
	});
};
export { CpuTaxView };
