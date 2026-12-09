import "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { n as usePos } from "./PosContext-r9nbrYGm.js";
import { t as getT } from "./translations-jEJC4bAN.js";
import { Hn as CirclePause, L as ShoppingBag, r as X, w as Trash2 } from "./vendor-ui-LnaNww4r.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
require_react();
var import_jsx_runtime = require_jsx_runtime();
var HeldTicketsModal = ({ onClose }) => {
	const { heldTickets, restoreHeldTicket, deleteHeldTicket, currencySymbol, language } = usePos();
	getT(language);
	const isAr = language === "ar";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[85vh]",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CirclePause, { className: "w-5 h-5 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
						className: "font-bold text-slate-900 dark:text-white text-base",
						children: [
							isAr ? "الطلبات المعلقة" : "Held Tickets",
							" (",
							heldTickets.length,
							")"
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					onClick: onClose,
					className: "p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex-1 overflow-y-auto p-4 space-y-3",
				children: heldTickets.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-center py-12 text-slate-400",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-12 h-12 mx-auto mb-2 opacity-30" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-semibold",
						children: isAr ? "لا توجد طلبات معلقة حالياً" : "No held tickets"
					})]
				}) : heldTickets.map((tkt) => {
					const itemsCount = tkt.items.reduce((s, i) => s + i.quantity, 0);
					const totalAmount = tkt.items.reduce((s, i) => s + i.price * i.quantity, 0);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "font-bold text-sm text-slate-900 dark:text-white truncate",
									children: tkt.title
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-slate-400 mt-0.5",
									children: [
										new Date(tkt.date).toLocaleTimeString([], {
											hour: "2-digit",
											minute: "2-digit"
										}),
										" · ",
										itemsCount,
										" ",
										isAr ? "قطع" : "items"
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums",
									children: [
										totalAmount.toFixed(2),
										" ",
										currencySymbol
									]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								onClick: () => deleteHeldTicket(tkt.id),
								className: "p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors",
								title: isAr ? "حذف" : "Delete",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								onClick: () => {
									restoreHeldTicket(tkt.id);
									onClose();
								},
								className: "px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors shadow-sm",
								children: isAr ? "استرجاع الطلب" : "Restore"
							})]
						})]
					}, tkt.id);
				})
			})]
		})
	});
};
export { HeldTicketsModal };
