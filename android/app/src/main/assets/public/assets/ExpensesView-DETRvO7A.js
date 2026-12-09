import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Nt as getLocalTodayYMD, n as usePos } from "./PosContext-r9nbrYGm.js";
import { a as markDueAsPaid, i as loadSavedDues, o as saveDuesToStorage, r as computeDueAndNetSummary } from "./duesLedger-vw597YF3.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/expenses/ExpensesView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function formatAmount(val) {
	return Number.isInteger(val) ? String(val) : val.toFixed(2);
}
var ExpensesView = () => {
	const { expenses, addExpense, deleteExpense, supplierInvoices, orders, currencySymbol } = usePos();
	const unitLabel = currencySymbol === "DH" ? "درهم" : currencySymbol;
	const todayStr = getLocalTodayYMD();
	const [activeTab, setActiveTab] = (0, import_react.useState)("due");
	const [dues, setDues] = (0, import_react.useState)(() => loadSavedDues());
	const [dueName, setDueName] = (0, import_react.useState)("");
	const [dueAmount, setDueAmount] = (0, import_react.useState)("");
	const [dueDate, setDueDate] = (0, import_react.useState)(todayStr);
	const [expName, setExpName] = (0, import_react.useState)("");
	const [expAmount, setExpAmount] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		saveDuesToStorage(dues);
	}, [dues]);
	const summary = (0, import_react.useMemo)(() => computeDueAndNetSummary({
		orders,
		expenses,
		supplierInvoices,
		dues
	}), [
		orders,
		expenses,
		supplierInvoices,
		dues
	]);
	const sortedExpenses = (0, import_react.useMemo)(() => expenses.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || "").localeCompare(a.createdAt || "")), [expenses]);
	const handleAddDue = (e) => {
		e.preventDefault();
		const numericAmount = parseFloat(dueAmount);
		if (!dueName.trim() || isNaN(numericAmount) || numericAmount <= 0) return;
		const newItem = {
			id: `${Date.now()}`,
			name: dueName.trim(),
			amount: Number(numericAmount.toFixed(2)),
			date: dueDate || todayStr,
			paid: false
		};
		setDues((prev) => [...prev, newItem]);
		setDueName("");
		setDueAmount("");
		setDueDate(todayStr);
	};
	const payDue = (id) => {
		setDues((prev) => markDueAsPaid(prev, id));
	};
	const deleteDue = (id) => {
		setDues((prev) => prev.filter((d) => d.id !== id));
	};
	const handleAddExpense = (e) => {
		e.preventDefault();
		const numericAmount = parseFloat(expAmount);
		if (!expName.trim() || isNaN(numericAmount) || numericAmount <= 0) return;
		addExpense({
			name: expName.trim(),
			amount: Number(numericAmount.toFixed(2)),
			date: todayStr,
			category: "other"
		});
		setExpName("");
		setExpAmount("");
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		dir: "rtl",
		className: "flex-1 h-full overflow-y-auto bg-[#f1f5f9] dark:bg-slate-950 p-3 pb-20 sm:p-5",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-2xl mx-auto space-y-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "bg-[#1e293b] text-white rounded-[14px] p-4 text-center shadow-sm",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-lg font-bold m-0",
						children: "محل - استحقاق الدفع"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-xs opacity-80 mt-1.5 mb-0",
						children: [
							"بلا كراء - المجموع ",
							formatAmount(summary.totalDues),
							" ",
							unitLabel
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "bg-white dark:bg-slate-900 rounded-[14px] p-3.5 shadow-sm",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex-1 bg-[#f8fafc] dark:bg-slate-800 rounded-[10px] p-2.5 text-center",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
									id: "netProfit",
									className: `text-lg block font-bold tabular-nums ${summary.netProfit >= 0 ? "text-[#16a34a]" : "text-[#dc2626]"}`,
									children: formatAmount(summary.netProfit)
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs text-[#64748b] dark:text-slate-400",
									children: [
										"صافي الربح (",
										unitLabel,
										")"
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex-1 bg-[#f8fafc] dark:bg-slate-800 rounded-[10px] p-2.5 text-center",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
									className: "text-lg block font-bold tabular-nums text-[#dc2626]",
									children: formatAmount(summary.dueRemaining)
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs text-[#64748b] dark:text-slate-400",
									children: [
										"الباقي (",
										unitLabel,
										")"
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex-1 bg-[#f8fafc] dark:bg-slate-800 rounded-[10px] p-2.5 text-center",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
									className: "text-lg block font-bold tabular-nums text-[#ea580c]",
									children: formatAmount(summary.totalExp)
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs text-[#64748b] dark:text-slate-400",
									children: [
										"المصاريف (",
										unitLabel,
										")"
									]
								})]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748b] dark:text-slate-400",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								"المبيعات: ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
									className: "text-slate-800 dark:text-slate-200",
									children: formatAmount(summary.totalSales)
								}),
								" ",
								unitLabel
							] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								"الموردين: ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
									className: "text-slate-800 dark:text-slate-200",
									children: formatAmount(summary.totalSup)
								}),
								" ",
								unitLabel
							] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								"استحقاق مؤدى: ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
									className: "text-[#16a34a]",
									children: formatAmount(summary.totalPaidDue)
								}),
								" ",
								unitLabel
							] })
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex gap-1.5 my-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setActiveTab("due"),
						className: `flex-1 py-2.5 px-3 rounded-[10px] font-bold text-sm cursor-pointer transition-colors ${activeTab === "due" ? "bg-[#1e293b] text-white" : "bg-[#e2e8f0] dark:bg-slate-800 text-slate-800 dark:text-slate-200"}`,
						children: "استحقاق الدفع"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setActiveTab("expenses"),
						className: `flex-1 py-2.5 px-3 rounded-[10px] font-bold text-sm cursor-pointer transition-colors ${activeTab === "expenses" ? "bg-[#1e293b] text-white" : "bg-[#e2e8f0] dark:bg-slate-800 text-slate-800 dark:text-slate-200"}`,
						children: "المصاريف اليومية"
					})]
				}),
				activeTab === "due" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					id: "tab-due",
					className: "bg-white dark:bg-slate-900 rounded-[14px] p-3.5 shadow-sm space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-base font-bold text-slate-900 dark:text-white m-0",
							children: "استحقاق الدفع"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-[#64748b] dark:text-slate-400 mt-1 mb-0",
							children: [
								"بلا كراء - المجموع ",
								formatAmount(summary.totalDues),
								" ",
								unitLabel
							]
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: handleAddDue,
							className: "space-y-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "dueName",
									type: "text",
									value: dueName,
									onChange: (e) => setDueName(e.target.value),
									placeholder: "الاسم",
									required: true,
									className: "w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "dueAmount",
									type: "number",
									step: "any",
									min: "0.01",
									value: dueAmount,
									onChange: (e) => setDueAmount(e.target.value),
									placeholder: "المبلغ",
									required: true,
									className: "w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "dueDate",
									type: "date",
									value: dueDate,
									onChange: (e) => setDueDate(e.target.value),
									required: true,
									className: "w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									className: "w-full p-3 rounded-[10px] bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-base cursor-pointer transition-colors",
									children: "+ زيد استحقاق"
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							id: "dueList",
							className: "space-y-2 pt-1",
							children: dues.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-center py-6 text-xs text-[#64748b] dark:text-slate-400",
								children: "لا توجد استحقاقات مسجلة"
							}) : dues.map((d) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `flex justify-between items-center gap-2 p-3 rounded-[10px] ${d.paid ? "bg-[#dcfce7] dark:bg-emerald-950/50" : "bg-[#f8fafc] dark:bg-slate-800"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 flex-wrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
											className: "text-sm text-slate-900 dark:text-white",
											children: d.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[11px] px-2 py-0.5 rounded-full bg-[#fef3c7] text-amber-900 font-bold",
											children: [
												formatAmount(d.amount),
												" ",
												unitLabel
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", {
										className: "text-xs text-[#64748b] dark:text-slate-400 block mt-0.5",
										children: [
											d.date,
											" ",
											d.paid ? "· مدفوع" : "· غير مدفوع"
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: d.paid,
										onClick: () => payDue(d.id),
										className: "px-3 py-2 rounded-[8px] bg-[#16a34a] disabled:bg-[#94a3b8] text-white font-bold text-xs cursor-pointer disabled:cursor-default transition-colors",
										children: d.paid ? "مدفوع ✓" : "دفع"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => deleteDue(d.id),
										className: "px-3 py-2 rounded-[8px] bg-[#fee2e2] text-[#dc2626] font-bold text-xs cursor-pointer hover:bg-rose-200 transition-colors",
										children: "حذف"
									})]
								})]
							}, d.id))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-sm font-bold text-slate-900 dark:text-white pt-1 m-0",
							children: [
								"الباقي: ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									id: "dueRemaining",
									className: "text-[#dc2626] tabular-nums",
									children: formatAmount(summary.dueRemaining)
								}),
								" ",
								unitLabel
							]
						})
					]
				}),
				activeTab === "expenses" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					id: "tab-expenses",
					className: "bg-white dark:bg-slate-900 rounded-[14px] p-3.5 shadow-sm space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-base font-bold text-slate-900 dark:text-white m-0",
							children: "المصاريف اليومية - أنا اللي كنتحكم"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: handleAddExpense,
							className: "space-y-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "expName",
									type: "text",
									value: expName,
									onChange: (e) => setExpName(e.target.value),
									placeholder: "شنو شريتي؟",
									required: true,
									className: "w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "expAmount",
									type: "number",
									step: "any",
									min: "0.01",
									value: expAmount,
									onChange: (e) => setExpAmount(e.target.value),
									placeholder: "المبلغ",
									required: true,
									className: "w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									className: "w-full p-3 rounded-[10px] bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-base cursor-pointer transition-colors",
									children: "+ زيد مصروف"
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							id: "expList",
							className: "space-y-2 pt-1",
							children: sortedExpenses.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-center py-6 text-xs text-[#64748b] dark:text-slate-400",
								children: "لا توجد مصاريف مسجلة بعد"
							}) : sortedExpenses.map((exp) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between items-center gap-2 bg-[#f8fafc] dark:bg-slate-800 p-3 rounded-[10px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 flex-wrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
											className: "text-sm text-slate-900 dark:text-white",
											children: exp.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[11px] px-2 py-0.5 rounded-full bg-[#fef3c7] text-amber-900 font-bold",
											children: [
												formatAmount(exp.amount),
												" ",
												unitLabel
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", {
										className: "text-xs text-[#64748b] dark:text-slate-400 block mt-0.5",
										children: exp.date
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => deleteExpense(exp.id),
									className: "px-3 py-2 rounded-[8px] bg-[#fee2e2] text-[#dc2626] font-bold text-xs cursor-pointer hover:bg-rose-200 transition-colors shrink-0",
									children: "حذف"
								})]
							}, exp.id))
						})
					]
				})
			]
		})
	});
};
export { ExpensesView };
