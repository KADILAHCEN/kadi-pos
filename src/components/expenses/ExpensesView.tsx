import React, { useEffect, useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { getLocalTodayYMD } from '../../utils/expenses';
import {
  DueItem,
  computeDueAndNetSummary,
  loadSavedDues,
  markDueAsPaid,
  saveDuesToStorage
} from '../../utils/duesLedger';
import { Wallet, CalendarClock, Receipt } from 'lucide-react';
import {
  EmptyStateCard,
  StickyPageHeader,
  useScrollRestore
} from '../ui/UnifiedLayout';
import { getSavedViewState, setSavedViewState } from '../../utils/viewStateMemory';
import { AgentSuggestionsPanel } from '../ai/AgentSuggestionsPanel';

function formatAmount(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(2);
}

export const ExpensesView: React.FC = () => {
  const {
    expenses,
    addExpense,
    deleteExpense,
    supplierInvoices,
    orders,
    currencySymbol
  } = usePos();

  const unitLabel = currencySymbol === 'DH' ? 'درهم' : currencySymbol;
  const todayStr = getLocalTodayYMD();

  const [activeTab, setActiveTabState] = useState<'due' | 'expenses'>(() =>
    getSavedViewState<'due' | 'expenses'>('expenses.activeTab', 'due')
  );
  const setActiveTab = (tab: 'due' | 'expenses') => {
    setActiveTabState(tab);
    setSavedViewState('expenses.activeTab', tab);
  };
  const { ref: expensesScrollRef, onScroll: handleExpensesScroll } = useScrollRestore(
    `expenses_${activeTab}`,
    activeTab
  );
  const [dues, setDues] = useState<DueItem[]>(() => loadSavedDues());

  // Tab Due Form State
  const [dueName, setDueName] = useState('');
  const [dueAmount, setDueAmount] = useState('');
  const [dueDate, setDueDate] = useState(todayStr);

  // Tab Expenses Form State
  const [expName, setExpName] = useState('');
  const [expAmount, setExpAmount] = useState('');

  useEffect(() => {
    saveDuesToStorage(dues);
  }, [dues]);

  const summary = useMemo(
    () =>
      computeDueAndNetSummary({
        orders,
        expenses,
        supplierInvoices,
        dues
      }),
    [orders, expenses, supplierInvoices, dues]
  );

  const sortedExpenses = useMemo(
    () =>
      expenses
        .slice()
        .sort(
          (a, b) =>
            (b.date || '').localeCompare(a.date || '') ||
            (b.createdAt || '').localeCompare(a.createdAt || '')
        ),
    [expenses]
  );

  const handleAddDue = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(dueAmount);
    if (!dueName.trim() || isNaN(numericAmount) || numericAmount <= 0) return;

    const newItem: DueItem = {
      id: `${Date.now()}`,
      name: dueName.trim(),
      amount: Number(numericAmount.toFixed(2)),
      date: dueDate || todayStr,
      paid: false
    };

    setDues((prev) => [...prev, newItem]);
    setDueName('');
    setDueAmount('');
    setDueDate(todayStr);
  };

  // التصحيح المهم: ما كيزيد والو فالمصاريف
  const payDue = (id: string) => {
    setDues((prev) => markDueAsPaid(prev, id));
  };

  const deleteDue = (id: string) => {
    setDues((prev) => prev.filter((d) => d.id !== id));
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(expAmount);
    if (!expName.trim() || isNaN(numericAmount) || numericAmount <= 0) return;

    addExpense({
      name: expName.trim(),
      amount: Number(numericAmount.toFixed(2)),
      date: todayStr,
      category: 'other'
    });

    setExpName('');
    setExpAmount('');
  };

  return (
    <div
      ref={expensesScrollRef}
      onScroll={handleExpensesScroll}
      dir="rtl"
      className="flex-1 h-full overflow-y-auto bg-[#f1f5f9] dark:bg-slate-950 p-3 pb-20 sm:p-5 space-y-4"
    >
      <StickyPageHeader
        title="المصاريف واستحقاق الدفع"
        subtitle={`الباقي: ${formatAmount(summary.dueRemaining)} ${unitLabel} · المصاريف: ${formatAmount(summary.totalExp)} ${unitLabel} · الصافي: ${formatAmount(summary.netProfit)} ${unitLabel}`}
        subtitleTone={
          summary.netProfit < 0 || summary.dueRemaining > 0
            ? summary.netProfit < 0
              ? 'red'
              : 'amber'
            : 'green'
        }
        isAr
      />

      <div className="max-w-2xl mx-auto space-y-3">
        <AgentSuggestionsPanel mode="compact" domainFilter="finance" maxCompactItems={2} />

        {/* Summary Boxes */}
        <div className="bg-white dark:bg-slate-900 rounded-[14px] p-3.5 shadow-sm">
          <div className="flex gap-2">
            <div className="flex-1 bg-[#f8fafc] dark:bg-slate-800 rounded-[10px] p-2.5 text-center">
              <b
                id="netProfit"
                className={`text-lg block font-bold tabular-nums ${
                  summary.netProfit >= 0 ? 'text-[#16a34a]' : 'text-[#dc2626]'
                }`}
              >
                {formatAmount(summary.netProfit)}
              </b>
              <span className="text-xs text-[#64748b] dark:text-slate-400">
                صافي الربح ({unitLabel})
              </span>
            </div>

            <div className="flex-1 bg-[#f8fafc] dark:bg-slate-800 rounded-[10px] p-2.5 text-center">
              <b className="text-lg block font-bold tabular-nums text-[#dc2626]">
                {formatAmount(summary.dueRemaining)}
              </b>
              <span className="text-xs text-[#64748b] dark:text-slate-400">
                الباقي ({unitLabel})
              </span>
            </div>

            <div className="flex-1 bg-[#f8fafc] dark:bg-slate-800 rounded-[10px] p-2.5 text-center">
              <b className="text-lg block font-bold tabular-nums text-[#ea580c]">
                {formatAmount(summary.totalExp)}
              </b>
              <span className="text-xs text-[#64748b] dark:text-slate-400">
                المصاريف ({unitLabel})
              </span>
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748b] dark:text-slate-400">
            <span>
              المبيعات: <strong className="text-slate-800 dark:text-slate-200">{formatAmount(summary.totalSales)}</strong> {unitLabel}
            </span>
            <span>
              الموردين: <strong className="text-slate-800 dark:text-slate-200">{formatAmount(summary.totalSup)}</strong> {unitLabel}
            </span>
            <span>
              استحقاق مؤدى: <strong className="text-[#16a34a]">{formatAmount(summary.totalPaidDue)}</strong> {unitLabel}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 my-3">
          <button
            type="button"
            onClick={() => setActiveTab('due')}
            className={`flex-1 py-2.5 px-3 rounded-[10px] font-bold text-sm cursor-pointer transition-colors ${
              activeTab === 'due'
                ? 'bg-[#1e293b] text-white'
                : 'bg-[#e2e8f0] dark:bg-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            استحقاق الدفع
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            className={`flex-1 py-2.5 px-3 rounded-[10px] font-bold text-sm cursor-pointer transition-colors ${
              activeTab === 'expenses'
                ? 'bg-[#1e293b] text-white'
                : 'bg-[#e2e8f0] dark:bg-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            المصاريف اليومية
          </button>
        </div>

        {/* Tab Due */}
        {activeTab === 'due' && (
          <div id="tab-due" className="bg-white dark:bg-slate-900 rounded-[14px] p-3.5 shadow-sm space-y-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">
                استحقاق الدفع
              </h3>
              <p className="text-xs text-[#64748b] dark:text-slate-400 mt-1 mb-0">
                بلا كراء - المجموع {formatAmount(summary.totalDues)} {unitLabel}
              </p>
            </div>

            <form onSubmit={handleAddDue} className="space-y-2">
              <input
                id="dueName"
                type="text"
                value={dueName}
                onChange={(e) => setDueName(e.target.value)}
                placeholder="الاسم"
                required
                className="w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
              />
              <input
                id="dueAmount"
                type="number"
                step="any"
                min="0.01"
                value={dueAmount}
                onChange={(e) => setDueAmount(e.target.value)}
                placeholder="المبلغ"
                required
                className="w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
              />
              <input
                id="dueDate"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
              />
              <button
                type="submit"
                className="w-full p-3 rounded-[10px] bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-base cursor-pointer transition-colors"
              >
                + زيد استحقاق
              </button>
            </form>

            <div id="dueList" className="space-y-2 pt-1">
              {dues.length === 0 ? (
                <EmptyStateCard
                  icon={CalendarClock}
                  title="لا توجد استحقاقات مسجلة"
                  description="سجل أي التزام أو استحقاق دفع أعلاه لمتابعة الباقي والمدفوع."
                  tone="amber"
                />
              ) : (
                dues.map((d) => (
                  <div
                    key={d.id}
                    className={`flex justify-between items-center gap-2 p-3 rounded-[10px] ${
                      d.paid
                        ? 'bg-[#dcfce7] dark:bg-emerald-950/50'
                        : 'bg-[#f8fafc] dark:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-sm text-slate-900 dark:text-white">
                          {d.name}
                        </strong>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#fef3c7] text-amber-900 font-bold">
                          {formatAmount(d.amount)} {unitLabel}
                        </span>
                      </div>
                      <small className="text-xs text-[#64748b] dark:text-slate-400 block mt-0.5">
                        {d.date} {d.paid ? '· مدفوع' : '· غير مدفوع'}
                      </small>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={d.paid}
                        onClick={() => payDue(d.id)}
                        className="px-3 py-2 rounded-[8px] bg-[#16a34a] disabled:bg-[#94a3b8] text-white font-bold text-xs cursor-pointer disabled:cursor-default transition-colors"
                      >
                        {d.paid ? 'مدفوع' : 'دفع'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDue(d.id)}
                        className="px-3 py-2 rounded-[8px] bg-[#fee2e2] text-[#dc2626] font-bold text-xs cursor-pointer hover:bg-rose-200 transition-colors"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <p className="text-sm font-bold text-slate-900 dark:text-white pt-1 m-0">
              الباقي: <span id="dueRemaining" className="text-[#dc2626] tabular-nums">{formatAmount(summary.dueRemaining)}</span> {unitLabel}
            </p>
          </div>
        )}

        {/* Tab Expenses */}
        {activeTab === 'expenses' && (
          <div id="tab-expenses" className="bg-white dark:bg-slate-900 rounded-[14px] p-3.5 shadow-sm space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">
              المصاريف اليومية - أنا اللي كنتحكم
            </h3>

            <form onSubmit={handleAddExpense} className="space-y-2">
              <input
                id="expName"
                type="text"
                value={expName}
                onChange={(e) => setExpName(e.target.value)}
                placeholder="شنو شريتي؟"
                required
                className="w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
              />
              <input
                id="expAmount"
                type="number"
                step="any"
                min="0.01"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="المبلغ"
                required
                className="w-full p-2.5 border border-[#cbd5e1] dark:border-slate-700 rounded-[10px] text-[15px] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-[#1e293b]"
              />
              <button
                type="submit"
                className="w-full p-3 rounded-[10px] bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-base cursor-pointer transition-colors"
              >
                + زيد مصروف
              </button>
            </form>

            <div id="expList" className="space-y-2 pt-1">
              {sortedExpenses.length === 0 ? (
                <EmptyStateCard
                  icon={Receipt}
                  title="لا توجد مصاريف مسجلة بعد"
                  description="أضف مصاريف المحل اليومية أعلاه لاحتساب صافي الربح بدقة."
                  tone="slate"
                />
              ) : (
                sortedExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex justify-between items-center gap-2 bg-[#f8fafc] dark:bg-slate-800 p-3 rounded-[10px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-sm text-slate-900 dark:text-white">
                          {exp.name}
                        </strong>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#fef3c7] text-amber-900 font-bold">
                          {formatAmount(exp.amount)} {unitLabel}
                        </span>
                      </div>
                      <small className="text-xs text-[#64748b] dark:text-slate-400 block mt-0.5">
                        {exp.date}
                      </small>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteExpense(exp.id)}
                      className="px-3 py-2 rounded-[8px] bg-[#fee2e2] text-[#dc2626] font-bold text-xs cursor-pointer hover:bg-rose-200 transition-colors shrink-0"
                    >
                      حذف
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
