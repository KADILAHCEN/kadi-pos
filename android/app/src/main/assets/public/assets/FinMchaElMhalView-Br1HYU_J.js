import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { On as playSound, cn as calculateSalesReport, gn as getLocalTodayYMD, l as DEFAULT_DAILY_FIXED_EXPENSES, lt as usePos, pn as computeExpenseMetrics, u as buildBourseSnapshot, ut as require_jsx_runtime } from "./index-Cg8ur98g.js";
import { i as exportFinMchaElMhalPdf } from "./exportReports-D3iWgGGn.js";
import { Dt as MessageCircle, L as ShoppingBag, On as CreditCard, Qn as Calendar, St as Minus, T as Tag, Un as CircleCheck, Ut as Landmark, at as Plus, br as ArrowLeft, c as Wallet, et as Receipt, f as Users, gr as ArrowUpRight, jn as Coins, lt as Pencil, pt as Package, wn as Download, wr as ArrowDownRight, x as TrendingUp } from "./vendor-ui-BbcAwi9B.js";
// src/components/home/FinMchaElMhalView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var toLocalYMD = (isoOrDate) => {
	if (!isoOrDate) return "";
	if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
	const d = new Date(isoOrDate);
	if (Number.isNaN(d.getTime())) return isoOrDate.slice(0, 10);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
