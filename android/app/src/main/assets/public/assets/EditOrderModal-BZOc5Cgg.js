import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Cn as formatYMDWithArabicDay, Dn as toLocalDateYMD, On as toLocalTimeHM, Sn as formatYMDToDisplayDMY, Tn as resolveOrderPaymentStatus, bn as combineLocalDateAndTimeToIso, cn as playSound, gt as isPriceBelowCost, lt as LOSS_SALE_ERROR_MSG, n as usePos, xn as formatOrderTimeHM, xt as sanitizeDecimalInput, yt as parseMoroccanNumber } from "./PosContext-Dmm9MgFt.js";
import { Gn as CircleCheck, K as Search, Ln as Clock, Qn as ChartPie, Qt as History, Zn as Check, et as RefreshCw, kn as CreditCard, ot as Plus, p as User, pt as PenLine, r as X, tr as Calendar, w as Trash2, x as TriangleAlert } from "./vendor-ui-BYzNiyuv.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/orders/EditOrderModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var EditOrderModal = ({ order, isOpen, onClose, onSaved }) => {
	const { products, customers, updateOrder, currencySymbol, language, settings } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [dateYmd, setDateYmd] = (0, import_react.useState)("");
	const [timeHm, setTimeHm] = (0, import_react.useState)("12:00");
	const [paymentStatus, setPaymentStatus] = (0, import_react.useState)("paid");
	const [paymentMethod, setPaymentMethod] = (0, import_react.useState)("cash");
	const [paidAmountInput, setPaidAmountInput] = (0, import_react.useState)("");
	const [selectedCustomerId, setSelectedCustomerId] = (0, import_react.useState)("");
	const [customerNameInput, setCustomerNameInput] = (0, import_react.useState)("");
	const [discountInput, setDiscountInput] = (0, import_react.useState)("0");
	const [taxInput, setTaxInput] = (0, import_react.useState)("0");
	const [noteInput, setNoteInput] = (0, import_react.useState)("");
	const [lines, setLines] = (0, import_react.useState)([]);
	const [showHistory, setShowHistory] = (0, import_react.useState)(false);
	const [replacingKey, setReplacingKey] = (0, import_react.useState)(null);
	const [replaceSearch, setReplaceSearch] = (0, import_react.useState)("");
	const [addSearch, setAddSearch] = (0, import_react.useState)("");
	const [selectedNewProduct, setSelectedNewProduct] = (0, import_react.useState)(null);
	const [addQtyInput, setAddQtyInput] = (0, import_react.useState)("1");
	const [addPriceInput, setAddPriceInput] = (0, import_react.useState)("");
	const [addCostInput, setAddCostInput] = (0, import_react.useState)("0");
	const [showAddDropdown, setShowAddDropdown] = (0, import_react.useState)(false);
	const [addRowError, setAddRowError] = (0, import_react.useState)(null);
	const [submitError, setSubmitError] = (0, import_react.useState)(null);
	const productCostMap = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		products.forEach((p) => map.set(p.id, p));
		return map;
	}, [products]);
	(0, import_react.useEffect)(() => {
		if (!isOpen || !order) return;
		const resolvedPay = resolveOrderPaymentStatus(order);
		setDateYmd(toLocalDateYMD(order.date));
		setTimeHm(toLocalTimeHM(order.date));
		setPaymentStatus(resolvedPay.status);
		setPaymentMethod(order.paymentMethod === "credit" ? "cash" : order.paymentMethod);
		setPaidAmountInput(resolvedPay.status === "partial" ? String(resolvedPay.paidAmount) : String(order.grandTotal));
		setSelectedCustomerId(order.customerId || "");
		setCustomerNameInput(order.customerName || "");
		setDiscountInput(String(order.discountTotal || 0));
		setTaxInput(String(order.taxTotal || 0));
		setNoteInput(order.note || "");
		setShowHistory(false);
		setLines((order.items || []).map((it, idx) => {
			const catalogProd = productCostMap.get(it.productId);
			const resolvedCost = typeof it.costPrice === "number" && it.costPrice > 0 ? it.costPrice : catalogProd?.costPrice ?? 0;
			return {
				key: `${it.productId}-${idx}-${Date.now()}`,
				productId: it.productId,
				productName: it.productName,
				priceInput: String(it.price),
				costPrice: resolvedCost,
				quantityInput: String(it.quantity),
				unitType: it.unitType || catalogProd?.unitType,
				variantName: it.variantName,
				modifiers: it.modifiers,
				discount: it.discount || 0
			};
		}));
		setReplacingKey(null);
		setReplaceSearch("");
		setAddSearch("");
		setSelectedNewProduct(null);
		setAddQtyInput("1");
		setAddPriceInput("");
		setAddCostInput("0");
		setShowAddDropdown(false);
		setAddRowError(null);
		setSubmitError(null);
	}, [
		isOpen,
		order,
		productCostMap
	]);
	const replaceCandidates = (0, import_react.useMemo)(() => {
		const q = replaceSearch.trim().toLowerCase();
		return (!q ? products : products.filter((p) => p.name.toLowerCase().includes(q) || p.nameEn && p.nameEn.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode && p.barcode.toLowerCase().includes(q))).slice(0, 30);
	}, [products, replaceSearch]);
	const addCandidates = (0, import_react.useMemo)(() => {
		const q = addSearch.trim().toLowerCase();
		if (!q) return products.slice(0, 15);
		return products.filter((p) => p.name.toLowerCase().includes(q) || p.nameEn && p.nameEn.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode && p.barcode.toLowerCase().includes(q)).slice(0, 25);
	}, [products, addSearch]);
	const lineValidation = (0, import_react.useMemo)(() => {
		let hasLossViolation = false;
		let hasInvalidQty = false;
		let subtotal = 0;
		const evaluated = lines.map((line) => {
			const price = parseMoroccanNumber(line.priceInput);
			const qty = parseMoroccanNumber(line.quantityInput);
			const belowCost = isPriceBelowCost(price, line.costPrice);
			const badQty = !Number.isFinite(qty) || qty <= 0;
			if (belowCost) hasLossViolation = true;
			if (badQty) hasInvalidQty = true;
			const lineTotal = Number(Math.max(0, price * qty - (line.discount || 0)).toFixed(2));
			subtotal += lineTotal;
			return {
				...line,
				parsedPrice: price,
				parsedQty: qty,
				belowCost,
				badQty,
				lineTotal
			};
		});
		const discount = Math.max(0, parseMoroccanNumber(discountInput));
		const tax = Math.max(0, parseMoroccanNumber(taxInput));
		const grandTotal = Number(Math.max(0, subtotal - discount + tax).toFixed(2));
		return {
			evaluated,
			hasLossViolation,
			hasInvalidQty,
			subtotal: Number(subtotal.toFixed(2)),
			discount,
			tax,
			grandTotal
		};
	}, [
		lines,
		discountInput,
		taxInput
	]);
	const resolvedPartialPaid = (0, import_react.useMemo)(() => {
		if (paymentStatus === "paid") return lineValidation.grandTotal;
		if (paymentStatus === "credit") return 0;
		const parsed = parseMoroccanNumber(paidAmountInput);
		if (!Number.isFinite(parsed) || parsed < 0) return 0;
		return Number(Math.min(lineValidation.grandTotal, parsed).toFixed(2));
	}, [
		paymentStatus,
		paidAmountInput,
		lineValidation.grandTotal
	]);
	const remainingPartialDebt = Number(Math.max(0, lineValidation.grandTotal - resolvedPartialPaid).toFixed(2));
	if (!isOpen || !order) return null;
	const originalDateYmd = toLocalDateYMD(order.date);
	const dateChanged = Boolean(dateYmd && dateYmd !== originalDateYmd);
	const editHistoryList = [...order.editHistory || []].reverse();
	const handleUpdateLineField = (key, field, raw) => {
		const clean = sanitizeDecimalInput(raw);
		setLines((prev) => prev.map((l) => l.key === key ? {
			...l,
			[field]: clean
		} : l));
		if (submitError) setSubmitError(null);
	};
	const handleReplaceLineProduct = (key, prod) => {
		setLines((prev) => prev.map((l) => l.key === key ? {
			...l,
			productId: prod.id,
			productName: prod.name,
			priceInput: String(prod.price),
			costPrice: prod.costPrice || 0,
			unitType: prod.unitType,
			variantName: void 0,
			modifiers: void 0
		} : l));
		setReplacingKey(null);
		setReplaceSearch("");
		setSubmitError(null);
		if (settings.enableSoundEffects) playSound("beep");
	};
	const handleRemoveLine = (key) => {
		setLines((prev) => prev.filter((l) => l.key !== key));
		if (replacingKey === key) setReplacingKey(null);
		if (settings.enableSoundEffects) playSound("click");
	};
	const handlePickAddProduct = (prod) => {
		setSelectedNewProduct(prod);
		setAddSearch(prod.name);
		setAddPriceInput(String(prod.price));
		setAddCostInput(String(prod.costPrice || 0));
		setShowAddDropdown(false);
		setAddRowError(null);
	};
	const handleAddLine = () => {
		setAddRowError(null);
		const qty = parseMoroccanNumber(addQtyInput);
		const price = parseMoroccanNumber(addPriceInput);
		const cost = selectedNewProduct ? selectedNewProduct.costPrice || 0 : parseMoroccanNumber(addCostInput);
		const name = (selectedNewProduct ? selectedNewProduct.name : addSearch).trim();
		if (!name) {
			setAddRowError(isAr ? "اختر منتوج أو كتب سمية السلعة أولاً" : isFr ? "Sélectionnez ou saisissez un produit" : "Select or enter product name");
			return;
		}
		if (!Number.isFinite(qty) || qty <= 0) {
			setAddRowError(isAr ? "الكمية خاصها تكون أكبر من 0" : isFr ? "La quantité doit être > 0" : "Quantity must be > 0");
			return;
		}
		if (isPriceBelowCost(price, cost)) {
			if (settings.enableSoundEffects) playSound("error");
			setAddRowError(LOSS_SALE_ERROR_MSG);
			return;
		}
		if (price <= 0 && cost === 0) {
			setAddRowError(isAr ? "أدخل ثمن البيع" : isFr ? "Saisissez le prix de vente" : "Enter selling price");
			return;
		}
		setLines((prev) => [...prev, {
			key: `added-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
			productId: selectedNewProduct ? selectedNewProduct.id : `manual-${Date.now()}`,
			productName: name,
			priceInput: String(Number(price.toFixed(2))),
			costPrice: Number(cost.toFixed(2)),
			quantityInput: String(qty),
			unitType: selectedNewProduct?.unitType || "piece",
			discount: 0
		}]);
		setSelectedNewProduct(null);
		setAddSearch("");
		setAddQtyInput("1");
		setAddPriceInput("");
		setAddCostInput("0");
		setShowAddDropdown(false);
		setAddRowError(null);
		if (settings.enableSoundEffects) playSound("beep");
	};
	const addDraftParsedPrice = parseMoroccanNumber(addPriceInput);
	const addDraftCost = selectedNewProduct ? selectedNewProduct.costPrice || 0 : parseMoroccanNumber(addCostInput);
	const isAddDraftBelowCost = addPriceInput.trim() !== "" && isPriceBelowCost(addDraftParsedPrice, addDraftCost);
	const handleSave = (e) => {
		e.preventDefault();
		setSubmitError(null);
		if (lines.length === 0) {
			setSubmitError(isAr ? "خاص الفاتورة تحتوي على سلعة واحدة على الأقل" : isFr ? "La facture doit contenir au moins un produit" : "Invoice must contain at least one item");
			return;
		}
		if (lineValidation.hasLossViolation) {
			if (settings.enableSoundEffects) playSound("error");
			setSubmitError(LOSS_SALE_ERROR_MSG);
			return;
		}
		if (lineValidation.hasInvalidQty) {
			setSubmitError(isAr ? "الكمية خاصها تكون أكبر من 0 لكل سلعة" : isFr ? "Quantité invalide sur une ligne" : "Invalid quantity");
			return;
		}
		const selectedCust = selectedCustomerId ? customers.find((c) => c.id === selectedCustomerId) : void 0;
		const typedCustName = customerNameInput.trim();
		const resolvedCustomerId = selectedCust && typedCustName === selectedCust.name.trim() ? selectedCust.id : void 0;
		const resolvedCustomerName = typedCustName || void 0;
		if ((paymentStatus === "credit" || paymentStatus === "partial") && !resolvedCustomerName) {
			setSubmitError(isAr ? "اختر الزبون أو اكتب اسمه عند تحويل الفاتورة إلى الكريدي أو الدفع الجزئي" : isFr ? "Veuillez saisir le client pour une facture à crédit" : "Please enter a customer name for credit or partial invoice");
			return;
		}
		const isoDate = dateYmd ? combineLocalDateAndTimeToIso(dateYmd, timeHm) : order.date;
		const finalItems = lineValidation.evaluated.map((row) => ({
			productId: row.productId,
			productName: row.productName,
			price: Number(row.parsedPrice.toFixed(2)),
			costPrice: Number(row.costPrice.toFixed(2)),
			quantity: Number(row.parsedQty.toFixed(3)),
			unitType: row.unitType,
			variantName: row.variantName,
			modifiers: row.modifiers,
			discount: row.discount,
			total: row.lineTotal
		}));
		const finalMethod = paymentStatus === "credit" ? "credit" : paymentStatus === "partial" ? "split" : paymentMethod === "credit" ? "cash" : paymentMethod;
		const res = updateOrder(order.id, {
			date: isoDate,
			items: finalItems,
			discountTotal: lineValidation.discount,
			taxTotal: lineValidation.tax,
			paymentMethod: finalMethod,
			paymentStatus,
			paidAmount: resolvedPartialPaid,
			customerId: resolvedCustomerId,
			customerName: resolvedCustomerName,
			note: noteInput.trim() || void 0
		});
		if (!res.success || !res.order) {
			if (settings.enableSoundEffects) playSound("error");
			setSubmitError(res.message || "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE");
			return;
		}
		if (settings.enableSoundEffects) playSound("success");
		onSaved?.(res.order);
		onClose();
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		dir: "rtl",
		className: "fixed inset-0 z-[75] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150",
		onClick: onClose,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
			onSubmit: handleSave,
			onClick: (e) => e.stopPropagation(),
			className: "w-full max-w-4xl max-h-[94dvh] bg-slate-900 text-slate-100 rounded-3xl border border-slate-800 shadow-2xl flex flex-col overflow-hidden",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-4 border-b border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PenLine, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-black text-base text-white truncate",
									children: isAr ? `تعديل الفاتورة ${order.orderNumber}` : isFr ? `Modifier la facture ${order.orderNumber}` : `Edit Invoice ${order.orderNumber}`
								}), order.isEdited && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black",
									children: "تم التعديل"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-[11px] text-slate-400 truncate",
								children: [
									"يبقى رقم الفاتورة محفوظاً (",
									order.orderNumber,
									") ويُحفظ المجموع القديم في سجل التعديلات"
								]
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 shrink-0",
						children: [editHistoryList.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowHistory((v) => !v),
							className: `px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${showHistory ? "bg-amber-500/20 border-amber-500/40 text-amber-200" : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								"سجل التعديلات (",
								editHistoryList.length,
								")"
							] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: onClose,
							className: "w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors",
							"aria-label": "إغلاق",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-5 space-y-4",
					children: [
						(lineValidation.hasLossViolation || submitError) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							role: "alert",
							className: "p-3.5 rounded-2xl bg-rose-600 text-white font-black text-xs sm:text-sm flex items-center gap-2.5 shadow-md",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: submitError || "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE" })]
						}),
						showHistory && editHistoryList.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-2xl bg-amber-950/25 border border-amber-500/30 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs font-black text-amber-300 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "التعديلات السابقة المحفوظة (لا يُحذف أي سجل)" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-1.5 max-h-44 overflow-y-auto",
								children: editHistoryList.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] flex flex-wrap items-center justify-between gap-2",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-0.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-bold text-slate-200 tabular-nums",
											children: [
												"المجموع القديم: ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-amber-300 font-mono",
													children: entry.previousTotal.toFixed(2)
												}),
												" ← ",
												"الجديد: ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-emerald-400 font-mono",
													children: [
														entry.newTotal.toFixed(2),
														" ",
														currencySymbol
													]
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-slate-400",
											children: [
												"بواسطة ",
												entry.editedBy || "المدير",
												" · ",
												formatYMDToDisplayDMY(toLocalDateYMD(entry.editedAt)),
												" ",
												formatOrderTimeHM(entry.editedAt),
												entry.previousDate !== entry.newDate && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-sky-300 ms-2",
													children: [
														"(نُقلت من ",
														formatYMDToDisplayDMY(toLocalDateYMD(entry.previousDate)),
														" إلى ",
														formatYMDToDisplayDMY(toLocalDateYMD(entry.newDate)),
														")"
													]
												})
											]
										})]
									})
								}, entry.id))
							})]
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
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-4 h-4 text-sky-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "تعديل التاريخ والوقت" })]
										}), dateChanged && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[10px] font-bold",
											children: "ستنتقل الفاتورة لهذا اليوم"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[10px] font-bold text-slate-400 mb-1",
											children: "التاريخ"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "date",
											required: true,
											value: dateYmd,
											onChange: (e) => setDateYmd(e.target.value),
											className: "w-full px-2.5 py-2 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-hidden focus:ring-2 focus:ring-sky-500"
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[10px] font-bold text-slate-400 mb-1",
											children: "الساعة"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "time",
												value: timeHm,
												onChange: (e) => setTimeHm(e.target.value),
												className: "w-full ps-8 pe-2.5 py-2 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-hidden focus:ring-2 focus:ring-sky-500"
											})]
										})] })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] font-bold text-slate-400 tabular-nums",
										children: ["اليوم المحدد: ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sky-300",
											children: formatYMDWithArabicDay(dateYmd)
										})]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "block text-xs font-black text-slate-200 flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الزبون (اختيار من القائمة أو تعديل الاسم)" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: selectedCustomerId,
										onChange: (e) => {
											const nextId = e.target.value;
											setSelectedCustomerId(nextId);
											if (nextId) {
												const c = customers.find((item) => item.id === nextId);
												if (c) setCustomerNameInput(c.name);
											}
										},
										className: "w-full px-3 py-2 text-xs font-bold bg-slate-900 border border-slate-700 rounded-xl text-white",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "",
											children: "زبون حر / عميل عام"
										}), customers.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
											value: c.id,
											children: [
												c.name,
												" (",
												c.phone,
												")"
											]
										}, c.id))]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: customerNameInput,
										onChange: (e) => {
											setCustomerNameInput(e.target.value);
											if (selectedCustomerId) {
												const c = customers.find((item) => item.id === selectedCustomerId);
												if (c && e.target.value.trim() !== c.name.trim()) setSelectedCustomerId("");
											}
										},
										placeholder: "تعديل اسم الزبون...",
										className: "w-full px-3 py-2 text-xs font-semibold bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500"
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
									}), paymentStatus === "paid" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: paymentMethod,
										onChange: (e) => setPaymentMethod(e.target.value),
										className: "px-3 py-1.5 text-xs font-bold bg-slate-900 border border-slate-700 rounded-xl text-white",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "cash",
												children: "نقداً (كاش)"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "card",
												children: "بطاقة بنكية"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "apple_pay",
												children: "تحويل / Apple Pay"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "split",
												children: "مختلط"
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-3 gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setPaymentStatus("paid"),
											className: `min-h-[42px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-colors ${paymentStatus === "paid" ? "bg-emerald-600 border-emerald-500 text-white" : "bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "مدفوعة" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setPaymentStatus("credit"),
											className: `min-h-[42px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-colors ${paymentStatus === "credit" ? "bg-rose-600 border-rose-500 text-white" : "bg-slate-900 border-rose-900/60 text-rose-400 hover:bg-rose-950/40"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "كريدي" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setPaymentStatus("partial");
												if (!paidAmountInput || Number(paidAmountInput) >= lineValidation.grandTotal) setPaidAmountInput(String(Math.round(lineValidation.grandTotal / 2)));
											},
											className: `min-h-[42px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-colors ${paymentStatus === "partial" ? "bg-amber-600 border-amber-500 text-white" : "bg-slate-900 border-amber-900/50 text-amber-300 hover:bg-amber-950/30"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartPie, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "دفع جزئي" })]
										})
									]
								}),
								paymentStatus === "partial" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "block text-[11px] font-bold text-slate-300 mb-1",
										children: [
											"المبلغ المدفوع (",
											currencySymbol,
											")"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										inputMode: "decimal",
										value: paidAmountInput,
										onChange: (e) => setPaidAmountInput(sanitizeDecimalInput(e.target.value)),
										className: "w-full px-3 py-2 text-xs font-mono font-black bg-slate-900 border border-amber-500/50 rounded-xl text-white"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-col justify-center p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/30",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] font-bold text-rose-300",
											children: "الباقي كريدي على الزبون"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-sm font-black font-mono text-rose-400 tabular-nums",
											children: [
												remainingPartialDebt.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
									className: "text-xs font-black text-slate-200",
									children: [
										"سلع الفاتورة (",
										lines.length,
										")"
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-[11px] font-bold text-slate-400 tabular-nums",
									children: ["المجموع السابق: ", /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono text-slate-200",
										children: [
											order.grandTotal.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								})]
							}), lineValidation.evaluated.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-6 text-center rounded-2xl border border-dashed border-slate-700 text-xs text-slate-400",
								children: "لا توجد سلع في الفاتورة — أضف سلعة أسفله"
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-2",
								children: lineValidation.evaluated.map((line) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-3 rounded-2xl border transition-colors ${line.belowCost ? "bg-rose-950/40 border-rose-500/60" : "bg-slate-950/60 border-slate-800"}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "md:col-span-4 min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "font-bold text-xs sm:text-sm text-white truncate",
														children: line.productName
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex flex-wrap items-center gap-2 mt-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => {
																setReplacingKey(replacingKey === line.key ? null : line.key);
																setReplaceSearch("");
															},
															className: "px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 text-[11px] font-bold inline-flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "استبدال بسلعة أخرى" })]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-[11px] font-mono font-bold text-emerald-400 tabular-nums",
															children: [
																line.lineTotal.toFixed(2),
																" ",
																currencySymbol
															]
														})]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "md:col-span-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[10px] font-bold text-slate-400 mb-0.5",
														children: "الكمية"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "text",
														inputMode: "decimal",
														value: line.quantityInput,
														onChange: (e) => handleUpdateLineField(line.key, "quantityInput", e.target.value),
														className: `w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-xl border bg-slate-900 text-white ${line.badQty ? "border-rose-500" : "border-slate-700"}`
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "md:col-span-5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
														className: "block text-[10px] font-bold text-slate-400 mb-0.5",
														children: [
															"ثمن البيع (",
															currencySymbol,
															")"
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "text",
															inputMode: "decimal",
															value: line.priceInput,
															onChange: (e) => handleUpdateLineField(line.key, "priceInput", e.target.value),
															className: `flex-1 min-w-[90px] px-2.5 py-1.5 text-xs font-mono font-black rounded-xl border bg-slate-900 text-white ${line.belowCost ? "border-rose-500 ring-2 ring-rose-500/30 text-rose-300" : "border-slate-700"}`
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-[11px] font-extrabold font-mono whitespace-nowrap shrink-0 tabular-nums",
															children: [
																"الشراء: ",
																line.costPrice.toFixed(2),
																" ",
																currencySymbol
															]
														})]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "md:col-span-1 flex justify-end",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => handleRemoveLine(line.key),
														className: "p-2 rounded-xl text-rose-400 hover:bg-rose-950/60 transition-colors",
														title: "حذف السلعة",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
													})
												})
											]
										}),
										line.belowCost && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "mt-2 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-black flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE" })]
										}),
										replacingKey === line.key && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "mt-2.5 p-2.5 rounded-xl bg-slate-900 border border-sky-500/40 space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "relative flex-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "text",
														value: replaceSearch,
														onChange: (e) => setReplaceSearch(e.target.value),
														placeholder: "ابحث عن السلعة البديلة...",
														autoFocus: true,
														className: "w-full ps-8 pe-3 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded-lg text-white"
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setReplacingKey(null),
													className: "px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:bg-slate-800",
													children: "إغلاق"
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "max-h-40 overflow-y-auto divide-y divide-slate-800 rounded-lg bg-slate-950 border border-slate-800",
												children: replaceCandidates.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => handleReplaceLineProduct(line.key, p),
													className: "w-full px-3 py-2 text-start hover:bg-slate-800 flex items-center justify-between gap-2 text-xs",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-bold text-white truncate",
														children: p.name
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "font-mono text-[11px] text-slate-400 shrink-0 tabular-nums",
														children: [
															p.price.toFixed(2),
															" ",
															currencySymbol,
															" · شراء: ",
															(p.costPrice || 0).toFixed(2)
														]
													})]
												}, p.id))
											})]
										})
									]
								}, line.key))
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 space-y-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-black text-emerald-300 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "إضافة منتوج نسيته إلى الفاتورة" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 md:grid-cols-12 gap-2 items-end",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "md:col-span-4 relative",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-[10px] font-bold text-slate-400 mb-1",
													children: "المنتوج (من القائمة أو اسم حر)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "relative",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "text",
														value: addSearch,
														onFocus: () => setShowAddDropdown(true),
														onBlur: () => setTimeout(() => setShowAddDropdown(false), 180),
														onChange: (e) => {
															setAddSearch(e.target.value);
															setSelectedNewProduct(null);
															setShowAddDropdown(true);
															setAddRowError(null);
														},
														placeholder: "ابحث أو اكتب اسم السلعة...",
														className: "w-full ps-8 pe-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-xl text-white"
													})]
												}),
												showAddDropdown && addCandidates.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "absolute z-30 mt-1 w-full max-h-48 overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl shadow-2xl divide-y divide-slate-800",
													children: addCandidates.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onMouseDown: (e) => {
															e.preventDefault();
															handlePickAddProduct(p);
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
											className: "md:col-span-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-[10px] font-bold text-slate-400 mb-1",
												children: "الكمية"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												inputMode: "decimal",
												value: addQtyInput,
												onChange: (e) => setAddQtyInput(sanitizeDecimalInput(e.target.value)),
												className: "w-full px-2.5 py-2 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "md:col-span-4",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "block text-[10px] font-bold text-slate-400 mb-1",
												children: [
													"ثمن البيع (",
													currencySymbol,
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													inputMode: "decimal",
													value: addPriceInput,
													onChange: (e) => {
														setAddPriceInput(sanitizeDecimalInput(e.target.value));
														setAddRowError(null);
													},
													placeholder: "0.00",
													className: `flex-1 min-w-[75px] px-2.5 py-2 text-xs font-mono font-black bg-slate-900 border rounded-xl text-white ${isAddDraftBelowCost ? "border-rose-500 ring-2 ring-rose-500/30 text-rose-300" : "border-slate-700"}`
												}), selectedNewProduct ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "px-2 py-2 rounded-xl bg-amber-500/15 text-amber-200 text-[10px] font-extrabold font-mono whitespace-nowrap shrink-0",
													children: ["الشراء: ", (selectedNewProduct.costPrice || 0).toFixed(2)]
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													inputMode: "decimal",
													value: addCostInput,
													onChange: (e) => {
														setAddCostInput(sanitizeDecimalInput(e.target.value));
														setAddRowError(null);
													},
													placeholder: "الشراء",
													title: "ثمن الشراء",
													className: "w-20 px-2 py-2 text-[11px] font-mono font-bold bg-slate-900 border border-amber-500/40 rounded-xl text-amber-200"
												})]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "md:col-span-2",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: handleAddLine,
												disabled: isAddDraftBelowCost,
												className: "w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-black flex items-center justify-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "إضافة" })]
											})
										})
									]
								}),
								(isAddDraftBelowCost || addRowError) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "px-3 py-2 rounded-xl bg-rose-600 text-white text-[11px] font-black flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAddDraftBelowCost ? "IMPOSSIBLE, PRIX INFÉRIEUR AU PRIX D'ACHAT - VENTE À PERTE INTERDITE" : addRowError })]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "block text-[10px] font-bold text-slate-400 mb-1",
									children: [
										"الخصم (",
										currencySymbol,
										")"
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									inputMode: "decimal",
									value: discountInput,
									onChange: (e) => setDiscountInput(sanitizeDecimalInput(e.target.value)),
									className: "w-full px-3 py-1.5 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "block text-[10px] font-bold text-slate-400 mb-1",
									children: [
										"الضريبة (",
										currencySymbol,
										")"
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									inputMode: "decimal",
									value: taxInput,
									onChange: (e) => setTaxInput(sanitizeDecimalInput(e.target.value)),
									className: "w-full px-3 py-1.5 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-xl text-white"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[10px] font-bold text-slate-400 mb-1",
									children: "ملاحظة"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: noteInput,
									onChange: (e) => setNoteInput(e.target.value),
									placeholder: "...",
									className: "w-full px-3 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-xl text-white"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col justify-center items-end",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[10px] font-bold text-slate-400",
										children: "المجموع الجديد:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-lg font-black font-mono text-emerald-400 tabular-nums",
										children: [
											lineValidation.grandTotal.toFixed(2),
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
					className: "px-5 py-3.5 border-t border-slate-800 bg-slate-900/95 flex items-center justify-end gap-2 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800",
						children: "إلغاء"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "submit",
						disabled: lineValidation.hasLossViolation || lineValidation.hasInvalidQty || lines.length === 0,
						className: "min-h-[42px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-xs font-black flex items-center gap-1.5 shadow-sm",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "حفظ تعديلات الفاتورة" })]
					})]
				})
			]
		})
	});
};
export { EditOrderModal as t };
