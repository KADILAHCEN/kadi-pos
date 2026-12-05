import { CpuQuarterRecord, Expense, Order, SupplierInvoice } from '../types';
import { saveOrShareFileToDevice } from './fileExport';
import { extractInvoiceLocalDateYMD } from './posLedgerMath';

export const FEC_CSV_HEADER =
  'JournalCode;EcritureNum;EcritureDate;CompteNum;CompteLib;PieceRef;PieceDate;EcritureLib;Debit;Credit';

export const FEC_EXPORT_FILENAME = 'FEC_2026.csv';

export interface FecEntryRow {
  journalCode: string;
  ecritureNum: string;
  ecritureDate: string; // YYYY-MM-DD
  compteNum: string;
  compteLib: string;
  pieceRef: string;
  pieceDate: string; // YYYY-MM-DD
  ecritureLib: string;
  debit: string; // 0.00
  credit: string; // 0.00
}

export interface BuildFecCsvResult {
  hasSales: boolean;
  csvContent: string;
  rows: FecEntryRow[];
  salesCount: number;
  expensesCount: number;
  invoicesCount: number;
  cpuCount: number;
  totalDebit: number;
  totalCredit: number;
}

function sanitizeFecField(value: unknown): string {
  return String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/;/g, ' - ')
    .trim();
}

function normalizeFecDateYMD(rawDate?: unknown): string {
  if (typeof rawDate === 'string') {
    const trimmed = rawDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    if (trimmed) {
      return extractInvoiceLocalDateYMD(trimmed);
    }
  }
  return extractInvoiceLocalDateYMD(new Date().toISOString());
}

function formatFecAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return safe.toFixed(2);
}

function safeParseLocalStorageArray(key: string): Array<Record<string, unknown>> {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      : [];
  } catch {
    return [];
  }
}

