import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { _ as ResponsiveContainer, a as LineChart, c as Bar, d as CartesianGrid, f as ReferenceLine, g as Legend, h as Tooltip, i as BarChart, l as Area, m as Cell, n as AreaChart, o as YAxis, s as XAxis, t as ComposedChart, u as Line, y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { An as calculateInventoryReport, At as computeExpenseMetrics, Mn as calculateOrderSalesMetrics, Mt as getExpenseCategoryMeta, Nn as calculateSalesReport, Nt as getLocalTodayYMD, Pt as toLocalDateYMD, jn as calculateOrderItemBreakdowns, jt as getExpenseCategoryLabel, kn as buildProductCostMap, kt as EXPENSE_CATEGORIES, n as usePos } from "./PosContext-Dmm9MgFt.js";
import { t as getT } from "./translations-jEJC4bAN.js";
import { t as DailySalesReportModal } from "./DailySalesReportModal-pR0tlK-4.js";
import { $n as ChartColumn, An as Copy, C as TrendingDown, Gn as CircleCheck, Gt as Landmark, Ln as Clock, Mn as Coins, N as Sparkles, Or as ArrowDownRight, R as ShoppingBag, S as TrendingUp, T as Target, Tn as Download, U as Settings, Wn as CircleMinus, Y as Scale, Zn as Check, _n as FileDown, _r as Award, ar as Calculator, c as Wallet, dr as BookOpen, fn as Flame, ht as Package, it as Printer, jn as Compass, kn as CreditCard, nr as CalendarRange, on as GitCompareArrows, qn as CircleAlert, qt as Info, r as X, rr as CalendarDays, tr as Calendar, wn as Ear, wt as Minus, x as TriangleAlert, yr as ArrowUpRight } from "./vendor-ui-BYzNiyuv.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
import { r as getMarketModeMeta, t as DEFAULT_DAILY_FIXED_EXPENSES } from "./bourseEngine-DtZPhDZy.js";
import { t as buildWeeklyTrendSummary } from "./weeklyTrendEngine-xLU4NRYl.js";
import { C as generateAndDownloadDailySalesPdf } from "./index-BVQnimW_.js";
import { f as exportShopEarWholesalePdf } from "./exportReports-C1dpDT-H.js";
// src/components/analytics/ZakatCalculatorSection.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ZakatCalculatorSection = () => {
	const { settings, updateSettings, zakatSummary, setCurrentTab, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const { goldPricePerGram, nisabValue, valuationBasis, includeReceivables, selectedInventoryValue, receivablesTotal, cashOnHand, payableDebts, zakatableBase, hasReachedNisab, excessOverNisab, remainingToNisab, nisabProgressPct, zakatDue, monthlyReserve } = zakatSummary;
	const fmt = (val) => val.toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		id: "zakat-calculator-section",
		className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-amber-200/90 dark:border-amber-900/60 shadow-xs space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scale, { className: "w-6 h-6" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 flex-wrap",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-black text-base text-slate-900 dark:text-white",
							children: isAr ? "زكاة التجارة والحساب الآلي عند تجاوز النصاب (85g ذهب)" : "Automatic Trade Zakat Calculator (85g Gold Nisab)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800",
							children: isAr ? "حساب آلي · 2.5%" : "Auto 2.5%"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
						children: isAr ? "يحسب النظام تلقائياً الوعاء الزكوي (المخزون + كناش الكريدي + السيولة − ديون الموردين) ويستخرج الزكاة الواجبة فوراً عند تجاوز نصاب 85 جرام ذهب" : "Automatically calculates net zakatable trade base and outputs 2.5% Zakat due as soon as the 85g gold Nisab is exceeded"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => setCurrentTab("settings"),
					className: "px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحديث سعر الذهب من الإعدادات" : "Update Gold Price in Settings" })]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-5 flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Coins, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-amber-900 dark:text-amber-300",
								children: isAr ? "النصاب الشرعي المعتمد (85 جرام ذهب عيار 24):" : "Nisab Threshold (85g Pure Gold):"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-lg font-black text-amber-700 dark:text-amber-400 font-mono tabular-nums mt-0.5",
								children: [
									fmt(nisabValue),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[10px] text-amber-700/80 dark:text-amber-400/80 font-mono",
								children: [
									"85g × ",
									goldPricePerGram.toFixed(2),
									" ",
									currencySymbol,
									"/g"
								]
							})
						] })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1",
							children: isAr ? `سعر جرام الذهب (${currencySymbol}/جم):` : `Gold Price (${currencySymbol}/g):`
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							step: "any",
							min: "0",
							value: goldPricePerGram === 0 ? "" : goldPricePerGram,
							placeholder: "750",
							onChange: (e) => {
								const val = e.target.value === "" ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
								updateSettings({ goldPricePerGram: val });
							},
							className: "w-full px-3 py-1.5 text-sm font-mono font-black bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-800 rounded-xl text-slate-900 dark:text-white tabular-nums focus:border-amber-500"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-4 space-y-1.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-700 dark:text-slate-300",
									children: isAr ? "نسبة بلوغ النصاب:" : "Nisab Progress:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: `font-mono font-black ${hasReachedNisab ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`,
									children: [nisabProgressPct, "%"]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-full h-2.5 bg-white dark:bg-slate-800 rounded-full overflow-hidden border border-amber-200 dark:border-amber-900",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `h-full transition-all duration-500 rounded-full ${hasReachedNisab ? "bg-emerald-500" : "bg-amber-500"}`,
									style: { width: `${nisabProgressPct}%` }
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] font-bold",
								children: hasReachedNisab ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-emerald-700 dark:text-emerald-400",
									children: isAr ? `✅ تم تجاوز النصاب بمقدار +${fmt(excessOverNisab)} ${currencySymbol}` : `✅ Exceeded Nisab by +${fmt(excessOverNisab)} ${currencySymbol}`
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-500 dark:text-slate-400",
									children: isAr ? `متبقي لبلوغ النصاب: ${fmt(remainingToNisab)} ${currencySymbol}` : `${fmt(remainingToNisab)} ${currencySymbol} remaining to Nisab`
								})
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center justify-between",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "عروض التجارة (المخزون)" : "Trade Inventory" })]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums",
								children: [
									fmt(selectedInventoryValue),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => updateSettings({ zakatValuationBasis: "cost" }),
									className: `flex-1 py-1 rounded-md transition-colors ${valuationBasis === "cost" ? "bg-emerald-600 text-white" : "text-slate-500 hover:text-slate-900 dark:hover:text-white"}`,
									children: isAr ? "سعر التكلفة" : "Cost"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => updateSettings({ zakatValuationBasis: "retail" }),
									className: `flex-1 py-1 rounded-md transition-colors ${valuationBasis === "retail" ? "bg-emerald-600 text-white" : "text-slate-500 hover:text-slate-900 dark:hover:text-white"}`,
									children: isAr ? "سعر البيع" : "Retail"
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center justify-between",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-3.5 h-3.5 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ديون الزبناء (كناش الكريدي)" : "Receivables (Credit)" })]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums",
								children: [
									fmt(includeReceivables ? receivablesTotal : 0),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 cursor-pointer",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: includeReceivables,
									onChange: (e) => updateSettings({ zakatIncludeReceivables: e.target.checked }),
									className: "w-3.5 h-3.5 text-emerald-600 rounded"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "احتساب الكريدي المرجو سداده" : "Include collectible credit" })]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center justify-between",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-3.5 h-3.5 text-blue-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "السيولة النقدية التجارية" : "Business Cash" })]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								step: "any",
								min: "0",
								value: cashOnHand === 0 ? "" : cashOnHand,
								placeholder: "0.00",
								onChange: (e) => {
									const val = e.target.value === "" ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
									updateSettings({ zakatCashOnHand: val });
								},
								className: "w-full px-2.5 py-1 text-base font-mono font-black bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white tabular-nums"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] text-slate-400",
								children: isAr ? "النقد بالصندوق والرصيد البنكي للتجارة" : "Cash in drawer & business bank"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center justify-between",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleMinus, { className: "w-3.5 h-3.5 text-rose-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "خصم ديون الموردين (-)" : "Deductible Debts (-)" })]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								step: "any",
								min: "0",
								value: payableDebts === 0 ? "" : payableDebts,
								placeholder: "0.00",
								onChange: (e) => {
									const val = e.target.value === "" ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
									updateSettings({ zakatPayableDebts: val });
								},
								className: "w-full px-2.5 py-1 text-base font-mono font-black bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-xl text-rose-600 dark:text-rose-400 tabular-nums"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] text-slate-400",
								children: isAr ? "الالتزامات والديون الحالة عليك للمزودين" : "Current liabilities to suppliers"
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `p-5 rounded-2xl border space-y-4 ${hasReachedNisab ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800" : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700"}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col md:flex-row md:items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [hasReachedNisab ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-5 h-5 text-emerald-600 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-5 h-5 text-amber-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-sm font-black text-slate-900 dark:text-white",
								children: hasReachedNisab ? isAr ? "تم تجاوز النصاب (85 جم ذهب) — تم حساب الزكاة آلياً (2.5%)" : "Nisab Exceeded (85g Gold) — Zakat Automatically Calculated (2.5%)" : isAr ? "الوعاء الزكوي لم يبلغ نصاب 85 جم ذهب بعد (لا زكاة واجبة حالياً)" : "Zakatable Base Below 85g Gold Nisab (0.00 Zakat Due)"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-2.5 font-medium",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									isAr ? "الوعاء الزكوي الصافي:" : "Net Zakatable Base:",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
										className: "font-mono text-slate-900 dark:text-white",
										children: [
											fmt(zakatableBase),
											" ",
											currencySymbol
										]
									})
								] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									isAr ? "النصاب (85 جم ذهب):" : "Nisab (85g Gold):",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
										className: "font-mono text-amber-700 dark:text-amber-400",
										children: [
											fmt(nisabValue),
											" ",
											currencySymbol
										]
									})
								] }),
								hasReachedNisab && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-bold",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-3.5 h-3.5" }),
										isAr ? "الفائض عن النصاب:" : "Excess over Nisab:",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												"+",
												fmt(excessOverNisab),
												" ",
												currencySymbol
											]
										})
									]
								})] })
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center gap-4 shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-end",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
									children: isAr ? "مقدار الزكاة المحسوب آلياً (2.5%)" : "Auto-Calculated Zakat Due (2.5%)"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `text-2xl sm:text-3xl font-black font-mono tabular-nums ${hasReachedNisab ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}`,
									children: [
										fmt(zakatDue),
										" ",
										currencySymbol
									]
								}),
								hasReachedNisab && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[10px] font-bold text-emerald-700 dark:text-emerald-300",
									children: isAr ? `ما يعادل ادخار ${fmt(monthlyReserve)} ${currencySymbol} شهرياً` : `≈ ${fmt(monthlyReserve)} ${currencySymbol} / month`
								})
							]
						})
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-sans font-bold",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, { className: "w-3.5 h-3.5 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المعادلة الآلية المباشرة:" : "Live Auto Formula:" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-slate-800 dark:text-slate-200 font-bold tabular-nums",
						dir: "ltr",
						children: hasReachedNisab ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
							fmt(zakatableBase),
							" × 2.5% =",
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-emerald-700 dark:text-emerald-400 font-black",
								children: [
									fmt(zakatDue),
									" ",
									currencySymbol
								]
							})
						] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-slate-500",
							children: [
								fmt(zakatableBase),
								" < ",
								fmt(nisabValue),
								" ",
								currencySymbol,
								" ⇒ 0.00 ",
								currencySymbol
							]
						})
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Info, { className: "w-4 h-4 text-amber-500 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "قاعدة حساب زكاة عروض التجارة: (قيمة البضاعة الحالية + السيولة النقدية + ديون الكريدي المرجو تحصيلها - ديون الموردين الحالة) × 2.5% عند بلوغ وتجاوز نصاب 85 جراماً من الذهب الخالص وحولان الحول القمري." : "Trade Zakat Formula: (Inventory Value + Cash + Collectible Receivables - Current Payables) × 2.5% upon reaching/exceeding 85g gold Nisab and completing one lunar year (Hawl)." })]
			})
		]
	});
};
// src/components/analytics/PeriodProfitTargetPanel.tsx
function getOrderLocalYMD(dateIso) {
	if (!dateIso) return "";
	const d = new Date(dateIso);
	if (Number.isNaN(d.getTime())) return dateIso.slice(0, 10);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
var PeriodProfitTargetPanel = ({ orders, expenses, products, cpuRecords, zakatSummary, monthlyProfitTarget, subscriptionsSalesPct = 3, dailyFixedExpenses, marketMode = "normal", onUpdateMonthlyTarget, currencySymbol, language, isDark }) => {
	const isAr = language === "ar";
	const [periodTab, setPeriodTab] = (0, import_react.useState)("daily");
	const [targetInputStr, setTargetInputStr] = (0, import_react.useState)(String(monthlyProfitTarget ?? 6e3));
	import_react.useEffect(() => {
		setTargetInputStr(String(monthlyProfitTarget ?? 6e3));
	}, [monthlyProfitTarget]);
	const todayYMD = getLocalTodayYMD();
	const monthPrefix = todayYMD.slice(0, 7);
	const yearPrefix = todayYMD.slice(0, 4);
	const productCostMap = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		products.forEach((p) => map.set(p.id, Number(p.costPrice) || 0));
		return map;
	}, [products]);
	const completedOrders = (0, import_react.useMemo)(() => orders.filter((o) => o.status !== "refunded"), [orders]);
	const costShockFactor = getMarketModeMeta(marketMode).costShockFactor;
	const getOrderNetSales = (o) => {
		const raw = Number(o.grandTotal) || 0;
		const refunded = o.status === "partially_refunded" ? Math.max(0, Number(o.refundedAmount) || 0) : 0;
		return Math.max(0, raw - refunded);
	};
	const computeOrderRealCost = (o) => {
		return calculateOrderSalesMetrics(o, productCostMap).cost * costShockFactor;
	};
	const baselineMarginRatio = (0, import_react.useMemo)(() => {
		let allSales = 0;
		let allCost = 0;
		completedOrders.forEach((o) => {
			allSales += getOrderNetSales(o);
			allCost += computeOrderRealCost(o);
		});
		if (allSales > 0 && allSales > allCost) return (allSales - allCost) / allSales;
		let catMarginSum = 0;
		let catCount = 0;
		products.forEach((p) => {
			const adjCost = (Number(p.costPrice) || 0) * costShockFactor;
			if (p.price > 0 && p.price > adjCost) {
				catMarginSum += (p.price - adjCost) / p.price;
				catCount++;
			}
		});
		if (catCount > 0) return catMarginSum / catCount;
		return .25;
	}, [
		completedOrders,
		products,
		productCostMap,
		costShockFactor
	]);
	const fixedDailyTotal = Math.max(0, Number(dailyFixedExpenses?.rentPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.rentPerDay) || 0) + Math.max(0, Number(dailyFixedExpenses?.electricityPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.electricityPerDay) || 0) + Math.max(0, Number(dailyFixedExpenses?.internetPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.internetPerDay) || 0) + Math.max(0, Number(dailyFixedExpenses?.transportPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.transportPerDay) || 0) + Math.max(0, Number(dailyFixedExpenses?.otherPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.otherPerDay) || 0);
	const expenseMetrics = (0, import_react.useMemo)(() => computeExpenseMetrics(expenses), [expenses]);
	const monthlyExpenses = fixedDailyTotal * 30 + expenseMetrics.operatingMonthTotal;
	const dailyExpenses = fixedDailyTotal + expenseMetrics.operatingTodayTotal + (expenseMetrics.operatingMonthTotal - expenseMetrics.operatingTodayTotal) / 30;
	const yearlyExpenses = fixedDailyTotal * 365 + expenseMetrics.operatingMonthTotal * 12;
	const monthlySubscriptions = (0, import_react.useMemo)(() => {
		if (!cpuRecords || cpuRecords.length === 0) return {
			monthlyCpu: 0,
			monthlyAmo: 0,
			monthlyRetirement: 0,
			monthlyTotal: 0
		};
		const qWeight = {
			Q1: 1,
			Q2: 2,
			Q3: 3,
			Q4: 4
		};
		const latest = [...cpuRecords].sort((a, b) => {
			const aScore = a.year * 10 + (qWeight[a.quarter] || 0);
			return b.year * 10 + (qWeight[b.quarter] || 0) - aScore;
		})[0];
		const monthlyCpu = (Number(latest.calculatedTax) || 0) / 3;
		const monthlyAmo = Number(latest.monthlyAmo) || (Number(latest.quarterlyAmo) || 0) / 3;
		const monthlyRetirement = Number(latest.monthlyRetirement) || (Number(latest.quarterlyRetirement) || 0) / 3;
		return {
			monthlyCpu,
			monthlyAmo,
			monthlyRetirement,
			monthlyTotal: monthlyCpu + monthlyAmo + monthlyRetirement
		};
	}, [cpuRecords]).monthlyTotal;
	const dailySubscriptions = monthlySubscriptions / 30;
	const yearlySubscriptions = monthlySubscriptions * 12;
	const yearlyZakat = Number(zakatSummary.zakatDue) || 0;
	const monthlyZakat = yearlyZakat / 12;
	const dailyZakat = yearlyZakat / 365;
	const dailyStats = (0, import_react.useMemo)(() => {
		let sales = 0;
		let cost = 0;
		let ordersCount = 0;
		completedOrders.forEach((o) => {
			if (getOrderLocalYMD(o.date) === todayYMD) {
				sales += getOrderNetSales(o);
				cost += computeOrderRealCost(o);
				ordersCount++;
			}
		});
		const marginRatio = sales > 0 && sales > cost ? (sales - cost) / sales : baselineMarginRatio;
		const safeMargin = Math.max(.01, marginRatio);
		const dynamicSubs = sales * Math.max(0, subscriptionsSalesPct) / 100;
		const effectiveSubs = dailySubscriptions + dynamicSubs;
		const fixedCosts = dailyExpenses + dailySubscriptions + dailyZakat;
		const netProfit = sales - cost - fixedCosts - dynamicSubs;
		const seuilDaily = fixedCosts / Math.max(.02, safeMargin - Math.max(0, subscriptionsSalesPct) / 100);
		const progressPct = seuilDaily > 0 ? Math.min(100, Math.max(0, sales / seuilDaily * 100)) : 100;
		const neededToReachZero = Math.max(0, seuilDaily - sales);
		return {
			sales,
			cost,
			ordersCount,
			expenses: dailyExpenses,
			subscriptions: effectiveSubs,
			zakat: dailyZakat,
			fixedCosts,
			marginRatio: safeMargin,
			netProfit,
			seuilDaily,
			progressPct,
			neededToReachZero
		};
	}, [
		completedOrders,
		todayYMD,
		dailyExpenses,
		dailySubscriptions,
		dailyZakat,
		baselineMarginRatio,
		subscriptionsSalesPct,
		productCostMap,
		costShockFactor
	]);
	const monthlyStats = (0, import_react.useMemo)(() => {
		let sales = 0;
		let cost = 0;
		let ordersCount = 0;
		completedOrders.forEach((o) => {
			if (getOrderLocalYMD(o.date).startsWith(monthPrefix)) {
				sales += getOrderNetSales(o);
				cost += computeOrderRealCost(o);
				ordersCount++;
			}
		});
		const marginRatio = sales > 0 && sales > cost ? (sales - cost) / sales : baselineMarginRatio;
		const safeMargin = Math.max(.01, marginRatio);
		const dynamicSubs = sales * Math.max(0, subscriptionsSalesPct) / 100;
		const effectiveSubs = monthlySubscriptions + dynamicSubs;
		const fixedCosts = monthlyExpenses + monthlySubscriptions + monthlyZakat;
		const netProfit = sales - cost - fixedCosts - dynamicSubs;
		const effectiveContrib = Math.max(.02, safeMargin - Math.max(0, subscriptionsSalesPct) / 100);
		const seuilMonthly = fixedCosts / effectiveContrib;
		const desiredProfit = Math.max(0, Number(monthlyProfitTarget) || 0);
		const targetSales = seuilMonthly + desiredProfit / effectiveContrib;
		const now = /* @__PURE__ */ new Date();
		const totalDaysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
		const currentDay = now.getDate();
		const remainingDays = Math.max(1, totalDaysInMonth - currentDay + 1);
		const remainingSalesToTarget = Math.max(0, targetSales - sales);
		const dailySalesNeeded = remainingSalesToTarget / remainingDays;
		const targetProgressPct = targetSales > 0 ? Math.min(100, Math.max(0, sales / targetSales * 100)) : 100;
		return {
			sales,
			cost,
			ordersCount,
			expenses: monthlyExpenses,
			subscriptions: effectiveSubs,
			zakat: monthlyZakat,
			fixedCosts,
			marginRatio: safeMargin,
			netProfit,
			seuilMonthly,
			desiredProfit,
			targetSales,
			totalDaysInMonth,
			currentDay,
			remainingDays,
			remainingSalesToTarget,
			dailySalesNeeded,
			targetProgressPct
		};
	}, [
		completedOrders,
		monthPrefix,
		monthlyExpenses,
		monthlySubscriptions,
		monthlyZakat,
		baselineMarginRatio,
		monthlyProfitTarget,
		subscriptionsSalesPct,
		productCostMap,
		costShockFactor
	]);
	const yearlyStats = (0, import_react.useMemo)(() => {
		const monthNamesAr = [
			"يناير",
			"فبراير",
			"مارس",
			"أبريل",
			"ماي",
			"يونيو",
			"يوليوز",
			"غشت",
			"شتنبر",
			"أكتوبر",
			"نونبر",
			"دجنبر"
		];
		const monthNamesEn = [
			"Jan",
			"Feb",
			"Mar",
			"Apr",
			"May",
			"Jun",
			"Jul",
			"Aug",
			"Sep",
			"Oct",
			"Nov",
			"Dec"
		];
		const monthlyBuckets = Array.from({ length: 12 }, (_, idx) => ({
			monthIndex: idx,
			label: isAr ? monthNamesAr[idx] : monthNamesEn[idx],
			sales: 0,
			cost: 0,
			ordersCount: 0,
			fixedCosts: monthlyExpenses + monthlySubscriptions + monthlyZakat,
			netProfit: 0
		}));
		const dayMap = {};
		let yearSales = 0;
		let yearCost = 0;
		let yearOrdersCount = 0;
		completedOrders.forEach((o) => {
			const ymd = getOrderLocalYMD(o.date);
			if (!ymd.startsWith(yearPrefix)) return;
			const s = getOrderNetSales(o);
			const c = computeOrderRealCost(o);
			yearSales += s;
			yearCost += c;
			yearOrdersCount++;
			const monthIdx = Math.max(0, Math.min(11, parseInt(ymd.slice(5, 7), 10) - 1));
			monthlyBuckets[monthIdx].sales += s;
			monthlyBuckets[monthIdx].cost += c;
			monthlyBuckets[monthIdx].ordersCount += 1;
			if (!dayMap[ymd]) dayMap[ymd] = {
				date: ymd,
				sales: 0,
				cost: 0,
				profit: 0
			};
			dayMap[ymd].sales += s;
			dayMap[ymd].cost += c;
			dayMap[ymd].profit += s - c - (dailyExpenses + dailySubscriptions + dailyZakat);
		});
		monthlyBuckets.forEach((b) => {
			b.sales = Number(b.sales.toFixed(2));
			b.cost = Number(b.cost.toFixed(2));
			b.fixedCosts = Number(b.fixedCosts.toFixed(2));
			b.netProfit = Number((b.sales - b.cost - b.fixedCosts).toFixed(2));
		});
		const marginRatio = yearSales > 0 && yearSales > yearCost ? (yearSales - yearCost) / yearSales : baselineMarginRatio;
		const safeMargin = Math.max(.01, marginRatio);
		const dynamicYearSubs = yearSales * Math.max(0, subscriptionsSalesPct) / 100;
		const effectiveYearSubs = yearlySubscriptions + dynamicYearSubs;
		const fixedCosts = yearlyExpenses + yearlySubscriptions + yearlyZakat;
		const netProfit = yearSales - yearCost - fixedCosts - dynamicYearSubs;
		const seuilYearly = fixedCosts / Math.max(.02, safeMargin - Math.max(0, subscriptionsSalesPct) / 100);
		const averageMonthlyProfit = netProfit / 12;
		const bestMonth = monthlyBuckets.reduce((best, cur) => cur.netProfit > best.netProfit ? cur : best, monthlyBuckets[0]);
		const daysArr = Object.values(dayMap);
		const bestDay = daysArr.length > 0 ? daysArr.reduce((best, cur) => cur.sales > best.sales ? cur : best, daysArr[0]) : {
			date: "-",
			sales: 0,
			cost: 0,
			profit: 0
		};
		return {
			sales: yearSales,
			cost: yearCost,
			ordersCount: yearOrdersCount,
			expenses: yearlyExpenses,
			subscriptions: effectiveYearSubs,
			zakat: yearlyZakat,
			fixedCosts,
			marginRatio: safeMargin,
			netProfit,
			seuilYearly,
			averageMonthlyProfit,
			monthlyBuckets,
			bestMonth,
			bestDay
		};
	}, [
		completedOrders,
		yearPrefix,
		isAr,
		monthlyExpenses,
		monthlySubscriptions,
		monthlyZakat,
		dailyExpenses,
		dailySubscriptions,
		dailyZakat,
		yearlyExpenses,
		yearlySubscriptions,
		yearlyZakat,
		baselineMarginRatio,
		subscriptionsSalesPct,
		productCostMap,
		costShockFactor
	]);
	const activeData = periodTab === "daily" ? dailyStats : periodTab === "monthly" ? monthlyStats : yearlyStats;
	const activeSeuil = periodTab === "daily" ? dailyStats.seuilDaily : periodTab === "monthly" ? monthlyStats.seuilMonthly : yearlyStats.seuilYearly;
	const formatMoney = (n) => n.toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
					className: "text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, { className: "w-5 h-5 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "التفاصيل اليومية والشهرية والسنوية — معادلة الربح الصافي والأهداف" : "Daily / Monthly / Yearly P&L Details & Target System" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
					children: isAr ? "المعادلة الموحدة: المبيعات الحقيقية − تكلفة السلع − المصاريف − الاشتراكات (CPU + AMO + CNSS) − الزكاة = الربح الصافي" : "Real Sales − Product Cost − Expenses − Subscriptions (CPU + AMO + CNSS) − Zakat = Net Profit"
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 self-start lg:self-auto",
					children: [
						{
							id: "daily",
							label: isAr ? "اليومي (Daily)" : "Daily",
							icon: Calendar
						},
						{
							id: "monthly",
							label: isAr ? "الشهري (Monthly)" : "Monthly",
							icon: CalendarDays
						},
						{
							id: "yearly",
							label: isAr ? "السنوي (Yearly)" : "Yearly",
							icon: CalendarRange
						}
					].map((tab) => {
						const Icon = tab.icon;
						const active = periodTab === tab.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setPeriodTab(tab.id),
							className: `px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 ${active ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tab.label })]
						}, tab.id);
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] font-bold text-slate-500 dark:text-slate-400",
								children: isAr ? "1. المبيعات الحقيقية" : "1. Real Sales"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-base sm:text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums mt-1",
								children: [
									formatMoney(activeData.sales),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[10px] text-slate-400 mt-0.5",
								children: [
									activeData.ordersCount,
									" ",
									isAr ? "فاتورة" : "orders"
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] font-bold text-slate-500 dark:text-slate-400",
								children: isAr ? "− 2. تكلفة السلع (الهامش الحقيقي)" : "− 2. Product Cost"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-base sm:text-lg font-black text-slate-800 dark:text-slate-200 font-mono tabular-nums mt-1",
								children: [
									"−",
									formatMoney(activeData.cost),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5",
								children: [
									isAr ? "متوسط الهامش:" : "Margin:",
									" ",
									(activeData.marginRatio * 100).toFixed(1),
									"%"
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/60",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] font-bold text-amber-800 dark:text-amber-300",
								children: periodTab === "daily" ? isAr ? "− 3. المصاريف (الشهر ÷ 30)" : "− 3. Expenses (/30)" : periodTab === "monthly" ? isAr ? "− 3. مصاريف الشهر" : "− 3. Monthly Expenses" : isAr ? "− 3. المصاريف (× 12)" : "− 3. Expenses (x12)"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-base sm:text-lg font-black text-amber-700 dark:text-amber-300 font-mono tabular-nums mt-1",
								children: [
									"−",
									formatMoney(activeData.expenses),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[10px] text-amber-700/80 dark:text-amber-400/80 mt-0.5 font-mono",
								children: [
									isAr ? "الأساس الشهري:" : "Mo:",
									" ",
									formatMoney(monthlyExpenses)
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-800/60",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] font-bold text-indigo-800 dark:text-indigo-300",
								children: periodTab === "daily" ? isAr ? "− 4. الاشتراكات (الشهر ÷ 30)" : "− 4. Subs (/30)" : periodTab === "monthly" ? isAr ? "− 4. الاشتراكات (CPU+AMO+CNSS)" : "− 4. Subscriptions" : isAr ? "− 4. الاشتراكات (× 12)" : "− 4. Subs (x12)"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-base sm:text-lg font-black text-indigo-700 dark:text-indigo-300 font-mono tabular-nums mt-1",
								children: [
									"−",
									formatMoney(activeData.subscriptions),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] text-indigo-700/80 dark:text-indigo-300/80 mt-0.5",
								children: "CPU + AMO + CNSS"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200/80 dark:border-sky-800/60",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] font-bold text-sky-800 dark:text-sky-300",
								children: periodTab === "daily" ? isAr ? "− 5. الزكاة (السنوية ÷ 365)" : "− 5. Zakat (/365)" : periodTab === "monthly" ? isAr ? "− 5. الزكاة (السنوية ÷ 12)" : "− 5. Zakat (/12)" : isAr ? "− 5. الزكاة السنوية (2.5%)" : "− 5. Yearly Zakat"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-base sm:text-lg font-black text-sky-700 dark:text-sky-300 font-mono tabular-nums mt-1",
								children: [
									"−",
									formatMoney(activeData.zakat),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[10px] text-sky-700/80 dark:text-sky-300/80 mt-0.5 font-mono",
								children: [
									isAr ? "السنوية:" : "Yr:",
									" ",
									formatMoney(yearlyZakat)
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-3.5 rounded-2xl border ${activeData.netProfit >= 0 ? "bg-emerald-50 dark:bg-emerald-950/45 border-emerald-300 dark:border-emerald-700" : "bg-rose-50 dark:bg-rose-950/45 border-rose-300 dark:border-rose-700"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `text-[10px] font-extrabold ${activeData.netProfit >= 0 ? "text-emerald-800 dark:text-emerald-300" : "text-rose-800 dark:text-rose-300"}`,
								children: isAr ? "= 6. صافي الربح (Net Profit)" : "= 6. Net Profit"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `text-base sm:text-lg font-black font-mono tabular-nums mt-1 ${activeData.netProfit >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
								children: [
									activeData.netProfit >= 0 ? "+" : "",
									formatMoney(activeData.netProfit),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold",
										children: currencySymbol
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[10px] text-slate-600 dark:text-slate-300 mt-0.5",
								children: [
									isAr ? "التكاليف الثابتة:" : "Fixed:",
									" ",
									formatMoney(activeData.fixedCosts)
								]
							})
						]
					})
				]
			}),
			periodTab === "daily" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col md:flex-row md:items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Target, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نقطة التعادل اليومية (Seuil Daily) والتقدم نحو الصفر" : "Daily Break-Even (Seuil Daily) & Progress to 0" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono",
						children: [
							"Seuil Daily = (",
							formatMoney(dailyStats.expenses),
							" + ",
							formatMoney(dailyStats.subscriptions),
							" + ",
							formatMoney(dailyStats.zakat),
							") ÷ ",
							(dailyStats.marginRatio * 100).toFixed(1),
							"% =",
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-black text-slate-900 dark:text-white",
								children: [
									formatMoney(dailyStats.seuilDaily),
									" ",
									currencySymbol
								]
							})
						]
					})] }), Math.abs(dailyStats.netProfit) < .01 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "px-3.5 py-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-xs font-black flex items-center gap-1.5 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تم تسديد المصاريف (Expenses paid)" : "Expenses paid" })]
					}) : dailyStats.netProfit > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "px-3.5 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-xs font-black flex items-center gap-1.5 shrink-0 font-mono",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
							"+",
							formatMoney(dailyStats.netProfit),
							" ",
							currencySymbol,
							" ",
							isAr ? "ربح صافي اليوم" : "profit"
						] })]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "px-3.5 py-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-300 text-xs font-black flex items-center gap-1.5 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `تحتاج ${formatMoney(dailyStats.neededToReachZero)} ${currencySymbol} مبيعات إضافية للوصول إلى 0 اليوم` : `Need ${formatMoney(dailyStats.neededToReachZero)} ${currencySymbol} more to reach 0 today` })]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between text-xs font-bold",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-slate-600 dark:text-slate-300",
							children: [
								isAr ? "مبيعات اليوم المحققة:" : "Today's Sales:",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono text-slate-900 dark:text-white",
									children: [
										formatMoney(dailyStats.sales),
										" ",
										currencySymbol
									]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "font-mono text-slate-700 dark:text-slate-200",
							children: [
								dailyStats.progressPct.toFixed(0),
								"% ",
								isAr ? "من نقطة التعادل" : "of Seuil",
								" (",
								formatMoney(dailyStats.seuilDaily),
								" ",
								currencySymbol,
								")"
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-full h-3.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: `h-full rounded-full transition-all duration-500 ${dailyStats.netProfit >= 0 ? "bg-emerald-500" : "bg-rose-500"}`,
							style: { width: `${dailyStats.progressPct}%` }
						})
					})]
				})]
			}),
			periodTab === "monthly" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "lg:col-span-5 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نقطة التعادل الشهرية (Seuil Monthly)" : "Monthly Break-Even (Seuil)" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums",
							children: [
								formatMoney(monthlyStats.seuilMonthly),
								" ",
								currencySymbol
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono leading-relaxed",
							children: [
								"(",
								formatMoney(monthlyStats.expenses),
								" + ",
								formatMoney(monthlyStats.subscriptions),
								" + ",
								formatMoney(monthlyStats.zakat),
								") ÷ ",
								(monthlyStats.marginRatio * 100).toFixed(1),
								"%"
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-600 dark:text-slate-300 font-bold",
								children: isAr ? "الأيام المتبقية في الشهر:" : "Remaining Days:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono font-black text-emerald-600 dark:text-emerald-400",
								children: [
									monthlyStats.remainingDays,
									" / ",
									monthlyStats.totalDaysInMonth,
									" ",
									isAr ? "يوم" : "days"
								]
							})]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "lg:col-span-7 p-5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Target, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نظام الهدف الشهري للأرباح (Monthly Target)" : "Monthly Profit Target System" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 font-mono",
								children: [
									"Target Sales = Seuil + (Desired Profit ÷ ",
									(monthlyStats.marginRatio * 100).toFixed(1),
									"%)"
								]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-[11px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap",
									children: isAr ? "الربح الصافي المطلوب:" : "Desired Profit:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative w-36",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: "0",
										step: "100",
										value: targetInputStr,
										onChange: (e) => {
											setTargetInputStr(e.target.value);
											const v = parseFloat(e.target.value);
											if (!Number.isNaN(v) && v >= 0) onUpdateMonthlyTarget(v);
										},
										className: "w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-400 dark:border-emerald-700 text-xs font-mono font-black text-slate-900 dark:text-white"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "absolute end-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400",
										children: currencySymbol
									})]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-bold text-slate-500 dark:text-slate-400",
										children: isAr ? "المبيعات المطلوبة للهدف (Target Sales)" : "Target Sales"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-base font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5",
										children: [
											formatMoney(monthlyStats.targetSales),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-bold text-slate-500 dark:text-slate-400",
										children: isAr ? "المتبقي للوصول للهدف" : "Remaining to Target"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-base font-black text-amber-600 dark:text-amber-400 font-mono tabular-nums mt-0.5",
										children: [
											formatMoney(monthlyStats.remainingSalesToTarget),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-bold text-slate-500 dark:text-slate-400",
										children: isAr ? `البيع اليومي اللازم (${monthlyStats.remainingDays} يوم)` : `Daily Needed (${monthlyStats.remainingDays}d)`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-base font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-0.5",
										children: [
											formatMoney(monthlyStats.dailySalesNeeded),
											" ",
											currencySymbol
										]
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "التقدم نحو الهدف الشهري" : "Monthly Target Progress" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono",
									children: [monthlyStats.targetProgressPct.toFixed(1), "%"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-full rounded-full bg-emerald-500 transition-all duration-500",
									style: { width: `${monthlyStats.targetProgressPct}%` }
								})
							})]
						})
					]
				})]
			}),
			periodTab === "yearly" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
									children: isAr ? "نقطة التعادل السنوية (Seuil Yearly)" : "Seuil Yearly"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums mt-1",
									children: [
										formatMoney(yearlyStats.seuilYearly),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[10px] text-slate-400 mt-0.5",
									children: isAr ? "لتغطية مصاريف واشتراكات وزكاة السنة" : "Annual break-even sales"
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Award, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أفضل شهر (Best Month)" : "Best Month" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-lg font-black text-emerald-700 dark:text-emerald-300 mt-1",
									children: yearlyStats.bestMonth.label
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] font-mono font-bold text-emerald-700/90 dark:text-emerald-400",
									children: [
										yearlyStats.bestMonth.netProfit >= 0 ? "+" : "",
										formatMoney(yearlyStats.bestMonth.netProfit),
										" ",
										currencySymbol
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-blue-800 dark:text-blue-300",
									children: isAr ? "أفضل يوم (Best Day)" : "Best Day"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-base font-black text-blue-900 dark:text-blue-200 font-mono mt-1",
									children: yearlyStats.bestDay.date
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] font-mono font-bold text-blue-700 dark:text-blue-400",
									children: [
										formatMoney(yearlyStats.bestDay.sales),
										" ",
										currencySymbol
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
									children: isAr ? "متوسط الربح الشهري" : "Avg Monthly Profit"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `text-lg font-black font-mono tabular-nums mt-1 ${yearlyStats.averageMonthlyProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
									children: [
										yearlyStats.averageMonthlyProfit >= 0 ? "+" : "",
										formatMoney(yearlyStats.averageMonthlyProfit),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[10px] text-slate-400 mt-0.5",
									children: ["÷ 12 ", isAr ? "شهراً" : "months"]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-4 rounded-2xl border ${yearlyStats.netProfit >= 0 ? "bg-emerald-50 dark:bg-emerald-950/45 border-emerald-300 dark:border-emerald-700" : "bg-rose-50 dark:bg-rose-950/45 border-rose-300 dark:border-rose-700"}`,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1",
									children: [yearlyStats.netProfit >= 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-3.5 h-3.5 text-emerald-500" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingDown, { className: "w-3.5 h-3.5 text-rose-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صافي الربح السنوي" : "Yearly Net Profit" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `text-lg font-black font-mono tabular-nums mt-1 ${yearlyStats.netProfit >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
									children: [
										yearlyStats.netProfit >= 0 ? "+" : "",
										formatMoney(yearlyStats.netProfit),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[10px] text-slate-500 dark:text-slate-400 mt-0.5",
									children: yearPrefix
								})
							]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
							className: "text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white",
							children: isAr ? `أداء الـ 12 شهراً لسنة ${yearPrefix} (أخضر فوق الصفر · أحمر تحت الصفر)` : `${yearPrefix} 12-Month Net Profit (Green > 0, Red < 0)`
						}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-3 text-[11px] font-bold",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-center gap-1 text-emerald-600 dark:text-emerald-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" }), isAr ? "ربح صافي (> 0)" : "Profit (> 0)"]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-center gap-1 text-rose-600 dark:text-rose-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" }), isAr ? "عجز (< 0)" : "Below 0"]
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-full h-64",
						dir: "ltr",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
							width: "100%",
							height: "100%",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
								data: yearlyStats.monthlyBuckets,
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
										strokeOpacity: isDark ? .85 : .6
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
										dataKey: "label",
										tick: {
											fontSize: 11,
											fill: isDark ? "#b7c6db" : "#64748b"
										},
										axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
										tick: {
											fontSize: 11,
											fill: isDark ? "#b7c6db" : "#64748b"
										},
										axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
										y: 0,
										stroke: isDark ? "#94a3b8" : "#64748b",
										strokeWidth: 1.5,
										strokeDasharray: "4 4"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
										if (!active || !payload || !payload.length) return null;
										const d = payload[0].payload;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 font-mono border border-slate-700",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-bold text-slate-200 font-sans mb-1",
													children: [
														d.label,
														" ",
														yearPrefix
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-slate-300",
													children: [
														isAr ? "المبيعات:" : "Sales:",
														" ",
														formatMoney(d.sales),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-slate-400",
													children: [
														isAr ? "التكلفة:" : "Cost:",
														" −",
														formatMoney(d.cost),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-amber-300",
													children: [
														isAr ? "المصاريف والاشتراكات:" : "Fixed:",
														" −",
														formatMoney(d.fixedCosts),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: `pt-1 border-t border-slate-700 font-black ${d.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`,
													children: [
														isAr ? "الصافي:" : "Net:",
														" ",
														d.netProfit >= 0 ? "+" : "",
														formatMoney(d.netProfit),
														" ",
														currencySymbol
													]
												})
											]
										});
									} }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
										dataKey: "netProfit",
										radius: [
											6,
											6,
											0,
											0
										],
										maxBarSize: 36,
										children: yearlyStats.monthlyBuckets.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, { fill: entry.netProfit >= 0 ? "#10b981" : "#f43f5e" }, `month-cell-${entry.monthIndex}`))
									})
								]
							})
						})
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [isAr ? `نقطة التعادل (${periodTab === "daily" ? "اليومية" : periodTab === "monthly" ? "الشهرية" : "السنوية"}): ` : "Active Break-Even (Seuil): ", /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
					className: "font-mono text-slate-800 dark:text-slate-200",
					children: [
						formatMoney(activeSeuil),
						" ",
						currencySymbol
					]
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `الهامش الحقيقي المعتمد: ${(activeData.marginRatio * 100).toFixed(1)}% · الزكاة السنوية من حاسبة الزكاة: ${formatMoney(yearlyZakat)} ${currencySymbol}` : `Real Margin: ${(activeData.marginRatio * 100).toFixed(1)}%` })]
			})
		]
	});
};
// src/components/analytics/SmartDreamGoalBanner.tsx
var DEFAULT_DREAM_CONFIG = {
	title: "تكبير المحال وتطوير المشروع",
	targetAmount: 1e5,
	initialSaved: 0
};
var readDreamConfig = () => {
	try {
		const saved = localStorage.getItem("kadi_pos_dream_goal_v1");
		return saved ? {
			...DEFAULT_DREAM_CONFIG,
			...JSON.parse(saved)
		} : DEFAULT_DREAM_CONFIG;
	} catch {
		return DEFAULT_DREAM_CONFIG;
	}
};
var SmartDreamGoalBanner = ({ variant = "compact", onDismiss }) => {
	const { orders, expenses, products, settings, currencySymbol, language, setCurrentTab } = usePos();
	const isAr = language === "ar";
	const [dreamConfig, setDreamConfig] = (0, import_react.useState)(readDreamConfig);
	(0, import_react.useEffect)(() => {
		const syncDream = () => setDreamConfig(readDreamConfig());
		window.addEventListener("kadi:dream-updated", syncDream);
		window.addEventListener("storage", syncDream);
		return () => {
			window.removeEventListener("kadi:dream-updated", syncDream);
			window.removeEventListener("storage", syncDream);
		};
	}, []);
	const monthlyTarget = Math.max(100, Number(settings.monthlyProfitTarget) || 1e4);
	const metrics = (0, import_react.useMemo)(() => {
		const now = /* @__PURE__ */ new Date();
		const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
		const weekStart = todayStart - 5184e5;
		const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
		let todaySales = 0;
		let todayProfit = 0;
		let weekSales = 0;
		let weekProfit = 0;
		let monthSales = 0;
		let monthProfit = 0;
		let allTimeProfit = 0;
		let allTimeSales = 0;
		const prodCostMap = buildProductCostMap(products);
		const costShock = getMarketModeMeta(settings.marketMode || "normal").costShockFactor;
		orders.forEach((o) => {
			if (o.status === "refunded") return;
			const ms = new Date(o.date).getTime();
			if (Number.isNaN(ms)) return;
			const metrics = calculateOrderSalesMetrics(o, prodCostMap);
			const netSale = metrics.amount;
			const profit = netSale - metrics.cost * costShock;
			allTimeSales += netSale;
			allTimeProfit += profit;
			if (ms >= todayStart) {
				todaySales += netSale;
				todayProfit += profit;
			}
			if (ms >= weekStart) {
				weekSales += netSale;
				weekProfit += profit;
			}
			if (ms >= monthStart) {
				monthSales += netSale;
				monthProfit += profit;
			}
		});
		const fixedDaily = Math.max(0, Number(settings.dailyFixedExpenses?.rentPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.rentPerDay) || 0) + Math.max(0, Number(settings.dailyFixedExpenses?.electricityPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.electricityPerDay) || 0) + Math.max(0, Number(settings.dailyFixedExpenses?.internetPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.internetPerDay) || 0) + Math.max(0, Number(settings.dailyFixedExpenses?.transportPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.transportPerDay) || 0) + Math.max(0, Number(settings.dailyFixedExpenses?.otherPerDay ?? DEFAULT_DAILY_FIXED_EXPENSES.otherPerDay) || 0);
		let todayExpenses = fixedDaily;
		let weekExpenses = fixedDaily * 7;
		let monthExpenses = fixedDaily * 30;
		let allTimeExpenses = fixedDaily * 30;
		expenses.forEach((exp) => {
			if (exp.category === "merchandise") return;
			const ms = new Date(exp.date || exp.createdAt).getTime();
			if (Number.isNaN(ms)) return;
			allTimeExpenses += exp.amount;
			if (ms >= todayStart) todayExpenses += exp.amount;
			if (ms >= weekStart) weekExpenses += exp.amount;
			if (ms >= monthStart) monthExpenses += exp.amount;
		});
		const subsPct = Math.max(0, Number(settings.subscriptionsSalesPct ?? 3)) / 100;
		const todayNet = Number((todayProfit - todayExpenses - todaySales * subsPct).toFixed(2));
		const weekNet = Number((weekProfit - weekExpenses - weekSales * subsPct).toFixed(2));
		const monthNet = Number((monthProfit - monthExpenses - monthSales * subsPct).toFixed(2));
		const allTimeNet = Math.max(0, Number((allTimeProfit - allTimeExpenses - allTimeSales * subsPct).toFixed(2)));
		const catalogAvgMargin = products.length > 0 ? products.reduce((s, p) => s + (p.price > 0 ? (p.price - p.costPrice * costShock) / p.price : 0), 0) / products.length : .22;
		const rawMarginRatio = monthSales > 0 && monthProfit > 0 ? monthProfit / monthSales : allTimeSales > 0 && allTimeProfit > 0 ? allTimeProfit / allTimeSales : catalogAvgMargin;
		const safeMarginRatio = Math.min(.85, Math.max(.08, rawMarginRatio || .22));
		const weeklyProfitTarget = Math.max(50, Math.round(monthlyTarget / 4.33));
		const weeklySalesTarget = Math.ceil(weeklyProfitTarget / safeMarginRatio);
		const remainingWeeklySales = Math.max(0, Math.ceil(weeklySalesTarget - weekSales));
		const weeklyPct = Math.min(100, Math.round(Math.max(0, weekSales) / weeklySalesTarget * 100));
		const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
		const daysLeftInMonth = Math.max(1, daysInMonth - now.getDate() + 1);
		const remainingMonthlyProfit = Math.max(0, Number((monthlyTarget - monthNet).toFixed(2)));
		const monthlyPct = Math.min(100, Math.round(Math.max(0, monthNet) / monthlyTarget * 100));
		const dailyProfitTarget = Number((remainingMonthlyProfit / daysLeftInMonth).toFixed(2));
		const dailySalesTarget = dailyProfitTarget > 0 ? Math.ceil(dailyProfitTarget / safeMarginRatio) : 0;
		const remainingTodaySales = Math.max(0, Math.ceil(dailySalesTarget - todaySales));
		const dailyPct = dailySalesTarget > 0 ? Math.min(100, Math.round(Math.max(0, todaySales) / dailySalesTarget * 100)) : 100;
		const totalSavedTowardDream = Number((dreamConfig.initialSaved + allTimeNet).toFixed(2));
		const dreamPct = dreamConfig.targetAmount > 0 ? Math.min(100, Math.round(totalSavedTowardDream / dreamConfig.targetAmount * 100)) : 0;
		const topUpsellProduct = products.filter((p) => p.stock > 0 && p.price > p.costPrice).sort((a, b) => b.price - b.costPrice - (a.price - a.costPrice))[0];
		let proactiveTip = "";
		let tipTone = "encourage";
		if (remainingMonthlyProfit <= 0) {
			tipTone = "goal_met";
			proactiveTip = isAr ? `مبروك! حققتي الهدف الشهري (${monthlyTarget.toLocaleString("en-US")} ${currencySymbol}) — كل بيعة دابا كتقرّبك لحلم "${dreamConfig.title}"!` : `Monthly target reached! Every extra sale boosts your "${dreamConfig.title}" dream.`;
		} else if (remainingWeeklySales > 0 && remainingWeeklySales <= dailySalesTarget * 1.6) {
			tipTone = "encourage";
			proactiveTip = isAr ? `بيع ${remainingWeeklySales.toLocaleString("en-US")} ${currencySymbol} إضافية اليوم للوصول لهدفك الأسبوعي (${weeklyPct}% مكتمل)!` : `Sell ${remainingWeeklySales.toLocaleString("en-US")} ${currencySymbol} more today to hit your weekly target (${weeklyPct}% done)!`;
		} else if (remainingTodaySales > 0) {
			tipTone = "encourage";
			proactiveTip = isAr ? `باقي ليك ${remainingTodaySales.toLocaleString("en-US")} ${currencySymbol} فمبيعات اليوم باش تكمل هدف اليوم (${dailyPct}%) وتوصل للهدف الشهري.` : `Sell ${remainingTodaySales.toLocaleString("en-US")} ${currencySymbol} more today to stay on daily pace (${dailyPct}%).`;
		} else {
			tipTone = "on_track";
			proactiveTip = isAr ? `أداء ممتاز اليوم! وصلتي لهدف اليوم (${todaySales.toFixed(0)} ${currencySymbol})${topUpsellProduct ? ` · ركّز على "${topUpsellProduct.name}" (+${(topUpsellProduct.price - topUpsellProduct.costPrice).toFixed(0)} ${currencySymbol} ربح/وحدة)` : ""}` : `Great pace today! You hit today's target (${todaySales.toFixed(0)} ${currencySymbol}).`;
		}
		return {
			todaySales,
			todayNet,
			weekSales,
			weekNet,
			weeklySalesTarget,
			weeklyPct,
			remainingWeeklySales,
			monthNet,
			monthlyPct,
			dailySalesTarget,
			remainingTodaySales,
			dailyPct,
			dreamPct,
			totalSavedTowardDream,
			proactiveTip,
			tipTone,
			topUpsellProduct
		};
	}, [
		orders,
		expenses,
		products,
		dreamConfig,
		monthlyTarget,
		settings.subscriptionsSalesPct,
		settings.dailyFixedExpenses,
		settings.marketMode,
		currencySymbol,
		isAr
	]);
	if (variant === "compact") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "bg-slate-900 dark:bg-slate-950 border-b border-amber-500/30 text-white px-2.5 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-center gap-2 min-w-0 flex-1",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: `p-1 rounded-md shrink-0 ${metrics.tipTone === "goal_met" ? "bg-emerald-500 text-slate-950" : metrics.tipTone === "on_track" ? "bg-amber-400 text-slate-950" : "bg-amber-500/20 text-amber-300 border border-amber-400/40"}`,
					children: metrics.tipTone === "goal_met" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "hidden md:flex items-center gap-1.5 bg-slate-800/90 border border-slate-700 rounded-lg px-2 py-0.5 shrink-0",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[10px] font-bold text-slate-300",
							children: isAr ? "هدف اليوم:" : "Today:"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-16 h-1.5 rounded-full bg-slate-700 overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `h-full rounded-full transition-all duration-500 ${metrics.dailyPct >= 100 ? "bg-emerald-400" : "bg-amber-400"}`,
								style: { width: `${metrics.dailyPct}%` }
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "font-mono tabular-nums font-black text-[10px] text-amber-300",
							children: [metrics.dailyPct, "%"]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "hidden sm:flex items-center gap-1 bg-slate-800/70 border border-slate-700 rounded-lg px-2 py-0.5 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Target, { className: "w-3 h-3 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-[10px] font-bold text-emerald-300 font-mono tabular-nums",
						children: isAr ? `الحلم ${metrics.dreamPct}%` : `Dream ${metrics.dreamPct}%`
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-bold text-amber-100 truncate",
					children: metrics.proactiveTip
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-center gap-1.5 shrink-0",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				onClick: () => setCurrentTab("dream"),
				className: "px-2.5 py-0.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] flex items-center gap-1 transition-colors whitespace-nowrap",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-3 h-3" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "لوحة الحلم والأرباح" : "Dream Board" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3 h-3" })
				]
			}), onDismiss && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: onDismiss,
				className: "p-0.5 text-slate-400 hover:text-white transition-colors",
				title: isAr ? "إخفاء" : "Dismiss",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
			})]
		})]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "rounded-3xl bg-slate-900 border border-amber-500/40 text-white p-4 sm:p-5 shadow-sm space-y-3.5",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-col lg:flex-row lg:items-center justify-between gap-3",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-start sm:items-center gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-5 h-5" })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs font-black text-amber-400",
							children: isAr ? "رادار التقدم اليومي نحو الحلم" : "Daily Dream Progress Alert"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200",
							children: dreamConfig.title
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm sm:text-base font-extrabold text-white mt-0.5 leading-snug",
						children: metrics.proactiveTip
					})]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				onClick: () => setCurrentTab("dream"),
				className: "self-start lg:self-auto px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-colors shrink-0",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح لوحة الحلم والأرباح" : "Open Dream & Profit Board" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3.5 h-3.5" })
				]
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid grid-cols-1 md:grid-cols-3 gap-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-[11px] font-bold",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-300",
								children: isAr ? "تقدم مبيعات اليوم" : "Today's Sales Pace"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-amber-400 font-black",
								children: [metrics.dailyPct, "%"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full h-2 rounded-full bg-slate-800 overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `h-full rounded-full transition-all duration-500 ${metrics.dailyPct >= 100 ? "bg-emerald-400" : "bg-amber-400"}`,
								style: { width: `${metrics.dailyPct}%` }
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[10px] text-slate-400 font-mono tabular-nums flex justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								metrics.todaySales.toFixed(0),
								" ",
								currencySymbol
							] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `الهدف: ${metrics.dailySalesTarget.toLocaleString("en-US")} ${currencySymbol}` : `Goal: ${metrics.dailySalesTarget}` })]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-[11px] font-bold",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-300",
								children: isAr ? "تقدم الهدف الأسبوعي" : "Weekly Sales Target"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-emerald-400 font-black",
								children: [metrics.weeklyPct, "%"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full h-2 rounded-full bg-slate-800 overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "h-full rounded-full bg-emerald-400 transition-all duration-500",
								style: { width: `${metrics.weeklyPct}%` }
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[10px] text-slate-400 font-mono tabular-nums flex justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								metrics.weekSales.toFixed(0),
								" ",
								currencySymbol
							] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `الأسبوعي: ${metrics.weeklySalesTarget.toLocaleString("en-US")} ${currencySymbol}` : `Weekly: ${metrics.weeklySalesTarget}` })]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-[11px] font-bold",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-300",
								children: isAr ? "التقدم نحو الحلم والهدف الشهري" : "Monthly & Dream Progress"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-amber-300 font-black",
								children: [metrics.dreamPct, "%"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full h-2 rounded-full bg-slate-800 overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "h-full rounded-full bg-amber-300 transition-all duration-500",
								style: { width: `${metrics.dreamPct}%` }
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[10px] text-slate-400 font-mono tabular-nums flex justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `ربح الشهر: ${metrics.monthNet.toFixed(0)} ${currencySymbol}` : `Month Net: ${metrics.monthNet.toFixed(0)}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `الشهري: ${metrics.monthlyPct}%` : `Monthly: ${metrics.monthlyPct}%` })]
						})
					]
				})
			]
		})]
	});
};
// src/components/analytics/WeeklyTrendAnalysisSection.tsx
var WeeklyTrendAnalysisSection = () => {
	const { orders, expenses, products, categories, cpuRecords, zakatSummary, settings, currencySymbol, language, isDark, setCurrentTab } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [windowWeeks, setWindowWeeks] = (0, import_react.useState)(8);
	const [perspective, setPerspective] = (0, import_react.useState)("multi_week");
	const [metricMode, setMetricMode] = (0, import_react.useState)("revenue_profit");
	const [exportNotice, setExportNotice] = (0, import_react.useState)(null);
	const summary = (0, import_react.useMemo)(() => buildWeeklyTrendSummary({
		orders,
		expenses,
		products,
		categories,
		cpuRecords,
		zakatSummary,
		settings,
		windowWeeks,
		language
	}), [
		orders,
		expenses,
		products,
		categories,
		cpuRecords,
		zakatSummary,
		settings,
		windowWeeks,
		language
	]);
	const fmtMoney = (n) => n.toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	const fmtCompact = (n) => n.toLocaleString("en-US", {
		minimumFractionDigits: 0,
		maximumFractionDigits: 0
	});
	const getTrendStateCopy = (dir) => {
		switch (dir) {
			case "accelerating": return {
				label: isAr ? "اتجاه صاعد بقوة" : isFr ? "Forte hausse" : "Accelerating",
				toneClass: "text-emerald-700 dark:text-emerald-400",
				hint: isAr ? "المبيعات فهاد 7 أيام طالعة بزاف على السيمانة اللي فاتت — زيد التوريد للسلع السريعة." : isFr ? "Les ventes accélèrent nettement par rapport à la semaine précédente." : "Weekly sales pace is rising strongly vs prior 7 days — keep fast movers stocked."
			};
			case "growing": return {
				label: isAr ? "نمو أسبوعي إيجابي" : isFr ? "En croissance" : "Growing",
				toneClass: "text-emerald-700 dark:text-emerald-400",
				hint: isAr ? "الحانوت غادي مزيان وتيرة المبيعات طالعة بتدرج على الأسبوع الماضي." : isFr ? "Croissance hebdomadaire régulière." : "Healthy upward weekly momentum compared with last week."
			};
			case "cooling": return {
				label: isAr ? "تراجع أسبوعي" : isFr ? "Ralentissement" : "Cooling",
				toneClass: "text-rose-700 dark:text-rose-400",
				hint: isAr ? "كاين تراجع فالحركة مقارنة بالأسبوع الفايت — جرب برومو خفيف فأبرد أيام الأسبوع." : isFr ? "Baisse hebdomadaire détectée — ciblez les jours creux avec des promotions." : "Weekly volume softened vs prior week — consider targeted offers on slower weekdays."
			};
			case "stable": return {
				label: isAr ? "حركة مستقرة" : isFr ? "Stable" : "Stable",
				toneClass: "text-slate-700 dark:text-slate-300",
				hint: isAr ? "المبيعات مستقرة قريبة من متوسط 4 أسابيع." : isFr ? "Ventes stables proches de la moyenne sur 4 semaines." : "Sales pace is steady near the 4-week moving average."
			};
			default: return {
				label: isAr ? "في انتظار المبيعات" : isFr ? "En attente de ventes" : "Awaiting Data",
				toneClass: "text-slate-500 dark:text-slate-400",
				hint: isAr ? "ابدأ تسجيل البيوعات باش يبان لك منحنى الأسابيع ونمط أيام الذروة." : isFr ? "Enregistrez des ventes pour générer les tendances hebdomadaires." : "Record sales in POS to populate multi-week trends and weekday patterns."
			};
		}
	};
	const trendCopy = getTrendStateCopy(summary.trendDirection);
	const getPaymentLabel = (method) => {
		return {
			cash: isAr ? "كاش (نقداً)" : isFr ? "Espèces" : "Cash",
			card: isAr ? "بطاقة بنكية" : isFr ? "Carte" : "Card",
			apple_pay: "Apple Pay",
			split: isAr ? "مجزأ" : isFr ? "Mixte" : "Split",
			credit: isAr ? "كريدي" : isFr ? "Crédit" : "Credit"
		}[method] || method;
	};
	const handleExportWeeklyCsv = () => {
		const csv = "﻿" + [[
			"Week Start",
			"Week End",
			"Orders",
			`Sales (${currencySymbol})`,
			`COGS (${currencySymbol})`,
			`Gross Profit (${currencySymbol})`,
			`Expenses (${currencySymbol})`,
			`Subscriptions (${currencySymbol})`,
			`Net Profit (${currencySymbol})`,
			"Gross Margin %",
			`Avg Basket (${currencySymbol})`,
			"4W Moving Avg",
			"WoW Change %"
		], ...summary.weeklyBuckets.map((w) => [
			w.weekKey,
			w.endKey,
			w.ordersCount,
			w.sales.toFixed(2),
			w.cogs.toFixed(2),
			w.grossProfit.toFixed(2),
			w.expenses.toFixed(2),
			w.subscriptions.toFixed(2),
			w.netProfit.toFixed(2),
			w.marginPct.toFixed(1),
			w.avgBasket.toFixed(2),
			w.rollingAvgSales.toFixed(2),
			w.wowSalesChangePct !== null ? w.wowSalesChangePct.toFixed(1) : ""
		])].map((r) => r.join(",")).join("\n");
		const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const filename = `KadiPOS_Weekly_Trend_${windowWeeks}W_${summary.todayYMD}.csv`;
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
		window.dispatchEvent(new CustomEvent("kadi:pdf-ready", { detail: {
			blobUrl: url,
			filename
		} }));
		window.setTimeout(() => {
			if (link.parentNode) link.parentNode.removeChild(link);
		}, 1500);
		window.setTimeout(() => URL.revokeObjectURL(url), 6e4);
		setExportNotice(isAr ? `تم تصدير تحليل الاتجاه الأسبوعي (${filename})` : `Exported ${filename}`);
		window.setTimeout(() => setExportNotice(null), 3500);
	};
	const axisTickColor = isDark ? "#94a3b8" : "#64748b";
	const gridStrokeColor = isDark ? "#1e293b" : "#e2e8f0";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		id: "weekly-trend-analysis",
		className: "rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: trendCopy.toneClass,
									children: trendCopy.label
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: "·"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `نافذة ${windowWeeks} أسابيع` : isFr ? `Fenêtre ${windowWeeks} sem.` : `${windowWeeks}-Week Window` }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: "·"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums",
									children: [
										summary.totalOrdersInWindow,
										" ",
										isAr ? "فاتورة مكتملة" : "orders"
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحليل الاتجاه الأسبوعي — مقارنة الأسابيع وأيام الذروة" : isFr ? "Analyse des tendances hebdomadaires (WoW)" : "Weekly Trend Analysis" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-600 dark:text-slate-400 max-w-2xl",
							children: trendCopy.hint
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2 shrink-0",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
							role: "tablist",
							"aria-label": isAr ? "زاوية التحليل الأسبوعي" : "Weekly trend perspective",
							children: [
								{
									id: "multi_week",
									label: isAr ? "مسار الأسابيع" : isFr ? "Multi-Semaines" : "Multi-Week"
								},
								{
									id: "7d_daily",
									label: isAr ? "مقارنة 7 أيام" : isFr ? "7 Jours" : "7-Day vs Prior"
								},
								{
									id: "weekday_pattern",
									label: isAr ? "أيام الأسبوع" : isFr ? "Jours types" : "Weekday Pattern"
								}
							].map((tab) => {
								const active = perspective === tab.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									role: "tab",
									"aria-selected": active,
									onClick: () => setPerspective(tab.id),
									className: `px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${active ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
									children: tab.label
								}, tab.id);
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
							role: "group",
							"aria-label": isAr ? "عدد الأسابيع" : "Weeks window",
							children: [
								4,
								8,
								12
							].map((w) => {
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setWindowWeeks(w),
									className: `px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold whitespace-nowrap shrink-0 transition-colors ${windowWeeks === w ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
									children: isAr ? `${w} أسابيع` : `${w}W`
								}, w);
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleExportWeeklyCsv,
							className: "px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير CSV" : "Export CSV" })]
						})
					]
				})]
			}),
			exportNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold",
				children: exportNotice
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مبيعات آخر 7 أيام" : "Last 7 Days Sales" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: `inline-flex items-center gap-0.5 font-mono tabular-nums font-bold ${summary.rolling7dGrowthPct > 0 ? "text-emerald-600 dark:text-emerald-400" : summary.rolling7dGrowthPct < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-500"}`,
									children: [
										summary.rolling7dGrowthPct > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3.5 h-3.5" }) : summary.rolling7dGrowthPct < 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3 h-3" }),
										summary.rolling7dGrowthPct > 0 ? "+" : "",
										summary.rolling7dGrowthPct,
										"%"
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white",
								children: [
									fmtMoney(summary.last7dSales),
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
									isAr ? "7 أيام قبلها:" : "Prior 7d:",
									" ",
									fmtMoney(summary.prior7dSales),
									" ",
									currencySymbol
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "صافي ربح آخر 7 أيام" : "7-Day Net Profit"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `text-xl font-black font-mono tabular-nums ${summary.last7dNetProfit > 0 ? "text-emerald-600 dark:text-emerald-400" : summary.last7dNetProfit < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-white"}`,
								children: [
									summary.last7dNetProfit > 0 ? "+" : "",
									fmtMoney(summary.last7dNetProfit),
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
									summary.last7dOrdersCount,
									" ",
									isAr ? "فاتورة" : "orders",
									" ·",
									" ",
									isAr ? "سلة:" : "AOV:",
									" ",
									fmtMoney(summary.last7dAvgBasket),
									" ",
									currencySymbol
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "متوسط 4 أسابيع المتحرك" : "4-Week Moving Avg"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white",
								children: [
									fmtMoney(summary.movingAverage4w),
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
									isAr ? "معدل يومي (7أ):" : "Daily avg:",
									" ",
									fmtMoney(summary.rolling7dDailyAvg),
									" ",
									currencySymbol
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "أقوى يوم في الأسبوع" : "Peak Day of Week"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xl font-black text-slate-900 dark:text-white truncate",
								children: summary.peakWeekday ? summary.peakWeekday.name : "—"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate",
								children: summary.peakWeekday ? `${isAr ? "متوسط:" : "Avg:"} ${fmtMoney(summary.peakWeekday.avgSalesPerDay)} ${currencySymbol} (${summary.peakWeekday.sharePct}%)` : isAr ? "لا توجد بيانات كافية بعد" : "No weekday pattern yet"
							})
						]
					})
				]
			}),
			summary.totalOrdersInWindow === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 text-center space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-sm font-extrabold text-slate-900 dark:text-white",
						children: isAr ? `ما كايناش فواتير مسجلة فآخر ${windowWeeks} أسابيع` : `No completed sales found in the last ${windowWeeks} weeks`
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto",
						children: isAr ? "غير تبدأ البيع في نقطة البيع، غادي يبان هنا منحنى الأسابيع الأوتوماتيكي، مقارنة أيام الأسبوع، وأكثر السلع طلباً." : "Once you complete orders in the POS register, multi-week trend lines, weekday patterns, and product movers will appear automatically."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setCurrentTab("pos"),
						className: "inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل أول بيعة" : "Log First Sale" })]
					})
				]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: perspective === "multi_week" ? isAr ? `أداء ${windowWeeks} أسابيع متتالية + خط المتوسط المتحرك` : `${windowWeeks}-Week Performance & 4-Week Moving Average` : perspective === "7d_daily" ? isAr ? "آخر 7 أيام مقارنة مع نفس اليوم في الأسبوع الماضي" : "Last 7 Days vs Same Weekday Last Week" : isAr ? `متوسط المبيعات والطلبات حسب يوم الأسبوع (${windowWeeks} أسابيع)` : `Average Sales & Orders by Day of Week (${windowWeeks}W)` })]
						}), perspective === "multi_week" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setMetricMode("revenue_profit"),
								className: `px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${metricMode === "revenue_profit" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`,
								children: isAr ? "المبيعات والربح الصافي" : "Sales & Net Profit"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setMetricMode("margin_basket"),
								className: `px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${metricMode === "margin_basket" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`,
								children: isAr ? "نسبة الهامش والسلة" : "Margin % & Avg Basket"
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-full h-72",
						dir: "ltr",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
							width: "100%",
							height: "100%",
							children: perspective === "multi_week" ? metricMode === "revenue_profit" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ComposedChart, {
								data: summary.weeklyBuckets,
								margin: {
									top: 10,
									right: 12,
									left: 0,
									bottom: 0
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
										strokeDasharray: "3 3",
										stroke: gridStrokeColor,
										strokeOpacity: .7
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
										dataKey: "shortLabel",
										tick: {
											fontSize: 11,
											fill: axisTickColor
										},
										axisLine: { stroke: gridStrokeColor },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
										tick: {
											fontSize: 11,
											fill: axisTickColor
										},
										axisLine: { stroke: gridStrokeColor },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
										if (!active || !payload || !payload.length) return null;
										const item = payload[0].payload;
										const wow = item.wowSalesChangePct;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 border border-slate-700 font-mono tabular-nums",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-sans font-bold text-slate-100",
													children: [
														item.rangeLabel,
														" ",
														item.isCurrentWeek ? isAr ? "(الحالي)" : "(Current)" : ""
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-sky-400 font-bold",
													children: [
														isAr ? "المبيعات:" : "Sales:",
														" ",
														fmtMoney(item.sales),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: `font-bold ${item.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`,
													children: [
														isAr ? "صافي الربح:" : "Net Profit:",
														" ",
														item.netProfit >= 0 ? "+" : "",
														fmtMoney(item.netProfit),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-amber-300",
													children: [
														isAr ? "متوسط 4 أسابيع:" : "4W Moving Avg:",
														" ",
														fmtMoney(item.rollingAvgSales),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-slate-300 pt-1 border-t border-slate-700",
													children: [
														item.ordersCount,
														" ",
														isAr ? "فواتير" : "orders",
														" ·",
														" ",
														wow !== null ? `${isAr ? "أسبوع/أسبوع:" : "WoW:"} ${wow >= 0 ? "+" : ""}${wow}%` : isAr ? "أول أسبوع بالنافذة" : "Baseline week"
													]
												})
											]
										});
									} }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, {
										wrapperStyle: {
											fontSize: 12,
											paddingTop: 8
										},
										formatter: (val) => {
											if (val === "sales") return isAr ? `المبيعات (${currencySymbol})` : `Weekly Sales (${currencySymbol})`;
											if (val === "netProfit") return isAr ? `صافي الربح (${currencySymbol})` : `Net Profit (${currencySymbol})`;
											if (val === "rollingAvgSales") return isAr ? "متوسط 4 أسابيع" : "4W Moving Avg";
											return val;
										}
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
										dataKey: "sales",
										name: "sales",
										radius: [
											6,
											6,
											0,
											0
										],
										barSize: 28,
										children: summary.weeklyBuckets.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, { fill: entry.isCurrentWeek ? "#059669" : "#2563eb" }, entry.weekKey))
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
										type: "monotone",
										dataKey: "rollingAvgSales",
										name: "rollingAvgSales",
										stroke: "#d97706",
										strokeWidth: 2,
										strokeDasharray: "5 4",
										dot: {
											r: 3,
											fill: "#d97706"
										}
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
										type: "monotone",
										dataKey: "netProfit",
										name: "netProfit",
										stroke: "#16a34a",
										strokeWidth: 2.5,
										dot: {
											r: 3.5,
											fill: "#16a34a"
										}
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ComposedChart, {
								data: summary.weeklyBuckets,
								margin: {
									top: 10,
									right: 12,
									left: 0,
									bottom: 0
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
										strokeDasharray: "3 3",
										stroke: gridStrokeColor,
										strokeOpacity: .7
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
										dataKey: "shortLabel",
										tick: {
											fontSize: 11,
											fill: axisTickColor
										},
										axisLine: { stroke: gridStrokeColor },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
										yAxisId: "left",
										tick: {
											fontSize: 11,
											fill: axisTickColor
										},
										axisLine: { stroke: gridStrokeColor },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
										yAxisId: "right",
										orientation: "right",
										tick: {
											fontSize: 11,
											fill: axisTickColor
										},
										axisLine: { stroke: gridStrokeColor },
										tickLine: false,
										unit: "%"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
										if (!active || !payload || !payload.length) return null;
										const item = payload[0].payload;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 border border-slate-700 font-mono tabular-nums",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-sans font-bold text-slate-100",
													children: item.rangeLabel
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-sky-400 font-bold",
													children: [
														isAr ? "متوسط السلة:" : "Avg Basket:",
														" ",
														fmtMoney(item.avgBasket),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-emerald-400 font-bold",
													children: [
														isAr ? "الهامش الإجمالي:" : "Gross Margin:",
														" ",
														item.marginPct,
														"%"
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-amber-300",
													children: [
														isAr ? "هامش الصافي:" : "Net Margin:",
														" ",
														item.netMarginPct,
														"%"
													]
												})
											]
										});
									} }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, {
										wrapperStyle: {
											fontSize: 12,
											paddingTop: 8
										},
										formatter: (val) => {
											if (val === "avgBasket") return isAr ? `متوسط السلة (${currencySymbol})` : `Avg Basket (${currencySymbol})`;
											if (val === "marginPct") return isAr ? "الهامش الإجمالي %" : "Gross Margin %";
											return val;
										}
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
										yAxisId: "left",
										dataKey: "avgBasket",
										name: "avgBasket",
										fill: "#0284c7",
										radius: [
											6,
											6,
											0,
											0
										],
										barSize: 26
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
										yAxisId: "right",
										type: "monotone",
										dataKey: "marginPct",
										name: "marginPct",
										stroke: "#16a34a",
										strokeWidth: 2.5,
										dot: {
											r: 3.5,
											fill: "#16a34a"
										}
									})
								]
							}) : perspective === "7d_daily" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(AreaChart, {
								data: summary.dayByDay7d,
								margin: {
									top: 10,
									right: 12,
									left: 0,
									bottom: 0
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("linearGradient", {
										id: "wtSales7d",
										x1: "0",
										y1: "0",
										x2: "0",
										y2: "1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
											offset: "5%",
											stopColor: "#059669",
											stopOpacity: .32
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
											offset: "95%",
											stopColor: "#059669",
											stopOpacity: .02
										})]
									}) }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
										strokeDasharray: "3 3",
										stroke: gridStrokeColor,
										strokeOpacity: .7
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
										dataKey: "label",
										tick: {
											fontSize: 11,
											fill: axisTickColor
										},
										axisLine: { stroke: gridStrokeColor },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
										tick: {
											fontSize: 11,
											fill: axisTickColor
										},
										axisLine: { stroke: gridStrokeColor },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
										if (!active || !payload || !payload.length) return null;
										const item = payload[0].payload;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 border border-slate-700 font-mono tabular-nums",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-sans font-bold text-slate-100",
													children: [
														item.label,
														" (",
														item.date,
														")"
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-emerald-400 font-bold",
													children: [
														isAr ? "مبيعات اليوم:" : "Sales:",
														" ",
														fmtMoney(item.sales),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-slate-300",
													children: [
														isAr ? "نفس اليوم الأسبوع الماضي:" : "Prior Week:",
														" ",
														fmtMoney(item.prevWeekSales),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: item.netProfit >= 0 ? "text-emerald-300" : "text-rose-400",
													children: [
														isAr ? "الربح الصافي:" : "Net Profit:",
														" ",
														item.netProfit >= 0 ? "+" : "",
														fmtMoney(item.netProfit),
														" ",
														currencySymbol
													]
												})
											]
										});
									} }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, {
										wrapperStyle: {
											fontSize: 12,
											paddingTop: 8
										},
										formatter: (val) => {
											if (val === "sales") return isAr ? `آخر 7 أيام (${currencySymbol})` : `Last 7 Days (${currencySymbol})`;
											if (val === "prevWeekSales") return isAr ? `الأسبوع السابق (${currencySymbol})` : `Prior Week (${currencySymbol})`;
											return val;
										}
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Area, {
										type: "monotone",
										dataKey: "sales",
										name: "sales",
										stroke: "#059669",
										strokeWidth: 2.5,
										fill: "url(#wtSales7d)",
										dot: {
											r: 3.5,
											fill: "#059669"
										}
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
										type: "monotone",
										dataKey: "prevWeekSales",
										name: "prevWeekSales",
										stroke: "#94a3b8",
										strokeWidth: 2,
										strokeDasharray: "5 4",
										dot: {
											r: 2.5,
											fill: "#94a3b8"
										}
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
								data: summary.weekdayPattern,
								margin: {
									top: 10,
									right: 12,
									left: 0,
									bottom: 0
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
										strokeDasharray: "3 3",
										stroke: gridStrokeColor,
										strokeOpacity: .7
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
										dataKey: "name",
										tick: {
											fontSize: 11,
											fill: axisTickColor
										},
										axisLine: { stroke: gridStrokeColor },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
										tick: {
											fontSize: 11,
											fill: axisTickColor
										},
										axisLine: { stroke: gridStrokeColor },
										tickLine: false
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
										if (!active || !payload || !payload.length) return null;
										const item = payload[0].payload;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 border border-slate-700 font-mono tabular-nums",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-sans font-bold text-slate-100",
													children: item.name
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-emerald-400 font-bold",
													children: [
														isAr ? "متوسط المبيعات/يوم:" : "Avg Sales/Day:",
														" ",
														fmtMoney(item.avgSalesPerDay),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-slate-300",
													children: [
														isAr ? "المساهمة من الأسبوع:" : "Weekly Share:",
														" ",
														item.sharePct,
														"%"
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-sky-300",
													children: [
														item.ordersCount,
														" ",
														isAr ? "فواتير" : "orders",
														" · ",
														isAr ? "سلة:" : "AOV:",
														" ",
														fmtMoney(item.avgBasket),
														" ",
														currencySymbol
													]
												})
											]
										});
									} }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
										dataKey: "avgSalesPerDay",
										radius: [
											6,
											6,
											0,
											0
										],
										barSize: 32,
										children: summary.weekdayPattern.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, { fill: entry.isPeak ? "#16a34a" : entry.isSlowest ? "#d97706" : "#2563eb" }, entry.dayIndex))
									})
								]
							})
						})
					}),
					perspective === "7d_daily" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800",
						children: summary.dayByDay7d.map((day) => {
							const isUp = day.weekOverWeekPct >= 0;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `p-2.5 rounded-xl border text-center ${day.isToday ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800" : "bg-slate-50/80 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate",
										children: [
											day.isToday ? isAr ? "اليوم" : "Today" : day.weekdayName,
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-slate-400",
												children: day.displayDate
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs font-black text-slate-900 dark:text-white font-mono tabular-nums mt-1",
										children: [
											fmtCompact(day.sales),
											" ",
											currencySymbol
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `text-[10px] font-bold font-mono tabular-nums mt-0.5 inline-flex items-center justify-center gap-0.5 ${isUp ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
										children: [isUp ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3 h-3" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											isUp ? "+" : "",
											day.weekOverWeekPct,
											"%"
										] })]
									})
								]
							}, day.date);
						})
					}),
					perspective === "weekday_pattern" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "font-bold text-emerald-800 dark:text-emerald-300",
								children: isAr ? "يوم الذروة الأسبوعي (حضر السلعة بكثرة)" : "Peak Weekday (Prioritize Stock)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-600 dark:text-slate-300 mt-0.5",
								children: summary.peakWeekday ? `${summary.peakWeekday.name} · ${summary.peakWeekday.ordersCount} ${isAr ? "فواتير" : "orders"}` : "—"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "font-mono tabular-nums font-black text-emerald-700 dark:text-emerald-400 shrink-0",
								children: summary.peakWeekday ? `${fmtMoney(summary.peakWeekday.avgSalesPerDay)} ${currencySymbol}` : "—"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "font-bold text-amber-800 dark:text-amber-300",
								children: isAr ? "أهدأ يوم في الأسبوع (دير فيه برومو)" : "Slowest Weekday (Ideal for Promos)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-600 dark:text-slate-300 mt-0.5",
								children: summary.slowestWeekday ? `${summary.slowestWeekday.name} · ${summary.slowestWeekday.sharePct}% ${isAr ? "من المبيعات" : "share"}` : "—"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "font-mono tabular-nums font-black text-amber-700 dark:text-amber-400 shrink-0",
								children: summary.slowestWeekday ? `${fmtMoney(summary.slowestWeekday.avgSalesPerDay)} ${currencySymbol}` : "—"
							})]
						})]
					}),
					perspective === "multi_week" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
							className: "w-full text-xs text-start border-collapse",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
								className: "bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2.5 px-3.5",
										children: isAr ? "الأسبوع" : "Week"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2.5 px-3 text-end",
										children: isAr ? "الفواتير" : "Orders"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2.5 px-3 text-end",
										children: isAr ? "المبيعات" : "Sales"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2.5 px-3 text-end",
										children: isAr ? "المصاريف والاشتراكات" : "Expenses & Subs"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2.5 px-3 text-end",
										children: isAr ? "صافي الربح" : "Net Profit"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2.5 px-3 text-end",
										children: isAr ? "الهامش" : "Margin"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2.5 px-3.5 text-end",
										children: isAr ? "التغيير WoW" : "WoW %"
									})
								] })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
								className: "divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums",
								children: [...summary.weeklyBuckets].reverse().map((wk) => {
									const wow = wk.isCurrentWeek && wk.daysElapsed < 7 && wk.paceChangePct !== null ? wk.paceChangePct : wk.wowSalesChangePct;
									const isBest = summary.bestWeek?.weekKey === wk.weekKey;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: `hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${wk.isCurrentWeek ? "bg-emerald-50/40 dark:bg-emerald-950/15" : ""}`,
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 px-3.5 font-sans",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-bold text-slate-900 dark:text-white flex items-center gap-1.5",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: wk.rangeLabel }),
														wk.isCurrentWeek && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-[10px] font-semibold text-emerald-700 dark:text-emerald-400",
															children: ["· ", isAr ? `الحالي (${wk.daysElapsed}/7ي)` : `Current (${wk.daysElapsed}/7d)`]
														}),
														isBest && !wk.isCurrentWeek && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-[10px] font-semibold text-amber-600 dark:text-amber-400",
															children: ["· ", isAr ? "الأقوى" : "Peak"]
														})
													]
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 px-3 text-end text-slate-600 dark:text-slate-300",
												children: wk.ordersCount
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end font-bold text-slate-900 dark:text-white whitespace-nowrap",
												children: [
													fmtMoney(wk.sales),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end text-rose-600 dark:text-rose-400 whitespace-nowrap",
												children: [
													"-",
													fmtMoney(wk.expenses + wk.subscriptions + wk.zakat),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: `py-2.5 px-3 text-end font-black whitespace-nowrap ${wk.netProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
												children: [
													wk.netProfit >= 0 ? "+" : "",
													fmtMoney(wk.netProfit),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 px-3 text-end text-slate-700 dark:text-slate-300",
												children: [wk.marginPct, "%"]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 px-3.5 text-end whitespace-nowrap",
												children: wow === null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-slate-400",
													children: "—"
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: `font-bold ${wow > 0 ? "text-emerald-600 dark:text-emerald-400" : wow < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-500"}`,
													children: [
														wow > 0 ? "+" : "",
														wow,
														"%"
													]
												})
											})
										]
									}, wk.weekKey);
								})
							})]
						})
					})
				]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-slate-100 dark:border-slate-800",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
							className: "text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "السلع الصاعدة والنازلة هاد السيمانة" : "Weekly Product Movers (7d vs Prior 7d)" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400",
							children: [
								summary.risingProducts.length,
								" ↑ · ",
								summary.coolingProducts.length,
								" ↓"
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-2",
						children: summary.risingProducts.length === 0 && summary.coolingProducts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs text-slate-500 dark:text-slate-400 py-4",
							children: isAr ? "قارن مبيعات السلع غادي تبان مباشرة منين يكونو مبيعات فآخر 14 يوم." : "Product movers will appear once items are sold across the 14-day comparison."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [summary.risingProducts.slice(0, 3).map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-extrabold text-slate-900 dark:text-white truncate",
									children: p.name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums",
									children: [
										isAr ? "الكمية:" : "Qty:",
										" ",
										p.current7dQty,
										" (",
										isAr ? "قبل:" : "was:",
										" ",
										p.prior7dQty,
										") ·",
										" ",
										isAr ? "هامش:" : "M:",
										" ",
										p.marginPct,
										"%"
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-end shrink-0 font-mono tabular-nums",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-black text-emerald-600 dark:text-emerald-400 flex items-center justify-end gap-0.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										"+",
										fmtCompact(p.deltaSales),
										" ",
										currencySymbol
									] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[10px] text-emerald-700 dark:text-emerald-400",
									children: [
										"+",
										p.deltaPct,
										"%"
									]
								})]
							})]
						}, `up-${p.productId}`)), summary.coolingProducts.slice(0, 2).map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-extrabold text-slate-900 dark:text-white truncate",
									children: p.name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-rose-600 dark:text-rose-400 font-mono tabular-nums",
									children: [
										isAr ? "الكمية:" : "Qty:",
										" ",
										p.current7dQty,
										" (",
										isAr ? "قبل:" : "was:",
										" ",
										p.prior7dQty,
										") ·",
										" ",
										isAr ? "دير برومو" : "Promo tip"
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-end shrink-0 font-mono tabular-nums",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-black text-rose-600 dark:text-rose-400 flex items-center justify-end gap-0.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										fmtCompact(p.deltaSales),
										" ",
										currencySymbol
									] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[10px] text-rose-600 dark:text-rose-400",
									children: [p.deltaPct, "%"]
								})]
							})]
						}, `dn-${p.productId}`))] })
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center justify-between gap-2",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
								className: "text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أداء الفئات وتحول طرق الدفع" : "Category Momentum & Payment Shift" })]
							})
						}),
						summary.categoryTrends.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-2.5",
							children: summary.categoryTrends.slice(0, 4).map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-bold text-slate-800 dark:text-slate-200 truncate",
										children: cat.name
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums shrink-0 text-slate-700 dark:text-slate-300",
										children: [
											fmtMoney(cat.current7dSales),
											" ",
											currencySymbol,
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: `font-bold ${cat.deltaPct > 0 ? "text-emerald-600 dark:text-emerald-400" : cat.deltaPct < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400"}`,
												children: [
													"(",
													cat.deltaPct > 0 ? "+" : "",
													cat.deltaPct,
													"%)"
												]
											})
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-full rounded-full bg-blue-600 transition-all duration-300",
										style: { width: `${Math.min(100, Math.max(2, cat.sharePct))}%` }
									})
								})]
							}, cat.categoryId))
						}),
						summary.paymentMixShift.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
								children: isAr ? "تغير نسب الدفع (آخر 7 أيام vs قبلها):" : "Payment Mix Shift (7d vs Prior 7d):"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "divide-y divide-slate-100 dark:divide-slate-800",
								children: summary.paymentMixShift.map((pm) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "py-1.5 flex items-center justify-between gap-2 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-semibold text-slate-700 dark:text-slate-300",
										children: getPaymentLabel(pm.method)
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums text-slate-900 dark:text-white font-bold",
										children: [
											pm.currentSharePct,
											"%",
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: `text-[11px] ${pm.shareDeltaPts > 0 ? pm.method === "credit" ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400" : pm.shareDeltaPts < 0 ? "text-slate-500 dark:text-slate-400" : "text-slate-400"}`,
												children: [
													"(",
													pm.shareDeltaPts > 0 ? "+" : "",
													pm.shareDeltaPts,
													"pt)"
												]
											})
										]
									})]
								}, pm.method))
							})]
						})
					]
				})]
			})] })
		]
	});
};
// src/components/analytics/SalesComparisonChartSection.tsx
function getLocalDateYMD(d) {
	return toLocalDateYMD(d);
}
var SalesComparisonChartSection = () => {
	const { orders, products, categories, currencySymbol, language, isDark } = usePos();
	const isAr = language === "ar";
	const [scope, setScope] = (0, import_react.useState)("today_vs_yesterday");
	const [visualType, setVisualType] = (0, import_react.useState)("bar");
	const completedOrders = (0, import_react.useMemo)(() => orders.filter((o) => o.status !== "refunded"), [orders]);
	const productCostMap = (0, import_react.useMemo)(() => buildProductCostMap(products), [products]);
	const todayVsYesterdayData = (0, import_react.useMemo)(() => {
		const now = /* @__PURE__ */ new Date();
		const todayStr = getLocalDateYMD(now);
		const yest = new Date(now);
		yest.setDate(now.getDate() - 1);
		const yestStr = getLocalDateYMD(yest);
		const blocks = [
			{
				id: "morning",
				label: isAr ? "الصباح (06-11)" : "06–11",
				minH: 0,
				maxH: 10
			},
			{
				id: "midday",
				label: isAr ? "الظهر (11-14)" : "11–14",
				minH: 11,
				maxH: 13
			},
			{
				id: "afternoon",
				label: isAr ? "العصر (14-17)" : "14–17",
				minH: 14,
				maxH: 16
			},
			{
				id: "evening",
				label: isAr ? "المغرب (17-20)" : "17–20",
				minH: 17,
				maxH: 19
			},
			{
				id: "night",
				label: isAr ? "الليل (20-00)" : "20–24",
				minH: 20,
				maxH: 23
			}
		].map((b) => ({
			...b,
			primary: 0,
			secondary: 0
		}));
		completedOrders.forEach((o) => {
			const d = new Date(o.date);
			if (Number.isNaN(d.getTime())) return;
			const ymd = getLocalDateYMD(d);
			if (ymd !== todayStr && ymd !== yestStr) return;
			const hr = d.getHours();
			const targetBlock = blocks.find((b) => hr >= b.minH && hr <= b.maxH) || blocks[0];
			const netAmount = calculateOrderSalesMetrics(o, productCostMap).amount;
			if (ymd === todayStr) targetBlock.primary += netAmount;
			else targetBlock.secondary += netAmount;
		});
		const primaryTotal = blocks.reduce((s, b) => s + b.primary, 0);
		const secondaryTotal = blocks.reduce((s, b) => s + b.secondary, 0);
		return {
			rows: blocks.map((b) => ({
				label: b.label,
				primary: Number(b.primary.toFixed(2)),
				secondary: Number(b.secondary.toFixed(2))
			})),
			primaryTotal: Number(primaryTotal.toFixed(2)),
			secondaryTotal: Number(secondaryTotal.toFixed(2)),
			primaryLabel: isAr ? "مبيعات اليوم" : "Today Sales",
			secondaryLabel: isAr ? "مبيعات البارح" : "Yesterday Sales"
		};
	}, [
		completedOrders,
		productCostMap,
		isAr
	]);
	const weekVsLastWeekData = (0, import_react.useMemo)(() => {
		const now = /* @__PURE__ */ new Date();
		const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		const jsDay = todayMid.getDay();
		const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
		const thisMon = new Date(todayMid);
		thisMon.setDate(todayMid.getDate() + mondayOffset);
		const lastMon = new Date(thisMon);
		lastMon.setDate(thisMon.getDate() - 7);
		const dayLabelsAr = [
			"الإثنين",
			"الثلاثاء",
			"الأربعاء",
			"الخميس",
			"الجمعة",
			"السبت",
			"الأحد"
		];
		const dayLabelsEn = [
			"Mon",
			"Tue",
			"Wed",
			"Thu",
			"Fri",
			"Sat",
			"Sun"
		];
		const rows = Array.from({ length: 7 }, (_, i) => {
			const dThis = new Date(thisMon);
			dThis.setDate(thisMon.getDate() + i);
			const dLast = new Date(lastMon);
			dLast.setDate(lastMon.getDate() + i);
			const ymdThis = getLocalDateYMD(dThis);
			const ymdLast = getLocalDateYMD(dLast);
			const thisTotal = completedOrders.filter((o) => {
				const d = new Date(o.date);
				return !Number.isNaN(d.getTime()) && getLocalDateYMD(d) === ymdThis;
			}).reduce((s, o) => s + calculateOrderSalesMetrics(o, productCostMap).amount, 0);
			const lastTotal = completedOrders.filter((o) => {
				const d = new Date(o.date);
				return !Number.isNaN(d.getTime()) && getLocalDateYMD(d) === ymdLast;
			}).reduce((s, o) => s + calculateOrderSalesMetrics(o, productCostMap).amount, 0);
			return {
				label: isAr ? dayLabelsAr[i] : dayLabelsEn[i],
				primary: Number(thisTotal.toFixed(2)),
				secondary: Number(lastTotal.toFixed(2))
			};
		});
		return {
			rows,
			primaryTotal: Number(rows.reduce((s, r) => s + r.primary, 0).toFixed(2)),
			secondaryTotal: Number(rows.reduce((s, r) => s + r.secondary, 0).toFixed(2)),
			primaryLabel: isAr ? "هاد السيمانة" : "This Week",
			secondaryLabel: isAr ? "السيمانة الفايتة" : "Last Week"
		};
	}, [
		completedOrders,
		productCostMap,
		isAr
	]);
	const categoryComparisonData = (0, import_react.useMemo)(() => {
		const productById = new Map(products.map((p) => [p.id, p]));
		const catById = new Map(categories.map((c) => [c.id, c]));
		const bucket = /* @__PURE__ */ new Map();
		completedOrders.forEach((o) => {
			calculateOrderItemBreakdowns(o, productCostMap).forEach((b) => {
				if (b.qty <= 0) return;
				const prod = productById.get(b.productId);
				const cat = prod ? catById.get(prod.categoryId) : void 0;
				const catId = cat?.id || "other";
				const catLabel = cat ? isAr ? cat.name : cat.nameEn || cat.name : isAr ? "أخرى" : "Other";
				const entry = bucket.get(catId) || {
					label: catLabel,
					primary: 0,
					secondary: 0
				};
				entry.primary += b.sales;
				entry.secondary += b.profit;
				bucket.set(catId, entry);
			});
		});
		const allCategoriesSorted = Array.from(bucket.values()).sort((a, b) => b.primary - a.primary);
		return {
			rows: allCategoriesSorted.slice(0, 7).map((r) => ({
				label: r.label,
				primary: Number(r.primary.toFixed(2)),
				secondary: Number(r.secondary.toFixed(2))
			})),
			primaryTotal: Number(allCategoriesSorted.reduce((s, r) => s + r.primary, 0).toFixed(2)),
			secondaryTotal: Number(allCategoriesSorted.reduce((s, r) => s + r.secondary, 0).toFixed(2)),
			primaryLabel: isAr ? "إجمالي المبيعات" : "Sales Revenue",
			secondaryLabel: isAr ? "إجمالي الربح" : "Gross Profit"
		};
	}, [
		completedOrders,
		products,
		categories,
		productCostMap,
		isAr
	]);
	const active = scope === "today_vs_yesterday" ? todayVsYesterdayData : scope === "week_vs_last_week" ? weekVsLastWeekData : categoryComparisonData;
	const deltaAmount = active.primaryTotal - active.secondaryTotal;
	const deltaPct = scope === "by_category" ? active.primaryTotal > 0 ? Number((active.secondaryTotal / active.primaryTotal * 100).toFixed(1)) : 0 : active.secondaryTotal > 0 ? Number(((active.primaryTotal - active.secondaryTotal) / active.secondaryTotal * 100).toFixed(1)) : active.primaryTotal > 0 ? 100 : 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
					className: "font-black text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(GitCompareArrows, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مخطط مقارنة المبيعات والأداء" : "Sales Comparison Chart" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
					children: isAr ? "قارن مبيعات اليوم بالبارح، هاد السيمانة بالفايتة، أو أداء التصنيفات مباشرة" : "Compare period-over-period sales & category revenue vs profit"
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-[11px] font-bold",
						children: [
							{
								id: "today_vs_yesterday",
								label: isAr ? "اليوم ضد البارح" : "Today vs Yest"
							},
							{
								id: "week_vs_last_week",
								label: isAr ? "هاد السيمانة ضد الفايتة" : "Week vs Last"
							},
							{
								id: "by_category",
								label: isAr ? "حسب الفئة" : "By Category"
							}
						].map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setScope(tab.id),
							className: `px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap ${scope === tab.id ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs font-black" : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
							children: tab.label
						}, tab.id))
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-[11px] font-bold",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setVisualType("bar"),
							className: `px-2.5 py-1 rounded-lg flex items-center gap-1 ${visualType === "bar" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-500 dark:text-slate-300"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أعمدة" : "Bars" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setVisualType("line"),
							className: `px-2.5 py-1 rounded-lg ${visualType === "line" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-500 dark:text-slate-300"}`,
							children: isAr ? "خطوط" : "Lines"
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-300",
							children: active.primaryLabel
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5",
							children: [
								active.primaryTotal.toFixed(2),
								" ",
								currencySymbol
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] font-bold text-slate-600 dark:text-slate-300",
							children: active.secondaryLabel
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5",
							children: [
								active.secondaryTotal.toFixed(2),
								" ",
								currencySymbol
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${scope === "by_category" || deltaAmount >= 0 ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70" : "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] font-bold text-slate-600 dark:text-slate-300",
							children: scope === "by_category" ? isAr ? "نسبة الهامش الإجمالي" : "Overall Margin Ratio" : isAr ? "الفرق مقارنة بالفترة السابقة" : "Period Variance"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: `text-lg font-black font-mono tabular-nums mt-0.5 flex items-center gap-1 ${scope === "by_category" || deltaAmount >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
							children: scope === "by_category" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [deltaPct, "%"] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [deltaAmount >= 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownRight, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								deltaAmount >= 0 ? "+" : "",
								deltaAmount.toFixed(2),
								" ",
								currencySymbol
							] })] })
						})] }), scope !== "by_category" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: `px-2 py-1 rounded-lg font-mono text-xs font-black ${deltaPct >= 0 ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300" : "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300"}`,
							children: deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "w-full h-64 pt-1",
				dir: "ltr",
				children: active.rows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "h-full flex items-center justify-center text-xs text-slate-400",
					children: isAr ? "لا توجد مبيعات كافية للمقارنة بعد" : "Not enough sales data to compare yet"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
					width: "100%",
					height: "100%",
					children: visualType === "bar" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
						data: active.rows,
						margin: {
							top: 8,
							right: 12,
							left: 0,
							bottom: 0
						},
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
								strokeDasharray: "3 3",
								stroke: isDark ? "#1e293b" : "#e2e8f0",
								strokeOpacity: isDark ? .85 : .6
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
								dataKey: "label",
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
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active: isActive, payload }) => {
								if (!isActive || !payload || !payload.length) return null;
								const item = payload[0].payload;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 font-mono border border-slate-700",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-bold text-slate-200 font-sans",
											children: item.label
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-emerald-400 font-bold",
											children: [
												active.primaryLabel,
												": ",
												Number(item.primary).toFixed(2),
												" ",
												currencySymbol
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-sky-300 font-bold",
											children: [
												active.secondaryLabel,
												": ",
												Number(item.secondary).toFixed(2),
												" ",
												currencySymbol
											]
										})
									]
								});
							} }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { wrapperStyle: {
								fontSize: 11,
								paddingTop: 8
							} }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
								dataKey: "primary",
								name: active.primaryLabel,
								fill: "#059669",
								radius: [
									5,
									5,
									0,
									0
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
								dataKey: "secondary",
								name: active.secondaryLabel,
								fill: scope === "by_category" ? "#6366f1" : "#94a3b8",
								radius: [
									5,
									5,
									0,
									0
								]
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(LineChart, {
						data: active.rows,
						margin: {
							top: 8,
							right: 12,
							left: 0,
							bottom: 0
						},
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
								strokeDasharray: "3 3",
								stroke: isDark ? "#1e293b" : "#e2e8f0",
								strokeOpacity: isDark ? .85 : .6
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
								dataKey: "label",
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
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active: isActive, payload }) => {
								if (!isActive || !payload || !payload.length) return null;
								const item = payload[0].payload;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 font-mono border border-slate-700",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-bold text-slate-200 font-sans",
											children: item.label
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-emerald-400 font-bold",
											children: [
												active.primaryLabel,
												": ",
												Number(item.primary).toFixed(2),
												" ",
												currencySymbol
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-sky-300 font-bold",
											children: [
												active.secondaryLabel,
												": ",
												Number(item.secondary).toFixed(2),
												" ",
												currencySymbol
											]
										})
									]
								});
							} }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { wrapperStyle: {
								fontSize: 11,
								paddingTop: 8
							} }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
								type: "monotone",
								dataKey: "primary",
								name: active.primaryLabel,
								stroke: "#059669",
								strokeWidth: 2.5,
								dot: {
									r: 3.5,
									fill: "#059669"
								}
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
								type: "monotone",
								dataKey: "secondary",
								name: active.secondaryLabel,
								stroke: scope === "by_category" ? "#6366f1" : "#94a3b8",
								strokeWidth: 2,
								strokeDasharray: "4 4",
								dot: {
									r: 3,
									fill: scope === "by_category" ? "#6366f1" : "#94a3b8"
								}
							})
						]
					})
				})
			})
		]
	});
};
// src/components/analytics/AnalyticsView.tsx
var AnalyticsView = () => {
	const { orders, expenses, products, settings, updateSettings, activeBranch, currentShift, shiftsHistory, shopEarRequests, supplierInvoices, zakatSummary, cpuRecords, setCurrentTab, currencySymbol, language, isDark } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [showReportModal, setShowReportModal] = (0, import_react.useState)(false);
	const [pdfToast, setPdfToast] = (0, import_react.useState)(null);
	const [copiedShopEarSheet, setCopiedShopEarSheet] = (0, import_react.useState)(false);
	const [chartGranularity, setChartGranularity] = (0, import_react.useState)("daily");
	const [activeChartMetric, setActiveChartMetric] = (0, import_react.useState)("both");
	const [chartType, setChartType] = (0, import_react.useState)("bar");
	const [expensePeriodFilter, setExpensePeriodFilter] = (0, import_react.useState)("all");
	const [expenseCatFilter, setExpenseCatFilter] = (0, import_react.useState)("all");
	const [topProdPeriod, setTopProdPeriod] = (0, import_react.useState)("all");
	const [topProdSortBy, setTopProdSortBy] = (0, import_react.useState)("profit");
	const handleDownloadDailyPdf = () => {
		const result = generateAndDownloadDailySalesPdf({
			orders,
			expenses,
			products,
			settings,
			activeBranch,
			cashierName: currentShift?.cashierName,
			currencySymbol,
			language
		});
		setPdfToast(isAr ? `تم تحميل التقرير اليومي: ${result.filename}` : `Downloaded: ${result.filename}`);
		setTimeout(() => setPdfToast(null), 4e3);
	};
	const completedOrders = (0, import_react.useMemo)(() => orders.filter((o) => o.status !== "refunded"), [orders]);
	const productCostMap = (0, import_react.useMemo)(() => buildProductCostMap(products), [products]);
	const salesReport = (0, import_react.useMemo)(() => calculateSalesReport(completedOrders, products), [completedOrders, products]);
	const inventoryReport = (0, import_react.useMemo)(() => calculateInventoryReport(products), [products]);
	const totalGrossSales = salesReport.totalAmount;
	const totalCost = salesReport.totalCost;
	const totalProfit = salesReport.totalProfit;
	const overallMarginPercent = salesReport.profitRatio.toFixed(1);
	let totalTaxes = 0;
	let totalDiscounts = 0;
	const paymentTotals = {
		cash: 0,
		card: 0,
		apple_pay: 0,
		split: 0,
		credit: 0
	};
	const productPerformance = {};
	completedOrders.forEach((o) => {
		const orderMetrics = calculateOrderSalesMetrics(o, productCostMap);
		totalTaxes += o.taxTotal || 0;
		totalDiscounts += o.discountTotal || 0;
		paymentTotals[o.paymentMethod] = (paymentTotals[o.paymentMethod] || 0) + orderMetrics.amount;
		calculateOrderItemBreakdowns(o, productCostMap).forEach((b) => {
			const cleanName = (b.productName || "").trim();
			const itemKey = b.productId || (cleanName ? `custom:${cleanName.toLowerCase()}` : "");
			if (!itemKey || b.qty <= 0) return;
			if (!productPerformance[itemKey]) productPerformance[itemKey] = {
				name: cleanName || b.productId,
				qty: 0,
				sales: 0,
				profit: 0
			};
			productPerformance[itemKey].qty += b.qty;
			productPerformance[itemKey].sales += b.sales;
			productPerformance[itemKey].profit += b.profit;
		});
	});
	const averageOrderValue = salesReport.totalInvoices > 0 ? (totalGrossSales / salesReport.totalInvoices).toFixed(2) : "0";
	Object.values(productPerformance).sort((a, b) => b.profit - a.profit).slice(0, 5);
	const periodFilteredProducts = (0, import_react.useMemo)(() => {
		const nowMs = Date.now();
		const days = {
			"7d": 7,
			"30d": 30,
			"90d": 90,
			year: 365,
			all: null
		}[topProdPeriod];
		const cutoffMs = days !== null ? nowMs - days * 864e5 : 0;
		const map = {};
		completedOrders.forEach((o) => {
			if (days !== null && new Date(o.date).getTime() < cutoffMs) return;
			calculateOrderItemBreakdowns(o, productCostMap).forEach((b) => {
				const cleanName = (b.productName || "").trim();
				const itemKey = b.productId || (cleanName ? `custom:${cleanName.toLowerCase()}` : "");
				if (!itemKey || b.qty <= 0) return;
				if (!map[itemKey]) map[itemKey] = {
					name: cleanName || b.productId,
					qty: 0,
					sales: 0,
					profit: 0
				};
				map[itemKey].qty += b.qty;
				map[itemKey].sales += b.sales;
				map[itemKey].profit += b.profit;
			});
		});
		return Object.values(map).sort((a, b) => b[topProdSortBy] - a[topProdSortBy]).slice(0, 8);
	}, [
		completedOrders,
		productCostMap,
		topProdPeriod,
		topProdSortBy
	]);
	const periodComparison = (0, import_react.useMemo)(() => {
		const now = /* @__PURE__ */ new Date();
		const curYear = now.getFullYear();
		const prevYear = curYear - 1;
		const curMonth = now.getMonth();
		const prevMonthYear = curMonth === 0 ? curYear - 1 : curYear;
		const prevMonthIdx = curMonth === 0 ? 11 : curMonth - 1;
		let curMonthSales = 0;
		let prevMonthSales = 0;
		let curYearSales = 0;
		let prevYearSales = 0;
		const monthlyBuckets = Array.from({ length: 12 }, (_, mIdx) => {
			return {
				month: new Date(curYear, mIdx, 1).toLocaleDateString(isAr ? "ar-MA" : "en-US", { month: "short" }),
				currentYear: 0,
				previousYear: 0
			};
		});
		completedOrders.forEach((o) => {
			const d = new Date(o.date);
			if (isNaN(d.getTime())) return;
			const netSales = calculateOrderSalesMetrics(o, productCostMap).amount;
			const y = d.getFullYear();
			const m = d.getMonth();
			if (y === curYear) {
				curYearSales += netSales;
				monthlyBuckets[m].currentYear += netSales;
			} else if (y === prevYear) {
				prevYearSales += netSales;
				monthlyBuckets[m].previousYear += netSales;
			}
			if (y === curYear && m === curMonth) curMonthSales += netSales;
			if (y === prevMonthYear && m === prevMonthIdx) prevMonthSales += netSales;
		});
		const momPct = prevMonthSales > 0 ? Number(((curMonthSales - prevMonthSales) / prevMonthSales * 100).toFixed(1)) : curMonthSales > 0 ? 100 : 0;
		const yoyPct = prevYearSales > 0 ? Number(((curYearSales - prevYearSales) / prevYearSales * 100).toFixed(1)) : curYearSales > 0 ? 100 : 0;
		return {
			curYear,
			prevYear,
			curMonthSales,
			prevMonthSales,
			curYearSales,
			prevYearSales,
			momPct,
			yoyPct,
			monthlyBuckets: monthlyBuckets.map((b) => ({
				...b,
				currentYear: Number(b.currentYear.toFixed(2)),
				previousYear: Number(b.previousYear.toFixed(2))
			}))
		};
	}, [completedOrders, isAr]);
	const last30DaysTrend = (0, import_react.useMemo)(() => {
		const list = [];
		const now = /* @__PURE__ */ new Date();
		for (let i = 29; i >= 0; i--) {
			const d = new Date(now);
			d.setDate(d.getDate() - i);
			const isoDate = toLocalDateYMD(d);
			const displayDate = d.toLocaleDateString(isAr ? "ar-MA" : "fr-FR", {
				month: "numeric",
				day: "numeric"
			});
			const weekdayName = d.toLocaleDateString(isAr ? "ar-MA" : isFr ? "fr-FR" : "en-US", { weekday: "short" });
			const dayMatches = completedOrders.filter((o) => toLocalDateYMD(o.date) === isoDate);
			let daySales = 0;
			let dayProfit = 0;
			dayMatches.forEach((o) => {
				const m = calculateOrderSalesMetrics(o, productCostMap);
				daySales += m.amount;
				dayProfit += m.profit;
			});
			const count = dayMatches.length;
			list.push({
				date: isoDate,
				displayDate,
				weekdayName,
				sales: Number(daySales.toFixed(2)),
				profit: Number(dayProfit.toFixed(2)),
				ordersCount: count
			});
		}
		return list;
	}, [
		completedOrders,
		productCostMap,
		isAr,
		isFr
	]);
	const weeklySalesTrend = (0, import_react.useMemo)(() => {
		const dailyMap = new Map(last30DaysTrend.map((d) => [d.date, d]));
		const now = /* @__PURE__ */ new Date();
		now.setHours(0, 0, 0, 0);
		const dayOfWeek = (now.getDay() + 6) % 7;
		const currentWeekMonday = new Date(now);
		currentWeekMonday.setDate(now.getDate() - dayOfWeek);
		const weeks = [];
		for (let w = 7; w >= 0; w--) {
			const start = new Date(currentWeekMonday);
			start.setDate(currentWeekMonday.getDate() - w * 7);
			const end = new Date(start);
			end.setDate(start.getDate() + 6);
			let sales = 0;
			let profit = 0;
			let ordersCount = 0;
			for (let dIdx = 0; dIdx < 7; dIdx++) {
				const cur = new Date(start);
				cur.setDate(start.getDate() + dIdx);
				if (cur.getTime() > now.getTime()) continue;
				const isoDate = toLocalDateYMD(cur);
				const realMatches = completedOrders.filter((o) => toLocalDateYMD(o.date) === isoDate);
				if (realMatches.length > 0) {
					realMatches.forEach((o) => {
						const m = calculateOrderSalesMetrics(o, productCostMap);
						sales += m.amount;
						profit += m.profit;
					});
					ordersCount += realMatches.length;
				} else {
					const cachedDay = dailyMap.get(isoDate);
					if (cachedDay) {
						sales += cachedDay.sales;
						profit += cachedDay.profit;
						ordersCount += cachedDay.ordersCount;
					}
				}
			}
			const startLbl = start.toLocaleDateString(isAr ? "ar-MA" : "fr-FR", {
				day: "numeric",
				month: "numeric"
			});
			const endLbl = end.toLocaleDateString(isAr ? "ar-MA" : "fr-FR", {
				day: "numeric",
				month: "numeric"
			});
			const weekLabel = w === 0 ? isAr ? "هذا الأسبوع" : "This Week" : w === 1 ? isAr ? "الأسبوع الماضي" : "Last Week" : startLbl;
			weeks.push({
				date: `${startLbl} – ${endLbl}`,
				displayDate: weekLabel,
				weekdayName: `${startLbl} – ${endLbl}`,
				sales: Number(sales.toFixed(2)),
				profit: Number(profit.toFixed(2)),
				ordersCount
			});
		}
		return weeks;
	}, [
		completedOrders,
		productCostMap,
		last30DaysTrend,
		isAr
	]);
	const activeSalesTrend = chartGranularity === "daily" ? last30DaysTrend : weeklySalesTrend;
	const activeTrendTotals = (0, import_react.useMemo)(() => {
		return activeSalesTrend.reduce((acc, it) => ({
			sales: acc.sales + it.sales,
			profit: acc.profit + it.profit,
			ordersCount: acc.ordersCount + it.ordersCount
		}), {
			sales: 0,
			profit: 0,
			ordersCount: 0
		});
	}, [activeSalesTrend]);
	const hourlySparklineSummary = (0, import_react.useMemo)(() => {
		const now = /* @__PURE__ */ new Date();
		const currentHour = now.getHours();
		const todayStr = getLocalTodayYMD();
		const yesterdayDate = new Date(now);
		yesterdayDate.setDate(yesterdayDate.getDate() - 1);
		const yesterdayStr = toLocalDateYMD(yesterdayDate);
		const todayBuckets = Array.from({ length: 24 }, () => 0);
		const yesterdayBuckets = Array.from({ length: 24 }, () => 0);
		let todayOrdersCount = 0;
		let yesterdayOrdersCount = 0;
		completedOrders.forEach((o) => {
			const orderDay = toLocalDateYMD(o.date);
			if (orderDay !== todayStr && orderDay !== yesterdayStr) return;
			const d = new Date(o.date);
			if (Number.isNaN(d.getTime())) return;
			const hr = d.getHours();
			if (hr < 0 || hr > 23) return;
			const amount = calculateOrderSalesMetrics(o, productCostMap).amount;
			if (orderDay === todayStr) {
				todayBuckets[hr] += amount;
				todayOrdersCount += 1;
			} else {
				yesterdayBuckets[hr] += amount;
				yesterdayOrdersCount += 1;
			}
		});
		const data = Array.from({ length: 24 }, (_, hour) => ({
			hour,
			shortHour: `${String(hour).padStart(2, "0")}h`,
			hourLabel: `${String(hour).padStart(2, "0")}:00`,
			today: Number(todayBuckets[hour].toFixed(2)),
			yesterday: Number(yesterdayBuckets[hour].toFixed(2))
		}));
		const todayTotal = Number(todayBuckets.reduce((s, v) => s + v, 0).toFixed(2));
		const yesterdayFullTotal = Number(yesterdayBuckets.reduce((s, v) => s + v, 0).toFixed(2));
		const yesterdaySameTimeTotal = Number(yesterdayBuckets.slice(0, currentHour + 1).reduce((s, v) => s + v, 0).toFixed(2));
		const deltaPct = yesterdaySameTimeTotal > 0 ? Number(((todayTotal - yesterdaySameTimeTotal) / yesterdaySameTimeTotal * 100).toFixed(1)) : todayTotal > 0 ? 100 : 0;
		let peakTodayHour = 0;
		let peakTodayVal = 0;
		data.forEach((pt) => {
			if (pt.today > peakTodayVal) {
				peakTodayVal = pt.today;
				peakTodayHour = pt.hour;
			}
		});
		return {
			data,
			todayTotal,
			yesterdayFullTotal,
			yesterdaySameTimeTotal,
			todayOrdersCount,
			yesterdayOrdersCount,
			deltaPct,
			peakHourLabel: `${String(peakTodayHour).padStart(2, "0")}:00`,
			peakTodayVal: Number(peakTodayVal.toFixed(2))
		};
	}, [completedOrders, productCostMap]);
	const expenseMetrics = (0, import_react.useMemo)(() => computeExpenseMetrics(expenses), [expenses]);
	const netProfitAfterExpenses = Number((totalProfit - expenseMetrics.operatingAllTimeTotal).toFixed(2));
	const totalCpuObligations = (0, import_react.useMemo)(() => cpuRecords.reduce((sum, r) => sum + (Number(r.totalDue) || 0), 0), [cpuRecords]);
	const netPocketProfitAfterCpu = Number((netProfitAfterExpenses - totalCpuObligations).toFixed(2));
	const filteredReportExpenses = (0, import_react.useMemo)(() => {
		const todayStr = getLocalTodayYMD();
		const monthPrefix = todayStr.slice(0, 7);
		return expenses.filter((exp) => {
			const dStr = exp.date ? exp.date.slice(0, 10) : "";
			if (expensePeriodFilter === "today" && dStr !== todayStr) return false;
			if (expensePeriodFilter === "month" && !dStr.startsWith(monthPrefix)) return false;
			if (expenseCatFilter !== "all" && exp.category !== expenseCatFilter) return false;
			return true;
		}).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
	}, [
		expenses,
		expensePeriodFilter,
		expenseCatFilter
	]);
	const filteredExpensesSum = (0, import_react.useMemo)(() => filteredReportExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0), [filteredReportExpenses]);
	const missedOpportunitiesInsights = (0, import_react.useMemo)(() => {
		const sevenDaysAgo = Date.now() - 6048e5;
		const shopEarMap = /* @__PURE__ */ new Map();
		const todayStr = getLocalTodayYMD();
		shopEarRequests.forEach((req) => {
			if (req.status === "notified") return;
			const ms = new Date(req.requestedAt).getTime();
			if (!(!Number.isNaN(ms) && ms >= sevenDaysAgo) && req.status !== "pending") return;
			const matched = (req.productId ? products.find((p) => p.id === req.productId) : void 0) || products.find((p) => p.name.trim().toLowerCase() === req.itemName.trim().toLowerCase());
			const unitPrice = req.estimatedUnitPrice ?? matched?.price ?? 12;
			const unitCost = matched?.costPrice ?? Number((unitPrice * .78).toFixed(2));
			const matchedSup = supplierInvoices.find((inv) => inv.notes && inv.notes.toLowerCase().includes(req.itemName.toLowerCase()) || inv.supplierName.toLowerCase().includes(req.itemName.toLowerCase()))?.supplierName || (isAr ? "مورد الجملة المقترح" : "Wholesale Market");
			const prev = shopEarMap.get(req.normalizedName);
			if (prev) {
				prev.weekCount += 1;
				if (req.dateKey === todayStr) prev.todayCount += 1;
				prev.missedRev = Number((prev.missedRev + unitPrice).toFixed(2));
			} else shopEarMap.set(req.normalizedName, {
				normalizedName: req.normalizedName,
				itemName: req.itemName,
				weekCount: 1,
				todayCount: req.dateKey === todayStr ? 1 : 0,
				unitPrice,
				unitCost,
				missedRev: unitPrice,
				supplierHint: matchedSup
			});
		});
		const weeklyShopEarItems = Array.from(shopEarMap.values()).sort((a, b) => b.weekCount - a.weekCount || b.missedRev - a.missedRev);
		const weeklyMissedSales = weeklyShopEarItems.reduce((s, it) => s + it.missedRev, 0);
		const estMonthlyExtraShopEarProfit = Math.round(weeklyShopEarItems.reduce((s, it) => s + Math.max(2, it.unitPrice - it.unitCost) * it.weekCount * 4.3, 0));
		const openHourNumbers = [currentShift, ...shiftsHistory].filter((s) => Boolean(s?.openedAt)).map((s) => new Date(s.openedAt).getHours()).filter((h) => !Number.isNaN(h));
		const avgOpenHour = openHourNumbers.length > 0 ? Math.round(openHourNumbers.reduce((s, h) => s + h, 0) / openHourNumbers.length) : 9;
		const hourSalesMap = /* @__PURE__ */ new Map();
		completedOrders.forEach((o) => {
			const d = new Date(o.date);
			if (Number.isNaN(d.getTime())) return;
			const h = d.getHours();
			const prev = hourSalesMap.get(h) || {
				count: 0,
				sales: 0
			};
			const netSales = calculateOrderSalesMetrics(o, productCostMap).amount;
			hourSalesMap.set(h, {
				count: prev.count + 1,
				sales: prev.sales + netSales
			});
		});
		const bestHourEntry = Array.from(hourSalesMap.entries()).sort((a, b) => b[1].sales - a[1].sales)[0];
		const peakHourLabel = bestHourEntry ? `${String(bestHourEntry[0]).padStart(2, "0")}:00` : "19:00";
		const lateMorningOpportunity = avgOpenHour > 8;
		return {
			weeklyShopEarItems,
			weeklyMissedSales,
			estMonthlyExtraShopEarProfit,
			avgOpenHour,
			lateMorningOpportunity,
			estMorningExtraProfit: lateMorningOpportunity ? Math.max(450, Math.round((avgOpenHour - 8) * 18 * 28)) : 0,
			peakHourLabel,
			zeroStockFastMovers: products.filter((p) => p.stock <= 0).slice(0, 4)
		};
	}, [
		shopEarRequests,
		products,
		supplierInvoices,
		currentShift,
		shiftsHistory,
		completedOrders,
		isAr
	]);
	const handleExportAnalyticsShopEarPdf = () => {
		const items = missedOpportunitiesInsights.weeklyShopEarItems.map((it) => {
			const recommendedQty = Math.max(6, it.weekCount * 2);
			const unitProfit = Math.max(1, it.unitPrice - it.unitCost);
			const marginPct = it.unitPrice > 0 ? Math.round(unitProfit / it.unitPrice * 100) : 22;
			return {
				itemName: it.itemName,
				todayCount: it.todayCount,
				weekCount: it.weekCount,
				recommendedQty,
				wholesaleUnitCost: it.unitCost,
				suggestedSellPrice: it.unitPrice,
				expectedTotalProfit: Number((unitProfit * recommendedQty).toFixed(2)),
				marginPct,
				supplierHint: it.supplierHint
			};
		});
		const filename = exportShopEarWholesalePdf({
			items,
			settings,
			currencySymbol,
			language
		});
		setPdfToast(isAr ? `تم تصدير ورقة الجملة (ودن الحانوت) بصيغة PDF: ${filename}` : `Exported Shop Ear Wholesale PDF: ${filename}`);
		setTimeout(() => setPdfToast(null), 4e3);
	};
	const handleCopyAnalyticsShopEar = async () => {
		const lines = missedOpportunitiesInsights.weeklyShopEarItems.map((it, idx) => `${idx + 1}. ${it.itemName} — ${it.weekCount} طلب هاد السيمانة (${it.supplierHint})`);
		const text = lines.length > 0 ? `📝 ورقة ودن الحانوت الأسبوعية:\n${lines.join("\n")}` : isAr ? "لا توجد طلبات ناقصة مسجلة هذا الأسبوع." : "No weekly missed items recorded.";
		try {
			await navigator.clipboard.writeText(text);
			setCopiedShopEarSheet(true);
			setTimeout(() => setCopiedShopEarSheet(false), 2e3);
		} catch {}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-6 space-y-4 sm:space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
					className: "text-xl font-black text-slate-900 dark:text-white flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.analytics })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 mt-0.5",
					children: isAr ? "تقارير المبيعات، اتجاه الإيرادات لـ 30 يوماً، وتحليل طرق الدفع وملخص الطباعة" : "Sales performance, 30-day revenue trend, and printable daily report"
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleDownloadDailyPdf,
						className: "px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 active:scale-95 border border-slate-700/60",
						title: isAr ? "تحميل تقرير الأداء اليومي بصيغة PDF" : "Download Daily Sales PDF Report",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحميل تقرير PDF اليومي" : "Download Daily PDF" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setShowReportModal(true),
						className: "px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 active:scale-95",
						title: isAr ? "طباعة تقرير المبيعات اليومي" : "Print Daily Sales Report",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طباعة تقرير المبيعات اليومي" : "Print Daily Sales Report" })]
					})]
				})]
			}),
			pdfToast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: pdfToast })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col lg:flex-row lg:items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5 shrink-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الأداء الساعي: اليوم مقابل أمس" : isFr ? "Ventes horaires : Aujourd'hui vs Hier" : "Hourly Sales: Today vs Yesterday" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-black tabular-nums ${hourlySparklineSummary.deltaPct >= 0 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300" : "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300"}`,
									children: [
										hourlySparklineSummary.deltaPct >= 0 ? "+" : "",
										hourlySparklineSummary.deltaPct,
										"%"
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-baseline gap-x-5 gap-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold text-slate-400",
										children: isAr ? "مبيعات اليوم: " : isFr ? "Aujourd'hui : " : "Today: "
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-xl font-black text-slate-900 dark:text-white font-mono tabular-nums",
										children: [
											hourlySparklineSummary.todayTotal.toFixed(2),
											" ",
											currencySymbol
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-[11px] text-slate-400 ms-1.5",
										children: [
											"(",
											hourlySparklineSummary.todayOrdersCount,
											")"
										]
									})
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] font-bold text-slate-400",
									children: isAr ? "نفس وقت أمس: " : isFr ? "Hier (même heure) : " : "Yesterday (same time): "
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-sm font-extrabold text-slate-600 dark:text-slate-300 font-mono tabular-nums",
									children: [
										hourlySparklineSummary.yesterdaySameTimeTotal.toFixed(2),
										" ",
										currencySymbol
									]
								})] })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "inline-flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-3 h-0.5 bg-emerald-500 rounded-full inline-block" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "اليوم" : isFr ? "Aujourd'hui" : "Today" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "inline-flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-3 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											isAr ? "أمس" : isFr ? "Hier" : "Yesterday",
											" (",
											hourlySparklineSummary.yesterdayFullTotal.toFixed(0),
											" ",
											currencySymbol,
											")"
										] })]
									}),
									hourlySparklineSummary.peakTodayVal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-semibold text-emerald-700 dark:text-emerald-400",
										children: [
											isAr ? "ذروة اليوم:" : "Peak:",
											" ",
											hourlySparklineSummary.peakHourLabel,
											" (",
											hourlySparklineSummary.peakTodayVal.toFixed(0),
											" ",
											currencySymbol,
											")"
										]
									})
								]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-full lg:w-[58%] h-24 min-w-[220px]",
						dir: "ltr",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
							width: "100%",
							height: "100%",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(LineChart, {
								data: hourlySparklineSummary.data,
								margin: {
									top: 6,
									right: 10,
									left: 6,
									bottom: 0
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
										dataKey: "shortHour",
										tick: {
											fontSize: 10,
											fill: isDark ? "#94a3b8" : "#64748b"
										},
										axisLine: false,
										tickLine: false,
										interval: 3
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, {
										contentStyle: {
											backgroundColor: isDark ? "#0f172a" : "#ffffff",
											borderColor: isDark ? "#334155" : "#e2e8f0",
											borderRadius: "12px",
											fontSize: "12px",
											fontWeight: 700,
											color: isDark ? "#f8fafc" : "#0f172a"
										},
										labelFormatter: (label) => `${label}:00`,
										formatter: (value, name) => {
											const num = Number(value) || 0;
											const label = name === "today" ? isAr ? "اليوم" : isFr ? "Aujourd'hui" : "Today" : isAr ? "أمس" : isFr ? "Hier" : "Yesterday";
											return [`${num.toFixed(2)} ${currencySymbol}`, label];
										}
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
										type: "monotone",
										dataKey: "yesterday",
										stroke: isDark ? "#64748b" : "#94a3b8",
										strokeWidth: 1.75,
										strokeDasharray: "4 4",
										dot: false,
										activeDot: { r: 3 }
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
										type: "monotone",
										dataKey: "today",
										stroke: "#10b981",
										strokeWidth: 2.5,
										dot: false,
										activeDot: {
											r: 4,
											fill: "#10b981"
										}
									})
								]
							})
						})
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SmartDreamGoalBanner, { variant: "dashboard" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PeriodProfitTargetPanel, {
				orders,
				expenses,
				products,
				cpuRecords,
				zakatSummary,
				monthlyProfitTarget: settings.monthlyProfitTarget ?? 6e3,
				subscriptionsSalesPct: settings.subscriptionsSalesPct ?? 3,
				dailyFixedExpenses: settings.dailyFixedExpenses,
				marketMode: settings.marketMode || "normal",
				onUpdateMonthlyTarget: (val) => updateSettings({ monthlyProfitTarget: val }),
				currencySymbol,
				language,
				isDark
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 lg:grid-cols-4 gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: t.gross_sales
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums font-mono",
								children: [
									totalGrossSales.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-400 mt-1",
								children: [
									completedOrders.length,
									" ",
									t.orders_count,
									" · ",
									salesReport.totalItems,
									" ",
									isAr ? "قطعة مباعة" : "sold"
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "تكلفة المبيعات فقط" : t.cogs
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums font-mono",
								children: [
									totalCost.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-400 mt-1",
								children: isAr ? "إجمالي تكلفة المنتجات المباعة فقط" : "Total cost of sold items only"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "إجمالي الأرباح" : t.gross_profit
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums font-mono",
								children: [
									"+",
									totalProfit.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-emerald-600 font-semibold mt-1",
								children: isAr ? "الربح الإجمالي قبل المصاريف" : "Gross profit before expenses"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: t.avg_margin
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums",
								children: [overallMarginPercent, "%"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-400 mt-1",
								children: [
									isAr ? "متوسط قيمة السلة:" : "AOV:",
									" ",
									averageOrderValue,
									" ",
									currencySymbol
								]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 lg:grid-cols-3 gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-5 rounded-3xl border shadow-2xs flex items-center justify-between gap-4 ${netProfitAfterExpenses >= 0 ? "bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/80" : "bg-rose-50/90 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/80"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-extrabold text-slate-700 dark:text-slate-200",
								children: isAr ? "صافي الربح (الأرباح - المصاريف)" : "Net Profit (Gross - Expenses)"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `text-2xl font-black mt-1 font-mono tabular-nums ${netProfitAfterExpenses >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
								children: [
									netProfitAfterExpenses >= 0 ? "+" : "",
									netProfitAfterExpenses.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-mono tabular-nums",
								children: [
									totalProfit.toFixed(2),
									" − ",
									expenseMetrics.operatingAllTimeTotal.toFixed(2),
									" ",
									currencySymbol,
									expenseMetrics.merchandiseAllTimeTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "block text-[10px] font-sans text-slate-500 dark:text-slate-400 mt-0.5",
										children: isAr ? `مشتريات المخزون (${expenseMetrics.merchandiseAllTimeTotal.toFixed(0)}) مفصولة لتفادي تكرار الخصم` : `Stock purchases (${expenseMetrics.merchandiseAllTimeTotal.toFixed(0)}) separated from operating expenses`
									})
								]
							})
						] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-3 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-emerald-200/70 dark:border-slate-700 shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: `w-6 h-6 ${netProfitAfterExpenses >= 0 ? "text-emerald-600" : "text-rose-600"}` })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-5 rounded-3xl border shadow-2xs flex items-center justify-between gap-4 ${netPocketProfitAfterCpu >= 0 ? "bg-indigo-50/85 dark:bg-indigo-950/35 border-indigo-200 dark:border-indigo-800/80" : "bg-rose-50/90 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/80"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-extrabold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-4 h-4 text-indigo-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صافي الربح في الجيب (بعد CPU و CNSS)" : "Net Pocket Profit (After CPU & CNSS)" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `text-2xl font-black mt-1 font-mono tabular-nums ${netPocketProfitAfterCpu >= 0 ? "text-indigo-700 dark:text-indigo-300" : "text-rose-700 dark:text-rose-400"}`,
									children: [
										netPocketProfitAfterCpu >= 0 ? "+" : "",
										netPocketProfitAfterCpu.toFixed(2),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-indigo-800/80 dark:text-indigo-300/80 mt-1 font-mono tabular-nums",
									children: [
										isAr ? "مجموع الضريبة و CNSS:" : "CPU & CNSS:",
										" −",
										totalCpuObligations.toFixed(2),
										" ",
										currencySymbol
									]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setCurrentTab("cpu_tax"),
							className: "px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0",
							children: isAr ? "ضرائبي CPU" : "CPU Tax"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-3xl bg-amber-50/75 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70 shadow-2xs flex items-center justify-between gap-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-extrabold text-amber-900 dark:text-amber-300 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إجمالي المصاريف اليوم / هذا الشهر" : "Expenses Today / This Month" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-baseline gap-3 mt-1.5 font-mono tabular-nums",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[11px] font-sans font-semibold text-amber-800 dark:text-amber-300 me-1",
											children: isAr ? "اليوم:" : "Today:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-lg font-black text-rose-700 dark:text-rose-400",
											children: [
												expenseMetrics.operatingTodayTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-amber-400",
											children: "/"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[11px] font-sans font-semibold text-amber-800 dark:text-amber-300 me-1",
											children: isAr ? "هذا الشهر:" : "This Month:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-lg font-black text-amber-900 dark:text-amber-200",
											children: [
												expenseMetrics.operatingMonthTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})] })
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-1 font-mono tabular-nums",
									children: [
										isAr ? "مصاريف التشغيل:" : "Operating:",
										" ",
										expenseMetrics.operatingAllTimeTotal.toFixed(2),
										" ",
										currencySymbol,
										" (",
										expenseMetrics.operatingAllCount,
										")",
										expenseMetrics.merchandiseAllTimeTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-[10px] font-sans text-slate-600 dark:text-slate-400",
											children: isAr ? `+ مشتريات السلع (للمخزون): ${expenseMetrics.merchandiseAllTimeTotal.toFixed(0)} ${currencySymbol}` : `+ Merchandise stock: ${expenseMetrics.merchandiseAllTimeTotal.toFixed(0)} ${currencySymbol}`
										})
									]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setCurrentTab("expenses"),
							className: "px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0",
							children: isAr ? "إدارة المصاريف" : "Manage Expenses"
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 sm:p-5 rounded-3xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-5 gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
						children: isAr ? "وحدات المخزون المتبقية" : "Stock Units"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5",
						children: inventoryReport.totalItems
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
						children: isAr ? "رأس مال المخزون (بالتكلفة)" : "Inventory Cost Value"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-lg font-black text-indigo-700 dark:text-indigo-400 font-mono tabular-nums mt-0.5",
						children: [
							inventoryReport.totalCostValue.toFixed(2),
							" ",
							currencySymbol
						]
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
						children: isAr ? "قيمة المخزون بسعر البيع" : "Inventory Sale Value"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5",
						children: [
							inventoryReport.totalSaleValue.toFixed(2),
							" ",
							currencySymbol
						]
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
						children: isAr ? "الربح المتوقع للمخزون" : "Expected Stock Profit"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-0.5",
						children: [
							"+",
							inventoryReport.expectedProfit.toFixed(2),
							" ",
							currencySymbol,
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-xs",
								children: [
									"(",
									inventoryReport.inventoryMargin,
									"%)"
								]
							})
						]
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
						children: isAr ? "تنبيهات المخزون" : "Stock Alerts"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-sm font-black mt-1 font-mono tabular-nums flex items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-amber-600 dark:text-amber-400",
								children: [
									inventoryReport.lowStock,
									" ",
									isAr ? "منخفض" : "low"
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-300",
								children: "/"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-rose-600 dark:text-rose-400",
								children: [
									inventoryReport.outOfStock,
									" ",
									isAr ? "نافد" : "out"
								]
							})
						]
					})] })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 xl:grid-cols-2 gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm sm:text-base font-black text-slate-900 dark:text-white",
								children: isAr ? "تنبيهات الفرص الضائعة" : "Missed Opportunities Alerts"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-500 dark:text-slate-400",
								children: isAr ? "اقتراحات عملية لتحسين ساعات العمل وإضافة السلع اللي كيطلبوها الزبناء" : "Actionable suggestions from sales hours & customer Shop Ear requests"
							})] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setCurrentTab("dream"),
							className: "px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-colors whitespace-nowrap",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Compass, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "بوصلة الحلم" : "Dream Compass" })]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2.5 text-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-start justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-bold text-slate-900 dark:text-white flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: missedOpportunitiesInsights.lateMorningOpportunity ? isAr ? `متوسط الافتتاح (${String(missedOpportunitiesInsights.avgOpenHour).padStart(2, "0")}:00) كيفوّت طلب الصباح` : `Late average opening (${String(missedOpportunitiesInsights.avgOpenHour).padStart(2, "0")}:00)` : isAr ? `أقوى ساعة ذروة عندك هي ${missedOpportunitiesInsights.peakHourLabel}` : `Strongest peak sales hour is ${missedOpportunitiesInsights.peakHourLabel}` })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed",
										children: missedOpportunitiesInsights.lateMorningOpportunity ? isAr ? `اقتراح: حل الصندوق على 08:00 صباحاً وخلي السد حتى ما بعد ${missedOpportunitiesInsights.peakHourLabel} باش تلتقط زبناء الفطور والخدمة.` : `Suggestion: Open by 08:00 AM and keep peak coverage around ${missedOpportunitiesInsights.peakHourLabel}.` : isAr ? `ساعات الافتتاح ممتازة. ركّز على توفر السلع السريعة قبل ${missedOpportunitiesInsights.peakHourLabel}.` : `Good opening time. Ensure fast-moving stock is ready before ${missedOpportunitiesInsights.peakHourLabel}.`
									})]
								}), missedOpportunitiesInsights.estMorningExtraProfit > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end font-mono tabular-nums shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-bold text-slate-500",
										children: isAr ? "فرصة شهرية" : "Est. Lift/mo"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-sm font-black text-emerald-600 dark:text-emerald-400",
										children: [
											"+",
											missedOpportunitiesInsights.estMorningExtraProfit,
											" ",
											currencySymbol
										]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-start justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-bold text-slate-900 dark:text-white flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ear, { className: "w-4 h-4 text-rose-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: missedOpportunitiesInsights.weeklyShopEarItems.length > 0 ? isAr ? `${missedOpportunitiesInsights.weeklyShopEarItems.length} سلع سولو عليها الزبناء وما كايناش هاد السيمانة` : `${missedOpportunitiesInsights.weeklyShopEarItems.length} requested items missing this week` : isAr ? "لا توجد طلبات ضائعة مسجلة في ودن الحانوت هذا الأسبوع" : "No missed Shop Ear requests this week" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed",
										children: missedOpportunitiesInsights.weeklyShopEarItems.length > 0 ? isAr ? `أولوية الإضافة: ${missedOpportunitiesInsights.weeklyShopEarItems.slice(0, 3).map((i) => `${i.itemName} (${i.weekCount}×)`).join(" · ")}` : `Top requested: ${missedOpportunitiesInsights.weeklyShopEarItems.slice(0, 3).map((i) => `${i.itemName} (${i.weekCount}x)`).join(" · ")}` : isAr ? "أي منتج سول عليه الزبون وما لقاهش سجلو بزر ودن الحانوت باش يبان هنا الربح الضائع." : "Log customer missing-item requests via Shop Ear to quantify opportunity lift."
									})]
								}), missedOpportunitiesInsights.estMonthlyExtraShopEarProfit > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end font-mono tabular-nums shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-bold text-slate-500",
										children: isAr ? "ربح شهري ممكن" : "Est. Profit/mo"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-sm font-black text-emerald-600 dark:text-emerald-400",
										children: [
											"+",
											missedOpportunitiesInsights.estMonthlyExtraShopEarProfit,
											" ",
											currencySymbol
										]
									})]
								})]
							}),
							missedOpportunitiesInsights.zeroStockFastMovers.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70 flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-rose-800 dark:text-rose-300 truncate",
									children: isAr ? `منتجات نافدة (0 بالمخزون): ${missedOpportunitiesInsights.zeroStockFastMovers.map((p) => p.name).join(" · ")}` : `Zero stock items: ${missedOpportunitiesInsights.zeroStockFastMovers.map((p) => p.name).join(" · ")}`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setCurrentTab("shop_ear"),
									className: "text-[11px] font-black text-rose-700 dark:text-rose-300 underline shrink-0",
									children: isAr ? "توريد الجملة" : "Restock"
								})]
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ear, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-sm sm:text-base font-black text-slate-900 dark:text-white",
									children: isAr ? "ورقة ودن الحانوت — خلاصة التقارير الأسبوعية" : "Shop Ear Wholesale Summary (Weekly Reports)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 dark:text-slate-400",
									children: isAr ? "السلع غير المتوفرة الأكثر طلباً هاد السيمانة جاهزة للتصدير PDF أو التوريد" : "Top missing items requested this week ready for PDF wholesale export"
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void handleCopyAnalyticsShopEar(),
									className: "px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1",
									children: [copiedShopEarSheet ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedShopEarSheet ? isAr ? "نسخ ✓" : "Copied" : isAr ? "نسخ" : "Copy" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleExportAnalyticsShopEarPdf,
									className: "px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-black flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileDown, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "PDF الجملة" : "PDF" })]
								})]
							})]
						}), missedOpportunitiesInsights.weeklyShopEarItems.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "py-6 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl",
							children: isAr ? "ورقة ودن الحانوت خاوية هذا الأسبوع — كل الطلبات متوفرة." : "Shop Ear list is empty this week."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "divide-y divide-slate-100 dark:divide-slate-800 max-h-52 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-2xl",
							children: missedOpportunitiesInsights.weeklyShopEarItems.slice(0, 6).map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-bold text-slate-900 dark:text-white truncate",
										children: item.itemName
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-500 dark:text-slate-400 truncate",
										children: item.supplierHint
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end font-mono tabular-nums shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-black text-amber-600 dark:text-amber-400",
										children: [
											item.weekCount,
											" ",
											isAr ? "طلبات" : "reqs"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[10px] text-rose-600 dark:text-rose-400",
										children: [
											"-",
											item.missedRev.toFixed(0),
											" ",
											currencySymbol
										]
									})]
								})]
							}, item.normalizedName))
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "font-bold text-slate-600 dark:text-slate-300 font-mono tabular-nums",
							children: [
								isAr ? "المبيعات الضائعة هذا الأسبوع:" : "Weekly Missed Sales:",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
									className: "text-rose-600 dark:text-rose-400",
									children: [
										missedOpportunitiesInsights.weeklyMissedSales.toFixed(0),
										" ",
										currencySymbol
									]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setCurrentTab("shop_ear"),
							className: "px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 text-amber-800 dark:text-amber-300 font-bold flex items-center gap-1 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح ورقة ودن الحانوت الكاملة" : "Open Full Shop Ear" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3.5 h-3.5" })]
						})]
					})]
				})]
			}),
			zakatSummary.hasReachedNisab && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-300/80 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scale, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-xs font-black text-slate-900 dark:text-white",
						children: isAr ? "حساب آلي لزكاة التجارة: الوعاء الزكوي تجاوز نصاب 85 جرام ذهب" : "Automatic Trade Zakat: Zakatable Base Exceeded 85g Gold Nisab"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-[11px] text-slate-600 dark:text-slate-300 font-medium mt-0.5",
						children: isAr ? `الوعاء الزكوي: ${zakatSummary.zakatableBase.toLocaleString("en-US", { minimumFractionDigits: 2 })} ${currencySymbol} (تجاوز النصاب بـ +${zakatSummary.excessOverNisab.toLocaleString("en-US", { minimumFractionDigits: 2 })} ${currencySymbol})` : `Base: ${zakatSummary.zakatableBase.toLocaleString("en-US", { minimumFractionDigits: 2 })} ${currencySymbol} (+${zakatSummary.excessOverNisab.toLocaleString("en-US", { minimumFractionDigits: 2 })} over Nisab)`
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-end",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[10px] font-bold text-amber-800 dark:text-amber-300",
							children: isAr ? "الزكاة الواجبة آلياً (2.5%)" : "Auto Zakat Due (2.5%)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-lg font-black font-mono text-emerald-700 dark:text-emerald-400 tabular-nums",
							children: [
								zakatSummary.zakatDue.toLocaleString("en-US", {
									minimumFractionDigits: 2,
									maximumFractionDigits: 2
								}),
								" ",
								currencySymbol
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							document.getElementById("zakat-calculator-section")?.scrollIntoView({ behavior: "smooth" });
						},
						className: "px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors shadow-2xs",
						children: isAr ? "عرض التفاصيل" : "Details"
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(WeeklyTrendAnalysisSection, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SalesComparisonChartSection, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-extrabold text-sm text-slate-900 dark:text-white",
							children: chartGranularity === "daily" ? isAr ? "المبيعات والأرباح والطلبات اليومية (آخر 30 يوماً)" : "Daily Sales, Profit & Orders (Last 30 Days)" : isAr ? "المبيعات والأرباح والطلبات الأسبوعية (آخر 8 أسابيع)" : "Weekly Sales, Profit & Orders (Last 8 Weeks)"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1 font-mono tabular-nums",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								isAr ? "المبيعات:" : "Sales:",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
									className: "text-emerald-600 dark:text-emerald-400",
									children: [
										activeTrendTotals.sales.toFixed(2),
										" ",
										currencySymbol
									]
								})
							] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								isAr ? "الأرباح:" : "Profit:",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
									className: "text-indigo-600 dark:text-indigo-400",
									children: [
										"+",
										activeTrendTotals.profit.toFixed(2),
										" ",
										currencySymbol
									]
								})
							] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								isAr ? "عدد الطلبات:" : "Orders:",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
									className: "text-amber-600 dark:text-amber-400",
									children: [
										activeTrendTotals.ordersCount,
										" ",
										isAr ? "طلب" : "orders"
									]
								})
							] })
						]
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setChartGranularity("daily"),
									className: `px-3 py-1 rounded-lg transition-colors ${chartGranularity === "daily" ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs font-black" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
									children: isAr ? "يومي" : "Daily"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setChartGranularity("weekly"),
									className: `px-3 py-1 rounded-lg transition-colors ${chartGranularity === "weekly" ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs font-black" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
									children: isAr ? "أسبوعي" : "Weekly"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setChartType("bar"),
									className: `flex items-center gap-1 px-3 py-1 rounded-lg transition-colors ${chartType === "bar" ? "bg-emerald-600 text-white shadow-2xs font-bold" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أعمدة" : "Bar" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setChartType("line"),
									className: `flex items-center gap-1 px-3 py-1 rounded-lg transition-colors ${chartType === "line" ? "bg-emerald-600 text-white shadow-2xs font-bold" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "خطوط" : "Line" })]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setActiveChartMetric("profit"),
										className: `px-2.5 py-1 rounded-lg transition-colors ${activeChartMetric === "profit" ? "bg-indigo-600 text-white shadow-2xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
										children: isAr ? "الأرباح" : "Profit"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setActiveChartMetric("orders"),
										className: `px-2.5 py-1 rounded-lg transition-colors ${activeChartMetric === "orders" ? "bg-amber-500 text-slate-950 shadow-2xs font-black" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
										children: isAr ? "عدد الطلبات" : "Orders Count"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setActiveChartMetric("sales"),
										className: `px-2.5 py-1 rounded-lg transition-colors ${activeChartMetric === "sales" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
										children: isAr ? "المبيعات" : "Sales"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setActiveChartMetric("both"),
										className: `px-2.5 py-1 rounded-lg transition-colors ${activeChartMetric === "both" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
										children: isAr ? "المبيعات والأرباح" : "Sales + Profit"
									})
								]
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-full h-72 pt-2",
					dir: "ltr",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
						width: "100%",
						height: "100%",
						children: chartType === "bar" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
							data: activeSalesTrend,
							margin: {
								top: 10,
								right: 12,
								left: 0,
								bottom: 0
							},
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
									strokeDasharray: "3 3",
									stroke: isDark ? "#1e293b" : "#e2e8f0",
									strokeOpacity: isDark ? .85 : .6
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
									dataKey: "displayDate",
									tick: {
										fontSize: 11,
										fill: isDark ? "#b7c6db" : "#64748b"
									},
									axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" },
									tickLine: false
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
									allowDecimals: activeChartMetric !== "orders",
									tick: {
										fontSize: 11,
										fill: isDark ? "#b7c6db" : "#64748b"
									},
									axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" },
									tickLine: false,
									tickFormatter: (val) => activeChartMetric === "orders" ? `${val}` : `${val}`
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
									if (active && payload && payload.length) {
										const item = payload[0].payload;
										const margin = item.sales > 0 ? (item.profit / item.sales * 100).toFixed(1) : "0.0";
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 font-mono border border-slate-700",
											dir: isAr ? "rtl" : "ltr",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-bold text-slate-200 font-sans",
													children: chartGranularity === "weekly" ? `${item.displayDate} (${item.date})` : `${item.weekdayName} · ${item.date}`
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-emerald-400 font-bold",
													children: [
														isAr ? "المبيعات:" : "Sales:",
														" ",
														item.sales.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-indigo-300 font-bold",
													children: [
														isAr ? "الأرباح:" : "Profit:",
														" +",
														item.profit.toFixed(2),
														" ",
														currencySymbol,
														" (",
														margin,
														"%)"
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-amber-400 font-bold font-sans",
													children: [
														isAr ? "عدد الطلبات:" : "Orders:",
														" ",
														item.ordersCount,
														" ",
														isAr ? "طلب" : "orders"
													]
												})
											]
										});
									}
									return null;
								} }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, {
									wrapperStyle: {
										fontSize: 12,
										paddingTop: 10
									},
									formatter: (val) => {
										if (val === "sales") return chartGranularity === "daily" ? isAr ? `المبيعات اليومية (${currencySymbol})` : `Daily Sales (${currencySymbol})` : isAr ? `المبيعات الأسبوعية (${currencySymbol})` : `Weekly Sales (${currencySymbol})`;
										if (val === "profit") return chartGranularity === "daily" ? isAr ? `الأرباح اليومية (${currencySymbol})` : `Daily Profit (${currencySymbol})` : isAr ? `الأرباح الأسبوعية (${currencySymbol})` : `Weekly Profit (${currencySymbol})`;
										if (val === "ordersCount") return chartGranularity === "daily" ? isAr ? "عدد الطلبات اليومية" : "Daily Orders Count" : isAr ? "عدد الطلبات الأسبوعية" : "Weekly Orders Count";
										return val;
									}
								}),
								(activeChartMetric === "both" || activeChartMetric === "sales") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
									dataKey: "sales",
									name: "sales",
									fill: "#059669",
									radius: [
										5,
										5,
										0,
										0
									]
								}),
								(activeChartMetric === "both" || activeChartMetric === "profit") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
									dataKey: "profit",
									name: "profit",
									fill: "#6366f1",
									radius: [
										5,
										5,
										0,
										0
									]
								}),
								activeChartMetric === "orders" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
									dataKey: "ordersCount",
									name: "ordersCount",
									fill: "#f59e0b",
									radius: [
										5,
										5,
										0,
										0
									]
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(LineChart, {
							data: activeSalesTrend,
							margin: {
								top: 10,
								right: 12,
								left: 0,
								bottom: 0
							},
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
									strokeDasharray: "3 3",
									stroke: isDark ? "#1e293b" : "#e2e8f0",
									strokeOpacity: isDark ? .85 : .6
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
									dataKey: "displayDate",
									tick: {
										fontSize: 11,
										fill: isDark ? "#b7c6db" : "#64748b"
									},
									axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" },
									tickLine: false
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
									allowDecimals: activeChartMetric !== "orders",
									tick: {
										fontSize: 11,
										fill: isDark ? "#b7c6db" : "#64748b"
									},
									axisLine: { stroke: isDark ? "#26344a" : "#cbd5e1" },
									tickLine: false,
									tickFormatter: (val) => `${val}`
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: ({ active, payload }) => {
									if (active && payload && payload.length) {
										const item = payload[0].payload;
										const margin = item.sales > 0 ? (item.profit / item.sales * 100).toFixed(1) : "0.0";
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs space-y-1 font-mono border border-slate-700",
											dir: isAr ? "rtl" : "ltr",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-bold text-slate-200 font-sans",
													children: chartGranularity === "weekly" ? `${item.displayDate} (${item.date})` : `${item.weekdayName} · ${item.date}`
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-emerald-400 font-bold",
													children: [
														isAr ? "المبيعات:" : "Sales:",
														" ",
														item.sales.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-indigo-300 font-bold",
													children: [
														isAr ? "الأرباح:" : "Profit:",
														" +",
														item.profit.toFixed(2),
														" ",
														currencySymbol,
														" (",
														margin,
														"%)"
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-amber-400 font-bold font-sans",
													children: [
														isAr ? "عدد الطلبات:" : "Orders:",
														" ",
														item.ordersCount,
														" ",
														isAr ? "طلب" : "orders"
													]
												})
											]
										});
									}
									return null;
								} }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, {
									wrapperStyle: {
										fontSize: 12,
										paddingTop: 10
									},
									formatter: (val) => {
										if (val === "sales") return chartGranularity === "daily" ? isAr ? `المبيعات اليومية (${currencySymbol})` : `Daily Sales (${currencySymbol})` : isAr ? `المبيعات الأسبوعية (${currencySymbol})` : `Weekly Sales (${currencySymbol})`;
										if (val === "profit") return chartGranularity === "daily" ? isAr ? `الأرباح اليومية (${currencySymbol})` : `Daily Profit (${currencySymbol})` : isAr ? `الأرباح الأسبوعية (${currencySymbol})` : `Weekly Profit (${currencySymbol})`;
										if (val === "ordersCount") return chartGranularity === "daily" ? isAr ? "عدد الطلبات اليومية" : "Daily Orders Count" : isAr ? "عدد الطلبات الأسبوعية" : "Weekly Orders Count";
										return val;
									}
								}),
								(activeChartMetric === "both" || activeChartMetric === "sales") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
									type: "monotone",
									dataKey: "sales",
									name: "sales",
									stroke: "#059669",
									strokeWidth: 2.5,
									dot: {
										r: 3,
										fill: "#059669"
									},
									activeDot: {
										r: 6,
										fill: "#047857"
									}
								}),
								(activeChartMetric === "both" || activeChartMetric === "profit") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
									type: "monotone",
									dataKey: "profit",
									name: "profit",
									stroke: "#6366f1",
									strokeWidth: 2.5,
									strokeDasharray: activeChartMetric === "both" ? "4 4" : void 0,
									dot: {
										r: 3,
										fill: "#6366f1"
									},
									activeDot: {
										r: 6,
										fill: "#4f46e5"
									}
								}),
								activeChartMetric === "orders" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
									type: "monotone",
									dataKey: "ordersCount",
									name: "ordersCount",
									stroke: "#f59e0b",
									strokeWidth: 2.5,
									dot: {
										r: 3.5,
										fill: "#f59e0b"
									},
									activeDot: {
										r: 6,
										fill: "#d97706"
									}
								})
							]
						})
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
						className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-4 h-4 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مقارنة النمو المالي: شهر لشهر (MoM) وسنة لسنة (YoY)" : "Financial Growth Comparison: MoM & YoY" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 mt-0.5",
						children: isAr ? `مقارنة أداء المبيعات بين سنة ${periodComparison.curYear} وسنة ${periodComparison.prevYear}` : `Comparing ${periodComparison.curYear} vs ${periodComparison.prevYear} monthly performance`
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2.5 text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-500 font-bold",
									children: isAr ? "نمو هذا الشهر (MoM):" : "MoM Growth:"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono font-black text-slate-900 dark:text-white",
									children: [
										periodComparison.curMonthSales.toFixed(0),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `px-1.5 py-0.5 rounded font-mono text-[10px] font-black ${periodComparison.momPct >= 0 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"}`,
									children: periodComparison.momPct >= 0 ? `+${periodComparison.momPct}%` : `${periodComparison.momPct}%`
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-500 font-bold",
									children: isAr ? "النمو السنوي (YoY):" : "YoY Growth:"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono font-black text-slate-900 dark:text-white",
									children: [
										periodComparison.curYearSales.toFixed(0),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `px-1.5 py-0.5 rounded font-mono text-[10px] font-black ${periodComparison.yoyPct >= 0 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"}`,
									children: periodComparison.yoyPct >= 0 ? `+${periodComparison.yoyPct}%` : `${periodComparison.yoyPct}%`
								})
							]
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-full h-64",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
						width: "100%",
						height: "100%",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
							data: periodComparison.monthlyBuckets,
							margin: {
								top: 8,
								right: 12,
								left: 0,
								bottom: 0
							},
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
									strokeDasharray: "3 3",
									stroke: isDark ? "#1e293b" : "#e2e8f0"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
									dataKey: "month",
									tick: {
										fontSize: 11,
										fill: isDark ? "#b7c6db" : "#64748b"
									}
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, { tick: {
									fontSize: 11,
									fill: isDark ? "#b7c6db" : "#64748b"
								} }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, {}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, { formatter: (val) => val === "currentYear" ? `${periodComparison.curYear}` : `${periodComparison.prevYear}` }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
									dataKey: "currentYear",
									name: "currentYear",
									fill: "#059669",
									radius: [
										4,
										4,
										0,
										0
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
									dataKey: "previousYear",
									name: "previousYear",
									fill: "#94a3b8",
									radius: [
										4,
										4,
										0,
										0
									]
								})
							]
						})
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 lg:grid-cols-2 gap-6",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2 mb-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Award, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المنتجات الأكثر مبيعاً وربحية حسب الفترة" : t.top_products_profit })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-[10px] font-bold",
								children: [
									{
										id: "7d",
										label: isAr ? "7أيام" : "7d"
									},
									{
										id: "30d",
										label: isAr ? "30يوم" : "30d"
									},
									{
										id: "90d",
										label: isAr ? "90يوم" : "90d"
									},
									{
										id: "year",
										label: isAr ? "سنة" : "1Y"
									},
									{
										id: "all",
										label: isAr ? "الكل" : "All"
									}
								].map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setTopProdPeriod(p.id),
									className: `px-2 py-0.5 rounded-lg transition-colors ${topProdPeriod === p.id ? "bg-white dark:bg-slate-900 text-emerald-600 shadow-2xs" : "text-slate-500 dark:text-slate-400"}`,
									children: p.label
								}, p.id))
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-1.5 mb-3 text-[10px] font-bold",
							children: [
								{
									id: "profit",
									label: isAr ? "الأعلى ربحاً" : "Most Profitable"
								},
								{
									id: "qty",
									label: isAr ? "الأكثر مبيعاً (كمية)" : "Best Selling (Qty)"
								},
								{
									id: "sales",
									label: isAr ? "الأعلى مبيعات" : "Top Revenue"
								}
							].map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setTopProdSortBy(s.id),
								className: `px-2.5 py-1 rounded-lg border transition-colors ${topProdSortBy === s.id ? "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"}`,
								children: s.label
							}, s.id))
						}),
						periodFilteredProducts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full h-44 mb-3",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
								width: "100%",
								height: "100%",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
									data: periodFilteredProducts.slice(0, 5),
									margin: {
										top: 4,
										right: 8,
										left: 0,
										bottom: 4
									},
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
											strokeDasharray: "3 3",
											stroke: isDark ? "#1e293b" : "#e2e8f0"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
											dataKey: "name",
											tick: {
												fontSize: 10,
												fill: isDark ? "#b7c6db" : "#64748b"
											},
											tickFormatter: (v) => v.length > 10 ? v.slice(0, 10) + "…" : v
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, { tick: {
											fontSize: 10,
											fill: isDark ? "#b7c6db" : "#64748b"
										} }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, {}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
											dataKey: topProdSortBy,
											fill: topProdSortBy === "qty" ? "#3b82f6" : "#059669",
											radius: [
												4,
												4,
												0,
												0
											]
										})
									]
								})
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-2.5",
							children: periodFilteredProducts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-center py-8 text-slate-400 text-xs",
								children: isAr ? "لا توجد بيانات مبيعات لهذه الفترة" : "No sales recorded in this period"
							}) : periodFilteredProducts.slice(0, 5).map((p, idx) => {
								const marginPct = p.sales > 0 ? (p.profit / p.sales * 100).toFixed(0) : "0";
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-3 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0",
											children: idx + 1
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "truncate",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-bold text-xs text-slate-900 dark:text-white truncate",
												children: p.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[10px] text-slate-400",
												children: [
													p.qty,
													" ",
													isAr ? "مباع" : "units",
													" · ",
													p.sales.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-right rtl:text-left shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-black text-sm text-emerald-600 dark:text-emerald-400 tabular-nums",
											children: [
												"+",
												p.profit.toFixed(2),
												" ",
												currencySymbol
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[10px] font-bold text-slate-400 tabular-nums",
											children: [
												marginPct,
												"% ",
												t.profit_margin
											]
										})]
									})]
								}, idx);
							})
						})
					] })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center justify-between mb-4",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-4 h-4 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.sales_by_payment })]
						})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-3",
						children: [
							{
								id: "cash",
								label: t.cash,
								amount: paymentTotals.cash || 0,
								color: "bg-emerald-500"
							},
							{
								id: "card",
								label: t.card,
								amount: paymentTotals.card || 0,
								color: "bg-blue-500"
							},
							{
								id: "apple_pay",
								label: t.apple_pay,
								amount: paymentTotals.apple_pay || 0,
								color: "bg-purple-500"
							},
							{
								id: "split",
								label: t.split,
								amount: paymentTotals.split || 0,
								color: "bg-amber-500"
							},
							{
								id: "credit",
								label: t.credit,
								amount: paymentTotals.credit || 0,
								color: "bg-amber-600"
							}
						].map((m) => {
							const pct = totalGrossSales > 0 ? (m.amount / totalGrossSales * 100).toFixed(1) : "0";
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between text-xs font-semibold",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-700 dark:text-slate-300",
										children: m.label
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-slate-900 dark:text-white font-mono tabular-nums",
										children: [
											m.amount.toFixed(2),
											" ",
											currencySymbol,
											" (",
											pct,
											"%)"
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: `h-full ${m.color} transition-all duration-500 rounded-full`,
										style: { width: `${pct}%` }
									})
								})]
							}, m.id);
						})
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.vat_tax, " (15%):"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "font-mono font-bold",
							children: [
								totalTaxes.toFixed(2),
								" ",
								currencySymbol
							]
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
						className: "font-extrabold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-5 h-5 text-amber-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جدول المصاريف وصافي الربح" : "Expenses Table & Net Profit" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
						children: isAr ? "سجل المصاريف التشغيلية المخصومة من إجمالي الأرباح لحساب صافي الربح الحقيقي" : "Operating and merchandise expenses deducted from gross profit"
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold",
								children: [
									{
										id: "all",
										label: isAr ? "الكل" : "All"
									},
									{
										id: "today",
										label: isAr ? "اليوم" : "Today"
									},
									{
										id: "month",
										label: isAr ? "هذا الشهر" : "This Month"
									}
								].map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setExpensePeriodFilter(p.id),
									className: `px-3 py-1 rounded-lg transition-colors ${expensePeriodFilter === p.id ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-500 hover:text-slate-900 dark:hover:text-white"}`,
									children: p.label
								}, p.id))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
								value: expenseCatFilter,
								onChange: (e) => setExpenseCatFilter(e.target.value),
								className: "px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-white",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "all",
									children: isAr ? "كل التصنيفات" : "All Categories"
								}), EXPENSE_CATEGORIES.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: c.id,
									children: getExpenseCategoryLabel(c.id, language)
								}, c.id))]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setCurrentTab("expenses"),
								className: "px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors whitespace-nowrap",
								children: isAr ? "+ إضافة مصروف" : "+ Add Expense"
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
						className: "w-full text-xs text-start border-collapse",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
								className: "bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: "#"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "التاريخ" : "Date"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "اسم المصروف" : "Expense Name"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "التصنيف" : "Category"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4",
										children: isAr ? "ملاحظات" : "Notes"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-3 px-4 text-end",
										children: isAr ? "المبلغ" : "Amount"
									})
								] })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
								className: "divide-y divide-slate-100 dark:divide-slate-800",
								children: filteredReportExpenses.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									colSpan: 6,
									className: "py-8 px-4 text-center text-slate-400",
									children: isAr ? "لا توجد مصاريف مطابقة للتصفية الحالية." : "No expenses match the current filter."
								}) }) : filteredReportExpenses.map((exp, idx) => {
									const meta = getExpenseCategoryMeta(exp.category);
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-3 px-4 font-mono tabular-nums text-slate-400 font-bold",
												children: idx + 1
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap",
												children: exp.date ? exp.date.slice(0, 10) : "-"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-3 px-4 font-bold text-slate-900 dark:text-white",
												children: exp.name
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-3 px-4",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${meta.badgeClass}`,
													children: getExpenseCategoryLabel(exp.category, language)
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-3 px-4 text-slate-500 dark:text-slate-400 max-w-[220px] truncate",
												children: exp.notes || "—"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-3 px-4 text-end font-mono tabular-nums font-black text-rose-600 dark:text-rose-400 whitespace-nowrap",
												children: [
													"-",
													Number(exp.amount || 0).toFixed(2),
													" ",
													currencySymbol
												]
											})
										]
									}, exp.id);
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tfoot", {
								className: "bg-slate-50 dark:bg-slate-800/70 border-t-2 border-slate-200 dark:border-slate-700 font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									colSpan: 5,
									className: "py-3 px-4 text-slate-700 dark:text-slate-200",
									children: isAr ? `إجمالي المصاريف (${filteredReportExpenses.length} بند)` : `Total Filtered Expenses (${filteredReportExpenses.length})`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
									className: "py-3 px-4 text-end font-mono tabular-nums text-rose-700 dark:text-rose-400",
									children: [
										"-",
										filteredExpensesSum.toFixed(2),
										" ",
										currencySymbol
									]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
									className: "bg-emerald-50/70 dark:bg-emerald-950/30 border-t border-emerald-200 dark:border-emerald-800/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										colSpan: 5,
										className: "py-3 px-4 text-emerald-900 dark:text-emerald-200 font-black",
										children: isAr ? `صافي الربح التشغيلي = أرباح البيع (+${totalProfit.toFixed(2)}) - مصاريف التشغيل (${expenseMetrics.operatingAllTimeTotal.toFixed(2)})` : `Net Profit = Gross Profit (+${totalProfit.toFixed(2)}) - Operating Expenses (${expenseMetrics.operatingAllTimeTotal.toFixed(2)})`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
										className: `py-3 px-4 text-end font-mono tabular-nums font-black ${netProfitAfterExpenses >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
										children: [
											netProfitAfterExpenses >= 0 ? "+" : "",
											netProfitAfterExpenses.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								})]
							})
						]
					})
				})]
			}),
			(() => {
				const qOrder = {
					Q1: 1,
					Q2: 2,
					Q3: 3,
					Q4: 4
				};
				const cpuChartRows = [...cpuRecords].sort((a, b) => a.year - b.year || (qOrder[a.quarter] || 0) - (qOrder[b.quarter] || 0)).map((r) => ({
					period: `${r.year} ${r.quarter}`,
					tax: Number(r.calculatedTax.toFixed(2)),
					amo: Number(r.quarterlyAmo.toFixed(2)),
					retirement: r.retirementEnabled ? Number(r.quarterlyRetirement.toFixed(2)) : 0,
					total: Number(r.totalDue.toFixed(2))
				}));
				const sumTax = cpuChartRows.reduce((s, r) => s + r.tax, 0);
				const sumAmo = cpuChartRows.reduce((s, r) => s + r.amo, 0);
				const sumRet = cpuChartRows.reduce((s, r) => s + r.retirement, 0);
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "font-extrabold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-5 h-5 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رسم بياني للضريبة والاشتراكات (CPU · AMO · CNSS)" : "Tax & Subscriptions Chart (CPU · AMO · CNSS)" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
								children: isAr ? "متابعة الضريبة المهنية واشتراكات الصحة والتقاعد عبر التريمسترات" : "Quarterly breakdown of CPU Tax, AMO Health & CNSS Retirement"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setCurrentTab("cpu_tax"),
								className: "px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح قسم ضرائبي CPU" : "Open CPU Tax" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3.5 h-3.5" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-blue-700 dark:text-blue-300",
										children: isAr ? "ضريبة CPU" : "CPU Tax"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-mono font-black text-base text-slate-900 dark:text-white mt-0.5 tabular-nums",
										children: [
											sumTax.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-amber-700 dark:text-amber-300",
										children: isAr ? "اشتراك الصحة AMO" : "AMO Health"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-mono font-black text-base text-slate-900 dark:text-white mt-0.5 tabular-nums",
										children: [
											sumAmo.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/70 dark:border-violet-900/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-violet-700 dark:text-violet-300",
										children: isAr ? "اشتراك التقاعد CNSS" : "CNSS Retirement"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-mono font-black text-base text-slate-900 dark:text-white mt-0.5 tabular-nums",
										children: [
											sumRet.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-slate-600 dark:text-slate-400",
										children: isAr ? "ضريبة القيمة المضافة VAT (المبيعات)" : "Sales VAT Collected"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-mono font-black text-base text-slate-900 dark:text-white mt-0.5 tabular-nums",
										children: [
											totalTaxes.toFixed(2),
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
							children: cpuChartRows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "h-full flex items-center justify-center text-xs text-slate-400",
								children: isAr ? "لا توجد تريمسترات مسجلة بعد" : "No CPU quarters recorded yet"
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
								width: "100%",
								height: "100%",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(BarChart, {
									data: cpuChartRows,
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
											strokeOpacity: isDark ? .85 : .6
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
															isAr ? "الإجمالي:" : "Total:",
															" ",
															d.total.toFixed(2),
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
											stackId: "a",
											name: isAr ? "الضريبة CPU" : "CPU Tax",
											fill: "#2563eb"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
											dataKey: "amo",
											stackId: "a",
											name: isAr ? "اشتراك الصحة AMO" : "AMO",
											fill: "#f59e0b"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bar, {
											dataKey: "retirement",
											stackId: "a",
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
				});
			})(),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ZakatCalculatorSection, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DailySalesReportModal, {
				isOpen: showReportModal,
				onClose: () => setShowReportModal(false)
			})
		]
	});
};
export { AnalyticsView };
