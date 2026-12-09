import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { et as RefreshCw, x as TriangleAlert } from "./vendor-ui-BYzNiyuv.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/website/WebsiteErrorBoundary.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var WebsiteErrorBoundary = class extends import_react.Component {
	constructor(props) {
		super(props);
		this.handleReload = () => {
			if (typeof window !== "undefined") window.location.reload();
		};
		this.state = {
			hasError: false,
			errorMessage: ""
		};
	}
	static getDerivedStateFromError(error) {
		return {
			hasError: true,
			errorMessage: error instanceof Error ? error.message : String(error || "Unknown error")
		};
	}
	componentDidCatch(error, info) {
		console.error("Storefront website runtime error:", error, info);
	}
	render() {
		if (this.state.hasError) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			dir: "rtl",
			className: "min-h-screen w-full bg-[#FAFAF8] dark:bg-slate-950 text-stone-900 dark:text-slate-100 flex items-center justify-center p-4 font-sans",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 shadow-xl p-6 space-y-4 text-center",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-12 h-12 mx-auto rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-6 h-6" })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "text-lg font-bold",
							children: "وقع خطأ مؤقت في تحميل الموقع"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-stone-600 dark:text-slate-400",
							children: "المرجو إعادة تحميل الصفحة للمحاولة من جديد."
						})]
					}),
					this.state.errorMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						dir: "ltr",
						className: "text-[11px] font-mono text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg p-2.5 break-words text-left",
						children: this.state.errorMessage
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: this.handleReload,
						className: "w-full py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "تحديث الصفحة" })]
					})
				]
			})
		});
		return this.props.children;
	}
};
export { WebsiteErrorBoundary };
