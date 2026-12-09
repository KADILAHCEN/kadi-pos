import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { An as calculateOrderSalesMetrics, Dn as buildProductCostMap, n as usePos, xt as sanitizeDecimalInput, yt as parseMoroccanNumber } from "./PosContext-Bp79RfsZ.js";
import { Dn as CreditCard, G as Search, Jn as Check, M as Sparkles, Pn as Clock, S as TrendingUp, Sn as Ear, T as Target, Xn as ChartColumn, gr as ArrowUpRight, kn as Compass, mt as Package, r as X, ut as Pencil, vr as ArrowUpDown, x as TriangleAlert } from "./vendor-ui-cArkjv07.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/analytics/DreamView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var DEFAULT_DREAM_CONFIG = {
	title: "تكبير المحال وتطوير المشروع",
	targetAmount: 1e5,
	initialSaved: 0
};
var DreamView = () => {
	const { orders, expenses, products, updateProduct, customers, creditTransactions, currentShift, shiftsHistory, shopEarRequests, settings, updateSettings, currencySymbol, setCurrentTab } = usePos();
	const [dreamConfig, setDreamConfig] = (0, import_react.useState)(() => {
		try {
			const saved = localStorage.getItem("kadi_pos_dream_goal_v1");
			return saved ? {
				...DEFAULT_DREAM_CONFIG,
				...JSON.parse(saved)
			} : DEFAULT_DREAM_CONFIG;
		} catch {
			return DEFAULT_DREAM_CONFIG;
		}
	});
	const monthlyTarget = Math.max(100, Number(settings.monthlyProfitTarget) || 1e4);
	const [isEditingDream, setIsEditingDream] = (0, import_react.useState)(false);
	const [draftTitle, setDraftTitle] = (0, import_react.useState)(dreamConfig.title);
	const [draftTarget, setDraftTarget] = (0, import_react.useState)(String(dreamConfig.targetAmount));
	const [draftInitialSaved, setDraftInitialSaved] = (0, import_react.useState)(String(dreamConfig.initialSaved));
	const [draftMonthlyTarget, setDraftMonthlyTarget] = (0, import_react.useState)(String(monthlyTarget));
	const [isEditingMonthlyInline, setIsEditingMonthlyInline] = (0, import_react.useState)(false);
	const [inlineMonthlyInput, setInlineMonthlyInput] = (0, import_react.useState)(String(monthlyTarget));
	const [marginSearch, setMarginSearch] = (0, import_react.useState)("");
	const [marginSort, setMarginSort] = (0, import_react.useState)("profit30d");
	const [calcProductId, setCalcProductId] = (0, import_react.useState)("");
	const [calcAchat, setCalcAchat] = (0, import_react.useState)("10");
	const [calcVente, setCalcVente] = (0, import_react.useState)("13");
	const [calcSavedNotice, setCalcSavedNotice] = (0, import_react.useState)(null);
	const calcNumAchat = Math.max(0, parseMoroccanNumber(calcAchat));
	const calcNumVente = Math.max(0, parseMoroccanNumber(calcVente));
	const calcProfit = Number((calcNumVente - calcNumAchat).toFixed(2));
	const calcMarginPct = calcNumVente > 0 ? Number((calcProfit / calcNumVente * 100).toFixed(1)) : 0;
	const saveDreamConfig = (e) => {
		e.preventDefault();
		const next = {
			title: draftTitle.trim() || DEFAULT_DREAM_CONFIG.title,
			targetAmount: Math.max(100, Number(draftTarget) || DEFAULT_DREAM_CONFIG.targetAmount),
			initialSaved: Math.max(0, Number(draftInitialSaved) || 0)
		};
		const nextMonthly = Math.max(100, Number(draftMonthlyTarget) || monthlyTarget);
		setDreamConfig(next);
		updateSettings({ monthlyProfitTarget: nextMonthly });
		try {
			localStorage.setItem("kadi_pos_dream_goal_v1", JSON.stringify(next));
			window.dispatchEvent(new CustomEvent("kadi:dream-updated"));
		} catch {}
		setIsEditingDream(false);
	};
	const handleSaveInlineMonthlyTarget = (e) => {
		e.preventDefault();
		const nextMonthly = Math.max(100, Number(inlineMonthlyInput) || monthlyTarget);
		updateSettings({ monthlyProfitTarget: nextMonthly });
		setIsEditingMonthlyInline(false);
	};
	const profitAnalytics = (0, import_react.useMemo)(() => {
		const now = /* @__PURE__ */ new Date();
		const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
		const weekStart = todayStart - 5184e5;
		const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
		let todayGrossProfit = 0;
		let weekGrossProfit = 0;
		let monthGrossProfit = 0;
		let allTimeGrossProfit = 0;
		let todaySales = 0;
		let weekSales = 0;
		let monthSales = 0;
		let allTimeSales = 0;
		const monthlyMap = /* @__PURE__ */ new Map();
		const productCostMap = buildProductCostMap(products);
		orders.forEach((o) => {
			if (o.status === "refunded") return;
			const ms = new Date(o.date).getTime();
			if (Number.isNaN(ms)) return;
			const orderMetrics = calculateOrderSalesMetrics(o, productCostMap);
			const profit = orderMetrics.profit;
			const saleAmt = orderMetrics.amount;
			allTimeGrossProfit += profit;
			allTimeSales += saleAmt;
			const d = new Date(ms);
			const ymKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
			monthlyMap.set(ymKey, (monthlyMap.get(ymKey) || 0) + profit);
			if (ms >= todayStart) {
				todayGrossProfit += profit;
				todaySales += saleAmt;
			}
			if (ms >= weekStart) {
				weekGrossProfit += profit;
				weekSales += saleAmt;
			}
			if (ms >= monthStart) {
				monthGrossProfit += profit;
				monthSales += saleAmt;
			}
		});
		let todayExpenses = 0;
		let weekExpenses = 0;
		let monthExpenses = 0;
		let allTimeExpenses = 0;
		expenses.forEach((exp) => {
			if (exp.category === "merchandise") return;
			const ms = new Date(exp.date || exp.createdAt).getTime();
			if (Number.isNaN(ms)) return;
			allTimeExpenses += exp.amount;
			if (ms >= todayStart) todayExpenses += exp.amount;
			if (ms >= weekStart) weekExpenses += exp.amount;
			if (ms >= monthStart) monthExpenses += exp.amount;
		});
		const todayNet = Number((todayGrossProfit - todayExpenses).toFixed(2));
		const weekNet = Number((weekGrossProfit - weekExpenses).toFixed(2));
		const monthNet = Number((monthGrossProfit - monthExpenses).toFixed(2));
		const allTimeNet = Math.max(0, Number((allTimeGrossProfit - allTimeExpenses).toFixed(2)));
		const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
		const currentDay = now.getDate();
		const daysLeftInMonth = Math.max(1, daysInMonth - currentDay + 1);
		const remainingMonthlyProfit = Math.max(0, Number((monthlyTarget - monthNet).toFixed(2)));
		const monthlyProgressPct = monthlyTarget > 0 ? Math.min(100, Math.round(Math.max(0, monthNet) / monthlyTarget * 100)) : 0;
		const requiredDailyNetProfit = Number((remainingMonthlyProfit / daysLeftInMonth).toFixed(2));
		const catalogAvgMargin = products.length > 0 ? products.reduce((s, p) => s + (p.price > 0 ? (p.price - p.costPrice) / p.price : 0), 0) / products.length : .22;
		const realGrossMarginRatio = monthSales > 0 && monthGrossProfit > 0 ? monthGrossProfit / monthSales : allTimeSales > 0 && allTimeGrossProfit > 0 ? allTimeGrossProfit / allTimeSales : catalogAvgMargin;
		const safeMarginRatio = Math.min(.85, Math.max(.08, realGrossMarginRatio || .22));
		const requiredDailySalesTurnover = requiredDailyNetProfit > 0 ? Math.ceil(requiredDailyNetProfit / safeMarginRatio) : 0;
		const totalSavedTowardDream = Number((dreamConfig.initialSaved + allTimeNet).toFixed(2));
		const remainingAmount = Math.max(0, Number((dreamConfig.targetAmount - totalSavedTowardDream).toFixed(2)));
		const progressPct = dreamConfig.targetAmount > 0 ? Math.min(100, Math.round(totalSavedTowardDream / dreamConfig.targetAmount * 100)) : 0;
		const dayOfMonth = Math.max(1, currentDay);
		const projectedCurrentMonthNet = dayOfMonth < 28 && monthNet > 0 ? monthNet / dayOfMonth * 30 : monthNet;
		const weeklyRunRateMonthly = weekNet > 0 ? weekNet / 7 * 30 : 0;
		const monthlyPace = Math.max(0, Number((projectedCurrentMonthNet > 0 ? projectedCurrentMonthNet : weeklyRunRateMonthly > 0 ? weeklyRunRateMonthly : allTimeNet / Math.max(1, monthlyMap.size)).toFixed(2)));
		const monthsRemaining = remainingAmount <= 0 ? 0 : monthlyPace > 0 ? Math.max(1, Math.ceil(remainingAmount / monthlyPace)) : null;
		const sixMonthProjectedTotal = Number((totalSavedTowardDream + monthlyPace * 6).toFixed(2));
		return {
			todayNet,
			weekNet,
			monthNet,
			todaySales,
			weekSales,
			monthSales,
			todayExpenses,
			weekExpenses,
			monthExpenses,
			daysInMonth,
			currentDay,
			daysLeftInMonth,
			remainingMonthlyProfit,
			monthlyProgressPct,
			requiredDailyNetProfit,
			requiredDailySalesTurnover,
			effectiveMarginPct: Number((safeMarginRatio * 100).toFixed(1)),
			totalSavedTowardDream,
			remainingAmount,
			progressPct,
			monthlyPace,
			monthsRemaining,
			sixMonthProjectedTotal
		};
	}, [
		orders,
		expenses,
		products,
		dreamConfig,
		monthlyTarget
	]);
	const productMarginAnalytics = (0, import_react.useMemo)(() => {
		const thirtyDaysAgoMs = Date.now() - 2592e6;
		const soldQtyMap = /* @__PURE__ */ new Map();
		const soldRevenueMap = /* @__PURE__ */ new Map();
		const soldProfitMap = /* @__PURE__ */ new Map();
		orders.forEach((o) => {
			if (o.status !== "completed") return;
			const ms = new Date(o.date).getTime();
			if (Number.isNaN(ms) || ms < thirtyDaysAgoMs) return;
			o.items.forEach((it) => {
				const lineRev = it.total || it.price * it.quantity;
				const lineProfit = lineRev - (it.costPrice || 0) * it.quantity;
				soldQtyMap.set(it.productId, (soldQtyMap.get(it.productId) || 0) + it.quantity);
				soldRevenueMap.set(it.productId, (soldRevenueMap.get(it.productId) || 0) + lineRev);
				soldProfitMap.set(it.productId, (soldProfitMap.get(it.productId) || 0) + lineProfit);
			});
		});
		const rows = products.map((p) => {
			const unitProfit = Number((p.price - p.costPrice).toFixed(2));
			const marginPct = p.price > 0 ? Number(((p.price - p.costPrice) / p.price * 100).toFixed(1)) : 0;
			const sold30d = soldQtyMap.get(p.id) || 0;
			const revenue30d = Number((soldRevenueMap.get(p.id) || 0).toFixed(2));
			const profit30d = Number((soldProfitMap.get(p.id) || 0).toFixed(2));
			return {
				id: p.id,
				name: p.name,
				sku: p.sku,
				costPrice: p.costPrice,
				price: p.price,
				unitProfit,
				marginPct,
				sold30d,
				revenue30d,
				profit30d,
				stock: p.stock,
				lowStockThreshold: p.lowStockThreshold
			};
		});
		const avgMarginPct = rows.length > 0 ? Number((rows.reduce((s, r) => s + r.marginPct, 0) / rows.length).toFixed(1)) : 0;
		const topEarner = [...rows].sort((a, b) => b.profit30d - a.profit30d)[0] || null;
		const highestMargin = [...rows].sort((a, b) => b.marginPct - a.marginPct)[0] || null;
		const query = marginSearch.trim().toLowerCase();
		return {
			avgMarginPct,
			topEarner,
			highestMargin,
			rows: rows.filter((r) => !query || r.name.toLowerCase().includes(query) || r.sku.toLowerCase().includes(query)).sort((a, b) => {
				if (marginSort === "marginDesc") return b.marginPct - a.marginPct;
				if (marginSort === "marginAsc") return a.marginPct - b.marginPct;
				if (marginSort === "unitProfit") return b.unitProfit - a.unitProfit;
				if (b.profit30d !== a.profit30d) return b.profit30d - a.profit30d;
				return b.marginPct - a.marginPct;
			}),
			totalProducts: rows.length
		};
	}, [
		products,
		orders,
		marginSearch,
		marginSort
	]);
	const leaksAnalysis = (0, import_react.useMemo)(() => {
		const nowMs = Date.now();
		const sixtyDaysMs = 5184e6;
		const lastSoldMap = /* @__PURE__ */ new Map();
		orders.forEach((o) => {
			if (o.status !== "completed") return;
			const ms = new Date(o.date).getTime();
			if (Number.isNaN(ms)) return;
			o.items.forEach((it) => {
				const prev = lastSoldMap.get(it.productId) || 0;
				if (ms > prev) lastSoldMap.set(it.productId, ms);
			});
		});
		const stagnantProducts = products.filter((p) => {
			if (p.stock <= 0) return false;
			const lastSold = lastSoldMap.get(p.id);
			return !lastSold || nowMs - lastSold >= sixtyDaysMs;
		}).map((p) => ({
			id: p.id,
			name: p.name,
			stock: p.stock,
			tiedCapital: Number((p.stock * (p.costPrice > 0 ? p.costPrice : p.price * .75)).toFixed(2)),
			daysIdle: lastSoldMap.get(p.id) ? Math.floor((nowMs - (lastSoldMap.get(p.id) || nowMs)) / 864e5) : 60
		})).sort((a, b) => b.tiedCapital - a.tiedCapital);
		const stagnantCapitalTotal = Number(stagnantProducts.reduce((s, p) => s + p.tiedCapital, 0).toFixed(2));
		const overdueCreditCustomers = customers.filter((c) => c.balance > 0).map((c) => {
			const custTx = creditTransactions.filter((tx) => tx.customerId === c.id).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
			const lastPay = custTx.find((tx) => tx.type === "payment");
			const oldestDebt = [...custTx].reverse().find((tx) => tx.type === "debt");
			const refMs = new Date(lastPay?.date || oldestDebt?.date || c.createdAt).getTime();
			const daysWaiting = Number.isNaN(refMs) ? 0 : Math.max(0, Math.floor((nowMs - refMs) / 864e5));
			return {
				id: c.id,
				name: c.name,
				balance: c.balance,
				daysWaiting
			};
		}).filter((c) => c.daysWaiting >= 14).sort((a, b) => b.balance - a.balance);
		const overdueCreditTotal = Number(overdueCreditCustomers.reduce((s, c) => s + c.balance, 0).toFixed(2));
		const openingMinutes = [currentShift, ...shiftsHistory].filter((s) => s?.openedAt).map((s) => {
			const d = new Date(s.openedAt);
			return Number.isNaN(d.getTime()) ? null : d.getHours() * 60 + d.getMinutes();
		}).filter((v) => v !== null);
		const avgOpenMinutes = openingMinutes.length > 0 ? Math.round(openingMinutes.reduce((a, b) => a + b, 0) / openingMinutes.length) : 540;
		const avgOpenHourStr = `${String(Math.floor(avgOpenMinutes / 60)).padStart(2, "0")}:${String(avgOpenMinutes % 60).padStart(2, "0")}`;
		const morningOrders = orders.filter((o) => {
			if (o.status !== "completed") return false;
			const d = new Date(o.date);
			if (Number.isNaN(d.getTime())) return false;
			const mins = d.getHours() * 60 + d.getMinutes();
			return mins >= 420 && mins < 600;
		});
		return {
			stagnantProducts,
			stagnantCapitalTotal,
			overdueCreditCustomers,
			overdueCreditTotal,
			avgOpenHourStr,
			opensLate: avgOpenMinutes >= 510,
			avgDailyEarlyCustomers: Math.max(4, Math.min(18, Math.round(Math.max(morningOrders.length, 6) * 1.4)))
		};
	}, [
		products,
		orders,
		customers,
		creditTransactions,
		currentShift,
		shiftsHistory
	]);
	const growthOpportunities = (0, import_react.useMemo)(() => {
		const weekAgoMs = Date.now() - 6048e5;
		const pendingShopEar = shopEarRequests.filter((r) => r.status !== "notified");
		const weeklyShopEar = pendingShopEar.filter((r) => {
			const ms = new Date(r.requestedAt).getTime();
			return !Number.isNaN(ms) && ms >= weekAgoMs;
		});
		const weeklyMissedSales = weeklyShopEar.reduce((sum, r) => sum + (r.estimatedUnitPrice && r.estimatedUnitPrice > 0 ? r.estimatedUnitPrice : 25), 0);
		const estimatedMonthlyShopEarBoost = weeklyShopEar.length > 0 ? Math.max(500, Math.round(weeklyMissedSales * 4.2)) : 2e3;
		const earlyHourNewCustomers = leaksAnalysis.opensLate ? Math.max(8, leaksAnalysis.avgDailyEarlyCustomers) : 6;
		return {
			pendingShopEarCount: pendingShopEar.length,
			weeklyShopEarCount: weeklyShopEar.length,
			estimatedMonthlyShopEarBoost,
			earlyHourNewCustomers
		};
	}, [shopEarRequests, leaksAnalysis]);
	const todaySalesReachedTarget = profitAnalytics.requiredDailySalesTurnover > 0 && profitAnalytics.todaySales >= profitAnalytics.requiredDailySalesTurnover;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 h-full overflow-y-auto bg-slate-950 text-white p-3 sm:p-6 space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-slate-900 border border-slate-800 rounded-2xl p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-bold text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الربح الصافي — اليوم" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 text-[10px]",
									children: "اليوم"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `text-xl sm:text-2xl font-black font-mono tabular-nums mt-1 ${profitAnalytics.todayNet >= 0 ? "text-amber-400" : "text-rose-400"}`,
								children: [
									profitAnalytics.todayNet.toFixed(0),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs sm:text-sm font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-400 font-mono tabular-nums mt-1 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"المبيعات: ",
									profitAnalytics.todaySales.toFixed(0),
									" ",
									currencySymbol
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"المصاريف: ",
									profitAnalytics.todayExpenses.toFixed(0),
									" ",
									currencySymbol
								] })]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-slate-900 border border-slate-800 rounded-2xl p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-bold text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الربح الصافي — هاد السيمانة" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 text-[10px]",
									children: "7 أيام"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `text-xl sm:text-2xl font-black font-mono tabular-nums mt-1 ${profitAnalytics.weekNet >= 0 ? "text-amber-400" : "text-rose-400"}`,
								children: [
									profitAnalytics.weekNet.toFixed(0),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs sm:text-sm font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-400 font-mono tabular-nums mt-1 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"المبيعات: ",
									profitAnalytics.weekSales.toFixed(0),
									" ",
									currencySymbol
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"المصاريف: ",
									profitAnalytics.weekExpenses.toFixed(0),
									" ",
									currencySymbol
								] })]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-slate-900 border border-emerald-500/30 rounded-2xl p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-bold text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الربح الصافي — هاد الشهر" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "px-2 py-0.5 rounded-md bg-emerald-400/15 text-emerald-300 text-[10px]",
									children: "الشهر الحالي"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `text-xl sm:text-2xl font-black font-mono tabular-nums mt-1 ${profitAnalytics.monthNet >= 0 ? "text-emerald-400" : "text-rose-400"}`,
								children: [
									profitAnalytics.monthNet.toFixed(0),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs sm:text-sm font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-400 font-mono tabular-nums mt-1 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"المبيعات: ",
									profitAnalytics.monthSales.toFixed(0),
									" ",
									currencySymbol
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"المصاريف: ",
									profitAnalytics.monthExpenses.toFixed(0),
									" ",
									currencySymbol
								] })]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-slate-900 border border-emerald-500/40 rounded-2xl p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-11 h-11 rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Target, { className: "w-6 h-6" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-bold text-emerald-400",
								children: "1. الهدف الشهري (الحلم ديال المحال هاد الشهر)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-lg sm:text-xl font-black text-white",
								children: "تتبع الربح الشهري والمبيعات اليومية المطلوبة"
							})] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-2",
							children: isEditingMonthlyInline ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: handleSaveInlineMonthlyTarget,
								className: "flex items-center gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: "100",
										step: "100",
										value: inlineMonthlyInput,
										onChange: (e) => setInlineMonthlyInput(e.target.value),
										className: "w-32 px-3 py-1.5 rounded-xl bg-slate-950 border border-emerald-500 text-sm font-mono font-black text-white focus:outline-none"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "submit",
										className: "px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "حفظ" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setIsEditingMonthlyInline(false),
										className: "p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[10px] text-slate-400",
									children: "الهدف الشهري المحدد"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-base font-black font-mono tabular-nums text-emerald-400",
									children: [
										monthlyTarget.toLocaleString("en-US"),
										" ",
										currencySymbol
									]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										setInlineMonthlyInput(String(monthlyTarget));
										setIsEditingMonthlyInline(true);
									},
									className: "px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 flex items-center gap-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "تعديل" })]
								})]
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-emerald-400 font-mono tabular-nums",
									children: [
										"ربحتي هاد الشهر: ",
										profitAnalytics.monthNet.toLocaleString("en-US"),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-slate-300 font-mono tabular-nums",
									children: [
										"باقي ليك باش توصل للهدف: ",
										profitAnalytics.remainingMonthlyProfit.toLocaleString("en-US"),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "px-2.5 py-0.5 rounded-lg bg-emerald-400 text-slate-950 font-black font-mono tabular-nums",
									children: [profitAnalytics.monthlyProgressPct, "%"]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full h-3.5 rounded-full bg-slate-800 border border-slate-700 overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "h-full bg-emerald-400 transition-all duration-500 rounded-full",
								style: { width: `${profitAnalytics.monthlyProgressPct}%` }
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 md:grid-cols-3 gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-xl bg-slate-950 border border-slate-800",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-400",
										children: "شحال باقي ليك للهدف الشهري"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xl font-black font-mono tabular-nums text-amber-400 mt-1",
										children: [
											profitAnalytics.remainingMonthlyProfit.toLocaleString("en-US"),
											" ",
											currencySymbol
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-400 font-mono tabular-nums mt-0.5",
										children: [
											"باقي ",
											profitAnalytics.daysLeftInMonth,
											" يوم فهاد الشهر (من أصل ",
											profitAnalytics.daysInMonth,
											" يوم)"
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-xl bg-slate-950 border border-amber-500/40",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-amber-300 font-bold",
										children: "شحال خاصك تبيع كل نهار (رقم المعاملات)"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xl font-black font-mono tabular-nums text-white mt-1",
										children: profitAnalytics.remainingMonthlyProfit <= 0 ? "وصلتي للهدف! 🎉" : `${profitAnalytics.requiredDailySalesTurnover.toLocaleString("en-US")} ${currencySymbol} / نهار`
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-400 font-mono tabular-nums mt-0.5",
										children: [
											"على أساس هامش ربح ",
											profitAnalytics.effectiveMarginPct,
											"% · بعتي اليوم ",
											profitAnalytics.todaySales.toFixed(0),
											" ",
											currencySymbol,
											todaySalesReachedTarget ? " (تجاوزتي هدف اليوم ✓)" : ""
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-xl bg-slate-950 border border-slate-800",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-400",
										children: "الربح الصافي اليومي المطلوب"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xl font-black font-mono tabular-nums text-emerald-400 mt-1",
										children: [
											profitAnalytics.requiredDailyNetProfit.toLocaleString("en-US"),
											" ",
											currencySymbol,
											" / نهار"
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-400 mt-0.5",
										children: [
											"باش تسكر هدف ",
											monthlyTarget.toLocaleString("en-US"),
											" ",
											currencySymbol,
											" قبل نهاية الشهر"
										]
									})
								]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-slate-900 border border-amber-500/40 rounded-2xl p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-6 h-6" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-bold text-amber-400",
								children: "2. الحلم الكبير ديالي"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "text-xl sm:text-2xl font-black text-white",
								children: dreamConfig.title
							})] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-start sm:text-end",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs text-slate-400",
								children: "ثمن الحلم المطلوب"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-black font-mono tabular-nums text-amber-400",
								children: [
									dreamConfig.targetAmount.toLocaleString("en-US"),
									" ",
									currencySymbol
								]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-emerald-400 font-mono tabular-nums",
									children: [
										"جمعتي ",
										profitAnalytics.totalSavedTowardDream.toLocaleString("en-US"),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-slate-300 font-mono tabular-nums",
									children: [
										"باقي ليك ",
										profitAnalytics.remainingAmount.toLocaleString("en-US"),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-black font-mono tabular-nums",
									children: [profitAnalytics.progressPct, "%"]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full h-4 rounded-full bg-slate-800 border border-slate-700 overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "h-full bg-amber-400 transition-all duration-500 rounded-full",
								style: { width: `${profitAnalytics.progressPct}%` }
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm sm:text-base font-extrabold text-amber-300",
							children: profitAnalytics.remainingAmount <= 0 ? "مبروك! وصلتي للهدف ديال الحلم ديالك!" : profitAnalytics.monthsRemaining !== null ? `بقا ليك ${profitAnalytics.monthsRemaining} شهر بهاد الوتيرة، قربتي!` : "سجل مبيعاتك اليومية باش يحسب ليك التطبيق شحال بقا ليك من شهر للحلم."
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-xs text-slate-400 font-mono tabular-nums",
							children: [
								"الوتيرة الشهرية: ",
								profitAnalytics.monthlyPace.toFixed(0),
								" ",
								currencySymbol,
								"/شهر"
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col lg:flex-row lg:items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 text-emerald-400 text-xs font-bold",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "3. أداة حساب الربح والهامش لكل سلعة (الربح = البيع - الشراء)" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-lg font-black text-white mt-0.5",
							children: "شحال كتربح فكل سلعة فالحانوت (Vente - Achat)"
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: marginSearch,
									onChange: (e) => setMarginSearch(e.target.value),
									placeholder: "قلب على سلعة...",
									className: "ps-8 pe-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "inline-flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-xl p-1 text-[11px] font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpDown, { className: "w-3 h-3 text-slate-400 mx-1" }), [
									{
										id: "profit30d",
										label: "أعلى ربح (30 ي)"
									},
									{
										id: "marginDesc",
										label: "أعلى هامش %"
									},
									{
										id: "marginAsc",
										label: "أقل هامش %"
									},
									{
										id: "unitProfit",
										label: "ربح الوحدة"
									}
								].map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setMarginSort(s.id),
									className: `px-2.5 py-1 rounded-lg transition-colors ${marginSort === s.id ? "bg-emerald-500 text-slate-950 font-black" : "text-slate-300 hover:bg-slate-800"}`,
									children: s.label
								}, s.id))]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-slate-950 border border-emerald-500/35 space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-black text-emerald-400",
								children: "🧮 حاسبة الربح السريعة للحانوت: الربح = ثمن البيع (Vente) − ثمن الشراء (Achat)"
							}), calcSavedNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "px-2.5 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-bold",
								children: calcSavedNotice
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 md:grid-cols-5 gap-3 items-end",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "md:col-span-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-400 mb-1",
										children: "اختار سلعة من المحال (اختياري)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: calcProductId,
										onChange: (e) => {
											const id = e.target.value;
											setCalcProductId(id);
											const prod = products.find((pr) => pr.id === id);
											if (prod) {
												setCalcAchat(String(prod.costPrice));
												setCalcVente(String(prod.price));
											}
										},
										className: "w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-emerald-400",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "",
											children: "-- حساب حر (أي سلعة جديدة) --"
										}), products.slice(0, 150).map((pr) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
											value: pr.id,
											children: [
												pr.name,
												" (شراء: ",
												pr.costPrice,
												" / بيع: ",
												pr.price,
												")"
											]
										}, pr.id))]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "block text-[11px] font-bold text-slate-400 mb-1",
									children: [
										"ثمن الشراء Achat (",
										currencySymbol,
										")"
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									inputMode: "decimal",
									value: calcAchat,
									onChange: (e) => setCalcAchat(sanitizeDecimalInput(e.target.value)),
									className: "w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm font-mono font-bold text-white focus:outline-none focus:border-emerald-400"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "block text-[11px] font-bold text-slate-400 mb-1",
									children: [
										"ثمن البيع Vente (",
										currencySymbol,
										")"
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									inputMode: "decimal",
									value: calcVente,
									onChange: (e) => setCalcVente(sanitizeDecimalInput(e.target.value)),
									className: "w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm font-mono font-bold text-white focus:outline-none focus:border-amber-400"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-slate-400",
										children: "الربح الصافي / الهامش %"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `text-sm font-black font-mono tabular-nums ${calcProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`,
										children: [
											calcProfit >= 0 ? "+" : "",
											calcProfit,
											" ",
											currencySymbol,
											" · ",
											calcMarginPct,
											"%"
										]
									})] }), calcProductId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => {
											updateProduct(calcProductId, {
												costPrice: calcNumAchat,
												price: calcNumVente
											});
											setCalcSavedNotice("✓ تحفظ الثمن فالمحال!");
											setTimeout(() => setCalcSavedNotice(null), 2500);
										},
										className: "px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black shrink-0",
										children: "حفظ"
									})]
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-xl bg-slate-950 border border-slate-800",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-400",
										children: "متوسط هامش الربح فالمحال"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xl font-black font-mono tabular-nums text-emerald-400 mt-1",
										children: [productMarginAnalytics.avgMarginPct, "%"]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[10px] text-slate-500 mt-0.5",
										children: [
											"محسوب على ",
											productMarginAnalytics.totalProducts,
											" سلعة فالمخزون"
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-xl bg-slate-950 border border-slate-800",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-400",
										children: "السلعة اللي دخّلات أكبر ربح (30 يوم)"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-sm sm:text-base font-black text-white truncate mt-1",
										children: productMarginAnalytics.topEarner ? productMarginAnalytics.topEarner.name : "—"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-mono tabular-nums text-amber-400 mt-0.5",
										children: productMarginAnalytics.topEarner ? `+${productMarginAnalytics.topEarner.profit30d.toFixed(0)} ${currencySymbol} (${productMarginAnalytics.topEarner.sold30d} وحدة)` : "سجل المبيعات باش تبان هنا"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-xl bg-slate-950 border border-slate-800",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-400",
										children: "أعلى هامش ربح % للوحدة"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-sm sm:text-base font-black text-white truncate mt-1",
										children: productMarginAnalytics.highestMargin ? productMarginAnalytics.highestMargin.name : "—"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-mono tabular-nums text-emerald-400 mt-0.5",
										children: productMarginAnalytics.highestMargin ? `${productMarginAnalytics.highestMargin.marginPct}% (+${productMarginAnalytics.highestMargin.unitProfit.toFixed(2)} ${currencySymbol}/وحدة)` : "—"
									})
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "rounded-xl border border-slate-800 bg-slate-950 overflow-hidden",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "max-h-[380px] overflow-y-auto overflow-x-auto",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full text-start border-collapse text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
									className: "sticky top-0 bg-slate-900 text-slate-300 border-b border-slate-800 font-bold",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-start",
											children: "السلعة (والمخزون)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-end",
											children: "ثمن الشراء (Achat)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-end",
											children: "ثمن البيع (Vente)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-end",
											children: "الربح (البيع - الشراء)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: "الهامش % (Margin)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: "المباع (30 يوم)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-end",
											children: "إجمالي ربح 30 يوم"
										})
									] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", {
									className: "divide-y divide-slate-800/80",
									children: [productMarginAnalytics.rows.slice(0, 80).map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "hover:bg-slate-900/70",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-bold text-white flex flex-wrap items-center gap-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: row.name }), row.stock < 5 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "px-1.5 py-0.2 rounded text-[9px] font-black bg-rose-600 text-white",
														children: [
															"قل من 5 (",
															row.stock,
															")"
														]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] font-mono text-slate-500",
													children: [
														row.sku,
														" · المخزون: ",
														row.stock
													]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end font-mono tabular-nums text-slate-400",
												children: [
													row.costPrice.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end font-mono tabular-nums font-bold text-white",
												children: [
													row.price.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: `py-2.5 px-3 text-end font-mono tabular-nums font-black ${row.unitProfit > 0 ? "text-emerald-400" : "text-rose-400"}`,
												children: [
													row.unitProfit >= 0 ? "+" : "",
													row.unitProfit.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 px-3 text-center",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: `px-2 py-0.5 rounded-lg font-mono tabular-nums text-[11px] font-black ${row.marginPct >= 25 ? "bg-emerald-500/20 text-emerald-300" : row.marginPct >= 12 ? "bg-amber-500/20 text-amber-300" : "bg-rose-500/20 text-rose-300"}`,
													children: [row.marginPct, "%"]
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 px-3 text-center font-mono tabular-nums text-slate-300",
												children: row.sold30d
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end font-mono tabular-nums font-black text-amber-400",
												children: [
													"+",
													row.profit30d.toFixed(2),
													" ",
													currencySymbol
												]
											})
										]
									}, row.id)), productMarginAnalytics.rows.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										colSpan: 7,
										className: "py-8 text-center text-slate-500 text-xs",
										children: "ما كايناش سلعة مطابقة للبحث ديالك."
									}) })]
								})]
							})
						})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 text-amber-400 text-xs font-bold",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Compass, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "4. فين غادي بيك محالك؟" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 md:grid-cols-2 gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl bg-slate-950 border border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs text-slate-400",
							children: "نتيجة هاد الشهر"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-lg sm:text-xl font-black text-white mt-1",
							children: [
								"هاد الشهر ربحتي",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-emerald-400 font-mono tabular-nums",
									children: [
										profitAnalytics.monthNet.toLocaleString("en-US"),
										" ",
										currencySymbol
									]
								})
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl bg-slate-950 border border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs text-slate-400",
							children: "توقعات 6 شهور الجاية"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-lg sm:text-xl font-black text-white mt-1",
							children: [
								"إلا بقيتي غادي هكا، من هنا 6 شهور غادي يكون عندك",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-amber-400 font-mono tabular-nums",
									children: [
										profitAnalytics.sixMonthProjectedTotal.toLocaleString("en-US"),
										" ",
										currencySymbol
									]
								})
							]
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-center justify-between gap-2",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 text-rose-400 text-sm font-black",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "5. شنو اللي كيخسرك؟ (مسح تلقائي للمخزون والكريدي والتوقيت)" })]
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-3 gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-bold text-rose-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "السلعة الراكدة" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums",
									children: [
										leaksAnalysis.stagnantCapitalTotal.toFixed(0),
										" ",
										currencySymbol,
										" مجمدة"
									]
								})]
							}), leaksAnalysis.stagnantProducts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-emerald-400 font-semibold",
								children: "مزيان! ما كايناش سلعة جالسة بلا بيع فوق شهرين."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs font-bold text-white",
									children: [
										"هاد السلعة كتبقى عندك 2 شهور ما كتتباعش (",
										leaksAnalysis.stagnantProducts.length,
										" صنف):"
									]
								}), leaksAnalysis.stagnantProducts.slice(0, 3).map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-slate-300 flex items-center justify-between border-t border-slate-800/80 pt-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "truncate",
										children: item.name
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums text-amber-300 shrink-0",
										children: [
											item.stock,
											" حبة · ",
											item.tiedCapital.toFixed(0),
											" ",
											currencySymbol
										]
									})]
								}, item.id))]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-bold text-rose-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "زبناء الكريدي المتأخرين" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums",
									children: [
										leaksAnalysis.overdueCreditTotal.toFixed(0),
										" ",
										currencySymbol
									]
								})]
							}), leaksAnalysis.overdueCreditCustomers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-emerald-400 font-semibold",
								children: "مزيان! ما كاين حتى زبون متعطل بزاف في الكريدي."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-bold text-white",
										children: "هاد الزبناء كياخدو كريدي و ما كيخلصوش في الوقت:"
									}),
									leaksAnalysis.overdueCreditCustomers.slice(0, 3).map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-300 flex items-center justify-between border-t border-slate-800/80 pt-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: c.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums text-rose-300 shrink-0",
											children: [
												c.balance.toFixed(0),
												" ",
												currencySymbol,
												" (",
												c.daysWaiting,
												" ي)"
											]
										})]
									}, c.id)),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setCurrentTab("customers_peak"),
										className: "text-[11px] font-bold text-amber-400 hover:underline flex items-center gap-1 pt-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "صيفط ليهم تذكير واتساب" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3 h-3" })]
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between text-xs font-bold text-amber-400",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "ساعات الفتح والذروة" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums",
										children: ["معدل الحلان: ", leaksAnalysis.avgOpenHourStr]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs font-bold text-white leading-relaxed",
									children: leaksAnalysis.opensLate ? "كتحل معطل، و الزبناء كيجيو قبلك و كيلقاو الباب مسدود!" : `توقيت الحلان ديالك مزيان (${leaksAnalysis.avgOpenHourStr})، و لكن باقي تقدر تربح زبناء الصباح.`
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-[11px] text-slate-400",
									children: [
										"تقديرياً كاين ",
										leaksAnalysis.avgDailyEarlyCustomers,
										" زبون كيخرجو بكري قبل وقت الذروة الصباحية."
									]
								})
							]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-slate-900 border border-emerald-500/30 rounded-2xl p-5 space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 text-emerald-400 text-sm font-black",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-5 h-5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "6. شنو إلا زدتيه غادي تربح كتر؟ (تنبيهات الفرص الضائعة)" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 md:grid-cols-2 gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-bold text-amber-400 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ear, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "السلعة الناقصة في ودن الحانوت" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-sm sm:text-base font-extrabold text-white leading-relaxed",
									children: [
										"إلا جبتي السلعة اللي في ودن الحانوت، غادي تزيد",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-emerald-400 font-mono tabular-nums",
											children: [
												growthOpportunities.estimatedMonthlyShopEarBoost.toLocaleString("en-US"),
												" ",
												currencySymbol
											]
										}),
										" ",
										"في الشهر"
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-[11px] text-slate-400",
									children: [
										"عندك دابا ",
										growthOpportunities.pendingShopEarCount,
										" طلبات معلقة سولو عليها الزبناء وما لقاوهاش."
									]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setCurrentTab("shop_ear"),
								className: "px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-colors",
								children: "شوف ورقة الجملة (ودن الحانوت)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setCurrentTab("inventory");
									setTimeout(() => {
										window.dispatchEvent(new CustomEvent("kadi:open-smart-planning"));
									}, 60);
								},
								className: "px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors",
								children: "قائمة الشراء حسب المورد"
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-bold text-amber-400 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "توقيت الحلان والذروة" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-sm sm:text-base font-extrabold text-white leading-relaxed",
									children: [
										"إلا حليتي مع 8، غادي يجيك",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-emerald-400 font-mono tabular-nums",
											children: [growthOpportunities.earlyHourNewCustomers, " زبناء جداد"]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-400",
									children: "زبناء الفطور والصباح كيقلبو على الحانوت اللي حال بكري قبل ما يمشيو للخدمة."
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setCurrentTab("customers_peak"),
							className: "self-start px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-colors",
							children: "شوف أوقات الذروة ديالك"
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "pt-2 pb-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => {
						setDraftTitle(dreamConfig.title);
						setDraftTarget(String(dreamConfig.targetAmount));
						setDraftInitialSaved(String(dreamConfig.initialSaved));
						setDraftMonthlyTarget(String(monthlyTarget));
						setIsEditingDream(true);
					},
					className: "w-full py-4 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-base sm:text-lg font-black flex items-center justify-center gap-2 transition-colors shadow-lg",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-5 h-5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "بدل الحلم والهدف الشهري ✏️" })]
				})
			}),
			isEditingDream && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: saveDreamConfig,
					className: "w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4 text-white",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-lg font-black text-amber-400",
								children: "تعديل الحلم والهدف الشهري ✏️"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setIsEditingDream(false),
								className: "p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-bold text-slate-300 mb-1.5",
							children: [
								"الهدف الشهري للربح الصافي (",
								currencySymbol,
								")"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							min: "100",
							step: "100",
							value: draftMonthlyTarget,
							onChange: (e) => setDraftMonthlyTarget(e.target.value),
							required: true,
							className: "w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-emerald-500/60 text-sm font-mono text-white focus:outline-none focus:border-emerald-400"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-300 mb-1.5",
							children: "الحلم الكبير: شنو بغيتي توصل ليه؟ (طونوبيل، تكبير المحال، الحج...)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: draftTitle,
							onChange: (e) => setDraftTitle(e.target.value),
							required: true,
							className: "w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-bold text-slate-300 mb-1.5",
							children: [
								"شحال داير الحلم الكبير؟ (",
								currencySymbol,
								")"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							min: "100",
							step: "100",
							value: draftTarget,
							onChange: (e) => setDraftTarget(e.target.value),
							required: true,
							className: "w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-amber-400"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-bold text-slate-300 mb-1.5",
							children: [
								"شحال ديجا جامع من قبل؟ (",
								currencySymbol,
								") — اختياري"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							min: "0",
							step: "100",
							value: draftInitialSaved,
							onChange: (e) => setDraftInitialSaved(e.target.value),
							className: "w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-amber-400"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-end gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setIsEditingDream(false),
								className: "px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800",
								children: "إلغاء"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "حفظ التغييرات" })]
							})]
						})
					]
				})
			})
		]
	});
};
export { DreamView };