var fmtMoney = (n) => Number(n || 0).toLocaleString("en-US", {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2
});
var FinMchaElMhalView = ({ onNavigate }) => {
	const { orders, expenses, products, customers, currentShift, cpuRecords, cpuSettings, supplierInvoices, zakatSummary, settings, currencySymbol, language, setCurrentTab, todayVisitors, adjustTodayVisitors, setTodayVisitorsCount } = usePos();
	const [actionToast, setActionToast] = (0, import_react.useState)(null);
	const [editingVisitors, setEditingVisitors] = (0, import_react.useState)(false);
	const [visitorsDraft, setVisitorsDraft] = (0, import_react.useState)("");
	const go = (tab) => {
		if (onNavigate) onNavigate(tab);
		else setCurrentTab(tab);
	};
	const todayYMD = getLocalTodayYMD();
	const monthPrefix = todayYMD.slice(0, 7);
	const todayStats = (0, import_react.useMemo)(() => {
		const activeToday = orders.filter((o) => o.status !== "refunded" && toLocalYMD(o.date) === todayYMD);
		const salesReport = calculateSalesReport(activeToday, products);
		const sales = salesReport.totalAmount;
		const grossProfit = salesReport.totalProfit;
		const expMetrics = computeExpenseMetrics(expenses);
		const todayExpenses = expMetrics.operatingTodayTotal;
		const netSalesMinusExpenses = sales - todayExpenses;
		const trueProfit = grossProfit - todayExpenses;
		return {
			ordersCount: salesReport.totalInvoices,
			sales: Number(sales.toFixed(2)),
			expenses: Number(todayExpenses.toFixed(2)),
			netSalesMinusExpenses: Number(netSalesMinusExpenses.toFixed(2)),
			trueProfit: Number(trueProfit.toFixed(2)),
			monthExpensesTotal: expMetrics.operatingMonthTotal,
			monthExpensesCount: expMetrics.operatingMonthCount
		};
	}, [
		orders,
		products,
		expenses,
		todayYMD
	]);
	const storePulse = (0, import_react.useMemo)(() => {
		const visitors = Math.max(0, Number(todayVisitors) || 0);
		const buyers = todayStats.ordersCount;
		const totalSales = todayStats.sales;
		const conversionPct = visitors === 0 ? 0 : buyers / visitors * 100;
		const avgSpend = buyers === 0 ? 0 : totalSales / buyers;
		let summaryText = "المحال اليوم باقي ما بدا، 0 مبيعات.";
		if (visitors === 0 && buyers > 0) summaryText = `اليوم شراو ${buyers} كليان بمعدل ${avgSpend.toFixed(0)} ${currencySymbol} لكل واحد — سجّل عدد اللي دخلو لحساب نسبة الشراء.`;
		else if (visitors > 0) summaryText = `اليوم دخلو ${visitors} و شراو ${buyers} (${conversionPct.toFixed(0)}%)، كل واحد صرف ${avgSpend.toFixed(0)} ${currencySymbol} في المتوسط.`;
		return {
			visitors,
			buyers,
			totalSales,
			conversionPct,
			avgSpend,
			summaryText
		};
	}, [
		todayVisitors,
		todayStats.ordersCount,
		todayStats.sales,
		currencySymbol
	]);
	const cashBoxSummary = (0, import_react.useMemo)(() => {
		const shiftStartTime = new Date(currentShift.openedAt).getTime();
		let shiftCashSales = 0;
		orders.forEach((o) => {
			if (o.status !== "completed" || o.isEmergencyOvertime) return;
			if (new Date(o.date).getTime() < shiftStartTime) return;
			if (o.paymentMethod === "cash") shiftCashSales += Number(o.grandTotal) || 0;
			else if (o.paymentMethod === "split" && o.splitDetails) shiftCashSales += Number(o.splitDetails.cash) || 0;
		});
		let payIns = 0;
		let payOuts = 0;
		(currentShift.cashTransactions || []).forEach((tx) => {
			if (tx.type === "pay_in") payIns += Number(tx.amount) || 0;
			if (tx.type === "pay_out") payOuts += Number(tx.amount) || 0;
		});
		const cashNow = (Number(currentShift.startingCash) || 0) + shiftCashSales + payIns - payOuts;
		return {
			cashNow: Number(cashNow.toFixed(2)),
			startingCash: Number(currentShift.startingCash) || 0,
			shiftCashSales: Number(shiftCashSales.toFixed(2))
		};
	}, [currentShift, orders]);
	const creditSummary = (0, import_react.useMemo)(() => {
		let totalCreditOwed = 0;
		let debtorsCount = 0;
		customers.forEach((c) => {
			const bal = Number(c.balance) || 0;
			if (bal > 0) {
				totalCreditOwed += bal;
				debtorsCount += 1;
			}
		});
		return {
			totalCreditOwed: Number(totalCreditOwed.toFixed(2)),
			debtorsCount
		};
	}, [customers]);
	const bourseTop5 = (0, import_react.useMemo)(() => {
		return [...buildBourseSnapshot({
			products,
			orders,
			expenses,
			cpuRecords,
			zakatSummary,
			settings
		}).stocks].sort((a, b) => {
			if (b.todaySales !== a.todaySales) return b.todaySales - a.todaySales;
			if (b.weekSales !== a.weekSales) return b.weekSales - a.weekSales;
			return b.salePrice - a.salePrice;
		}).slice(0, 5).map((s) => ({
			id: s.id,
			name: s.name,
			price: s.salePrice,
			changePct: s.changePct,
			trend: s.trend
		}));
	}, [
		products,
		orders,
		expenses,
		cpuRecords,
		zakatSummary,
		settings
	]);
	const inventorySummary = (0, import_react.useMemo)(() => {
		const qtyByProduct = /* @__PURE__ */ new Map();
		orders.forEach((o) => {
			if (o.status !== "completed") return;
			(o.items || []).forEach((it) => {
				qtyByProduct.set(it.productId, (qtyByProduct.get(it.productId) || 0) + (Number(it.quantity) || 0));
			});
		});
		return {
			top5BestSellers: [...products].map((p) => ({
				id: p.id,
				name: p.name,
				soldQty: Number((qtyByProduct.get(p.id) || 0).toFixed(1)),
				stock: Number((p.stock || 0).toFixed(1))
			})).sort((a, b) => {
				if (b.soldQty !== a.soldQty) return b.soldQty - a.soldQty;
				return b.stock - a.stock;
			}).slice(0, 5),
			lowStockCount: products.filter((p) => (Number(p.stock) || 0) <= (Number(p.lowStockThreshold) || 0)).length
		};
	}, [orders, products]);
	const taxSummary = (0, import_react.useMemo)(() => {
		const paidTotal = cpuRecords.filter((r) => r.status === "paid").reduce((sum, r) => sum + (Number(r.totalDue) || 0), 0);
		const unpaidRecords = cpuRecords.filter((r) => r.status === "unpaid");
		const unpaidQuarterlyTotal = unpaidRecords.reduce((sum, r) => sum + (Number(r.totalDue) || 0), 0);
		const monthlyPatente = Math.max(0, Number(cpuSettings?.annualPatenteTax) || 0) / 12;
		let toPayThisMonth = 0;
		let nextDueDate = "";
		if (unpaidRecords.length > 0) {
			nextDueDate = [...unpaidRecords].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0].dueDate;
			toPayThisMonth = unpaidQuarterlyTotal / (3 * unpaidRecords.length) + monthlyPatente;
		} else {
			const monthTurnover = orders.filter((o) => o.status === "completed" && toLocalYMD(o.date).startsWith(monthPrefix)).reduce((sum, o) => sum + (Number(o.grandTotal) || 0), 0);
			const coeff = (Number(cpuSettings?.professionCoeffPct) || 6) / 100;
			const taxRate = (Number(cpuSettings?.taxRatePct) || 10) / 100;
			toPayThisMonth = monthTurnover * coeff * taxRate + monthlyPatente;
		}
		return {
			toPayThisMonth: Number(toPayThisMonth.toFixed(2)),
			alreadyPaid: Number(paidTotal.toFixed(2)),
			nextDueDate
		};
	}, [
		cpuRecords,
		cpuSettings,
		orders,
		monthPrefix
	]);
	const monthlyBillsSummary = (0, import_react.useMemo)(() => {
		const fixed = {
			...DEFAULT_DAILY_FIXED_EXPENSES,
			...settings.dailyFixedExpenses || {}
		};
		const thisMonthExpenses = expenses.filter((e) => e.date && e.date.slice(0, 7) === monthPrefix);
		const findLoggedAmount = (keywords, fallbackCategory) => {
			return thisMonthExpenses.filter((e) => {
				const lower = (e.name || "").toLowerCase();
				if (keywords.some((k) => lower.includes(k))) return true;
				if (fallbackCategory && e.category === fallbackCategory && keywords.length === 0) return true;
				return false;
			}).reduce((s, e) => s + (Number(e.amount) || 0), 0);
		};
		const rentLogged = findLoggedAmount([
			"كراء",
			"الكراء",
			"loyer",
			"rent"
		]) || thisMonthExpenses.filter((e) => e.category === "rent").reduce((s, e) => s + (Number(e.amount) || 0), 0);
		const elecLogged = findLoggedAmount([
			"ضو",
			"الضو",
			"كهرباء",
			"electric",
			"onee",
			"lydec",
			"redal",
			"amend"
		]);
		const waterLogged = findLoggedAmount([
			"ماء",
			"الماء",
			"eau",
			"water"
		]);
		const internetLogged = findLoggedAmount([
			"انترنت",
			"إنترنت",
			"wifi",
			"fiber",
			"internet",
			"adsl"
		]);
		const phoneLogged = findLoggedAmount([
			"تليفون",
			"هاتف",
			"التليفون",
			"phone",
			"iam",
			"inwi",
			"orange",
			"اتصالات"
		]);
		const rentEst = Math.max(0, Number(fixed.rentPerDay) || 50) * 30;
		const utilitiesDaily = Math.max(0, Number(fixed.electricityPerDay) || 15);
		const elecEst = Math.round(utilitiesDaily * .68 * 30);
		const waterEst = Math.round(utilitiesDaily * .32 * 30);
		const netDaily = Math.max(0, Number(fixed.internetPerDay) || 5);
		const internetEst = Math.round(netDaily * .65 * 30);
		const phoneEst = Math.max(30, Math.round(netDaily * .35 * 30));
		const rows = [
			{
				name: "الكراء",
				amount: Number((rentLogged > 0 ? rentLogged : rentEst).toFixed(2)),
				dueDate: `${monthPrefix}-01`,
				paid: rentLogged > 0
			},
			{
				name: "الضو",
				amount: Number((elecLogged > 0 ? elecLogged : elecEst).toFixed(2)),
				dueDate: `${monthPrefix}-15`,
				paid: elecLogged > 0
			},
			{
				name: "الماء",
				amount: Number((waterLogged > 0 ? waterLogged : waterEst).toFixed(2)),
				dueDate: `${monthPrefix}-18`,
				paid: waterLogged > 0
			},
			{
				name: "الإنترنت",
				amount: Number((internetLogged > 0 ? internetLogged : internetEst).toFixed(2)),
				dueDate: `${monthPrefix}-20`,
				paid: internetLogged > 0
			},
			{
				name: "التليفون",
				amount: Number((phoneLogged > 0 ? phoneLogged : phoneEst).toFixed(2)),
				dueDate: `${monthPrefix}-25`,
				paid: phoneLogged > 0
			}
		];
		const unpaidSuppliersCount = supplierInvoices.filter((inv) => inv.status !== "paid").length;
		const totalBillsToPay = rows.filter((r) => !r.paid).reduce((s, r) => s + r.amount, 0);
		const totalBillsAll = rows.reduce((s, r) => s + r.amount, 0);
		return {
			rows,
			totalBillsToPay: Number(totalBillsToPay.toFixed(2)),
			totalBillsAll: Number(totalBillsAll.toFixed(2)),
			unpaidSuppliersCount
		};
	}, [
		settings.dailyFixedExpenses,
		expenses,
		supplierInvoices,
		monthPrefix
	]);
	const handlePrintPdf = () => {
		try {
			const filename = exportFinMchaElMhalPdf({
				settings,
				currencySymbol,
				language,
				todaySales: todayStats.sales,
				todayExpenses: todayStats.expenses,
				todayNetSalesMinusExpenses: todayStats.netSalesMinusExpenses,
				todayTrueProfit: todayStats.trueProfit,
				cashInBoxNow: cashBoxSummary.cashNow,
				totalCreditOwed: creditSummary.totalCreditOwed,
				creditCustomersCount: creditSummary.debtorsCount,
				top5BoursePrices: bourseTop5.map((b) => ({
					name: b.name,
					price: b.price,
					changePct: b.changePct
				})),
				top5BestSellers: inventorySummary.top5BestSellers.map((p) => ({
					name: p.name,
					soldQty: p.soldQty,
					stock: p.stock
				})),
				lowStockCount: inventorySummary.lowStockCount,
				taxToPayThisMonth: taxSummary.toPayThisMonth,
				taxAlreadyPaid: taxSummary.alreadyPaid,
				monthlyBillsTotal: monthlyBillsSummary.totalBillsToPay,
				monthlyBills: monthlyBillsSummary.rows,
				monthExpensesTotal: todayStats.monthExpensesTotal,
				todayVisitors: storePulse.visitors,
				todayBuyers: storePulse.buyers,
				conversionPct: storePulse.conversionPct,
				avgSpendPerBuyer: storePulse.avgSpend
			});
			if (settings.enableSoundEffects) playSound("success");
			setActionToast(`تم تحميل التقرير PDF بنجاح (${filename})`);
		} catch {
			if (settings.enableSoundEffects) playSound("error");
			setActionToast("تعذر إنشاء ملف PDF");
		}
		window.setTimeout(() => setActionToast(null), 4e3);
	};
	const whatsappText = (0, import_react.useMemo)(() => {
		const store = settings.storeName || "الحانوت";
		const bourseLines = bourseTop5.map((b, i) => `  ${i + 1}. ${b.name}: ${b.price.toFixed(2)} ${currencySymbol}`).join("\n");
		const stockLines = inventorySummary.top5BestSellers.map((p, i) => `  ${i + 1}. ${p.name}: بيع ${p.soldQty} (باقي ${p.stock})`).join("\n");
		const billsLines = monthlyBillsSummary.rows.map((b) => `  - ${b.name}: ${b.amount.toFixed(0)} ${currencySymbol} (${b.dueDate}) [${b.paid ? "مخلص" : "للدفع"}]`).join("\n");
		return [
			`📊 *فين مشى المحال — ${store}* (${todayYMD})`,
			``,
			`🚶 *حركة المحال اليوم:*`,
			`• دخلو اليوم: ${storePulse.visitors} كليان`,
			`• شراو: ${storePulse.buyers} (${storePulse.conversionPct.toFixed(0)}%)`,
			`• معدل الشراء: ${storePulse.avgSpend.toFixed(0)} ${currencySymbol} لكل كليان`,
			`• الخلاصة: ${storePulse.summaryText}`,
			``,
			`1️⃣ *اليوم:*`,
			`• المبيعات: ${todayStats.sales.toFixed(2)} ${currencySymbol}`,
			`• المصاريف: ${todayStats.expenses.toFixed(2)} ${currencySymbol}`,
			`• الصافي (المبيعات - المصاريف): ${todayStats.netSalesMinusExpenses.toFixed(2)} ${currencySymbol}`,
			``,
			`2️⃣ *الصندوق دابا:* ${cashBoxSummary.cashNow.toFixed(2)} ${currencySymbol}`,
			`3️⃣ *الكريدي عند الكليان:* ${creditSummary.totalCreditOwed.toFixed(2)} ${currencySymbol} (${creditSummary.debtorsCount} كليان)`,
			`6️⃣ *ربح اليوم:* ${todayStats.trueProfit.toFixed(2)} ${currencySymbol}`,
			`7️⃣ *الضريبة:* للدفع هاد الشهر ${taxSummary.toPayThisMonth.toFixed(2)} ${currencySymbol} | تخلصات ${taxSummary.alreadyPaid.toFixed(2)} ${currencySymbol}`,
			`9️⃣ *مصاريف الشهر:* ${todayStats.monthExpensesTotal.toFixed(2)} ${currencySymbol}`,
			``,
			`4️⃣ *البورصة (أهم 5 أثمنة اليوم):*\n${bourseLines || "  لا توجد سلع"}`,
			``,
			`5️⃣ *المخزون (الأكثر مبيعاً · السلع الناقصة: ${inventorySummary.lowStockCount}):*\n${stockLines || "  لا توجد مبيعات"}`,
			``,
			`8️⃣ *الاشتراكات والفواتير هاد الشهر (للدفع: ${monthlyBillsSummary.totalBillsToPay.toFixed(0)} ${currencySymbol}):*\n${billsLines}`
		].join("\n");
	}, [
		settings.storeName,
		todayYMD,
		storePulse,
		todayStats,
		cashBoxSummary,
		creditSummary,
		taxSummary,
		bourseTop5,
		inventorySummary,
		monthlyBillsSummary,
		currencySymbol
	]);
	const whatsappHref = (0, import_react.useMemo)(() => {
		const rawPhone = (settings.whatsappBusinessPhone || "").replace(/\D+/g, "");
		const phone = rawPhone.startsWith("0") ? `212${rawPhone.slice(1)}` : rawPhone;
		const encoded = encodeURIComponent(whatsappText);
		return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
	}, [settings.whatsappBusinessPhone, whatsappText]);
	const handleWhatsAppCopyToast = () => {
		try {
			navigator.clipboard?.writeText(whatsappText);
		} catch {}
		setActionToast("تم نسخ ملخص التقرير وفتح واتساب ✓");
		window.setTimeout(() => setActionToast(null), 3500);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		dir: "rtl",
		className: "flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 pb-24 lg:pb-8",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-7xl mx-auto space-y-5",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
					className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white",
						children: "فين مشى المحال"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5",
						children: [
							"ملخص أرقام المحال في صفحة وحدة · ",
							settings.storeName || "Kadi POS",
							" · ",
							todayYMD
						]
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handlePrintPdf,
							className: "px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-xs sm:text-sm font-black flex items-center gap-2 transition-colors whitespace-nowrap shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "طبع التقرير PDF" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
							href: whatsappHref,
							target: "_blank",
							rel: "noopener noreferrer",
							onClick: handleWhatsAppCopyToast,
							className: "px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black flex items-center gap-2 transition-colors whitespace-nowrap shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "صيفط في واتساب" })]
						})]
					})]
				}),
				actionToast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: actionToast })]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					"aria-label": "حركة المحال اليوم",
					className: "space-y-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { className: "w-4 h-4 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-sm font-black text-slate-900 dark:text-white",
												children: "دخلو اليوم"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												setVisitorsDraft(String(storePulse.visitors));
												setEditingVisitors((v) => !v);
											},
											title: "تعديل عدد الزوار",
											className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" })
										})]
									}),
									editingVisitors ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
										onSubmit: (e) => {
											e.preventDefault();
											const parsed = parseInt(visitorsDraft, 10);
											setTodayVisitorsCount(Number.isFinite(parsed) ? parsed : 0);
											setEditingVisitors(false);
										},
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											min: 0,
											step: 1,
											autoFocus: true,
											value: visitorsDraft,
											onChange: (e) => setVisitorsDraft(e.target.value),
											className: "w-full px-3 py-1.5 text-lg font-mono tabular-nums font-black bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "submit",
											className: "px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black whitespace-nowrap shrink-0",
											children: "حفظ"
										})]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-baseline justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-3xl font-mono tabular-nums font-black text-slate-900 dark:text-white",
											children: storePulse.visitors
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-emerald-600 dark:text-emerald-400",
											children: "كليان"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => adjustTodayVisitors(1),
												className: "px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 transition-colors whitespace-nowrap shrink-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "1 دخل" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => adjustTodayVisitors(-1),
												disabled: storePulse.visitors <= 0,
												title: "نقص 1",
												className: "px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-300 text-xs font-black transition-colors",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3.5 h-3.5" })
											})]
										}), storePulse.buyers > storePulse.visitors && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setTodayVisitorsCount(storePulse.buyers),
											className: "text-xs font-bold text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 underline-offset-4 hover:underline whitespace-nowrap shrink-0",
											children: [
												"مطابقة (",
												storePulse.buyers,
												")"
											]
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => go("orders"),
								className: "text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500 p-5 transition-colors flex flex-col justify-between gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 w-full",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-sm font-black text-slate-900 dark:text-white",
												children: "شراو"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1 whitespace-nowrap",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الفواتير" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-baseline justify-between gap-2 w-full",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-3xl font-mono tabular-nums font-black text-slate-900 dark:text-white",
											children: storePulse.buyers
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-xs font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400",
											children: [storePulse.conversionPct.toFixed(0), "% شراو"]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "pt-2.5 border-t border-slate-100 dark:border-slate-800 w-full text-xs text-slate-500 dark:text-slate-400",
										children: "نسبة التحويل من مجموع اللي دخلو المحال اليوم"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => go("pos"),
								className: "text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 p-5 transition-colors flex flex-col justify-between gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 w-full",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-4 h-4 text-blue-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-sm font-black text-slate-900 dark:text-white",
												children: "معدل الشراء"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1 whitespace-nowrap",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "نقطة البيع" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-baseline justify-between gap-2 w-full",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-3xl font-mono tabular-nums font-black text-slate-900 dark:text-white",
											children: [
												storePulse.avgSpend.toFixed(0),
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-base font-bold",
													children: currencySymbol
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-blue-600 dark:text-blue-400",
											children: "لكل كليان"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "pt-2.5 border-t border-slate-100 dark:border-slate-800 w-full text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums",
										children: [
											"مجموع المبيعات: ",
											fmtMoney(storePulse.totalSales),
											" ",
											currencySymbol
										]
									})
								]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0",
							children: "الخلاصة اليومية"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm font-bold text-slate-900 dark:text-white flex-1",
							children: storePulse.summaryText
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => go("pos"),
							className: "lg:col-span-6 text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 p-5 transition-colors flex flex-col justify-between gap-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2 w-full",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs font-bold text-slate-500 dark:text-slate-400",
										children: [
											"1. اليوم (",
											todayStats.ordersCount,
											" فواتير)"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-base font-black text-slate-900 dark:text-white mt-0.5",
										children: "الصافي اليومي (المبيعات − المصاريف)"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 whitespace-nowrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "نقطة البيع" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `text-3xl sm:text-4xl font-mono tabular-nums font-black tracking-tight ${todayStats.netSalesMinusExpenses >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
									children: [
										fmtMoney(todayStats.netSalesMinusExpenses),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-lg font-bold",
											children: currencySymbol
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 w-full",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs text-slate-500 dark:text-slate-400",
										children: "مجموع مبيعات اليوم"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-lg sm:text-xl font-mono tabular-nums font-black text-slate-900 dark:text-white mt-0.5",
										children: [
											fmtMoney(todayStats.sales),
											" ",
											currencySymbol
										]
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs text-slate-500 dark:text-slate-400",
										children: "مجموع مصاريف اليوم"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-lg sm:text-xl font-mono tabular-nums font-black text-rose-600 dark:text-rose-400 mt-0.5",
										children: [
											fmtMoney(todayStats.expenses),
											" ",
											currencySymbol
										]
									})] })]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => go("shifts"),
							className: "lg:col-span-3 text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500 p-5 transition-colors flex flex-col justify-between gap-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2 w-full",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Coins, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm font-black text-slate-900 dark:text-white",
											children: "2. الصندوق"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1 whitespace-nowrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الصندوق" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-slate-500 dark:text-slate-400",
									children: "الكاش اللي كاين في الصندوق دابا"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl sm:text-3xl font-mono tabular-nums font-black text-slate-900 dark:text-white mt-1",
									children: [
										fmtMoney(cashBoxSummary.cashNow),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-base font-bold",
											children: currencySymbol
										})
									]
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-3 border-t border-slate-100 dark:border-slate-800 w-full flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["البداية: ", fmtMoney(cashBoxSummary.startingCash)] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["كاش: +", fmtMoney(cashBoxSummary.shiftCashSales)] })]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => go("customers"),
							className: "lg:col-span-3 text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 p-5 transition-colors flex flex-col justify-between gap-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2 w-full",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-4 h-4 text-indigo-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm font-black text-slate-900 dark:text-white",
											children: "3. الكريدي"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 whitespace-nowrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الكريدي" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-slate-500 dark:text-slate-400",
									children: "مجموع الفلوس اللي كتسال عند الكليان"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl sm:text-3xl font-mono tabular-nums font-black text-amber-600 dark:text-amber-400 mt-1",
									children: [
										fmtMoney(creditSummary.totalCreditOwed),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-base font-bold",
											children: currencySymbol
										})
									]
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-3 border-t border-slate-100 dark:border-slate-800 w-full text-xs text-slate-500 dark:text-slate-400",
									children: [
										"عدد الكليان اللي عليهم الكريدي:",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono tabular-nums font-bold text-slate-900 dark:text-white",
											children: creditSummary.debtorsCount
										})
									]
								})
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 md:grid-cols-3 gap-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => go("analytics"),
							className: "text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 p-5 transition-colors flex flex-col justify-between gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2 w-full",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm font-black text-slate-900 dark:text-white",
											children: "6. الأرباح"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 whitespace-nowrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الأرباح" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-slate-500 dark:text-slate-400",
									children: "ربح اليوم الصافي (بعد التكلفة والمصاريف)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `text-2xl sm:text-3xl font-mono tabular-nums font-black mt-1 ${todayStats.trueProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
									children: [
										fmtMoney(todayStats.trueProfit),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-base font-bold",
											children: currencySymbol
										})
									]
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "pt-2.5 border-t border-slate-100 dark:border-slate-800 w-full text-xs text-slate-500 dark:text-slate-400",
									children: "كليكي باش تشوف تفاصيل الأرباح والأهداف"
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => go("cpu_tax"),
							className: "text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-orange-500 p-5 transition-colors flex flex-col justify-between gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2 w-full",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-4 h-4 text-orange-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm font-black text-slate-900 dark:text-white",
											children: "7. الضريبة"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-xs font-bold text-orange-600 dark:text-orange-400 flex items-center gap-1 whitespace-nowrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الضرائب" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-slate-500 dark:text-slate-400",
									children: "الضريبة اللي خاص تخلص هاد الشهر"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl sm:text-3xl font-mono tabular-nums font-black text-orange-600 dark:text-orange-400 mt-1",
									children: [
										fmtMoney(taxSummary.toPayThisMonth),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-base font-bold",
											children: currencySymbol
										})
									]
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-2.5 border-t border-slate-100 dark:border-slate-800 w-full flex items-center justify-between text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-500 dark:text-slate-400",
										children: "الضريبة المخلصة لحد الآن:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400",
										children: [
											fmtMoney(taxSummary.alreadyPaid),
											" ",
											currencySymbol
										]
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => go("expenses"),
							className: "text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-500 p-5 transition-colors flex flex-col justify-between gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2 w-full",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-4 h-4 text-rose-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm font-black text-slate-900 dark:text-white",
											children: "9. المصاريف"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1 whitespace-nowrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "المصاريف" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-slate-500 dark:text-slate-400",
									children: "مجموع المصاريف هاد الشهر"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl sm:text-3xl font-mono tabular-nums font-black text-rose-600 dark:text-rose-400 mt-1",
									children: [
										fmtMoney(todayStats.monthExpensesTotal),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-base font-bold",
											children: currencySymbol
										})
									]
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-2.5 border-t border-slate-100 dark:border-slate-800 w-full text-xs text-slate-500 dark:text-slate-400",
									children: [
										"عدد المصاريف المسجلة هاد الشهر:",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono tabular-nums font-bold text-slate-900 dark:text-white",
											children: todayStats.monthExpensesCount
										})
									]
								})
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => go("bourse"),
							className: "lg:col-span-4 text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 p-5 transition-colors flex flex-col justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 w-full pb-2.5 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-sm font-black text-slate-900 dark:text-white",
									children: "4. البورصة"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-slate-500 dark:text-slate-400",
									children: "أثمنة أهم 5 سلع اليوم"
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 whitespace-nowrap",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "البورصة" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "divide-y divide-slate-100 dark:divide-slate-800 w-full flex-1",
								children: bourseTop5.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "py-6 text-center text-xs text-slate-500",
									children: "لا توجد سلع بعد"
								}) : bourseTop5.map((item, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "py-2.5 flex items-center justify-between gap-2 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-bold text-slate-900 dark:text-white truncate",
										children: [
											idx + 1,
											". ",
											item.name
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 shrink-0 font-mono tabular-nums",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `flex items-center text-[11px] font-bold ${item.changePct >= 0 ? "text-emerald-600" : "text-rose-600"}`,
											children: [
												item.changePct >= 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3 h-3" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-3 h-3" }),
												Math.abs(item.changePct).toFixed(0),
												"%"
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-black text-sm text-slate-900 dark:text-white",
											children: [
												item.price.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								}, item.id))
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => go("inventory"),
							className: "lg:col-span-4 text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 p-5 transition-colors flex flex-col justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 w-full pb-2.5 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-4 h-4 text-blue-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-sm font-black text-slate-900 dark:text-white",
										children: "5. المخزون"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs text-slate-500 dark:text-slate-400",
										children: [
											"أكثر 5 سلع مبيعاً · ناقصة:",
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `font-mono tabular-nums font-black ${inventorySummary.lowStockCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`,
												children: inventorySummary.lowStockCount
											})
										]
									})] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1 whitespace-nowrap",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "المخزون" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "divide-y divide-slate-100 dark:divide-slate-800 w-full flex-1",
								children: inventorySummary.top5BestSellers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "py-6 text-center text-xs text-slate-500",
									children: "لا توجد بيانات مخزون"
								}) : inventorySummary.top5BestSellers.map((item, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "py-2.5 flex items-center justify-between gap-2 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-bold text-slate-900 dark:text-white truncate",
										children: [
											idx + 1,
											". ",
											item.name
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-3 shrink-0 font-mono tabular-nums",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500 dark:text-slate-400",
											children: ["بيع: ", item.soldQty]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `font-black ${item.stock <= 5 ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-white"}`,
											children: ["باقي: ", item.stock]
										})]
									})]
								}, item.id))
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => go("orders"),
							className: "lg:col-span-4 text-start rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 p-5 transition-colors flex flex-col justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 w-full pb-2.5 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-4 h-4 text-teal-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-sm font-black text-slate-900 dark:text-white",
										children: "8. الاشتراكات والفواتير هاد الشهر"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums",
										children: [
											"للدفع: ",
											fmtMoney(monthlyBillsSummary.totalBillsToPay),
											" ",
											currencySymbol,
											monthlyBillsSummary.unpaidSuppliersCount > 0 ? ` · ${monthlyBillsSummary.unpaidSuppliersCount} فواتير موردين` : ""
										]
									})] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1 whitespace-nowrap",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الفواتير" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" })]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "divide-y divide-slate-100 dark:divide-slate-800 w-full flex-1",
								children: monthlyBillsSummary.rows.map((bill) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "py-2.5 flex items-center justify-between gap-2 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold text-slate-900 dark:text-white",
											children: bill.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[11px] text-slate-400 font-mono tabular-nums flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3 h-3" }), bill.dueDate]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 shrink-0 font-mono tabular-nums",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-black text-slate-900 dark:text-white",
											children: [
												bill.amount.toFixed(0),
												" ",
												currencySymbol
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `text-[11px] font-bold ${bill.paid ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`,
											children: bill.paid ? "مخلص" : "للدفع"
										})]
									})]
								}, bill.name))
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "hidden lg:flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => go("pos"),
						className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 transition-colors whitespace-nowrap shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "البيع" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-price-checker")),
						className: "px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-2 transition-colors whitespace-nowrap shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tag, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "شحال الثمن" })]
					})]
				})
			]
		})
	});
};
export { FinMchaElMhalView };
