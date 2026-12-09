import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Cr as ArrowLeftRight, En as Delete, L as ShoppingBag, Z as RotateCcw, hr as Banknote, ir as Calculator, r as X } from "./vendor-ui-LnaNww4r.js";
import { n as usePos } from "./PosContext-r9nbrYGm.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/pos/QuickChangeCalculatorModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var MOROCCAN_DENOMS_CENTIMES = [
	{
		centimes: 2e4,
		label: "200 DH",
		valueDh: 200,
		isNote: true
	},
	{
		centimes: 1e4,
		label: "100 DH",
		valueDh: 100,
		isNote: true
	},
	{
		centimes: 5e3,
		label: "50 DH",
		valueDh: 50,
		isNote: true
	},
	{
		centimes: 2e3,
		label: "20 DH",
		valueDh: 20,
		isNote: true
	},
	{
		centimes: 1e3,
		label: "10 DH",
		valueDh: 10,
		isNote: false
	},
	{
		centimes: 500,
		label: "5 DH",
		valueDh: 5,
		isNote: false
	},
	{
		centimes: 200,
		label: "2 DH",
		valueDh: 2,
		isNote: false
	},
	{
		centimes: 100,
		label: "1 DH",
		valueDh: 1,
		isNote: false
	},
	{
		centimes: 50,
		label: "0.50 DH",
		valueDh: .5,
		isNote: false
	},
	{
		centimes: 20,
		label: "0.20 DH",
		valueDh: .2,
		isNote: false
	},
	{
		centimes: 10,
		label: "0.10 DH",
		valueDh: .1,
		isNote: false
	}
];
function computeChangeBreakdown(changeDh) {
	let remaining = Math.max(0, Math.round(changeDh * 100));
	if (remaining <= 0) return [];
	const result = [];
	for (const denom of MOROCCAN_DENOMS_CENTIMES) if (remaining >= denom.centimes) {
		const count = Math.floor(remaining / denom.centimes);
		remaining -= count * denom.centimes;
		result.push({
			label: denom.label,
			valueDh: denom.valueDh,
			count,
			isNote: denom.isNote
		});
	}
	return result;
}
function evaluateSimpleMath(expr) {
	const cleaned = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
	if (!cleaned || !/^[0-9+\-*/.]+$/.test(cleaned)) return null;
	const tokens = cleaned.match(/(\d+(?:\.\d+)?|\.\d+|[+\-*/])/g);
	if (!tokens || tokens.length === 0) return null;
	const normalized = [];
	for (let i = 0; i < tokens.length; i++) {
		const tok = tokens[i];
		const prev = normalized[normalized.length - 1];
		if (tok === "-" && (normalized.length === 0 || typeof prev === "string")) {
			const next = tokens[i + 1];
			if (!next || !/^\d/.test(next) && !next.startsWith(".")) return null;
			const num = parseFloat(next);
			if (!Number.isFinite(num)) return null;
			normalized.push(-num);
			i++;
		} else if (/^[+\-*/]$/.test(tok)) {
			if (normalized.length === 0 || typeof prev === "string") return null;
			normalized.push(tok);
		} else {
			const num = parseFloat(tok);
			if (!Number.isFinite(num)) return null;
			normalized.push(num);
		}
	}
	if (typeof normalized[normalized.length - 1] === "string") return null;
	const pass1 = [normalized[0]];
	for (let i = 1; i < normalized.length; i += 2) {
		const op = normalized[i];
		const rhs = normalized[i + 1];
		if (typeof rhs !== "number") return null;
		if (op === "*" || op === "/") {
			const lhs = pass1.pop();
			if (typeof lhs !== "number") return null;
			if (op === "/" && rhs === 0) return null;
			pass1.push(op === "*" ? lhs * rhs : lhs / rhs);
		} else pass1.push(op, rhs);
	}
	let total = pass1[0];
	if (typeof total !== "number") return null;
	for (let i = 1; i < pass1.length; i += 2) {
		const op = pass1[i];
		const rhs = pass1[i + 1];
		if (typeof rhs !== "number") return null;
		total = op === "+" ? total + rhs : total - rhs;
	}
	return Number.isFinite(total) ? Number(total.toFixed(4)) : null;
}
var QuickChangeCalculatorModal = () => {
	const { cartGrandTotal, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [isOpen, setIsOpen] = (0, import_react.useState)(false);
	const [activeMode, setActiveMode] = (0, import_react.useState)("change");
	const [billDhInput, setBillDhInput] = (0, import_react.useState)("");
	const [receivedInput, setReceivedInput] = (0, import_react.useState)("");
	const [receivedUnit, setReceivedUnit] = (0, import_react.useState)("dh");
	const [dhInput, setDhInput] = (0, import_react.useState)("100");
	const [riyalInput, setRiyalInput] = (0, import_react.useState)("2000");
	const [centimeInput, setCentimeInput] = (0, import_react.useState)("10000");
	const [calcExpr, setCalcExpr] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		const handleOpen = () => {
			if (cartGrandTotal > 0) setBillDhInput(cartGrandTotal.toFixed(2));
			setIsOpen(true);
		};
		window.addEventListener("kadi:open-quick-calculator", handleOpen);
		return () => window.removeEventListener("kadi:open-quick-calculator", handleOpen);
	}, [cartGrandTotal]);
	const billDh = Math.max(0, parseFloat(billDhInput) || 0);
	const receivedRaw = Math.max(0, parseFloat(receivedInput) || 0);
	const receivedDh = receivedUnit === "riyal" ? receivedRaw / 20 : receivedRaw;
	const diffDh = Number((receivedDh - billDh).toFixed(2));
	const changeDueDh = diffDh > 0 ? diffDh : 0;
	const remainingShortfallDh = diffDh < 0 ? Math.abs(diffDh) : 0;
	const breakdown = (0, import_react.useMemo)(() => computeChangeBreakdown(changeDueDh), [changeDueDh]);
	const addQuickBill = (amount, replace = false) => {
		const next = (replace ? 0 : Math.max(0, parseFloat(receivedInput) || 0)) + amount;
		setReceivedInput(Number.isInteger(next) ? String(next) : next.toFixed(2));
	};
	const syncFromDh = (raw) => {
		setDhInput(raw);
		const val = parseFloat(raw);
		if (!Number.isFinite(val)) {
			setRiyalInput("");
			setCentimeInput("");
			return;
		}
		setRiyalInput(String(Math.round(val * 20)));
		setCentimeInput(String(Math.round(val * 100)));
	};
	const syncFromRiyal = (raw) => {
		setRiyalInput(raw);
		const val = parseFloat(raw);
		if (!Number.isFinite(val)) {
			setDhInput("");
			setCentimeInput("");
			return;
		}
		const dh = val / 20;
		setDhInput(Number.isInteger(dh) ? String(dh) : dh.toFixed(2));
		setCentimeInput(String(Math.round(dh * 100)));
	};
	const syncFromCentime = (raw) => {
		setCentimeInput(raw);
		const val = parseFloat(raw);
		if (!Number.isFinite(val)) {
			setDhInput("");
			setRiyalInput("");
			return;
		}
		const dh = val / 100;
		setDhInput(Number.isInteger(dh) ? String(dh) : dh.toFixed(2));
		setRiyalInput(String(Math.round(dh * 20)));
	};
	const calcPreview = (0, import_react.useMemo)(() => evaluateSimpleMath(calcExpr), [calcExpr]);
	const handleKeypadPress = (key) => {
		if (key === "C") {
			setCalcExpr("");
			return;
		}
		if (key === "BACK") {
			setCalcExpr((prev) => prev.slice(0, -1));
			return;
		}
		if (key === "=") {
			const evaluated = evaluateSimpleMath(calcExpr);
			if (evaluated !== null) {
				const formatted = Number.isInteger(evaluated) ? String(evaluated) : String(Number(evaluated.toFixed(2)));
				setCalcExpr(formatted);
				syncFromDh(formatted);
			}
			return;
		}
		setCalcExpr((prev) => prev + key);
	};
	if (!isOpen) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl max-w-md w-full p-4 sm:p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3.5 my-auto",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-black text-sm sm:text-base text-slate-900 dark:text-white",
							children: isAr ? "حاسبة الصرف والدرهم / الريال" : "Change & Riyal Calculator"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-slate-500 dark:text-slate-400",
							children: isAr ? "حساب الباقي وتقطيع الأوراق النقدية بسرعة" : "Instant change breakdown & currency converter"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setIsOpen(false),
						className: "w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setActiveMode("change"),
						className: `py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-colors ${activeMode === "change" ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs" : "text-slate-600 dark:text-slate-300"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Banknote, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حاسبة الصرف" : "Change Due" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setActiveMode("converter"),
						className: `py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-colors ${activeMode === "converter" ? "bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-2xs" : "text-slate-600 dark:text-slate-300"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeftRight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "محول ريال / آلة حاسبة" : "Converter & Math" })]
					})]
				}),
				activeMode === "change" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-xs font-extrabold text-slate-700 dark:text-slate-200",
									children: isAr ? "مجموع الفاتورة (درهم)" : "Bill Total (DH)"
								}), cartGrandTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setBillDhInput(cartGrandTotal.toFixed(2)),
									className: "px-2 py-0.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-black flex items-center gap-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `من السلة (${cartGrandTotal.toFixed(2)} ${currencySymbol})` : `Use Cart (${cartGrandTotal.toFixed(2)})` })]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "0.5",
									min: "0",
									dir: "ltr",
									value: billDhInput,
									onChange: (e) => setBillDhInput(e.target.value),
									placeholder: "0.00",
									className: "flex-1 px-3 py-2 text-base font-mono font-black bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap",
									children: [
										Math.round(billDh * 20).toLocaleString("en-US"),
										" ",
										isAr ? "ريال" : "Riyal"
									]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-xs font-extrabold text-slate-700 dark:text-slate-200",
										children: isAr ? "المبلغ الذي دفعه الزبون" : "Cash Received"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "inline-flex rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5 text-[10px] font-black",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												if (receivedUnit !== "dh") {
													setReceivedUnit("dh");
													setReceivedInput(receivedDh > 0 ? String(Number(receivedDh.toFixed(2))) : "");
												}
											},
											className: `px-2 py-0.5 rounded-md transition-colors ${receivedUnit === "dh" ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"}`,
											children: isAr ? "درهم" : "DH"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												if (receivedUnit !== "riyal") {
													setReceivedUnit("riyal");
													setReceivedInput(receivedDh > 0 ? String(Math.round(receivedDh * 20)) : "");
												}
											},
											className: `px-2 py-0.5 rounded-md transition-colors ${receivedUnit === "riyal" ? "bg-amber-500 text-slate-950" : "text-slate-600 dark:text-slate-300"}`,
											children: isAr ? "ريال" : "Riyal"
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										step: receivedUnit === "riyal" ? "20" : "1",
										min: "0",
										dir: "ltr",
										value: receivedInput,
										onChange: (e) => setReceivedInput(e.target.value),
										placeholder: "0",
										className: "flex-1 px-3 py-2 text-base font-mono font-black bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
									}), receivedInput && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setReceivedInput(""),
										className: "p-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200",
										title: isAr ? "مسح" : "Reset",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-4 h-4" })
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-4 gap-1.5 pt-0.5",
									children: (receivedUnit === "dh" ? [
										{
											label: "20 DH",
											val: 20,
											replace: true
										},
										{
											label: "50 DH",
											val: 50,
											replace: true
										},
										{
											label: "100 DH",
											val: 100,
											replace: true
										},
										{
											label: "200 DH",
											val: 200,
											replace: true
										},
										{
											label: "+10",
											val: 10,
											replace: false
										},
										{
											label: "+5",
											val: 5,
											replace: false
										},
										{
											label: "+2",
											val: 2,
											replace: false
										},
										{
											label: "+1",
											val: 1,
											replace: false
										}
									] : [
										{
											label: "400 ر",
											val: 400,
											replace: true
										},
										{
											label: "1000 ر",
											val: 1e3,
											replace: true
										},
										{
											label: "2000 ر",
											val: 2e3,
											replace: true
										},
										{
											label: "4000 ر",
											val: 4e3,
											replace: true
										},
										{
											label: "+200",
											val: 200,
											replace: false
										},
										{
											label: "+100",
											val: 100,
											replace: false
										},
										{
											label: "+40",
											val: 40,
											replace: false
										},
										{
											label: "+20",
											val: 20,
											replace: false
										}
									]).map((btn) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => addQuickBill(btn.val, btn.replace),
										className: "py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-[11px] font-mono font-black text-slate-800 dark:text-slate-100 transition-colors",
										children: btn.label
									}, btn.label))
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-3.5 rounded-2xl border space-y-2.5 ${remainingShortfallDh > 0 ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800" : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `text-xs font-extrabold ${remainingShortfallDh > 0 ? "text-rose-700 dark:text-rose-300" : "text-emerald-800 dark:text-emerald-300"}`,
									children: remainingShortfallDh > 0 ? isAr ? "باقي خاص الزبون يكمل:" : "Still Needed:" : isAr ? "الصرف اللي ترد للزبون:" : "Change to Return:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `text-xl font-mono font-black tabular-nums ${remainingShortfallDh > 0 ? "text-rose-700 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`,
										children: [
											(remainingShortfallDh > 0 ? remainingShortfallDh : changeDueDh).toFixed(2),
											" ",
											currencySymbol
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums",
										children: [
											Math.round((remainingShortfallDh > 0 ? remainingShortfallDh : changeDueDh) * 20).toLocaleString("en-US"),
											" ",
											isAr ? "ريال" : "Riyal",
											" ·",
											" ",
											Math.round((remainingShortfallDh > 0 ? remainingShortfallDh : changeDueDh) * 100).toLocaleString("en-US"),
											" ",
											isAr ? "سنتيم" : "c"
										]
									})]
								})]
							}), breakdown.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "pt-2 border-t border-emerald-200/70 dark:border-emerald-800/70",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[10px] font-bold text-emerald-800/80 dark:text-emerald-300/80 mb-1.5",
									children: isAr ? "تقطيع الصرف المقترح:" : "Suggested Bills & Coins:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex flex-wrap gap-1.5",
									children: breakdown.map((piece) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: `inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono font-black border ${piece.isNote ? "bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300" : "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [piece.count, "×"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: piece.label })]
									}, piece.label))
								})]
							})]
						})
					]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 grid grid-cols-3 gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 mb-1",
									children: isAr ? "درهم (DH)" : "Dirham"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "0.5",
									dir: "ltr",
									value: dhInput,
									onChange: (e) => syncFromDh(e.target.value),
									className: "w-full px-2.5 py-2 text-sm font-mono font-black bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[10px] font-extrabold text-amber-700 dark:text-amber-300 mb-1",
									children: isAr ? "ريال (×20)" : "Riyal (×20)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "10",
									dir: "ltr",
									value: riyalInput,
									onChange: (e) => syncFromRiyal(e.target.value),
									className: "w-full px-2.5 py-2 text-sm font-mono font-black bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300 mb-1",
									children: isAr ? "سنتيم (×100)" : "Centime"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "10",
									dir: "ltr",
									value: centimeInput,
									onChange: (e) => syncFromCentime(e.target.value),
									className: "w-full px-2.5 py-2 text-sm font-mono font-black bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
								})] })
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-900 text-white space-y-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 px-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									dir: "ltr",
									className: "text-sm font-mono text-slate-300 truncate min-h-[20px]",
									children: calcExpr || "0"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									dir: "ltr",
									className: "text-lg font-mono font-black text-emerald-400 tabular-nums shrink-0",
									children: calcPreview !== null ? `= ${Number.isInteger(calcPreview) ? calcPreview : calcPreview.toFixed(2)}` : ""
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								dir: "ltr",
								className: "grid grid-cols-4 gap-1.5",
								children: [
									[
										"7",
										"8",
										"9",
										"÷",
										"4",
										"5",
										"6",
										"×",
										"1",
										"2",
										"3",
										"-",
										"0",
										".",
										"=",
										"+"
									].map((btn) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleKeypadPress(btn),
										className: `py-2.5 rounded-xl text-sm font-mono font-black transition-colors ${btn === "=" ? "bg-emerald-600 hover:bg-emerald-500 text-white" : [
											"÷",
											"×",
											"-",
											"+"
										].includes(btn) ? "bg-slate-700 hover:bg-slate-600 text-amber-300" : "bg-slate-800 hover:bg-slate-700 text-white"}`,
										children: btn
									}, btn)),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleKeypadPress("C"),
										className: "col-span-2 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-black",
										children: isAr ? "مسح C" : "Clear C"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => handleKeypadPress("BACK"),
										className: "col-span-2 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-black flex items-center justify-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Delete, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تراجع" : "Del" })]
									})
								]
							})]
						}),
						calcPreview !== null && calcPreview >= 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setBillDhInput(calcPreview.toFixed(2));
									setActiveMode("change");
								},
								className: "py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-black",
								children: isAr ? "استعمل كمبلغ الفاتورة" : "Set as Bill Total"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setReceivedUnit("dh");
									setReceivedInput(calcPreview.toFixed(2));
									setActiveMode("change");
								},
								className: "py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-black",
								children: isAr ? "استعمل كمبلغ مدفوع" : "Set as Cash Received"
							})]
						})
					]
				})
			]
		})
	});
};
export { QuickChangeCalculatorModal };
