import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Cn as resolveOrderPaymentStatus, Nn as extractInvoiceLocalDateYMD, Nt as getLocalTodayYMD, Pn as filterAndSortInvoices, jn as calculateSalesReport, n as usePos } from "./PosContext-Bp79RfsZ.js";
import { t as EditOrderModal } from "./EditOrderModal-DpGFEcxW.js";
import { ReceiptModal } from "./ReceiptModal-D6M1025W.js";
import { Dn as CreditCard, G as Search, Hn as CircleCheck, Qn as Calendar, et as Receipt, p as User, r as X, ut as Pencil, vn as Eye } from "./vendor-ui-cArkjv07.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/orders/AllInvoicesModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var AllInvoicesModal = ({ isOpen, onClose }) => {
	const { orders, products, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [customerQuery, setCustomerQuery] = (0, import_react.useState)("");
	const [dateFilter, setDateFilter] = (0, import_react.useState)("");
	const [methodFilter, setMethodFilter] = (0, import_react.useState)("all");
	const [editingOrder, setEditingOrder] = (0, import_react.useState)(null);
	const [previewReceipt, setPreviewReceipt] = (0, import_react.useState)(null);
	const [savedToast, setSavedToast] = (0, import_react.useState)(null);
	const filteredInvoices = (0, import_react.useMemo)(() => filterAndSortInvoices(orders, {
		query: customerQuery,
		date: dateFilter,
		paymentMethod: methodFilter
	}), [
		orders,
		customerQuery,
		dateFilter,
		methodFilter
	]);
	const summary = (0, import_react.useMemo)(() => {
		const salesReport = calculateSalesReport(filteredInvoices, products);
		let cashCount = 0;
		let creditCount = 0;
		for (const o of filteredInvoices) if (o.paymentMethod === "credit") creditCount++;
		else cashCount++;
		return {
			totalAmount: salesReport.totalAmount,
			totalCost: salesReport.totalCost,
			totalProfit: salesReport.totalProfit,
			profitRatio: salesReport.profitRatio,
			cashCount,
			creditCount
		};
	}, [filteredInvoices, products]);
	if (!isOpen) return null;
	const todayYmd = getLocalTodayYMD();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
			onClick: onClose,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				onClick: (e) => e.stopPropagation(),
				className: "w-full max-w-4xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/60 flex items-center justify-between gap-3 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-5 h-5" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-black text-base text-slate-900 dark:text-white truncate",
									children: isAr ? "فواتير (كاش وكريدي)" : isFr ? "Toutes les factures (Cash & Crédit)" : "All Invoices (Cash & Credit)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate",
									children: isAr ? `${filteredInvoices.length} فاتورة · المجموع: ${summary.totalAmount.toFixed(2)} ${currencySymbol} · اضغط على أي فاتورة لتعديلها` : isFr ? `${filteredInvoices.length} factures · Total: ${summary.totalAmount.toFixed(2)} ${currencySymbol} · Cliquez pour modifier` : `${filteredInvoices.length} invoices · Total: ${summary.totalAmount.toFixed(2)} ${currencySymbol} · Click any invoice to edit`
								})]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: onClose,
							className: "p-2 rounded-xl bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors shrink-0",
							"aria-label": isAr ? "إغلاق" : "Close",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-12 gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "sm:col-span-7 relative",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: customerQuery,
										onChange: (e) => setCustomerQuery(e.target.value),
										autoFocus: true,
										placeholder: isAr ? "ابحث بالزبون أو رقم الفاتورة أو السلعة..." : isFr ? "Rechercher par client, n° facture ou produit..." : "Search by customer, invoice #, or product...",
										className: "w-full ps-9 pe-8 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
									}),
									customerQuery && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setCustomerQuery(""),
										className: "absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600",
										"aria-label": isAr ? "مسح البحث" : "Clear search",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "sm:col-span-5 flex items-center gap-1.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative flex-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "date",
											value: dateFilter,
											onChange: (e) => setDateFilter(e.target.value),
											"aria-label": isAr ? "تصفية بالتاريخ" : isFr ? "Filtrer par date" : "Filter by date",
											className: "w-full ps-8 pe-2 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setDateFilter((prev) => prev === todayYmd ? "" : todayYmd),
										className: `px-2.5 py-2 rounded-xl text-[11px] font-extrabold border whitespace-nowrap transition-colors ${dateFilter === todayYmd ? "bg-emerald-600 text-white border-emerald-600" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200"}`,
										children: isAr ? "اليوم" : isFr ? "Aujourd'hui" : "Today"
									}),
									dateFilter && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setDateFilter(""),
										className: "p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 text-xs font-bold",
										title: isAr ? "كل التواريخ" : isFr ? "Toutes les dates" : "All dates",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
									})
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-1.5",
								children: [
									{
										id: "all",
										label: isAr ? "الكل (كاش + كريدي)" : isFr ? "Toutes (Cash + Crédit)" : "All (Cash + Credit)"
									},
									{
										id: "cash",
										label: isAr ? "💵 كاش" : "💵 Cash"
									},
									{
										id: "credit",
										label: isAr ? "📒 كريدي" : isFr ? "📒 Crédit" : "📒 Credit"
									}
								].map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setMethodFilter(tab.id),
									className: `px-3 py-1 rounded-xl text-[11px] font-black border transition-colors ${methodFilter === tab.id ? tab.id === "credit" ? "bg-amber-500 text-white border-amber-500" : "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"}`,
									children: tab.label
								}, tab.id))
							}), savedToast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-black flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savedToast })]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-2 bg-slate-50/60 dark:bg-slate-950/40",
						children: filteredInvoices.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "py-16 text-center text-slate-400 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Receipt, { className: "w-10 h-10 mx-auto opacity-30" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-bold",
								children: isAr ? "لا توجد فواتير مطابقة للبحث أو التاريخ المحدد" : isFr ? "Aucune facture trouvée pour ce filtre" : "No matching invoices found"
							})]
						}) : filteredInvoices.map((ord) => {
							const pay = resolveOrderPaymentStatus(ord);
							const isCredit = pay.status === "credit";
							const isPartial = pay.status === "partial";
							const isRefunded = ord.status === "refunded";
							const itemsCount = (ord.items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0);
							const dateDisplay = extractInvoiceLocalDateYMD(ord.date);
							const timeDisplay = new Date(ord.date).toLocaleTimeString([], {
								hour: "2-digit",
								minute: "2-digit"
							});
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								role: "button",
								tabIndex: 0,
								onClick: () => setEditingOrder(ord),
								onKeyDown: (e) => {
									if (e.key === "Enter" || e.key === " ") {
										e.preventDefault();
										setEditingOrder(ord);
									}
								},
								className: "w-full p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-md transition-all cursor-pointer flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 group",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0 flex-1 space-y-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-1.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono font-black text-xs sm:text-sm text-slate-900 dark:text-white",
													children: ord.orderNumber
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${isCredit ? "bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-700" : isPartial ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800" : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"}`,
													children: isCredit ? isAr ? "كريدي" : isFr ? "Crédit" : "Credit" : isPartial ? isAr ? "دفع جزئي" : isFr ? "Partiel" : "Partial" : isAr ? "مدفوعة" : isFr ? "Payée" : "Paid"
												}),
												ord.isEdited && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-lg text-[10px] font-black bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300",
													children: isAr ? "تم التعديل" : isFr ? "Modifiée" : "Edited"
												}),
												isRefunded && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-lg text-[10px] font-black bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300",
													children: isAr ? "مسترجع" : isFr ? "Remboursée" : "Refunded"
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-100",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-3 h-3 text-slate-400" }), ord.customerName || (isAr ? "عميل عام" : isFr ? "Client comptoir" : "Walk-in")]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "inline-flex items-center gap-1 font-mono text-slate-500 dark:text-slate-400",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3 h-3 text-slate-400" }),
														dateDisplay,
														" ",
														timeDisplay
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "inline-flex items-center gap-1 text-slate-500 dark:text-slate-400",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-3 h-3 text-slate-400" }),
														itemsCount,
														" ",
														isAr ? "سلع" : isFr ? "articles" : "items"
													]
												})
											]
										}),
										ord.items && ord.items.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] text-slate-400 dark:text-slate-500 truncate",
											children: ord.items.slice(0, 4).map((it) => `${it.productName} ×${it.quantity}`).join(" · ")
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 shrink-0 ms-auto",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-end",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: `font-mono font-black text-sm sm:text-base tabular-nums ${isRefunded ? "line-through text-slate-400" : isCredit ? "text-rose-600 dark:text-rose-400" : isPartial ? "text-amber-600 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}`,
												children: [
													ord.grandTotal.toFixed(2),
													" ",
													currencySymbol
												]
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: (e) => {
												e.stopPropagation();
												setPreviewReceipt(ord);
											},
											className: "p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors",
											title: isAr ? "معاينة الفاتورة" : isFr ? "Voir le reçu" : "View Receipt",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4" })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 group-hover:bg-indigo-600 text-indigo-700 dark:text-indigo-300 group-hover:text-white text-[11px] font-black flex items-center gap-1 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تعديل" : isFr ? "Modifier" : "Edit" })]
										})
									]
								})]
							}, ord.id);
						})
					})
				]
			})
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EditOrderModal, {
			order: editingOrder,
			isOpen: !!editingOrder,
			onClose: () => setEditingOrder(null),
			onSaved: (updated) => {
				setSavedToast(isAr ? `تم تعديل الفاتورة ${updated.orderNumber} (${updated.grandTotal.toFixed(2)} ${currencySymbol})` : isFr ? `Facture ${updated.orderNumber} modifiée (${updated.grandTotal.toFixed(2)} ${currencySymbol})` : `Invoice ${updated.orderNumber} updated (${updated.grandTotal.toFixed(2)} ${currencySymbol})`);
				setTimeout(() => setSavedToast(null), 4e3);
			}
		}),
		previewReceipt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReceiptModal, {
			order: previewReceipt,
			initialViewMode: "detailed",
			onClose: () => setPreviewReceipt(null)
		})
	] });
};
export { AllInvoicesModal };