function toFiniteAmount(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const cleaned = val.replace(',', '.').trim();
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

interface NormalizedSaleInput {
  key: string;
  ref: string;
  date: string;
  amount: number;
  label: string;
}

interface NormalizedExpenseInput {
  key: string;
  ref: string;
  date: string;
  amount: number;
  label: string;
}

export function buildFecCsvData(params: {
  orders?: Order[];
  expenses?: Expense[];
  supplierInvoices?: SupplierInvoice[];
  cpuRecords?: CpuQuarterRecord[];
  includeLocalStorageFallback?: boolean;
}): BuildFecCsvResult {
  const {
    orders = [],
    expenses = [],
    supplierInvoices = [],
    cpuRecords = [],
    includeLocalStorageFallback = true
  } = params;

  const lsVentes = includeLocalStorageFallback ? safeParseLocalStorageArray('ventes') : [];
  const lsOrders = includeLocalStorageFallback ? safeParseLocalStorageArray('kadi_pos_orders') : [];
  const lsDepenses = includeLocalStorageFallback ? safeParseLocalStorageArray('depenses') : [];
  const lsExpenses = includeLocalStorageFallback ? safeParseLocalStorageArray('kadi_pos_expenses_v1') : [];
  const lsInvoices = includeLocalStorageFallback
    ? safeParseLocalStorageArray('kadi_pos_supplier_invoices_v1')
    : [];
  const lsCpuRecords = includeLocalStorageFallback
    ? safeParseLocalStorageArray('kadi_pos_cpu_records_v1')
    : [];

  // 1. Collect & deduplicate Sales (app orders + localStorage['ventes'])
  const salesMap = new Map<string, NormalizedSaleInput>();

  const registerOrderLike = (raw: Record<string, unknown>, idx: number, sourcePrefix: string) => {
    const status = typeof raw.status === 'string' ? raw.status : 'completed';
    if (status === 'refunded') return;

    const rawAmount =
      raw.grandTotal !== undefined
        ? toFiniteAmount(raw.grandTotal) - Math.max(0, toFiniteAmount(raw.refundedAmount))
        : toFiniteAmount(raw.total ?? raw.montant ?? raw.amount);

    const amount = Number(rawAmount.toFixed(2));
    if (!Number.isFinite(amount) || amount <= 0) return;

    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
    const orderNumber =
      typeof raw.orderNumber === 'string' && raw.orderNumber.trim()
        ? raw.orderNumber.trim()
        : typeof raw.numero === 'string' && raw.numero.trim()
        ? raw.numero.trim()
        : typeof raw.ref === 'string' && raw.ref.trim()
        ? raw.ref.trim()
        : id || `${sourcePrefix}-${idx + 1}`;
    const dedupKey = id || orderNumber;
    if (salesMap.has(dedupKey)) return;

    const date = normalizeFecDateYMD(raw.date ?? raw.createdAt ?? raw.timestamp);
    salesMap.set(dedupKey, {
      key: dedupKey,
      ref: orderNumber,
      date,
      amount,
      label: `Vente ${orderNumber}`
    });
  };

  orders.forEach((ord, idx) =>
    registerOrderLike(ord as unknown as Record<string, unknown>, idx, 'VNT')
  );
  lsOrders.forEach((ord, idx) => registerOrderLike(ord, idx, 'VNT'));
  lsVentes.forEach((v, idx) => registerOrderLike(v, idx, 'VNT-LS'));

  const normalizedSales = Array.from(salesMap.values());
  if (normalizedSales.length === 0) {
    return {
      hasSales: false,
      csvContent: '',
      rows: [],
      salesCount: 0,
      expensesCount: 0,
      invoicesCount: 0,
      cpuCount: 0,
      totalDebit: 0,
      totalCredit: 0
    };
  }

  // 2. Collect & deduplicate Expenses (app expenses + localStorage['depenses'])
  const expensesMap = new Map<string, NormalizedExpenseInput>();
  const registerExpenseLike = (raw: Record<string, unknown>, idx: number, sourcePrefix: string) => {
    const amount = Number(toFiniteAmount(raw.amount ?? raw.montant ?? raw.total).toFixed(2));
    if (!Number.isFinite(amount) || amount <= 0) return;

    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
    const name =
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim()
        : typeof raw.label === 'string' && raw.label.trim()
        ? raw.label.trim()
        : typeof raw.libelle === 'string' && raw.libelle.trim()
        ? raw.libelle.trim()
        : 'Depense';
    const date = normalizeFecDateYMD(raw.date ?? raw.createdAt);
    const dedupKey = id || `${sourcePrefix}-${date}-${name}-${amount}-${idx}`;
    if (expensesMap.has(dedupKey)) return;

    expensesMap.set(dedupKey, {
      key: dedupKey,
      ref: id || `DEP-${idx + 1}`,
      date,
      amount,
      label: `Depense ${name}`
    });
  };

  expenses.forEach((exp, idx) =>
    registerExpenseLike(exp as unknown as Record<string, unknown>, idx, 'DEP')
  );
  lsExpenses.forEach((exp, idx) => registerExpenseLike(exp, idx, 'DEP'));
  lsDepenses.forEach((exp, idx) => registerExpenseLike(exp, idx, 'DEP-LS'));

  const normalizedExpenses = Array.from(expensesMap.values());

  // 3. Collect & deduplicate Supplier Invoices
  const effectiveInvoices =
    supplierInvoices.length > 0
      ? supplierInvoices
      : (lsInvoices as unknown as SupplierInvoice[]);
  const invoicesMap = new Map<string, SupplierInvoice>();
  effectiveInvoices.forEach((inv) => {
    if (!inv || !inv.id) return;
    const amt = Number(toFiniteAmount(inv.totalAmount).toFixed(2));
    if (amt <= 0) return;
    if (!invoicesMap.has(inv.id)) invoicesMap.set(inv.id, inv);
  });
  const normalizedInvoices = Array.from(invoicesMap.values());

  // 4. Collect & deduplicate CPU / AMO / Retirement records
  const effectiveCpuRecords =
    cpuRecords.length > 0
      ? cpuRecords
      : (lsCpuRecords as unknown as CpuQuarterRecord[]);
  const cpuMap = new Map<string, CpuQuarterRecord>();
  effectiveCpuRecords.forEach((rec) => {
    if (!rec || !rec.id) return;
    if (!cpuMap.has(rec.id)) cpuMap.set(rec.id, rec);
  });
  const normalizedCpuRecords = Array.from(cpuMap.values());

  // 5. Generate double-entry FEC rows
  const rows: FecEntryRow[] = [];
  let seq = 1;
  let totalDebit = 0;
  let totalCredit = 0;

  const pushBalancedPair = (entry: {
    journalCode: string;
    date: string;
    pieceRef: string;
    ecritureLib: string;
    debitCompteNum: string;
    debitCompteLib: string;
    creditCompteNum: string;
    creditCompteLib: string;
    amount: number;
  }) => {
    const cleanAmt = Number(entry.amount.toFixed(2));
    if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) return;

    const ecritureNum = `EC-${String(seq).padStart(5, '0')}`;
    seq += 1;

    const amtStr = formatFecAmount(cleanAmt);
    const zeroStr = '0.00';
    const cleanDate = normalizeFecDateYMD(entry.date);
    const cleanRef = sanitizeFecField(entry.pieceRef) || ecritureNum;
    const cleanLib = sanitizeFecField(entry.ecritureLib) || ecritureNum;

    rows.push({
      journalCode: entry.journalCode,
      ecritureNum,
      ecritureDate: cleanDate,
      compteNum: entry.debitCompteNum,
      compteLib: sanitizeFecField(entry.debitCompteLib),
      pieceRef: cleanRef,
      pieceDate: cleanDate,
      ecritureLib: cleanLib,
      debit: amtStr,
      credit: zeroStr
    });

    rows.push({
      journalCode: entry.journalCode,
      ecritureNum,
      ecritureDate: cleanDate,
      compteNum: entry.creditCompteNum,
      compteLib: sanitizeFecField(entry.creditCompteLib),
      pieceRef: cleanRef,
      pieceDate: cleanDate,
      ecritureLib: cleanLib,
      debit: zeroStr,
      credit: amtStr
    });

    totalDebit = Number((totalDebit + cleanAmt).toFixed(2));
    totalCredit = Number((totalCredit + cleanAmt).toFixed(2));
  };

  // Sales: Debit 4111 Clients / Credit 7111 Ventes
  for (const sale of normalizedSales) {
    pushBalancedPair({
      journalCode: 'VE',
      date: sale.date,
      pieceRef: sale.ref,
      ecritureLib: sale.label,
      debitCompteNum: '4111',
      debitCompteLib: 'Clients',
      creditCompteNum: '7111',
      creditCompteLib: 'Ventes',
      amount: sale.amount
    });
  }

  // Expenses: Debit 6171 Charges / Credit 5300 Caisse
  for (const exp of normalizedExpenses) {
    pushBalancedPair({
      journalCode: 'CA',
      date: exp.date,
      pieceRef: exp.ref,
      ecritureLib: exp.label,
      debitCompteNum: '6171',
      debitCompteLib: 'Charges',
      creditCompteNum: '5300',
      creditCompteLib: 'Caisse',
      amount: exp.amount
    });
  }

  // Supplier Invoices: Debit 6111 Achats / Credit 4411 Fournisseurs
  for (const inv of normalizedInvoices) {
    const invRef = inv.invoiceNumber || inv.id;
    pushBalancedPair({
      journalCode: 'AC',
      date: normalizeFecDateYMD(inv.date),
      pieceRef: invRef,
      ecritureLib: `Facture ${inv.supplierName || invRef}`,
      debitCompteNum: '6111',
      debitCompteLib: 'Achats',
      creditCompteNum: '4411',
      creditCompteLib: 'Fournisseurs',
      amount: toFiniteAmount(inv.totalAmount)
    });
  }

  // CPU / AMO / Retirement
  for (const rec of normalizedCpuRecords) {
    const recDate = normalizeFecDateYMD(rec.paidAt || rec.dueDate);
    const cpuAmt = toFiniteAmount(rec.calculatedTax);
    const amoAmt = toFiniteAmount(rec.quarterlyAmo);
    const retAmt = rec.retirementEnabled ? toFiniteAmount(rec.quarterlyRetirement) : 0;

    if (cpuAmt > 0) {
      pushBalancedPair({
        journalCode: 'OD',
        date: recDate,
        pieceRef: rec.id,
        ecritureLib: `CPU ${rec.id}`,
        debitCompteNum: '6171',
        debitCompteLib: 'Charges CPU',
        creditCompteNum: '4461',
        creditCompteLib: 'Etat CPU',
        amount: cpuAmt
      });
    }

    if (amoAmt > 0) {
      pushBalancedPair({
        journalCode: 'OD',
        date: recDate,
        pieceRef: rec.id,
        ecritureLib: `AMO ${rec.id}`,
        debitCompteNum: '6174',
        debitCompteLib: 'Charges AMO',
        creditCompteNum: '4462',
        creditCompteLib: 'CNSS AMO',
        amount: amoAmt
      });
    }

    if (retAmt > 0) {
      pushBalancedPair({
        journalCode: 'OD',
        date: recDate,
        pieceRef: rec.id,
        ecritureLib: `Retraite ${rec.id}`,
        debitCompteNum: '6175',
        debitCompteLib: 'Charges Retraite',
        creditCompteNum: '4463',
        creditCompteLib: 'CNSS Retraite',
        amount: retAmt
      });
    }
  }

  const lines = [
    FEC_CSV_HEADER,
    ...rows.map((r) =>
      [
        r.journalCode,
        r.ecritureNum,
        r.ecritureDate,
        r.compteNum,
        r.compteLib,
        r.pieceRef,
        r.pieceDate,
        r.ecritureLib,
        r.debit,
        r.credit
      ].join(';')
    )
  ];

  return {
    hasSales: true,
    csvContent: lines.join('\r\n'),
    rows,
    salesCount: normalizedSales.length,
    expensesCount: normalizedExpenses.length,
    invoicesCount: normalizedInvoices.length,
    cpuCount: normalizedCpuRecords.length,
    totalDebit,
    totalCredit
  };
}

export async function exportFecCsvFile(params: {
  orders?: Order[];
  expenses?: Expense[];
  supplierInvoices?: SupplierInvoice[];
  cpuRecords?: CpuQuarterRecord[];
}): Promise<{ exported: boolean; filename: string; result: BuildFecCsvResult }> {
  const result = buildFecCsvData(params);
  if (!result.hasSales) {
    return {
      exported: false,
      filename: FEC_EXPORT_FILENAME,
      result
    };
  }

  await saveOrShareFileToDevice({
    content: result.csvContent,
    filename: FEC_EXPORT_FILENAME,
    mimeType: 'text/csv;charset=utf-8;',
    title: FEC_EXPORT_FILENAME
  });

  return {
    exported: true,
    filename: FEC_EXPORT_FILENAME,
    result
  };
}
