import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Nt as getLocalTodayYMD, n as usePos, xt as sanitizeDecimalInput, yt as parseMoroccanNumber } from "./PosContext-D12rrcE0.js";
import { s as exportMarketRadarWeeklyPdf } from "./exportReports-CBIUAhkf.js";
import { Bt as Layers, Cn as Download, G as Search, Hn as CircleCheck, Jn as Check, On as Copy, Qn as Calendar, Wn as CircleAlert, gr as ArrowUpRight, gt as PackagePlus, kn as Compass, r as X, wt as Mic, y as Truck } from "./vendor-ui-cArkjv07.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/marketRadar/MarketRadarView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CATEGORY_TAXONOMY = [
	{
		key: "dairy",
		pattern: /(حليب|لبن|ياغورت|رايبي|جبن|فرماج|زبدة|أجبان|دانون|بيرلي|جودة|سنطرال|milk|lait|danone|yogurt|cheese|fromage|beurre)/i,
		labelAr: "الحليب ومشتقاته والأجبان",
		labelEn: "Dairy & Cheese",
		suppliersAr: [
			"موزع سنطرال دانون / جودة الجهوي",
			"تعاونية كوباك / الحليب الطري",
			"موزع الأجبان والمبردات المحلي"
		],
		suppliersEn: ["Centrale Danone / Jaouda Distributor", "COPAG Dairy Wholesaler"]
	},
	{
		key: "beverages",
		pattern: /(كوكا|بيبسي|فانتا|سبرايت|عصير|ماء|سيدي علي|والماس|مشروب|مونادا|قهوة مثلجة|soda|juice|water|boisson|eau|jus|coca|pepsi|oasis)/i,
		labelAr: "المشروبات الغازية والمياه والعصائر",
		labelEn: "Beverages & Bottled Water",
		suppliersAr: [
			"مستودع المشروبات الغازية (كوكاكولا / بيبسي)",
			"موزع المياه المعدنية (سيدي علي / والماس / عين سايس)",
			"تاجر جملة العصائر والمشروبات"
		],
		suppliersEn: ["Coca-Cola / Pepsi Beverage Depot", "Mineral Water Distributor"]
	},
	{
		key: "staples",
		pattern: /(شاي|أتاي|قهوة|سكر|زيت|دقيق|طماطم|أرز|مقرونة|كسكس|عدس|فاصوليا|حمص|سميد|عسل|مربى|كونفتير|tea|sugar|oil|huile|farine|sucre|the|cafe|pasta|couscous)/i,
		labelAr: "المواد الغذائية الأساسية والبقالة",
		labelEn: "Dry Groceries & Staples",
		suppliersAr: [
			"تاجر جملة المواد الغذائية (درب عمر / سوق الجملة)",
			"موزع الزيوت والسكر والدقيق (لوسيور / كوزيمار)",
			"مستودع الشاي والقهوة والقطاني"
		],
		suppliersEn: ["Dry Groceries Wholesaler", "Oils, Sugar & Flour Depot"]
	},
	{
		key: "cleaning",
		pattern: /(جافيل|أومو|تيد|صابون|شامبو|نظافة|منظف|حفاضات|بامبرز|كلينكس|مناديل|سينيال|معجون|أوني|detergent|soap|clean|omo|tide|javel|pampers|shampoo|hygiene)/i,
		labelAr: "مواد التنظيف والعناية الشخصية",
		labelEn: "Cleaning & Personal Care",
		suppliersAr: [
			"موزع مواد التنظيف الكبرى (P&G / هنكل / أوني)",
			"تاجر جملة مستلزمات النظافة والحفاضات",
			"مستودع مواد التجميل والنظافة اليومية"
		],
		suppliersEn: ["P&G / Henkel Cleaning Distributor", "Hygiene & Paper Goods Wholesaler"]
	},
	{
		key: "snacks",
		pattern: /(بيمو|شوكولا|بسكويت|حلوة|علكة|شيبس|كيك|تيكت|مرندينا|طونيك|نوتيلا|chocolate|biscuit|snack|chips|candy|wafer|gateau)/i,
		labelAr: "البسكويت والحلويات والمقرمشات",
		labelEn: "Snacks & Confectionery",
		suppliersAr: [
			"موزع البسكويت والحلويات (بيمو / هنريس / أولي)",
			"تاجر جملة الشوكولاتة والمقرمشات",
			"شركة توزيع السناكس والمواد المدرسية"
		],
		suppliersEn: ["Bimo / Mondelez Snacks Distributor", "Confectionery Wholesaler"]
	},
	{
		key: "bakery_fresh",
		pattern: /(خبز|كرواصة|مسمن|بيض|دجاج|لاندون|كاشير|مرتديلا|تونة|سردين|مخبز|bread|egg|oeuf|bakery|thon|sardine|charcuterie)/i,
		labelAr: "المخبز والبيض والمعلبات واللحوم",
		labelEn: "Bakery, Eggs & Canned Protein",
		suppliersAr: [
			"موزع البيض الطازج اليومي (الضيعة)",
			"المخبزة المحلية / ممون الحلويات اليومية",
			"موزع اللحوم المحولة والمعلبات (الكاشير والطون)"
		],
		suppliersEn: ["Daily Egg Farm Distributor", "Local Bakery & Canned Goods Supplier"]
	},
	{
		key: "spices",
		pattern: /(كمون|إبزار|فلفل|ملح|سكنجبير|خرقوم|زعفران|تحميرة|توابل|بهارات|عطرية|spice|epice|poivre|sel)/i,
		labelAr: "التوابل والبهارات والمنسمات",
		labelEn: "Spices & Seasonings",
		suppliersAr: ["عطار وتاجر جملة التوابل والبهارات", "تعاونية الأعشاب والمنسمات المغربية"],
		suppliersEn: ["Wholesale Spice & Herb Merchant"]
	},
	{
		key: "telecom",
		pattern: /(روشارج|تعبئة|بطاقة|رصيد|إنوي|أورونج|اتصالات|شاحن|كابل|كاسك|recharge|inwi|orange|iam|cable|charger)/i,
		labelAr: "الاتصالات والتعبئات وإكسسوارات الهاتف",
		labelEn: "Telecom & Mobile Accessories",
		suppliersAr: ["موزع التعبئات والبطاقات (اتصالات / أورونج / إنوي)", "مورد إكسسوارات الهواتف والبطاريات"],
		suppliersEn: ["Telecom Top-up Distributor", "Mobile Accessories Wholesaler"]
	}
];
function classifyMissingItem(itemName, matchedProduct, categories, invoices, isAr) {
	const catalogCat = matchedProduct ? categories.find((c) => c.id === matchedProduct.categoryId) : categories.find((c) => {
		if (c.id === "cat-all") return false;
		const cLow = `${c.name} ${c.nameEn}`.toLowerCase();
		return itemName.toLowerCase().split(/\s+/).some((tok) => tok.length >= 3 && cLow.includes(tok));
	});
	const combinedText = `${itemName} ${catalogCat?.name || ""} ${catalogCat?.nameEn || ""}`;
	const taxMatch = CATEGORY_TAXONOMY.find((rule) => rule.pattern.test(combinedText));
	const classification = taxMatch ? {
		categoryKey: taxMatch.key,
		categoryLabelAr: catalogCat ? `${catalogCat.name} (${taxMatch.labelAr})` : taxMatch.labelAr,
		categoryLabelEn: catalogCat ? `${catalogCat.nameEn} (${taxMatch.labelEn})` : taxMatch.labelEn,
		matchedCatalogCategoryId: catalogCat?.id,
		assumedSuppliersAr: taxMatch.suppliersAr,
		assumedSuppliersEn: taxMatch.suppliersEn
	} : {
		categoryKey: catalogCat?.id || "general",
		categoryLabelAr: catalogCat?.name || "مواد عامة ومتنوعات الحانوت",
		categoryLabelEn: catalogCat?.nameEn || "General Grocery",
		matchedCatalogCategoryId: catalogCat?.id,
		assumedSuppliersAr: ["تاجر الجملة العام — سوق الجملة القريب", "ممون المواد الاستهلاكية السريعة (FMCG)"],
		assumedSuppliersEn: ["General Wholesale Market", "Local FMCG Distributor"]
	};
	const lower = itemName.trim().toLowerCase();
	const fromInvoices = invoices.filter((inv) => inv.notes && inv.notes.toLowerCase().includes(lower) || inv.itemsSummary?.some((it) => it.productName.toLowerCase().includes(lower))).map((inv) => `${inv.supplierName}${inv.supplierPhone ? ` (${inv.supplierPhone})` : ""}`);
	const baseSuppliers = isAr ? classification.assumedSuppliersAr : classification.assumedSuppliersEn;
	return {
		classification,
		suggestedSuppliers: Array.from(/* @__PURE__ */ new Set([...fromInvoices, ...baseSuppliers])).slice(0, 3)
	};
}
var MarketRadarView = () => {
	const { shopEarRequests, products, categories, supplierInvoices, addProduct, settings, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const todayYMD = getLocalTodayYMD();
	const [periodDays, setPeriodDays] = (0, import_react.useState)(7);
	const [availabilityMode, setAvailabilityMode] = (0, import_react.useState)("unavailable_only");
	const [selectedCategoryKey, setSelectedCategoryKey] = (0, import_react.useState)("all");
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [copiedReport, setCopiedReport] = (0, import_react.useState)(false);
	const [toastMsg, setToastMsg] = (0, import_react.useState)(null);
	const [quickStockTarget, setQuickStockTarget] = (0, import_react.useState)(null);
	const [quickSellPrice, setQuickSellPrice] = (0, import_react.useState)("10");
	const [quickCostPrice, setQuickCostPrice] = (0, import_react.useState)("7.5");
	const [quickStockQty, setQuickStockQty] = (0, import_react.useState)("12");
	const cutoffMs = (0, import_react.useMemo)(() => periodDays > 0 ? Date.now() - periodDays * 864e5 : 0, [periodDays]);
	const analyzedItems = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		shopEarRequests.forEach((req) => {
			const reqMs = new Date(req.requestedAt).getTime();
			const inPeriod = periodDays === 0 || !Number.isNaN(reqMs) && reqMs >= cutoffMs;
			const matchedProd = (req.productId ? products.find((p) => p.id === req.productId) : void 0) || products.find((p) => p.name.trim().toLowerCase() === req.itemName.trim().toLowerCase());
			const unitPrice = req.estimatedUnitPrice ?? matchedProd?.price ?? 0;
			const unitCost = matchedProd?.costPrice ?? (unitPrice > 0 ? Number((unitPrice * .78).toFixed(2)) : 0);
			const existing = map.get(req.normalizedName);
			if (existing) {
				existing.allTimeCount += 1;
				if (inPeriod) {
					existing.periodCount += 1;
					existing.missedRevenue = Number((existing.missedRevenue + unitPrice).toFixed(2));
				}
				if (req.dateKey === todayYMD) existing.todayCount += 1;
				if (req.status === "pending" && (req.customerName || req.customerPhone)) existing.waitingCustomersCount += 1;
				if (req.requestedAt > existing.lastRequestedAt) existing.lastRequestedAt = req.requestedAt;
				if (!existing.productId && matchedProd) existing.productId = matchedProd.id;
				if (existing.estimatedUnitPrice <= 0 && unitPrice > 0) {
					existing.estimatedUnitPrice = unitPrice;
					existing.estimatedUnitCost = unitCost;
				}
			} else map.set(req.normalizedName, {
				normalizedName: req.normalizedName,
				itemName: req.itemName,
				productId: req.productId || matchedProd?.id,
				periodCount: inPeriod ? 1 : 0,
				todayCount: req.dateKey === todayYMD ? 1 : 0,
				allTimeCount: 1,
				waitingCustomersCount: req.status === "pending" && (req.customerName || req.customerPhone) ? 1 : 0,
				estimatedUnitPrice: unitPrice,
				estimatedUnitCost: unitCost,
				missedRevenue: inPeriod ? unitPrice : 0,
				lastRequestedAt: req.requestedAt
			});
		});
		const list = [];
		map.forEach((entry) => {
			if (periodDays > 0 && entry.periodCount <= 0) return;
			const matchedProd = (entry.productId ? products.find((p) => p.id === entry.productId) : void 0) || products.find((p) => p.name.trim().toLowerCase() === entry.itemName.trim().toLowerCase());
			const currentStock = matchedProd ? matchedProd.stock : null;
			const isUnavailable = currentStock === null || currentStock <= 0;
			const { classification, suggestedSuppliers } = classifyMissingItem(entry.itemName, matchedProd, categories, supplierInvoices, isAr);
			const sell = entry.estimatedUnitPrice > 0 ? entry.estimatedUnitPrice : 10;
			const cost = entry.estimatedUnitCost > 0 ? entry.estimatedUnitCost : Number((sell * .78).toFixed(2));
			const marginPct = sell > 0 ? Math.max(0, Math.round((sell - cost) / sell * 100)) : 22;
			list.push({
				normalizedName: entry.normalizedName,
				itemName: entry.itemName,
				productId: matchedProd?.id,
				currentStock,
				isUnavailable,
				periodCount: periodDays > 0 ? entry.periodCount : entry.allTimeCount,
				todayCount: entry.todayCount,
				allTimeCount: entry.allTimeCount,
				waitingCustomersCount: entry.waitingCustomersCount,
				estimatedUnitPrice: entry.estimatedUnitPrice,
				estimatedUnitCost: entry.estimatedUnitCost,
				missedRevenue: entry.missedRevenue,
				estimatedMarginPct: marginPct,
				lastRequestedAt: entry.lastRequestedAt,
				classification,
				suggestedSuppliers
			});
		});
		return list.sort((a, b) => b.periodCount - a.periodCount || b.todayCount - a.todayCount || b.missedRevenue - a.missedRevenue);
	}, [
		shopEarRequests,
		products,
		categories,
		supplierInvoices,
		periodDays,
		cutoffMs,
		todayYMD,
		isAr
	]);
	const top5UnavailableWeeklyReport = (0, import_react.useMemo)(() => analyzedItems.filter((it) => it.isUnavailable).slice(0, 5), [analyzedItems]);
	const categoryBreakdown = (0, import_react.useMemo)(() => {
		const bucket = /* @__PURE__ */ new Map();
		analyzedItems.filter((it) => availabilityMode === "all_missing" || it.isUnavailable).forEach((it) => {
			const label = isAr ? it.classification.categoryLabelAr : it.classification.categoryLabelEn;
			const prev = bucket.get(it.classification.categoryKey);
			if (prev) {
				prev.totalRequests += it.periodCount;
				if (it.isUnavailable) prev.unavailableItemsCount += 1;
			} else bucket.set(it.classification.categoryKey, {
				key: it.classification.categoryKey,
				label,
				totalRequests: it.periodCount,
				unavailableItemsCount: it.isUnavailable ? 1 : 0,
				primarySupplier: it.suggestedSuppliers[0] || ""
			});
		});
		return Array.from(bucket.values()).sort((a, b) => b.totalRequests - a.totalRequests);
	}, [
		analyzedItems,
		availabilityMode,
		isAr
	]);
	const filteredRows = (0, import_react.useMemo)(() => {
		const q = searchQuery.trim().toLowerCase();
		return analyzedItems.filter((it) => {
			if (availabilityMode === "unavailable_only" && !it.isUnavailable) return false;
			if (selectedCategoryKey !== "all" && it.classification.categoryKey !== selectedCategoryKey) return false;
			if (!q) return true;
			return it.itemName.toLowerCase().includes(q) || it.classification.categoryLabelAr.toLowerCase().includes(q) || it.suggestedSuppliers.some((s) => s.toLowerCase().includes(q));
		});
	}, [
		analyzedItems,
		availabilityMode,
		selectedCategoryKey,
		searchQuery
	]);
	const unavailableCount = (0, import_react.useMemo)(() => analyzedItems.filter((it) => it.isUnavailable).length, [analyzedItems]);
	const totalPeriodRequests = (0, import_react.useMemo)(() => analyzedItems.reduce((sum, it) => sum + it.periodCount, 0), [analyzedItems]);
	const totalUnavailableMissedRevenue = (0, import_react.useMemo)(() => Number(analyzedItems.filter((it) => it.isUnavailable).reduce((sum, it) => sum + it.missedRevenue, 0).toFixed(2)), [analyzedItems]);
	const periodLabel = periodDays === 7 ? isAr ? "آخر 7 أيام (تقرير أسبوعي)" : "Last 7 Days (Weekly)" : periodDays === 14 ? isAr ? "آخر 14 يوم" : "Last 14 Days" : isAr ? "جميع الطلبات المسجلة" : "All Time";
	const maxTop5Freq = Math.max(1, ...top5UnavailableWeeklyReport.map((item) => item.periodCount));
	const handleGeneratePdf = () => {
		const filename = exportMarketRadarWeeklyPdf({
			topItems: top5UnavailableWeeklyReport.map((it, idx) => ({
				rank: idx + 1,
				itemName: it.itemName,
				categoryLabel: isAr ? it.classification.categoryLabelAr : it.classification.categoryLabelEn,
				weeklyRequests: it.periodCount,
				todayRequests: it.todayCount,
				stockStatusLabel: it.currentStock === null ? isAr ? "غير مسجلة بالمخزون" : "Not in catalog" : isAr ? "نفدت من المخزون (0)" : "Out of stock (0)",
				missedRevenue: it.missedRevenue,
				suggestedSuppliers: it.suggestedSuppliers
			})),
			totalWeeklyMissingRequests: totalPeriodRequests,
			totalDistinctUnavailable: unavailableCount,
			totalEstimatedLostRevenue: totalUnavailableMissedRevenue,
			periodLabel,
			settings,
			currencySymbol,
			language
		});
		setToastMsg(isAr ? `تم توليد التقرير الأسبوعي بنجاح: ${filename}` : `Weekly report exported: ${filename}`);
		window.setTimeout(() => setToastMsg(null), 4e3);
	};
	const handleCopyReportText = async () => {
		const lines = [
			`تقرير رادار اتجاهات السوق الأسبوعي — ${settings.storeName || "الحانوت"} (${todayYMD})`,
			`أكثر 5 سلع طلباً وغير متوفرة حالياً في المخزون (${periodLabel}):`,
			"----------------------------------------"
		];
		if (top5UnavailableWeeklyReport.length === 0) lines.push("لا توجد سلع مفقودة غير متوفرة في المخزون خلال هذه الفترة.");
		else top5UnavailableWeeklyReport.forEach((item, idx) => {
			lines.push(`${idx + 1}. ${item.itemName} | التكرار: ${item.periodCount} مرات | التصنيف: ${item.classification.categoryLabelAr} | المورد المقترح: ${item.suggestedSuppliers[0]}`);
		});
		try {
			await navigator.clipboard.writeText(lines.join("\n"));
			setCopiedReport(true);
			window.setTimeout(() => setCopiedReport(false), 2500);
		} catch {}
	};
	const openQuickStockModal = (item) => {
		const defaultSell = item.estimatedUnitPrice > 0 ? item.estimatedUnitPrice : 10;
		const defaultCost = item.estimatedUnitCost > 0 ? item.estimatedUnitCost : Number((defaultSell * .78).toFixed(2));
		setQuickStockTarget(item);
		setQuickSellPrice(String(defaultSell));
		setQuickCostPrice(String(defaultCost));
		setQuickStockQty(String(Math.max(6, item.periodCount * 3)));
	};
	const handleSaveQuickProduct = (e) => {
		e.preventDefault();
		if (!quickStockTarget) return;
		const parsedSell = parseMoroccanNumber(quickSellPrice);
		const sell = parsedSell > 0 ? parsedSell : 10;
		const parsedCost = parseMoroccanNumber(quickCostPrice);
		const cost = quickCostPrice.trim() !== "" ? Math.max(0, parsedCost) : Number((sell * .78).toFixed(2));
		const qty = Math.max(1, parseFloat(quickStockQty) || 6);
		const fallbackCat = quickStockTarget.classification.matchedCatalogCategoryId || categories.find((c) => c.id !== "cat-all")?.id || "cat-1";
		if (addProduct({
			name: quickStockTarget.itemName,
			nameEn: quickStockTarget.itemName,
			sku: `RAD-${Date.now().toString().slice(-5)}`,
			barcode: "",
			price: Number(sell.toFixed(2)),
			costPrice: Number(cost.toFixed(2)),
			categoryId: fallbackCat,
			unitType: "piece",
			stock: qty,
			lowStockThreshold: 5,
			color: "#D97706",
			image: "",
			hasVariants: false
		}).success) {
			setToastMsg(isAr ? `تمت إضافة "${quickStockTarget.itemName}" للمخزون بكمية ${qty}` : `Added "${quickStockTarget.itemName}" to stock (${qty})`);
			window.setTimeout(() => setToastMsg(null), 3500);
			setQuickStockTarget(null);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 space-y-6",
		dir: isAr ? "rtl" : "ltr",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Compass, { className: "w-6 h-6" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight text-balance",
						children: isAr ? "رادار اتجاهات السوق" : "Market Trends Radar"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5",
						children: isAr ? "تحليل تكرار طلبات الزبناء للسلع المفقودة · تقرير أسبوعي لأكثر 5 سلع طلباً وغير متوفرة · اقتراح الموردين حسب التصنيف" : "Customer missing-item frequency analytics · Weekly Top 5 unavailable items report · Category-based supplier suggestions"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2 shrink-0",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-shop-ear-modal")),
							className: "px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل طلب مفقود" : "Log Missing Request" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleCopyReportText,
							className: "px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors",
							children: [copiedReport ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-4 h-4 text-slate-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedReport ? isAr ? "تم النسخ" : "Copied" : isAr ? "نسخ التقرير" : "Copy Report" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleGeneratePdf,
							className: "px-4 py-2 rounded-xl bg-slate-900 dark:bg-amber-500 hover:bg-slate-800 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-black flex items-center gap-1.5 whitespace-nowrap transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "توليد تقرير أسبوعي PDF" : "Export Weekly PDF" })]
						})
					]
				})]
			}),
			toastMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: toastMsg })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start",
					children: [
						{
							days: 7,
							label: isAr ? "التقرير الأسبوعي (7 أيام)" : "Weekly (7d)"
						},
						{
							days: 14,
							label: isAr ? "آخر 14 يوم" : "14 Days"
						},
						{
							days: 0,
							label: isAr ? "كل الفترات" : "All Time"
						}
					].map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setPeriodDays(opt.days),
						className: `px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${periodDays === opt.days ? "bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
						children: opt.label
					}, opt.days))
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 shrink-0" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: periodLabel }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							"aria-hidden": "true",
							children: "·"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "محدّث لحظياً من سجل طلبات الزبناء" : "Live from customer requests" })
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "مرات طلب السلع المفقودة" : "Missing Item Requests"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1.5",
								children: totalPeriodRequests
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
								children: isAr ? "إجمالي تكرار سؤال الزبناء" : "Total repeat asks"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "سلع غير متوفرة بالمخزون" : "Unavailable SKUs"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-2xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1.5",
								children: unavailableCount
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
								children: isAr ? "رصيدها 0 أو غير مسجلة" : "Zero stock or unlisted"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "المبيعات الضائعة التقديرية" : "Est. Missed Sales"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-2xl font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1.5",
								children: [
									totalUnavailableMissedRevenue.toFixed(0),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
								children: isAr ? "فرص بيع قابلة للاسترجاع" : "Recoverable revenue"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "التصنيفات والموردون المقترحون" : "Active Categories"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-2xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1.5",
								children: categoryBreakdown.length
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
								children: isAr ? "مربوطة بموردين مفترضين" : "Mapped to wholesale sources"
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-base sm:text-lg font-black text-slate-900 dark:text-white",
						children: isAr ? "التقرير الأسبوعي: الـ 5 سلع الأكثر طلباً وغير متوفرة حالياً في المخزون" : "Weekly Report: Top 5 Most-Requested Unavailable Items"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
						children: isAr ? "مرتبة حسب تكرار طلب الزبناء مع تصنيف كل سلعة واقتراح أسماء الموردين المفترضين لتوريدها فوراً." : "Ranked by customer request frequency with automatic category & supplier recommendations."
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-xs font-mono tabular-nums font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap",
						children: isAr ? `أعلى ${top5UnavailableWeeklyReport.length} / 5 أصناف مفقودة` : `Top ${top5UnavailableWeeklyReport.length} / 5`
					})]
				}), top5UnavailableWeeklyReport.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "py-10 px-4 text-center space-y-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-8 h-8 text-slate-400 mx-auto" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-sm font-bold text-slate-700 dark:text-slate-200",
							children: isAr ? "ما كايناش سلع مفقودة غير متوفرة مسجلة فـ هاد الفترة" : "No unavailable missing item requests logged in this period"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto",
							children: isAr ? "ملي يسول شي زبون على سلعة وما يلقاهاش فـ الحانوت، سجلها بزر \"ودن الحانوت\" باش تطلع هنا أوتوماتيكياً مع اقتراح المورد ديالها." : "Log customer requests for out-of-stock items to generate your weekly Top 5 radar."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-shop-ear-modal")),
							className: "px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black inline-flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سجل أول طلب مفقود" : "Log First Missing Request" })]
						})
					]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "divide-y divide-slate-100 dark:divide-slate-800",
					children: top5UnavailableWeeklyReport.map((item, idx) => {
						const barWidthPct = Math.max(12, Math.round(item.periodCount / maxTop5Freq * 100));
						const catLabel = isAr ? item.classification.categoryLabelAr : item.classification.categoryLabelEn;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "py-4 first:pt-1 last:pb-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "lg:col-span-5 space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-baseline gap-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-base font-black font-mono tabular-nums text-amber-600 dark:text-amber-400",
											children: [
												"0",
												idx + 1,
												"."
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
											className: "text-sm sm:text-base font-black text-slate-900 dark:text-white",
											children: item.itemName
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: catLabel }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												"aria-hidden": "true",
												children: "·"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-semibold text-rose-600 dark:text-rose-400",
												children: item.currentStock === null ? isAr ? "غير مسجلة في المخزون" : "Not in catalog" : isAr ? "نفدت من المخزون (0)" : "Out of stock (0)"
											}),
											item.waitingCustomersCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												"aria-hidden": "true",
												children: "·"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `${item.waitingCustomersCount} زبون كيتسناها` : `${item.waitingCustomersCount} waiting` })] })
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "lg:col-span-3 space-y-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between text-xs font-mono tabular-nums",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-black text-slate-900 dark:text-white",
											children: [
												item.periodCount,
												" ",
												isAr ? "مرة طلب" : "requests"
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-slate-500 dark:text-slate-400",
											children: item.missedRevenue > 0 ? `${item.missedRevenue.toFixed(0)} ${currencySymbol}` : `~${item.estimatedMarginPct}% ${isAr ? "هامش" : "margin"}`
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-full bg-amber-500 dark:bg-amber-400 rounded-full transition-all duration-300",
											style: { width: `${barWidthPct}%` }
										})
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "lg:col-span-3 space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-3.5 h-3.5 shrink-0 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الموردون المفترضون المقترحون:" : "Suggested Suppliers:" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-bold text-slate-800 dark:text-slate-200 leading-snug",
										children: item.suggestedSuppliers.join(" · ")
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "lg:col-span-1 flex lg:justify-end",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => openQuickStockModal(item),
										className: "px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-black flex items-center gap-1 whitespace-nowrap transition-colors",
										title: isAr ? "توفير وإضافة للمخزون" : "Add to Inventory",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackagePlus, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "توريد" : "Stock" })]
									})
								})
							]
						}, item.normalizedName);
					})
				})]
			}),
			categoryBreakdown.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-center justify-between gap-2",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
						className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-4 h-4 text-slate-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "توزيع الطلبات المفقودة حسب التصنيف والمورد المفترض" : "Demand by Category & Assumed Wholesale Supplier" })]
					}) })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "overflow-x-auto",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
						className: "w-full text-start text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
							className: "border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-start font-bold",
									children: isAr ? "تصنيف السلع" : "Category"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-center font-bold",
									children: isAr ? "أصناف غير متوفرة" : "Unavailable Items"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-center font-bold",
									children: isAr ? "إجمالي تكرار الطلبات" : "Total Requests"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-start font-bold",
									children: isAr ? "المورد المقترح الرئيسي" : "Primary Assumed Supplier"
								})
							] })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
							className: "divide-y divide-slate-100 dark:divide-slate-800",
							children: categoryBreakdown.map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
								onClick: () => setSelectedCategoryKey((prev) => prev === cat.key ? "all" : cat.key),
								className: "hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 font-bold text-slate-900 dark:text-white",
										children: cat.label
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 text-center font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400",
										children: cat.unavailableItemsCount
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 text-center font-mono tabular-nums font-black text-amber-600 dark:text-amber-400",
										children: cat.totalRequests
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 font-semibold text-slate-700 dark:text-slate-300",
										children: cat.primarySupplier
									})
								]
							}, cat.key))
						})]
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col lg:flex-row lg:items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-base font-black text-slate-900 dark:text-white",
						children: isAr ? "سجل تحليل كافة السلع المفقودة والمطلوبة" : "Complete Missing Items Frequency Ledger"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setAvailabilityMode("unavailable_only"),
									className: `px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap transition-colors ${availabilityMode === "unavailable_only" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400"}`,
									children: isAr ? "غير المتوفرة فقط" : "Unavailable Only"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setAvailabilityMode("all_missing"),
									className: `px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap transition-colors ${availabilityMode === "all_missing" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400"}`,
									children: isAr ? "كل السلع المطلوبة" : "All Logged"
								})]
							}),
							selectedCategoryKey !== "all" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setSelectedCategoryKey("all"),
								className: "px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50",
								children: isAr ? "إلغاء فلتر التصنيف ×" : "Clear category ×"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative min-w-[200px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: searchQuery,
									onChange: (e) => setSearchQuery(e.target.value),
									placeholder: isAr ? "بحث باسم السلعة أو المورد..." : "Search item or supplier...",
									className: "w-full ps-8 pe-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
								})]
							})
						]
					})]
				}), filteredRows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "py-8 text-center text-xs text-slate-500 dark:text-slate-400",
					children: isAr ? "ما كاين حتى عنصر كيطابق هاد البحث أو التصفية." : "No matching missing items."
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "overflow-x-auto",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
						className: "w-full text-start text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
							className: "border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-start font-bold",
									children: "#"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-start font-bold",
									children: isAr ? "السلعة" : "Item"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-start font-bold",
									children: isAr ? "التصنيف" : "Category"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-center font-bold",
									children: isAr ? "حالة المخزون" : "Stock Status"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-center font-bold",
									children: isAr ? "التكرار" : "Freq."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-end font-bold",
									children: isAr ? "مبيعات ضائعة" : "Missed Rev."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-start font-bold",
									children: isAr ? "الموردون المفترضون" : "Assumed Suppliers"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-2.5 px-3 text-center font-bold",
									children: isAr ? "إجراء" : "Action"
								})
							] })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
							className: "divide-y divide-slate-100 dark:divide-slate-800",
							children: filteredRows.map((row, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
								className: "hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 font-mono tabular-nums text-slate-400",
										children: i + 1
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 font-bold text-slate-900 dark:text-white",
										children: row.itemName
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 text-slate-600 dark:text-slate-300",
										children: isAr ? row.classification.categoryLabelAr : row.classification.categoryLabelEn
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 text-center font-mono tabular-nums",
										children: row.isUnavailable ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold text-rose-600 dark:text-rose-400",
											children: row.currentStock === null ? isAr ? "غير متوفرة" : "Unlisted" : "0"
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold text-emerald-600 dark:text-emerald-400",
											children: row.currentStock
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
										className: "py-2.5 px-3 text-center font-mono tabular-nums font-black text-amber-600 dark:text-amber-400",
										children: [row.periodCount, "x"]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 text-end font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200",
										children: row.missedRevenue > 0 ? `${row.missedRevenue.toFixed(0)} ${currencySymbol}` : "-"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 text-slate-700 dark:text-slate-300",
										children: row.suggestedSuppliers.slice(0, 2).join(" · ")
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2.5 px-3 text-center",
										children: row.isUnavailable ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => openQuickStockModal(row),
											className: "px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جيبها للمخزون" : "Add Stock" })]
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[11px] font-semibold text-emerald-600 dark:text-emerald-400",
											children: isAr ? "متوفرة" : "In Stock"
										})
									})
								]
							}, row.normalizedName))
						})]
					})
				})]
			}),
			quickStockTarget && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSaveQuickProduct,
					className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-black text-sm text-slate-900 dark:text-white",
								children: isAr ? `توريد وإضافة: ${quickStockTarget.itemName}` : `Stock Item: ${quickStockTarget.itemName}`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
								children: quickStockTarget.suggestedSuppliers[0]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setQuickStockTarget(null),
								className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-3 gap-3 text-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? `ثمن البيع (${currencySymbol})` : "Sell Price"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									inputMode: "decimal",
									required: true,
									value: quickSellPrice,
									onChange: (e) => setQuickSellPrice(sanitizeDecimalInput(e.target.value)),
									className: "w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? `ثمن الجملة (${currencySymbol})` : "Cost Price"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									inputMode: "decimal",
									required: true,
									value: quickCostPrice,
									onChange: (e) => setQuickCostPrice(sanitizeDecimalInput(e.target.value)),
									className: "w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "الكمية" : "Stock Qty"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "1",
									min: "1",
									required: true,
									value: quickStockQty,
									onChange: (e) => setQuickStockQty(e.target.value),
									className: "w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white"
								})] })
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-end gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setQuickStockTarget(null),
								className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black",
								children: isAr ? "حفظ وزيد للمخزون" : "Save to Inventory"
							})]
						})
					]
				})
			})
		]
	});
};
export { MarketRadarView };
