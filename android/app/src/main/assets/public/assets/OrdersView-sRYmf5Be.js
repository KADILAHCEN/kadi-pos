import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { D as generateAndDownloadDetailedInvoicePdf, J as getT, On as playSound, S as downloadAndSendInvoiceViaWhatsApp, ct as sanitizeDecimalInput, lt as usePos, ot as parseMoroccanNumber, ut as require_jsx_runtime } from "./index-Cg8ur98g.js";
import { ReceiptModal } from "./ReceiptModal-B3f4SN-n.js";
import { $ as RefreshCw, C as Trash2, Dn as Database, Dt as MessageCircle, G as Search, Gn as CircleAlert, Q as RotateCcw, St as Minus, Un as CircleCheck, Ut as Landmark, X as Save, at as Plus, cr as BookOpen, dn as FileText, et as Receipt, fn as FileSpreadsheet, p as User, pr as Banknote, r as X, rt as Printer, vn as Eye, wn as Download, xr as ArrowLeftRight } from "./vendor-ui-BbcAwi9B.js";
import { c as exportOrdersToExcel, l as exportOrdersToPdf } from "./exportReports-D3iWgGGn.js";
import { t as AccountingTvaExportModal } from "./AccountingTvaExportModal-BTL-Qy0K.js";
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
// src/components/orders/QuickManualInvoicePanel.tsx
var QuickManualInvoicePanel = ({ onPrintThermal, onOrderSaved, onClose }) => {
	const { customers, products, categories, addCustomer, addProduct, createManualInvoice, currencySymbol, settings, language } = usePos();
	const isAr = language === "ar";
	const [customerName, setCustomerName] = (0, import_react.useState)("");
	const [selectedCustomerId, setSelectedCustomerId] = (0, import_react.useState)(void 0);
	const [selectedCustomerPhone, setSelectedCustomerPhone] = (0, import_react.useState)(void 0);
	const [showCustomerSuggestions, setShowCustomerSuggestions] = (0, import_react.useState)(false);
	const [showNewCustomerModal, setShowNewCustomerModal] = (0, import_react.useState)(false);
	const [newCustName, setNewCustName] = (0, import_react.useState)("");
	const [newCustPhone, setNewCustPhone] = (0, import_react.useState)("");
	const [sendingWhatsApp, setSendingWhatsApp] = (0, import_react.useState)(false);
	const [paymentMethod, setPaymentMethod] = (0, import_react.useState)("cash");
	const [itemName, setItemName] = (0, import_react.useState)("");
	const [showProductSuggestions, setShowProductSuggestions] = (0, import_react.useState)(false);
	const [itemPriceInput, setItemPriceInput] = (0, import_react.useState)("");
	const [itemQtyInput, setItemQtyInput] = (0, import_react.useState)("1");
	const [itemUnit, setItemUnit] = (0, import_react.useState)("piece");
	const [showNewProductModal, setShowNewProductModal] = (0, import_react.useState)(false);
	const [newProdName, setNewProdName] = (0, import_react.useState)("");
	const [newProdPriceInput, setNewProdPriceInput] = (0, import_react.useState)("");
	const [newProdCostInput, setNewProdCostInput] = (0, import_react.useState)("");
	const [newProdStockInput, setNewProdStockInput] = (0, import_react.useState)("");
	const [newProdStockUnit, setNewProdStockUnit] = (0, import_react.useState)("piece");
	const [newProdInvoiceUnit, setNewProdInvoiceUnit] = (0, import_react.useState)("piece");
	const [newProdQty, setNewProdQty] = (0, import_react.useState)(1);
	const [newProdError, setNewProdError] = (0, import_react.useState)(null);
	const getUnitLabel = (u) => u === "kg" ? isAr ? "كغ" : "kg" : u === "liter" ? isAr ? "لتر" : "L" : u === "gram" ? isAr ? "غ" : "g" : isAr ? "حبة" : "pcs";
	const [draftItems, setDraftItems] = (0, import_react.useState)([]);
	const [useTax, setUseTax] = (0, import_react.useState)(false);
	const [taxRateInput, setTaxRateInput] = (0, import_react.useState)("15");
	const [feedback, setFeedback] = (0, import_react.useState)(null);
	const [lastSavedOrder, setLastSavedOrder] = (0, import_react.useState)(null);
	const itemNameRef = (0, import_react.useRef)(null);
	const filteredCustomers = (0, import_react.useMemo)(() => {
		const q = customerName.trim().toLowerCase();
		if (!q) return customers.slice(0, 6);
		return customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone && c.phone.toLowerCase().includes(q)).slice(0, 6);
	}, [customers, customerName]);
	const filteredProducts = (0, import_react.useMemo)(() => {
		const q = itemName.trim().toLowerCase();
		if (!q) return [];
		const catMap = new Map(categories.map((c) => [c.id, `${c.name} ${c.nameEn}`.toLowerCase()]));
		return products.filter((p) => {
			const catKeywords = catMap.get(p.categoryId) || "";
			return p.name.toLowerCase().includes(q) || p.nameEn && p.nameEn.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode && p.barcode.toLowerCase().includes(q) || catKeywords.includes(q);
		}).slice(0, 10);
	}, [
		products,
		categories,
		itemName
	]);
	const subtotal = (0, import_react.useMemo)(() => Number(draftItems.reduce((sum, it) => sum + it.price * it.quantity, 0).toFixed(2)), [draftItems]);
	const taxRatePct = (0, import_react.useMemo)(() => {
		if (!useTax) return 0;
		const parsed = parseMoroccanNumber(taxRateInput);
		if (parsed === null || parsed < 0) return 0;
		return Math.min(100, parsed);
	}, [useTax, taxRateInput]);
	const taxAmount = (0, import_react.useMemo)(() => Number((subtotal * (taxRatePct / 100)).toFixed(2)), [subtotal, taxRatePct]);
	const grandTotal = (0, import_react.useMemo)(() => Number((subtotal + taxAmount).toFixed(2)), [subtotal, taxAmount]);
	const addLineOrIncrement = (name, price, quantity = 1, unitType = "piece") => {
		const cleanName = name.trim();
		const cleanPrice = Number(price.toFixed(2));
		const cleanQty = Number(quantity.toFixed(3));
		setDraftItems((prev) => {
			const existingIdx = prev.findIndex((it) => it.name.trim().toLowerCase() === cleanName.toLowerCase() && it.price === cleanPrice && it.unitType === unitType);
			if (existingIdx !== -1) return prev.map((it, idx) => idx === existingIdx ? {
				...it,
				quantity: Number((it.quantity + cleanQty).toFixed(3))
			} : it);
			return [...prev, {
				id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
				name: cleanName,
				price: cleanPrice,
				quantity: cleanQty,
				unitType
			}];
		});
	};
	const handleSelectCatalogProduct = (prod) => {
		setFeedback(null);
		addLineOrIncrement(prod.name, prod.price, 1, prod.unitType || "piece");
		setItemName("");
		setItemPriceInput("");
		setItemQtyInput("1");
		setItemUnit("piece");
		setShowProductSuggestions(false);
		if (settings.enableSoundEffects) playSound("beep");
		window.setTimeout(() => itemNameRef.current?.focus(), 10);
	};
	const handleOpenNewProductModal = (qty = 1, unit = itemUnit) => {
		setNewProdName(itemName.trim());
		setNewProdPriceInput(itemPriceInput.trim());
		setNewProdCostInput("");
		setNewProdStockInput("");
		setNewProdStockUnit(unit);
		setNewProdInvoiceUnit(unit);
		setNewProdQty(qty > 0 ? qty : 1);
		setNewProdError(null);
		setShowProductSuggestions(false);
		setShowNewProductModal(true);
	};
	const handleConfirmRegisterNewProduct = (e) => {
		e.preventDefault();
		const cleanName = newProdName.trim();
		const parsedPrice = parseMoroccanNumber(newProdPriceInput);
		const costTrimmed = newProdCostInput.trim();
		const parsedCost = parseMoroccanNumber(newProdCostInput);
		const stockTrimmed = newProdStockInput.trim();
		const parsedStock = parseMoroccanNumber(newProdStockInput);
		if (!cleanName) {
			setNewProdError(isAr ? "أدخل سمية السلعة أولاً" : "Product name is required");
			return;
		}
		if (parsedPrice === null || parsedPrice <= 0) {
			if (settings.enableSoundEffects) playSound("error");
			setNewProdError(isAr ? "أدخل ثمن البيع صحيح (أكبر من 0)" : "Please enter a valid selling price");
			return;
		}
		if (costTrimmed && (parsedCost === null || parsedCost < 0)) {
			setNewProdError(isAr ? "أدخل ثمن شراء صحيح" : "Please enter a valid cost price");
			return;
		}
		if (stockTrimmed && (parsedStock === null || parsedStock < 0)) {
			setNewProdError(isAr ? "أدخل كمية المخزون صحيحة" : "Please enter a valid stock quantity");
			return;
		}
		const cleanPrice = Number(parsedPrice.toFixed(2));
		const cleanCost = parsedCost !== null && parsedCost >= 0 ? Number(parsedCost.toFixed(2)) : 0;
		const cleanStock = stockTrimmed && parsedStock !== null && parsedStock >= 0 ? Number(parsedStock.toFixed(2)) : Math.max(1, Math.ceil(newProdQty));
		const defaultCategory = categories.find((c) => c.id !== "cat-all") || categories[0];
		const res = addProduct({
			name: cleanName,
			nameEn: cleanName,
			sku: `SKU-${Date.now().toString().slice(-6)}`,
			barcode: "",
			categoryId: defaultCategory?.id || "cat-1",
			price: cleanPrice,
			costPrice: cleanCost,
			stock: cleanStock,
			lowStockThreshold: 5,
			unitType: newProdStockUnit
		});
		if (!res.success) {
			setNewProdError(res.message || (isAr ? "تعذر تسجيل السلعة" : "Could not register product"));
			return;
		}
		addLineOrIncrement(cleanName, cleanPrice, newProdQty, newProdInvoiceUnit);
		setItemName("");
		setItemPriceInput("");
		setItemQtyInput("1");
		setItemUnit("piece");
		setShowNewProductModal(false);
		setFeedback({
			type: "success",
			msg: isAr ? `✅ تم تسجيل "${cleanName}" (${cleanPrice.toFixed(2)} ${currencySymbol} / ${getUnitLabel(newProdStockUnit)}) وإضافتها للفاتورة` : `✅ Registered "${cleanName}" and added to invoice`
		});
		window.setTimeout(() => itemNameRef.current?.focus(), 20);
	};
	const handlePassWithoutRegisterNewProduct = () => {
		const cleanName = newProdName.trim();
		const parsedPrice = parseMoroccanNumber(newProdPriceInput);
		if (!cleanName) {
			setNewProdError(isAr ? "أدخل سمية السلعة أولاً" : "Product name is required");
			return;
		}
		if (parsedPrice === null || parsedPrice <= 0) {
			if (settings.enableSoundEffects) playSound("error");
			setNewProdError(isAr ? "أدخل ثمن البيع صحيح (أكبر من 0)" : "Please enter a valid selling price");
			return;
		}
		addLineOrIncrement(cleanName, Number(parsedPrice.toFixed(2)), newProdQty, newProdInvoiceUnit);
		setItemName("");
		setItemPriceInput("");
		setItemQtyInput("1");
		setItemUnit("piece");
		setShowNewProductModal(false);
		if (settings.enableSoundEffects) playSound("beep");
		window.setTimeout(() => itemNameRef.current?.focus(), 20);
	};
	const handleAdjustDraftQty = (id, delta) => {
		setDraftItems((prev) => prev.map((it) => it.id === id ? {
			...it,
			quantity: Number((it.quantity + delta).toFixed(3))
		} : it).filter((it) => it.quantity > 0));
		if (settings.enableSoundEffects) playSound("click");
	};
	const handleAddDraftItem = () => {
		setFeedback(null);
		const cleanName = itemName.trim();
		const parsedPrice = parseMoroccanNumber(itemPriceInput);
		const parsedQty = parseMoroccanNumber(itemQtyInput);
		const qty = parsedQty !== null && parsedQty > 0 ? parsedQty : 1;
		if (!cleanName) {
			if (settings.enableSoundEffects) playSound("error");
			setFeedback({
				type: "error",
				msg: isAr ? "كتب سمية السلعة أولا (مثلا: فول غليظ)" : "Please enter an item name"
			});
			itemNameRef.current?.focus();
			return;
		}
		const normalizedName = cleanName.toLowerCase();
		const existingProduct = products.find((p) => p.name.trim().toLowerCase() === normalizedName || p.nameEn && p.nameEn.trim().toLowerCase() === normalizedName || p.barcode && p.barcode.trim().toLowerCase() === normalizedName);
		if (existingProduct) {
			const effectivePrice = parsedPrice !== null && parsedPrice > 0 ? parsedPrice : existingProduct.price;
			addLineOrIncrement(existingProduct.name, effectivePrice, qty, itemUnit);
			setItemName("");
			setItemPriceInput("");
			setItemQtyInput("1");
			setItemUnit("piece");
			setShowProductSuggestions(false);
			if (settings.enableSoundEffects) playSound("beep");
			itemNameRef.current?.focus();
			return;
		}
		if (parsedPrice === null || parsedPrice <= 0) {
			if (settings.enableSoundEffects) playSound("error");
			setFeedback({
				type: "error",
				msg: isAr ? "كتب ثمن البيع صحيح (مثلا 7)" : "Please enter a valid price"
			});
			return;
		}
		handleOpenNewProductModal(qty, itemUnit);
	};
	const handleRemoveDraftItem = (id) => {
		setDraftItems((prev) => prev.filter((it) => it.id !== id));
		if (settings.enableSoundEffects) playSound("click");
	};
	const handleClearDraft = () => {
		setDraftItems([]);
		setItemName("");
		setItemPriceInput("");
		setItemQtyInput("1");
		setCustomerName("");
		setSelectedCustomerId(void 0);
		setSelectedCustomerPhone(void 0);
		setUseTax(false);
		setTaxRateInput("15");
		setFeedback(null);
		if (settings.enableSoundEffects) playSound("click");
	};
	const saveCurrentInvoice = () => {
		if (draftItems.length === 0) {
			if (settings.enableSoundEffects) playSound("error");
			setFeedback({
				type: "error",
				msg: isAr ? "الفاتورة خاوية — زيد سلعة على الأقل" : "Invoice is empty — add at least one item"
			});
			return null;
		}
		const cleanCust = customerName.trim();
		if (paymentMethod === "credit" && !cleanCust) {
			if (settings.enableSoundEffects) playSound("error");
			setFeedback({
				type: "error",
				msg: isAr ? "كتب سمية الزبون باش تسجل الفاتورة فدفتر الكريدي" : "Customer name is required for credit invoices"
			});
			return null;
		}
		const created = createManualInvoice({
			customerId: selectedCustomerId,
			customerName: cleanCust || void 0,
			customerPhone: selectedCustomerPhone,
			paymentMethod,
			items: draftItems.map((it) => ({
				name: it.name,
				price: it.price,
				quantity: it.quantity,
				unitType: it.unitType
			})),
			taxRatePct
		});
		setLastSavedOrder(created);
		setDraftItems([]);
		setItemName("");
		setItemPriceInput("");
		setItemQtyInput("1");
		setCustomerName("");
		setSelectedCustomerId(void 0);
		setSelectedCustomerPhone(void 0);
		setFeedback({
			type: "success",
			msg: isAr ? `تم حفظ الفاتورة ${created.orderNumber} بنجاح (${created.grandTotal.toFixed(2)} ${currencySymbol})` : `Invoice ${created.orderNumber} saved (${created.grandTotal.toFixed(2)} ${currencySymbol})`,
			order: created
		});
		onOrderSaved?.(created);
		return created;
	};
	const handleSaveClick = () => {
		saveCurrentInvoice();
	};
	const handlePrintStoreStyleClick = () => {
		if (draftItems.length > 0) {
			const saved = saveCurrentInvoice();
			if (saved) onPrintThermal(saved);
			return;
		}
		if (lastSavedOrder) {
			onPrintThermal(lastSavedOrder);
			return;
		}
		if (settings.enableSoundEffects) playSound("error");
		setFeedback({
			type: "error",
			msg: isAr ? "زيد سلعة واعمّر الفاتورة باش تطبعها" : "Add items to invoice before printing"
		});
	};
	const handleOpenNewCustomerModal = () => {
		const q = customerName.trim();
		const looksLikePhone = /^[\d+\s\-().]{4,}$/.test(q);
		setNewCustName(looksLikePhone ? "" : q);
		setNewCustPhone(looksLikePhone ? q : "");
		setShowCustomerSuggestions(false);
		setShowNewCustomerModal(true);
	};
	const handleConfirmRegisterNewCustomer = (e) => {
		e.preventDefault();
		const cleanName = newCustName.trim();
		const cleanPhone = newCustPhone.trim();
		if (!cleanName || !cleanPhone) return;
		const created = customers.find((c) => {
			const cDigits = (c.phone || "").replace(/\D+/g, "");
			const nDigits = cleanPhone.replace(/\D+/g, "");
			return cDigits.length >= 6 && cDigits === nDigits;
		}) || addCustomer({
			name: cleanName,
			phone: cleanPhone
		});
		setCustomerName(created.name);
		setSelectedCustomerId(created.id);
		setSelectedCustomerPhone(created.phone);
		setNewCustName("");
		setNewCustPhone("");
		setShowNewCustomerModal(false);
		setFeedback({
			type: "success",
			msg: isAr ? `✅ تم تسجيل الزبون "${created.name}" (${created.phone}) وربطه بالفاتورة` : `✅ Customer "${created.name}" registered and linked`
		});
	};
	const handleSendOrderWhatsApp = async (targetOrder, phoneOverride) => {
		if (sendingWhatsApp) return;
		let orderToSend = targetOrder;
		const phoneToUse = phoneOverride || targetOrder?.customerPhone || selectedCustomerPhone;
		if (!orderToSend) {
			if (draftItems.length > 0) orderToSend = saveCurrentInvoice() || void 0;
			else if (lastSavedOrder) orderToSend = lastSavedOrder;
		}
		if (!orderToSend) {
			if (settings.enableSoundEffects) playSound("error");
			setFeedback({
				type: "error",
				msg: isAr ? "زيد سلعة واعمّر الفاتورة باش تصيفطها فواتساب" : "Add items to send via WhatsApp"
			});
			return;
		}
		setSendingWhatsApp(true);
		try {
			await downloadAndSendInvoiceViaWhatsApp({
				order: orderToSend,
				settings,
				currencySymbol,
				language,
				customerPhoneOverride: phoneToUse
			});
			if (settings.enableSoundEffects) playSound("success");
		} catch {
			if (settings.enableSoundEffects) playSound("error");
		} finally {
			setSendingWhatsApp(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mb-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-sm sm:text-base font-black text-slate-900 dark:text-white",
						children: isAr ? "🧾 فاتورة سريعة - المحال ديالي" : "🧾 Quick Manual Invoice"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-500 dark:text-slate-400",
						children: isAr ? "أدخل أي سلعة وثمن حر (كاش أو دفتر كريدي) مع خيار الضريبة والطباعة الحرارية" : "Enter custom items & prices (Cash or Credit) with optional tax & thermal printing"
					})] })]
				}), onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onClose,
					className: "p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
					title: isAr ? "إغلاق لوحة الفاتورة السريعة" : "Close",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 sm:p-5 space-y-4",
				children: [
					feedback && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `px-3.5 py-2.5 rounded-xl border text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${feedback.type === "success" ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [feedback.type === "success" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: feedback.msg })]
						}), feedback.order && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleSendOrderWhatsApp(feedback.order, feedback.order?.customerPhone),
								disabled: sendingWhatsApp,
								className: "px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-[11px] font-black flex items-center gap-1 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "PDF + واتساب" : "PDF + WhatsApp" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => onPrintThermal(feedback.order),
								className: "px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-black flex items-center gap-1 hover:opacity-90 transition-opacity",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طباعة بحال الحانوت" : "Print Thermal" })]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 md:grid-cols-12 gap-3 items-start",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "md:col-span-7 relative",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "الزبون" : "Customer"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-4 h-4 text-slate-400 absolute right-3 rtl:right-3 rtl:left-auto left-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: customerName,
										onFocus: () => setShowCustomerSuggestions(true),
										onBlur: () => setTimeout(() => setShowCustomerSuggestions(false), 160),
										onChange: (e) => {
											setCustomerName(e.target.value);
											setSelectedCustomerId(void 0);
											setSelectedCustomerPhone(void 0);
											setShowCustomerSuggestions(true);
										},
										placeholder: isAr ? "سمية الزبون - إلا كان كريدي كتبها هنا" : "Customer name (required for credit)",
										className: "w-full py-2.5 pr-9 pl-3 rtl:pr-9 rtl:pl-3 text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
									})]
								}),
								showCustomerSuggestions && (filteredCustomers.length > 0 || customerName.trim().length > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "absolute z-20 mt-1 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800",
									children: filteredCustomers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2.5 flex items-center justify-between gap-2 bg-amber-50/70 dark:bg-amber-950/30",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-slate-700 dark:text-slate-300",
											children: isAr ? "هاد الزبون ما مسجلش" : "Customer not registered"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onMouseDown: (e) => {
												e.preventDefault();
												handleOpenNewCustomerModal();
											},
											className: "px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 shrink-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ زبون جديد" : "+ New Customer" })]
										})]
									}) : filteredCustomers.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onMouseDown: (e) => {
											e.preventDefault();
											setCustomerName(c.name);
											setSelectedCustomerId(c.id);
											setSelectedCustomerPhone(c.phone);
											setShowCustomerSuggestions(false);
										},
										className: "w-full px-3 py-2 text-right rtl:text-right ltr:text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-bold text-slate-900 dark:text-white",
											children: c.name
										}), c.phone && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] text-slate-500 font-mono",
											children: c.phone
										})] }), c.balance > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold tabular-nums",
											children: isAr ? `كريدي: ${c.balance.toFixed(2)}` : `Debt: ${c.balance.toFixed(2)}`
										})]
									}, c.id))
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "md:col-span-5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "طريقة الخلاص" : "Payment Method"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setPaymentMethod("cash"),
									className: `py-2.5 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors min-h-[42px] ${paymentMethod === "cash" ? "bg-emerald-600 border-emerald-600 text-white shadow-xs" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Banknote, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "💵 كاش" : "Cash" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setPaymentMethod("credit"),
									className: `py-2.5 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors min-h-[42px] ${paymentMethod === "credit" ? "bg-amber-600 border-amber-600 text-white shadow-xs" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "📒 دفتر كريدي" : "Credit" })]
								})]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-4 relative",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "السلعة (بحث سريع أو تسجيل جديد)" : "Item (Search or Add New)"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-slate-600 dark:text-emerald-300 absolute right-3 rtl:right-3 rtl:left-auto left-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												ref: itemNameRef,
												type: "text",
												value: itemName,
												onFocus: () => setShowProductSuggestions(true),
												onBlur: () => setTimeout(() => setShowProductSuggestions(false), 180),
												onChange: (e) => {
													setItemName(e.target.value);
													setShowProductSuggestions(true);
												},
												onKeyDown: (e) => {
													if (e.key === "Enter") {
														e.preventDefault();
														if (itemPriceInput.trim()) handleAddDraftItem();
														else if (filteredProducts.length === 1) handleSelectCatalogProduct(filteredProducts[0]);
														else if (itemName.trim() && filteredProducts.length === 0) handleOpenNewProductModal();
													}
												},
												placeholder: isAr ? "كتب اسم السلعة... مثال: فول غليظ" : "Item name e.g. Tomato",
												className: "w-full py-2.5 pr-9 pl-3 rtl:pr-9 rtl:pl-3 text-sm font-semibold bg-[#D6E8B0]/65 dark:bg-emerald-950/40 border border-[#9dbb6d] dark:border-emerald-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-600/80 dark:placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
											})]
										}),
										showProductSuggestions && itemName.trim().length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "absolute z-30 mt-1.5 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800",
											children: filteredProducts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-3 flex flex-wrap items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-bold text-slate-700 dark:text-slate-300",
													children: isAr ? `ما كايناش "${itemName.trim()}"` : `Not found "${itemName.trim()}"`
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onMouseDown: (e) => {
														e.preventDefault();
														const parsedQty = parseMoroccanNumber(itemQtyInput);
														handleOpenNewProductModal(parsedQty !== null && parsedQty > 0 ? parsedQty : 1, itemUnit);
													},
													className: "px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-2xs transition-colors",
													children: isAr ? "+ سجلها سلعة جديدة" : "+ Register New Item"
												})]
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [filteredProducts.slice(0, 60).map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onMouseDown: (e) => {
													e.preventDefault();
													handleSelectCatalogProduct(p);
												},
												className: "w-full px-3 py-2.5 text-right rtl:text-right ltr:text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center justify-between gap-2 transition-colors",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-xs font-extrabold text-slate-900 dark:text-white truncate",
														children: p.name
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[11px] font-semibold text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5",
														children: [
															p.price.toFixed(2),
															" ",
															currencySymbol,
															" / ",
															getUnitLabel(p.unitType),
															" -",
															" ",
															isAr ? `المخزون: ${p.stock}` : `Stock: ${p.stock}`
														]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "px-2 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-black shrink-0",
													children: ["+ ", isAr ? "أضف" : "Add"]
												})]
											}, p.id)), filteredProducts.length > 60 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "px-3 py-1.5 text-[10px] font-bold text-slate-500 bg-slate-50 dark:bg-slate-800/60 text-center",
												children: isAr ? `يتم عرض أول 60 سلعة من أصل ${filteredProducts.length}` : `Showing top 60 of ${filteredProducts.length}`
											})] })
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
										children: isAr ? `ثمن البيع (${currencySymbol})` : `Price (${currencySymbol})`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										inputMode: "decimal",
										value: itemPriceInput,
										onChange: (e) => setItemPriceInput(sanitizeDecimalInput(e.target.value)),
										onKeyDown: (e) => {
											if (e.key === "Enter") {
												e.preventDefault();
												handleAddDraftItem();
											}
										},
										placeholder: isAr ? "مثال: 7" : "e.g. 7",
										className: "w-full py-2.5 px-3 text-sm font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
										children: isAr ? "الكمية" : "Qty"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										inputMode: "decimal",
										value: itemQtyInput,
										onChange: (e) => setItemQtyInput(sanitizeDecimalInput(e.target.value)),
										onKeyDown: (e) => {
											if (e.key === "Enter") {
												e.preventDefault();
												handleAddDraftItem();
											}
										},
										placeholder: "1",
										className: "w-full py-2.5 px-3 text-sm font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
										children: isAr ? "الوحدة" : "Unit"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: itemUnit,
										onChange: (e) => setItemUnit(e.target.value),
										className: "w-full py-2.5 px-2.5 text-sm font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "piece",
												children: isAr ? "حبة" : "pcs"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "kg",
												children: isAr ? "كيلوغرام" : "kg"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "liter",
												children: isAr ? "لتر" : "L"
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "sm:col-span-2",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleAddDraftItem,
										className: "w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors min-h-[42px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "زيد للفاتورة" : "Add" })]
									})
								})
							]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center justify-between text-xs font-extrabold text-slate-700 dark:text-slate-200 px-1",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `العناصر المضافة (${draftItems.length})` : `Added Items (${draftItems.length})` })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "rounded-2xl border-2 border-emerald-500/50 dark:border-emerald-600/50 bg-slate-50/40 dark:bg-slate-950/40 min-h-[240px] max-h-[380px] overflow-y-auto",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full border-collapse text-sm",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
									className: "sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700 text-xs",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-right rtl:text-right ltr:text-left",
											children: isAr ? "السلعة" : "Item"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: isAr ? "الثمن" : "Price"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: isAr ? "الكمية" : "Qty"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: isAr ? "المجموع" : "Total"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-2.5 px-3 text-center",
											children: isAr ? "حيد" : "Remove"
										})
									] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
									className: "divide-y divide-slate-100 dark:divide-slate-800 text-slate-900 dark:text-slate-100",
									children: draftItems.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										colSpan: 5,
										className: "py-12 text-center text-slate-400 text-xs",
										children: isAr ? "مازال ما زدتي حتى سلعة — عمّر الخانات الفوق وضغط \"+ زيد للفاتورة\"" : "No items added yet — fill above and click Add"
									}) }) : draftItems.map((it) => {
										const lineTotal = it.price * it.quantity;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "hover:bg-white dark:hover:bg-slate-900/60",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-3 font-extrabold text-right rtl:text-right ltr:text-left text-sm",
													children: it.name
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3 text-center font-mono tabular-nums text-sm",
													children: [
														it.price.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-2.5 px-3 text-center",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => handleAdjustDraftQty(it.id, -1),
																className: "w-6 h-6 rounded-md bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 flex items-center justify-center transition-colors",
																title: isAr ? "نقص" : "Decrease",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3 h-3" })
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "min-w-[44px] text-center font-mono tabular-nums font-bold text-sm",
																children: [
																	it.quantity,
																	" ",
																	getUnitLabel(it.unitType)
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => handleAdjustDraftQty(it.id, 1),
																className: "w-6 h-6 rounded-md bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 flex items-center justify-center transition-colors",
																title: isAr ? "زيد" : "Increase",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3 h-3" })
															})
														]
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3 text-center font-mono tabular-nums font-black text-emerald-700 dark:text-emerald-400 text-sm",
													children: [
														lineTotal.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-2 px-3 text-center",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => handleRemoveDraftItem(it.id),
														className: "p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors inline-flex items-center justify-center",
														title: isAr ? "حيد هاد السلعة" : "Remove item",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
													})
												})
											]
										}, it.id);
									})
								})]
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 lg:grid-cols-12 gap-4 items-center",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "lg:col-span-5 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-center gap-2.5 cursor-pointer select-none text-xs font-extrabold text-amber-900 dark:text-amber-200",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: useTax,
										onChange: (e) => setUseTax(e.target.checked),
										className: "w-4 h-4 rounded accent-amber-600 cursor-pointer"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "بغيت نزيد الضريبة؟" : "Add Tax / VAT?" })]
								}), useTax && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 pt-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-amber-800 dark:text-amber-300",
											children: isAr ? "النسبة:" : "Rate:"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											inputMode: "decimal",
											value: taxRateInput,
											onChange: (e) => setTaxRateInput(sanitizeDecimalInput(e.target.value)),
											className: "w-20 py-1.5 px-2.5 text-xs font-mono tabular-nums font-bold bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-center text-slate-900 dark:text-white"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-black text-amber-800 dark:text-amber-300",
											children: "%"
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "lg:col-span-3 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-0.5 text-[11px] leading-tight",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-slate-600 dark:text-slate-400",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المجموع الفرعي:" : "Subtotal:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold",
											children: [
												subtotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									useTax && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-amber-700 dark:text-amber-300 font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `الضريبة (${taxRatePct}%):` : `Tax (${taxRatePct}%):` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums",
											children: [
												"+",
												taxAmount.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-xs font-black text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الإجمالي النهائي:" : "Total:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums text-[15px] text-emerald-600 dark:text-emerald-400",
											children: [
												grandTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "lg:col-span-4 flex flex-wrap items-center justify-end gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleSaveClick,
										className: "flex-1 sm:flex-initial py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors min-h-[44px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "💾 حفظ الفاتورة" : "Save Invoice" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => void handleSendOrderWhatsApp(),
										disabled: sendingWhatsApp,
										className: "flex-1 sm:flex-initial py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors min-h-[44px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "PDF + واتساب" : "PDF + WhatsApp" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handlePrintStoreStyleClick,
										className: "flex-1 sm:flex-initial py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white hover:opacity-90 text-white dark:text-slate-900 text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-opacity min-h-[44px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "🖨️ طباعة بحال الحانوت" : "Print Receipt" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: handleClearDraft,
										className: "py-2.5 px-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold min-h-[44px]",
										children: isAr ? "مسح" : "Clear"
									})
								]
							})
						]
					})
				]
			}),
			showNewCustomerModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				onClick: () => setShowNewCustomerModal(false),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleConfirmRegisterNewCustomer,
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-emerald-200 dark:border-emerald-800/70 space-y-4 animate-in fade-in zoom-in-95 duration-150",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "font-black text-base text-slate-900 dark:text-white",
								children: isAr ? "+ زبون جديد" : "+ New Customer"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowNewCustomerModal(false),
								className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
								children: isAr ? "الاسم الكامل" : "Full Name"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								required: true,
								autoFocus: true,
								value: newCustName,
								onChange: (e) => setNewCustName(e.target.value),
								placeholder: isAr ? "مثال: رشيد بنعلي" : "Customer name",
								className: "w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
								children: isAr ? "رقم الهاتف" : "Phone Number"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "tel",
								required: true,
								dir: "ltr",
								value: newCustPhone,
								onChange: (e) => setNewCustPhone(e.target.value),
								placeholder: "06xxxxxxxx",
								className: "w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-end gap-2 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowNewCustomerModal(false),
								className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								disabled: !newCustName.trim() || !newCustPhone.trim(),
								className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black shadow-xs",
								children: isAr ? "حفظ الزبون" : "Save Customer"
							})]
						})
					]
				})
			}),
			showNewProductModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				onClick: () => setShowNewProductModal(false),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleConfirmRegisterNewProduct,
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-emerald-200 dark:border-emerald-800/70 space-y-4 animate-in fade-in zoom-in-95 duration-150",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "font-black text-base text-slate-900 dark:text-white",
								children: isAr ? "تسجيل سلعة جديدة" : "Register New Product"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-0.5",
								children: [newProdName, newProdPriceInput ? ` · ${newProdPriceInput} ${currencySymbol} / ${getUnitLabel(newProdInvoiceUnit)}` : ""]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowNewProductModal(false),
								className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-3",
							children: [
								!newProdPriceInput.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
									children: isAr ? `ثمن البيع (${currencySymbol})` : `Selling Price (${currencySymbol})`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									inputMode: "decimal",
									value: newProdPriceInput,
									onChange: (e) => {
										setNewProdPriceInput(sanitizeDecimalInput(e.target.value));
										setNewProdError(null);
									},
									placeholder: isAr ? "ثمن البيع - مثال: 7" : "0.00",
									autoFocus: true,
									className: "w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-base font-mono font-black text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
									children: isAr ? `ثمن الشراء - باش يتحسب الربح (${currencySymbol})` : `Purchase Price (${currencySymbol})`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									inputMode: "decimal",
									value: newProdCostInput,
									onChange: (e) => {
										setNewProdCostInput(sanitizeDecimalInput(e.target.value));
										setNewProdError(null);
									},
									placeholder: isAr ? "ثمن الشراء - باش يتحسب الربح" : "Purchase price",
									autoFocus: Boolean(newProdPriceInput.trim()),
									className: "w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
									children: isAr ? "شحال عندك في المخزون؟" : "Current Stock"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										inputMode: "decimal",
										value: newProdStockInput,
										onChange: (e) => {
											setNewProdStockInput(sanitizeDecimalInput(e.target.value));
											setNewProdError(null);
										},
										placeholder: isAr ? "شحال عندك في المخزون؟" : "Stock quantity",
										className: "flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: newProdStockUnit,
										onChange: (e) => setNewProdStockUnit(e.target.value),
										className: "w-28 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "piece",
												children: isAr ? "حبة" : "pcs"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "kg",
												children: isAr ? "كيلوغرام" : "kg"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "liter",
												children: isAr ? "لتر" : "L"
											})
										]
									})]
								})] })
							]
						}),
						newProdError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300",
							children: newProdError
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black shadow-xs transition-colors",
								children: isAr ? "سجل و دوز" : "Save & Add"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: handlePassWithoutRegisterNewProduct,
								className: "w-full py-2.5 px-4 rounded-xl bg-slate-500 hover:bg-slate-600 text-white text-sm font-bold transition-colors",
								children: isAr ? "غير دوز بلا تسجيل" : "Pass Without Saving"
							})]
						})
					]
				})
			})
		]
	});
};
// src/components/orders/OrdersView.tsx
var OrdersView = () => {
	const { orders, products, customers, refundOrder, settings, currencySymbol, language, isOnline, offlineSalesQueue, isSyncingOfflineSales, syncPendingOfflineSales } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [filterMethod, setFilterMethod] = (0, import_react.useState)("all");
	const [selectedReceipt, setSelectedReceipt] = (0, import_react.useState)(null);
	const [receiptViewMode, setReceiptViewMode] = (0, import_react.useState)("thermal");
	const [pdfFeedback, setPdfFeedback] = (0, import_react.useState)(null);
	const [refundConfirmOrder, setRefundConfirmOrder] = (0, import_react.useState)(null);
	const [exchangeOrder, setExchangeOrder] = (0, import_react.useState)(null);
	const [showAccountingExportModal, setShowAccountingExportModal] = (0, import_react.useState)(false);
	const [showQuickInvoice, setShowQuickInvoice] = (0, import_react.useState)(true);
	const [visibleOrdersLimit, setVisibleOrdersLimit] = (0, import_react.useState)(40);
	const ordersSentinelRef = (0, import_react.useRef)(null);
	const handleDirectDownloadPdf = (order) => {
		try {
			const res = generateAndDownloadDetailedInvoicePdf({
				order,
				settings,
				currencySymbol,
				language
			});
			if (settings.enableSoundEffects) playSound("success");
			setPdfFeedback({
				ok: true,
				msg: isAr ? `✅ تم تنزيل الفاتورة بصيغة PDF بنجاح: ${res.filename}` : `✅ Invoice PDF downloaded: ${res.filename}`
			});
		} catch (err) {
			if (settings.enableSoundEffects) playSound("error");
			const details = err instanceof Error ? err.message : "";
			setPdfFeedback({
				ok: false,
				msg: isAr ? `⚠️ تعذر تحميل ملف PDF للفاتورة ${order.orderNumber}${details ? ` (${details})` : ""}` : `⚠️ Failed to download PDF for ${order.orderNumber}`
			});
		}
		setTimeout(() => setPdfFeedback(null), 4e3);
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
			setPdfFeedback({
				ok: true,
				msg: res.mode === "native_file_share" ? isAr ? `✅ تم تنزيل ومشاركة الفاتورة PDF (${res.filename})` : `✅ Shared Invoice PDF: ${res.filename}` : res.phoneTargeted ? isAr ? `✅ تم تحميل الفاتورة PDF (${res.filename}) وفتح واتساب الزبون — أرفق الملف واضغط إرسال` : `✅ Downloaded ${res.filename} & opened customer WhatsApp` : isAr ? `✅ تم تحميل الفاتورة PDF (${res.filename}) وفتح واتساب — اختر الزبون وأرفق الملف` : `✅ Downloaded ${res.filename} & opened WhatsApp`
			});
		} catch (err) {
			if (settings.enableSoundEffects) playSound("error");
			const details = err instanceof Error ? err.message : "";
			setPdfFeedback({
				ok: false,
				msg: isAr ? `⚠️ تعذر تحميل وإرسال PDF للفاتورة ${order.orderNumber}${details ? ` (${details})` : ""}` : `⚠️ Failed to send PDF via WhatsApp for ${order.orderNumber}`
			});
		}
		setTimeout(() => setPdfFeedback(null), 5e3);
	};
	const filteredOrders = (0, import_react.useMemo)(() => {
		const query = searchQuery.trim().toLowerCase();
		return orders.filter((o) => {
			const matchesMethod = filterMethod === "all" || o.paymentMethod === filterMethod;
			const matchesQuery = !query || o.orderNumber.toLowerCase().includes(query) || o.customerName && o.customerName.toLowerCase().includes(query) || o.items.some((i) => i.productName.toLowerCase().includes(query));
			return matchesMethod && matchesQuery;
		});
	}, [
		orders,
		filterMethod,
		searchQuery
	]);
	const displayedOrders = (0, import_react.useMemo)(() => filteredOrders.slice(0, visibleOrdersLimit), [filteredOrders, visibleOrdersLimit]);
	(0, import_react.useEffect)(() => {
		setVisibleOrdersLimit(40);
	}, [searchQuery, filterMethod]);
	(0, import_react.useEffect)(() => {
		const el = ordersSentinelRef.current;
		if (!el || visibleOrdersLimit >= filteredOrders.length) return;
		if (typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) setVisibleOrdersLimit((prev) => Math.min(filteredOrders.length, prev + 40));
		}, { rootMargin: "200px" });
		observer.observe(el);
		return () => observer.disconnect();
	}, [visibleOrdersLimit, filteredOrders.length]);
	const handleRefund = (order) => {
		setRefundConfirmOrder(order);
	};
	const confirmRefundNow = () => {
		if (!refundConfirmOrder) return;
		refundOrder(refundConfirmOrder.id, true);
		if (settings.enableSoundEffects) playSound("click");
		setRefundConfirmOrder(null);
	};
	const exportSalesCsv = () => {
		const headers = [
			isAr ? "رقم الفاتورة" : "Invoice Number",
			isAr ? "التاريخ والوقت" : "Date Time",
			isAr ? "العميل" : "Customer",
			isAr ? "طريقة الدفع" : "Payment Method",
			isAr ? "عدد القطع" : "Items Count",
			isAr ? "المجموع قبل الضريبة" : "Subtotal",
			isAr ? "الخصم" : "Discount",
			isAr ? "الضريبة" : "Tax",
			isAr ? "المجموع النهائي" : "Grand Total",
			isAr ? "التكلفة الإجمالية" : "Total Cost",
			isAr ? "صافي الربح" : "Net Profit",
			isAr ? "الحالة" : "Status"
		];
		const rows = filteredOrders.map((o) => {
			const itemsCount = o.items.reduce((sum, it) => sum + it.quantity, 0);
			return [
				`"${o.orderNumber}"`,
				`"${new Date(o.date).toLocaleString(isAr ? "ar-MA" : "fr-FR")}"`,
				`"${(o.customerName || (isAr ? "عميل عام" : "Walk-in")).replace(/"/g, "\"\"")}"`,
				`"${o.paymentMethod}"`,
				itemsCount,
				o.subtotal.toFixed(2),
				o.discountTotal.toFixed(2),
				o.taxTotal.toFixed(2),
				o.grandTotal.toFixed(2),
				o.costTotal.toFixed(2),
				o.profitTotal.toFixed(2),
				`"${o.status === "refunded" ? isAr ? "مسترجع" : "Refunded" : isAr ? "مكتمل" : "Completed"}"`
			];
		});
		const csvContent = "data:text/csv;charset=utf-8,﻿" + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
		const encodedUri = encodeURI(csvContent);
		const link = document.createElement("a");
		link.setAttribute("href", encodedUri);
		link.setAttribute("download", `kadi_pos_sales_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`);
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-3 mb-4 shrink-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-xl font-black text-slate-900 dark:text-white",
					children: isAr ? "📂 الفواتير المحفوظة" : t.orders
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-xs text-slate-500",
					children: [
						orders.length,
						" ",
						isAr ? "فاتورة مسجلة" : "invoices recorded"
					]
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowQuickInvoice((prev) => !prev),
							className: `px-3.5 py-2 text-xs font-black rounded-xl transition-colors flex items-center gap-1.5 shadow-xs shrink-0 ${showQuickInvoice ? "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700" : "bg-emerald-600 hover:bg-emerald-700 text-white"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: showQuickInvoice ? isAr ? "إخفاء الفاتورة السريعة" : "Hide Quick Invoice" : isAr ? "🧾 فاتورة سريعة - المحال ديالي" : "🧾 Quick Invoice" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative min-w-[200px]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "absolute right-3 rtl:right-3 rtl:left-auto left-3 rtl:right-auto top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: searchQuery,
								onChange: (e) => setSearchQuery(e.target.value),
								placeholder: isAr ? "ابحث برقم الفاتورة أو العميل..." : "Search invoice or customer...",
								className: "w-full py-2 px-9 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
							value: filterMethod,
							onChange: (e) => setFilterMethod(e.target.value),
							className: "py-2 px-3 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-700 dark:text-slate-300",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "all",
									children: isAr ? "جميع وسائل الدفع" : "All Payments"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "cash",
									children: t.cash
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "card",
									children: t.card
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "apple_pay",
									children: t.apple_pay
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "split",
									children: t.split
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "credit",
									children: t.credit
								})
							]
						}),
						offlineSalesQueue.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void syncPendingOfflineSales(),
							disabled: !isOnline || isSyncingOfflineSales,
							className: "px-3.5 py-2 text-xs font-extrabold rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white transition-colors flex items-center gap-1.5 shadow-2xs shrink-0",
							title: isAr ? "مزامنة المبيعات المحفوظة مؤقتاً في IndexedDB" : "Sync queued IndexedDB offline sales",
							children: [isSyncingOfflineSales ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Database, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSyncingOfflineSales ? isAr ? "جاري المزامنة..." : "Syncing..." : isAr ? `مزامنة IndexedDB (${offlineSalesQueue.length})` : `Sync Offline (${offlineSalesQueue.length})` })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								const filename = exportOrdersToExcel(filteredOrders, currencySymbol, language, products);
								if (settings.enableSoundEffects) playSound("success");
								setPdfFeedback({
									ok: true,
									msg: isAr ? `✅ تم تصدير ملف إكسل: ${filename}` : `✅ Exported Excel: ${filename}`
								});
								setTimeout(() => setPdfFeedback(null), 4e3);
							},
							className: "px-3.5 py-2 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 transition-colors flex items-center gap-1.5 shadow-2xs shrink-0",
							title: isAr ? "تصدير سجل المبيعات كملف Excel (.xlsx)" : "Export Sales to Excel",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير إكسل" : "Excel" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								const filename = exportOrdersToPdf({
									orders: filteredOrders,
									products,
									settings,
									currencySymbol,
									language,
									filterSummary: filterMethod === "all" ? void 0 : filterMethod
								});
								if (settings.enableSoundEffects) playSound("success");
								setPdfFeedback({
									ok: true,
									msg: isAr ? `✅ تم تحميل تقرير PDF: ${filename}` : `✅ Exported PDF: ${filename}`
								});
								setTimeout(() => setPdfFeedback(null), 4e3);
							},
							className: "px-3.5 py-2 text-xs font-bold rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-blue-700 dark:text-blue-300 transition-colors flex items-center gap-1.5 shadow-2xs shrink-0",
							title: isAr ? "تصدير سجل المبيعات كملف PDF" : "Export Sales to PDF",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير PDF" : "PDF" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: exportSalesCsv,
							className: "px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1.5 shadow-2xs shrink-0",
							title: isAr ? "تصدير سجل المبيعات كملف CSV" : "Export Sales to CSV",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير CSV" : "Export CSV" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowAccountingExportModal(true),
							className: "px-3.5 py-2 text-xs font-black rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 transition-colors flex items-center gap-1.5 shadow-2xs shrink-0 whitespace-nowrap",
							title: isAr ? "تصدير كشف المحاسبة والضريبة على القيمة المضافة TVA وفواتير ICE" : "Export Accounting TVA & ICE Report",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير المحاسبة TVA" : "Accounting TVA" })]
						})
					]
				})]
			}),
			pdfFeedback && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: `mb-3 px-4 py-2.5 rounded-xl text-xs font-bold border shrink-0 ${pdfFeedback.ok ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"}`,
				children: pdfFeedback.msg
			}),
			showQuickInvoice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QuickManualInvoicePanel, {
				onPrintThermal: (order) => {
					setReceiptViewMode("thermal");
					setSelectedReceipt(order);
				},
				onClose: () => setShowQuickInvoice(false)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex-1 min-h-[340px] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex-1 overflow-y-auto",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
						className: "w-full text-left rtl:text-right border-collapse text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
							className: "sticky top-0 bg-slate-100 dark:bg-slate-800/80 backdrop-blur-xs text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-700",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3.5 px-4",
									children: t.invoice_no
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3.5 px-4",
									children: t.date_time
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3.5 px-3",
									children: t.customer_name
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3.5 px-3",
									children: isAr ? "طريقة الدفع" : "Method"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3.5 px-3",
									children: isAr ? "العناصر" : "Items"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3.5 px-4 font-mono font-bold",
									children: t.total_to_pay
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3.5 px-3",
									children: isAr ? "الربح" : "Profit"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3.5 px-4 text-center",
									children: t.actions
								})
							] })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
							className: "divide-y divide-slate-100 dark:divide-slate-800 text-slate-900 dark:text-slate-100",
							children: filteredOrders.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
								colSpan: 8,
								className: "py-12 text-center text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-10 h-10 mx-auto mb-2 opacity-30" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "لا توجد فواتير مطابقة" : "No matching invoices" })]
							}) }) : displayedOrders.map((o) => {
								const isRefunded = o.status === "refunded";
								const isPartiallyRefunded = o.status === "partially_refunded";
								const totalItems = o.items.reduce((sum, it) => sum + it.quantity, 0);
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
									className: "hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: "py-3 px-4 font-mono font-extrabold text-slate-900 dark:text-white",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: o.orderNumber }),
												o.syncStatus === "pending_sync" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] font-sans font-bold text-amber-600 dark:text-amber-400 mt-0.5",
													children: isAr ? "أوفلاين · في انتظار المزامنة (IndexedDB)" : "Offline · Pending Sync"
												}),
												o.syncStatus === "syncing" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] font-sans font-bold text-blue-600 dark:text-blue-400 mt-0.5",
													children: isAr ? "جاري المزامنة..." : "Syncing..."
												}),
												o.createdOffline && o.syncStatus === "synced" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] font-sans font-bold text-emerald-600 dark:text-emerald-400 mt-0.5",
													children: isAr ? "أوفلاين · تمت المزامنة" : "Offline · Synced"
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: "py-3 px-4 text-slate-500 font-mono text-[11px]",
											children: [
												new Date(o.date).toLocaleDateString(),
												" ",
												new Date(o.date).toLocaleTimeString([], {
													hour: "2-digit",
													minute: "2-digit"
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-3 px-3",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-semibold text-slate-800 dark:text-slate-200",
												children: o.customerName || (isAr ? "عميل عام" : "Walk-in")
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-3 px-3",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 uppercase",
												children: o.paymentMethod
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: "py-3 px-3 text-slate-600 dark:text-slate-400 font-mono tabular-nums",
											children: [
												totalItems,
												" ",
												isAr ? "قطع" : "items"
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: "py-3 px-4 font-mono font-black text-slate-900 dark:text-white tabular-nums",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: isRefunded ? "line-through text-slate-400" : "",
													children: [
														o.grandTotal.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												isRefunded && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "mr-1 text-[10px] text-rose-500 font-bold",
													children: [
														"(",
														isAr ? "مسترجع" : "Refunded",
														")"
													]
												}),
												isPartiallyRefunded && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "mr-1 inline-block px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold",
													children: isAr ? "إرجاع / تبديل جزئي" : "Partial Return/Exch"
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-3 px-3",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-bold text-emerald-600 dark:text-emerald-400 tabular-nums",
												children: ["+", o.profitTotal.toFixed(2)]
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-3 px-4 text-center",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-center gap-1.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => handleDirectDownloadPdf(o),
														className: "px-2 py-1 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-emerald-600 dark:hover:bg-emerald-600 text-white transition-colors text-[11px] font-bold flex items-center gap-1",
														title: isAr ? "تنزيل الفاتورة بصيغة PDF مباشرة" : "Download Invoice PDF",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "PDF" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => void handleDownloadPdfAndWhatsApp(o),
														className: "px-2 py-1 rounded-lg bg-green-600 hover:bg-green-700 text-white transition-colors text-[11px] font-bold flex items-center gap-1",
														title: isAr ? "تحميل الفاتورة PDF وبعثها في واتساب" : "Download PDF & Send via WhatsApp",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "PDF + واتساب" : "WA PDF" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														onClick: () => {
															setReceiptViewMode("detailed");
															setSelectedReceipt(o);
														},
														className: "px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors text-[11px] font-bold flex items-center gap-1",
														title: isAr ? "فتح فاتورة مفصلة بالمنتوجات والثمن" : "Detailed Itemized Invoice",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فاتورة مفصلة" : "Detailed" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														onClick: () => {
															setReceiptViewMode("thermal");
															setSelectedReceipt(o);
														},
														className: "p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors",
														title: isAr ? "عرض الإيصال الحراري والباركود" : "View thermal receipt & QR",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4" })
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														onClick: () => {
															setReceiptViewMode("thermal");
															setSelectedReceipt(o);
														},
														className: "p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
														title: t.print_receipt,
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-4 h-4" })
													}),
													!isRefunded && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setExchangeOrder(o),
														className: "px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-100 transition-colors text-[11px] font-bold flex items-center gap-1 whitespace-nowrap",
														title: isAr ? "إرجاع جزئي أو استبدال سلع داخل الفاتورة" : "Partial Return / Exchange",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeftRight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرجاع / تبديل" : "Return/Exch" })]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														onClick: () => handleRefund(o),
														className: "p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors",
														title: isAr ? "استرجاع الفاتورة بالكامل" : "Full Refund",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-4 h-4" })
													})] })
												]
											})
										})
									]
								}, o.id);
							})
						})]
					}), visibleOrdersLimit < filteredOrders.length && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						ref: ordersSentinelRef,
						className: "p-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50/80 dark:bg-slate-900/80",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-slate-500 dark:text-slate-400 font-semibold",
							children: isAr ? `يُعرض ${displayedOrders.length} من أصل ${filteredOrders.length} فاتورة` : `Showing ${displayedOrders.length} of ${filteredOrders.length} invoices`
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setVisibleOrdersLimit((prev) => Math.min(filteredOrders.length, prev + 50)),
								className: "px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold",
								children: isAr ? "+50 فاتورة أخرى" : "+50 More"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setVisibleOrdersLimit(filteredOrders.length),
								className: "px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold",
								children: isAr ? "عرض الكل" : "Show All"
							})]
						})]
					})]
				})
			}),
			selectedReceipt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReceiptModal, {
				order: selectedReceipt,
				initialViewMode: receiptViewMode,
				onClose: () => setSelectedReceipt(null)
			}),
			refundConfirmOrder && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs",
				onClick: () => setRefundConfirmOrder(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95 duration-150",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-extrabold text-sm text-slate-900 dark:text-white",
							children: isAr ? "استرجاع الفاتورة" : "Refund Invoice"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed",
							children: isAr ? `هل أنت متأكد من استرجاع الفاتورة ${refundConfirmOrder.orderNumber} (${refundConfirmOrder.grandTotal.toFixed(2)} ${currencySymbol}) وإعادة السلع إلى المخزون؟` : `Refund order ${refundConfirmOrder.orderNumber} (${refundConfirmOrder.grandTotal.toFixed(2)} ${currencySymbol}) and restore items to stock?`
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-end gap-2 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setRefundConfirmOrder(null),
							className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
							children: isAr ? "إلغاء" : "Cancel"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: confirmRefundNow,
							className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs",
							children: isAr ? "تأكيد الاسترجاع" : "Confirm Refund"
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
					setPdfFeedback({
						ok: true,
						msg: message
					});
					setTimeout(() => setPdfFeedback(null), 4500);
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountingTvaExportModal, {
				isOpen: showAccountingExportModal,
				onClose: () => setShowAccountingExportModal(false)
			})
		]
	});
};
export { OrdersView };
