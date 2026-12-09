import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Jn as Check, M as Sparkles, On as Copy, bn as ExternalLink, nt as QrCode, r as X, xt as Monitor } from "./vendor-ui-cArkjv07.js";
import { an as generateQRMatrix, n as usePos } from "./PosContext-D12rrcE0.js";
import { i as getCustomerDisplayUrl, r as buildCustomerDisplaySnapshot } from "./index-C1L5AVYO.js";
import { CustomerDisplayView } from "./CustomerDisplayView-BzDOYhj4.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/pos/CustomerDisplayLauncherModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CustomerDisplayLauncherModal = ({ isOpen, onClose }) => {
	const { cart, cartSubtotal, cartDiscountTotal, cartTaxTotal, cartGrandTotal, selectedCustomer, settings, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [copied, setCopied] = (0, import_react.useState)(false);
	const [showQrBox, setShowQrBox] = (0, import_react.useState)(false);
	const displayUrl = (0, import_react.useMemo)(() => getCustomerDisplayUrl(), []);
	const qrMatrix = (0, import_react.useMemo)(() => generateQRMatrix(displayUrl, 25), [displayUrl]);
	const liveSnapshot = (0, import_react.useMemo)(() => buildCustomerDisplaySnapshot({
		cart,
		cartSubtotal,
		cartDiscountTotal,
		cartTaxTotal,
		cartGrandTotal,
		selectedCustomer,
		settings,
		currencySymbol,
		language
	}), [
		cart,
		cartSubtotal,
		cartDiscountTotal,
		cartTaxTotal,
		cartGrandTotal,
		selectedCustomer,
		settings,
		currencySymbol,
		language
	]);
	const handleCopyUrl = async () => {
		try {
			await navigator.clipboard.writeText(displayUrl);
			setCopied(true);
			setTimeout(() => setCopied(false), 2500);
		} catch {}
	};
	if (!isOpen) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-5",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-5xl max-h-[94vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-9 h-9 rounded-xl bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Monitor, { className: "w-4 h-4" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "text-sm font-black flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "شاشة عرض العميل (Customer Display)" : "Customer Display Screen" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black",
								children: isAr ? "مزامنة فورية" : "LIVE SYNC"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-slate-300",
							children: isAr ? "افتحها في شاشة أو تبويب ثانوي واسحبها لشاشة العميل لتعرض الفاتورة والمجموع مباشرة" : "Open in a secondary window/tab on your customer-facing monitor for real-time totals"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
								href: displayUrl,
								target: "_blank",
								rel: "noopener noreferrer",
								className: "px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح في شاشة / نافذة ثانية" : "Open Secondary Screen" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleCopyUrl(),
								className: "px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-100 flex items-center gap-1.5 transition-colors",
								children: [copied ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-emerald-400" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copied ? isAr ? "تم النسخ!" : "Copied!" : isAr ? "نسخ الرابط" : "Copy URL" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setShowQrBox((prev) => !prev),
								className: `px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${showQrBox ? "bg-indigo-600 border-indigo-500 text-white" : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "QR" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: onClose,
								className: "p-1.5 text-slate-400 hover:text-white rounded-lg",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})
						]
					})]
				}),
				showQrBox && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-3 bg-indigo-50 dark:bg-indigo-950/30 border-b border-indigo-200 dark:border-indigo-900/60 flex flex-wrap items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs text-indigo-950 dark:text-indigo-200 space-y-0.5 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "font-black",
								children: isAr ? "رابط الشاشة الثانوية المخصصة للعميل (نفس المتصفح / نفس الجهاز):" : "Direct Customer Display URL (same browser / dual monitor):"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "font-mono text-[11px] truncate opacity-80",
								dir: "ltr",
								children: displayUrl
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "p-2 bg-white rounded-xl border border-indigo-200 shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
							viewBox: `0 0 ${qrMatrix.length} ${qrMatrix.length}`,
							className: "w-16 h-16",
							shapeRendering: "crispEdges",
							children: qrMatrix.map((row, rIdx) => row.map((cell, cIdx) => cell ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
								x: cIdx,
								y: rIdx,
								width: "1",
								height: "1",
								fill: "#0f172a"
							}, `${rIdx}-${cIdx}`) : null))
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex-1 overflow-y-auto p-3 sm:p-4 bg-slate-100 dark:bg-slate-950",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CustomerDisplayView, {
						liveSnapshotOverride: liveSnapshot,
						embedded: true
					})
				})
			]
		})
	});
};
export { CustomerDisplayLauncherModal };
