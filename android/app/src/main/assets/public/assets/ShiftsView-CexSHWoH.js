import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { _ as ResponsiveContainer, c as Bar, d as CartesianGrid, g as Legend, h as Tooltip, i as BarChart, m as Cell, o as YAxis, p as Pie, r as PieChart, s as XAxis, y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { An as calculateOrderSalesMetrics, Dn as buildProductCostMap, Nt as getLocalTodayYMD, jn as calculateSalesReport, jt as getExpenseCategoryLabel, n as usePos } from "./PosContext-Bp79RfsZ.js";
import { t as getT } from "./translations-jEJC4bAN.js";
import { t as DailySalesReportModal } from "./DailySalesReportModal-tX0OJ5ew.js";
import { An as Coins, Cn as Download, Dn as CreditCard, Hn as CircleCheck, In as ClipboardCheck, Jn as Check, Nt as Lock, On as Copy, Pn as Clock, Pt as LockOpen, S as TrendingUp, Sn as Ear, Tr as ArrowDownRight, Xn as ChartColumn, Xt as History, Yn as ChartPie, Z as RotateCcw, c as Wallet, dn as FileText, f as Users, gr as ArrowUpRight, n as Zap, nr as Calculator, r as X, rt as Printer, x as TriangleAlert } from "./vendor-ui-cArkjv07.js";
import { L as PinGateModal } from "./index-CvydgY-j.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/shifts/ShiftsView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CHART_PALETTE = [
	"#059669",
	"#2563EB",
	"#D97706",
	"#7C3AED",
	"#0D9488",
	"#DB2777",
	"#64748B"
];
var toLocalYMD = (isoStr) => {
	if (!isoStr) return "";
	const d = new Date(isoStr);
	if (Number.isNaN(d.getTime())) return isoStr.slice(0, 10);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
var MAD_DENOMINATIONS = [
	{
		key: "200",
		value: 200,
		label: "200 د.م"
	},
	{
		key: "100",
		value: 100,
		label: "100 د.م"
	},
	{
		key: "50",
		value: 50,
		label: "50 د.م"
	},
	{
		key: "20",
		value: 20,
		label: "20 د.م"
	},
	{
		key: "10",
		value: 10,
		label: "10 د.م"
	},
	{
		key: "5",
		value: 5,
		label: "5 د.م"
	},
	{
		key: "2",
		value: 2,
		label: "2 د.م"
	},
	{
		key: "1",
		value: 1,
		label: "1 د.م"
	},
	{
		key: "0.5",
		value: .5,
		label: "0.50 د.م"
	}
];
var ShiftsView = () => {
	const { currentShift, openNewShift, closeCurrentShift, addCashTransaction, shiftsHistory, currentEmergencySession, openEmergencySession, closeEmergencySession, todayEmergencyStats, shopEarRequests, currencySymbol, orders, expenses, products, categories, creditTransactions, setCurrentTab, isTabProtected, settings, isDark, language } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const [showPayInModal, setShowPayInModal] = (0, import_react.useState)(false);
	const [showPayOutModal, setShowPayOutModal] = (0, import_react.useState)(false);
	const [showCloseShiftModal, setShowCloseShiftModal] = (0, import_react.useState)(false);
	const [showOpenShiftModal, setShowOpenShiftModal] = (0, import_react.useState)(false);
	const [showReportModal, setShowReportModal] = (0, import_react.useState)(null);
	const [showDailyReportModal, setShowDailyReportModal] = (0, import_react.useState)(false);
	const [showStocktakePinModal, setShowStocktakePinModal] = (0, import_react.useState)(false);
	const SHIFTS_PAGE_SIZE = 25;
	const [visibleShiftsLimit, setVisibleShiftsLimit] = (0, import_react.useState)(SHIFTS_PAGE_SIZE);
	const loadMoreShiftsRef = (0, import_react.useRef)(null);
	const visibleShifts = (0, import_react.useMemo)(() => shiftsHistory.slice(0, visibleShiftsLimit), [shiftsHistory, visibleShiftsLimit]);
	(0, import_react.useEffect)(() => {
		const sentinel = loadMoreShiftsRef.current;
		if (!sentinel || visibleShiftsLimit >= shiftsHistory.length) return;
		if (typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) setVisibleShiftsLimit((prev) => Math.min(shiftsHistory.length, prev + SHIFTS_PAGE_SIZE));
		}, { rootMargin: "220px" });
		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [visibleShiftsLimit, shiftsHistory.length]);
	const [txAmount, setTxAmount] = (0, import_react.useState)(50);
	const [txReason, setTxReason] = (0, import_react.useState)("");
	const [openFloat, setOpenFloat] = (0, import_react.useState)(500);
	const [openCashier, setOpenCashier] = (0, import_react.useState)(currentShift.cashierName || "كاشير كادي");
	const [countedCash, setCountedCash] = (0, import_react.useState)(500);
	const [closingNotes, setClosingNotes] = (0, import_react.useState)("");
	const [useDenominationCounter, setUseDenominationCounter] = (0, import_react.useState)(false);
	const [denominations, setDenominations] = (0, import_react.useState)({});
	const [includeCreditCollections, setIncludeCreditCollections] = (0, import_react.useState)(false);
	const [retainedFloat, setRetainedFloat] = (0, import_react.useState)(currentShift.startingCash || 0);
	const [reopenNextShift, setReopenNextShift] = (0, import_react.useState)(true);
	const [copiedReport, setCopiedReport] = (0, import_react.useState)(false);
	const [eodChartMode, setEodChartMode] = (0, import_react.useState)("periods");
	const [eodScope, setEodScope] = (0, import_react.useState)("today");
	const shiftMetrics = (0, import_react.useMemo)(() => {
		const shiftStartTime = new Date(currentShift.openedAt).getTime();
		const shiftStartDateStr = currentShift.openedAt.slice(0, 10);
		const activeOrders = orders.filter((o) => new Date(o.date).getTime() >= shiftStartTime && o.status === "completed" && !o.isEmergencyOvertime);
		const refundOrders = orders.filter((o) => new Date(o.date).getTime() >= shiftStartTime && !o.isEmergencyOvertime && (o.status === "refunded" || o.status === "partially_refunded"));
		const productCostMap = buildProductCostMap(products);
		let liveCashSales = 0;
		let liveCardSales = 0;
		let liveApplePaySales = 0;
		let liveCreditSales = 0;
		let liveGrossSales = 0;
		let liveTaxes = 0;
		let liveCostOfGoods = 0;
		const paymentCounts = {
			cash: 0,
			card: 0,
			apple_pay: 0,
			credit: 0,
			split: 0
		};
		activeOrders.forEach((o) => {
			const orderMetrics = calculateOrderSalesMetrics(o, productCostMap);
			liveGrossSales += orderMetrics.amount;
			liveTaxes += o.taxTotal;
			liveCostOfGoods += orderMetrics.cost;
			if (o.paymentMethod === "cash") {
				liveCashSales += o.grandTotal;
				paymentCounts.cash += 1;
			} else if (o.paymentMethod === "card") {
				liveCardSales += o.grandTotal;
				paymentCounts.card += 1;
			} else if (o.paymentMethod === "apple_pay") {
				liveApplePaySales += o.grandTotal;
				paymentCounts.apple_pay += 1;
			} else if (o.paymentMethod === "credit") {
				liveCreditSales += o.grandTotal;
				paymentCounts.credit += 1;
			} else if (o.paymentMethod === "split" && o.splitDetails) {
				liveCashSales += o.splitDetails.cash || 0;
				liveCardSales += o.splitDetails.card || 0;
				liveApplePaySales += o.splitDetails.applePay || 0;
				paymentCounts.split += 1;
			}
		});
		const liveRefunds = refundOrders.reduce((sum, o) => sum + (o.refundedAmount || o.grandTotal), 0);
		const liveCreditCollections = creditTransactions.filter((tx) => tx.type === "payment" && new Date(tx.date).getTime() >= shiftStartTime).reduce((sum, tx) => sum + tx.amount, 0);
		const shiftExpensesList = expenses.filter((e) => new Date(e.createdAt).getTime() >= shiftStartTime || e.date >= shiftStartDateStr);
		const liveExpenses = shiftExpensesList.filter((e) => e.category !== "merchandise").reduce((sum, e) => sum + e.amount, 0);
		let totalPayIns = 0;
		let totalPayOuts = 0;
		(currentShift.cashTransactions || []).forEach((tx) => {
			if (tx.type === "pay_in") totalPayIns += tx.amount;
			if (tx.type === "pay_out") totalPayOuts += tx.amount;
		});
		const netSales = liveGrossSales - liveTaxes;
		const grossProfit = netSales - liveCostOfGoods;
		const netProfit = grossProfit - liveExpenses;
		const profitMarginPct = netSales > 0 ? netProfit / netSales * 100 : 0;
		const baseExpectedCash = currentShift.startingCash + liveCashSales + totalPayIns - totalPayOuts;
		const expectedCashWithOptionalCredit = baseExpectedCash + (includeCreditCollections ? liveCreditCollections : 0);
		return {
			activeOrdersCount: activeOrders.length,
			refundOrdersCount: refundOrders.length,
			liveRefunds: Number(liveRefunds.toFixed(2)),
			paymentCounts,
			liveCashSales: Number(liveCashSales.toFixed(2)),
			liveCardSales: Number(liveCardSales.toFixed(2)),
			liveApplePaySales: Number(liveApplePaySales.toFixed(2)),
			liveCreditSales: Number(liveCreditSales.toFixed(2)),
			liveGrossSales: Number(liveGrossSales.toFixed(2)),
			liveTaxes: Number(liveTaxes.toFixed(2)),
			liveCostOfGoods: Number(liveCostOfGoods.toFixed(2)),
			liveExpenses: Number(liveExpenses.toFixed(2)),
			shiftExpensesList,
			liveCreditCollections: Number(liveCreditCollections.toFixed(2)),
			totalPayIns: Number(totalPayIns.toFixed(2)),
			totalPayOuts: Number(totalPayOuts.toFixed(2)),
			netSales: Number(netSales.toFixed(2)),
			grossProfit: Number(grossProfit.toFixed(2)),
			netProfit: Number(netProfit.toFixed(2)),
			profitMarginPct: Number(profitMarginPct.toFixed(1)),
			baseExpectedCash: Number(baseExpectedCash.toFixed(2)),
			expectedCashInDrawer: Number(expectedCashWithOptionalCredit.toFixed(2))
		};
	}, [
		currentShift,
		orders,
		products,
		expenses,
		creditTransactions,
		includeCreditCollections
	]);
	const eodSummaryData = (0, import_react.useMemo)(() => {
		const todayYMD = getLocalTodayYMD();
		const shiftStartTime = new Date(currentShift.openedAt).getTime();
		const shiftStartDateStr = toLocalYMD(currentShift.openedAt) || currentShift.openedAt.slice(0, 10);
		const scopeOrders = orders.filter((o) => {
			if (o.status === "refunded") return false;
			if (eodScope === "shift") return new Date(o.date).getTime() >= shiftStartTime;
			return toLocalYMD(o.date) === todayYMD;
		});
		const scopeExpenses = expenses.filter((e) => {
			if (e.category === "merchandise") return false;
			if (eodScope === "shift") return new Date(e.createdAt).getTime() >= shiftStartTime || e.date >= shiftStartDateStr;
			return (e.date ? e.date.slice(0, 10) : toLocalYMD(e.createdAt)) === todayYMD;
		});
		const productCostMap = buildProductCostMap(products);
		const scopeReport = calculateSalesReport(scopeOrders, products);
		let grossSales = scopeReport.totalAmount;
		let taxes = 0;
		let cogs = scopeReport.totalCost;
		const periods = [
			{
				key: "morning",
				label: isAr ? "الصباح" : "Morning",
				timeRange: "06:00 - 11:59",
				sales: 0,
				profit: 0,
				ordersCount: 0
			},
			{
				key: "noon",
				label: isAr ? "الظهر" : "Midday",
				timeRange: "12:00 - 15:59",
				sales: 0,
				profit: 0,
				ordersCount: 0
			},
			{
				key: "afternoon",
				label: isAr ? "العصر" : "Afternoon",
				timeRange: "16:00 - 19:59",
				sales: 0,
				profit: 0,
				ordersCount: 0
			},
			{
				key: "evening",
				label: isAr ? "المساء والليل" : "Evening",
				timeRange: "20:00 - 05:59",
				sales: 0,
				profit: 0,
				ordersCount: 0
			}
		];
		const productCategoryLookup = /* @__PURE__ */ new Map();
		products.forEach((p) => {
			productCategoryLookup.set(p.id, p.categoryId);
		});
		const categoryNameLookup = /* @__PURE__ */ new Map();
		categories.forEach((c) => {
			categoryNameLookup.set(c.id, isAr ? c.name : c.nameEn || c.name);
		});
		const categoryMap = /* @__PURE__ */ new Map();
		scopeOrders.forEach((o) => {
			const orderMetrics = calculateOrderSalesMetrics(o, productCostMap);
			taxes += o.taxTotal || 0;
			const orderDate = new Date(o.date);
			const hour = Number.isNaN(orderDate.getTime()) ? 12 : orderDate.getHours();
			const periodIdx = hour >= 6 && hour < 12 ? 0 : hour >= 12 && hour < 16 ? 1 : hour >= 16 && hour < 20 ? 2 : 3;
			const orderNetProfitBeforeExp = orderMetrics.profit - (o.taxTotal || 0);
			periods[periodIdx].sales += orderMetrics.amount;
			periods[periodIdx].profit += orderNetProfitBeforeExp;
			periods[periodIdx].ordersCount += 1;
			o.items.forEach((item) => {
				const soldQty = Math.max(0, (item.quantity || 0) - (item.returnedQty || 0));
				if (soldQty <= 0) return;
				const lineSales = item.quantity > 0 ? (item.total || 0) * soldQty / item.quantity : item.total || 0;
				const unitCost = item.costPrice !== void 0 && item.costPrice !== null ? Number(item.costPrice) || 0 : productCostMap.get(item.productId) ?? 0;
				const catId = productCategoryLookup.get(item.productId) || "uncategorized";
				const catName = categoryNameLookup.get(catId) || (isAr ? "منتجات متنوعة" : "Uncategorized");
				let entry = categoryMap.get(catId);
				if (!entry) {
					entry = {
						id: catId,
						name: catName,
						sales: 0,
						profit: 0,
						qty: 0,
						orderIds: /* @__PURE__ */ new Set()
					};
					categoryMap.set(catId, entry);
				}
				entry.sales += lineSales;
				entry.profit += lineSales - unitCost * soldQty;
				entry.qty += soldQty;
				entry.orderIds.add(o.id);
			});
		});
		const totalExpenses = scopeExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
		const netSales = grossSales - taxes;
		const grossProfit = netSales - cogs;
		const netProfitAfterExpenses = grossProfit - totalExpenses;
		const netMarginPct = netSales > 0 ? netProfitAfterExpenses / netSales * 100 : 0;
		const periodBuckets = periods.map((p) => ({
			...p,
			sales: Number(p.sales.toFixed(2)),
			profit: Number(p.profit.toFixed(2)),
			sharePct: grossSales > 0 ? Number((p.sales / grossSales * 100).toFixed(1)) : 0
		}));
		const peakPeriod = periodBuckets.reduce((best, cur) => cur.sales > best.sales ? cur : best, periodBuckets[0]);
		const categoryBuckets = Array.from(categoryMap.values()).sort((a, b) => b.sales - a.sales).map((entry, idx) => ({
			id: entry.id,
			name: entry.name,
			sales: Number(entry.sales.toFixed(2)),
			profit: Number(entry.profit.toFixed(2)),
			qty: Number(entry.qty.toFixed(2)),
			ordersCount: entry.orderIds.size,
			sharePct: grossSales > 0 ? Number((entry.sales / grossSales * 100).toFixed(1)) : 0,
			color: CHART_PALETTE[idx % CHART_PALETTE.length]
		}));
		return {
			ordersCount: scopeOrders.length,
			expensesCount: scopeExpenses.length,
			grossSales: Number(grossSales.toFixed(2)),
			taxes: Number(taxes.toFixed(2)),
			netSales: Number(netSales.toFixed(2)),
			cogs: Number(cogs.toFixed(2)),
			grossProfit: Number(grossProfit.toFixed(2)),
			totalExpenses: Number(totalExpenses.toFixed(2)),
			netProfitAfterExpenses: Number(netProfitAfterExpenses.toFixed(2)),
			netMarginPct: Number(netMarginPct.toFixed(1)),
			periodBuckets,
			peakPeriod,
			categoryBuckets
		};
	}, [
		orders,
		expenses,
		products,
		categories,
		currentShift.openedAt,
		eodScope,
		isAr
	]);
	const denominationTotal = (0, import_react.useMemo)(() => {
		return Number(MAD_DENOMINATIONS.reduce((sum, d) => sum + d.value * (denominations[d.key] || 0), 0).toFixed(2));
	}, [denominations]);
	const effectiveCountedCash = useDenominationCounter ? denominationTotal : countedCash;
	const liveDiscrepancy = Number((effectiveCountedCash - shiftMetrics.expectedCashInDrawer).toFixed(2));
	const merchantTakeHomeCash = Number(Math.max(0, effectiveCountedCash - retainedFloat).toFixed(2));
	const openEodModalRef = (0, import_react.useRef)(() => {});
	openEodModalRef.current = () => {
		if (currentShift.status === "open") {
			setCountedCash(shiftMetrics.expectedCashInDrawer);
			setRetainedFloat(currentShift.startingCash);
			setShowCloseShiftModal(true);
		} else setShowOpenShiftModal(true);
	};
	(0, import_react.useEffect)(() => {
		if (sessionStorage.getItem("kadi_open_eod_modal") === "1") {
			sessionStorage.removeItem("kadi_open_eod_modal");
			openEodModalRef.current();
		}
		if (sessionStorage.getItem("kadi_open_daily_report") === "1") {
			sessionStorage.removeItem("kadi_open_daily_report");
			setShowDailyReportModal(true);
		}
		const handleOpenEodEvent = () => {
			sessionStorage.removeItem("kadi_open_eod_modal");
			openEodModalRef.current();
		};
		const handleOpenDailyReportEvent = () => {
			sessionStorage.removeItem("kadi_open_daily_report");
			setShowDailyReportModal(true);
		};
		window.addEventListener("kadi:open-eod-closing", handleOpenEodEvent);
		window.addEventListener("kadi:open-daily-report", handleOpenDailyReportEvent);
		return () => {
			window.removeEventListener("kadi:open-eod-closing", handleOpenEodEvent);
			window.removeEventListener("kadi:open-daily-report", handleOpenDailyReportEvent);
		};
	}, []);
	const handlePayIn = (e) => {
		e.preventDefault();
		if (txAmount > 0) {
			addCashTransaction("pay_in", txAmount, txReason.trim() || "إيداع نقدي إضافي");
			setShowPayInModal(false);
			setTxAmount(50);
			setTxReason("");
		}
	};
	const handlePayOut = (e) => {
		e.preventDefault();
		if (txAmount > 0) {
			addCashTransaction("pay_out", txAmount, txReason.trim() || "سحب نقدي / مصروفات");
			setShowPayOutModal(false);
			setTxAmount(50);
			setTxReason("");
		}
	};
	const handleCloseShift = (e) => {
		e.preventDefault();
		const closed = closeCurrentShift(effectiveCountedCash, {
			closingNotes,
			denominationBreakdown: useDenominationCounter ? denominations : void 0,
			includeCreditCollectionsInExpectedCash: includeCreditCollections,
			retainedFloatForNextDay: retainedFloat,
			reopenNextShiftWithRetainedFloat: reopenNextShift
		});
		setShowCloseShiftModal(false);
		setClosingNotes("");
		setDenominations({});
		setUseDenominationCounter(false);
		setCopiedReport(false);
		setShowReportModal(closed);
	};
	const buildMerchantZReportText = (report) => {
		const storeTitle = settings?.storeName || "Kadi POS";
		const diff = report.discrepancy ?? 0;
		const diffLabel = diff === 0 ? "مقاد 100% ✅" : diff > 0 ? `فائض +${diff.toFixed(2)} ${currencySymbol}` : `عجز ${diff.toFixed(2)} ${currencySymbol}`;
		const closedAtStr = report.closedAt ? new Date(report.closedAt).toLocaleString("ar-MA") : (/* @__PURE__ */ new Date()).toLocaleString("ar-MA");
		return [
			`📊 تقرير إغلاق صندوق التاجر - ${storeTitle}`,
			`الوردية: #${report.shiftNumber} | المسؤول: ${report.cashierName}`,
			`تاريخ الإغلاق: ${closedAtStr}`,
			`-----------------------------`,
			`💰 إجمالي المبيعات: ${(report.grossSales ?? 0).toFixed(2)} ${currencySymbol}`,
			`📦 تكلفة السلعة: -${(report.totalCostOfGoods ?? 0).toFixed(2)} ${currencySymbol}`,
			`🧾 مصاريف اليوم: -${(report.totalExpenses ?? 0).toFixed(2)} ${currencySymbol}`,
			`📈 الربح الصافي: ${(report.netProfit ?? 0).toFixed(2)} ${currencySymbol}`,
			`-----------------------------`,
			`💵 مبيعات الكاش: ${(report.totalCashSales ?? 0).toFixed(2)} ${currencySymbol}`,
			`💳 مبيعات البطاقة: ${((report.totalCardSales ?? 0) + (report.totalApplePaySales ?? 0)).toFixed(2)} ${currencySymbol}`,
			`📒 الكريدي الممنوح: ${(report.totalCreditSales ?? 0).toFixed(2)} ${currencySymbol}`,
			`📥 المتوقع بالصندوق: ${(report.expectedCash ?? 0).toFixed(2)} ${currencySymbol}`,
			`🧮 المعدود فعلياً: ${(report.actualCashCounted ?? 0).toFixed(2)} ${currencySymbol}`,
			`⚖️ حالة الصندوق: ${diffLabel}`,
			`-----------------------------`,
			`🏦 فوندو الغد المتروك بالدرج: ${(report.retainedFloatForNextDay ?? 0).toFixed(2)} ${currencySymbol}`,
			`🤝 الفلوس المسحوبة للتاجر: ${(report.merchantWithdrawnCash ?? 0).toFixed(2)} ${currencySymbol}`,
			report.closingNotes ? `📝 ملاحظات: ${report.closingNotes}` : ""
		].filter(Boolean).join("\n");
	};
	const handleCopyZReport = async (report) => {
		try {
			await navigator.clipboard.writeText(buildMerchantZReportText(report));
			setCopiedReport(true);
			window.setTimeout(() => setCopiedReport(false), 2500);
		} catch {}
	};
	const handleDownloadZReport = (report) => {
		const content = buildMerchantZReportText(report);
		const blob = new Blob([`\uFEFF${content}`], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `z-report-shift-${report.shiftNumber}.txt`;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		URL.revokeObjectURL(url);
	};
	const handleOpenShift = (e) => {
		e.preventDefault();
		openNewShift(openFloat, openCashier);
		setShowOpenShiftModal(false);
	};
	const openStocktakeDirect = () => {
		setCurrentTab("inventory");
		window.setTimeout(() => {
			window.dispatchEvent(new CustomEvent("kadi:open-stocktake"));
		}, 60);
	};
	const handleGoToStocktake = () => {
		if (isTabProtected("inventory")) setShowStocktakePinModal(true);
		else openStocktakeDirect();
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-6 space-y-4 sm:space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-3 mb-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: `px-3 py-1 text-xs font-extrabold rounded-full ${currentShift.status === "open" ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800" : currentEmergencySession?.status === "open" ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"}`,
							children: [
								currentShift.status === "open" ? t.open_shift : currentEmergencySession?.status === "open" ? isAr ? "فتح استعجالي مفتوح · بلا مدة محدودة" : "Emergency Open · Unlimited" : t.closed_shift,
								" ",
								"· #",
								currentShift.shiftNumber
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-xs text-slate-400 font-medium",
							children: [
								isAr ? "بدأت في:" : "Opened:",
								" ",
								new Date(currentShift.openedAt).toLocaleTimeString([], {
									hour: "2-digit",
									minute: "2-digit"
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-2xl font-black text-slate-900 dark:text-white",
						children: currentShift.cashierName
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
						children: [
							isAr ? "رصيد الصباح (فوندو الصندوق):" : t.opening_float,
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-bold tabular-nums font-mono",
								children: [
									currentShift.startingCash.toFixed(2),
									" ",
									currencySymbol
								]
							})
						]
					})
				] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowDailyReportModal(true),
							className: "px-4 py-2 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 transition-colors flex items-center gap-1.5 shadow-2xs whitespace-nowrap shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تقرير الإغلاق النهاري" : "Daily Closing Report" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleGoToStocktake,
							className: "px-4 py-2 text-xs font-bold rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 transition-colors flex items-center gap-1.5 shadow-2xs whitespace-nowrap shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جرد المخزون الحقيقي (الحانوت)" : "Shop Stocktake" })]
						}),
						currentShift.status === "open" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								onClick: () => setShowPayInModal(true),
								className: "px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-emerald-700 dark:text-emerald-400 transition-colors flex items-center gap-1.5 shadow-2xs whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.pay_in })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								onClick: () => setShowPayOutModal(true),
								className: "px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-rose-600 dark:text-rose-400 transition-colors flex items-center gap-1.5 shadow-2xs whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.pay_out })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								onClick: () => openEodModalRef.current(),
								className: "px-5 py-2.5 text-xs sm:text-sm font-black rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors flex items-center gap-2 shadow-md ring-2 ring-rose-500/25 whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إغلاق الصندوق آخر النهار" : t.close_shift_btn })]
							})
						] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [currentEmergencySession?.status === "open" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => closeEmergencySession(),
								className: "px-4 py-2.5 text-xs sm:text-sm font-black rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إغلاق الفتح الاستعجالي بيدي" : "Close Emergency Opening" })]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => openEmergencySession(),
								className: "px-4 py-2.5 text-xs sm:text-sm font-black rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح استعجالي (بلا مدة)" : "Emergency Open" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								onClick: () => setShowOpenShiftModal(true),
								className: "px-4 py-2.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LockOpen, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.open_shift_btn })]
							})]
						})
					]
				})]
			}),
			(currentShift.status === "closed" || todayEmergencyStats.openingsCount > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: `rounded-2xl p-4 sm:p-5 border transition-colors ${currentEmergencySession?.status === "open" ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"}`,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col lg:flex-row lg:items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: `inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${currentEmergencySession?.status === "open" ? "bg-amber-500 text-slate-950" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: currentEmergencySession?.status === "open" ? isAr ? "الفتح الاستعجالي شغال الآن (مفتوح بلا مدة محدودة)" : "Emergency Open Active (No Auto-Close Timer)" : isAr ? "الفتح الاستعجالي والوقت بدل الضائع" : "Emergency Re-Opening & Overtime" })]
								}), currentEmergencySession?.status === "open" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs font-mono tabular-nums text-amber-800 dark:text-amber-300",
									children: [
										isAr ? "تحلّ في:" : "Opened:",
										" ",
										new Date(currentEmergencySession.openedAt).toLocaleTimeString([], {
											hour: "2-digit",
											minute: "2-digit"
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm sm:text-base font-extrabold text-slate-900 dark:text-white",
								children: isAr ? `اليوم حليتي استعجالي ${todayEmergencyStats.openingsCount} مرات، و جاوك ${todayEmergencyStats.customersCount} زبون من بعد السدان` : `Today you opened emergency ${todayEmergencyStats.openingsCount} times, serving ${todayEmergencyStats.customersCount} customers after closing`
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-slate-400",
								children: isAr ? "مبيعات الوقت بدل الضائع كتتحسب بوحدها، والصندوق كيبقى محلول حتى تسدو بيدك ملي كتسالي الروينة." : "Overtime sales are tracked separately from your closed shift, and the drawer stays open until you manually close it."
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-3 shrink-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-semibold text-slate-500 dark:text-slate-400",
									children: isAr ? "مبيعات الوقت بدل الضائع" : "Overtime Sales"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-base font-black font-mono tabular-nums text-amber-700 dark:text-amber-300",
									children: [
										todayEmergencyStats.totalSales.toFixed(2),
										" ",
										currencySymbol
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-semibold text-slate-500 dark:text-slate-400",
									children: isAr ? "زبناء بعد السدان" : "After-Hours Customers"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-base font-black font-mono tabular-nums text-slate-900 dark:text-white flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { className: "w-4 h-4 text-amber-600 dark:text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: todayEmergencyStats.customersCount })]
								})]
							}),
							currentShift.status === "closed" && (currentEmergencySession?.status === "open" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => closeEmergencySession(),
								className: "px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إغلاق الفتح الاستعجالي" : "Close Emergency" })]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => openEmergencySession(),
								className: "px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح استعجالي الآن" : "Emergency Open" })]
							})),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setCurrentTab("customers_peak"),
								className: "px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0",
								children: isAr ? "صفحة الزبناء و الذروة" : "Customers & Peak"
							})
						]
					})]
				})
			}),
			shopEarRequests.length > 0 && (() => {
				const todayKey = getLocalTodayYMD();
				const weekAgoMs = Date.now() - 6048e5;
				const todayReqs = shopEarRequests.filter((r) => r.dateKey === todayKey && r.status !== "notified");
				const weekReqs = shopEarRequests.filter((r) => {
					const ms = new Date(r.requestedAt).getTime();
					return !Number.isNaN(ms) && ms >= weekAgoMs && r.status !== "notified";
				});
				const counts = /* @__PURE__ */ new Map();
				weekReqs.forEach((r) => {
					const prev = counts.get(r.normalizedName) || {
						name: r.itemName,
						today: 0,
						week: 0
					};
					prev.week += 1;
					if (r.dateKey === todayKey) prev.today += 1;
					counts.set(r.normalizedName, prev);
				});
				const topItem = Array.from(counts.values()).sort((a, b) => b.today - a.today || b.week - a.week)[0];
				const arrivedCnt = shopEarRequests.filter((r) => r.status === "arrived").length;
				if (!topItem && arrivedCnt === 0) return null;
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-2xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ear, { className: "w-4 h-4" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs space-y-0.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "font-black text-slate-900 dark:text-white",
								children: isAr ? "خلاصة ودن الحانوت (السلعة اللي كتخسرك فلوس)" : "Shop Ear Evening Summary"
							}), topItem && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-slate-600 dark:text-slate-300 font-semibold",
								children: isAr ? `اليوم ${todayReqs.length} طلب (${topItem.today} على "${topItem.name}") · هاد السيمانة ${topItem.week} واحد سول على "${topItem.name}" و ما جبتيهاش` : `Today: ${todayReqs.length} missed · This week: ${topItem.week} asked for "${topItem.name}"`
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setCurrentTab("shop_ear"),
						className: "px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black whitespace-nowrap shrink-0",
						children: arrivedCnt > 0 ? isAr ? `ورقة الجملة وإخبار ${arrivedCnt} زبون` : `Wholesale & Notify (${arrivedCnt})` : isAr ? "فتح ورقة الجملة (ودن الحانوت)" : "Open Wholesale Sheet"
					})]
				});
			})(),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs font-bold text-slate-500 dark:text-slate-400",
									children: isAr ? "الفلوس المفروض تكون في الصندوق" : t.expected_cash
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Coins, { className: "w-4 h-4 text-emerald-600" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-2xl font-black text-slate-900 dark:text-white mt-1.5 tabular-nums font-mono",
								children: [
									shiftMetrics.expectedCashInDrawer.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-400 mt-1.5",
								children: isAr ? `الصباح (${currentShift.startingCash}) + كاش (${shiftMetrics.liveCashSales}) + إيداع (${shiftMetrics.totalPayIns}) - سحب (${shiftMetrics.totalPayOuts})` : "Opening + Cash Sales + Pay Ins - Pay Outs"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-300/70 dark:border-emerald-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs font-bold text-emerald-700 dark:text-emerald-300",
									children: isAr ? "الربح الصافي الحقيقي (بعد المصاريف والتكلفة)" : "True Net Profit"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 text-emerald-600" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `text-2xl font-black mt-1.5 tabular-nums font-mono ${shiftMetrics.netProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
								children: [
									shiftMetrics.netProfit >= 0 ? "+" : "",
									shiftMetrics.netProfit.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 mt-1.5",
								children: isAr ? `ربح البيع (${shiftMetrics.grossProfit.toFixed(2)}) - المصاريف (${shiftMetrics.liveExpenses.toFixed(2)}) · الهامش ${shiftMetrics.profitMarginPct}%` : `Gross Profit (${shiftMetrics.grossProfit.toFixed(2)}) - Expenses (${shiftMetrics.liveExpenses.toFixed(2)})`
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-bold text-slate-500 dark:text-slate-400",
								children: isAr ? "إجمالي المبيعات وتكلفة السلعة" : "Gross Sales & COGS"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-2xl font-black text-slate-900 dark:text-white mt-1.5 tabular-nums font-mono",
								children: [
									shiftMetrics.liveGrossSales.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-400 mt-1.5 flex flex-wrap items-center gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										shiftMetrics.activeOrdersCount,
										" ",
										isAr ? "فاتورة" : "orders"
									] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										isAr ? "تكلفة السلعة:" : "COGS:",
										" ",
										shiftMetrics.liveCostOfGoods.toFixed(2)
									] })
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
							children: isAr ? "مبيعات الكاش (نقداً)" : "Cash Sales"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums font-mono",
							children: [
								shiftMetrics.liveCashSales.toFixed(2),
								" ",
								currencySymbol
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
							children: isAr ? "مبيعات البطاقة / TPE" : "Card & Digital Sales"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xl font-black text-blue-600 dark:text-blue-400 mt-1 tabular-nums font-mono",
							children: [
								(shiftMetrics.liveCardSales + shiftMetrics.liveApplePaySales).toFixed(2),
								" ",
								currencySymbol
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
							children: isAr ? "الكريدي اليوم (مبيعات / تحصيل)" : "Credit (Sales / Collected)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-lg font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums font-mono flex items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: shiftMetrics.liveCreditSales.toFixed(2) }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-400 text-xs",
									children: "/"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-emerald-600 dark:text-emerald-400",
									children: [
										"+",
										shiftMetrics.liveCreditCollections.toFixed(2),
										" ",
										currencySymbol
									]
								})
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-6",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-base sm:text-lg font-extrabold text-slate-900 dark:text-white",
							children: isAr ? "ملخص نهاية اليوم وتوزيع المبيعات" : "End-of-Day Summary & Sales Distribution"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: eodScope === "today" ? isAr ? "نطاق العرض: اليوم الكامل" : "Scope: Full Day" : isAr ? `نطاق العرض: الوردية #${currentShift.shiftNumber}` : `Scope: Shift #${currentShift.shiftNumber}` }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: "·"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums",
									children: [
										eodSummaryData.ordersCount,
										" ",
										isAr ? "فاتورة" : "orders"
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: "·"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums",
									children: [
										eodSummaryData.expensesCount,
										" ",
										isAr ? "مصروف" : "expenses"
									]
								})
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setEodScope("today"),
								className: `px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${eodScope === "today" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
								children: isAr ? "اليوم بالكامل" : "Full Day"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setEodScope("shift"),
								className: `px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${eodScope === "shift" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
								children: isAr ? "الوردية الحالية" : "Current Shift"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setEodChartMode("periods"),
								className: `flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${eodChartMode === "periods" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فترات اليوم" : "Day Periods" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setEodChartMode("categories"),
								className: `flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${eodChartMode === "categories" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartPie, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فئات المنتجات" : "Product Categories" })]
							})]
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "lg:col-span-8 min-w-0 flex flex-col justify-between space-y-5",
						children: eodSummaryData.ordersCount === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex-1 min-h-[280px] flex flex-col items-center justify-center text-center px-6 py-10 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "w-9 h-9 text-slate-400" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-bold text-slate-700 dark:text-slate-200",
										children: isAr ? "لا توجد مبيعات مسجلة في هذا النطاق بعد" : "No completed sales recorded in this scope yet"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-slate-400",
										children: isAr ? "سيظهر هنا الرسم البياني لتوزيع المبيعات حسب فترات اليوم وفئات المنتجات بمجرد تسجيل أول عملية بيع." : "Sales breakdown charts by time period and product category will appear once orders are recorded."
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setCurrentTab("pos"),
									className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0",
									children: isAr ? "الانتقال لنقطة البيع" : "Go to POS Register"
								})
							]
						}) : eodChartMode === "periods" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full h-[270px] min-w-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
								width: "100%",
								height: "100%",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
									data: eodSummaryData.periodBuckets,
									margin: {
										top: 10,
										right: 12,
										left: 0,
										bottom: 4
									},
									barGap: 8,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
											strokeDasharray: "3 3",
											stroke: isDark ? "#1e293b" : "#e2e8f0",
											strokeOpacity: isDark ? .85 : .7,
											vertical: false
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
											dataKey: "label",
											tick: {
												fontSize: 12,
												fontWeight: 700,
												fill: isDark ? "#cbd5e1" : "#334155"
											},
											axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" },
											tickLine: false
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
											tick: {
												fontSize: 11,
												fill: isDark ? "#94a3b8" : "#64748b"
											},
											axisLine: false,
											tickLine: false,
											width: 54
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, {
											cursor: { fill: isDark ? "rgba(30,41,59,0.5)" : "rgba(241,245,249,0.8)" },
											content: ({ active, payload }) => {
												if (active && payload && payload.length) {
													const row = payload[0].payload;
													return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "bg-slate-900 text-white p-3.5 rounded-xl shadow-xl text-xs space-y-1.5 border border-slate-700 min-w-[190px]",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "font-black text-slate-100 flex items-center justify-between gap-3",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: row.label }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "text-[11px] font-mono text-slate-400",
																	children: row.timeRange
																})]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex justify-between gap-4 font-mono tabular-nums text-emerald-400 font-bold",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المبيعات:" : "Sales:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
																	row.sales.toFixed(2),
																	" ",
																	currencySymbol
																] })]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex justify-between gap-4 font-mono tabular-nums text-sky-400 font-bold",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ربح البيع:" : "Gross Profit:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
																	row.profit.toFixed(2),
																	" ",
																	currencySymbol
																] })]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex justify-between gap-4 pt-1 border-t border-slate-700 text-slate-300 font-mono tabular-nums",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
																	row.ordersCount,
																	" ",
																	isAr ? "فاتورة" : "orders"
																] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [row.sharePct, "%"] })]
															})
														]
													});
												}
												return null;
											}
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { wrapperStyle: {
											fontSize: "12px",
											fontWeight: 700,
											paddingTop: "8px"
										} }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
											dataKey: "sales",
											name: isAr ? "إجمالي المبيعات" : "Sales",
											fill: "#059669",
											radius: [
												8,
												8,
												0,
												0
											],
											maxBarSize: 44
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
											dataKey: "profit",
											name: isAr ? "ربح البيع" : "Gross Profit",
											fill: "#2563EB",
											radius: [
												8,
												8,
												0,
												0
											],
											maxBarSize: 44
										})
									]
								})
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800",
							children: eodSummaryData.periodBuckets.map((p) => {
								const isPeak = eodSummaryData.peakPeriod.key === p.key && p.sales > 0;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-3 rounded-xl border ${isPeak ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800" : "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800"}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-1 text-xs font-extrabold text-slate-800 dark:text-slate-100",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: p.label }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums text-[11px] text-emerald-700 dark:text-emerald-400",
												children: [p.sharePct, "%"]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-400 font-mono mt-0.5",
											children: p.timeRange
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1.5",
											children: [
												p.sales.toFixed(2),
												" ",
												currencySymbol
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5",
											children: [
												p.ordersCount,
												" ",
												isAr ? "فاتورة" : "orders",
												isPeak ? isAr ? " · الذروة" : " · Peak" : ""
											]
										})
									]
								}, p.key);
							})
						})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 md:grid-cols-12 gap-5 items-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "md:col-span-5 h-[260px] min-w-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
									width: "100%",
									height: "100%",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(PieChart, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pie, {
										data: eodSummaryData.categoryBuckets,
										dataKey: "sales",
										nameKey: "name",
										cx: "50%",
										cy: "50%",
										innerRadius: 56,
										outerRadius: 92,
										paddingAngle: 2,
										stroke: isDark ? "#0a0f18" : "#ffffff",
										strokeWidth: 2,
										children: eodSummaryData.categoryBuckets.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, { fill: entry.color }, entry.id))
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
										if (active && payload && payload.length) {
											const row = payload[0].payload;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 border border-slate-700",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "font-black text-slate-100",
														children: row.name
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "font-mono tabular-nums text-emerald-400 font-bold",
														children: [
															row.sales.toFixed(2),
															" ",
															currencySymbol,
															" (",
															row.sharePct,
															"%)"
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "font-mono tabular-nums text-slate-300",
														children: [
															isAr ? "الربح:" : "Profit:",
															" ",
															row.profit.toFixed(2),
															" ",
															currencySymbol
														]
													})
												]
											});
										}
										return null;
									} })] })
								})
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "md:col-span-7 overflow-x-auto",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-xs text-left rtl:text-right",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
										className: "text-slate-500 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-800",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 pe-3",
												children: isAr ? "الفئة" : "Category"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-center",
												children: isAr ? "الكمية" : "Qty"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-end",
												children: isAr ? "الحصة" : "Share"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-end",
												children: isAr ? "المبيعات" : "Sales"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 ps-2 text-end",
												children: isAr ? "ربح البيع" : "Profit"
											})
										] })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
										className: "divide-y divide-slate-100 dark:divide-slate-800/80",
										children: eodSummaryData.categoryBuckets.map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "hover:bg-slate-50/70 dark:hover:bg-slate-800/40",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-2.5 pe-3",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-2 font-bold text-slate-900 dark:text-white",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "w-2.5 h-2.5 rounded-sm shrink-0",
															style: { backgroundColor: cat.color }
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "truncate max-w-[140px]",
															children: cat.name
														})]
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-2.5 px-2 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300",
													children: cat.qty
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-2 text-end font-mono tabular-nums font-bold text-slate-700 dark:text-slate-300",
													children: [cat.sharePct, "%"]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-2 text-end font-mono tabular-nums font-bold text-slate-900 dark:text-white",
													children: [
														cat.sales.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 ps-2 text-end font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400",
													children: [
														"+",
														cat.profit.toFixed(2),
														" ",
														currencySymbol
													]
												})
											]
										}, cat.id))
									})]
								})
							})]
						})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-4 lg:border-s lg:ps-6 border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-extrabold text-slate-800 dark:text-slate-100",
								children: isAr ? "حساب إجمالي الربح الصافي بعد المصروفات" : "Net Profit After Expenses Breakdown"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "divide-y divide-slate-100 dark:divide-slate-800 text-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "py-2.5 flex items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-slate-600 dark:text-slate-400",
											children: isAr ? "إجمالي المبيعات (شامل الضريبة)" : "Gross Sales"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold text-slate-900 dark:text-white",
											children: [
												eodSummaryData.grossSales.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "py-2.5 flex items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-slate-600 dark:text-slate-400",
											children: isAr ? "صافي المبيعات (بعد الضريبة)" : "Net Sales (ex. Tax)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold text-slate-900 dark:text-white",
											children: [
												eodSummaryData.netSales.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "py-2.5 flex items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-slate-600 dark:text-slate-400",
											children: isAr ? "− تكلفة السلعة المباعة" : "− Cost of Goods Sold"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold text-slate-700 dark:text-slate-300",
											children: [
												"-",
												eodSummaryData.cogs.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "py-2.5 flex items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold text-slate-800 dark:text-slate-200",
											children: isAr ? "= إجمالي ربح البيع" : "= Gross Profit"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-black text-slate-900 dark:text-white",
											children: [
												eodSummaryData.grossProfit.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "py-2.5 flex items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-rose-700 dark:text-rose-400 font-semibold",
											children: isAr ? `− المصروفات (${eodScope === "today" ? "اليوم" : "الوردية"})` : "− Operating Expenses"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-black text-rose-600 dark:text-rose-400",
											children: [
												"-",
												eodSummaryData.totalExpenses.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-4 rounded-2xl border space-y-2 ${eodSummaryData.netProfitAfterExpenses >= 0 ? "bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70" : "bg-rose-50/80 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/70"}`,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-200",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إجمالي الربح الصافي النهائي" : "Final Net Profit" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300",
										children: [
											isAr ? "الهامش:" : "Margin:",
											" ",
											eodSummaryData.netMarginPct,
											"%"
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `text-2xl font-black font-mono tabular-nums ${eodSummaryData.netProfitAfterExpenses >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
									children: [
										eodSummaryData.netProfitAfterExpenses >= 0 ? "+" : "",
										eodSummaryData.netProfitAfterExpenses.toFixed(2),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2 pt-1 text-[11px]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `font-bold ${eodSummaryData.netProfitAfterExpenses >= 0 ? "text-emerald-800 dark:text-emerald-300" : "text-rose-800 dark:text-rose-300"}`,
										children: eodSummaryData.netProfitAfterExpenses >= 0 ? isAr ? "ربح صافي بعد خصم جميع المصروفات" : "Net profit after all expenses" : isAr ? "عجز / خسارة صافية بعد المصروفات" : "Net deficit after expenses"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setCurrentTab("expenses"),
										className: "font-bold text-slate-700 dark:text-slate-200 hover:underline whitespace-nowrap shrink-0",
										children: isAr ? "إدارة المصاريف" : "Expenses"
									})]
								})
							]
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "font-extrabold text-sm text-slate-900 dark:text-white",
						children: isAr ? "حركات الصندوق في هذه الوردية (إيداع وسحب)" : "Shift Cash Transactions (Pay In / Pay Out)"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "text-xs text-slate-400 font-semibold",
						children: [
							currentShift.cashTransactions?.length || 0,
							" ",
							isAr ? "حركة" : "tx"
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "overflow-x-auto",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
						className: "w-full text-left rtl:text-right text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
							className: "bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-5",
									children: t.date_time
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-4",
									children: isAr ? "النوع" : "Type"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-4 font-mono",
									children: isAr ? "المبلغ" : "Amount"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-5",
									children: t.reason
								})
							] })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
							className: "divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200",
							children: !currentShift.cashTransactions || currentShift.cashTransactions.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
								colSpan: 4,
								className: "py-8 text-center text-slate-400",
								children: isAr ? "لا توجد حركات إيداع أو سحب مسجلة في هذه الوردية" : "No pay-in/out records for this shift"
							}) }) : currentShift.cashTransactions.map((tx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
								className: "hover:bg-slate-50 dark:hover:bg-slate-800/40",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-3 px-5 font-mono text-[11px] text-slate-500",
										children: new Date(tx.date).toLocaleTimeString([], {
											hour: "2-digit",
											minute: "2-digit"
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-3 px-4",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `px-2 py-0.5 rounded-md text-[10px] font-bold ${tx.type === "pay_in" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400" : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"}`,
											children: tx.type === "pay_in" ? t.pay_in : t.pay_out
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-3 px-4 font-mono font-bold tabular-nums",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: tx.type === "pay_in" ? "text-emerald-600" : "text-rose-600",
											children: [
												tx.type === "pay_in" ? `+${tx.amount.toFixed(2)}` : `-${tx.amount.toFixed(2)}`,
												" ",
												currencySymbol
											]
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-3 px-5 text-slate-600 dark:text-slate-400",
										children: tx.reason
									})
								]
							}, tx.id))
						})]
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-extrabold text-sm text-slate-900 dark:text-white",
								children: isAr ? "سجل إغلاقات الصندوق السابقة (آخر النهار)" : "Previous End-of-Day Closings"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-xs text-slate-400 font-semibold",
							children: [
								shiftsHistory.length,
								" ",
								isAr ? "إغلاق" : "closings"
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "overflow-x-auto",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
							className: "w-full text-left rtl:text-right text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
								className: "bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "الوردية / التاريخ" : "Shift / Date"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "إجمالي المبيعات" : "Sales"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "الربح الصافي" : "Net Profit"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "المتوقع" : "Expected"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "المعدود" : "Counted"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "فوندو الغد / سحب التاجر" : "Retained / Withdrawn"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "حالة الصندوق" : "Drawer Status"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4 text-center",
										children: isAr ? "التقرير" : "Report"
									})
								] })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
								className: "divide-y divide-slate-100 dark:divide-slate-800",
								children: shiftsHistory.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									colSpan: 8,
									className: "py-8 text-center text-slate-400",
									children: isAr ? "لا توجد إغلاقات سابقة بعد. اضغط \"إغلاق الصندوق آخر النهار\" لحفظ أول تقرير." : "No closed shifts yet."
								}) }) : visibleShifts.map((sh) => {
									const diff = sh.discrepancy ?? 0;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "hover:bg-slate-50 dark:hover:bg-slate-800/40",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-3 px-4",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-bold text-slate-900 dark:text-white",
													children: [
														"#",
														sh.shiftNumber,
														" · ",
														sh.cashierName
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] text-slate-400 font-mono",
													children: sh.closedAt ? new Date(sh.closedAt).toLocaleString("ar-MA") : ""
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-3 px-4 font-mono font-bold tabular-nums",
												children: [
													(sh.grossSales ?? 0).toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-3 px-4 font-mono font-black tabular-nums text-emerald-600 dark:text-emerald-400",
												children: [
													(sh.netProfit ?? 0).toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-3 px-4 font-mono tabular-nums",
												children: [
													(sh.expectedCash ?? 0).toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-3 px-4 font-mono font-bold tabular-nums",
												children: [
													(sh.actualCashCounted ?? 0).toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-3 px-4 font-mono text-[11px] tabular-nums",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-slate-500",
													children: [
														isAr ? "فوندو:" : "Float:",
														" ",
														(sh.retainedFloatForNextDay ?? 0).toFixed(2)
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-bold text-indigo-600 dark:text-indigo-400",
													children: [
														isAr ? "سحب:" : "Take:",
														" ",
														(sh.merchantWithdrawnCash ?? 0).toFixed(2),
														" ",
														currencySymbol
													]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-3 px-4",
												children: diff === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300",
													children: isAr ? "✅ مقاد 100%" : "Balanced"
												}) : diff > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300",
													children: isAr ? `فائض +${diff.toFixed(2)}` : `Over +${diff.toFixed(2)}`
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300",
													children: isAr ? `عجز ${diff.toFixed(2)}` : `Short ${diff.toFixed(2)}`
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-3 px-4 text-center",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														setCopiedReport(false);
														setShowReportModal(sh);
													},
													className: "px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200",
													children: isAr ? "عرض / طباعة" : "View"
												})
											})
										]
									}, sh.id);
								})
							})]
						})
					}),
					shiftsHistory.length > visibleShifts.length && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						ref: loadMoreShiftsRef,
						className: "px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-bold text-slate-600 dark:text-slate-300 tabular-nums",
							children: isAr ? `عرض ${visibleShifts.length} من أصل ${shiftsHistory.length} وردية` : `Showing ${visibleShifts.length} of ${shiftsHistory.length} shifts`
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setVisibleShiftsLimit((prev) => Math.min(shiftsHistory.length, prev + SHIFTS_PAGE_SIZE)),
								className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold",
								children: isAr ? `عرض +${SHIFTS_PAGE_SIZE}` : `Show +${SHIFTS_PAGE_SIZE}`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setVisibleShiftsLimit(shiftsHistory.length),
								className: "px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold",
								children: isAr ? "عرض الكل" : "Show All"
							})]
						})]
					})
				]
			}),
			showPayInModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handlePayIn,
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-extrabold text-slate-900 dark:text-white text-base",
								children: t.pay_in
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowPayInModal(false),
								className: "text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: [
								isAr ? "المبلغ المودع" : "Amount",
								" (",
								currencySymbol,
								")"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							step: "any",
							required: true,
							value: txAmount,
							onChange: (e) => setTxAmount(parseFloat(e.target.value) || 0),
							className: "w-full px-3 py-2 text-xl font-bold font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: t.reason
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: txReason,
							onChange: (e) => setTxReason(e.target.value),
							placeholder: isAr ? "مثال: تغذية الصندوق، صرف فكة..." : "Reason for pay in...",
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "submit",
							className: "w-full py-3 rounded-2xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm",
							children: isAr ? "تأكيد الإيداع بالدرج" : "Confirm Pay In"
						})
					]
				})
			}),
			showPayOutModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handlePayOut,
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-extrabold text-slate-900 dark:text-white text-base",
								children: t.pay_out
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowPayOutModal(false),
								className: "text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: [
								isAr ? "المبلغ المسحوب" : "Amount",
								" (",
								currencySymbol,
								")"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							step: "any",
							required: true,
							value: txAmount,
							onChange: (e) => setTxAmount(parseFloat(e.target.value) || 0),
							className: "w-full px-3 py-2 text-xl font-bold font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: t.reason
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: txReason,
							onChange: (e) => setTxReason(e.target.value),
							placeholder: isAr ? "مثال: شراء سلعة عاجلة، مصاريف..." : "Reason for payout...",
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "submit",
							className: "w-full py-3 rounded-2xl font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-sm",
							children: isAr ? "تأكيد السحب من الدرج" : "Confirm Pay Out"
						})
					]
				})
			}),
			showCloseShiftModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleCloseShift,
					className: "w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-black text-slate-900 dark:text-white text-base",
								children: isAr ? `إغلاق الصندوق في آخر النهار (الوردية #${currentShift.shiftNumber})` : t.close_shift_btn
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
								children: [
									currentShift.cashierName,
									" · ",
									shiftMetrics.activeOrdersCount,
									" ",
									isAr ? "فاتورة مكتملة" : "orders"
								]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowDailyReportModal(true),
									className: "px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تقرير الإغلاق النهاري" : "Daily Closing Report" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowCloseShiftModal(false),
									className: "px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إغلاق" : "Close" })]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 md:grid-cols-2 gap-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-2 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "font-black text-slate-900 dark:text-white flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تفاصيل المبيعات والربح الصافي" : "Sales & Net Profit Details" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400",
										children: [
											shiftMetrics.activeOrdersCount,
											" ",
											isAr ? "فاتورة" : "orders"
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "divide-y divide-slate-200/70 dark:divide-slate-700/70",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between text-slate-700 dark:text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إجمالي المبيعات:" : "Gross Sales:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold",
												children: [
													shiftMetrics.liveGrossSales.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										shiftMetrics.liveRefunds > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between text-rose-600 dark:text-rose-400",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `المرتجعات (${shiftMetrics.refundOrdersCount}):` : "Refunds:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold",
												children: [
													"-",
													shiftMetrics.liveRefunds.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between text-slate-600 dark:text-slate-400",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صافي المبيعات (بدون ضريبة):" : "Net Sales:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold",
												children: [
													shiftMetrics.netSales.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between text-slate-600 dark:text-slate-400",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "− تكلفة السلعة المباعة:" : "− Cost of Goods:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold",
												children: [
													"-",
													shiftMetrics.liveCostOfGoods.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between text-rose-600 dark:text-rose-400",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "− المصاريف المسجلة:" : "− Recorded Expenses:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold",
												children: [
													"-",
													shiftMetrics.liveExpenses.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "pt-2 flex justify-between text-sm font-black text-emerald-700 dark:text-emerald-400",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الربح الصافي بعد المصاريف:" : "Net Profit:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums",
												children: [
													shiftMetrics.netProfit >= 0 ? "+" : "",
													shiftMetrics.netProfit.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										})
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-2 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "font-black text-slate-900 dark:text-white flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-3.5 h-3.5 text-blue-600 dark:text-blue-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طرق الدفع المختلفة" : "Payment Methods Breakdown" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "divide-y divide-slate-200/70 dark:divide-slate-700/70",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between items-center text-slate-700 dark:text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `كاش / نقداً (${shiftMetrics.paymentCounts.cash})` : `Cash (${shiftMetrics.paymentCounts.cash})` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400",
												children: [
													shiftMetrics.liveCashSales.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between items-center text-slate-700 dark:text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `بطاقة بنكية / TPE (${shiftMetrics.paymentCounts.card})` : `Card (${shiftMetrics.paymentCounts.card})` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400",
												children: [
													shiftMetrics.liveCardSales.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between items-center text-slate-700 dark:text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `دفع إلكتروني (${shiftMetrics.paymentCounts.apple_pay})` : `Digital Pay (${shiftMetrics.paymentCounts.apple_pay})` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold text-indigo-600 dark:text-indigo-400",
												children: [
													shiftMetrics.liveApplePaySales.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between items-center text-slate-700 dark:text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `مبيعات الكريدي (${shiftMetrics.paymentCounts.credit})` : `Credit Sales (${shiftMetrics.paymentCounts.credit})` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400",
												children: [
													shiftMetrics.liveCreditSales.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex justify-between items-center text-slate-700 dark:text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحصيل وخلاص الكريدي:" : "Credit Collections:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400",
												children: [
													"+",
													shiftMetrics.liveCreditCollections.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										})
									]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 md:grid-cols-2 gap-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 space-y-2 text-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-black text-amber-950 dark:text-amber-200",
											children: isAr ? `المصاريف المسجلة (${shiftMetrics.shiftExpensesList.length})` : `Recorded Expenses (${shiftMetrics.shiftExpensesList.length})`
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												setShowCloseShiftModal(false);
												setCurrentTab("expenses");
											},
											className: "text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0",
											children: isAr ? "إدارة المصاريف" : "Manage"
										})]
									}),
									shiftMetrics.shiftExpensesList.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "py-4 text-center text-[11px] text-slate-500 dark:text-slate-400",
										children: isAr ? "لا توجد مصاريف مسجلة في هذه الفترة" : "No recorded expenses for this period"
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "max-h-32 overflow-y-auto divide-y divide-amber-200/60 dark:divide-amber-900/40 pe-1",
										children: shiftMetrics.shiftExpensesList.map((exp) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-1.5 flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-bold text-slate-800 dark:text-slate-100 truncate",
													children: exp.name
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] text-slate-500 dark:text-slate-400",
													children: [
														getExpenseCategoryLabel(exp.category, language),
														" · ",
														exp.date
													]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-black text-rose-600 dark:text-rose-400 shrink-0",
												children: [
													"-",
													Number(exp.amount || 0).toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}, exp.id))
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "pt-2 border-t border-amber-200/80 dark:border-amber-900/50 flex justify-between font-black text-rose-700 dark:text-rose-400",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إجمالي المصاريف:" : "Total Expenses:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums",
											children: [
												"-",
												shiftMetrics.liveExpenses.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60 space-y-1.5 text-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-black text-emerald-950 dark:text-emerald-200 mb-1",
										children: isAr ? "حساب الفلوس المتوقعة بالدرج" : "Drawer Cash Calculation"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-slate-700 dark:text-slate-300",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رصيد الصباح (الفوندو):" : t.opening_float }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold",
											children: [
												currentShift.startingCash.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-slate-700 dark:text-slate-300",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ مبيعات الكاش:" : "+ Cash Sales:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400",
											children: [
												"+",
												shiftMetrics.liveCashSales.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-slate-700 dark:text-slate-300",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ إيداعات الدرج:" : "+ Pay Ins:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400",
											children: [
												"+",
												shiftMetrics.totalPayIns.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-slate-700 dark:text-slate-300",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "− سحوبات الدرج:" : "− Pay Outs:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400",
											children: [
												"-",
												shiftMetrics.totalPayOuts.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									includeCreditCollections && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-emerald-700 dark:text-emerald-400",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ خلاص الكريدي اليوم:" : "+ Credit Collected:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold",
											children: [
												"+",
												shiftMetrics.liveCreditCollections.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-sm font-black pt-2 border-t border-emerald-200 dark:border-emerald-800 text-slate-900 dark:text-white",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المفروض يكون بالدرج:" : "Expected in Drawer:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums text-emerald-700 dark:text-emerald-400",
											children: [
												shiftMetrics.expectedCashInDrawer.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							})]
						}),
						shiftMetrics.liveCreditCollections > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs cursor-pointer",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-bold text-slate-700 dark:text-slate-200",
								children: isAr ? `هل خلاص الكريدي اليومي (${shiftMetrics.liveCreditCollections.toFixed(2)} ${currencySymbol}) محطوط داخل نفس الصندوق؟` : `Include credit collections (${shiftMetrics.liveCreditCollections.toFixed(2)}) in drawer cash?`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: includeCreditCollections,
								onChange: (e) => setIncludeCreditCollections(e.target.checked),
								className: "w-4 h-4 text-emerald-600 rounded"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-extrabold text-slate-700 dark:text-slate-200",
								children: isAr ? "الفلوس الحقيقية اللي عدّيتي في الصندوق:" : "Actual Cash Counted:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setUseDenominationCounter((prev) => !prev),
								className: "px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] font-black flex items-center gap-1.5 whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: useDenominationCounter ? isAr ? "العودة لإدخال الإجمالي مباشرة" : "Switch to Direct Total" : isAr ? "حاسبة عدّ الأوراق والقطع المغربية" : "Count Bills & Coins" })]
							})]
						}),
						useDenominationCounter ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-3 gap-2",
								children: MAD_DENOMINATIONS.map((d) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-black text-slate-700 dark:text-slate-200",
										children: d.label
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: "0",
										value: denominations[d.key] || "",
										placeholder: "0",
										onChange: (e) => setDenominations((prev) => ({
											...prev,
											[d.key]: Math.max(0, parseInt(e.target.value, 10) || 0)
										})),
										className: "w-14 px-1.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center font-mono font-bold text-xs"
									})]
								}, d.key))
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-black",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مجموع الفلوس المعدودة:" : "Total Counted:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono text-lg text-slate-900 dark:text-white",
									children: [
										denominationTotal.toFixed(2),
										" ",
										currencySymbol
									]
								})]
							})]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							step: "any",
							required: true,
							value: countedCash,
							onChange: (e) => setCountedCash(parseFloat(e.target.value) || 0),
							className: "w-full px-4 py-2.5 text-2xl font-black font-mono tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-center"
						}) }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: `p-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-black ${liveDiscrepancy === 0 ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300" : liveDiscrepancy > 0 ? "bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300" : "bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300"}`,
							children: liveDiscrepancy === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "✅ فلوس الصندوق مقادة 100% (لا عجز ولا فائض)" : "Drawer Balanced 100%" })] }) : liveDiscrepancy > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `🔵 الصندوق زايد (فائض) بـ +${liveDiscrepancy.toFixed(2)} ${currencySymbol}` : `Over by +${liveDiscrepancy.toFixed(2)} ${currencySymbol}` }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `⚠️ كاين عجز / نقص في الصندوق بـ ${liveDiscrepancy.toFixed(2)} ${currencySymbol}` : `Short by ${liveDiscrepancy.toFixed(2)} ${currencySymbol}` })] })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-900/60 space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5 text-xs font-black text-indigo-900 dark:text-indigo-200",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-4 h-4 text-indigo-600 dark:text-indigo-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصفية وتصفير الصندوق لليوم التالي" : "Next-Day Drawer Reset & Settlement" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setRetainedFloat(0);
												setReopenNextShift(true);
											},
											className: `px-2.5 py-1 rounded-lg text-[11px] font-black border flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${retainedFloat === 0 ? "bg-rose-600 text-white border-rose-600" : "bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-50"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصفير الصندوق (0 د.م)" : "Reset Drawer (0)" })]
										}), [
											200,
											500,
											1e3
										].map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setRetainedFloat(preset),
											className: `px-2 py-1 rounded-lg text-[10px] font-black border transition-colors ${retainedFloat === preset ? "bg-indigo-600 text-white border-indigo-600" : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-indigo-50"}`,
											children: preset
										}, preset))]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-3 items-center",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
										children: isAr ? `الرصيد المتروك لليوم التالي (${currencySymbol})` : `Next-Day Opening Float (${currencySymbol})`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: "0",
										step: "any",
										value: retainedFloat,
										onChange: (e) => setRetainedFloat(Math.max(0, parseFloat(e.target.value) || 0)),
										className: "w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 font-mono tabular-nums font-black text-sm text-center"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 text-center",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
											children: isAr ? "الفلوس المسحوبة للتاجر (للدار/البنك)" : "Merchant Withdrawn Cash"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-lg font-black font-mono tabular-nums text-indigo-700 dark:text-indigo-300 mt-0.5",
											children: [
												merchantTakeHomeCash.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-indigo-800 dark:text-indigo-300",
									children: retainedFloat === 0 ? isAr ? "✓ سيتم تصفير الصندوق بالكامل (0.00) لليوم التالي وسحب كل المبلغ المعدود." : "✓ Drawer will be reset to 0.00 for the next day." : isAr ? `سيبدأ اليوم التالي بفوندو قدره ${retainedFloat.toFixed(2)} ${currencySymbol}.` : `Next day starts with a ${retainedFloat.toFixed(2)} ${currencySymbol} float.`
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-center justify-between gap-2 pt-1 text-xs cursor-pointer",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-bold text-slate-700 dark:text-slate-200",
										children: isAr ? "تجهيز وفتح صندوق اليوم التالي تلقائياً مباشرة بعد الإغلاق" : "Auto-open next day shift immediately after closing"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: reopenNextShift,
										onChange: (e) => setReopenNextShift(e.target.checked),
										className: "w-4 h-4 text-indigo-600 rounded"
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: closingNotes,
							onChange: (e) => setClosingNotes(e.target.value),
							placeholder: isAr ? "ملاحظات إغلاق الصندوق (اختياري)..." : "Closing notes (optional)...",
							className: "w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
						}) }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-3 gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setShowDailyReportModal(true),
								className: "py-3.5 px-3 rounded-2xl font-bold text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تقرير الإغلاق النهاري" : "Daily Report" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "sm:col-span-2 py-3.5 px-4 rounded-2xl font-black text-white bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 transition-colors shadow-sm",
								children: isAr ? "تأكيد إغلاق الصندوق وإصدار التقرير" : "Close Drawer & Generate Report"
							})]
						})
					]
				})
			}),
			showOpenShiftModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleOpenShift,
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-extrabold text-slate-900 dark:text-white text-base",
								children: t.open_shift_btn
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowOpenShiftModal(false),
								className: "text-slate-400",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: t.cashier
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							required: true,
							value: openCashier,
							onChange: (e) => setOpenCashier(e.target.value),
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: [
								isAr ? "رصيد الصباح (فوندو الصندوق)" : t.opening_float,
								" (",
								currencySymbol,
								")"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							step: "any",
							required: true,
							value: openFloat,
							onChange: (e) => setOpenFloat(parseFloat(e.target.value) || 0),
							className: "w-full px-3 py-2 text-xl font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "submit",
							className: "w-full py-3 rounded-2xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm",
							children: isAr ? "فتح الصندوق وبدء يوم جديد" : "Start Shift"
						})
					]
				})
			}),
			showReportModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-black text-slate-900 dark:text-white",
								children: isAr ? `تقرير إغلاق آخر النهار #${showReportModal.shiftNumber}` : `${t.z_report} #${showReportModal.shiftNumber}`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setShowReportModal(null),
								className: "px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إغلاق" : "Close" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl font-mono text-xs space-y-1.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إجمالي المبيعات:" : "Gross Sales:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-bold",
										children: [
											(showReportModal.grossSales ?? 0).toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تكلفة السلعة المباعة:" : "Cost of Goods:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										"-",
										(showReportModal.totalCostOfGoods ?? 0).toFixed(2),
										" ",
										currencySymbol
									] })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مصاريف النهار:" : "Expenses:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-rose-600",
										children: [
											"-",
											(showReportModal.totalExpenses ?? 0).toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between font-black text-sm text-emerald-600 dark:text-emerald-400 pt-1.5 border-t border-slate-200 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الربح الصافي:" : "Net Profit:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										(showReportModal.netProfit ?? 0) >= 0 ? "+" : "",
										(showReportModal.netProfit ?? 0).toFixed(2),
										" ",
										currencySymbol
									] })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مبيعات الكاش:" : "Cash:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												(showReportModal.totalCashSales ?? 0).toFixed(2),
												" ",
												currencySymbol
											] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مبيعات البطاقة:" : "Card:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												(showReportModal.totalCardSales ?? 0).toFixed(2),
												" ",
												currencySymbol
											] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الدفع الإلكتروني:" : "Digital Pay:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												(showReportModal.totalApplePaySales ?? 0).toFixed(2),
												" ",
												currencySymbol
											] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مبيعات الكريدي:" : "Credit Sales:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												(showReportModal.totalCreditSales ?? 0).toFixed(2),
												" ",
												currencySymbol
											] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "خلاص الكريدي:" : "Credit Collected:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												(showReportModal.creditCollectionsCash ?? 0).toFixed(2),
												" ",
												currencySymbol
											] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المفروض في الصندوق:" : "Expected Cash:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												(showReportModal.expectedCash ?? 0).toFixed(2),
												" ",
												currencySymbol
											] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between font-bold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الفلوس المعدودة فعلياً:" : "Counted Cash:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												(showReportModal.actualCashCounted ?? 0).toFixed(2),
												" ",
												currencySymbol
											] })]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700 font-black",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الفرق (واش مقاد):" : "Discrepancy:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: (showReportModal.discrepancy ?? 0) === 0 ? "text-emerald-600" : (showReportModal.discrepancy ?? 0) > 0 ? "text-blue-600" : "text-rose-600",
										children: (showReportModal.discrepancy ?? 0) === 0 ? isAr ? "مقاد 100% ✅" : "Balanced ✅" : `${(showReportModal.discrepancy ?? 0) > 0 ? "+" : ""}${(showReportModal.discrepancy ?? 0).toFixed(2)} ${currencySymbol}`
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فوندو الغد المتروك بالدرج:" : "Retained Float:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-bold",
											children: [
												(showReportModal.retainedFloatForNextDay ?? 0).toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between font-black text-indigo-600 dark:text-indigo-400",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الفلوس المسحوبة للتاجر:" : "Merchant Withdrawn:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											(showReportModal.merchantWithdrawnCash ?? 0).toFixed(2),
											" ",
											currencySymbol
										] })]
									})]
								}),
								showReportModal.closingNotes && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-1.5 text-[11px] text-slate-500",
									children: [
										isAr ? "ملاحظات:" : "Notes:",
										" ",
										showReportModal.closingNotes
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => handleCopyZReport(showReportModal),
								className: "py-2.5 px-3 rounded-xl font-bold text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 transition-colors",
								children: copiedReport ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-emerald-600",
									children: isAr ? "تم النسخ ✓" : "Copied ✓"
								})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نسخ الملخص (واتساب)" : "Copy Summary" })] })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => handleDownloadZReport(showReportModal),
								className: "py-2.5 px-3 rounded-xl font-bold text-xs bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center gap-1.5 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحميل ملف التقرير" : "Download TXT" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							onClick: () => {
								window.print();
								setShowReportModal(null);
							},
							className: "w-full py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طباعة تقرير آخر النهار" : "Print Z-Report" })]
						})
					]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DailySalesReportModal, {
				isOpen: showDailyReportModal,
				onClose: () => setShowDailyReportModal(false)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PinGateModal, {
				isOpen: showStocktakePinModal,
				onClose: () => setShowStocktakePinModal(false),
				onSuccess: openStocktakeDirect,
				title: isAr ? "جرد المخزون محمي برقم سري" : "Stocktake Protected",
				description: isAr ? "المرجو إدخال الرقم السري الخاص بالمدير للانتقال إلى شاشة جرد المخزون الحقيقي." : "Enter Manager PIN to open Physical Stocktake."
			})
		]
	});
};
export { ShiftsView };
