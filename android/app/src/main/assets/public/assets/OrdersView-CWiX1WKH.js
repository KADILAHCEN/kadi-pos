import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Cn as formatYMDWithArabicDay, Dn as toLocalDateYMD, En as searchInvoicesAndDays, Fn as extractInvoiceLocalDateYMD, Mn as calculateOrderSalesMetrics, On as toLocalTimeHM, Sn as formatYMDToDisplayDMY, Tn as resolveOrderPaymentStatus, _n as buildDayCalendar, bn as combineLocalDateAndTimeToIso, cn as playSound, gn as CALENDAR_WEEKDAY_HEADERS_AR, gt as isPriceBelowCost, hn as ARABIC_MONTHS, kn as buildProductCostMap, lt as LOSS_SALE_ERROR_MSG, n as usePos, vn as buildMonthSummaries, wn as getDayInvoicesSortedMorningToNight, xn as formatOrderTimeHM, xt as sanitizeDecimalInput, yn as buildYearSummaries, yt as parseMoroccanNumber } from "./PosContext-Dmm9MgFt.js";
import { ReceiptModal } from "./ReceiptModal-DK9esqUF.js";
import { w as generateAndDownloadDetailedInvoicePdf, y as downloadAndSendInvoiceViaWhatsApp } from "./index-BVQnimW_.js";
import { c as exportOrdersToExcel, l as exportOrdersToPdf } from "./exportReports-C1dpDT-H.js";
import { Gn as CircleCheck, Gt as Landmark, K as Search, Ln as Clock, N as Sparkles, On as Database, Q as RotateCcw, Qn as ChartPie, Qt as History, S as TrendingUp, Tn as Download, Yn as ChevronLeft, Zn as Check, dt as Pencil, et as RefreshCw, gr as Banknote, it as Printer, kn as CreditCard, kt as MessageCircle, m as UserPlus, mn as FileSpreadsheet, ot as Plus, p as User, pn as FileText, qn as CircleAlert, r as X, tr as Calendar, tt as Receipt, w as Trash2, wr as ArrowLeftRight, wt as Minus } from "./vendor-ui-BYzNiyuv.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
import { t as EditOrderModal } from "./EditOrderModal-BZOc5Cgg.js";
import { n as ClearAllInvoicesModal, t as InvoicesTrashModal } from "./InvoicesTrashModal-dt4c-xTz.js";
import { t as AccountingTvaExportModal } from "./AccountingTvaExportModal-BuUMup9Y.js";
// src/components/orders/ReturnExchangeModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ReturnExchangeModal = ({ order, isOpen, onClose, onSuccess }) => {
	const { products, currencySymbol, language, processReturnAndExchange } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [returnQtyMap, setReturnQtyMap] = (0, import_react.useState)({});
	const [replacementItems, setReplacementItems] = (0, import_react.useState)([]);
	const [replacementSearch, setReplacementSearch] = (0, import_react.useState)("");
	const [settleMethod, setSettleMethod] = (0, import_react.useState)("cash");
	const [note, setNote] = (0, import_react.useState)("");
	const [errorMsg, setErrorMsg] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		if (!isOpen || !order) return;
		setReturnQtyMap({});
		setReplacementItems([]);
		setReplacementSearch("");
		setSettleMethod(order.paymentMethod === "credit" ? "credit" : "cash");
		setNote("");
		setErrorMsg(null);
	}, [isOpen, order]);
	const availableReplacements = (0, import_react.useMemo)(() => {
		const q = replacementSearch.trim().toLowerCase();
		return products.filter((p) => p.stock > 0).filter((p) => {
			if (!q) return true;
			return p.name.toLowerCase().includes(q) || (p.barcode || "").toLowerCase().includes(q) || (p.sku || "").toLowerCase().includes(q);
		}).slice(0, 24);
	}, [products, replacementSearch]);
	const returnSummary = (0, import_react.useMemo)(() => {
		if (!order) return {
			refundedValue: 0,
			returnedUnits: 0
		};
		let refundedValue = 0;
		let returnedUnits = 0;
		order.items.forEach((it) => {
			const maxRet = Math.max(0, it.quantity - (it.returnedQty || 0));
			const qty = Math.max(0, Math.min(maxRet, returnQtyMap[it.productId] || 0));
			if (qty > 0) {
				const unitEffective = it.quantity > 0 ? it.total / it.quantity : it.price;
				refundedValue += unitEffective * qty;
				returnedUnits += qty;
			}
		});
		return {
			refundedValue: Number(refundedValue.toFixed(2)),
			returnedUnits
		};
	}, [order, returnQtyMap]);
	const replacementValue = (0, import_react.useMemo)(() => Number(replacementItems.reduce((sum, r) => sum + r.product.price * r.quantity, 0).toFixed(2)), [replacementItems]);
	const netDifference = Number((replacementValue - returnSummary.refundedValue).toFixed(2));
	(0, import_react.useEffect)(() => {
		if (Math.abs(netDifference) < .01 && returnSummary.returnedUnits > 0) setSettleMethod("exchange_even");
		else if (settleMethod === "exchange_even") setSettleMethod(order?.paymentMethod === "credit" ? "credit" : "cash");
	}, [
		netDifference,
		returnSummary.returnedUnits,
		settleMethod,
		order?.paymentMethod
	]);
	if (!isOpen || !order) return null;
	const setItemReturnQty = (productId, nextQty, maxQty, isWeight) => {
		const clean = isWeight ? Math.max(0, Math.min(maxQty, Number(nextQty.toFixed(3)))) : Math.max(0, Math.min(maxQty, Math.round(nextQty)));
		setReturnQtyMap((prev) => ({
			...prev,
			[productId]: clean
		}));
	};
	const addReplacement = (prod) => {
		setReplacementItems((prev) => {
			const idx = prev.findIndex((r) => r.product.id === prod.id);
			if (idx >= 0) {
				const nextQty = Math.min(prod.stock, prev[idx].quantity + 1);
				return prev.map((r, i) => i === idx ? {
					...r,
					quantity: nextQty
				} : r);
			}
			return [...prev, {
				product: prod,
				quantity: Math.min(prod.stock, 1)
			}];
		});
	};
	const updateReplacementQty = (productId, qty, maxStock) => {
		const clean = Math.max(0, Math.min(maxStock, qty));
		if (clean <= 0) setReplacementItems((prev) => prev.filter((r) => r.product.id !== productId));
		else setReplacementItems((prev) => prev.map((r) => r.product.id === productId ? {
			...r,
			quantity: clean
		} : r));
	};
	const handleConfirm = () => {
		const returnSelections = Object.entries(returnQtyMap).filter(([, qty]) => qty > 0).map(([productId, quantity]) => ({
			productId,
			quantity
		}));
		if (returnSelections.length === 0 && replacementItems.length === 0) {
			setErrorMsg(isAr ? "يرجى تحديد كمية سلعة واحدة على الأقل للإرجاع أو الاستبدال." : "Sélectionnez au moins un article à retourner ou échanger.");
			return;
		}
		const res = processReturnAndExchange({
			orderId: order.id,
			returnSelections,
			replacementItems,
			settleMethod: Math.abs(netDifference) < .01 ? "exchange_even" : settleMethod,
			note: note.trim() || void 0
		});
		if (!res.success) {
			setErrorMsg(res.message);
			return;
		}
		onSuccess?.(res.message);
		onClose();
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 backdrop-blur-xs",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-4xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeftRight, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-base sm:text-lg font-black text-slate-900 dark:text-white truncate",
								children: isAr ? `إرجاع جزئي أو استبدال — ${order.orderNumber}` : isFr ? `Retour / Échange — ${order.orderNumber}` : `Return & Exchange — ${order.orderNumber}`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-slate-400 truncate",
								children: (order.customerName || (isAr ? "عميل نقدي" : "Comptoir")) + " · " + new Date(order.date).toLocaleDateString()
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
						"aria-label": "Close",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-5 space-y-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 lg:grid-cols-2 gap-5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-extrabold text-slate-800 dark:text-slate-200",
									children: isAr ? "1. السلع المرجعة من الفاتورة" : "1. Articles à retourner"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto",
									children: order.items.map((item) => {
										const alreadyReturned = item.returnedQty || 0;
										const maxReturnable = Math.max(0, Number((item.quantity - alreadyReturned).toFixed(3)));
										const selectedQty = returnQtyMap[item.productId] || 0;
										const isWeight = item.unitType === "kg" || item.unitType === "gram" || item.unitType === "liter";
										const step = item.unitType === "gram" ? 10 : isWeight ? .25 : 1;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 flex items-center justify-between gap-2 text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0 flex-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-bold text-slate-900 dark:text-white truncate",
													children: item.productName
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums",
													children: [
														isAr ? "مباع:" : "Vendu:",
														" ",
														item.quantity,
														" ·",
														" ",
														alreadyReturned > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-amber-600 dark:text-amber-400",
															children: isAr ? `مرجع سابقاً: ${alreadyReturned} · ` : `Déjà ret.: ${alreadyReturned} · `
														}),
														item.price.toFixed(2),
														" ",
														currencySymbol
													]
												})]
											}), maxReturnable <= 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] font-bold text-slate-400 shrink-0",
												children: isAr ? "مرجع بالكامل" : "Tout retourné"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1 shrink-0",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setItemReturnQty(item.productId, selectedQty - step, maxReturnable, isWeight),
														className: "w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "number",
														min: 0,
														max: maxReturnable,
														step: isWeight ? "0.01" : "1",
														value: selectedQty,
														onChange: (e) => setItemReturnQty(item.productId, Number(e.target.value) || 0, maxReturnable, isWeight),
														className: "w-14 py-1 text-center font-mono tabular-nums font-bold text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setItemReturnQty(item.productId, selectedQty + step, maxReturnable, isWeight),
														className: "w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" })
													})
												]
											})]
										}, item.productId);
									})
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-extrabold text-slate-800 dark:text-slate-200",
										children: isAr ? "2. سلع الاستبدال (اختياري)" : "2. Articles de remplacement (optionnel)"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: replacementSearch,
											onChange: (e) => setReplacementSearch(e.target.value),
											placeholder: isAr ? "أضف سلعة بديلة بالاسم أو الباركود..." : "Ajouter article de remplacement...",
											className: "w-full ps-9 pe-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800",
										children: availableReplacements.map((prod) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => addReplacement(prod),
											className: "w-full px-3 py-1.5 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-semibold text-slate-800 dark:text-slate-200 truncate",
												children: prod.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold shrink-0",
												children: [
													"+ ",
													prod.price.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}, prod.id))
									}),
									replacementItems.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 rounded-xl divide-y divide-emerald-100 dark:divide-emerald-900/40",
										children: replacementItems.map(({ product, quantity }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "px-3 py-2 flex items-center justify-between gap-2 text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0 flex-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-bold text-slate-900 dark:text-white truncate",
													children: product.name
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[11px] font-mono tabular-nums text-slate-500",
													children: [
														product.price.toFixed(2),
														" × ",
														quantity,
														" = ",
														(product.price * quantity).toFixed(2),
														" ",
														currencySymbol
													]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1 shrink-0",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => updateReplacementQty(product.id, quantity - 1, product.stock),
														className: "w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "w-8 text-center font-mono tabular-nums font-bold",
														children: quantity
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => updateReplacementQty(product.id, quantity + 1, product.stock),
														className: "w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => updateReplacementQty(product.id, 0, product.stock),
														className: "p-1 text-rose-500 hover:text-rose-600",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
													})
												]
											})]
										}, product.id))
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500 dark:text-slate-400",
											children: isAr ? "قيمة المرجوعات" : "Valeur retournée"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-mono tabular-nums text-base font-black text-rose-600 dark:text-rose-400 mt-0.5",
											children: [
												returnSummary.refundedValue.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500 dark:text-slate-400",
											children: isAr ? "قيمة سلع الاستبدال" : "Valeur remplacement"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-mono tabular-nums text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5",
											children: [
												replacementValue.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-slate-500 dark:text-slate-400",
											children: netDifference > 0 ? isAr ? "فرق إضافي يؤديه الزبون" : "Reste à payer par le client" : netDifference < 0 ? isAr ? "مبلغ مسترجع للزبون" : "Montant à rembourser" : isAr ? "استبدال متعادل" : "Échange équilibré"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `font-mono tabular-nums text-base font-black mt-0.5 ${netDifference > 0 ? "text-emerald-700 dark:text-emerald-400" : netDifference < 0 ? "text-amber-700 dark:text-amber-400" : "text-slate-700 dark:text-slate-200"}`,
											children: [
												Math.abs(netDifference).toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
									children: isAr ? "طريقة تسوية الفرق" : "Mode de règlement"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setSettleMethod("cash"),
										className: `flex-1 py-2 px-2 rounded-xl text-xs font-bold border transition-colors ${settleMethod === "cash" ? "bg-slate-900 dark:bg-emerald-600 border-slate-900 dark:border-emerald-600 text-white" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
										children: isAr ? "نقداً (الصندوق)" : "Espèces"
									}), order.customerId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setSettleMethod("credit"),
										className: `flex-1 py-2 px-2 rounded-xl text-xs font-bold border transition-colors ${settleMethod === "credit" ? "bg-amber-600 border-amber-600 text-white" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
										children: isAr ? "حساب الكريدي" : "Compte Crédit"
									})]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
									children: isAr ? "ملاحظة السبب (اختياري)" : "Motif (optionnel)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: note,
									onChange: (e) => setNote(e.target.value),
									placeholder: isAr ? "مثال: تغيير المقاس أو انتهاء الصلاحية..." : "Ex: échange taille...",
									className: "w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
								})] })]
							})]
						}),
						errorMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300",
							children: errorMsg
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-end gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800",
						children: isAr ? "إلغاء" : "Annuler"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: handleConfirm,
						className: "px-5 py-2 rounded-xl text-xs sm:text-sm font-black bg-amber-600 hover:bg-amber-700 text-white transition-colors",
						children: isAr ? "تأكيد الإرجاع والاستبدال" : "Valider Retour / Échange"
					})]
				})
			]
		})
	});
};
// src/components/orders/CreateInvoiceModal.tsx
var CreateInvoiceModal = ({ isOpen, initialDateYmd, onClose, onCreated }) => {
	const { products, customers, addCustomer, createManualInvoice, currencySymbol, settings } = usePos();
	const [useCustomDate, setUseCustomDate] = (0, import_react.useState)(false);
	const [dateYmd, setDateYmd] = (0, import_react.useState)(() => toLocalDateYMD());
	const [timeHm, setTimeHm] = (0, import_react.useState)(() => toLocalTimeHM());
	const [customerName, setCustomerName] = (0, import_react.useState)("");
	const [selectedCustomerId, setSelectedCustomerId] = (0, import_react.useState)(void 0);
	const [selectedCustomerPhone, setSelectedCustomerPhone] = (0, import_react.useState)(void 0);
	const [showCustList, setShowCustList] = (0, import_react.useState)(false);
	const [showQuickNewCust, setShowQuickNewCust] = (0, import_react.useState)(false);
	const [newCustName, setNewCustName] = (0, import_react.useState)("");
	const [newCustPhone, setNewCustPhone] = (0, import_react.useState)("");
	const [paymentStatus, setPaymentStatus] = (0, import_react.useState)("paid");
	const [paidMethod, setPaidMethod] = (0, import_react.useState)("cash");
	const [paidAmountInput, setPaidAmountInput] = (0, import_react.useState)("");
	const [itemSearch, setItemSearch] = (0, import_react.useState)("");
	const [showProdDropdown, setShowProdDropdown] = (0, import_react.useState)(false);
	const [selectedProd, setSelectedProd] = (0, import_react.useState)(null);
	const [itemPriceInput, setItemPriceInput] = (0, import_react.useState)("");
	const [itemQtyInput, setItemQtyInput] = (0, import_react.useState)("1");
	const [itemUnit, setItemUnit] = (0, import_react.useState)("piece");
	const [lines, setLines] = (0, import_react.useState)([]);
	const [useTax, setUseTax] = (0, import_react.useState)(false);
	const [taxRateInput, setTaxRateInput] = (0, import_react.useState)("20");
	const [note, setNote] = (0, import_react.useState)("");
	const [errorMsg, setErrorMsg] = (0, import_react.useState)(null);
	const searchInputRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (!isOpen) return;
		const today = toLocalDateYMD();
		const targetDay = initialDateYmd && /^\d{4}-\d{2}-\d{2}$/.test(initialDateYmd) ? initialDateYmd : today;
		setDateYmd(targetDay);
		setTimeHm(toLocalTimeHM());
		setUseCustomDate(targetDay !== today);
		setCustomerName("");
		setSelectedCustomerId(void 0);
		setSelectedCustomerPhone(void 0);
		setShowCustList(false);
		setShowQuickNewCust(false);
		setNewCustName("");
		setNewCustPhone("");
		setPaymentStatus("paid");
		setPaidMethod("cash");
		setPaidAmountInput("");
		setItemSearch("");
		setSelectedProd(null);
		setItemPriceInput("");
		setItemQtyInput("1");
		setItemUnit("piece");
		setLines([]);
		setUseTax(false);
		setTaxRateInput("20");
		setNote("");
		setErrorMsg(null);
	}, [isOpen, initialDateYmd]);
	const filteredCustomers = (0, import_react.useMemo)(() => {
		const q = customerName.trim().toLowerCase();
		if (!q) return customers.slice(0, 8);
		return customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone && c.phone.toLowerCase().includes(q)).slice(0, 8);
	}, [customers, customerName]);
	const filteredProducts = (0, import_react.useMemo)(() => {
		const q = itemSearch.trim().toLowerCase();
		if (!q) return products.slice(0, 10);
		return products.filter((p) => p.name.toLowerCase().includes(q) || p.nameEn && p.nameEn.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode && p.barcode.toLowerCase().includes(q)).slice(0, 12);
	}, [products, itemSearch]);
	const subtotal = (0, import_react.useMemo)(() => Number(lines.reduce((s, it) => s + it.price * it.quantity, 0).toFixed(2)), [lines]);
	const taxRatePct = (0, import_react.useMemo)(() => {
		if (!useTax) return 0;
		const parsed = parseMoroccanNumber(taxRateInput);
		if (!Number.isFinite(parsed) || parsed < 0) return 0;
		return Math.min(100, parsed);
	}, [useTax, taxRateInput]);
	const taxTotal = (0, import_react.useMemo)(() => Number((subtotal * (taxRatePct / 100)).toFixed(2)), [subtotal, taxRatePct]);
	const grandTotal = (0, import_react.useMemo)(() => Number((subtotal + taxTotal).toFixed(2)), [subtotal, taxTotal]);
	const parsedPartialPaid = (0, import_react.useMemo)(() => {
		if (paymentStatus === "paid") return grandTotal;
		if (paymentStatus === "credit") return 0;
		const parsed = parseMoroccanNumber(paidAmountInput);
		if (!Number.isFinite(parsed) || parsed < 0) return 0;
		return Number(Math.min(grandTotal, parsed).toFixed(2));
	}, [
		paymentStatus,
		paidAmountInput,
		grandTotal
	]);
	const remainingDebt = (0, import_react.useMemo)(() => Number(Math.max(0, grandTotal - parsedPartialPaid).toFixed(2)), [grandTotal, parsedPartialPaid]);
	if (!isOpen) return null;
	const pushProductToLines = (prod, qty = 1, customPrice) => {
		const unitPrice = customPrice !== void 0 ? customPrice : prod.price;
		if (isPriceBelowCost(unitPrice, prod.costPrice || 0)) {
			setErrorMsg(LOSS_SALE_ERROR_MSG);
			if (settings.enableSoundEffects) playSound("error");
			return;
		}
		setLines((prev) => {
			const idx = prev.findIndex((l) => l.productId === prod.id && l.price === Number(unitPrice.toFixed(2)));
			if (idx !== -1) return prev.map((l, i) => i === idx ? {
				...l,
				quantity: Number((l.quantity + qty).toFixed(3))
			} : l);
			return [...prev, {
				id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
				productId: prod.id,
				name: prod.name,
				price: Number(unitPrice.toFixed(2)),
				costPrice: Number((prod.costPrice || 0).toFixed(2)),
				quantity: Number(qty.toFixed(3)),
				unitType: prod.unitType || "piece"
			}];
		});
		setItemSearch("");
		setSelectedProd(null);
		setItemPriceInput("");
		setItemQtyInput("1");
		setShowProdDropdown(false);
		setErrorMsg(null);
		if (settings.enableSoundEffects) playSound("beep");
		window.setTimeout(() => searchInputRef.current?.focus(), 10);
	};
	const handleAddLineClick = () => {
		setErrorMsg(null);
		const qty = parseMoroccanNumber(itemQtyInput);
		const validQty = Number.isFinite(qty) && qty > 0 ? qty : 1;
		const enteredPrice = parseMoroccanNumber(itemPriceInput);
		if (selectedProd) {
			const finalPrice = itemPriceInput.trim() && Number.isFinite(enteredPrice) && enteredPrice > 0 ? enteredPrice : selectedProd.price;
			pushProductToLines(selectedProd, validQty, finalPrice);
			return;
		}
		const cleanName = itemSearch.trim();
		if (!cleanName) {
			setErrorMsg("أدخل اسم المنتوج أو اختره من القائمة");
			return;
		}
		const matched = products.find((p) => p.name.trim().toLowerCase() === cleanName.toLowerCase() || p.barcode && p.barcode.trim().toLowerCase() === cleanName.toLowerCase());
		if (matched) {
			const finalPrice = itemPriceInput.trim() && Number.isFinite(enteredPrice) && enteredPrice > 0 ? enteredPrice : matched.price;
			pushProductToLines(matched, validQty, finalPrice);
			return;
		}
		if (!itemPriceInput.trim() || !Number.isFinite(enteredPrice) || enteredPrice <= 0) {
			setErrorMsg("أدخل ثمن البيع الصحيح للسلعة");
			return;
		}
		setLines((prev) => [...prev, {
			id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
			name: cleanName,
			price: Number(enteredPrice.toFixed(2)),
			costPrice: 0,
			quantity: Number(validQty.toFixed(3)),
			unitType: itemUnit
		}]);
		setItemSearch("");
		setItemPriceInput("");
		setItemQtyInput("1");
		setShowProdDropdown(false);
		if (settings.enableSoundEffects) playSound("beep");
		window.setTimeout(() => searchInputRef.current?.focus(), 10);
	};
	const handleQuickCreateCustomer = (e) => {
		e.preventDefault();
		const n = newCustName.trim();
		const p = newCustPhone.trim();
		if (!n || !p) return;
		const created = addCustomer({
			name: n,
			phone: p
		});
		setCustomerName(created.name);
		setSelectedCustomerId(created.id);
		setSelectedCustomerPhone(created.phone);
		setShowQuickNewCust(false);
		setNewCustName("");
		setNewCustPhone("");
	};
	const handleSubmit = (e) => {
		e.preventDefault();
		setErrorMsg(null);
		if (lines.length === 0) {
			setErrorMsg("أضف سلعة واحدة على الأقل قبل حفظ الفاتورة");
			if (settings.enableSoundEffects) playSound("error");
			return;
		}
		const cleanCust = customerName.trim();
		if ((paymentStatus === "credit" || paymentStatus === "partial") && !cleanCust) {
			setErrorMsg("أدخل اسم الزبون لتسجيل الفاتورة بالكريدي أو الدفع الجزئي");
			if (settings.enableSoundEffects) playSound("error");
			return;
		}
		if (paymentStatus === "partial" && (parsedPartialPaid <= 0 || parsedPartialPaid >= grandTotal)) {
			if (parsedPartialPaid <= 0) {
				setErrorMsg("في الدفع الجزئي يجب إدخال المبلغ المدفوع أكبر من 0 (أو اختر كريدي)");
				return;
			}
		}
		const customDateIso = combineLocalDateAndTimeToIso(dateYmd, timeHm);
		const created = createManualInvoice({
			customerId: selectedCustomerId,
			customerName: cleanCust || void 0,
			customerPhone: selectedCustomerPhone,
			paymentMethod: paymentStatus === "credit" ? "credit" : paymentStatus === "partial" ? "split" : paidMethod,
			paymentStatus,
			paidAmount: parsedPartialPaid,
			customDate: customDateIso,
			items: lines.map((it) => ({
				name: it.name,
				price: it.price,
				quantity: it.quantity,
				unitType: it.unitType
			})),
			taxRatePct,
			note: note.trim() || void 0
		});
		if (settings.enableSoundEffects) playSound("success");
		onCreated?.(created);
		onClose();
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		dir: "rtl",
		className: "fixed inset-0 z-[75] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150",
		onClick: onClose,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
			onSubmit: handleSubmit,
			onClick: (e) => e.stopPropagation(),
			className: "w-full max-w-3xl max-h-[94dvh] bg-slate-900 text-slate-100 rounded-3xl border border-slate-800 shadow-2xl flex flex-col overflow-hidden",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-4 border-b border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-black text-base text-white truncate",
								children: "+ فاتورة جديدة"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-400 truncate",
								children: "تسجيل فاتورة كاش أو كريدي مع إمكانية تعديل التاريخ يدوياً"
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors shrink-0",
						"aria-label": "إغلاق",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-5 space-y-4",
					children: [
						errorMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							role: "alert",
							className: "p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-4 h-4 text-rose-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: errorMsg })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 md:grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-xs font-black text-slate-200 flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "تعديل التاريخ" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setUseCustomDate((v) => !v),
											className: `px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${useCustomDate ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300" : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"}`,
											children: useCustomDate ? "مفعل · تاريخ مخصص" : "تغيير التاريخ يدوياً"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[10px] font-bold text-slate-400 mb-1",
											children: "التاريخ"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "date",
											value: dateYmd,
											onChange: (e) => {
												setDateYmd(e.target.value);
												setUseCustomDate(true);
											},
											className: "w-full px-2.5 py-2 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[10px] font-bold text-slate-400 mb-1",
											children: "الساعة"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "time",
												value: timeHm,
												onChange: (e) => setTimeHm(e.target.value),
												className: "w-full ps-8 pe-2.5 py-2 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
											})]
										})] })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] font-bold text-emerald-400 tabular-nums",
										children: ["ستُحفظ الفاتورة في يوم: ", formatYMDWithArabicDay(dateYmd)]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5 relative",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-xs font-black text-slate-200 flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-4 h-4 text-sky-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الزبون" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setShowQuickNewCust((v) => !v),
											className: "px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-[11px] font-bold flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserPlus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "+ زبون جديد" })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: customerName,
										onFocus: () => setShowCustList(true),
										onBlur: () => setTimeout(() => setShowCustList(false), 180),
										onChange: (e) => {
											setCustomerName(e.target.value);
											setSelectedCustomerId(void 0);
											setSelectedCustomerPhone(void 0);
											setShowCustList(true);
										},
										placeholder: "اكتب اسم الزبون أو اختر من القائمة (مطلوب للكريدي)...",
										className: "w-full px-3 py-2 text-xs font-semibold bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
									}),
									showCustList && filteredCustomers.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "absolute z-30 start-3.5 end-3.5 top-[92px] max-h-44 overflow-y-auto rounded-xl bg-slate-900 border border-slate-700 shadow-2xl divide-y divide-slate-800",
										children: filteredCustomers.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onMouseDown: (e) => {
												e.preventDefault();
												setCustomerName(c.name);
												setSelectedCustomerId(c.id);
												setSelectedCustomerPhone(c.phone);
												setShowCustList(false);
											},
											className: "w-full px-3 py-2 text-start hover:bg-slate-800 flex items-center justify-between gap-2 text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-bold text-white",
												children: c.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] text-slate-400 font-mono",
												children: c.phone
											})] }), c.balance > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[10px] font-bold text-rose-400 tabular-nums",
												children: [
													"عليه ",
													c.balance.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}, c.id))
									}),
									showQuickNewCust && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 rounded-xl bg-slate-900 border border-sky-500/40 space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-2 gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: newCustName,
												onChange: (e) => setNewCustName(e.target.value),
												placeholder: "اسم الزبون",
												className: "px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded-lg text-white"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "tel",
												dir: "ltr",
												value: newCustPhone,
												onChange: (e) => setNewCustPhone(e.target.value),
												placeholder: "06xxxxxxxx",
												className: "px-2.5 py-1.5 text-xs font-mono bg-slate-950 border border-slate-700 rounded-lg text-white"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-end gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setShowQuickNewCust(false),
												className: "px-2.5 py-1 rounded-lg text-[11px] text-slate-400 hover:bg-slate-800",
												children: "إلغاء"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: handleQuickCreateCustomer,
												className: "px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold",
												children: "حفظ الزبون"
											})]
										})]
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-black text-slate-200",
										children: "حالة الدفع"
									}), paymentStatus === "paid" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex items-center gap-1.5",
										children: [
											{
												id: "cash",
												label: "كاش"
											},
											{
												id: "card",
												label: "بطاقة بنكية"
											},
											{
												id: "apple_pay",
												label: "تحويل بنكي"
											}
										].map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setPaidMethod(m.id),
											className: `px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${paidMethod === m.id ? "bg-emerald-600 border-emerald-500 text-white" : "bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800"}`,
											children: m.label
										}, m.id))
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-3 gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setPaymentStatus("paid"),
											className: `min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all ${paymentStatus === "paid" ? "bg-emerald-600 border-emerald-500 text-white shadow-sm" : "bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "مدفوعة" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setPaymentStatus("credit"),
											className: `min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all ${paymentStatus === "credit" ? "bg-rose-600 border-rose-500 text-white shadow-sm" : "bg-slate-900 border-rose-900/60 text-rose-400 hover:bg-rose-950/40"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "كريدي" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setPaymentStatus("partial");
												if (!paidAmountInput && grandTotal > 0) setPaidAmountInput(String(Math.round(grandTotal / 2)));
											},
											className: `min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all ${paymentStatus === "partial" ? "bg-amber-600 border-amber-500 text-white shadow-sm" : "bg-slate-900 border-amber-900/50 text-amber-300 hover:bg-amber-950/30"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartPie, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "دفع جزئي" })]
										})
									]
								}),
								paymentStatus === "partial" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "block text-[11px] font-bold text-slate-300 mb-1",
										children: [
											"المبلغ المدفوع الآن (",
											currencySymbol,
											")"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										inputMode: "decimal",
										value: paidAmountInput,
										onChange: (e) => setPaidAmountInput(sanitizeDecimalInput(e.target.value)),
										placeholder: "0.00",
										className: "w-full px-3 py-2 text-xs font-mono font-black bg-slate-900 border border-amber-500/50 rounded-xl text-white"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-col justify-center p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/30",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] font-bold text-rose-300",
											children: "الباقي المسجل في الكريدي"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-sm font-black font-mono text-rose-400 tabular-nums",
											children: [
												remainingDebt.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-black text-slate-200 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "إضافة السلع للفاتورة" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-12 gap-2 items-end",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "sm:col-span-5 relative",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-[10px] font-bold text-slate-400 mb-1",
													children: "السلعة (من القائمة أو اسم حر)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "relative",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														ref: searchInputRef,
														type: "text",
														value: itemSearch,
														onFocus: () => setShowProdDropdown(true),
														onBlur: () => setTimeout(() => setShowProdDropdown(false), 180),
														onChange: (e) => {
															setItemSearch(e.target.value);
															setSelectedProd(null);
															setShowProdDropdown(true);
														},
														onKeyDown: (e) => {
															if (e.key === "Enter") {
																e.preventDefault();
																handleAddLineClick();
															}
														},
														placeholder: "ابحث أو اكتب اسم المنتوج...",
														className: "w-full ps-8 pe-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
													})]
												}),
												showProdDropdown && filteredProducts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "absolute z-30 mt-1 w-full max-h-52 overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl shadow-2xl divide-y divide-slate-800",
													children: filteredProducts.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onMouseDown: (e) => {
															e.preventDefault();
															pushProductToLines(p, 1);
														},
														className: "w-full px-3 py-2 text-start hover:bg-slate-800 flex items-center justify-between gap-2 text-xs",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "font-bold text-white truncate",
															children: p.name
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "font-mono text-[11px] text-emerald-400 shrink-0 tabular-nums",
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
												className: "block text-[10px] font-bold text-slate-400 mb-1",
												children: "الكمية"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												inputMode: "decimal",
												value: itemQtyInput,
												onChange: (e) => setItemQtyInput(sanitizeDecimalInput(e.target.value)),
												className: "w-full px-2.5 py-2 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "sm:col-span-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "block text-[10px] font-bold text-slate-400 mb-1",
												children: [
													"الثمن (",
													currencySymbol,
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												inputMode: "decimal",
												value: itemPriceInput,
												onChange: (e) => setItemPriceInput(sanitizeDecimalInput(e.target.value)),
												placeholder: "0.00",
												className: "w-full px-2.5 py-2 text-xs font-mono font-black bg-slate-900 border border-slate-700 rounded-xl text-white"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "sm:col-span-2",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: handleAddLineClick,
												className: "w-full min-h-[36px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "إضافة" })]
											})
										})
									]
								}),
								lines.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "py-6 text-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500",
									children: "اختر منتوجاً من البحث أو أضف سلعة حرة بالأعلى"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "space-y-2",
									children: lines.map((line) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0 flex-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs font-bold text-white truncate",
												children: line.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] font-mono text-slate-400 tabular-nums",
												children: [
													line.price.toFixed(2),
													" ",
													currencySymbol,
													" × ",
													line.quantity
												]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center rounded-lg bg-slate-950 border border-slate-800",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => setLines((prev) => prev.map((l) => l.id === line.id ? {
																...l,
																quantity: Number((l.quantity - 1).toFixed(3))
															} : l).filter((l) => l.quantity > 0)),
															className: "p-1.5 text-slate-300 hover:text-white",
															"aria-label": "نقص الكمية",
															children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3.5 h-3.5" })
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "px-2 text-xs font-mono font-bold text-white tabular-nums",
															children: line.quantity
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => setLines((prev) => prev.map((l) => l.id === line.id ? {
																...l,
																quantity: Number((l.quantity + 1).toFixed(3))
															} : l)),
															className: "p-1.5 text-slate-300 hover:text-white",
															"aria-label": "زيادة الكمية",
															children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" })
														})
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "min-w-[80px] text-end text-xs font-mono font-black text-emerald-400 tabular-nums",
													children: [
														(line.price * line.quantity).toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setLines((prev) => prev.filter((l) => l.id !== line.id)),
													className: "p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/60",
													"aria-label": "حذف",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
												})
											]
										})]
									}, line.id))
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 items-center",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-6",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[10px] font-bold text-slate-400 mb-1",
										children: "ملاحظة (اختياري)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: note,
										onChange: (e) => setNote(e.target.value),
										placeholder: "مثال: طلب عبر الواتساب يوم الإثنين...",
										className: "w-full px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-3 flex items-center gap-2 pt-3 sm:pt-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "inline-flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "checkbox",
											checked: useTax,
											onChange: (e) => setUseTax(e.target.checked),
											className: "rounded border-slate-600 bg-slate-900 text-emerald-500"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "ضريبة TVA" })]
									}), useTax && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										inputMode: "decimal",
										value: taxRateInput,
										onChange: (e) => setTaxRateInput(sanitizeDecimalInput(e.target.value)),
										className: "w-14 px-2 py-1 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-lg text-white text-center"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-3 text-end",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-bold text-slate-400",
										children: "المجموع النهائي"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-lg font-black font-mono text-emerald-400 tabular-nums",
										children: [
											grandTotal.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								})
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-3.5 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-2 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800",
						children: "إلغاء"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "submit",
						disabled: lines.length === 0,
						className: "min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg shadow-emerald-950/50",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Banknote, { className: "w-4 h-4" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "حفظ الفاتورة" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" })
						]
					})]
				})
			]
		})
	});
};
// src/components/orders/OrdersView.tsx
var PAYMENT_METHOD_LABELS_AR = {
	cash: "نقداً (كاش)",
	card: "بطاقة بنكية",
	apple_pay: "تحويل / Apple Pay",
	split: "دفع مجزأ",
	credit: "كريدي"
};
var OrdersView = () => {
	const { orders, products, customers, refundOrder, settings, currencySymbol, language, isOnline, offlineSalesQueue, isSyncingOfflineSales, syncPendingOfflineSales, invoicesTrashState } = usePos();
	const todayYmd = toLocalDateYMD();
	const initialYear = Number(todayYmd.slice(0, 4)) || (/* @__PURE__ */ new Date()).getFullYear();
	const initialMonth = Number(todayYmd.slice(5, 7)) || (/* @__PURE__ */ new Date()).getMonth() + 1;
	const [viewLevel, setViewLevel] = (0, import_react.useState)("years");
	const [selectedYear, setSelectedYear] = (0, import_react.useState)(initialYear);
	const [selectedMonth, setSelectedMonth] = (0, import_react.useState)(initialMonth);
	const [selectedDayYmd, setSelectedDayYmd] = (0, import_react.useState)(todayYmd);
	const [dayStatusFilter, setDayStatusFilter] = (0, import_react.useState)("all");
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [highlightedOrderId, setHighlightedOrderId] = (0, import_react.useState)(null);
	const [selectedReceipt, setSelectedReceipt] = (0, import_react.useState)(null);
	const [receiptViewMode, setReceiptViewMode] = (0, import_react.useState)("detailed");
	const [feedback, setFeedback] = (0, import_react.useState)(null);
	const [refundConfirmOrder, setRefundConfirmOrder] = (0, import_react.useState)(null);
	const [exchangeOrder, setExchangeOrder] = (0, import_react.useState)(null);
	const [editingOrder, setEditingOrder] = (0, import_react.useState)(null);
	const [showCreateModal, setShowCreateModal] = (0, import_react.useState)(false);
	const [createInitialDayYmd, setCreateInitialDayYmd] = (0, import_react.useState)(void 0);
	const [showAccountingExportModal, setShowAccountingExportModal] = (0, import_react.useState)(false);
	const [showClearAllInvoicesModal, setShowClearAllInvoicesModal] = (0, import_react.useState)(false);
	const [showTrashModal, setShowTrashModal] = (0, import_react.useState)(false);
	const [expandedHistoryId, setExpandedHistoryId] = (0, import_react.useState)(null);
	const trashedCount = (0, import_react.useMemo)(() => invoicesTrashState.batches.reduce((sum, b) => sum + b.orders.length, 0), [invoicesTrashState.batches]);
	const productCostMap = (0, import_react.useMemo)(() => buildProductCostMap(products), [products]);
	const showToast = (ok, msg) => {
		setFeedback({
			ok,
			msg
		});
		window.setTimeout(() => setFeedback(null), 4500);
	};
	const yearSummaries = (0, import_react.useMemo)(() => buildYearSummaries(orders, productCostMap, initialYear), [
		orders,
		productCostMap,
		initialYear
	]);
	const monthSummaries = (0, import_react.useMemo)(() => buildMonthSummaries(orders, selectedYear, productCostMap), [
		orders,
		selectedYear,
		productCostMap
	]);
	const calendarGrid = (0, import_react.useMemo)(() => buildDayCalendar(orders, selectedYear, selectedMonth, productCostMap), [
		orders,
		selectedYear,
		selectedMonth,
		productCostMap
	]);
	const dayInvoices = (0, import_react.useMemo)(() => getDayInvoicesSortedMorningToNight(orders, selectedDayYmd), [orders, selectedDayYmd]);
	const filteredDayInvoices = (0, import_react.useMemo)(() => {
		if (dayStatusFilter === "all") return dayInvoices;
		return dayInvoices.filter((ord) => resolveOrderPaymentStatus(ord).status === dayStatusFilter);
	}, [dayInvoices, dayStatusFilter]);
	const dayTotals = (0, import_react.useMemo)(() => {
		let sales = 0;
		let profit = 0;
		let paidTotal = 0;
		let creditTotal = 0;
		let activeCount = 0;
		let creditInvoicesCount = 0;
		let partialInvoicesCount = 0;
		for (const ord of dayInvoices) {
			if (ord.status === "refunded") continue;
			activeCount += 1;
			const metrics = calculateOrderSalesMetrics(ord, productCostMap);
			const pay = resolveOrderPaymentStatus(ord);
			sales += metrics.amount;
			profit += metrics.profit;
			paidTotal += pay.paidAmount;
			creditTotal += pay.remainingAmount;
			if (pay.status === "credit") creditInvoicesCount += 1;
			if (pay.status === "partial") partialInvoicesCount += 1;
		}
		return {
			sales: Number(sales.toFixed(2)),
			profit: Number(profit.toFixed(2)),
			paidTotal: Number(paidTotal.toFixed(2)),
			creditTotal: Number(creditTotal.toFixed(2)),
			activeCount,
			creditInvoicesCount,
			partialInvoicesCount
		};
	}, [dayInvoices, productCostMap]);
	const searchResults = (0, import_react.useMemo)(() => searchInvoicesAndDays(orders, searchQuery, productCostMap), [
		orders,
		searchQuery,
		productCostMap
	]);
	(0, import_react.useEffect)(() => {
		if (!highlightedOrderId) return;
		const timer = window.setTimeout(() => setHighlightedOrderId(null), 5e3);
		return () => window.clearTimeout(timer);
	}, [highlightedOrderId]);
	const navigateToDay = (ymd, focusOrderId) => {
		const [yStr, mStr] = ymd.split("-");
		const y = Number(yStr);
		const m = Number(mStr);
		if (y && m) {
			setSelectedYear(y);
			setSelectedMonth(m);
			setSelectedDayYmd(ymd);
			setDayStatusFilter("all");
			setViewLevel("day");
			setHighlightedOrderId(focusOrderId || null);
		}
	};
	const handleOpenYear = (year) => {
		setSelectedYear(year);
		setViewLevel("months");
	};
	const handleOpenMonth = (month) => {
		setSelectedMonth(month);
		setViewLevel("days");
	};
	const handleOpenDay = (ymd) => {
		setSelectedDayYmd(ymd);
		setDayStatusFilter("all");
		setHighlightedOrderId(null);
		setViewLevel("day");
	};
	const handleDirectDownloadPdf = (order) => {
		try {
			const res = generateAndDownloadDetailedInvoicePdf({
				order,
				settings,
				currencySymbol,
				language
			});
			if (settings.enableSoundEffects) playSound("success");
			showToast(true, `تم تنزيل الفاتورة بصيغة PDF بنجاح: ${res.filename}`);
		} catch (err) {
			if (settings.enableSoundEffects) playSound("error");
			const details = err instanceof Error ? err.message : "";
			showToast(false, `تعذر تحميل ملف PDF للفاتورة ${order.orderNumber}${details ? ` (${details})` : ""}`);
		}
	};
	const handleDownloadPdfAndWhatsApp = async (order) => {
		try {
			const resolvedPhone = order.customerPhone || (order.customerId ? customers.find((c) => c.id === order.customerId)?.phone : "") || "";
			const res = await downloadAndSendInvoiceViaWhatsApp({
				order,
				settings,
				currencySymbol,
				language,
				customerPhoneOverride: resolvedPhone
			});
			if (settings.enableSoundEffects) playSound("success");
			showToast(true, res.mode === "native_file_share" ? `تم تنزيل ومشاركة الفاتورة PDF (${res.filename})` : `تم تحميل الفاتورة PDF (${res.filename}) وفتح واتساب`);
		} catch {
			if (settings.enableSoundEffects) playSound("error");
			showToast(false, `تعذر إرسال الفاتورة ${order.orderNumber} عبر واتساب`);
		}
	};
	const handleDownloadDayInvoicesPdf = () => {
		if (dayInvoices.length === 0) {
			showToast(false, "لا توجد فواتير في هذا اليوم للتحميل أو الطباعة");
			return;
		}
		try {
			const filename = exportOrdersToPdf({
				orders: dayInvoices,
				products,
				settings,
				currencySymbol,
				language,
				filterSummary: formatYMDWithArabicDay(selectedDayYmd)
			});
			if (settings.enableSoundEffects) playSound("success");
			showToast(true, `تم تحميل كشف فواتير اليوم بصيغة PDF: ${filename}`);
		} catch {
			if (settings.enableSoundEffects) playSound("error");
			showToast(false, "تعذر إنشاء ملف PDF لفواتير اليوم");
		}
	};
	const handleDownloadDayExcel = () => {
		if (dayInvoices.length === 0) {
			showToast(false, "لا توجد فواتير في هذا اليوم للتصدير");
			return;
		}
		const filename = exportOrdersToExcel(dayInvoices, currencySymbol, language, products);
		if (settings.enableSoundEffects) playSound("success");
		showToast(true, `تم تصدير فواتير اليوم إلى Excel: ${filename}`);
	};
	const handlePrintDay = () => {
		if (dayInvoices.length === 0) {
			showToast(false, "لا توجد فواتير في هذا اليوم للطباعة");
			return;
		}
		window.print();
	};
	const confirmRefundNow = () => {
		if (!refundConfirmOrder) return;
		refundOrder(refundConfirmOrder.id, true);
		if (settings.enableSoundEffects) playSound("click");
		showToast(true, `تم استرجاع الفاتورة ${refundConfirmOrder.orderNumber} وإعادة السلع للمخزون`);
		setRefundConfirmOrder(null);
	};
	const selectedMonthInfo = ARABIC_MONTHS.find((m) => m.month === selectedMonth) || ARABIC_MONTHS[0];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		dir: "rtl",
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-950 text-slate-100 p-3 sm:p-6 space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-4 shrink-0",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-3 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-5 h-5" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-lg sm:text-xl font-black text-white truncate",
									children: "نظام الفواتير والأرشيف"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-slate-400 tabular-nums",
									children: [orders.length, " فاتورة محفوظة · تصفح حسب السنة والشهر واليوم"]
								})]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								offlineSalesQueue.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void syncPendingOfflineSales(),
									disabled: !isOnline || isSyncingOfflineSales,
									className: "min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5",
									children: [isSyncingOfflineSales ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Database, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										"مزامنة (",
										offlineSalesQueue.length,
										")"
									] })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => navigateToDay(todayYmd),
									className: "min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "فواتير اليوم" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowAccountingExportModal(true),
									className: "min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-indigo-300 text-xs font-bold flex items-center gap-1.5 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "المحاسبة TVA" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowTrashModal(true),
									className: "min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["سلة المهملات", trashedCount > 0 ? ` (${trashedCount})` : ""] })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowClearAllInvoicesModal(true),
									className: "min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/35 text-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5 text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "مسح جميع الفواتير" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										setCreateInitialDayYmd(viewLevel === "day" ? selectedDayYmd : todayYmd);
										setShowCreateModal(true);
									},
									className: "min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "+ فاتورة جديدة" })]
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: searchQuery,
								onChange: (e) => setSearchQuery(e.target.value),
								placeholder: "ابحث برقم الفاتورة (#KD-...)، اسم الزبون، أو التاريخ مثل 03/12/2026 أو Wednesday 03/12/2026...",
								className: "w-full ps-10 pe-10 py-3 text-xs sm:text-sm bg-slate-950 border border-slate-700/80 rounded-2xl text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
							}),
							searchQuery && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setSearchQuery(""),
								className: "absolute end-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800",
								"aria-label": "مسح البحث",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("nav", {
						"aria-label": "مسار التنقل",
						className: "flex flex-wrap items-center gap-1.5 text-xs font-bold",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setViewLevel("years"),
								className: `px-3 py-1.5 rounded-xl border transition-colors ${viewLevel === "years" ? "bg-emerald-600 border-emerald-500 text-white" : "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800"}`,
								children: "السنوات"
							}),
							viewLevel !== "years" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronLeft, { className: "w-4 h-4 text-slate-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setViewLevel("months"),
								className: `px-3 py-1.5 rounded-xl border font-mono tabular-nums transition-colors ${viewLevel === "months" ? "bg-emerald-600 border-emerald-500 text-white" : "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800"}`,
								children: selectedYear
							})] }),
							(viewLevel === "days" || viewLevel === "day") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronLeft, { className: "w-4 h-4 text-slate-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setViewLevel("days"),
								className: `px-3 py-1.5 rounded-xl border transition-colors ${viewLevel === "days" ? "bg-emerald-600 border-emerald-500 text-white" : "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800"}`,
								children: selectedMonthInfo.nameAr
							})] }),
							viewLevel === "day" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronLeft, { className: "w-4 h-4 text-slate-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold tabular-nums",
								children: formatYMDWithArabicDay(selectedDayYmd)
							})] })
						]
					})
				]
			}),
			feedback && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `px-4 py-3 rounded-2xl text-xs font-bold border flex items-center justify-between gap-2 shrink-0 ${feedback.ok ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-200" : "bg-rose-950/60 border-rose-500/40 text-rose-200"}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: feedback.msg }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => setFeedback(null),
					className: "text-slate-400 hover:text-white",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
				})]
			}),
			searchQuery.trim().length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl bg-slate-900 border border-emerald-500/30 p-4 space-y-3 shrink-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
						className: "text-xs sm:text-sm font-black text-white flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
							"نتائج البحث (",
							searchResults.length,
							") — اضغط لفتح اليوم وفواتيره"
						] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setSearchQuery(""),
						className: "text-xs font-bold text-slate-400 hover:text-white",
						children: "إغلاق البحث"
					})]
				}), searchResults.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "py-8 text-center text-xs text-slate-400",
					children: [
						"لا توجد فواتير أو تواريخ مطابقة لـ “",
						searchQuery,
						"”"
					]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto",
					children: searchResults.map((res, idx) => {
						if (res.type === "day") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								setSearchQuery("");
								navigateToDay(res.ymd);
							},
							className: "md:col-span-2 p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 hover:bg-emerald-950/70 text-start flex flex-wrap items-center justify-between gap-2 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-5 h-5 text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs sm:text-sm font-black text-white",
									children: ["فتح يوم: ", formatYMDWithArabicDay(res.ymd)]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-emerald-300 tabular-nums",
									children: [res.dayInvoiceCount, " فاتورة مسجلة في هذا اليوم"]
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono font-black text-sm text-emerald-400 tabular-nums",
								children: [
									(res.dayTotal || 0).toFixed(2),
									" ",
									currencySymbol
								]
							})]
						}, `day-${res.ymd}-${idx}`);
						const ord = res.order;
						const pay = resolveOrderPaymentStatus(ord);
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								setSearchQuery("");
								navigateToDay(res.ymd, ord.id);
							},
							className: "p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-emerald-500/50 text-start flex items-center justify-between gap-3 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0 space-y-1",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono font-black text-xs text-white",
											children: ord.orderNumber
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `px-2 py-0.5 rounded-md text-[10px] font-black ${pay.status === "credit" ? "bg-rose-500/15 text-rose-400 border border-rose-500/30" : pay.status === "partial" ? "bg-amber-500/15 text-amber-300 border border-amber-500/30" : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"}`,
											children: pay.status === "credit" ? "كريدي" : pay.status === "partial" ? "دفع جزئي" : "مدفوعة"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-bold text-slate-200 truncate",
										children: ord.customerName || "عميل عام"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-400 font-mono tabular-nums",
										children: [
											formatYMDToDisplayDMY(res.ymd),
											" · ",
											formatOrderTimeHM(ord.date)
										]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-end shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "font-mono font-black text-sm text-white tabular-nums",
									children: [
										ord.grandTotal.toFixed(2),
										" ",
										currencySymbol
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[10px] text-emerald-400 font-bold",
									children: "فتح اليوم ←"
								})]
							})]
						}, `ord-${ord.id}`);
					})
				})]
			}),
			viewLevel === "years" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4",
				children: yearSummaries.map((yr) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => handleOpenYear(yr.year),
					className: "p-6 rounded-3xl bg-slate-900 border border-slate-800 hover:border-emerald-500/60 hover:bg-slate-900/90 text-start space-y-5 transition-all group shadow-lg",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-3xl sm:text-4xl font-black font-mono text-white tabular-nums",
								children: yr.year
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "px-3 py-1.5 rounded-xl bg-slate-800 group-hover:bg-emerald-600 text-slate-200 group-hover:text-white text-xs font-black tabular-nums transition-colors",
								children: [yr.invoiceCount, " فاتورة"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3 pt-3 border-t border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-slate-400",
								children: "إجمالي المبيعات"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-lg font-black font-mono text-emerald-400 tabular-nums mt-0.5",
								children: [
									yr.totalSales.toFixed(2),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs",
										children: currencySymbol
									})
								]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-slate-400",
								children: "إجمالي الربح"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-lg font-black font-mono text-sky-400 tabular-nums mt-0.5",
								children: [
									yr.totalProfit.toFixed(2),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs",
										children: currencySymbol
									})
								]
							})] })]
						}),
						yr.creditTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[11px] font-bold text-rose-400 flex items-center justify-between pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "كريدي غير محصل:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums",
								children: [
									yr.creditTotal.toFixed(2),
									" ",
									currencySymbol
								]
							})]
						})
					]
				}, yr.year))
			}),
			viewLevel === "months" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5",
				children: monthSummaries.map((m) => {
					const hasActivity = m.invoiceCount > 0;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => handleOpenMonth(m.month),
						className: `p-4 sm:p-5 rounded-2xl border text-start space-y-3 transition-all ${hasActivity ? "bg-slate-900 border-emerald-500/35 hover:border-emerald-400" : "bg-slate-900/60 border-slate-800/80 hover:border-slate-700"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-base font-black text-white",
								children: m.nameAr
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] font-mono text-slate-400 tabular-nums",
								children: [
									String(m.month).padStart(2, "0"),
									" / ",
									m.year
								]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: `px-2.5 py-1 rounded-lg text-[11px] font-black tabular-nums ${hasActivity ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" : "bg-slate-800 text-slate-400"}`,
								children: [m.invoiceCount, " فاتورة"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] text-slate-400 font-bold",
								children: "المبيعات"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `text-sm font-black font-mono tabular-nums ${hasActivity ? "text-emerald-400" : "text-slate-500"}`,
								children: [
									m.totalSales.toFixed(2),
									" ",
									currencySymbol
								]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] text-slate-400 font-bold",
								children: "الربح"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `text-sm font-black font-mono tabular-nums ${hasActivity ? "text-sky-400" : "text-slate-500"}`,
								children: [
									m.totalProfit.toFixed(2),
									" ",
									currencySymbol
								]
							})] })]
						})]
					}, m.month);
				})
			}),
			viewLevel === "days" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl bg-slate-900 border border-slate-800 p-3 sm:p-5 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "text-sm sm:text-base font-black text-white",
							children: [
								"أيام شهر ",
								selectedMonthInfo.nameAr,
								" ",
								selectedYear
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-3 text-[11px] font-bold",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "inline-flex items-center gap-1.5 text-emerald-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-3 h-3 rounded-sm bg-emerald-600 border border-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "أيام فيها مبيعات" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "inline-flex items-center gap-1.5 text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-3 h-3 rounded-sm bg-slate-800 border border-slate-700" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "أيام فارغة" })]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-7 gap-1.5 sm:gap-2 text-center",
						children: CALENDAR_WEEKDAY_HEADERS_AR.map((wd) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "py-1.5 text-[10px] sm:text-xs font-black text-slate-400 truncate",
							children: wd
						}, wd))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-7 gap-1.5 sm:gap-2",
						children: [Array.from({ length: calendarGrid.leadingEmptySlots }).map((_, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "min-h-[68px] sm:min-h-[90px] rounded-2xl bg-slate-950/30 border border-slate-900" }, `empty-${i}`)), calendarGrid.days.map((cell) => {
							const isToday = cell.ymd === todayYmd;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => handleOpenDay(cell.ymd),
								className: `min-h-[68px] sm:min-h-[92px] p-1.5 sm:p-2.5 rounded-2xl border text-start flex flex-col justify-between transition-all ${cell.hasSales ? "bg-emerald-950/55 border-emerald-500/50 hover:bg-emerald-900/60 hover:border-emerald-400 text-white" : "bg-slate-800/45 border-slate-700/60 hover:bg-slate-800/80 text-slate-400"} ${isToday ? "ring-2 ring-sky-400/70" : ""}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-1 w-full",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `text-xs sm:text-sm font-black font-mono tabular-nums ${cell.hasSales ? "text-white" : "text-slate-400"}`,
										children: cell.day
									}), cell.hasSales && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "hidden sm:inline-block px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-black tabular-nums",
										children: cell.invoiceCount
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-full space-y-0.5",
									children: cell.hasSales ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[10px] sm:text-xs font-mono font-black text-emerald-300 tabular-nums truncate",
										children: [
											cell.totalSales.toFixed(0),
											" ",
											currencySymbol
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "sm:hidden text-[9px] text-emerald-400/90 font-bold tabular-nums",
										children: [cell.invoiceCount, " ف"]
									})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] font-mono text-slate-500 tabular-nums",
										children: "0"
									})
								})]
							}, cell.ymd);
						})]
					})
				]
			}),
			viewLevel === "day" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-3xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-base sm:text-lg font-black text-white",
								children: ["فواتير ", formatYMDWithArabicDay(selectedDayYmd)]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-400",
								children: "مرتبة زمنياً من الصباح إلى الليل · اضغط “تعديل” لتحديث أي فاتورة بدون حذف بياناتها"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleDownloadDayInvoicesPdf,
										className: "min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-xs font-bold flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "تحميل فواتير اليوم PDF" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleDownloadDayExcel,
										className: "min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-bold flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Excel" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handlePrintDay,
										className: "min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "طباعة اليوم" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											setCreateInitialDayYmd(selectedDayYmd);
											setShowCreateModal(true);
										},
										className: "min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "+ فاتورة جديدة" })]
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-slate-400",
										children: "مجموع اليوم"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-lg sm:text-xl font-black font-mono text-emerald-400 tabular-nums mt-0.5",
										children: [
											dayTotals.sales.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-slate-400",
										children: "عدد الفواتير"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-lg sm:text-xl font-black font-mono text-white tabular-nums mt-0.5",
										children: [dayTotals.activeCount, " فاتورة"]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] font-bold text-slate-400 flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-3.5 h-3.5 text-sky-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الربح الصافي" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-lg sm:text-xl font-black font-mono text-sky-400 tabular-nums mt-0.5",
										children: [
											dayTotals.profit.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-slate-400",
										children: "الكريدي المسجل"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `text-lg sm:text-xl font-black font-mono tabular-nums mt-0.5 ${dayTotals.creditTotal > 0 ? "text-rose-400" : "text-slate-400"}`,
										children: [
											dayTotals.creditTotal.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap items-center gap-2 pt-1",
							children: [
								{
									id: "all",
									label: `الكل (${dayInvoices.length})`
								},
								{
									id: "paid",
									label: "مدفوعة"
								},
								{
									id: "credit",
									label: `كريدي (${dayTotals.creditInvoicesCount})`
								},
								{
									id: "partial",
									label: `دفع جزئي (${dayTotals.partialInvoicesCount})`
								}
							].map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setDayStatusFilter(tab.id),
								className: `px-3.5 py-1.5 rounded-xl text-xs font-black border transition-colors ${dayStatusFilter === tab.id ? tab.id === "credit" ? "bg-rose-600 border-rose-500 text-white" : tab.id === "partial" ? "bg-amber-600 border-amber-500 text-white" : "bg-emerald-600 border-emerald-500 text-white" : "bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800"}`,
								children: tab.label
							}, tab.id))
						})
					]
				}), filteredDayInvoices.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-3xl bg-slate-900 border border-slate-800 py-14 px-4 text-center space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-10 h-10 mx-auto text-slate-600" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-sm font-bold text-slate-300",
							children: "لا توجد فواتير في هذا اليوم"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								setCreateInitialDayYmd(selectedDayYmd);
								setShowCreateModal(true);
							},
							className: "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "+ إنشاء فاتورة لهذا اليوم" })]
						})
					]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "space-y-3",
					children: filteredDayInvoices.map((ord) => {
						const pay = resolveOrderPaymentStatus(ord);
						const isRefunded = ord.status === "refunded";
						const isHighlighted = highlightedOrderId === ord.id;
						const itemsCount = ord.items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
						const timeHM = formatOrderTimeHM(ord.date);
						const methodLabel = PAYMENT_METHOD_LABELS_AR[ord.paymentMethod] || ord.paymentMethod;
						const editHistory = ord.editHistory || [];
						const lastEdit = editHistory.length > 0 ? editHistory[editHistory.length - 1] : null;
						const isHistoryExpanded = expandedHistoryId === ord.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `rounded-3xl bg-slate-900 border p-4 sm:p-5 space-y-3 transition-all ${isHighlighted ? "border-emerald-400 ring-2 ring-emerald-500/30" : pay.status === "credit" && !isRefunded ? "border-rose-500/40" : "border-slate-800 hover:border-slate-700"}`,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-start justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0 flex-1 space-y-1.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-2",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1.5 text-sm sm:text-base font-black text-white",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-4 h-4 text-slate-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: ord.customerName || "عميل عام" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-800 text-slate-200 font-mono text-xs font-bold tabular-nums",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3 h-3 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: timeHM })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-mono font-black text-xs text-sky-300 bg-sky-500/10 border border-sky-500/25 px-2.5 py-0.5 rounded-lg",
														children: ord.orderNumber
													}),
													isRefunded ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 text-[11px] font-black",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "مسترجعة" })]
													}) : pay.status === "credit" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-600/20 border border-rose-500/50 text-rose-400 text-[11px] font-black",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "كريدي" })]
													}) : pay.status === "partial" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-black",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartPie, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "دفع جزئي" })]
													}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-black",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "مدفوعة" })]
													}),
													ord.isEdited && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setExpandedHistoryId(isHistoryExpanded ? null : ord.id),
														className: "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-black hover:bg-amber-500/25",
														title: "اضغط لعرض سجل التعديلات والمجموع القديم",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "تم التعديل" })]
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["طريقة الدفع: ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
														className: "text-slate-200",
														children: methodLabel
													})] }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "tabular-nums",
														children: ["عدد السلع: ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
															className: "text-slate-200",
															children: itemsCount
														})]
													}),
													pay.status === "partial" && !isRefunded && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "tabular-nums text-amber-300 font-bold",
														children: [
															"مدفوع: ",
															pay.paidAmount.toFixed(2),
															" · باقي كريدي:",
															" ",
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "text-rose-400",
																children: [
																	pay.remainingAmount.toFixed(2),
																	" ",
																	currencySymbol
																]
															})
														]
													}),
													lastEdit && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-[11px] text-amber-300/90 tabular-nums",
														children: [
															"المجموع السابق المحفوظ: ",
															lastEdit.previousTotal.toFixed(2),
															" ",
															currencySymbol
														]
													})
												]
											}),
											ord.items.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-400 truncate",
												children: ord.items.map((it) => `${it.productName} ×${it.quantity}`).join(" · ")
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-end shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] font-bold text-slate-400",
											children: "المجموع"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `text-lg sm:text-xl font-black font-mono tabular-nums ${isRefunded ? "line-through text-slate-500" : pay.status === "credit" ? "text-rose-400" : pay.status === "partial" ? "text-amber-300" : "text-emerald-400"}`,
											children: [
												ord.grandTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								}),
								isHistoryExpanded && editHistory.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-1.5 text-[11px]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-black text-amber-300 flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"سجل التعديلات المحفوظ (",
											editHistory.length,
											")"
										] })]
									}), editHistory.slice().reverse().map((h) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-2 text-slate-300 border-t border-slate-800/80 pt-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "tabular-nums",
											children: [
												"المجموع السابق: ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
													className: "text-amber-300 font-mono",
													children: h.previousTotal.toFixed(2)
												}),
												" ← ",
												"الجديد: ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", {
													className: "text-emerald-400 font-mono",
													children: [
														h.newTotal.toFixed(2),
														" ",
														currencySymbol
													]
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-400 font-mono tabular-nums",
											children: [
												formatYMDToDisplayDMY(toLocalDateYMD(h.editedAt)),
												" ",
												formatOrderTimeHM(h.editedAt),
												" · ",
												h.editedBy
											]
										})]
									}, h.id))]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setEditingOrder(ord),
											className: "min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1.5 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "تعديل" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setReceiptViewMode("detailed");
												setSelectedReceipt(ord);
											},
											className: "min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5 text-sky-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "عرض مفصل" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => handleDirectDownloadPdf(ord),
											className: "min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "PDF" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void handleDownloadPdfAndWhatsApp(ord),
											className: "min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-700/80 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "واتساب" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setReceiptViewMode("thermal");
												setSelectedReceipt(ord);
											},
											className: "min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "طباعة" })]
										}),
										!isRefunded && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setExchangeOrder(ord),
											className: "min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeftRight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "إرجاع / تبديل" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setRefundConfirmOrder(ord),
											className: "min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center gap-1.5 ms-auto transition-colors",
											title: "استرجاع كامل",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "استرجاع" })]
										})] })
									]
								})
							]
						}, ord.id);
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreateInvoiceModal, {
				isOpen: showCreateModal,
				initialDateYmd: createInitialDayYmd,
				onClose: () => setShowCreateModal(false),
				onCreated: (created) => {
					const targetDay = extractInvoiceLocalDateYMD(created.date) || todayYmd;
					navigateToDay(targetDay, created.id);
					showToast(true, `تم حفظ الفاتورة ${created.orderNumber} في ${formatYMDWithArabicDay(targetDay)}`);
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EditOrderModal, {
				order: editingOrder,
				isOpen: !!editingOrder,
				onClose: () => setEditingOrder(null),
				onSaved: (updated) => {
					if (selectedReceipt?.id === updated.id) setSelectedReceipt(updated);
					const newDay = extractInvoiceLocalDateYMD(updated.date) || selectedDayYmd;
					navigateToDay(newDay, updated.id);
					showToast(true, `تم تعديل الفاتورة ${updated.orderNumber} (${updated.grandTotal.toFixed(2)} ${currencySymbol}) — تم الحفظ في ${formatYMDWithArabicDay(newDay)}`);
				}
			}),
			selectedReceipt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReceiptModal, {
				order: selectedReceipt,
				initialViewMode: receiptViewMode,
				onClose: () => setSelectedReceipt(null)
			}),
			refundConfirmOrder && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				dir: "rtl",
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs",
				onClick: () => setRefundConfirmOrder(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-sm bg-slate-900 text-slate-100 rounded-2xl p-5 shadow-2xl border border-slate-800 space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-extrabold text-sm text-white",
							children: "استرجاع الفاتورة"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-slate-300 mt-1 leading-relaxed",
							children: [
								"هل أنت متأكد من استرجاع الفاتورة ",
								refundConfirmOrder.orderNumber,
								" (",
								refundConfirmOrder.grandTotal.toFixed(2),
								" ",
								currencySymbol,
								") وإعادة السلع إلى المخزون؟"
							]
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-end gap-2 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setRefundConfirmOrder(null),
							className: "px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800",
							children: "إلغاء"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: confirmRefundNow,
							className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold",
							children: "تأكيد الاسترجاع"
						})]
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReturnExchangeModal, {
				order: exchangeOrder,
				isOpen: !!exchangeOrder,
				onClose: () => setExchangeOrder(null),
				onSuccess: (message) => {
					if (settings.enableSoundEffects) playSound("success");
					showToast(true, message);
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountingTvaExportModal, {
				isOpen: showAccountingExportModal,
				onClose: () => setShowAccountingExportModal(false)
			}),
			showClearAllInvoicesModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClearAllInvoicesModal, {
				onClose: () => setShowClearAllInvoicesModal(false),
				onSuccess: (message) => showToast(true, message)
			}),
			showTrashModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(InvoicesTrashModal, {
				onClose: () => setShowTrashModal(false),
				onSuccess: (message) => showToast(true, message)
			})
		]
	});
};
export { OrdersView };
