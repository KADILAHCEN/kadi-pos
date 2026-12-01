import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { O as onAuthStateChanged } from "./vendor-firebase-Biajb3ee.js";
import { Rt as auth, cn as calculateSalesReport, fn as EXPENSE_CATEGORIES, gn as getLocalTodayYMD, hn as getExpenseCategoryMeta, lt as usePos, mn as getExpenseCategoryLabel, pn as computeExpenseMetrics, ut as require_jsx_runtime } from "./index-Cg8ur98g.js";
import { a as subscribeInvoiceDriveRecords, r as loadCachedInvoiceDriveRecords } from "./invoiceDriveArchive-KtxzXRbM.js";
import { C as Trash2, Dt as MessageCircle, G as Search, In as Clock, Jn as Check, Jt as House, Nn as Cloud, On as CreditCard, Qn as Calendar, Un as CircleCheck, Zn as Camera, at as Plus, bn as ExternalLink, c as Wallet, dn as FileText, f as Users, lt as Pencil, n as Zap, on as Funnel, pt as Package, r as X, rr as Building2, st as Phone, v as Truck, x as TrendingUp, xn as Ellipsis } from "./vendor-ui-BbcAwi9B.js";
// src/components/expenses/ExpensesView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CategoryIcon = ({ category, className = "w-4 h-4" }) => {
	switch (category) {
		case "rent": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(House, { className });
		case "electricity": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className });
		case "transport": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className });
		case "merchandise": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className });
		default: return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ellipsis, { className });
	}
};
var EXPENSES_PAGE_SIZE = 40;
var ExpensesView = () => {
	const { expenses, addExpense, updateExpense, deleteExpense, supplierInvoices, addSupplierInvoice, paySupplierInvoice, deleteSupplierInvoice, suppliers, addSupplier, updateSupplier, deleteSupplier, paySupplierBalanceFIFO, addCashTransaction, orders, products, currencySymbol, language, setCurrentTab } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const todayStr = getLocalTodayYMD();
	const monthPrefix = todayStr.slice(0, 7);
	const [activeSubTab, setActiveSubTab] = (0, import_react.useState)("expenses");
	const [name, setName] = (0, import_react.useState)("");
	const [amount, setAmount] = (0, import_react.useState)("");
	const [date, setDate] = (0, import_react.useState)(todayStr);
	const [category, setCategory] = (0, import_react.useState)("other");
	const [notes, setNotes] = (0, import_react.useState)("");
	const [toastMsg, setToastMsg] = (0, import_react.useState)(null);
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [categoryFilter, setCategoryFilter] = (0, import_react.useState)("all");
	const [periodFilter, setPeriodFilter] = (0, import_react.useState)("all");
	const [editingExpense, setEditingExpense] = (0, import_react.useState)(null);
	const [confirmDeleteId, setConfirmDeleteId] = (0, import_react.useState)(null);
	const [supName, setSupName] = (0, import_react.useState)("");
	const [supIce, setSupIce] = (0, import_react.useState)("");
	const [supPhone, setSupPhone] = (0, import_react.useState)("");
	const [supInvoiceNumber, setSupInvoiceNumber] = (0, import_react.useState)("");
	const [supDate, setSupDate] = (0, import_react.useState)(todayStr);
	const [supDueDate, setSupDueDate] = (0, import_react.useState)("");
	const [supTotal, setSupTotal] = (0, import_react.useState)("");
	const [supPaid, setSupPaid] = (0, import_react.useState)("0");
	const [supNotes, setSupNotes] = (0, import_react.useState)("");
	const [supSearch, setSupSearch] = (0, import_react.useState)("");
	const [supStatusFilter, setSupStatusFilter] = (0, import_react.useState)("all");
	const [payDraftMap, setPayDraftMap] = (0, import_react.useState)({});
	const [supConfirmDeleteId, setSupConfirmDeleteId] = (0, import_react.useState)(null);
	const [dirSearch, setDirSearch] = (0, import_react.useState)("");
	const [showSupplierModal, setShowSupplierModal] = (0, import_react.useState)(false);
	const [editingSupplier, setEditingSupplier] = (0, import_react.useState)(null);
	const [dirSupName, setDirSupName] = (0, import_react.useState)("");
	const [dirSupPhone, setDirSupPhone] = (0, import_react.useState)("");
	const [dirSupIce, setDirSupIce] = (0, import_react.useState)("");
	const [dirSupCategory, setDirSupCategory] = (0, import_react.useState)("");
	const [dirSupAddress, setDirSupAddress] = (0, import_react.useState)("");
	const [dirSupNotes, setDirSupNotes] = (0, import_react.useState)("");
	const [fifoPayTarget, setFifoPayTarget] = (0, import_react.useState)(null);
	const [fifoPayAmount, setFifoPayAmount] = (0, import_react.useState)("");
	const [deductFifoFromDrawer, setDeductFifoFromDrawer] = (0, import_react.useState)(true);
	const [deductManualSupFromDrawer, setDeductManualSupFromDrawer] = (0, import_react.useState)(false);
	const [confirmDeleteSupplierId, setConfirmDeleteSupplierId] = (0, import_react.useState)(null);
	const [invoiceScans, setInvoiceScans] = (0, import_react.useState)(() => loadCachedInvoiceDriveRecords());
	(0, import_react.useEffect)(() => {
		let unsubScans;
		const unsubAuth = onAuthStateChanged(auth, (user) => {
			if (unsubScans) {
				unsubScans();
				unsubScans = void 0;
			}
			if (user && user.emailVerified) unsubScans = subscribeInvoiceDriveRecords(user, (records) => setInvoiceScans(records), () => setInvoiceScans(loadCachedInvoiceDriveRecords()));
			else setInvoiceScans(loadCachedInvoiceDriveRecords());
		});
		return () => {
			unsubAuth();
			if (unsubScans) unsubScans();
		};
	}, []);
	const supplierDirectoryList = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		const makeKey = (name, ice) => {
			const cleanIce = (ice || "").trim().toLowerCase();
			if (cleanIce) return `ice:${cleanIce}`;
			return `name:${name.trim().toLowerCase()}`;
		};
		suppliers.forEach((profile) => {
			const key = makeKey(profile.name, profile.ice);
			map.set(key, {
				key,
				name: profile.name,
				phone: profile.phone,
				ice: profile.ice,
				category: profile.category,
				address: profile.address,
				notes: profile.notes,
				profile,
				totalPurchases: 0,
				totalPaid: 0,
				remainingDebt: 0,
				invoicesCount: 0,
				overdueCount: 0
			});
		});
		supplierInvoices.forEach((inv) => {
			const invNameLower = inv.supplierName.trim().toLowerCase();
			const invIceLower = (inv.supplierIce || "").trim().toLowerCase();
			let matchedKey;
			for (const [k, entry] of map.entries()) if (invIceLower && entry.ice && entry.ice.trim().toLowerCase() === invIceLower || entry.name.trim().toLowerCase() === invNameLower) {
				matchedKey = k;
				break;
			}
			if (!matchedKey) {
				matchedKey = makeKey(inv.supplierName, inv.supplierIce);
				map.set(matchedKey, {
					key: matchedKey,
					name: inv.supplierName,
					phone: inv.supplierPhone,
					ice: inv.supplierIce,
					totalPurchases: 0,
					totalPaid: 0,
					remainingDebt: 0,
					invoicesCount: 0,
					overdueCount: 0
				});
			}
			const entry = map.get(matchedKey);
			if (!entry.phone && inv.supplierPhone) entry.phone = inv.supplierPhone;
			if (!entry.ice && inv.supplierIce) entry.ice = inv.supplierIce;
			const total = Number(inv.totalAmount) || 0;
			const paid = Number(inv.paidAmount) || 0;
			const rem = Math.max(0, Number((total - paid).toFixed(2)));
			entry.totalPurchases += total;
			entry.totalPaid += paid;
			entry.remainingDebt += rem;
			entry.invoicesCount += 1;
			if (rem > 0 && inv.dueDate && inv.dueDate < todayStr) entry.overdueCount += 1;
		});
		const q = dirSearch.trim().toLowerCase();
		return Array.from(map.values()).filter((entry) => {
			if (!q) return true;
			return entry.name.toLowerCase().includes(q) || (entry.ice || "").toLowerCase().includes(q) || (entry.phone || "").toLowerCase().includes(q) || (entry.category || "").toLowerCase().includes(q);
		}).sort((a, b) => b.remainingDebt - a.remainingDebt || b.totalPurchases - a.totalPurchases);
	}, [
		suppliers,
		supplierInvoices,
		dirSearch,
		todayStr
	]);
	const openNewSupplierModal = () => {
		setEditingSupplier(null);
		setDirSupName("");
		setDirSupPhone("");
		setDirSupIce("");
		setDirSupCategory("");
		setDirSupAddress("");
		setDirSupNotes("");
		setShowSupplierModal(true);
	};
	const openEditSupplierModal = (profile) => {
		setEditingSupplier(profile);
		setDirSupName(profile.name);
		setDirSupPhone(profile.phone || "");
		setDirSupIce(profile.ice || "");
		setDirSupCategory(profile.category || "");
		setDirSupAddress(profile.address || "");
		setDirSupNotes(profile.notes || "");
		setShowSupplierModal(true);
	};
	const handleSaveSupplierProfile = (e) => {
		e.preventDefault();
		if (!dirSupName.trim()) return;
		if (editingSupplier) {
			updateSupplier(editingSupplier.id, {
				name: dirSupName.trim(),
				phone: dirSupPhone.trim() || void 0,
				ice: dirSupIce.trim() || void 0,
				category: dirSupCategory.trim() || void 0,
				address: dirSupAddress.trim() || void 0,
				notes: dirSupNotes.trim() || void 0
			});
			setToastMsg(isAr ? `تم تحديث بيانات المورد: ${dirSupName.trim()}` : `Updated supplier: ${dirSupName.trim()}`);
		} else {
			addSupplier({
				name: dirSupName.trim(),
				phone: dirSupPhone.trim() || void 0,
				ice: dirSupIce.trim() || void 0,
				category: dirSupCategory.trim() || void 0,
				address: dirSupAddress.trim() || void 0,
				notes: dirSupNotes.trim() || void 0
			});
			setToastMsg(isAr ? `تمت إضافة المورد للدليل: ${dirSupName.trim()}` : `Added supplier: ${dirSupName.trim()}`);
		}
		setShowSupplierModal(false);
		setTimeout(() => setToastMsg(null), 3500);
	};
	const handleConfirmFifoPayment = (e) => {
		e.preventDefault();
		if (!fifoPayTarget) return;
		const amt = parseFloat(fifoPayAmount);
		if (isNaN(amt) || amt <= 0) return;
		const targetName = fifoPayTarget.name;
		const res = paySupplierBalanceFIFO(targetName, amt, fifoPayTarget.ice);
		if (deductFifoFromDrawer && res.appliedAmount > 0) addCashTransaction("pay_out", res.appliedAmount, isAr ? `تسديد حساب المورد (${targetName})` : `Supplier FIFO payment (${targetName})`);
		setFifoPayTarget(null);
		setFifoPayAmount("");
		setToastMsg(isAr ? `تم تسديد ${res.appliedAmount.toFixed(2)} ${currencySymbol} أوتوماتيكياً على ${res.paidCount} فاتورة للمورد ${targetName}${deductFifoFromDrawer ? " (وخُصم من الصندوق)" : ""}` : `Paid ${res.appliedAmount.toFixed(2)} ${currencySymbol} across ${res.paidCount} invoices (FIFO)`);
		setTimeout(() => setToastMsg(null), 4e3);
	};
	const supplierMetrics = (0, import_react.useMemo)(() => {
		const totalPurchased = supplierInvoices.reduce((s, inv) => s + (inv.totalAmount || 0), 0);
		const totalPaid = supplierInvoices.reduce((s, inv) => s + (inv.paidAmount || 0), 0);
		return {
			totalPurchased,
			totalPaid,
			totalPayable: Math.max(0, totalPurchased - totalPaid),
			unpaidCount: supplierInvoices.filter((inv) => inv.status !== "paid").length
		};
	}, [supplierInvoices]);
	const filteredSuppliers = (0, import_react.useMemo)(() => {
		const q = supSearch.trim().toLowerCase();
		return supplierInvoices.filter((inv) => {
			if (supStatusFilter === "ice_archive") {
				if (inv.invoiceType !== "official_ice" && !inv.supplierIce) return false;
			} else if (supStatusFilter !== "all" && inv.status !== supStatusFilter) return false;
			if (!q) return true;
			return inv.supplierName.toLowerCase().includes(q) || inv.invoiceNumber.toLowerCase().includes(q) || (inv.supplierIce || "").toLowerCase().includes(q) || (inv.supplierPhone || "").toLowerCase().includes(q);
		}).slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
	}, [
		supplierInvoices,
		supSearch,
		supStatusFilter
	]);
	const [visibleSupLimit, setVisibleSupLimit] = (0, import_react.useState)(EXPENSES_PAGE_SIZE);
	const loadMoreSupRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		setVisibleSupLimit(EXPENSES_PAGE_SIZE);
	}, [
		supSearch,
		supStatusFilter,
		activeSubTab
	]);
	const visibleSuppliers = (0, import_react.useMemo)(() => filteredSuppliers.slice(0, visibleSupLimit), [filteredSuppliers, visibleSupLimit]);
	(0, import_react.useEffect)(() => {
		const sentinel = loadMoreSupRef.current;
		if (!sentinel || visibleSupLimit >= filteredSuppliers.length || activeSubTab !== "suppliers") return;
		if (typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) setVisibleSupLimit((prev) => Math.min(filteredSuppliers.length, prev + EXPENSES_PAGE_SIZE));
		}, { rootMargin: "240px" });
		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [
		visibleSupLimit,
		filteredSuppliers.length,
		activeSubTab
	]);
	const handleAddSupplierInvoiceSubmit = (e) => {
		e.preventDefault();
		const totalVal = parseFloat(supTotal);
		const paidVal = Math.max(0, parseFloat(supPaid) || 0);
		if (!supName.trim() || isNaN(totalVal) || totalVal <= 0) return;
		const invNum = supInvoiceNumber.trim() || `SUP-${String(supplierInvoices.length + 1).padStart(3, "0")}`;
		const appliedInitialPaid = Number(Math.min(totalVal, paidVal).toFixed(2));
		addSupplierInvoice({
			supplierName: supName.trim(),
			supplierIce: supIce.trim() || void 0,
			invoiceType: supIce.trim() ? "official_ice" : void 0,
			supplierPhone: supPhone.trim() || void 0,
			invoiceNumber: invNum,
			date: supDate || todayStr,
			dueDate: supDueDate || void 0,
			totalAmount: Number(totalVal.toFixed(2)),
			paidAmount: appliedInitialPaid,
			notes: supNotes.trim() || void 0
		});
		if (deductManualSupFromDrawer && appliedInitialPaid > 0) addCashTransaction("pay_out", appliedInitialPaid, isAr ? `تسبيق فاتورة المورد (${supName.trim()} #${invNum})` : `Supplier invoice payment (${supName.trim()} #${invNum})`);
		setSupName("");
		setSupIce("");
		setSupPhone("");
		setSupInvoiceNumber("");
		setSupDueDate("");
		setSupTotal("");
		setSupPaid("0");
		setSupNotes("");
		setToastMsg(isAr ? `تم تسجيل فاتورة المورد (${invNum}) بمبلغ ${totalVal.toFixed(2)} ${currencySymbol}` : `Supplier invoice ${invNum} recorded`);
		setTimeout(() => setToastMsg(null), 3500);
	};
	const handlePaySupplier = (inv, customAmount) => {
		const remaining = Math.max(0, Number((inv.totalAmount - inv.paidAmount).toFixed(2)));
		if (remaining <= 0) return;
		const raw = customAmount !== void 0 ? customAmount : parseFloat(payDraftMap[inv.id] || "");
		const payAmt = !isNaN(raw) && raw > 0 ? Math.min(remaining, raw) : remaining;
		paySupplierInvoice(inv.id, payAmt);
		setPayDraftMap((prev) => {
			const copy = { ...prev };
			delete copy[inv.id];
			return copy;
		});
		setToastMsg(isAr ? `تم تسجيل دفعة بقيمة ${payAmt.toFixed(2)} ${currencySymbol} للمورد ${inv.supplierName}` : `Paid ${payAmt.toFixed(2)} ${currencySymbol} to ${inv.supplierName}`);
		setTimeout(() => setToastMsg(null), 3500);
	};
	const expenseMetrics = (0, import_react.useMemo)(() => computeExpenseMetrics(expenses), [expenses]);
	const totalGrossProfit = (0, import_react.useMemo)(() => calculateSalesReport(orders, products).totalProfit, [orders, products]);
	const netProfitAfterExpenses = Number((totalGrossProfit - expenseMetrics.operatingAllTimeTotal).toFixed(2));
	const filteredExpenses = (0, import_react.useMemo)(() => {
		const q = searchQuery.trim().toLowerCase();
		return expenses.filter((exp) => {
			if (categoryFilter !== "all" && exp.category !== categoryFilter) return false;
			const expDay = exp.date ? exp.date.slice(0, 10) : "";
			if (periodFilter === "today" && expDay !== todayStr) return false;
			if (periodFilter === "month" && !expDay.startsWith(monthPrefix)) return false;
			if (q) {
				const catLabel = getExpenseCategoryLabel(exp.category, language).toLowerCase();
				const inName = exp.name.toLowerCase().includes(q);
				const inNotes = exp.notes ? exp.notes.toLowerCase().includes(q) : false;
				const inCat = catLabel.includes(q);
				return inName || inNotes || inCat;
			}
			return true;
		}).slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
	}, [
		expenses,
		categoryFilter,
		periodFilter,
		searchQuery,
		todayStr,
		monthPrefix,
		language
	]);
	const [visibleExpLimit, setVisibleExpLimit] = (0, import_react.useState)(EXPENSES_PAGE_SIZE);
	const loadMoreExpRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		setVisibleExpLimit(EXPENSES_PAGE_SIZE);
	}, [
		searchQuery,
		categoryFilter,
		periodFilter,
		activeSubTab
	]);
	const visibleExpenses = (0, import_react.useMemo)(() => filteredExpenses.slice(0, visibleExpLimit), [filteredExpenses, visibleExpLimit]);
	(0, import_react.useEffect)(() => {
		const sentinel = loadMoreExpRef.current;
		if (!sentinel || visibleExpLimit >= filteredExpenses.length || activeSubTab !== "expenses") return;
		if (typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) setVisibleExpLimit((prev) => Math.min(filteredExpenses.length, prev + EXPENSES_PAGE_SIZE));
		}, { rootMargin: "240px" });
		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [
		visibleExpLimit,
		filteredExpenses.length,
		activeSubTab
	]);
	const filteredTotalAmount = (0, import_react.useMemo)(() => filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0), [filteredExpenses]);
	const quickPresets = isAr ? [
		{
			label: "كراء المحل الشهري",
			category: "rent"
		},
		{
			label: "فاتورة الكهرباء والماء",
			category: "electricity"
		},
		{
			label: "نقل وتوصيل البضاعة",
			category: "transport"
		},
		{
			label: "شراء بضاعة بالجملة",
			category: "merchandise"
		},
		{
			label: "مستلزمات وصيانة",
			category: "other"
		}
	] : [
		{
			label: "Monthly Shop Rent",
			category: "rent"
		},
		{
			label: "Electricity & Water Bill",
			category: "electricity"
		},
		{
			label: "Delivery & Transport",
			category: "transport"
		},
		{
			label: "Wholesale Merchandise",
			category: "merchandise"
		},
		{
			label: "Supplies & Maintenance",
			category: "other"
		}
	];
	const handleAddSubmit = (e) => {
		e.preventDefault();
		const numericAmount = parseFloat(amount);
		if (!name.trim() || isNaN(numericAmount) || numericAmount <= 0) return;
		addExpense({
			name: name.trim(),
			amount: numericAmount,
			date: date || todayStr,
			category,
			notes: notes.trim() || void 0
		});
		setName("");
		setAmount("");
		setNotes("");
		setDate(todayStr);
		setToastMsg(isAr ? `تمت إضافة المصروف بنجاح (${numericAmount.toFixed(2)} ${currencySymbol})` : `Expense recorded (${numericAmount.toFixed(2)} ${currencySymbol})`);
		setTimeout(() => setToastMsg(null), 3500);
	};
	const handleSaveEdit = (e) => {
		e.preventDefault();
		if (!editingExpense) return;
		if (!editingExpense.name.trim() || editingExpense.amount <= 0) return;
		updateExpense(editingExpense.id, {
			name: editingExpense.name.trim(),
			amount: editingExpense.amount,
			date: editingExpense.date,
			category: editingExpense.category,
			notes: editingExpense.notes?.trim() || void 0
		});
		setEditingExpense(null);
		setToastMsg(isAr ? "تم تحديث بيانات المصروف بنجاح" : "Expense updated");
		setTimeout(() => setToastMsg(null), 3e3);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
					className: "text-xl font-black text-slate-900 dark:text-white flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إدارة المصاريف وصافي الربح" : isFr ? "Gestion des Dépenses" : "Expenses & Net Profit" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
					children: isAr ? "تسجيل مصاريف المحل (كراء، كهرباء، نقل، شراء بضاعة، أخرى) واحتساب صافي الربح تلقائياً" : "Track store operating expenses (rent, electricity, transport, merchandise, other) & compute net profit"
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => setCurrentTab("analytics"),
					className: "px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 self-start sm:self-auto",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "عرض تقرير الأرباح وجدول المصاريف" : "Open Profit Report" })]
				})]
			}),
			toastMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: toastMsg })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit shadow-2xs",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => setActiveSubTab("expenses"),
					className: `px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-colors ${activeSubTab === "expenses" ? "bg-rose-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المصاريف اليومية" : "Daily Expenses" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => setActiveSubTab("suppliers"),
					className: `px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-colors ${activeSubTab === "suppliers" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فواتير الموردين والسلعة" : "Supplier Invoices" }),
						supplierMetrics.unpaidCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-amber-400 text-slate-950",
							children: supplierMetrics.unpaidCount
						})
					]
				})]
			}),
			activeSubTab === "suppliers" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-6",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
										children: isAr ? "إجمالي مشتريات الموردين" : "Total Supplier Purchases"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums",
										children: [
											supplierMetrics.totalPurchased.toFixed(2),
											" ",
											currencySymbol
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-400 mt-1",
										children: [
											supplierInvoices.length,
											" ",
											isAr ? "فاتورة مسجلة" : "invoices logged"
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 shadow-2xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-semibold text-emerald-700 dark:text-emerald-300",
										children: isAr ? "المبالغ المؤداة للموردين" : "Total Paid to Suppliers"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono tabular-nums",
										children: [
											supplierMetrics.totalPaid.toFixed(2),
											" ",
											currencySymbol
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-400 mt-1",
										children: isAr ? "الدفعات المسجلة والمؤداة" : "Cumulative settled payments"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `p-5 rounded-3xl border shadow-2xs ${supplierMetrics.totalPayable > 0 ? "bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/80" : "bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/80"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-bold text-amber-800 dark:text-amber-300",
										children: isAr ? "الباقي بذمتك للموردين (الديون المستحقة)" : "Outstanding Payable to Suppliers"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-2xl font-black text-amber-700 dark:text-amber-400 mt-1 font-mono tabular-nums",
										children: [
											supplierMetrics.totalPayable.toFixed(2),
											" ",
											currencySymbol
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-1",
										children: [
											supplierMetrics.unpaidCount,
											" ",
											isAr ? "فاتورة تنتظر التسديد الكلي" : "invoices pending full payment"
										]
									})
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-extrabold text-sm text-slate-900 dark:text-white",
									children: isAr ? "دليل وحسابات الموردين (دفتر الموردين)" : "Suppliers Directory & Accounts"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500",
									children: isAr ? `${supplierDirectoryList.length} مورد · تتبع الديون وتسديد الفواتير بالأقدمية FIFO` : `${supplierDirectoryList.length} suppliers · Balance ledger & FIFO batch settlement`
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: dirSearch,
										onChange: (e) => setDirSearch(e.target.value),
										placeholder: isAr ? "ابحث في دليل الموردين..." : "Search suppliers directory...",
										className: "ps-8 pe-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: openNewSupplierModal,
									className: "px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة مورد للدليل" : "Add Supplier" })]
								})]
							})]
						}), supplierDirectoryList.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "py-8 text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-semibold",
							children: isAr ? "لا يوجد موردون مسجلون بعد. أضف مورداً جديداً أو سجل فاتورة شراء." : "No suppliers recorded yet."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5",
							children: supplierDirectoryList.map((entry) => {
								const cleanPhone = (entry.phone || "").replace(/[^\d+]/g, "");
								const waHref = cleanPhone ? `https://wa.me/${cleanPhone.replace(/^\+/, "")}?text=${encodeURIComponent(isAr ? `السلام عليكم ${entry.name}، هذا تذكير بوضعية الحساب: إجمالي المشتريات ${entry.totalPurchases.toFixed(2)} ${currencySymbol}، المؤدى ${entry.totalPaid.toFixed(2)} ${currencySymbol}، الباقي المستحق ${entry.remainingDebt.toFixed(2)} ${currencySymbol}.` : `Hello ${entry.name}, account summary: Total ${entry.totalPurchases.toFixed(2)}, Paid ${entry.totalPaid.toFixed(2)}, Remaining ${entry.remainingDebt.toFixed(2)} ${currencySymbol}.`)}` : "";
								const cleanVendorIce = (entry.ice || "").replace(/[^0-9]/g, "");
								const cleanVendorName = entry.name.trim().toLowerCase();
								const matchedVendorScans = invoiceScans.filter((scan) => {
									const scanIce = (scan.vendorIce || "").replace(/[^0-9]/g, "");
									if (cleanVendorIce && scanIce && cleanVendorIce === scanIce) return true;
									return cleanVendorName.length > 0 && scan.vendorName.trim().toLowerCase() === cleanVendorName;
								});
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-slate-50/75 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-1.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-start justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2 min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-black text-sm text-slate-900 dark:text-white truncate",
														children: entry.name
													})]
												}), entry.remainingDebt > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "px-2 py-0.5 rounded-lg text-[10px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 font-mono tabular-nums shrink-0",
													children: [
														entry.remainingDebt.toFixed(2),
														" ",
														currencySymbol
													]
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-lg text-[10px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 shrink-0",
													children: isAr ? "رصيد 0" : "Settled"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono",
												children: [
													entry.ice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold",
														children: ["ICE: ", entry.ice]
													}),
													entry.phone && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3 h-3" }), entry.phone]
													}),
													entry.category && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-sans px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200",
														children: entry.category
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid grid-cols-3 gap-2 pt-1.5 text-[11px]",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/60",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "text-[10px] text-slate-400",
															children: isAr ? "المشتريات" : "Total"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100",
															children: entry.totalPurchases.toFixed(0)
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/60",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "text-[10px] text-slate-400",
															children: isAr ? "المؤدى" : "Paid"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400",
															children: entry.totalPaid.toFixed(0)
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/60",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "text-[10px] text-slate-400",
															children: isAr ? "الفواتير" : "Inv"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100",
															children: entry.invoicesCount
														})]
													})
												]
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-700/70",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-1.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														setSupName(entry.name);
														if (entry.ice) setSupIce(entry.ice);
														if (entry.phone) setSupPhone(entry.phone);
													},
													className: "px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-[11px] font-bold",
													children: isAr ? "+ فاتورة" : "+ Invoice"
												}),
												entry.remainingDebt > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => {
														setFifoPayTarget({
															name: entry.name,
															ice: entry.ice,
															remainingDebt: entry.remainingDebt
														});
														setFifoPayAmount(entry.remainingDebt.toFixed(2));
													},
													className: "px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسديد FIFO" : "Pay FIFO" })]
												}),
												waHref && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
													href: waHref,
													target: "_blank",
													rel: "noopener noreferrer",
													className: "px-2.5 py-1 rounded-lg bg-green-600 hover:bg-green-700 text-white text-[11px] font-bold inline-flex items-center gap-1",
													title: isAr ? "إرسال كشف الحساب عبر واتساب" : "Send statement via WhatsApp",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "واتساب" : "WA" })]
												}),
												matchedVendorScans.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-purchase-invoice-scanner", { detail: {
														initialView: "drive_archive",
														searchQuery: entry.name
													} })),
													className: "px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-bold inline-flex items-center gap-1",
													title: isAr ? "فتح فواتير المورد المؤرشفة في Drive" : "Open supplier scans in Drive",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cloud, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `أرشيف (${matchedVendorScans.length})` : `Scans (${matchedVendorScans.length})` })]
												})
											]
										}), entry.profile && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => openEditSupplierModal(entry.profile),
												className: "p-1 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50",
												title: isAr ? "تعديل المورد" : "Edit",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" })
											}), confirmDeleteSupplierId === entry.profile.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => {
													deleteSupplier(entry.profile.id);
													setConfirmDeleteSupplierId(null);
												},
												className: "px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold",
												children: isAr ? "تأكيد" : "OK"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setConfirmDeleteSupplierId(entry.profile.id),
												className: "p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50",
												title: isAr ? "حذف من الدليل" : "Delete",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
											})]
										})]
									})]
								}, entry.key);
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleAddSupplierInvoiceSubmit,
						className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
									className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 text-indigo-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل فاتورة مورد / أرشيف ICE" : "Record New Supplier Invoice" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-purchase-invoice-scanner")),
									className: "px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-colors whitespace-nowrap",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصوير الفاتورة بالهاتف (ICE / نوار)" : "Scan Invoice Photo (ICE / Noir)" })]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "اسم المورد / الشركة *" : "Supplier Name *"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										required: true,
										value: supName,
										onChange: (e) => setSupName(e.target.value),
										placeholder: isAr ? "مثال: شركة ألبان الأطلس..." : "e.g. Atlas Dairy...",
										className: "w-full px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "رقم ICE (للفواتير الرسمية)" : "ICE Number (Official)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: supIce,
										onChange: (e) => setSupIce(e.target.value),
										placeholder: "001234567000089",
										className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "هاتف المورد" : "Phone"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "tel",
										value: supPhone,
										onChange: (e) => setSupPhone(e.target.value),
										placeholder: "06XXXXXXXX",
										className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "رقم الفاتورة" : "Invoice #"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: supInvoiceNumber,
										onChange: (e) => setSupInvoiceNumber(e.target.value),
										placeholder: isAr ? "تلقائي إن ترك فارغاً" : "Auto if empty",
										className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "تاريخ الفاتورة *" : "Date *"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "date",
										required: true,
										value: supDate,
										onChange: (e) => setSupDate(e.target.value),
										className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? `المبلغ الإجمالي (${currencySymbol}) *` : "Total Amount *"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										step: "any",
										min: "0.01",
										required: true,
										value: supTotal,
										onChange: (e) => setSupTotal(e.target.value),
										placeholder: "0.00",
										className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? `التسبيق المدفوع الآن (${currencySymbol})` : "Initial Paid"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										step: "any",
										min: "0",
										value: supPaid,
										onChange: (e) => setSupPaid(e.target.value),
										placeholder: "0.00",
										className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "تاريخ الاستحقاق (اختياري)" : "Due Date"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "date",
										value: supDueDate,
										onChange: (e) => setSupDueDate(e.target.value),
										className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "ملاحظات السلعة" : "Notes"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: supNotes,
										onChange: (e) => setSupNotes(e.target.value),
										placeholder: isAr ? "تفاصيل البضاعة المستلمة..." : "Goods received...",
										className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})] })
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: deductManualSupFromDrawer,
										onChange: (e) => setDeductManualSupFromDrawer(e.target.checked),
										className: "w-4 h-4 accent-indigo-600 rounded"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "خصم التسبيق المؤدى الآن من صندوق الكاشير (Pay Out)" : "Deduct initial payment from active cash drawer" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									className: "px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-xs transition-all flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 stroke-[3]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ فاتورة المورد" : "Save Supplier Invoice" })]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col md:flex-row md:items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-extrabold text-sm text-slate-900 dark:text-white",
									children: isAr ? "سجل فواتير الموردين والمستحقات" : "Supplier Invoices Ledger"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-400 mt-0.5",
									children: isAr ? `عرض ${filteredSuppliers.length} من إجمالي ${supplierInvoices.length} فاتورة` : `Showing ${filteredSuppliers.length} of ${supplierInvoices.length} invoices`
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold",
											children: [
												{
													id: "all",
													label: isAr ? "الكل" : "All"
												},
												{
													id: "ice_archive",
													label: isAr ? "أرشيف ICE الرسمي" : "Official ICE Archive"
												},
												{
													id: "unpaid",
													label: isAr ? "غير مدفوعة" : "Unpaid"
												},
												{
													id: "partial",
													label: isAr ? "جزئية" : "Partial"
												},
												{
													id: "paid",
													label: isAr ? "مدفوعة" : "Paid"
												}
											].map((st) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setSupStatusFilter(st.id),
												className: `px-3 py-1 rounded-lg transition-colors ${supStatusFilter === st.id ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-400"}`,
												children: st.label
											}, st.id))
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: supSearch,
												onChange: (e) => setSupSearch(e.target.value),
												placeholder: isAr ? "بحث بالمورد أو ICE أو الفاتورة..." : "Search supplier, ICE or invoice...",
												className: "ps-8 pe-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-purchase-invoice-scanner", { detail: { initialView: "drive_archive" } })),
											className: "px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-950 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-black flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cloud, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أرشيف صور Drive و Firestore" : "Drive & Firestore Photos" })]
										})
									]
								})]
							}),
							filteredSuppliers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-12 text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-8 h-8 mx-auto mb-2 opacity-40" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs font-semibold",
									children: isAr ? "لا توجد فواتير موردين مطابقة حالياً. أضف أول فاتورة من النموذج أعلاه." : "No matching supplier invoices yet."
								})]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-1 lg:grid-cols-2 gap-4",
								children: visibleSuppliers.map((inv) => {
									const remaining = Math.max(0, Number((inv.totalAmount - inv.paidAmount).toFixed(2)));
									const isOverdue = inv.status !== "paid" && inv.dueDate && inv.dueDate < todayStr;
									const statusBadge = inv.status === "paid" ? {
										label: isAr ? "مؤداة بالكامل" : "Paid",
										cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
									} : inv.status === "partial" ? {
										label: isAr ? "دفعة جزئية" : "Partial",
										cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
									} : {
										label: isAr ? "غير مؤداة" : "Unpaid",
										cls: "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
									};
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-start justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2 flex-wrap",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "font-black text-sm text-slate-900 dark:text-white",
															children: inv.supplierName
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "font-mono text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300",
															children: ["#", inv.invoiceNumber]
														}),
														inv.supplierIce && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "font-mono text-[10px] px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold",
															children: ["ICE: ", inv.supplierIce]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: `px-2 py-0.5 rounded-md text-[10px] font-black ${statusBadge.cls}`,
															children: statusBadge.label
														}),
														isOverdue && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-600 text-white",
															children: isAr ? "تجاوزت الأجل!" : "Overdue"
														})
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1 font-mono",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3 h-3" }), inv.date]
														}),
														inv.dueDate && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3 h-3" }), isAr ? `الاستحقاق: ${inv.dueDate}` : `Due: ${inv.dueDate}`]
														}),
														inv.supplierPhone && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3 h-3" }), inv.supplierPhone]
														})
													]
												})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-end font-mono tabular-nums",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-xs text-slate-500",
														children: [
															isAr ? "المجموع:" : "Total:",
															" ",
															inv.totalAmount.toFixed(2),
															" ",
															currencySymbol
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-sm font-black text-amber-700 dark:text-amber-400",
														children: [
															isAr ? "الباقي:" : "Rem:",
															" ",
															remaining.toFixed(2),
															" ",
															currencySymbol
														]
													})]
												})]
											}),
											inv.itemsSummary && inv.itemsSummary.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/70 text-[11px] space-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-bold text-slate-700 dark:text-slate-200",
													children: isAr ? `السلع المضافة للمخزون (${inv.itemsSummary.length}):` : `Archived Items (${inv.itemsSummary.length}):`
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300 font-mono",
													children: [inv.itemsSummary.slice(0, 6).map((item, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
														item.productName,
														" (+",
														item.quantity,
														" × ",
														item.unitCost,
														")"
													] }, i)), inv.itemsSummary.length > 6 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
														"+",
														inv.itemsSummary.length - 6,
														" ..."
													] })]
												})]
											}),
											inv.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-600 dark:text-slate-300 italic",
												children: inv.notes
											}),
											(() => {
												const cleanInvNum = (inv.invoiceNumber || "").trim().toLowerCase();
												const cleanInvVendor = inv.supplierName.trim().toLowerCase();
												const cleanInvIce = (inv.supplierIce || "").replace(/[^0-9]/g, "");
												const matchedScan = invoiceScans.find((scan) => {
													if (inv.driveFileId && scan.driveFileId === inv.driveFileId) return true;
													const scanInvNum = (scan.invoiceNumber || "").trim().toLowerCase();
													if (cleanInvNum && scanInvNum && cleanInvNum === scanInvNum) {
														const scanIce = (scan.vendorIce || "").replace(/[^0-9]/g, "");
														if (cleanInvIce && scanIce) return cleanInvIce === scanIce;
														const scanVendor = scan.vendorName.trim().toLowerCase();
														return !scanVendor || !cleanInvVendor || scanVendor === cleanInvVendor;
													}
													return false;
												});
												const resolvedDriveFileId = inv.driveFileId || matchedScan?.driveFileId;
												const resolvedDriveLink = inv.driveWebViewLink || matchedScan?.webViewLink;
												if (!resolvedDriveFileId) return null;
												return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "px-3 py-1.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-purchase-invoice-scanner", { detail: {
															initialView: "drive_archive",
															searchQuery: inv.invoiceNumber || inv.supplierName
														} })),
														className: "font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5 hover:underline",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cloud, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `صورة الفاتورة في Drive (${resolvedDriveFileId.slice(0, 10)}...)` : `Drive Photo (${resolvedDriveFileId.slice(0, 10)}...)` })]
													}), resolvedDriveLink && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
														href: resolvedDriveLink,
														target: "_blank",
														rel: "noopener noreferrer",
														className: "inline-flex items-center gap-1 text-[10px] font-black text-blue-700 dark:text-blue-300 hover:underline",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح في Drive" : "Open in Drive" })]
													})]
												});
											})(),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2",
												children: [remaining > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center gap-1.5 flex-1",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "number",
															step: "any",
															min: "0.01",
															max: remaining,
															value: payDraftMap[inv.id] ?? "",
															onChange: (e) => setPayDraftMap((prev) => ({
																...prev,
																[inv.id]: e.target.value
															})),
															placeholder: remaining.toFixed(2),
															className: "w-24 px-2.5 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => handlePaySupplier(inv),
															className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black",
															children: isAr ? "تسديد الدفعة" : "Pay"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => handlePaySupplier(inv, remaining),
															className: "px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold",
															children: isAr ? "تصفية الكل" : "Pay Full"
														})
													]
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `تم الأداء بالكامل (${inv.paidAmount.toFixed(2)} ${currencySymbol})` : "Fully Settled" })]
												}), supConfirmDeleteId === inv.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "inline-flex items-center gap-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => {
															deleteSupplierInvoice(inv.id);
															setSupConfirmDeleteId(null);
														},
														className: "px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold",
														children: isAr ? "تأكيد" : "Confirm"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setSupConfirmDeleteId(null),
														className: "px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[10px] font-bold",
														children: isAr ? "إلغاء" : "Cancel"
													})]
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setSupConfirmDeleteId(inv.id),
													className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40",
													title: isAr ? "حذف الفاتورة" : "Delete Invoice",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
												})]
											})
										]
									}, inv.id);
								})
							}),
							filteredSuppliers.length > visibleSuppliers.length && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								ref: loadMoreSupRef,
								className: "p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-bold text-slate-600 dark:text-slate-300 tabular-nums",
									children: isAr ? `عرض ${visibleSuppliers.length} من أصل ${filteredSuppliers.length} فاتورة (تمرير تدريجي سلس)` : `Showing ${visibleSuppliers.length} of ${filteredSuppliers.length} invoices`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setVisibleSupLimit((prev) => Math.min(filteredSuppliers.length, prev + EXPENSES_PAGE_SIZE)),
										className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold",
										children: isAr ? `عرض +${EXPENSES_PAGE_SIZE}` : `Show +${EXPENSES_PAGE_SIZE}`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setVisibleSupLimit(filteredSuppliers.length),
										className: "px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold",
										children: isAr ? "عرض الكل" : "Show All"
									})]
								})]
							})
						]
					})
				]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
									children: isAr ? "مصاريف التشغيل اليوم" : "Today's Operating Expenses"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 font-mono tabular-nums",
									children: [
										expenseMetrics.operatingTodayTotal.toFixed(2),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-slate-400 mt-1",
									children: [
										expenseMetrics.operatingTodayCount,
										" ",
										isAr ? "مصروف تشغيلي اليوم" : "operating today",
										expenseMetrics.merchandiseTodayTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-[10px] text-slate-500",
											children: isAr ? `+ شراء بضاعة: ${expenseMetrics.merchandiseTodayTotal.toFixed(0)} ${currencySymbol}` : `+ Stock: ${expenseMetrics.merchandiseTodayTotal.toFixed(0)} ${currencySymbol}`
										})
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
									children: isAr ? "مصاريف التشغيل هذا الشهر" : "Monthly Operating Expenses"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 font-mono tabular-nums",
									children: [
										expenseMetrics.operatingMonthTotal.toFixed(2),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-slate-400 mt-1",
									children: [
										expenseMetrics.operatingMonthCount,
										" ",
										isAr ? "مصروف هذا الشهر" : "entries this month",
										expenseMetrics.merchandiseMonthTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-[10px] text-slate-500",
											children: isAr ? `+ شراء بضاعة: ${expenseMetrics.merchandiseMonthTotal.toFixed(0)} ${currencySymbol}` : `+ Stock: ${expenseMetrics.merchandiseMonthTotal.toFixed(0)} ${currencySymbol}`
										})
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
									children: isAr ? "مصاريف التشغيل الكلية" : "Total Operating Expenses"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums",
									children: [
										expenseMetrics.operatingAllTimeTotal.toFixed(2),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-slate-400 mt-1",
									children: [
										expenseMetrics.operatingAllCount,
										" ",
										isAr ? "عملية تشغيلية" : "operating entries",
										expenseMetrics.merchandiseAllTimeTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-[10px] text-slate-500",
											children: isAr ? `+ سلع المخزون: ${expenseMetrics.merchandiseAllTimeTotal.toFixed(0)} ${currencySymbol}` : `+ Stock purchases: ${expenseMetrics.merchandiseAllTimeTotal.toFixed(0)} ${currencySymbol}`
										})
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-5 rounded-3xl border shadow-2xs ${netProfitAfterExpenses >= 0 ? "bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/80" : "bg-rose-50/80 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/80"}`,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `text-xs font-bold ${netProfitAfterExpenses >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`,
									children: isAr ? "صافي الربح (إجمالي الأرباح - المصاريف)" : "Net Profit (Profit - Expenses)"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `text-2xl font-black mt-1 font-mono tabular-nums ${netProfitAfterExpenses >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
									children: [
										netProfitAfterExpenses >= 0 ? "+" : "",
										netProfitAfterExpenses.toFixed(2),
										" ",
										currencySymbol
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-mono tabular-nums",
									children: [
										totalGrossProfit.toFixed(2),
										" - ",
										expenseMetrics.operatingAllTimeTotal.toFixed(2),
										expenseMetrics.merchandiseAllTimeTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-[10px] font-sans text-slate-500 dark:text-slate-400",
											children: isAr ? `مشتريات السلع (${expenseMetrics.merchandiseAllTimeTotal.toFixed(0)}) تضاف للمخزون` : `Merchandise (${expenseMetrics.merchandiseAllTimeTotal.toFixed(0)}) excluded`
										})
									]
								})
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-6",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleAddSubmit,
						className: "lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
									className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 text-rose-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة مصروف جديد" : "Add New Expense" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] text-slate-400",
									children: isAr ? "يخصم تلقائياً من إجمالي الأرباح" : "Deducted automatically from gross profit"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5",
								children: isAr ? "تعبئة سريعة:" : "Quick presets:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap gap-1.5",
								children: quickPresets.map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setName(preset.label);
										setCategory(preset.category);
									},
									className: "px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-700 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 border border-slate-200 dark:border-slate-700 transition-colors",
									children: preset.label
								}, preset.label))
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5",
								children: isAr ? "التصنيف *" : "Category *"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-2 sm:grid-cols-5 gap-2",
								children: EXPENSE_CATEGORIES.map((cat) => {
									const isSelected = category === cat.id;
									const label = getExpenseCategoryLabel(cat.id, language);
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setCategory(cat.id),
										className: `p-2.5 rounded-2xl border text-xs font-extrabold flex flex-col items-center justify-center gap-1.5 transition-all ${isSelected ? "border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 ring-2 ring-rose-500/20" : "border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CategoryIcon, {
											category: cat.id,
											className: "w-4 h-4"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label })]
									}, cat.id);
								})
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "sm:col-span-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
											children: isAr ? "اسم المصروف *" : "Expense Name *"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											required: true,
											value: name,
											onChange: (e) => setName(e.target.value),
											placeholder: isAr ? "مثال: كراء المحل، كهرباء..." : "e.g. Shop rent...",
											className: "w-full px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-rose-500"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? `المبلغ (${currencySymbol}) *` : `Amount (${currencySymbol}) *`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										step: "any",
										min: "0.01",
										required: true,
										value: amount,
										onChange: (e) => setAmount(e.target.value),
										placeholder: "0.00",
										className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-rose-500"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "التاريخ *" : "Date *"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "date",
										required: true,
										value: date,
										onChange: (e) => setDate(e.target.value),
										className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-rose-500"
									})] })
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col sm:flex-row items-stretch sm:items-end gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "ملاحظات إضافية (اختياري)" : "Notes (Optional)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: notes,
										onChange: (e) => setNotes(e.target.value),
										placeholder: isAr ? "رقم الفاتورة أو تفاصيل الدفع..." : "Invoice number or notes...",
										className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-rose-500"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									className: "px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-xs transition-all active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 stroke-[3]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ وإضافة المصروف" : "Save Expense" })]
								})]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-extrabold text-sm text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800",
							children: isAr ? "توزيع المصاريف حسب التصنيف" : "Expenses Breakdown by Category"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-3 mt-4",
							children: EXPENSE_CATEGORIES.map((cat) => {
								const val = expenseMetrics.byCategory[cat.id] || 0;
								const pct = expenseMetrics.allTimeTotal > 0 ? Number((val / expenseMetrics.allTimeTotal * 100).toFixed(1)) : 0;
								const label = getExpenseCategoryLabel(cat.id, language);
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between text-xs font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "flex items-center gap-1.5 text-slate-700 dark:text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CategoryIcon, {
												category: cat.id,
												className: "w-3.5 h-3.5 text-slate-500"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums text-slate-900 dark:text-white",
											children: [
												val.toFixed(2),
												" ",
												currencySymbol,
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-[10px] text-slate-400",
													children: [
														"(",
														pct,
														"%)"
													]
												})
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: `h-full ${cat.barClass} rounded-full transition-all duration-300`,
											style: { width: `${pct}%` }
										})
									})]
								}, cat.id);
							})
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between text-slate-600 dark:text-slate-300",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إجمالي الأرباح:" : "Gross Profit:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-bold text-emerald-600 dark:text-emerald-400",
										children: [
											"+",
											totalGrossProfit.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between text-slate-600 dark:text-slate-300",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "(-) مصاريف التشغيل:" : "(-) Operating Expenses:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-bold text-rose-600 dark:text-rose-400",
										children: [
											"-",
											expenseMetrics.operatingAllTimeTotal.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								expenseMetrics.merchandiseAllTimeTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between text-slate-400 dark:text-slate-400 text-[11px]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "شراء بضاعة (رأس مال مخزني):" : "Merchandise (Inventory asset):" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono",
										children: [
											expenseMetrics.merchandiseAllTimeTotal.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-1.5 border-t border-slate-200 dark:border-slate-700 flex justify-between font-black",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-900 dark:text-white",
										children: isAr ? "(=) صافي الربح:" : "(=) Net Profit:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: `font-mono ${netProfitAfterExpenses >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
										children: [
											netProfitAfterExpenses >= 0 ? "+" : "",
											netProfitAfterExpenses.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								})
							]
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col md:flex-row md:items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-extrabold text-sm text-slate-900 dark:text-white",
								children: isAr ? "سجل وجدول المصاريف" : "Expenses Register"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-400 mt-0.5",
								children: isAr ? `عدد المصاريف المعروضة: ${filteredExpenses.length} · المجموع: ${filteredTotalAmount.toFixed(2)} ${currencySymbol}` : `Showing ${filteredExpenses.length} entries · Total: ${filteredTotalAmount.toFixed(2)} ${currencySymbol}`
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold",
										children: [
											{
												id: "all",
												label: isAr ? "الكل" : "All"
											},
											{
												id: "today",
												label: isAr ? "اليوم" : "Today"
											},
											{
												id: "month",
												label: isAr ? "هذا الشهر" : "This Month"
											}
										].map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setPeriodFilter(p.id),
											className: `px-3 py-1 rounded-lg transition-colors ${periodFilter === p.id ? "bg-slate-900 dark:bg-rose-600 text-white" : "text-slate-600 dark:text-slate-400"}`,
											children: p.label
										}, p.id))
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Funnel, { className: "w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: categoryFilter,
											onChange: (e) => setCategoryFilter(e.target.value),
											className: "px-3 py-1.5 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "all",
												children: isAr ? "كل التصنيفات" : "All Categories"
											}), EXPENSE_CATEGORIES.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: c.id,
												children: getExpenseCategoryLabel(c.id, language)
											}, c.id))]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: searchQuery,
											onChange: (e) => setSearchQuery(e.target.value),
											placeholder: isAr ? "بحث باسم المصروف..." : "Search expense...",
											className: "ps-8 pe-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-rose-500"
										})]
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full text-xs text-start border-collapse",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
										className: "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-3 px-4 font-bold text-start",
												children: isAr ? "التاريخ" : "Date"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-3 px-4 font-bold text-start",
												children: isAr ? "اسم المصروف" : "Expense Name"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-3 px-4 font-bold text-start",
												children: isAr ? "التصنيف" : "Category"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-3 px-4 font-bold text-start",
												children: isAr ? "ملاحظات / المسؤول" : "Notes / By"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-3 px-4 font-bold text-end",
												children: isAr ? "المبلغ" : "Amount"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-3 px-4 font-bold text-center",
												children: isAr ? "إجراءات" : "Actions"
											})
										] })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
										className: "divide-y divide-slate-100 dark:divide-slate-800",
										children: filteredExpenses.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											colSpan: 6,
											className: "py-12 text-center text-slate-400",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-8 h-8 mx-auto mb-2 opacity-40" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-semibold",
												children: expenses.length === 0 ? isAr ? "لا توجد مصاريف مسجلة بعد. استخدم النموذج أعلاه لإضافة أول مصروف." : "No expenses recorded yet. Use the form above to add one." : isAr ? "لا توجد مصاريف مطابقة لمعايير البحث أو التصفية" : "No matching expenses found"
											})]
										}) }) : visibleExpenses.map((exp) => {
											const meta = getExpenseCategoryMeta(exp.category);
											const catLabel = getExpenseCategoryLabel(exp.category, language);
											const isConfirmingDelete = confirmDeleteId === exp.id;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
												className: "hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: exp.date })]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-4 font-bold text-slate-900 dark:text-white",
														children: exp.name
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-4",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: `inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`,
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CategoryIcon, {
																category: exp.category,
																className: "w-3 h-3"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: catLabel })]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-3 px-4 text-slate-500 dark:text-slate-400",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: exp.notes || "—" }), exp.recordedBy && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "text-[10px] text-slate-400",
															children: exp.recordedBy
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "py-3 px-4 text-end font-mono font-black text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap",
														children: [
															"-",
															exp.amount.toFixed(2),
															" ",
															currencySymbol
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "py-3 px-4",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center justify-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => setEditingExpense(exp),
																className: "p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors",
																title: isAr ? "تعديل المصروف" : "Edit Expense",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" })
															}), isConfirmingDelete ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "inline-flex items-center gap-1",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => {
																		deleteExpense(exp.id);
																		setConfirmDeleteId(null);
																	},
																	className: "px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold",
																	children: isAr ? "تأكيد الحذف" : "Delete"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => setConfirmDeleteId(null),
																	className: "px-1.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold",
																	children: isAr ? "إلغاء" : "Cancel"
																})]
															}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => setConfirmDeleteId(exp.id),
																className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors",
																title: isAr ? "حذف المصروف" : "Delete Expense",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
															})]
														})
													})
												]
											}, exp.id);
										})
									}),
									filteredExpenses.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tfoot", {
										className: "bg-slate-50 dark:bg-slate-800/80 border-t-2 border-slate-200 dark:border-slate-700 font-black",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												colSpan: 4,
												className: "py-3 px-4 text-slate-900 dark:text-white",
												children: isAr ? "إجمالي المصاريف المعروضة:" : "Total Filtered Expenses:"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-3 px-4 text-end font-mono text-rose-700 dark:text-rose-400 tabular-nums",
												children: [
													"-",
													filteredTotalAmount.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {})
										] })
									})
								]
							})
						}),
						filteredExpenses.length > visibleExpenses.length && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							ref: loadMoreExpRef,
							className: "px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-bold text-slate-600 dark:text-slate-300 tabular-nums",
								children: isAr ? `عرض ${visibleExpenses.length} من أصل ${filteredExpenses.length} مصروف (تمرير تدريجي سلس)` : `Showing ${visibleExpenses.length} of ${filteredExpenses.length} expenses`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setVisibleExpLimit((prev) => Math.min(filteredExpenses.length, prev + EXPENSES_PAGE_SIZE)),
									className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold",
									children: isAr ? `عرض +${EXPENSES_PAGE_SIZE}` : `Show +${EXPENSES_PAGE_SIZE}`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setVisibleExpLimit(filteredExpenses.length),
									className: "px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold",
									children: isAr ? "عرض الكل" : "Show All"
								})]
							})]
						})
					]
				})
			] }),
			editingExpense && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSaveEdit,
					className: "w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-extrabold text-sm text-slate-900 dark:text-white",
								children: isAr ? "تعديل بيانات المصروف" : "Edit Expense"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setEditingExpense(null),
								className: "p-1 rounded-lg text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
							children: isAr ? "اسم المصروف *" : "Name *"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							required: true,
							value: editingExpense.name,
							onChange: (e) => setEditingExpense({
								...editingExpense,
								name: e.target.value
							}),
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
								children: isAr ? `المبلغ (${currencySymbol}) *` : "Amount *"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								step: "any",
								min: "0.01",
								required: true,
								value: editingExpense.amount,
								onChange: (e) => setEditingExpense({
									...editingExpense,
									amount: parseFloat(e.target.value) || 0
								}),
								className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
								children: isAr ? "التاريخ *" : "Date *"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "date",
								required: true,
								value: editingExpense.date,
								onChange: (e) => setEditingExpense({
									...editingExpense,
									date: e.target.value
								}),
								className: "w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
							children: isAr ? "التصنيف *" : "Category *"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							value: editingExpense.category,
							onChange: (e) => setEditingExpense({
								...editingExpense,
								category: e.target.value
							}),
							className: "w-full px-3 py-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white",
							children: EXPENSE_CATEGORIES.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: c.id,
								children: getExpenseCategoryLabel(c.id, language)
							}, c.id))
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
							children: isAr ? "ملاحظات" : "Notes"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: editingExpense.notes || "",
							onChange: (e) => setEditingExpense({
								...editingExpense,
								notes: e.target.value
							}),
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-2 flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setEditingExpense(null),
								className: "flex-1 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "flex-2 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl flex items-center justify-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ التعديلات" : "Save Changes" })]
							})]
						})
					]
				})
			}),
			showSupplierModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4",
				onClick: () => setShowSupplierModal(false),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onClick: (e) => e.stopPropagation(),
					onSubmit: handleSaveSupplierProfile,
					className: "w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "w-4 h-4 text-indigo-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: editingSupplier ? isAr ? "تعديل بيانات المورد" : "Edit Supplier" : isAr ? "إضافة مورد جديد للدليل" : "Add New Supplier" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowSupplierModal(false),
								className: "p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4 text-slate-400" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "اسم المورد / الشركة *" : "Supplier Name *"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										required: true,
										value: dirSupName,
										onChange: (e) => setDirSupName(e.target.value),
										className: "w-full px-3 py-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
									children: isAr ? "رقم الهاتف / واتساب" : "Phone / WhatsApp"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "tel",
									value: dirSupPhone,
									onChange: (e) => setDirSupPhone(e.target.value),
									placeholder: "+2126...",
									className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
									children: isAr ? "رقم ICE الضريبي" : "ICE Tax ID"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: dirSupIce,
									onChange: (e) => setDirSupIce(e.target.value),
									className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
									children: isAr ? "التخصص / المجال" : "Category"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: dirSupCategory,
									onChange: (e) => setDirSupCategory(e.target.value),
									placeholder: isAr ? "ألبان، مشروبات، جملة..." : "Dairy, Beverages...",
									className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
									children: isAr ? "العنوان / المدينة" : "Address"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: dirSupAddress,
									onChange: (e) => setDirSupAddress(e.target.value),
									className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "sm:col-span-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "ملاحظات" : "Notes"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: dirSupNotes,
										onChange: (e) => setDirSupNotes(e.target.value),
										className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-end gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowSupplierModal(false),
								className: "px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "px-5 py-2 text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl",
								children: isAr ? "حفظ المورد" : "Save Supplier"
							})]
						})
					]
				})
			}),
			fifoPayTarget && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4",
				onClick: () => setFifoPayTarget(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onClick: (e) => e.stopPropagation(),
					onSubmit: handleConfirmFifoPayment,
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-extrabold text-sm text-slate-900 dark:text-white",
								children: isAr ? "تسديد رصيد المورد (FIFO)" : "FIFO Batch Payment"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-500 mt-0.5",
								children: fifoPayTarget.name
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setFifoPayTarget(null),
								className: "p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4 text-slate-400" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-bold text-amber-800 dark:text-amber-300",
								children: isAr ? "مجموع الباقي في الفواتير:" : "Total Remaining Debt:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono font-black text-amber-700 dark:text-amber-400 tabular-nums",
								children: [
									fifoPayTarget.remainingDebt.toFixed(2),
									" ",
									currencySymbol
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
								children: isAr ? `مبلغ الدفعة (${currencySymbol})` : `Payment Amount (${currencySymbol})`
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								step: "any",
								min: "0.01",
								max: fifoPayTarget.remainingDebt,
								required: true,
								value: fifoPayAmount,
								onChange: (e) => setFifoPayAmount(e.target.value),
								className: "w-full px-3 py-2 text-base font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[10px] text-slate-400 mt-1",
								children: isAr ? "سيتم توزيع الدفعة تلقائياً بدءاً من أقدم فاتورة غير مؤداة." : "Amount is automatically applied to the oldest unpaid invoices first."
							})
						] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer select-none",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: deductFifoFromDrawer,
								onChange: (e) => setDeductFifoFromDrawer(e.target.checked),
								className: "w-4 h-4 accent-emerald-600 rounded"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "خصم المبلغ من درج الكاشير الحالي (Cash Out)" : "Deduct from current cash drawer (Pay Out)" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-end gap-2 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setFifoPayTarget(null),
								className: "px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "px-5 py-2 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl",
								children: isAr ? "تأكيد التسديد" : "Confirm Payment"
							})]
						})
					]
				})
			})
		]
	});
};
export { ExpensesView };
