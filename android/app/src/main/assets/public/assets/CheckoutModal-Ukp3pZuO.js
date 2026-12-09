import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Ct as computeCustomerVisitInsight, En as toLocalTimeHM, St as computeCumulativeLoyaltyPoints, Tn as toLocalDateYMD, n as usePos, vn as combineLocalDateAndTimeToIso, xn as formatYMDWithArabicDay } from "./PosContext-r9nbrYGm.js";
import { t as getT } from "./translations-jEJC4bAN.js";
import { G as Search, Kn as CircleAlert, N as Smartphone, On as CreditCard, Ot as MessageCircle, Wn as CircleCheck, Zn as ChartPie, at as Plus, er as Calendar, h as UserCheck, hr as Banknote, on as Gift, p as User, r as X, ur as BookOpen, x as TriangleAlert } from "./vendor-ui-LnaNww4r.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/pos/CheckoutModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CheckoutModal = ({ onClose, onSuccess }) => {
	const { cartGrandTotal, currencySymbol, completeCheckout, selectedCustomer, setSelectedCustomer, customers, orders, addCustomer, settings, language } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [method, setMethod] = (0, import_react.useState)("cash");
	const [amountTenderedStr, setAmountTenderedStr] = (0, import_react.useState)(cartGrandTotal.toString());
	const [splitCash, setSplitCash] = (0, import_react.useState)(0);
	const [splitCard, setSplitCard] = (0, import_react.useState)(0);
	const [creditNote, setCreditNote] = (0, import_react.useState)("");
	const [custSearchQuery, setCustSearchQuery] = (0, import_react.useState)("");
	const [showCustomerPicker, setShowCustomerPicker] = (0, import_react.useState)(false);
	const [showAddCustomer, setShowAddCustomer] = (0, import_react.useState)(false);
	const [newCustName, setNewCustName] = (0, import_react.useState)("");
	const [newCustPhone, setNewCustPhone] = (0, import_react.useState)("");
	const [validationError, setValidationError] = (0, import_react.useState)(null);
	const [useCustomDate, setUseCustomDate] = (0, import_react.useState)(false);
	const [customDateYmd, setCustomDateYmd] = (0, import_react.useState)(() => toLocalDateYMD());
	const [customTimeHm, setCustomTimeHm] = (0, import_react.useState)(() => toLocalTimeHM());
	const loyaltyEnabled = settings.loyaltyEnabled !== false;
	const pointsPer100 = Math.max(0, Number(settings.loyaltyPointsPer100 ?? 10));
	const pointValue = Math.max(0, Number(settings.loyaltyPointValue ?? 1));
	const maxRedeemablePoints = loyaltyEnabled && selectedCustomer && pointValue > 0 ? Math.min(Math.max(0, Math.floor(selectedCustomer.points)), Math.floor(cartGrandTotal / pointValue + 1e-9)) : 0;
	const [pointsToRedeem, setPointsToRedeem] = (0, import_react.useState)(0);
	(0, import_react.useEffect)(() => {
		setPointsToRedeem((prev) => {
			if (!loyaltyEnabled || !selectedCustomer) return 0;
			return Math.min(Math.max(0, Math.floor(prev)), maxRedeemablePoints);
		});
	}, [
		selectedCustomer?.id,
		maxRedeemablePoints,
		loyaltyEnabled
	]);
	const clampedPointsToRedeem = loyaltyEnabled && selectedCustomer ? Math.min(Math.max(0, Math.floor(pointsToRedeem)), maxRedeemablePoints) : 0;
	const loyaltyDiscount = Number(Math.min(cartGrandTotal, clampedPointsToRedeem * pointValue).toFixed(2));
	const payableTotal = Number(Math.max(0, cartGrandTotal - loyaltyDiscount).toFixed(2));
	const previewPointsEarned = (selectedCustomer ? computeCumulativeLoyaltyPoints(payableTotal, selectedCustomer.loyaltyCarrySpend || 0, pointsPer100, loyaltyEnabled) : {
		pointsEarned: 0,
		nextCarrySpend: 0
	}).pointsEarned;
	const selectedCustomerInsight = computeCustomerVisitInsight(selectedCustomer, orders, settings.storeName);
	(0, import_react.useEffect)(() => {
		setAmountTenderedStr(payableTotal.toString());
		if (method === "split") {
			setSplitCash(payableTotal);
			setSplitCard(0);
		}
		setValidationError(null);
	}, [payableTotal, method]);
	const amountTendered = parseFloat(amountTenderedStr) || 0;
	const changeDue = Math.max(0, Number((amountTendered - payableTotal).toFixed(2)));
	const presets = [
		payableTotal,
		Math.ceil(payableTotal / 10) * 10,
		Math.ceil(payableTotal / 50) * 50,
		100,
		200,
		500
	].filter((v, idx, arr) => v >= payableTotal && arr.indexOf(v) === idx);
	const handleKeyClick = (key) => {
		if (key === "C") {
			setAmountTenderedStr("0");
			return;
		}
		if (key === "BS") {
			setAmountTenderedStr((prev) => prev.length > 1 ? prev.slice(0, -1) : "0");
			return;
		}
		if (key === ".") {
			if (!amountTenderedStr.includes(".")) setAmountTenderedStr((prev) => prev + ".");
			return;
		}
		setAmountTenderedStr((prev) => prev === "0" ? key : prev + key);
	};
	const handleComplete = () => {
		setValidationError(null);
		let splitDetails = void 0;
		if (method === "split") {
			const splitTotal = splitCash + splitCard;
			if (Math.abs(splitTotal - payableTotal) > .05) {
				setValidationError(isAr ? "مجموع المبالغ المجزأة يجب أن يساوي صافي الفاتورة المطلوب دفعه" : isFr ? "La somme Cash + Carte doit égaler le total net" : "Split sum must equal net payable total");
				return;
			}
			splitDetails = {
				cash: splitCash,
				card: splitCard
			};
		}
		if (method === "credit" && !selectedCustomer) {
			setValidationError(isAr ? "يجب تحديد زبون لإتمام البيع الآجل" : isFr ? "Veuillez sélectionner un client pour la vente à crédit" : "Customer required for credit sale");
			return;
		}
		const checkoutOpts = {};
		if (clampedPointsToRedeem > 0) checkoutOpts.pointsToRedeem = clampedPointsToRedeem;
		if (useCustomDate && customDateYmd) checkoutOpts.customDate = combineLocalDateAndTimeToIso(customDateYmd, customTimeHm);
		const completed = completeCheckout(method, splitDetails, method === "cash" ? amountTendered : payableTotal, creditNote.trim() || void 0, Object.keys(checkoutOpts).length > 0 ? checkoutOpts : void 0);
		if (completed) onSuccess(completed);
	};
	const filteredCustomers = customers.filter((c) => c.name.toLowerCase().includes(custSearchQuery.toLowerCase()) || c.phone.includes(custSearchQuery)).slice(0, 5);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative w-full max-w-lg max-h-[92vh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "font-extrabold text-slate-900 dark:text-white text-lg",
						children: t.checkout
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400",
						children: selectedCustomer ? `${selectedCustomer.name} (${selectedCustomer.points} pts)` : t.guest_customer
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-6 py-4 bg-white text-black font-bold border-t border-gray-300 border-b border-gray-200 flex items-center justify-between shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs text-black font-bold",
							children: t.total_to_pay
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-baseline gap-2.5 flex-wrap",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-3xl font-black font-mono tracking-tight tabular-nums text-black",
								children: [
									payableTotal.toFixed(2),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-lg font-sans font-bold text-black",
										children: currencySymbol
									})
								]
							}), loyaltyDiscount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-xs font-mono font-bold text-gray-600 line-through",
								children: [
									cartGrandTotal.toFixed(2),
									" ",
									currencySymbol
								]
							})]
						}),
						loyaltyDiscount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] font-bold text-black mt-0.5",
							children: isAr ? `خصم نقاط الولاء: -${loyaltyDiscount.toFixed(2)} ${currencySymbol} (${clampedPointsToRedeem} نقطة)` : `Loyalty discount: -${loyaltyDiscount.toFixed(2)} ${currencySymbol} (${clampedPointsToRedeem} pts)`
						})
					] }), method === "cash" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-right rtl:text-left",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs text-black font-bold",
							children: t.change_due
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-2xl font-black font-mono tabular-nums text-black",
							children: [
								changeDue.toFixed(2),
								" ",
								currencySymbol
							]
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-6 space-y-4 overflow-y-auto",
					children: [
						method !== "credit" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-4 h-4 text-emerald-600 shrink-0" }), selectedCustomer ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "truncate",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-extrabold text-slate-900 dark:text-white",
												children: selectedCustomer.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] text-emerald-600 dark:text-emerald-400 font-mono ms-2",
												children: [selectedCustomer.points, " pts"]
											})]
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-semibold text-slate-600 dark:text-slate-300 truncate",
											children: isAr ? "ربط زبون لكسب أو استبدال النقاط" : isFr ? "Associer un client (points de fidélité)" : "Link customer to earn or redeem points"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 shrink-0",
										children: [selectedCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												setSelectedCustomer(null);
												setPointsToRedeem(0);
											},
											className: "text-[11px] font-bold text-rose-600 hover:underline",
											children: isAr ? "إزالة" : "Remove"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setShowCustomerPicker((v) => !v),
											className: "px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100",
											children: selectedCustomer ? isAr ? "تغيير" : "Change" : showCustomerPicker ? isAr ? "إغلاق" : "Close" : isAr ? "اختيار زبون" : "Select"
										})]
									})]
								}),
								selectedCustomer && selectedCustomerInsight && (selectedCustomerInsight.isAbsent15Days || selectedCustomerInsight.isReturningCustomer) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 ${selectedCustomerInsight.isAbsent15Days ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start gap-1.5 min-w-0",
										children: [selectedCustomerInsight.isAbsent15Days && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "leading-snug",
											children: selectedCustomerInsight.isAbsent15Days ? isAr ? `هاد الزبون غبر عليك ${selectedCustomerInsight.daysSinceLastVisit} يوم! سيفط ليه مساج: توحشناك، عندنا سلعة جديدة` : `Absent ${selectedCustomerInsight.daysSinceLastVisit} days — send win-back message` : isAr ? `هاد الزبون شرى عندك ${selectedCustomerInsight.visits} مرات من قبل، مجموع ${selectedCustomerInsight.totalSpent.toFixed(0)} ${currencySymbol}` : `${selectedCustomerInsight.visits} prior visits · ${selectedCustomerInsight.totalSpent.toFixed(0)} ${currencySymbol}`
										})]
									}), selectedCustomerInsight.isAbsent15Days && selectedCustomerInsight.whatsappWinBackHref && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
										href: selectedCustomerInsight.whatsappWinBackHref,
										target: "_blank",
										rel: "noopener noreferrer",
										className: "px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black flex items-center gap-1 whitespace-nowrap shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "واتساب" : "WhatsApp" })]
									})]
								}),
								showCustomerPicker && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2 pt-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative flex-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "absolute right-3 rtl:right-3 rtl:left-auto left-3 rtl:right-auto top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: custSearchQuery,
												onChange: (e) => setCustSearchQuery(e.target.value),
												placeholder: isAr ? "ابحث بالاسم أو رقم الهاتف..." : "Search name or phone...",
												className: "w-full py-1.5 px-8 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												const q = custSearchQuery.trim();
												const looksLikePhone = /^[\d+\s\-().]{4,}$/.test(q);
												setNewCustName(looksLikePhone ? "" : q);
												setNewCustPhone(looksLikePhone ? q : "");
												setShowAddCustomer(true);
											},
											className: "px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة زبون جديد" : "Add Customer" })]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "max-h-32 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700",
										children: filteredCustomers.length > 0 ? filteredCustomers.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setSelectedCustomer(c);
												setShowCustomerPicker(false);
												setShowAddCustomer(false);
											},
											className: "w-full p-2 text-start flex items-center justify-between hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-bold text-xs text-slate-900 dark:text-white",
												children: c.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] text-slate-400 font-mono",
												children: c.phone
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] font-bold font-mono text-emerald-600 dark:text-emerald-400",
												children: [c.points, " pts"]
											})]
										}, c.id)) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] font-bold text-slate-500",
												children: isAr ? "لم يتم العثور على الزبون" : "Customer not found"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => {
													const q = custSearchQuery.trim();
													const looksLikePhone = /^[\d+\s\-().]{4,}$/.test(q);
													setNewCustName(looksLikePhone ? "" : q);
													setNewCustPhone(looksLikePhone ? q : "");
													setShowAddCustomer(true);
												},
												className: "px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center gap-1 shrink-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة زبون جديد" : "Add Customer" })]
											})]
										})
									})]
								})
							]
						}),
						loyaltyEnabled && selectedCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 space-y-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Gift, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-extrabold text-slate-900 dark:text-white",
										children: isAr ? "نقاط الولاء للزبون" : isFr ? "Points de fidélité" : "Customer Loyalty Points"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 text-[11px] font-bold",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 font-mono border border-emerald-200 dark:border-emerald-800",
										children: [
											selectedCustomer.points,
											" pts",
											pointValue > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-slate-400 ms-1",
												children: [
													"(",
													(selectedCustomer.points * pointValue).toFixed(2),
													" ",
													currencySymbol,
													")"
												]
											})
										]
									}), previewPointsEarned > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-emerald-700 dark:text-emerald-400 font-mono",
										children: [
											"+",
											previewPointsEarned,
											" ",
											isAr ? "مكتسبة" : "earned"
										]
									})]
								})]
							}), maxRedeemablePoints > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2 pt-1 border-t border-emerald-200/70 dark:border-emerald-800/60",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-[11px] font-bold text-slate-700 dark:text-slate-300",
										children: isAr ? `استبدال النقاط كخصم (1 نقطة = ${pointValue} ${currencySymbol}):` : `Redeem points (1 pt = ${pointValue} ${currencySymbol}):`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setPointsToRedeem(0),
											className: `px-2 py-1 rounded-lg text-[10px] font-bold border ${clampedPointsToRedeem === 0 ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900" : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"}`,
											children: "0"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setPointsToRedeem(maxRedeemablePoints),
											className: `px-2.5 py-1 rounded-lg text-[10px] font-bold border ${clampedPointsToRedeem === maxRedeemablePoints ? "bg-emerald-600 text-white border-emerald-600" : "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700"}`,
											children: isAr ? `استعمال الكل (${maxRedeemablePoints})` : `Max (${maxRedeemablePoints})`
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: 0,
										max: maxRedeemablePoints,
										step: 1,
										value: clampedPointsToRedeem === 0 ? "" : clampedPointsToRedeem,
										placeholder: "0",
										onChange: (e) => {
											const raw = Math.floor(Number(e.target.value) || 0);
											setPointsToRedeem(Math.min(maxRedeemablePoints, Math.max(0, raw)));
										},
										className: "w-28 px-3 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums",
										children: clampedPointsToRedeem > 0 ? isAr ? `= خصم -${loyaltyDiscount.toFixed(2)} ${currencySymbol}` : `= -${loyaltyDiscount.toFixed(2)} ${currencySymbol} off` : isAr ? `الحد الأقصى المتاح: ${maxRedeemablePoints} نقطة` : `Up to ${maxRedeemablePoints} pts available`
									})]
								})]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 dark:text-slate-400",
								children: isAr ? `سيكسب الزبون +${previewPointsEarned} نقطة عند إتمام الدفع (${pointsPer100} نقطة لكل 100 ${currencySymbol})` : `Earns +${previewPointsEarned} pts on this purchase (${pointsPer100} pts / 100 ${currencySymbol})`
							})]
						}),
						validationError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: validationError })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-5 gap-2",
							children: [
								{
									id: "cash",
									label: t.cash,
									icon: Banknote
								},
								{
									id: "card",
									label: t.card,
									icon: CreditCard
								},
								{
									id: "apple_pay",
									label: t.apple_pay,
									icon: Smartphone
								},
								{
									id: "split",
									label: t.split,
									icon: ChartPie
								},
								{
									id: "credit",
									label: t.credit,
									icon: UserCheck
								}
							].map((m) => {
								const Icon = m.icon;
								const isSelected = method === m.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setMethod(m.id),
									className: `py-3 px-2 rounded-2xl border text-center transition-all flex flex-col items-center justify-center gap-1.5 ${isSelected ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 ring-2 ring-emerald-600/30" : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-5 h-5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold leading-tight line-clamp-1",
										children: m.label
									})]
								}, m.id);
							})
						}),
						method === "cash" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-bold text-slate-600 dark:text-slate-400 mb-2",
								children: isAr ? "المبالغ المقترحة السريعة:" : "Quick Cash Tender:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap gap-2",
								children: presets.map((val) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setAmountTenderedStr(val.toString()),
									className: `py-2 px-3.5 text-xs font-bold rounded-xl border transition-colors tabular-nums ${amountTenderedStr === val.toString() ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100"}`,
									children: [
										val.toFixed(2),
										" ",
										currencySymbol
									]
								}, val))
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-3 gap-2",
								children: [
									"1",
									"2",
									"3",
									"4",
									"5",
									"6",
									"7",
									"8",
									"9",
									".",
									"0",
									"BS"
								].map((key) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => handleKeyClick(key),
									className: `py-2 text-base font-bold rounded-xl active:scale-95 transition-colors ${key === "BS" ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600" : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-slate-200"}`,
									children: key === "BS" ? isAr ? "مسح" : "Del" : key
								}, key))
							})]
						}),
						method === "split" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-bold text-slate-700 dark:text-slate-300",
									children: isAr ? "تجزئة المبلغ بين نقد وبطاقة:" : "Split between Cash & Card:"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "block text-[11px] font-semibold text-slate-500 mb-1",
										children: [
											t.cash,
											" (",
											currencySymbol,
											")"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										step: "any",
										value: splitCash || "",
										onChange: (e) => {
											const val = parseFloat(e.target.value) || 0;
											setSplitCash(val);
											setSplitCard(Math.max(0, Number((payableTotal - val).toFixed(2))));
										},
										className: "w-full px-3 py-2 text-base font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "block text-[11px] font-semibold text-slate-500 mb-1",
										children: [
											t.card,
											" (",
											currencySymbol,
											")"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										step: "any",
										value: splitCard || "",
										onChange: (e) => {
											const val = parseFloat(e.target.value) || 0;
											setSplitCard(val);
											setSplitCash(Math.max(0, Number((payableTotal - val).toFixed(2))));
										},
										className: "w-full px-3 py-2 text-base font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
									})] })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs text-slate-500 text-center",
									children: [
										isAr ? "المجموع المجزأ:" : "Split total:",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-bold text-slate-900 dark:text-white tabular-nums",
											children: [
												(splitCash + splitCard).toFixed(2),
												" / ",
												payableTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})
									]
								})
							]
						}),
						method === "credit" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-3 p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 animate-in fade-in",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-4 h-4 text-amber-700 dark:text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-extrabold text-xs text-amber-950 dark:text-amber-200",
										children: isAr ? "دفتر الكريدي المغربي (Carnet de Crédit)" : "Customer Credit Ledger (Tab)"
									})]
								}), selectedCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setSelectedCustomer(null);
										setPointsToRedeem(0);
									},
									className: "text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline",
									children: isAr ? "تغيير الزبون" : "Change"
								})]
							}), !selectedCustomer ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-amber-800 dark:text-amber-300",
										children: isAr ? "اختر الزبون لتسجيل الفاتورة في حسابه، أو أضف زبوناً جديداً فوراً:" : "Select a customer or register a new one to record credit:"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "absolute right-3 rtl:right-3 rtl:left-auto left-3 rtl:right-auto top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: custSearchQuery,
											onChange: (e) => setCustSearchQuery(e.target.value),
											placeholder: isAr ? "ابحث بالاسم أو رقم الهاتف..." : "Search customer...",
											className: "w-full py-2 px-8 text-xs bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 rounded-xl focus:border-amber-500"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "max-h-36 overflow-y-auto divide-y divide-amber-100 dark:divide-amber-900/40 bg-white dark:bg-slate-900 rounded-xl border border-amber-200/70 dark:border-amber-800",
										children: filteredCustomers.length > 0 ? filteredCustomers.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setSelectedCustomer(c),
											className: "w-full p-2 text-start flex items-center justify-between hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-bold text-xs text-slate-900 dark:text-white",
												children: c.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] text-slate-400 font-mono",
												children: c.phone
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-end",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: `text-[11px] font-bold tabular-nums ${c.balance > 0 ? "text-amber-600 dark:text-amber-400" : "text-slate-400"}`,
													children: [
														isAr ? "الكريدي السابق:" : "Tab:",
														" ",
														c.balance.toFixed(2),
														" ",
														currencySymbol
													]
												})
											})]
										}, c.id)) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] font-bold text-slate-500",
												children: isAr ? "لم يتم العثور على الزبون" : "Customer not found"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => {
													const q = custSearchQuery.trim();
													const looksLikePhone = /^[\d+\s\-().]{4,}$/.test(q);
													setNewCustName(looksLikePhone ? "" : q);
													setNewCustPhone(looksLikePhone ? q : "");
													setShowAddCustomer(true);
												},
												className: "px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black flex items-center gap-1 shrink-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة زبون جديد" : "Add Customer" })]
											})]
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											const q = custSearchQuery.trim();
											const looksLikePhone = /^[\d+\s\-().]{4,}$/.test(q);
											setNewCustName(looksLikePhone ? "" : q);
											setNewCustPhone(looksLikePhone ? q : "");
											setShowAddCustomer(true);
										},
										className: "w-full py-2 text-xs font-bold text-amber-800 dark:text-amber-300 border border-dashed border-amber-300 dark:border-amber-800 rounded-xl hover:bg-amber-100/50 flex items-center justify-center gap-1.5 transition-colors",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة زبون جديد" : "Add New Customer" })]
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-800/80 space-y-2 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-extrabold text-slate-900 dark:text-white text-sm",
											children: selectedCustomer.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-400 font-mono",
											children: selectedCustomer.phone
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
											children: isAr ? "دفتر الكريدي" : "Credit Account"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-1 text-xs",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex justify-between text-slate-600 dark:text-slate-400",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الكريدي السابق بالدفتر:" : "Previous balance:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-bold font-mono tabular-nums",
													children: [
														selectedCustomer.balance.toFixed(2),
														" ",
														currencySymbol
													]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex justify-between text-amber-700 dark:text-amber-400 font-semibold",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ فاتورة المشتريات الحالية:" : "+ Current purchase:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-bold font-mono tabular-nums",
													children: [
														"+",
														payableTotal.toFixed(2),
														" ",
														currencySymbol
													]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex justify-between text-sm font-black text-amber-950 dark:text-amber-200 pt-1.5 border-t border-dashed border-amber-200 dark:border-amber-800",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "= مجموع الكريدي الجديد:" : "= New Total Debt:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono tabular-nums text-emerald-600 dark:text-emerald-400",
													children: [
														(selectedCustomer.balance + payableTotal).toFixed(2),
														" ",
														currencySymbol
													]
												})]
											})
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "ملاحظة الكريدي (اختياري):" : "Credit note (optional):"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: creditNote,
									onChange: (e) => setCreditNote(e.target.value),
									placeholder: isAr ? "مثال: أخذ السلعة مع الابن، الدفع في رأس الشهر..." : "e.g. Due end of month",
									className: "w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-amber-500"
								})] })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setUseCustomDate((v) => !v),
										className: `px-2.5 py-1 rounded-lg text-xs font-extrabold border transition-colors ${useCustomDate ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
										children: isAr ? "تعديل التاريخ" : "Custom Date"
									})]
								}), useCustomDate && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-400",
									children: formatYMDWithArabicDay(customDateYmd)
								})]
							}), useCustomDate && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "date",
									value: customDateYmd,
									onChange: (e) => setCustomDateYmd(e.target.value),
									className: "w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "time",
									value: customTimeHm,
									onChange: (e) => setCustomTimeHm(e.target.value),
									className: "w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: handleComplete,
							disabled: method === "cash" && amountTendered < payableTotal || method === "credit" && !selectedCustomer,
							className: `w-full py-4 px-4 rounded-2xl font-extrabold text-base text-white active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none transition-all flex items-center justify-center gap-2 shadow-xl ${method === "credit" ? "bg-amber-600 hover:bg-amber-700 shadow-amber-600/20" : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20"}`,
							children: method === "credit" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-5 h-5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: selectedCustomer ? isAr ? `تسجيل في دفتر الكريدي (${(selectedCustomer.balance + payableTotal).toFixed(2)} ${currencySymbol})` : `Charge to Tab (${(selectedCustomer.balance + payableTotal).toFixed(2)} ${currencySymbol})` : isAr ? "اختر زبوناً لإتمام البيع بالكريدي" : "Select a customer" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-5 h-5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								t.confirm_payment,
								" (",
								payableTotal.toFixed(2),
								" ",
								currencySymbol,
								")"
							] })] })
						})
					]
				})
			]
		}), showAddCustomer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs",
			onClick: () => setShowAddCustomer(false),
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onClick: (e) => e.stopPropagation(),
				onSubmit: (e) => {
					e.preventDefault();
					const cleanName = newCustName.trim();
					const cleanPhone = newCustPhone.trim();
					if (!cleanName || !cleanPhone) return;
					const existingByPhone = customers.find((c) => {
						const cDigits = (c.phone || "").replace(/\D+/g, "");
						const nDigits = cleanPhone.replace(/\D+/g, "");
						return cDigits.length >= 6 && cDigits === nDigits;
					});
					if (existingByPhone) setSelectedCustomer(existingByPhone);
					else {
						const created = addCustomer({
							name: cleanName,
							phone: cleanPhone
						});
						setSelectedCustomer(created);
					}
					setNewCustName("");
					setNewCustPhone("");
					setCustSearchQuery("");
					setShowAddCustomer(false);
					setShowCustomerPicker(false);
				},
				className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-emerald-200 dark:border-emerald-800 space-y-4 animate-in fade-in zoom-in-95 duration-150",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-black text-base text-slate-900 dark:text-white",
							children: isAr ? "إضافة زبون جديد" : "Add New Customer"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setShowAddCustomer(false),
							className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
							children: isAr ? "الاسم" : "Name"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							required: true,
							autoFocus: true,
							value: newCustName,
							onChange: (e) => setNewCustName(e.target.value),
							placeholder: isAr ? "اسم الزبون" : "Customer name",
							className: "w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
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
							className: "w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
						})] })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-end gap-2 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setShowAddCustomer(false),
							className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
							children: isAr ? "إلغاء" : "Cancel"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "submit",
							disabled: !newCustName.trim() || !newCustPhone.trim(),
							className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black shadow-xs",
							children: isAr ? "حفظ واختيار للفاتورة" : "Save & Select"
						})]
					})
				]
			})
		})]
	});
};
export { CheckoutModal };
