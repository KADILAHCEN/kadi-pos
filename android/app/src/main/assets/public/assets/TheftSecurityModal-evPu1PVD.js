import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { B as ShieldCheck, F as SlidersHorizontal, Ft as Lock, G as Send, Gn as CircleCheck, I as Siren, Ln as Clock, V as ShieldAlert, l as VolumeX, mr as BellRing, p as User, r as X, w as Trash2, x as TriangleAlert } from "./vendor-ui-BYzNiyuv.js";
import { ln as DEFAULT_THEFT_ALERT_SETTINGS, n as usePos } from "./PosContext-Dmm9MgFt.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/alerts/TheftSecurityModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CATEGORY_OPTIONS = [
	{
		id: "all",
		ar: "جميع الفئات",
		en: "All Categories"
	},
	{
		id: "manual_panic",
		ar: "إنذار سرقة طارئ (SOS)",
		en: "Emergency SOS"
	},
	{
		id: "cash_discrepancy",
		ar: "عجز الصندوق عند الإغلاق",
		en: "Cash Drawer Shortage"
	},
	{
		id: "suspicious_payout",
		ar: "سحب نقدي كبير",
		en: "Large Cash Pay-Out"
	},
	{
		id: "suspicious_refund",
		ar: "استرجاع فاتورة مشبوه",
		en: "Suspicious Refund"
	},
	{
		id: "price_tampering",
		ar: "خصم مرتفع / تعديل سعر",
		en: "Discount / Price Override"
	},
	{
		id: "stock_shrinkage",
		ar: "عجز / إتلاف مخزون",
		en: "Stock Shrinkage"
	},
	{
		id: "cart_void",
		ar: "إفراغ / إلغاء فاتورة جارية",
		en: "Cart Void"
	}
];
var TheftSecurityModal = ({ isOpen, onClose, onOpenSettings }) => {
	const { theftAlerts, unresolvedTheftAlerts, isSirenActive, stopActiveSecuritySiren, triggerPanicTheftAlert, triggerTestTheftAlert, acknowledgeTheftAlert, acknowledgeAllTheftAlerts, clearAcknowledgedTheftAlerts, settings, currencySymbol, language, notificationPermission, requestNotificationPermission } = usePos();
	const isAr = language === "ar";
	const theftCfg = {
		...DEFAULT_THEFT_ALERT_SETTINGS,
		...settings.theftAlertSettings || {}
	};
	const [statusFilter, setStatusFilter] = (0, import_react.useState)("unresolved");
	const [categoryFilter, setCategoryFilter] = (0, import_react.useState)("all");
	const [panicNote, setPanicNote] = (0, import_react.useState)("");
	const [pinPromptTarget, setPinPromptTarget] = (0, import_react.useState)(null);
	const [managerPinInput, setManagerPinInput] = (0, import_react.useState)("");
	const [resolutionNoteInput, setResolutionNoteInput] = (0, import_react.useState)("");
	const [pinError, setPinError] = (0, import_react.useState)(null);
	const [feedbackBanner, setFeedbackBanner] = (0, import_react.useState)(null);
	const stats = (0, import_react.useMemo)(() => {
		return {
			unresolved: unresolvedTheftAlerts.length,
			critical: unresolvedTheftAlerts.filter((a) => a.severity === "critical").length,
			totalAtRisk: unresolvedTheftAlerts.reduce((sum, a) => sum + (a.amountAtRisk || 0), 0)
		};
	}, [unresolvedTheftAlerts]);
	const filteredAlerts = (0, import_react.useMemo)(() => {
		return theftAlerts.filter((item) => {
			if (statusFilter === "unresolved" && item.acknowledged) return false;
			if (statusFilter === "acknowledged" && !item.acknowledged) return false;
			if (statusFilter === "critical" && (item.severity !== "critical" || item.acknowledged)) return false;
			if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
			return true;
		});
	}, [
		theftAlerts,
		statusFilter,
		categoryFilter
	]);
	if (!isOpen) return null;
	const showTempFeedback = (msg) => {
		setFeedbackBanner(msg);
		window.setTimeout(() => setFeedbackBanner(null), 3500);
	};
	const handleAcknowledgeSingle = (item) => {
		if (theftCfg.requireManagerPinToDismiss) {
			setPinPromptTarget({
				mode: "single",
				alertId: item.id
			});
			setManagerPinInput("");
			setResolutionNoteInput("");
			setPinError(null);
			return;
		}
		if (acknowledgeTheftAlert(item.id).success) showTempFeedback(isAr ? "تم توثيق ومراجعة التنبيه بنجاح" : "Alert acknowledged");
	};
	const handleAcknowledgeAll = () => {
		if (unresolvedTheftAlerts.length === 0) return;
		if (theftCfg.requireManagerPinToDismiss) {
			setPinPromptTarget({ mode: "all" });
			setManagerPinInput("");
			setResolutionNoteInput("");
			setPinError(null);
			return;
		}
		if (acknowledgeAllTheftAlerts().success) showTempFeedback(isAr ? "تم اعتماد وإغلاق جميع التنبيهات" : "All alerts resolved");
	};
	const handleConfirmPinAction = (e) => {
		e.preventDefault();
		if (!pinPromptTarget) return;
		if (pinPromptTarget.mode === "single") {
			const res = acknowledgeTheftAlert(pinPromptTarget.alertId, resolutionNoteInput, managerPinInput);
			if (!res.success) {
				setPinError(res.message || (isAr ? "رمز غير صحيح" : "Invalid PIN"));
				return;
			}
			setPinPromptTarget(null);
			showTempFeedback(isAr ? "تم اعتماد المراجعة برمز المدير ✓" : "Verified & acknowledged ✓");
		} else {
			const res = acknowledgeAllTheftAlerts(managerPinInput);
			if (!res.success) {
				setPinError(res.message || (isAr ? "رمز غير صحيح" : "Invalid PIN"));
				return;
			}
			setPinPromptTarget(null);
			showTempFeedback(isAr ? "تم إغلاق جميع التنبيهات برمز المدير ✓" : "All verified ✓");
		}
	};
	const getCategoryLabel = (cat) => {
		const found = CATEGORY_OPTIONS.find((c) => c.id === cat);
		return found ? isAr ? found.ar : found.en : cat;
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-[75] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-l from-rose-950 via-slate-900 to-slate-900 text-white flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-11 h-11 rounded-2xl bg-rose-600/90 border border-rose-400/50 flex items-center justify-center shadow-lg",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-6 h-6 text-white" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
						className: "text-base sm:text-lg font-black flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مركز تنبيهات السرقة وحماية الصندوق والمخزون" : "Anti-Theft & Loss Prevention Security Center" }), theftCfg.enabled ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
							children: isAr ? "مراقبة نشطة" : "Active Shield"
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-700 text-slate-300",
							children: isAr ? "متوقف مؤقتاً" : "Paused"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-300 mt-0.5",
						children: isAr ? "رصد فوري لعجز الصندوق، السحوبات النقدية الكبيرة، الاسترجاعات، الخصومات المفرطة، وفقدان المخزون" : "Real-time detection of cash shortage, suspicious pay-outs, refunds, price tampering & shrinkage"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [
						isSirenActive && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: stopActiveSecuritySiren,
							className: "px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 animate-pulse transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إيقاف الصافرة" : "Stop Siren" })]
						}),
						onOpenSettings && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								onClose();
								onOpenSettings();
							},
							className: "px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حدود التنبيه" : "Thresholds" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: onClose,
							className: "p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors",
							"aria-label": isAr ? "إغلاق" : "Close",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
						})
					]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 overflow-y-auto p-5 space-y-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Siren, { className: "w-5 h-5" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm font-black text-rose-900 dark:text-rose-200",
								children: isAr ? "زر إنذار السرقة والطوارئ الفوري (SOS)" : "Instant Theft Panic Alarm (SOS)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-rose-700 dark:text-rose-300/90 mt-0.5",
								children: isAr ? "في حال الاشتباه في سرقة أو تلاعب مباشر، أطلق الصافرة وتوثيق الحادثة فوراً مع إشعار المتصفح." : "Trigger an immediate siren, push notification & incident log when theft is suspected."
							})] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: panicNote,
									onChange: (e) => setPanicNote(e.target.value),
									placeholder: isAr ? "ملاحظة سريعة للحادثة (اختياري)..." : "Optional note...",
									className: "px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white w-56 outline-none focus:ring-2 focus:ring-rose-500"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										triggerPanicTheftAlert(panicNote);
										setPanicNote("");
										showTempFeedback(isAr ? "🚨 تم إطلاق إنذار السرقة الفوري وتسجيله!" : "🚨 Emergency theft alarm triggered!");
									},
									className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Siren, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إطلاق إنذار السرقة الآن" : "Trigger Theft SOS" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void triggerTestTheftAlert(),
									className: "px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950 text-xs font-bold transition-colors",
									children: isAr ? "تجربة التنبيه" : "Test Alert"
								})
							]
						})]
					}),
					notificationPermission !== "unsupported" && notificationPermission !== "granted" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BellRing, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فعّل إشعارات الدفع (Push) لاستقبال تنبيهات السرقة حتى في الخلفية" : "Enable browser push notifications to receive theft alerts even in the background" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => void requestNotificationPermission(),
							className: "px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black shrink-0",
							children: isAr ? "تفعيل الإشعارات" : "Enable Push"
						})]
					}),
					feedbackBanner && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: feedbackBanner })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
									children: isAr ? "تنبيهات بانتظار المراجعة" : "Unresolved Alerts"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-2xl font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1",
									children: stats.unresolved
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
									children: isAr ? "حالات خطيرة جداً (Critical)" : "Critical Incidents"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-2xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1",
									children: stats.critical
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
									children: isAr ? "المبالغ المعرضة للخطر (غير مراجعة)" : "Amount at Risk (Open)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1",
									children: [
										stats.totalAtRisk.toFixed(2),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm font-bold text-slate-500",
											children: currencySymbol
										})
									]
								})]
							})
						]
					}),
					pinPromptTarget && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleConfirmPinAction,
						className: "p-4 rounded-2xl bg-slate-900 text-white border border-rose-500/60 shadow-xl space-y-3 animate-in fade-in",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 text-xs font-black text-rose-300",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: pinPromptTarget.mode === "all" ? isAr ? "مطلوب رمز المدير السري لاعتماد وإغلاق جميع التنبيهات" : "Manager PIN required to resolve all alerts" : isAr ? "مطلوب رمز المدير السري لتوثيق وإغلاق التنبيه" : "Manager PIN required to acknowledge alert" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setPinPromptTarget(null),
									className: "text-slate-400 hover:text-white p-1",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "password",
										autoFocus: true,
										value: managerPinInput,
										onChange: (e) => {
											setManagerPinInput(e.target.value);
											setPinError(null);
										},
										placeholder: !settings.managerPin || settings.managerPin === "1234" ? isAr ? "رمز المدير (الافتراضي 1234)" : "Manager PIN (default 1234)" : isAr ? "أدخل رمز المدير السري" : "Enter Manager PIN",
										className: "px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white font-mono w-48 outline-none focus:ring-2 focus:ring-rose-500"
									}),
									pinPromptTarget.mode === "single" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: resolutionNoteInput,
										onChange: (e) => setResolutionNoteInput(e.target.value),
										placeholder: isAr ? "ملاحظة / سبب التسوية (اختياري)..." : "Resolution note (optional)...",
										className: "flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "submit",
										className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تأكيد وإغلاق" : "Confirm & Resolve" })]
									})
								]
							}),
							pinError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-bold text-rose-400",
								children: pinError
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2.5 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-1.5",
							children: [[
								{
									id: "unresolved",
									label: isAr ? `غير مراجعة (${unresolvedTheftAlerts.length})` : `Open (${unresolvedTheftAlerts.length})`
								},
								{
									id: "critical",
									label: isAr ? `خطيرة (${stats.critical})` : `Critical (${stats.critical})`
								},
								{
									id: "all",
									label: isAr ? `الكل (${theftAlerts.length})` : `All (${theftAlerts.length})`
								},
								{
									id: "acknowledged",
									label: isAr ? "المؤكدة" : "Resolved"
								}
							].map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setStatusFilter(tab.id),
								className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${statusFilter === tab.id ? "bg-slate-900 dark:bg-emerald-600 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`,
								children: tab.label
							}, tab.id)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: categoryFilter,
								onChange: (e) => setCategoryFilter(e.target.value),
								className: "px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 outline-none",
								children: CATEGORY_OPTIONS.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: opt.id,
									children: isAr ? opt.ar : opt.en
								}, opt.id))
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [unresolvedTheftAlerts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleAcknowledgeAll,
								className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مراجعة الكل" : "Resolve All" })]
							}), theftAlerts.some((a) => a.acknowledged) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: clearAcknowledgedTheftAlerts,
								className: "px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مسح المؤكدة" : "Clear Resolved" })]
							})]
						})]
					}),
					filteredAlerts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-10 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-12 h-12 text-emerald-500 mx-auto mb-2 opacity-80" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-sm font-black text-slate-800 dark:text-slate-100",
								children: isAr ? "الوضع آمن — لا توجد تنبيهات سرقة في هذا القسم" : "All Clear — No Matching Security Alerts"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
								children: isAr ? "يراقب النظام تلقائياً عجز الصندوق، السحوبات النقدية، الخصومات، الاسترجاعات وتعديلات المخزون." : "Automatic monitoring protects cash drawer, pay-outs, discounts, refunds and stock counts."
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-2.5",
						children: filteredAlerts.map((item) => {
							const isCritical = item.severity === "critical";
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `p-4 rounded-2xl border transition-colors ${item.acknowledged ? "bg-slate-50/70 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800 opacity-80" : isCritical ? "bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800" : "bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/70"}`,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-start justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0 space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-1.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: `px-2 py-0.5 rounded-md text-[10px] font-black ${item.acknowledged ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300" : isCritical ? "bg-rose-600 text-white" : "bg-amber-500 text-slate-950"}`,
														children: item.acknowledged ? isAr ? "✓ تمت المراجعة" : "✓ Resolved" : isCritical ? isAr ? "خطير جداً" : "Critical" : isAr ? "تنبيه اشتباه" : "High Risk"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
														children: getCategoryLabel(item.category)
													}),
													item.amountAtRisk !== void 0 && item.amountAtRisk > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "px-2 py-0.5 rounded-md text-[10px] font-black font-mono tabular-nums bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300",
														children: [
															item.amountAtRisk.toFixed(2),
															" ",
															currencySymbol
														]
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
												className: "font-black text-sm text-slate-900 dark:text-white",
												children: item.title
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs text-slate-600 dark:text-slate-300 leading-relaxed",
												children: item.description
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500 dark:text-slate-400",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "flex items-center gap-1 font-bold",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-3.5 h-3.5" }),
															item.actorName,
															" (",
															item.actorRole,
															")"
														]
													}),
													item.branchName && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["• ", item.branchName] }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "flex items-center gap-1 font-mono",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5" }), new Date(item.timestamp).toLocaleString("ar-MA")]
													})
												]
											}),
											item.acknowledged && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "mt-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400",
												children: isAr ? `اعتمدها: ${item.acknowledgedBy || "المدير"} — ${item.acknowledgedAt ? new Date(item.acknowledgedAt).toLocaleString("ar-MA") : ""}${item.resolutionNote ? ` (${item.resolutionNote})` : ""}` : `Resolved by ${item.acknowledgedBy || "Manager"}`
											})
										]
									}), !item.acknowledged && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => handleAcknowledgeSingle(item),
										className: "px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shrink-0 transition-colors",
										children: [theftCfg.requireManagerPinToDismiss ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مراجعة وإغلاق" : "Verify & Resolve" })]
									})]
								})
							}, item.id);
						})
					})
				]
			})]
		})
	});
};
export { TheftSecurityModal };
