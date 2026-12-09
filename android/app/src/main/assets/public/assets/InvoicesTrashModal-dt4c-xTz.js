import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Dn as toLocalDateYMD, G as getTrashBatchRemainingDays, Sn as formatYMDToDisplayDMY, W as computeOutstandingCreditSummary, n as usePos, xn as formatOrderTimeHM } from "./PosContext-Dmm9MgFt.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
import { B as ShieldCheck, Ft as Lock, Gn as CircleCheck, Ln as Clock, Q as RotateCcw, Tn as Download, V as ShieldAlert, pn as FileText, r as X, w as Trash2, x as TriangleAlert, yt as PackageCheck } from "./vendor-ui-BYzNiyuv.js";
// src/components/orders/ClearAllInvoicesModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ClearAllInvoicesModal = ({ onClose, onSuccess }) => {
	const { orders, customers, currencySymbol, clearAllInvoicesToTrash } = usePos();
	const [pin, setPin] = (0, import_react.useState)("");
	const [confirmWord, setConfirmWord] = (0, import_react.useState)("");
	const [isSubmitting, setIsSubmitting] = (0, import_react.useState)(false);
	const [errorMsg, setErrorMsg] = (0, import_react.useState)(null);
	const creditSummary = (0, import_react.useMemo)(() => computeOutstandingCreditSummary(orders, customers), [orders, customers]);
	const canClear = orders.length > 0 && !creditSummary.hasAnyCredit && pin.trim().length > 0 && confirmWord.trim() === "مسح" && !isSubmitting;
	const handleConfirmClear = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		if (orders.length === 0) {
			setErrorMsg("لا توجد فواتير حالية لمسحها.");
			return;
		}
		if (creditSummary.hasAnyCredit) {
			setErrorMsg(`لا يمكن المسح لأن الكريدي المتبقي هو ${creditSummary.totalOutstandingCredit.toFixed(2)} ${currencySymbol}. يجب أن يكون الكريدي 0.`);
			return;
		}
		if (!pin.trim()) {
			setErrorMsg("يرجى إدخال الرمز السري للمدير (PIN).");
			return;
		}
		if (confirmWord.trim() !== "مسح") {
			setErrorMsg("يرجى كتابة كلمة \"مسح\" بالضبط للتأكيد.");
			return;
		}
		setIsSubmitting(true);
		try {
			const res = await clearAllInvoicesToTrash({
				pin: pin.trim(),
				confirmationWord: confirmWord.trim()
			});
			if (!res.success) {
				setErrorMsg(res.message);
				return;
			}
			if (onSuccess) onSuccess(res.message);
			onClose();
		} finally {
			setIsSubmitting(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5",
		dir: "rtl",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "bg-slate-900 border border-rose-500/35 rounded-3xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto text-slate-100",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-3 sticky top-0 bg-slate-900/95 backdrop-blur-xs z-10",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3 min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-base font-black text-white",
							children: "مسح جميع الفواتير"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-400 mt-0.5",
							children: "يُستعمل فقط قبل بدء العمل أو عند تفويت المحل حيث الكريدي 0"
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onClose,
					className: "p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300",
					"aria-label": "إغلاق",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: handleConfirmClear,
				className: "p-4 sm:p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-2xl bg-amber-500/10 border border-amber-500/35 p-3.5 flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5 text-amber-400 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "font-black text-amber-200 text-sm tabular-nums",
								children: [
									"تنبيه: سيتم نقل ",
									orders.length,
									" فاتورة إلى سلة المهملات"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-amber-200/85 leading-relaxed",
								children: orders.length === 0 ? "لا توجد فواتير حالية في السجل." : `تأكد قبل المتابعة: هذا الإجراء سينقل جميع الفواتير (${orders.length} فاتورة) من الواجهة إلى سلة المهملات لمدة 30 يوماً.`
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `rounded-2xl border p-3.5 flex items-start gap-3 ${creditSummary.hasAnyCredit ? "bg-rose-500/12 border-rose-500/40 text-rose-200" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"}`,
						children: [creditSummary.hasAnyCredit ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-5 h-5 text-rose-400 shrink-0 mt-0.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-5 h-5 text-emerald-400 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs space-y-1 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-black tabular-nums",
								children: creditSummary.hasAnyCredit ? `شرط الكريدي غير مستوفى — الكريدي الحالي: ${creditSummary.totalOutstandingCredit.toFixed(2)} ${currencySymbol}` : `شرط الكريدي مستوفى — الكريدي الحالي: 0.00 ${currencySymbol}`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "opacity-85 leading-relaxed",
								children: creditSummary.hasAnyCredit ? "لا يمكن مسح الفواتير ما دام هناك كريدي على الزبناء أو فواتير غير مؤداة. قم بتصفية جميع الديون أولاً ليصبح الكريدي 0." : "جميع الديون مصفّرة (0)، ويمكن تنفيذ العملية بأمان."
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-2xl bg-slate-800/70 border border-slate-700/80 p-3.5 space-y-2 text-xs text-slate-300",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 text-sky-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"قبل المسح، سيتم تلقائياً حفظ ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
										className: "text-white",
										children: "ملف نسخة احتياطية واحد"
									}),
									" في الهاتف."
								] })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4 text-amber-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"الفواتير تمشي لـ ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
										className: "text-white",
										children: "سلة المهملات لمدة 30 يوماً"
									}),
									" مع إمكانية الاسترجاع، وبعد 30 يوماً يتم المسح النهائي ويبدأ الترقيم من ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
										className: "text-white",
										children: "1"
									}),
									"."
								] })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageCheck, { className: "w-4 h-4 text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-emerald-300 font-bold",
									children: "المنتجات والمخزون والصور لا تُمس أبداً ولا يتم حذفها."
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-3 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-300 mb-1.5",
							children: "1. أدخل الرمز السري للمدير (PIN)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "password",
								inputMode: "numeric",
								maxLength: 10,
								value: pin,
								onChange: (e) => {
									setPin(e.target.value);
									setErrorMsg(null);
								},
								disabled: creditSummary.hasAnyCredit || orders.length === 0 || isSubmitting,
								placeholder: "••••",
								className: "w-full min-h-[44px] ps-10 pe-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-sm tracking-widest focus:outline-hidden focus:ring-2 focus:ring-rose-500 disabled:opacity-50"
							})]
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-bold text-slate-300 mb-1.5",
							children: [
								"2. اكتب كلمة ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-rose-400 font-black",
									children: "“مسح”"
								}),
								" للتأكيد"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: confirmWord,
							onChange: (e) => {
								setConfirmWord(e.target.value);
								setErrorMsg(null);
							},
							disabled: creditSummary.hasAnyCredit || orders.length === 0 || isSubmitting,
							placeholder: "اكتب: مسح",
							className: "w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-rose-500 disabled:opacity-50"
						})] })]
					}),
					errorMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "rounded-xl bg-rose-950/70 border border-rose-500/40 px-3.5 py-2.5 text-xs font-bold text-rose-200",
						children: errorMsg
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5 pt-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							disabled: !canClear,
							className: "flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-black transition-colors flex items-center justify-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSubmitting ? "جاري حفظ النسخة والنقل للسلة..." : "حفظ النسخة ونقل الفواتير للسلة" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: onClose,
							className: "min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold",
							children: "إلغاء"
						})]
					})
				]
			})]
		})
	});
};
// src/components/orders/InvoicesTrashModal.tsx
var InvoicesTrashModal = ({ onClose, onSuccess }) => {
	const { invoicesTrashState, restoreInvoicesFromTrash, purgeExpiredInvoicesTrashNow, currencySymbol } = usePos();
	const [feedback, setFeedback] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		purgeExpiredInvoicesTrashNow();
	}, [purgeExpiredInvoicesTrashNow]);
	const handleRestoreBatch = (batchId) => {
		const res = restoreInvoicesFromTrash(batchId);
		setFeedback({
			ok: res.success,
			msg: res.message
		});
		if (res.success && onSuccess) {
			onSuccess(res.message);
			onClose();
		}
	};
	const totalTrashedInvoices = invoicesTrashState.batches.reduce((sum, b) => sum + b.orders.length, 0);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5",
		dir: "rtl",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto text-slate-100",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-3 sticky top-0 bg-slate-900/95 backdrop-blur-xs z-10",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3 min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "text-base font-black text-white",
							children: [
								"سلة المهملات — الفواتير (",
								totalTrashedInvoices,
								")"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-slate-400 mt-0.5",
							children: [
								"تبقى الفواتير هنا لمدة ",
								30,
								" يوماً قبل المسح النهائي"
							]
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onClose,
					className: "p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300",
					"aria-label": "إغلاق",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 sm:p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-2xl bg-slate-800/70 border border-slate-700 p-3.5 text-xs text-slate-300 space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "font-bold text-white flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4 text-amber-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "مدة الاحتفاظ: 30 يوماً — وبعدها المسح نهائي ويبدأ الترقيم من 1" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-slate-400 leading-relaxed",
							children: "زر “استرجاع” يعيد كل الفواتير بنفس أرقامها (#KD-...) ومبالغها وحالات الدفع والكريدي، ولا يتم مسح المنتجات أبداً."
						})]
					}),
					feedback && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: `rounded-xl px-3.5 py-2.5 text-xs font-bold border ${feedback.ok ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-200" : "bg-rose-950/60 border-rose-500/40 text-rose-200"}`,
						children: feedback.msg
					}),
					invoicesTrashState.batches.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "py-10 text-center space-y-3 rounded-2xl bg-slate-950/60 border border-slate-800",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-10 h-10 text-slate-600 mx-auto" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm font-bold text-slate-300",
								children: "سلة المهملات فارغة حالياً"
							}),
							invoicesTrashState.sequenceStartFromOne && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-bold text-emerald-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "تم المسح النهائي بعد 30 يوماً — الفواتير الجديدة تبدأ من #KD-1" })]
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-3",
						children: invoicesTrashState.batches.map((batch) => {
							const remainingDays = getTrashBatchRemainingDays(batch);
							const trashedDateDisplay = `${formatYMDToDisplayDMY(toLocalDateYMD(batch.trashedAt))} · ${formatOrderTimeHM(batch.trashedAt)}`;
							const previewNumbers = batch.orders.slice(0, 4).map((o) => o.orderNumber).join("، ");
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-2xl bg-slate-950/80 border border-slate-800 p-4 space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-xs text-slate-400 tabular-nums",
											children: ["تاريخ المسح: ", trashedDateDisplay]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-sm font-black text-white mt-0.5 tabular-nums",
											children: [
												batch.ordersCount,
												" فاتورة · الإجمالي ",
												batch.totalAmount.toFixed(2),
												" ",
												currencySymbol
											]
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-black tabular-nums",
											children: [
												"متبقي ",
												remainingDays,
												" يوم من ",
												30
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4 text-sky-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "truncate",
												children: ["النسخة المحفوظة: ", batch.backupFilename || "تم الحفظ"]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 flex items-center gap-2 tabular-nums",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												"الكريدي المحفوظ: ",
												batch.creditTotal.toFixed(2),
												" ",
												currencySymbol
											] })]
										})]
									}),
									previewNumbers && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-[11px] text-slate-400 font-mono truncate",
										children: [
											"أرقام الفواتير: ",
											previewNumbers,
											batch.orders.length > 4 ? ` (+${batch.orders.length - 4})` : ""
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "pt-1 flex justify-end",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => handleRestoreBatch(batch.id),
											className: "w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "استرجاع" })]
										})
									})
								]
							}, batch.id);
						})
					})
				]
			})]
		})
	});
};
export { ClearAllInvoicesModal as n, InvoicesTrashModal as t };
