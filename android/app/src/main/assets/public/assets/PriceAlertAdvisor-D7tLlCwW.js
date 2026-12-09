import "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { An as Coins, Hn as CircleCheck, M as Sparkles, at as Plus, x as TriangleAlert } from "./vendor-ui-cArkjv07.js";
import { ht as formatMoroccanPriceTranslation, mt as evaluatePriceAlert, pt as detectCentimeChoices } from "./PosContext-D12rrcE0.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
require_react();
var import_jsx_runtime = require_jsx_runtime();
var PriceAlertAdvisor = ({ costPrice, sellPrice, currencySymbol = "د.م", isAr = true, onApplyChoice }) => {
	const safeCost = Number.isFinite(costPrice) && costPrice > 0 ? costPrice : 0;
	const safeSell = Number.isFinite(sellPrice) && sellPrice > 0 ? sellPrice : 0;
	const costTr = formatMoroccanPriceTranslation(safeCost);
	const sellTr = formatMoroccanPriceTranslation(safeSell);
	const { status, profit } = evaluatePriceAlert(safeCost, safeSell);
	const centimeChoice = detectCentimeChoices(safeCost, safeSell);
	if (safeCost === 0 && safeSell === 0) return null;
	const suggestedPrice = Number((safeCost + 1).toFixed(2));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-2.5 text-xs",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-3 rounded-xl bg-slate-100/90 dark:bg-slate-800/75 border border-slate-200 dark:border-slate-700 space-y-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5 font-extrabold text-slate-700 dark:text-slate-200",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Coins, { className: "w-3.5 h-3.5 text-amber-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الترجمة بالدرهم والسنتيم والريال:" : "Moroccan Currency Breakdown:" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-bold tabular-nums",
					children: [safeCost > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-slate-500 dark:text-slate-400",
								children: [isAr ? "الشراء:" : "Cost:", " "]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-900 dark:text-white",
								children: costTr.dhLabel
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-400 mx-1",
								children: "·"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-amber-700 dark:text-amber-300",
								children: costTr.centimesLabel
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-400 mx-1",
								children: "·"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-indigo-700 dark:text-indigo-300",
								children: costTr.rialLabel
							})
						]
					}), safeSell > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-slate-500 dark:text-slate-400",
								children: [isAr ? "البيع:" : "Sell:", " "]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-emerald-700 dark:text-emerald-300",
								children: sellTr.dhLabel
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-400 mx-1",
								children: "·"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-amber-700 dark:text-amber-300",
								children: sellTr.centimesLabel
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-400 mx-1",
								children: "·"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-indigo-700 dark:text-indigo-300",
								children: sellTr.rialLabel
							})
						]
					})]
				})]
			}),
			centimeChoice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-700 space-y-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5 font-black text-amber-900 dark:text-amber-200",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: centimeChoice.prompt })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => onApplyChoice(centimeChoice.option1Patch),
						className: "min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition-colors shadow-2xs",
						children: centimeChoice.option1Label
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => onApplyChoice(centimeChoice.option2Patch),
						className: "min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-amber-300 dark:border-amber-700 text-slate-900 dark:text-white font-black text-xs transition-colors",
						children: centimeChoice.option2Label
					})]
				})]
			}),
			status === "loss" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-3 rounded-xl bg-rose-50 dark:bg-rose-950/45 border-2 border-rose-400 dark:border-rose-700 space-y-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-start justify-between gap-2",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-0.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "font-black text-rose-800 dark:text-rose-200",
								children: isAr ? `⚠️ راك كتبيع بالخسارة! (${profit.toFixed(2)} ${currencySymbol})` : `⚠️ Selling at a loss (${profit.toFixed(2)} ${currencySymbol})`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-rose-700/90 dark:text-rose-300",
								children: isAr ? "تنبيه الأثمنة ما كيمنعكش من الحفظ، غير كيعلمك قبل ما تسجل." : "Non-blocking price warning — you can still save or fix below."
							})]
						})]
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => onApplyChoice({ price: suggestedPrice }),
					className: "w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 stroke-[3]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `واخا زيد درهم (بيع بـ ${suggestedPrice} ${currencySymbol})` : `Add +1 ${currencySymbol} (${suggestedPrice} ${currencySymbol})` })]
				})]
			}),
			status === "zero_profit" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-3 rounded-xl bg-amber-50 dark:bg-amber-950/45 border-2 border-amber-400 dark:border-amber-700 space-y-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-0.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "font-black text-amber-900 dark:text-amber-200",
							children: isAr ? `⚠️ كتبيع بنفس ثمن الشراء (بلا ربح: 0.00 ${currencySymbol})` : "⚠️ Zero profit: sell price equals cost price"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] font-bold text-amber-800/90 dark:text-amber-300",
							children: isAr ? "ما كيمنعكش من التسجيل، غير كينبهك." : "Non-blocking notice — you may still save or bump the price."
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => onApplyChoice({ price: suggestedPrice }),
					className: "w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 stroke-[3]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `واخا زيد درهم (بيع بـ ${suggestedPrice} ${currencySymbol})` : `Add +1 ${currencySymbol} (${suggestedPrice} ${currencySymbol})` })]
				})]
			}),
			status === "healthy" && safeCost > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-black flex items-center justify-between gap-2 tabular-nums",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "flex items-center gap-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مزيان! كاين ربح:" : "Healthy profit:" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
					"+",
					profit.toFixed(2),
					" ",
					currencySymbol
				] })]
			})
		]
	});
};
export { PriceAlertAdvisor as t };
