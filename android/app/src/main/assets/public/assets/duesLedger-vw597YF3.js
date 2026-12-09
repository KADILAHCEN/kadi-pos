// src/utils/duesLedger.ts
var DUES_STORAGE_KEY = "kadi_pos_dues_v1";
var LEGACY_AUTO_DUES_SIGNATURES = /* @__PURE__ */ new Set([
	"1:الكهرباء:306:2026-12-15:false",
	"2:الماء:144:2026-12-18:false",
	"3:الإنترنت:98:2026-12-20:false",
	"4:التليفون:53:2026-12-25:false"
]);
function isUntouchedLegacyAutoSeed(items) {
	if (items.length !== 4) return false;
	return items.every((it) => LEGACY_AUTO_DUES_SIGNATURES.has(`${it.id}:${it.name}:${it.amount}:${it.date}:${it.paid}`));
}
function loadSavedDues() {
	try {
		if (typeof localStorage === "undefined") return [];
		const raw = localStorage.getItem(DUES_STORAGE_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		const normalized = parsed.filter((item) => Boolean(item && typeof item === "object")).map((item, idx) => ({
			id: String(item.id ?? idx + 1),
			name: String(item.name ?? "").trim() || "استحقاق",
			amount: Math.max(0, Number(item.amount) || 0),
			date: typeof item.date === "string" && item.date.trim() ? item.date.trim() : "2026-12-05",
			paid: Boolean(item.paid)
		}));
		if (isUntouchedLegacyAutoSeed(normalized)) {
			localStorage.setItem(DUES_STORAGE_KEY, JSON.stringify([]));
			return [];
		}
		return normalized;
	} catch {
		return [];
	}
}
function saveDuesToStorage(dues) {
	try {
		if (typeof localStorage !== "undefined") localStorage.setItem(DUES_STORAGE_KEY, JSON.stringify(dues));
		if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("kadi:dues-updated"));
	} catch {}
}
/**
* Marks a due item as paid WITHOUT adding anything to daily expenses.
*/
function markDueAsPaid(dues, id) {
	return dues.map((d) => d.id === id ? {
		...d,
		paid: true
	} : d);
}
function buildMonthlyBillsFromDues(dues) {
	const rows = dues.map((d) => ({
		name: d.name,
		amount: Number((Number(d.amount) || 0).toFixed(2)),
		dueDate: d.date,
		paid: Boolean(d.paid)
	}));
	return {
		rows,
		totalBillsToPay: Number(rows.filter((r) => !r.paid).reduce((s, r) => s + r.amount, 0).toFixed(2)),
		totalBillsAll: Number(rows.reduce((s, r) => s + r.amount, 0).toFixed(2))
	};
}
function computeDueAndNetSummary(params) {
	const { orders, expenses, supplierInvoices, dues } = params;
	const totalSales = Number(orders.filter((o) => o.status !== "refunded").reduce((sum, o) => sum + Math.max(0, (Number(o.grandTotal) || 0) - Math.max(0, Number(o.refundedAmount) || 0)), 0).toFixed(2));
	const totalExp = Number(expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toFixed(2));
	const totalSup = Number(supplierInvoices.reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0).toFixed(2));
	const totalDues = Number(dues.reduce((sum, d) => sum + (Number(d.amount) || 0), 0).toFixed(2));
	const totalPaidDue = Number(dues.filter((d) => d.paid).reduce((sum, d) => sum + (Number(d.amount) || 0), 0).toFixed(2));
	const dueRemaining = Number(dues.filter((d) => !d.paid).reduce((sum, d) => sum + (Number(d.amount) || 0), 0).toFixed(2));
	const totalAll = Number((totalExp + totalSup + totalPaidDue).toFixed(2));
	return {
		totalSales,
		totalExp,
		totalSup,
		totalDues,
		totalPaidDue,
		dueRemaining,
		totalAll,
		netProfit: Number((totalSales - totalAll).toFixed(2))
	};
}
export { markDueAsPaid as a, loadSavedDues as i, buildMonthlyBillsFromDues as n, saveDuesToStorage as o, computeDueAndNetSummary as r, DUES_STORAGE_KEY as t };
