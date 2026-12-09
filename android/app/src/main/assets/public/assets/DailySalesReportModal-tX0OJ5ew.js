import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { _ as ResponsiveContainer, c as Bar, d as CartesianGrid, h as Tooltip, i as BarChart, m as Cell, o as YAxis, p as Pie, r as PieChart, s as XAxis, y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { An as calculateOrderSalesMetrics, Dn as buildProductCostMap, Mt as getExpenseCategoryMeta, Pt as toLocalDateYMD, jn as calculateSalesReport, jt as getExpenseCategoryLabel, kn as calculateOrderItemBreakdowns, n as usePos } from "./PosContext-Bp79RfsZ.js";
import { S as generateAndDownloadDailySalesPdf } from "./index-CvydgY-j.js";
import { Cn as Download, Dn as CreditCard, Pn as Clock, Qn as Calendar, Yn as ChartPie, c as Wallet, mr as Award, r as X, rr as Building2, rt as Printer } from "./vendor-ui-cArkjv07.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/analytics/DailySalesReportModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var REPORT_CHART_COLORS = [
	"#059669",
	"#2563EB",
	"#D97706",
	"#7C3AED",
	"#0D9488",
	"#DB2777",
	"#64748B"
];
var DailySalesReportModal = ({ isOpen, onClose, defaultDate }) => {
	const { orders, expenses, products, categories, settings, activeBranch, currentShift, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const todayStr = (0, import_react.useMemo)(() => toLocalDateYMD(/* @__PURE__ */ new Date()), []);
	const [selectedDate, setSelectedDate] = (0, import_react.useState)(defaultDate || todayStr);
	const [chartMode, setChartMode] = (0, import_react.useState)("periods");
	const dayOrders = (0, import_react.useMemo)(() => {
		return orders.filter((o) => {
			if (o.status === "refunded") return false;
			return toLocalDateYMD(o.date) === selectedDate;
		});
	}, [orders, selectedDate]);
	const dayExpenses = (0, import_react.useMemo)(() => {
		return expenses.filter((exp) => toLocalDateYMD(exp.date) === selectedDate);
	}, [expenses, selectedDate]);
	const dayExpensesTotal = (0, import_react.useMemo)(() => dayExpenses.filter((e) => e.category !== "merchandise").reduce((sum, e) => sum + (Number(e.amount) || 0), 0), [dayExpenses]);
	const summary = (0, import_react.useMemo)(() => {
		const productCostMap = buildProductCostMap(products);
		const salesReport = calculateSalesReport(dayOrders, products);
		const revenue = salesReport.totalAmount;
		const cost = salesReport.totalCost;
		const profit = salesReport.totalProfit;
		let taxes = 0;
		let discounts = 0;
		const paymentMethods = {
			cash: {
				count: 0,
				total: 0
			},
			card: {
				count: 0,
				total: 0
			},
			apple_pay: {
				count: 0,
				total: 0
			},
			split: {
				count: 0,
				total: 0
			},
			credit: {
				count: 0,
				total: 0
			}
		};
		const productSalesMap = {};
		dayOrders.forEach((o) => {
			const orderMetrics = calculateOrderSalesMetrics(o, productCostMap);
			taxes += o.taxTotal || 0;
			discounts += o.discountTotal || 0;
			const pm = o.paymentMethod || "cash";
			if (!paymentMethods[pm]) paymentMethods[pm] = {
				count: 0,
				total: 0
			};
			paymentMethods[pm].count += 1;
			paymentMethods[pm].total += orderMetrics.amount;
			calculateOrderItemBreakdowns(o, productCostMap).forEach((b) => {
				const cleanName = (b.productName || "").trim();
				const itemKey = b.productId || (cleanName ? `custom:${cleanName.toLowerCase()}` : "");
				if (!itemKey || b.qty <= 0) return;
				if (!productSalesMap[itemKey]) productSalesMap[itemKey] = {
					name: cleanName || b.productId || (isAr ? "منتوج مخصص" : "Custom Item"),
					qty: 0,
					revenue: 0,
					profit: 0
				};
				productSalesMap[itemKey].qty += b.qty;
				productSalesMap[itemKey].revenue += b.sales;
				productSalesMap[itemKey].profit += b.profit;
			});
		});
		const topProducts = Object.values(productSalesMap).sort((a, b) => b.qty - a.qty).slice(0, 8);
		const periods = [
			{
				key: "morning",
				label: isAr ? "الصباح" : "Morning",
				timeRange: "06-12",
				sales: 0,
				profit: 0,
				count: 0
			},
			{
				key: "noon",
				label: isAr ? "الظهر" : "Midday",
				timeRange: "12-16",
				sales: 0,
				profit: 0,
				count: 0
			},
			{
				key: "afternoon",
				label: isAr ? "العصر" : "Afternoon",
				timeRange: "16-20",
				sales: 0,
				profit: 0,
				count: 0
			},
			{
				key: "evening",
				label: isAr ? "المساء" : "Evening",
				timeRange: "20-06",
				sales: 0,
				profit: 0,
				count: 0
			}
		];
		const productCatMap = /* @__PURE__ */ new Map();
		products.forEach((p) => productCatMap.set(p.id, p.categoryId));
		const catNameMap = /* @__PURE__ */ new Map();
		categories.forEach((c) => catNameMap.set(c.id, isAr ? c.name : c.nameEn || c.name));
		const categoryTotals = /* @__PURE__ */ new Map();
		dayOrders.forEach((o) => {
			const orderMetrics = calculateOrderSalesMetrics(o, productCostMap);
			const dt = new Date(o.date);
			const hr = Number.isNaN(dt.getTime()) ? 12 : dt.getHours();
			const idx = hr >= 6 && hr < 12 ? 0 : hr >= 12 && hr < 16 ? 1 : hr >= 16 && hr < 20 ? 2 : 3;
			periods[idx].sales += orderMetrics.amount;
			periods[idx].profit += orderMetrics.profit;
			periods[idx].count += 1;
			calculateOrderItemBreakdowns(o, productCostMap).forEach((b) => {
				if (b.qty <= 0) return;
				const catId = productCatMap.get(b.productId) || "other";
				const catName = catNameMap.get(catId) || (isAr ? "منتجات متنوعة" : "Other");
				const cur = categoryTotals.get(catId) || {
					name: catName,
					sales: 0,
					qty: 0
				};
				cur.sales += b.sales;
				cur.qty += b.qty;
				categoryTotals.set(catId, cur);
			});
		});
		const periodBuckets = periods.map((p) => ({
			...p,
			sales: Number(p.sales.toFixed(2)),
			profit: Number(p.profit.toFixed(2))
		}));
		const categoryBuckets = Array.from(categoryTotals.values()).sort((a, b) => b.sales - a.sales).map((c, idx) => ({
			...c,
			sales: Number(c.sales.toFixed(2)),
			sharePct: revenue > 0 ? Number((c.sales / revenue * 100).toFixed(1)) : 0,
			color: REPORT_CHART_COLORS[idx % REPORT_CHART_COLORS.length]
		}));
		const aov = salesReport.totalInvoices > 0 ? revenue / salesReport.totalInvoices : 0;
		const margin = salesReport.profitRatio;
		return {
			revenue: Number(revenue.toFixed(2)),
			cost: Number(cost.toFixed(2)),
			profit: Number(profit.toFixed(2)),
			taxes: Number(taxes.toFixed(2)),
			discounts: Number(discounts.toFixed(2)),
			ordersCount: salesReport.totalInvoices,
			totalQty: salesReport.totalItems,
			aov: Number(aov.toFixed(2)),
			margin: Number(margin.toFixed(1)),
			paymentMethods,
			topProducts,
			periodBuckets,
			categoryBuckets
		};
	}, [
		dayOrders,
		products,
		categories,
		isAr
	]);
	if (!isOpen) return null;
	const handlePrint = () => {
		window.print();
	};
	const handleDownloadPdf = () => {
		generateAndDownloadDailySalesPdf({
			orders,
			expenses,
			products,
			settings,
			activeBranch,
			cashierName: currentShift?.cashierName,
			currencySymbol,
			language,
			reportDate: selectedDate
		});
	};
	const paymentMethodLabels = {
		cash: isAr ? "نقد (كاش)" : "Espèces",
		card: isAr ? "بطاقة بنكية" : "Carte Bancaire",
		apple_pay: isAr ? "آبل باي / بدون تلامس" : "Apple Pay",
		split: isAr ? "دفع مجزأ" : "Paiement Fractionné",
		credit: isAr ? "بيع بالكريدي (دفتر الكريدي)" : "Vente à Crédit (Carnet)"
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "no-print flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-extrabold text-sm text-slate-900 dark:text-white",
							children: isAr ? "تقرير ملخص المبيعات اليومي" : "Daily Sales Summary Report"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-slate-400",
							children: isAr ? "جاهز للطباعة والتصدير الورقي" : "Ready to print and export"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleDownloadPdf,
								className: "px-3.5 py-2 text-xs font-bold rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white transition-colors flex items-center gap-1.5 shadow-sm active:scale-95",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحميل PDF" : "Download PDF" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handlePrint,
								className: "px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1.5 shadow-sm active:scale-95",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طباعة التقرير الآن" : "Print Report" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: onClose,
								className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "no-print px-6 py-3 border-b border-slate-100 dark:border-slate-800/60 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 text-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-4 h-4 text-emerald-600" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-bold text-slate-700 dark:text-slate-300",
								children: isAr ? "تاريخ التقرير:" : "Report Date:"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "date",
								value: selectedDate,
								onChange: (e) => setSelectedDate(e.target.value),
								className: "px-2.5 py-1 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setSelectedDate(todayStr),
							className: `px-2.5 py-1 text-xs font-bold rounded-lg border transition-colors ${selectedDate === todayStr ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-700 dark:text-emerald-300" : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"}`,
							children: isAr ? "اليوم" : "Today"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								const y = /* @__PURE__ */ new Date();
								y.setDate(y.getDate() - 1);
								setSelectedDate(toLocalDateYMD(y));
							},
							className: "px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50",
							children: isAr ? "أمس" : "Yesterday"
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex-1 overflow-y-auto p-6 space-y-6 print:p-0 print:m-0 print:overflow-visible",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						id: "daily-sales-report-printable",
						className: "bg-white text-slate-900 p-6 rounded-2xl border border-slate-200 shadow-xs print:border-none print:shadow-none print:p-0 space-y-6 select-text",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "border-b-2 border-slate-900 pb-4 flex items-start justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
										className: "text-xl font-black tracking-tight text-slate-950",
										children: settings.storeName || "بقالة صفرو للمواد الغذائية"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 text-xs text-slate-600 mt-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "w-3.5 h-3.5" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												activeBranch.name,
												" (",
												activeBranch.code,
												")"
											] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: activeBranch.city })
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-500 mt-0.5",
										children: [
											settings.address,
											" · ",
											settings.phone
										]
									})
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "inline-block px-3 py-1 rounded-md bg-slate-900 text-white text-xs font-mono font-bold uppercase",
											children: isAr ? "تقرير المبيعات اليومي" : "Daily Sales Summary"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-bold text-slate-900 mt-1 font-mono",
											children: selectedDate
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[10px] text-slate-500 mt-0.5 font-mono",
											children: [
												isAr ? "استخرج بتاريخ:" : "Generated:",
												" ",
												(/* @__PURE__ */ new Date()).toLocaleTimeString([], {
													hour: "2-digit",
													minute: "2-digit"
												})
											]
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
									className: "text-xs font-black uppercase text-slate-500 mb-2",
									children: isAr ? "1. مؤشرات الأداء الإجمالية لليوم" : "1. Key Daily Figures"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 rounded-xl border border-slate-200 bg-slate-50",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] font-bold text-slate-500 uppercase",
													children: isAr ? "إجمالي المبيعات" : "Gross Sales"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-lg font-black font-mono text-emerald-700 mt-0.5",
													children: [
														summary.revenue.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] font-semibold text-slate-500 font-mono",
													children: [
														isAr ? "تكلفة المبيعات فقط:" : "Sales Cost:",
														" ",
														summary.cost.toFixed(2)
													]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 rounded-xl border border-slate-200 bg-slate-50",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] font-bold text-slate-500 uppercase",
													children: isAr ? "ربح البيع (قبل المصاريف)" : "Gross Profit"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-lg font-black font-mono text-slate-900 mt-0.5",
													children: [
														summary.profit >= 0 ? "+" : "",
														summary.profit.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] font-bold text-emerald-600",
													children: [
														summary.margin.toFixed(1),
														"% ",
														isAr ? "نسبة الربح" : "margin"
													]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 rounded-xl border border-slate-200 bg-slate-50",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] font-bold text-slate-500 uppercase",
													children: isAr ? "الفواتير والكمية" : "Invoices & Sold Qty"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-lg font-black font-mono text-slate-900 mt-0.5",
													children: [
														summary.ordersCount,
														" ",
														isAr ? "فاتورة" : "orders"
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] font-semibold text-slate-500 font-mono",
													children: [
														isAr ? "الكمية المباعة:" : "Sold Qty:",
														" ",
														summary.totalQty
													]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 rounded-xl border border-slate-200 bg-slate-50",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-slate-500 uppercase",
												children: isAr ? "متوسط السلة" : "Avg Basket"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-lg font-black font-mono text-slate-900 mt-0.5",
												children: [
													summary.aov.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-xl border border-amber-200 bg-amber-50/70",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] font-bold text-amber-800 uppercase",
											children: isAr ? "مصاريف اليوم" : "Daily Expenses"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-base font-black font-mono text-rose-700 mt-0.5",
											children: [
												"-",
												dayExpensesTotal.toFixed(2),
												" ",
												currencySymbol,
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-[11px] font-sans text-amber-800 ms-2",
													children: [
														"(",
														dayExpenses.length,
														" ",
														isAr ? "بند" : "items",
														")"
													]
												})
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `p-3 rounded-xl border ${summary.profit - dayExpensesTotal >= 0 ? "border-emerald-300 bg-emerald-50/80" : "border-rose-300 bg-rose-50/80"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] font-bold text-slate-700 uppercase",
											children: isAr ? "إجمالي الربح الصافي بعد خصم المصاريف" : "Net Profit After Expenses"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `text-base font-black font-mono mt-0.5 ${summary.profit - dayExpensesTotal >= 0 ? "text-emerald-700" : "text-rose-700"}`,
											children: [
												summary.profit - dayExpensesTotal >= 0 ? "+" : "",
												(summary.profit - dayExpensesTotal).toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								})
							] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
										className: "text-xs font-black uppercase text-slate-700",
										children: isAr ? "توزيع المبيعات حسب فترات اليوم وفئات المنتجات" : "Sales Distribution by Period & Category"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "no-print flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-lg text-[11px] font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setChartMode("periods"),
											className: `flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${chartMode === "periods" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فترات اليوم" : "Periods" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setChartMode("categories"),
											className: `flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${chartMode === "categories" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartPie, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فئات المنتجات" : "Categories" })]
										})]
									})]
								}), summary.ordersCount === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "py-8 text-center text-xs text-slate-400",
									children: isAr ? "لا توجد مبيعات في هذا التاريخ لعرض الرسم البياني" : "No sales data for this date"
								}) : chartMode === "periods" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-full h-52 min-w-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
										width: "100%",
										height: "100%",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
											data: summary.periodBuckets,
											margin: {
												top: 8,
												right: 8,
												left: 0,
												bottom: 0
											},
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
													strokeDasharray: "3 3",
													stroke: "#e2e8f0",
													vertical: false
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
													dataKey: "label",
													tick: {
														fontSize: 11,
														fill: "#334155",
														fontWeight: 700
													},
													tickLine: false
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
													tick: {
														fontSize: 10,
														fill: "#64748b"
													},
													tickLine: false,
													axisLine: false,
													width: 48
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { formatter: (val) => [`${Number(val).toFixed(2)} ${currencySymbol}`, isAr ? "المبلغ" : "Amount"] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
													dataKey: "sales",
													name: isAr ? "المبيعات" : "Sales",
													fill: "#059669",
													radius: [
														6,
														6,
														0,
														0
													],
													maxBarSize: 38
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
													dataKey: "profit",
													name: isAr ? "ربح البيع" : "Profit",
													fill: "#2563EB",
													radius: [
														6,
														6,
														0,
														0
													],
													maxBarSize: 38
												})
											]
										})
									})
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-12 gap-3 items-center",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "sm:col-span-5 h-44 min-w-0",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
											width: "100%",
											height: "100%",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(PieChart, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pie, {
												data: summary.categoryBuckets,
												dataKey: "sales",
												nameKey: "name",
												cx: "50%",
												cy: "50%",
												innerRadius: 38,
												outerRadius: 68,
												paddingAngle: 2,
												children: summary.categoryBuckets.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, { fill: entry.color }, entry.name))
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { formatter: (val) => [`${Number(val).toFixed(2)} ${currencySymbol}`, isAr ? "المبيعات" : "Sales"] })] })
										})
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "sm:col-span-7 space-y-1.5 text-xs",
										children: summary.categoryBuckets.map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2 py-1 border-b border-slate-200/70 last:border-none",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2 min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "w-2.5 h-2.5 rounded-xs shrink-0",
													style: { backgroundColor: cat.color }
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-bold text-slate-800 truncate",
													children: cat.name
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "font-mono tabular-nums text-slate-700 shrink-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-bold",
													children: [
														cat.sales.toFixed(2),
														" ",
														currencySymbol
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-slate-400 ms-1.5",
													children: [
														"(",
														cat.sharePct,
														"%)"
													]
												})]
											})]
										}, cat.name))
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
								className: "text-xs font-black uppercase text-slate-500 mb-2 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-3.5 h-3.5 text-slate-700" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "2. تفصيل المبيعات حسب طرق الدفع (Payment Breakdown)" : "2. Payment Methods Breakdown" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full text-xs text-left rtl:text-right border border-slate-200 rounded-lg overflow-hidden",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
									className: "bg-slate-100 text-slate-700 font-bold border-b border-slate-200",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5",
											children: isAr ? "طريقة الدفع" : "Method"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 text-center",
											children: isAr ? "العمليات" : "Count"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 text-end",
											children: isAr ? "المبلغ الإجمالي" : "Total Amount"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 text-end",
											children: isAr ? "النسبة" : "Share"
										})
									] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", {
									className: "divide-y divide-slate-100",
									children: [Object.entries(summary.paymentMethods).map(([k, val]) => {
										const pct = summary.revenue > 0 ? (val.total / summary.revenue * 100).toFixed(1) : "0";
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "hover:bg-slate-50/50",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "p-2.5 font-bold text-slate-900",
													children: paymentMethodLabels[k] || k
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "p-2.5 text-center font-mono font-semibold text-slate-600",
													children: val.count
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "p-2.5 text-end font-mono font-bold text-slate-900",
													children: [
														val.total.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "p-2.5 text-end font-mono text-slate-500",
													children: [pct, "%"]
												})
											]
										}, k);
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "bg-slate-50 font-black border-t-2 border-slate-300",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "p-2.5",
												children: isAr ? "المجموع النهائي" : "Total"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "p-2.5 text-center font-mono",
												children: summary.ordersCount
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "p-2.5 text-end font-mono text-emerald-700",
												children: [
													summary.revenue.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "p-2.5 text-end font-mono",
												children: "100%"
											})
										]
									})]
								})]
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
								className: "text-xs font-black uppercase text-slate-500 mb-2 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Award, { className: "w-3.5 h-3.5 text-amber-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "3. قائمة المنتجات الأكثر مبيعاً خلال اليوم (Top Selling Items)" : "3. Top Selling Products" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full text-xs text-left rtl:text-right border border-slate-200 rounded-lg overflow-hidden",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
									className: "bg-slate-100 text-slate-700 font-bold border-b border-slate-200",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 w-10 text-center",
											children: "#"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5",
											children: isAr ? "اسم المنتج" : "Product"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 text-center",
											children: isAr ? "الكمية المباعة" : "Qty"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 text-end",
											children: isAr ? "إجمالي المبيعات" : "Sales Revenue"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 text-end",
											children: isAr ? "الربح المحقق" : "Profit"
										})
									] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
									className: "divide-y divide-slate-100",
									children: summary.topProducts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										colSpan: 5,
										className: "p-4 text-center text-slate-400",
										children: isAr ? "لا توجد مبيعات مسجلة في هذا اليوم" : "No sales on this day"
									}) }) : summary.topProducts.map((p, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "hover:bg-slate-50/50",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "p-2.5 text-center font-bold text-slate-400",
												children: idx + 1
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "p-2.5 font-bold text-slate-900",
												children: p.name
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "p-2.5 text-center font-mono font-bold text-slate-700",
												children: p.qty
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "p-2.5 text-end font-mono font-bold text-slate-900",
												children: [
													p.revenue.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "p-2.5 text-end font-mono text-emerald-600 font-bold",
												children: [
													"+",
													p.profit.toFixed(2),
													" ",
													currencySymbol
												]
											})
										]
									}, idx))
								})]
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
								className: "text-xs font-black uppercase text-slate-500 mb-2 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-3.5 h-3.5 text-amber-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "4. جدول المصاريف المسجلة في هذا اليوم" : "4. Daily Expenses Table" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full text-xs text-left rtl:text-right border border-slate-200 rounded-lg overflow-hidden",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
									className: "bg-amber-50 text-amber-900 font-bold border-b border-amber-200",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 w-10 text-center",
											children: "#"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5",
											children: isAr ? "اسم المصروف" : "Expense"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 text-center",
											children: isAr ? "التصنيف" : "Category"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5",
											children: isAr ? "ملاحظات" : "Notes"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "p-2.5 text-end",
											children: isAr ? "المبلغ" : "Amount"
										})
									] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", {
									className: "divide-y divide-slate-100",
									children: [
										dayExpenses.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											colSpan: 5,
											className: "p-4 text-center text-slate-400",
											children: isAr ? "لا توجد مصاريف مسجلة في هذا اليوم" : "No expenses recorded on this day"
										}) }) : dayExpenses.map((exp, idx) => {
											const meta = getExpenseCategoryMeta(exp.category);
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
												className: "hover:bg-slate-50/50",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 text-center font-bold text-slate-400",
														children: idx + 1
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 font-bold text-slate-900",
														children: exp.name
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 text-center",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: `inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${meta.badgeClass}`,
															children: getExpenseCategoryLabel(exp.category, language)
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 text-slate-500",
														children: exp.notes || "—"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "p-2.5 text-end font-mono font-bold text-rose-700",
														children: [
															"-",
															Number(exp.amount || 0).toFixed(2),
															" ",
															currencySymbol
														]
													})
												]
											}, exp.id);
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "bg-slate-50 font-black border-t-2 border-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												colSpan: 4,
												className: "p-2.5 text-slate-900",
												children: isAr ? "إجمالي المصاريف لليوم" : "Total Daily Expenses"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "p-2.5 text-end font-mono text-rose-700",
												children: [
													"-",
													dayExpensesTotal.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "bg-emerald-50/90 font-black border-t border-emerald-200",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												colSpan: 4,
												className: "p-2.5 text-emerald-900",
												children: isAr ? "صافي الربح = إجمالي الأرباح - إجمالي المصاريف" : "Net Profit = Gross Profit - Total Expenses"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: `p-2.5 text-end font-mono ${summary.profit - dayExpensesTotal >= 0 ? "text-emerald-700" : "text-rose-700"}`,
												children: [
													summary.profit - dayExpensesTotal >= 0 ? "+" : "",
													(summary.profit - dayExpensesTotal).toFixed(2),
													" ",
													currencySymbol
												]
											})]
										})
									]
								})]
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "pt-4 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-slate-400 uppercase font-bold",
										children: isAr ? "مسؤول الصندوق / الكاشير:" : "Cashier Name:"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-bold text-slate-900 mt-1",
										children: currentShift.cashierName || "كاشير الفرع"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-10 mt-2 border-b border-dashed border-slate-300 flex items-end text-[10px] text-slate-400 pb-1",
										children: isAr ? "توقيع الكاشير:" : "Cashier Signature:"
									})
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-slate-400 uppercase font-bold",
										children: isAr ? "مدير الفرع / المسؤول:" : "Branch Manager:"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-bold text-slate-900 mt-1",
										children: activeBranch.managerName
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-10 mt-2 border-b border-dashed border-slate-300 flex items-end text-[10px] text-slate-400 pb-1",
										children: isAr ? "تأكيد وختم الإدارة:" : "Manager Seal & Approval:"
									})
								] })]
							})
						]
					})
				})
			]
		})
	});
};
export { DailySalesReportModal as t };
