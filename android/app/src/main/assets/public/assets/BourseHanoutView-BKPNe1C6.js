import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { _ as ResponsiveContainer, d as CartesianGrid, h as Tooltip, l as Area, n as AreaChart, o as YAxis, s as XAxis, y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Nt as getLocalTodayYMD, n as usePos } from "./PosContext-Dmm9MgFt.js";
import { n as buildBourseSnapshot, r as getMarketModeMeta } from "./bourseEngine-DtZPhDZy.js";
import { t as buildWeeklyTrendSummary } from "./weeklyTrendEngine-xLU4NRYl.js";
import { r as exportBourseThermalPdf } from "./exportReports-C1dpDT-H.js";
import { C as TrendingDown, K as Search, Or as ArrowDownRight, R as ShoppingBag, S as TrendingUp, Sn as ExternalLink, T as Target, Zn as Check, ht as Package, ir as CalendarClock, it as Printer, ot as Plus, r as X, tt as Receipt, ut as Percent, wt as Minus, yr as ArrowUpRight } from "./vendor-ui-BYzNiyuv.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/bourse/BourseHanoutView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var MiniStockSparkline = ({ series, trend }) => {
	const width = 116;
	const height = 34;
	const pad = 4;
	const values = series.map((s) => s.sales);
	const maxVal = Math.max(...values, 1);
	const minVal = Math.min(...values, 0);
	const span = Math.max(1, maxVal - minVal);
	const coords = values.map((val, i) => {
		return {
			x: pad + i / Math.max(1, values.length - 1) * 108,
			y: 30 - (val - minVal) / span * 26
		};
	});
	const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
	const areaPoints = `${pad},30 ${linePoints} 112,30`;
	const last = coords[coords.length - 1] || {
		x: 112,
		y: height / 2
	};
	const strokeColor = trend === "up" ? "#16a34a" : trend === "down" ? "#dc2626" : "#64748b";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: `0 0 ${width} ${height}`,
		className: "w-28 h-8 shrink-0 overflow-visible",
		"aria-hidden": "true",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", {
				points: areaPoints,
				fill: trend === "up" ? "rgba(22, 163, 74, 0.14)" : trend === "down" ? "rgba(220, 38, 38, 0.14)" : "rgba(100, 116, 139, 0.12)"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", {
				fill: "none",
				stroke: strokeColor,
				strokeWidth: "2",
				strokeLinecap: "round",
				strokeLinejoin: "round",
				points: linePoints
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: last.x,
				cy: last.y,
				r: "2.75",
				fill: strokeColor
			})
		]
	});
};
var BourseHanoutView = () => {
	const { products, categories, orders, expenses, cpuRecords, zakatSummary, settings, updateSettings, updateProduct, addExpense, addToCart, currencySymbol, language, isDark, setCurrentTab } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const snapshot = (0, import_react.useMemo)(() => buildBourseSnapshot({
		products,
		orders,
		expenses,
		cpuRecords,
		zakatSummary,
		settings
	}), [
		products,
		orders,
		expenses,
		cpuRecords,
		zakatSummary,
		settings
	]);
	const weeklyPulse = (0, import_react.useMemo)(() => buildWeeklyTrendSummary({
		orders,
		expenses,
		products,
		categories,
		cpuRecords,
		zakatSummary,
		settings,
		windowWeeks: 4,
		language
	}), [
		orders,
		expenses,
		products,
		categories,
		cpuRecords,
		zakatSummary,
		settings,
		language
	]);
	const { index: idx, stocks, topGainers, topLosers, counts } = snapshot;
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [advisorFilter, setAdvisorFilter] = (0, import_react.useState)("all");
	const [selectedStockId, setSelectedStockId] = (0, import_react.useState)(null);
	const [showAddExpenseBox, setShowAddExpenseBox] = (0, import_react.useState)(false);
	const [expName, setExpName] = (0, import_react.useState)("");
	const [expAmount, setExpAmount] = (0, import_react.useState)("");
	const [expCategory, setExpCategory] = (0, import_react.useState)("other");
	const [syncSavedFeedback, setSyncSavedFeedback] = (0, import_react.useState)(null);
	const [flashes, setFlashes] = (0, import_react.useState)({
		sales: null,
		change: null,
		net: null,
		breakEven: null,
		yearly: null
	});
	const prevSnapshotRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		const prev = prevSnapshotRef.current;
		if (prev) {
			const nextFlashes = {
				sales: idx.todaySales > prev.sales ? "up" : idx.todaySales < prev.sales ? "down" : null,
				change: idx.changePctVsYesterday > prev.change ? "up" : idx.changePctVsYesterday < prev.change ? "down" : null,
				net: idx.netProfitToday > prev.net ? "up" : idx.netProfitToday < prev.net ? "down" : null,
				breakEven: idx.remainingToBreakEven < prev.remaining ? "up" : idx.remainingToBreakEven > prev.remaining ? "down" : null,
				yearly: idx.yearlyProgressPct > prev.yearlyPct ? "up" : idx.yearlyProgressPct < prev.yearlyPct ? "down" : null
			};
			if (nextFlashes.sales || nextFlashes.change || nextFlashes.net || nextFlashes.breakEven || nextFlashes.yearly) {
				setFlashes(nextFlashes);
				const timer = window.setTimeout(() => {
					setFlashes({
						sales: null,
						change: null,
						net: null,
						breakEven: null,
						yearly: null
					});
				}, 680);
				prevSnapshotRef.current = {
					sales: idx.todaySales,
					change: idx.changePctVsYesterday,
					net: idx.netProfitToday,
					remaining: idx.remainingToBreakEven,
					yearlyPct: idx.yearlyProgressPct
				};
				return () => window.clearTimeout(timer);
			}
		}
		prevSnapshotRef.current = {
			sales: idx.todaySales,
			change: idx.changePctVsYesterday,
			net: idx.netProfitToday,
			remaining: idx.remainingToBreakEven,
			yearlyPct: idx.yearlyProgressPct
		};
	}, [
		idx.todaySales,
		idx.changePctVsYesterday,
		idx.netProfitToday,
		idx.remainingToBreakEven,
		idx.yearlyProgressPct
	]);
	const flashClass = (dir) => dir === "up" ? "ring-2 ring-emerald-500/70 bg-emerald-500/10 transition-colors duration-300" : dir === "down" ? "ring-2 ring-rose-500/70 bg-rose-500/10 transition-colors duration-300" : "transition-colors duration-500";
	const selectedStock = (0, import_react.useMemo)(() => {
		if (!selectedStockId) return null;
		return stocks.find((s) => s.id === selectedStockId) || null;
	}, [stocks, selectedStockId]);
	const [editPurchasePrice, setEditPurchasePrice] = (0, import_react.useState)("");
	const [editSalePrice, setEditSalePrice] = (0, import_react.useState)("");
	const [editStockQty, setEditStockQty] = (0, import_react.useState)("");
	const [editExpiryDate, setEditExpiryDate] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		if (selectedStock) {
			setEditPurchasePrice(String(selectedStock.purchasePrice));
			setEditSalePrice(String(selectedStock.salePrice));
			setEditStockQty(String(selectedStock.stock));
			setEditExpiryDate(selectedStock.expiryDate || "");
		}
	}, [
		selectedStock?.id,
		selectedStock?.purchasePrice,
		selectedStock?.salePrice,
		selectedStock?.stock,
		selectedStock?.expiryDate
	]);
	const filteredStocks = (0, import_react.useMemo)(() => {
		const q = searchQuery.trim().toLowerCase();
		return stocks.filter((s) => {
			if (advisorFilter === "EXPIRING") {
				if (s.expiryStatus !== "expired" && s.expiryStatus !== "critical" && s.expiryStatus !== "soon") return false;
			} else if (advisorFilter !== "all" && s.advisor.action !== advisorFilter) return false;
			if (!q) return true;
			return s.name.toLowerCase().includes(q) || (s.nameEn || "").toLowerCase().includes(q) || s.sku.toLowerCase().includes(q);
		});
	}, [
		stocks,
		searchQuery,
		advisorFilter
	]);
	const showToast = (msg) => {
		setSyncSavedFeedback(msg);
		window.setTimeout(() => setSyncSavedFeedback(null), 2600);
	};
	const handleMarketModeChange = (mode) => {
		updateSettings({ marketMode: mode });
		const meta = getMarketModeMeta(mode);
		showToast(isAr ? `تم تفعيل وضع السوق: ${meta.labelAr} — تحيّنت الأرباح والتوقعات فالبورصة والداشبورد` : `Market Mode set to ${meta.labelEn} — All profits & forecasts updated`);
	};
	const handleDailyOverheadChange = (field, rawVal) => {
		const clean = Math.max(0, Number(rawVal) || 0);
		updateSettings({ dailyFixedExpenses: {
			...idx.dailyFixedExpenses,
			[field]: Number(clean.toFixed(2))
		} });
	};
	const handleSubscriptionsPctChange = (rawVal) => {
		const nextSubs = Math.max(0, Math.min(50, Number(rawVal) || 0));
		updateSettings({ subscriptionsSalesPct: Number(nextSubs.toFixed(1)) });
	};
	const handleYearlyTargetChange = (rawVal) => {
		const nextYearly = Math.max(1200, Number(rawVal) || 1200);
		updateSettings({ yearlyProfitTarget: Math.round(nextYearly) });
	};
	const handleQuickAddExpense = (e) => {
		e.preventDefault();
		const amt = Number(expAmount);
		if (!expName.trim() || !Number.isFinite(amt) || amt <= 0) return;
		addExpense({
			name: expName.trim(),
			amount: Number(amt.toFixed(2)),
			date: getLocalTodayYMD(),
			category: expCategory,
			notes: "مضاف من بورصة الحانوت"
		});
		setExpName("");
		setExpAmount("");
		setShowAddExpenseBox(false);
		showToast(isAr ? "تم تسجيل المصروف وتحديث صافي الربح ونقطة التعادل في كل الأقسام" : "Expense added — Profit & Break-even updated everywhere");
	};
	const handleSaveProductChanges = (e) => {
		e.preventDefault();
		if (!selectedStock) return;
		const rawPurchase = Number(editPurchasePrice);
		const rawSale = Number(editSalePrice);
		const rawStock = Number(editStockQty);
		if (!Number.isFinite(rawPurchase) || !Number.isFinite(rawSale) || !Number.isFinite(rawStock)) return;
		updateProduct(selectedStock.id, {
			costPrice: Math.max(0, Number(rawPurchase.toFixed(2))),
			price: Math.max(0, Number(rawSale.toFixed(2))),
			stock: Math.max(0, Number(rawStock.toFixed(2))),
			expiryDate: editExpiryDate.trim() ? editExpiryDate.trim() : void 0
		});
		showToast(isAr ? `تم تحديث "${selectedStock.name}" وربطه مع البورصة، الأرباح، الستوك، والهدف` : `Updated "${selectedStock.name}" across Bourse, Profits, Stock & Targets`);
	};
	const handleExportThermalPdf = () => {
		const stocksToExport = filteredStocks;
		const filterParts = [];
		if (advisorFilter === "EXPIRING") filterParts.push(isAr ? "فلتر: قرب انتهاء الصلاحية" : "Filter: Expiring Soon");
		else if (advisorFilter !== "all") {
			const filterNames = {
				BUY_MORE: isAr ? "فلتر: شري أكثر" : "Filter: BUY MORE",
				SELL_NOW: isAr ? "فلتر: بيع دابا" : "Filter: SELL NOW",
				INCREASE_PRICE: isAr ? "فلتر: زيد فالثمن" : "Filter: INCREASE PRICE",
				DISCOUNT: isAr ? "فلتر: تخفيض" : "Filter: DISCOUNT",
				STOP: isAr ? "فلتر: حبس" : "Filter: STOP"
			};
			filterParts.push(filterNames[advisorFilter]);
		}
		if (searchQuery.trim()) filterParts.push(`${isAr ? "بحث" : "Search"}: "${searchQuery.trim()}"`);
		const res = exportBourseThermalPdf({
			snapshot,
			stocksToExport,
			settings,
			currencySymbol,
			language,
			filterLabel: filterParts.length > 0 ? filterParts.join(" · ") : void 0
		});
		showToast(isAr ? `تم تصدير تقرير البورصة الحراري (${res.paperWidth}) لـ ${res.itemsCount} سلعة: ${res.filename}` : `Exported ${res.paperWidth} thermal Bourse PDF (${res.itemsCount} items): ${res.filename}`);
	};
	const fmtMoney = (n) => n.toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	const indexUp = idx.indexTrend === "up";
	const indexDown = idx.indexTrend === "down";
	const thermalPaperBadge = settings.receiptPaperWidth === "58mm" ? "58mm" : "80mm";
	const modeMeta = getMarketModeMeta(idx.marketMode);
	const marketModesList = [
		{
			id: "normal",
			label: isAr ? "عادي (Normal)" : "Normal"
		},
		{
			id: "high_season",
			label: isAr ? "موسم طالع (+25%)" : "High Season"
		},
		{
			id: "low_season",
			label: isAr ? "وقت هابط (-20%)" : "Low Season"
		},
		{
			id: "purchase_increase",
			label: isAr ? "زيادة الشراء (+12%)" : "Purchase +12%"
		}
	];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-7xl mx-auto space-y-5 pb-12",
			children: [
				syncSavedFeedback && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: syncSavedFeedback })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setSyncSavedFeedback(null),
						className: "p-1 hover:bg-emerald-700 rounded-lg",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "relative flex h-2 w-2 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "relative inline-flex rounded-full h-2 w-2 bg-emerald-500" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `بث مباشر لحظي · ${modeMeta.labelAr} · ربط تلقائي كامل` : `LIVE STREAM · ${modeMeta.labelEn} · Full Auto-Sync` })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5",
								children: isAr ? "مؤشر الحانوت اليومي — بورصة الحانوت" : "Bourse Hanout · Market Index"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										role: "group",
										"aria-label": isAr ? "وضع السوق" : "Market Mode",
										children: marketModesList.map((m) => {
											const active = idx.marketMode === m.id;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => handleMarketModeChange(m.id),
												className: `px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${active ? m.id === "high_season" ? "bg-emerald-600 text-white" : m.id === "low_season" || m.id === "purchase_increase" ? "bg-rose-600 text-white" : "bg-slate-900 dark:bg-white text-white dark:text-slate-900" : "text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"}`,
												children: m.label
											}, m.id);
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleExportThermalPdf,
										className: "px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-800 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `PDF حراري (${thermalPaperBadge})` : isFr ? `PDF Thermique (${thermalPaperBadge})` : `Thermal PDF (${thermalPaperBadge})` })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setCurrentTab("pos"),
										className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "بيعة جديدة" : "New Sale" })]
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1 ${flashClass(flashes.sales)}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
											children: isAr ? "مبيعات اليوم" : "Today's Sales"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `text-xl font-black font-mono tabular-nums ${idx.todaySales > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-900 dark:text-white"}`,
											children: [
												fmtMoney(idx.todaySales),
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-sans font-bold text-slate-500",
													children: currencySymbol
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums",
											children: [
												idx.todayOrdersCount,
												" ",
												isAr ? "فواتير" : "orders",
												" ·",
												" ",
												isAr ? `البارح: ${fmtMoney(idx.yesterdaySales)}` : `Yest: ${fmtMoney(idx.yesterdaySales)}`
											]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1 ${flashClass(flashes.change)}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
											children: isAr ? "التغيير vs البارح %" : "Change vs Yesterday"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `text-xl font-black font-mono tabular-nums flex items-center gap-1 ${indexUp ? "text-emerald-600 dark:text-emerald-400" : indexDown ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-slate-300"}`,
											children: [indexUp ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-5 h-5 shrink-0" }) : indexDown ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-5 h-5 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												idx.changePctVsYesterday > 0 ? "+" : "",
												idx.changePctVsYesterday,
												"%"
											] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 dark:text-slate-400",
											children: indexUp ? isAr ? "طالع فوق البارح" : "Up vs yesterday" : indexDown ? isAr ? "هابط تحت البارح" : "Down vs yesterday" : isAr ? "نفس مستوى البارح" : "Flat vs yesterday"
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1 ${flashClass(flashes.net)}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
											children: isAr ? "الربح الصافي اليوم" : "Net Profit Today"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `text-xl font-black font-mono tabular-nums ${idx.netProfitToday > 0 ? "text-emerald-600 dark:text-emerald-400" : idx.netProfitToday < 0 ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}`,
											children: [
												idx.netProfitToday > 0 ? "+" : "",
												fmtMoney(idx.netProfitToday),
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-sans font-bold text-slate-500",
													children: currencySymbol
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums",
											children: isAr ? `التوقع (${modeMeta.demandMultiplier}x): ${idx.forecastTodayNetProfit > 0 ? "+" : ""}${fmtMoney(idx.forecastTodayNetProfit)}` : `Forecast: ${idx.forecastTodayNetProfit > 0 ? "+" : ""}${fmtMoney(idx.forecastTodayNetProfit)}`
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-4 rounded-xl border space-y-1.5 ${idx.breakEvenState === "profit" ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800" : idx.breakEvenState === "even" ? "bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800" : "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800"} ${flashClass(flashes.breakEven)}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نقطة الصفر (Seuil 0)" : "Break-even Seuil = 0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold",
												children: [idx.breakEvenProgressPct, "%"]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: `text-lg font-black font-mono tabular-nums ${idx.breakEvenState === "profit" ? "text-emerald-700 dark:text-emerald-400" : idx.breakEvenState === "even" ? "text-amber-600 dark:text-amber-400" : "text-rose-700 dark:text-rose-400"}`,
											children: idx.breakEvenState === "profit" ? isAr ? `رابح +${fmtMoney(idx.netProfitToday)} ${currencySymbol}` : `Profit +${fmtMoney(idx.netProfitToday)} ${currencySymbol}` : idx.breakEvenState === "even" ? isAr ? `نقطة التعادل = 0` : `Break-even = 0` : isAr ? `خاصك ${fmtMoney(idx.remainingToBreakEven)} ${currencySymbol}` : `Need ${fmtMoney(idx.remainingToBreakEven)} ${currencySymbol}`
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] font-mono tabular-nums text-slate-600 dark:text-slate-400",
											children: isAr ? `عتبة التعادل: ${fmtMoney(idx.breakEvenSalesToday)} ${currencySymbol}` : `Seuil Sales: ${fmtMoney(idx.breakEvenSalesToday)} ${currencySymbol}`
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5 ${flashClass(flashes.yearly)}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الهدف السنوي" : "Yearly Target" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400",
												children: [idx.yearlyProgressPct, "%"]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white",
											children: [
												idx.yearNetProfit > 0 ? "+" : "",
												fmtMoney(idx.yearNetProfit),
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-xs font-sans font-bold text-slate-500",
													children: ["/ ", idx.yearlyTarget.toLocaleString("en-US")]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "h-full rounded-full bg-emerald-600 transition-all duration-300",
												style: { width: `${idx.yearlyProgressPct}%` }
											})
										})
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-bold text-slate-700 dark:text-slate-200",
								children: isAr ? "معادلة التعادل (Seuil 0) = (المصاريف + الاشتراكات + الزكاة) ÷ (نسبة الهامش − نسبة الاشتراكات)" : "Seuil Formula = (Expenses + Subscriptions + Zakat) ÷ (Margin % − Subscription %)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-slate-600 dark:text-slate-300",
								children: [
									"(",
									fmtMoney(idx.todayExpensesTotal),
									" + ",
									fmtMoney(idx.todayCpuAmoDaily),
									" +",
									" ",
									fmtMoney(idx.todayZakatDaily),
									") ÷ (",
									idx.averageMarginPct,
									"% − ",
									idx.subscriptionsSalesPct,
									"%) =",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
										className: "text-slate-900 dark:text-white",
										children: [
											fmtMoney(idx.breakEvenSalesToday),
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
					className: "rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-x-5 gap-y-2 text-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نبض الاتجاه الأسبوعي (7 أيام)" : "Weekly Trend Pulse (7d)" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "font-mono tabular-nums text-slate-700 dark:text-slate-300",
								children: [
									isAr ? "المبيعات:" : "7d Sales:",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
										className: "text-slate-900 dark:text-white",
										children: [
											fmtMoney(weeklyPulse.last7dSales),
											" ",
											currencySymbol
										]
									}),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: `font-bold ${weeklyPulse.rolling7dGrowthPct > 0 ? "text-emerald-600 dark:text-emerald-400" : weeklyPulse.rolling7dGrowthPct < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-500"}`,
										children: [
											"(",
											weeklyPulse.rolling7dGrowthPct > 0 ? "+" : "",
											weeklyPulse.rolling7dGrowthPct,
											"% WoW)"
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "font-mono tabular-nums text-slate-700 dark:text-slate-300",
								children: [
									isAr ? "صافي 7 أيام:" : "7d Net:",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
										className: weeklyPulse.last7dNetProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
										children: [
											weeklyPulse.last7dNetProfit >= 0 ? "+" : "",
											fmtMoney(weeklyPulse.last7dNetProfit),
											" ",
											currencySymbol
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "font-mono tabular-nums text-slate-600 dark:text-slate-400",
								children: [
									isAr ? "أقوى يوم:" : "Peak Day:",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
										className: "font-sans text-slate-900 dark:text-white",
										children: weeklyPulse.peakWeekday ? weeklyPulse.peakWeekday.name : "—"
									})
								]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => {
							setCurrentTab("analytics");
							window.setTimeout(() => {
								document.getElementById("weekly-trend-analysis")?.scrollIntoView({
									behavior: "smooth",
									block: "start"
								});
							}, 80);
						},
						className: "px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start lg:self-auto transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحليل الاتجاه الأسبوعي الكامل" : "Full Weekly Trend Analysis" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5 shrink-0" })]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "grid grid-cols-1 lg:grid-cols-2 gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-sm font-extrabold text-emerald-700 dark:text-emerald-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أكبر الرابحين اليوم (Top Gainers)" : "Top Gainers Today" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400",
								children: [
									topGainers.length,
									" ",
									isAr ? "أسهم طالعة" : "up"
								]
							})]
						}), topGainers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs text-slate-500 dark:text-slate-400 py-3",
							children: isAr ? "ما كاينينش أسهم طالعة اليوم بعد — غادي يبانو هنا مباشرة مع كل بيعة" : "No gainers recorded today yet — updates live with every sale"
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "divide-y divide-slate-100 dark:divide-slate-800",
							children: topGainers.map((g) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setSelectedStockId(g.id),
								className: "w-full py-2 px-2 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 rounded-lg flex items-center justify-between gap-3 text-start transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-extrabold text-slate-900 dark:text-white truncate",
										children: g.name
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums",
										children: [
											isAr ? "ربح اليوم:" : "Profit:",
											" +",
											fmtMoney(g.todayProfit),
											" ",
											currencySymbol,
											" ·",
											" ",
											isAr ? "هامش:" : "Margin:",
											" ",
											g.marginPct,
											"%"
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end shrink-0 font-mono tabular-nums",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs font-black text-emerald-600 dark:text-emerald-400 flex items-center justify-end gap-0.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"+",
											g.changePct,
											"%"
										] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-500 dark:text-slate-400",
										children: [
											fmtMoney(g.todaySales),
											" ",
											currencySymbol
										]
									})]
								})]
							}, g.id))
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-sm font-extrabold text-rose-700 dark:text-rose-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingDown, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أكبر الخاسرين والنازلين اليوم (Top Losers)" : "Top Losers & Risks Today" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400",
								children: [
									topLosers.length,
									" ",
									isAr ? "تنبيهات" : "alerts"
								]
							})]
						}), topLosers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs text-slate-500 dark:text-slate-400 py-3",
							children: isAr ? "ممتاز! ما كاين حتى سهم خاسر ولا هابط اليوم" : "No declining or loss-making products today"
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "divide-y divide-slate-100 dark:divide-slate-800",
							children: topLosers.map((l) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setSelectedStockId(l.id),
								className: "w-full py-2 px-2 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 rounded-lg flex items-center justify-between gap-3 text-start transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-extrabold text-slate-900 dark:text-white truncate",
										children: l.name
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-rose-600 dark:text-rose-400 truncate",
										children: [
											l.advisor.titleDarija,
											" · ",
											isAr ? "هامش" : "M",
											": ",
											l.marginPct,
											"%"
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end shrink-0 font-mono tabular-nums",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs font-black text-rose-600 dark:text-rose-400 flex items-center justify-end gap-0.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [l.changePct, "%"] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-500 dark:text-slate-400",
										children: [
											fmtMoney(l.todaySales),
											" ",
											currencySymbol
										]
									})]
								})]
							}, l.id))
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "grid grid-cols-1 xl:grid-cols-12 gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-sm font-extrabold text-slate-900 dark:text-white",
									children: isAr ? "مصاريف الحانوت اليومية المفصلة" : "Detailed Daily Store Expenses"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 dark:text-slate-400",
									children: isAr ? `ثابت/يوم: ${fmtMoney(idx.dailyFixedExpensesTotal)} + اليوم مسجلة: ${fmtMoney(idx.todayDirectExpenses)} = ${fmtMoney(idx.todayExpensesTotal)} ${currencySymbol}/يوم` : `Fixed/day: ${fmtMoney(idx.dailyFixedExpensesTotal)} + Direct today: ${fmtMoney(idx.todayDirectExpenses)} = ${fmtMoney(idx.todayExpensesTotal)} ${currencySymbol}`
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShowAddExpenseBox((v) => !v),
										className: "px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة مصروف" : "Add Expense" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setCurrentTab("expenses"),
										className: "px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "السجل" : "Ledger" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3 h-3" })]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-2 sm:grid-cols-5 gap-2.5",
								children: [
									{
										key: "rentPerDay",
										label: isAr ? "الكراء / يوم" : "Rent / Day"
									},
									{
										key: "electricityPerDay",
										label: isAr ? "الضو والماء / يوم" : "Electricity / Day"
									},
									{
										key: "internetPerDay",
										label: isAr ? "الإنترنت / يوم" : "Internet / Day"
									},
									{
										key: "transportPerDay",
										label: isAr ? "النقل / يوم" : "Transport / Day"
									},
									{
										key: "otherPerDay",
										label: isAr ? "مصاريف أخرى" : "Other / Day"
									}
								].map((field) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 truncate",
									children: field.label
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: 0,
									step: "1",
									value: idx.dailyFixedExpenses[field.key],
									onChange: (e) => handleDailyOverheadChange(field.key, e.target.value),
									className: "w-full px-2.5 py-1.5 text-xs font-mono tabular-nums font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
								})] }, field.key))
							}),
							showAddExpenseBox && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: handleQuickAddExpense,
								className: "flex flex-wrap items-end gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "w-36",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1",
											children: isAr ? "النوع" : "Category"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: expCategory,
											onChange: (e) => setExpCategory(e.target.value),
											className: "w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "rent",
													children: isAr ? "كراء" : "Rent"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "electricity",
													children: isAr ? "كهرباء/إنترنت" : "Utilities"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "transport",
													children: isAr ? "نقل" : "Transport"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "merchandise",
													children: isAr ? "بضاعة" : "Merchandise"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "other",
													children: isAr ? "أخرى" : "Other"
												})
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex-1 min-w-[160px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1",
											children: isAr ? "الوصف" : "Label"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											required: true,
											value: expName,
											onChange: (e) => setExpName(e.target.value),
											placeholder: isAr ? "مثال: تيليكوم أو مازوط" : "e.g. Internet fiber",
											className: "w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "w-28",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1",
											children: currencySymbol
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											required: true,
											min: 1,
											step: "any",
											value: expAmount,
											onChange: (e) => setExpAmount(e.target.value),
											placeholder: "100",
											className: "w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "submit",
										className: "px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap",
										children: isAr ? "حفظ" : "Save"
									})
								]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-sm font-extrabold text-slate-900 dark:text-white",
									children: isAr ? "الاشتراكات (CPU+AMO+CNSS) والزكاة والهدف" : "Dynamic Subscriptions, Zakat & Target"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 dark:text-slate-400",
									children: isAr ? "كلما تزادت المبيعات كتزاد الاشتراكات آلياً بنفس النسبة" : "Auto-scales with turnover & syncs Analytics + Dashboard"
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setCurrentTab("analytics"),
									className: "px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "لوحة الأرباح" : "Profits" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3 h-3" })]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-1 mb-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-[11px] font-semibold text-slate-600 dark:text-slate-400 truncate",
										children: isAr ? "الاشتراكات (% رقم المعاملات)" : "Subs (% Turnover)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleSubscriptionsPctChange(String(idx.suggestedCpuTurnoverPct)),
										className: "text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0",
										title: isAr ? "مزامنة من شريحة CPU/CNSS" : "Sync from CPU/CNSS records",
										children: isAr ? `CPU: ${idx.suggestedCpuTurnoverPct}%` : `Sync ${idx.suggestedCpuTurnoverPct}%`
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: 0,
										max: 50,
										step: "0.5",
										value: idx.subscriptionsSalesPct,
										onChange: (e) => handleSubscriptionsPctChange(e.target.value),
										className: "w-full px-2.5 py-1.5 text-xs font-mono tabular-nums font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Percent, { className: "w-3.5 h-3.5 text-slate-400 absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none" })]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 truncate",
									children: isAr ? `الهدف السنوي (${currencySymbol})` : `Yearly Target (${currencySymbol})`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: 1200,
										step: 500,
										value: idx.yearlyTarget,
										onChange: (e) => handleYearlyTargetChange(e.target.value),
										className: "w-full px-2.5 py-1.5 text-xs font-mono tabular-nums font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Target, { className: "w-3.5 h-3.5 text-slate-400 absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none" })]
								})] })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-3 gap-2 text-[11px] pt-1",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500 dark:text-slate-400 truncate",
											children: isAr ? "اقتطاع اليوم" : "Today Subs"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400 mt-0.5",
											children: [
												"-",
												fmtMoney(idx.todaySubscriptionsTotal),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500 dark:text-slate-400 truncate",
											children: isAr ? "الزكاة / يوم" : "Zakat / Day"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-mono tabular-nums font-bold text-slate-900 dark:text-white mt-0.5",
											children: [
												"-",
												fmtMoney(idx.todayZakatDaily),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500 dark:text-slate-400 truncate",
											children: isAr ? "للهدف/يوم" : "Daily Needed"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 mt-0.5",
											children: [
												idx.requiredDailySalesForYearTarget.toLocaleString("en-US"),
												" ",
												currencySymbol
											]
										})]
									})
								]
							})
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col lg:flex-row lg:items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800",
						children: [
							{
								id: "all",
								label: isAr ? `الكل (${stocks.length})` : `All (${stocks.length})`
							},
							{
								id: "BUY_MORE",
								label: isAr ? `شري أكثر (${counts.buyMore})` : `BUY MORE (${counts.buyMore})`
							},
							{
								id: "SELL_NOW",
								label: isAr ? `بيع دابا (${counts.sellNow})` : `SELL NOW (${counts.sellNow})`
							},
							{
								id: "INCREASE_PRICE",
								label: isAr ? `زيد فالثمن (${counts.increasePrice})` : `INCREASE PRICE (${counts.increasePrice})`
							},
							{
								id: "DISCOUNT",
								label: isAr ? `تخفيض (${counts.discount})` : `DISCOUNT (${counts.discount})`
							},
							{
								id: "STOP",
								label: isAr ? `حبس (${counts.stop})` : `STOP (${counts.stop})`
							},
							{
								id: "EXPIRING",
								label: isAr ? `قريب الصلاحية (${counts.expiring})` : `Expiring (${counts.expiring})`
							}
						].map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setAdvisorFilter(tab.id),
							className: `px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${advisorFilter === tab.id ? tab.id === "STOP" || tab.id === "EXPIRING" ? "bg-rose-600 text-white" : tab.id === "DISCOUNT" || tab.id === "INCREASE_PRICE" ? "bg-amber-600 text-white" : "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
							children: tab.label
						}, tab.id))
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative w-full lg:w-72",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: searchQuery,
							onChange: (e) => setSearchQuery(e.target.value),
							placeholder: isAr ? "قلب على أي سهم سلعة..." : "Search product stock...",
							className: "w-full ps-9 pe-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: `${selectedStock ? "lg:col-span-7 xl:col-span-8" : "lg:col-span-12"} grid grid-cols-1 sm:grid-cols-2 ${selectedStock ? "xl:grid-cols-2" : "xl:grid-cols-3"} gap-4`,
						children: filteredStocks.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "col-span-full p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-8 h-8 text-slate-400 mx-auto" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-sm font-bold text-slate-700 dark:text-slate-200",
								children: isAr ? "ما كاين حتى منتوج بهاد الفلتر" : "No matching product stocks"
							})]
						}) : filteredStocks.map((item) => {
							const isSelected = selectedStock?.id === item.id;
							const isUp = item.trend === "up";
							const isDown = item.trend === "down";
							const hasExpiryAlert = item.expiryStatus === "expired" || item.expiryStatus === "critical" || item.expiryStatus === "soon";
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setSelectedStockId(isSelected ? null : item.id),
								className: `text-start p-4 rounded-2xl bg-white dark:bg-slate-900 border transition-all space-y-3 hover:border-emerald-500/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${isSelected ? "border-emerald-600 ring-2 ring-emerald-500/25" : "border-slate-200 dark:border-slate-800"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
												className: "text-sm font-extrabold text-slate-900 dark:text-white truncate",
												children: item.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5 flex flex-wrap items-center gap-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													item.sku,
													" · ",
													isAr ? "الستوك:" : "Stk:",
													" ",
													item.stock
												] }), hasExpiryAlert && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: `font-sans font-bold ${item.expiryStatus === "expired" || item.expiryStatus === "critical" ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}`,
													children: [
														"·",
														" ",
														item.expiryStatus === "expired" ? isAr ? "منتهي الصلاحية!" : "EXPIRED!" : isAr ? `صلاحية: ${item.daysToExpiry}ي` : `Exp: ${item.daysToExpiry}d`
													]
												})]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `flex items-center gap-1 font-mono tabular-nums text-xs font-extrabold shrink-0 ${isUp ? "text-emerald-600 dark:text-emerald-400" : isDown ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400"}`,
											children: [isUp ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-4 h-4 shrink-0" }) : isDown ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												item.changePct > 0 ? "+" : "",
												item.changePct,
												"%"
											] })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-3 pt-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white",
												children: [
													item.salePrice.toFixed(2),
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-[11px] font-sans font-semibold text-slate-500",
														children: currencySymbol
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300",
												children: [
													isAr ? "الشراء:" : "Buy:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-bold",
														children: item.effectivePurchasePrice.toFixed(2)
													}),
													" ·",
													" ",
													isAr ? "الهامش:" : "Margin:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: `font-bold ${item.marginPct <= 0 ? "text-rose-600 dark:text-rose-400" : item.marginPct < 13 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`,
														children: [item.marginPct, "%"]
													})
												]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MiniStockSparkline, {
											series: item.series,
											trend: item.trend
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] font-bold ${item.advisor.tone === "red" ? "text-rose-600 dark:text-rose-400" : item.advisor.tone === "amber" ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.advisor.titleDarija }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] font-normal text-slate-500 dark:text-slate-400 truncate",
											children: item.invoicesCount > 0 ? isAr ? `${fmtMoney(item.avgNetProfitPerInvoice)} ${currencySymbol}/فاتورة` : `${fmtMoney(item.avgNetProfitPerInvoice)}/inv` : isAr ? "اضغط للتفاصيل" : "Inspect"
										})]
									})
								]
							}, item.id);
						})
					}), selectedStock && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
						className: "lg:col-span-5 xl:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 lg:sticky lg:top-16",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] font-semibold text-slate-500 dark:text-slate-400",
											children: [
												selectedStock.sku,
												" ·",
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: selectedStock.advisor.tone === "red" ? "text-rose-600 dark:text-rose-400 font-bold" : selectedStock.advisor.tone === "amber" ? "text-amber-600 dark:text-amber-400 font-bold" : "text-emerald-600 dark:text-emerald-400 font-bold",
													children: selectedStock.advisor.titleDarija
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-lg font-extrabold text-slate-900 dark:text-white mt-0.5",
											children: selectedStock.name
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-600 dark:text-slate-300 mt-1",
											children: selectedStock.advisor.reasonDarija
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSelectedStockId(null),
									className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800",
									"aria-label": isAr ? "إغلاق" : "Close",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
								})]
							}),
							selectedStock.expiryDate && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${selectedStock.expiryStatus === "expired" || selectedStock.expiryStatus === "critical" ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300" : selectedStock.expiryStatus === "soon" ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300" : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CalendarClock, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										isAr ? "الصلاحية:" : "Expiry:",
										" ",
										selectedStock.expiryDate
									] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono tabular-nums",
									children: selectedStock.daysToExpiry !== null ? selectedStock.daysToExpiry < 0 ? isAr ? "منتهية!" : "Expired" : `${selectedStock.daysToExpiry} ${isAr ? "يوم" : "days"}` : ""
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-500 dark:text-slate-400",
												children: isAr ? "مبيعات اليوم / الكل" : "Sales (Today / All)"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5",
												children: [
													fmtMoney(selectedStock.todaySales),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400",
												children: [
													selectedStock.todayQty,
													" ",
													isAr ? "اليوم" : "td",
													" · ",
													fmtMoney(selectedStock.totalSales)
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-500 dark:text-slate-400",
												children: isAr ? "الربح الصافي / فاتورة" : "Net Profit / Invoice"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: `text-sm font-black font-mono tabular-nums mt-0.5 ${selectedStock.avgNetProfitPerInvoice >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
												children: [
													selectedStock.avgNetProfitPerInvoice > 0 ? "+" : "",
													fmtMoney(selectedStock.avgNetProfitPerInvoice),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400",
												children: [
													selectedStock.invoicesCount,
													" ",
													isAr ? "فواتير" : "invoices"
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-500 dark:text-slate-400",
												children: isAr ? "الربح الصافي اليوم" : "Net Profit Today"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: `text-sm font-black font-mono tabular-nums mt-0.5 ${selectedStock.netProfitAfterShareToday >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
												children: [
													selectedStock.netProfitAfterShareToday > 0 ? "+" : "",
													fmtMoney(selectedStock.netProfitAfterShareToday),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400",
												children: [
													isAr ? "الستوك:" : "Stk:",
													" ",
													selectedStock.stock,
													" (",
													fmtMoney(selectedStock.stockCostValue),
													")"
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-500 dark:text-slate-400",
												children: isAr ? "نصيب المصاريف والاشتراك" : "Expenses & Subs Share"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-sm font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-0.5",
												children: [
													"-",
													fmtMoney(selectedStock.expensesShareToday + selectedStock.subscriptionsShareToday),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400",
												children: isAr ? `وزن اليوم: ${selectedStock.salesWeightPct}%` : `Weight: ${selectedStock.salesWeightPct}%`
											})
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-bold text-slate-700 dark:text-slate-300",
									children: isAr ? "حركة مبيعات السهم (آخر 7 أيام)" : "7-Day Stock Trend"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-32 w-full",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
										width: "100%",
										height: "100%",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(AreaChart, {
											data: selectedStock.series,
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
													strokeDasharray: "3 3",
													stroke: isDark ? "#1e293b" : "#e2e8f0"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
													dataKey: "label",
													tick: { fontSize: 10 }
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
													tick: { fontSize: 10 },
													width: 34
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { formatter: (val) => [`${fmtMoney(Number(val ?? 0))} ${currencySymbol}`, isAr ? "المبيعات" : "Sales"] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Area, {
													type: "monotone",
													dataKey: "sales",
													stroke: selectedStock.trend === "down" ? "#dc2626" : "#16a34a",
													fill: selectedStock.trend === "down" ? "rgba(220,38,38,0.16)" : "rgba(22,163,74,0.18)",
													strokeWidth: 2
												})
											]
										})
									})
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الربح الصافي حسب الفاتورة" : "Net Profit Per Invoice" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-[10px] font-mono text-slate-500 dark:text-slate-400",
										children: [
											selectedStock.recentInvoices.length,
											" ",
											isAr ? "آخر فواتير" : "recent"
										]
									})]
								}), selectedStock.recentInvoices.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] text-slate-500 dark:text-slate-400 py-2",
									children: isAr ? "ما كاينة حتى فاتورة مسجلة بهاد السلعة بعد" : "No invoices recorded for this item yet"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "max-h-32 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5",
									children: selectedStock.recentInvoices.map((inv) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-bold text-slate-900 dark:text-white",
													children: inv.orderNumber
												}),
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-slate-500 dark:text-slate-400",
													children: [
														"×",
														inv.qty,
														" (",
														fmtMoney(inv.sales),
														")"
													]
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `font-black shrink-0 ${inv.netProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
											children: [
												inv.netProfit >= 0 ? "+" : "",
												fmtMoney(inv.netProfit),
												" ",
												currencySymbol
											]
										})]
									}, inv.orderId + inv.qty))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: handleSaveProductChanges,
								className: "pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-extrabold text-slate-900 dark:text-white",
										children: isAr ? "تعديل مباشر (يتحدّث تلقائياً فالبورصة، الأرباح، الستوك، والداشبورد)" : "Live Update (Syncs Bourse, Profits, Stock, Target & Dashboard)"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 sm:grid-cols-4 gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1",
												children: isAr ? "ثمن الشراء" : "Purchase"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: 0,
												step: "0.01",
												value: editPurchasePrice,
												onChange: (e) => setEditPurchasePrice(e.target.value),
												className: "w-full px-2 py-1.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1",
												children: isAr ? "ثمن البيع" : "Sale Price"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: 0,
												step: "0.01",
												value: editSalePrice,
												onChange: (e) => setEditSalePrice(e.target.value),
												className: "w-full px-2 py-1.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1",
												children: isAr ? "الستوك" : "Stock"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: 0,
												step: "1",
												value: editStockQty,
												onChange: (e) => setEditStockQty(e.target.value),
												className: "w-full px-2 py-1.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1",
												children: isAr ? "الصلاحية" : "Expiry"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "date",
												value: editExpiryDate,
												onChange: (e) => setEditExpiryDate(e.target.value),
												className: "w-full px-1.5 py-1.5 text-[10px] font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
											})] })
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "submit",
											className: "flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap transition-colors",
											children: isAr ? "حفظ ومزامنة الكل" : "Save & Sync All"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												const prod = products.find((p) => p.id === selectedStock.id);
												if (prod) {
													addToCart(prod);
													setCurrentTab("pos");
												}
											},
											className: "py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold whitespace-nowrap shrink-0 transition-colors",
											children: isAr ? "إضافة للكيس" : "Add to POS"
										})]
									})
								]
							})
						]
					})]
				})
			]
		})
	});
};
export { BourseHanoutView };
