import React, { useMemo, useRef, useState } from 'react';
import { Customer, Product, UnitType } from '../../types';
import {
  IMPORTED_UNIT_OPTIONS,
  ImportedInvoiceLine,
  ImportedInvoiceUnit,
  ParsedInvoiceImportResult,
  detectPersonNameInItem,
  findMatchingCatalogProduct,
  getImportedUnitMeta,
  isEmptyOrPlaceholderItemName,
  mergeImportedInvoiceLines,
  normalizeImportedUnit,
  parsePastedInvoiceText
} from '../../utils/invoiceImportParser';
import { runTesseractInvoiceOcr } from '../../utils/offlineInvoiceOcr';
import { parseMoroccanNumber, sanitizeDecimalInput } from '../../utils/priceAlerts';
import { playSound } from '../../utils/audio';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  FileUp,
  Loader2,
  Plus,
  Trash2,
  Upload,
  User,
  X
} from 'lucide-react';

interface InvoiceImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  customers: Customer[];
  knownSupplierNames: string[];
  currencySymbol: string;
  enableSoundEffects?: boolean;
  onConfirmImport: (payload: {
    partyName: string;
    partyPhone?: string;
    invoiceDate?: string;
    items: ImportedInvoiceLine[];
  }) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المختار'));
    reader.readAsDataURL(file);
  });
}

function makeEditLineId(): string {
  return `imp-edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export const InvoiceImportModal: React.FC<InvoiceImportModalProps> = ({
  isOpen,
  onClose,
  products,
  customers,
  knownSupplierNames,
  currencySymbol,
  enableSoundEffects,
  onConfirmImport
}) => {
  const [step, setStep] = useState<'input' | 'preview'>('input');
  const [inputMode, setInputMode] = useState<'text' | 'file'>('text');
  const [pastedText, setPastedText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parseStatus, setParseStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Preview editable state
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [lines, setLines] = useState<ImportedInvoiceLine[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [sourceLabel, setSourceLabel] = useState<'ai' | 'local'>('local');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const knownCustomerNames = useMemo(
    () => customers.map((c) => c.name).filter(Boolean),
    [customers]
  );
  const catalogProductNames = useMemo(
    () => products.map((p) => p.name).filter(Boolean),
    [products]
  );

  // Live per-line validation against person/customer/supplier names & empty placeholders
  const lineValidationMap = useMemo(() => {
    const map = new Map<string, { error?: string; matched?: Product }>();
    for (const line of lines) {
      const trimmed = line.name.trim();
      if (!trimmed) {
        map.set(line.id, { error: 'أدخل اسم السلعة أو احذف السطر' });
        continue;
      }
      if (isEmptyOrPlaceholderItemName(trimmed)) {
        map.set(line.id, { error: 'لا يمكن حفظ اسم عام مثل "سلعة جديدة" — أدخل اسم السلعة الحقيقي' });
        continue;
      }
      const matched = findMatchingCatalogProduct(trimmed, products);
      if (matched) {
        map.set(line.id, { matched });
        continue;
      }
      const personCheck = detectPersonNameInItem(trimmed, {
        partyName,
        knownCustomerNames,
        knownSupplierNames,
        catalogProductNames
      });
      if (personCheck.isPerson) {
        map.set(line.id, { error: personCheck.reason || 'هذا الاسم يبدو كاسم شخص / زبون / مورد' });
        continue;
      }
      map.set(line.id, {});
    }
    return map;
  }, [lines, partyName, products, knownCustomerNames, knownSupplierNames, catalogProductNames]);

  const blockingValidationError = useMemo(() => {
    if (lines.length === 0) return 'لا توجد أي سلع صالحة في المعاينة.';
    for (const line of lines) {
      const v = lineValidationMap.get(line.id);
      if (v?.error) return v.error;
    }
    return null;
  }, [lines, lineValidationMap]);

  const previewGrandTotal = useMemo(
    () => Number(lines.reduce((s, it) => s + it.quantity * it.unitPrice, 0).toFixed(2)),
    [lines]
  );

  if (!isOpen) return null;

  const resetAndClose = () => {
    setStep('input');
    setPastedText('');
    setSelectedFile(null);
    setErrorMsg(null);
    setParseStatus(null);
    setPartyName('');
    setPartyPhone('');
    setInvoiceDate('');
    setLines([]);
    setWarnings([]);
    onClose();
  };

  const applyParsedResult = (result: ParsedInvoiceImportResult) => {
    const nextWarnings = [...result.warnings];
    let resolvedParty = result.partyName.trim();

    // Double-guard: remove any person/customer/supplier name or empty placeholder from items
    const safeItems: ImportedInvoiceLine[] = [];
    for (const item of result.items) {
      if (isEmptyOrPlaceholderItemName(item.name)) {
        continue;
      }
      const check = detectPersonNameInItem(item.name, {
        partyName: resolvedParty,
        knownCustomerNames,
        knownSupplierNames,
        catalogProductNames
      });
      if (check.isPerson) {
        if (!resolvedParty && item.name.trim().length >= 2) {
          resolvedParty = item.name.trim();
        }
        nextWarnings.push(
          `تم فصل "${item.name.trim()}" من قائمة السلع لأنه يبدو كاسم شخص / زبون / مورد.`
        );
        continue;
      }
      const matched = findMatchingCatalogProduct(item.name, products);
      safeItems.push({
        ...item,
        name: matched ? matched.name : item.name.trim(),
        unitPrice:
          item.unitPrice > 0
            ? item.unitPrice
            : matched
            ? Number(matched.price.toFixed(2))
            : 0,
        total: Number(
          (
            item.quantity *
            (item.unitPrice > 0 ? item.unitPrice : matched ? matched.price : 0)
          ).toFixed(2)
        )
      });
    }

    const merged = mergeImportedInvoiceLines(safeItems);
    setPartyName(resolvedParty);
    setPartyPhone(result.partyPhone || '');
    setInvoiceDate(result.invoiceDate || '');
    setLines(merged);
    setWarnings(nextWarnings);
    setSourceLabel(result.source);
    setStep('preview');

    if (merged.length === 0) {
      setErrorMsg('لم يتم العثور على سلع واضحة — يمكنك إضافة الأسطر يدوياً أدناه.');
    } else if (enableSoundEffects) {
      playSound('success');
    }
  };

  const handlePasteFromClipboard = async () => {
    setErrorMsg(null);
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        setPastedText(clip);
        if (enableSoundEffects) playSound('beep');
      } else {
        setErrorMsg('الحافظة فارغة — انسخ نص الفاتورة أولاً ثم اضغط لصق.');
      }
    } catch {
      setErrorMsg('المتصفح منع القراءة التلقائية — اضغط مطولاً داخل المربع ثم اختر "لصق".');
    }
  };

  const handleParseClick = async () => {
    setErrorMsg(null);
    setParseStatus(null);

    if (inputMode === 'text' && !pastedText.trim()) {
      setErrorMsg('ألصق نص الفاتورة أولاً أو اختر رفع صورة / PDF.');
      return;
    }
    if (inputMode === 'file' && !selectedFile) {
      setErrorMsg('اختر صورة أو ملف PDF للفاتورة أولاً.');
      return;
    }

    setIsParsing(true);
    try {
      const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;

      if (inputMode === 'text') {
        setParseStatus('جاري تحليل الفاتورة وفصل اسم الزبون/المورد عن السلع...');

        if (onlineNow) {
          try {
            const resp = await fetch('/api/ai/parse-invoice', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                rawText: pastedText.trim(),
                knownCustomerNames,
                knownSupplierNames
              })
            });
            if (resp.ok) {
              const data = (await resp.json()) as {
                partyName?: string;
                partyPhone?: string;
                invoiceNumber?: string;
                invoiceDate?: string;
                detectedTotal?: number;
                items?: Array<{
                  name: string;
                  quantity: number;
                  unit: string;
                  unitPrice: number;
                  total?: number;
                }>;
              };
              const mappedLines: ImportedInvoiceLine[] = (data.items || []).map((it, idx) => {
                const unit = normalizeImportedUnit(it.unit);
                const meta = getImportedUnitMeta(unit);
                const qty = Math.max(0.01, Number(it.quantity) || 1);
                const price = Math.max(0, Number(it.unitPrice) || 0);
                return {
                  id: `ai-${Date.now()}-${idx}`,
                  name: String(it.name || '').trim(),
                  quantity: Number(qty.toFixed(3)),
                  unit,
                  unitType: meta.posUnitType,
                  unitLabel: meta.shortLabel,
                  unitPrice: Number(price.toFixed(2)),
                  total: Number((qty * price).toFixed(2))
                };
              });
              applyParsedResult({
                partyName: String(data.partyName || '').trim(),
                partyPhone: data.partyPhone,
                invoiceNumber: data.invoiceNumber,
                invoiceDate: data.invoiceDate,
                detectedTotal: data.detectedTotal,
                items: mappedLines,
                warnings: [],
                source: 'ai'
              });
              return;
            }
          } catch {
            // Fall through smoothly to deterministic local parser
          }
        }

        const localRes = parsePastedInvoiceText(pastedText, {
          knownCustomerNames,
          knownSupplierNames,
          catalogProductNames
        });
        applyParsedResult(localRes);
        return;
      }

      // File mode (Image or PDF)
      const file = selectedFile!;
      setParseStatus('جاري قراءة الملف واستخراج المعطيات...');
      const dataUrl = await readFileAsDataUrl(file);
      const mimeType = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

      if (onlineNow) {
        try {
          const resp = await fetch('/api/ai/parse-invoice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileBase64: dataUrl,
              mimeType,
              knownCustomerNames,
              knownSupplierNames
            })
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              partyName?: string;
              partyPhone?: string;
              invoiceNumber?: string;
              invoiceDate?: string;
              detectedTotal?: number;
              items?: Array<{
                name: string;
                quantity: number;
                unit: string;
                unitPrice: number;
                total?: number;
              }>;
            };
            const mappedLines: ImportedInvoiceLine[] = (data.items || []).map((it, idx) => {
              const unit = normalizeImportedUnit(it.unit);
              const meta = getImportedUnitMeta(unit);
              const qty = Math.max(0.01, Number(it.quantity) || 1);
              const price = Math.max(0, Number(it.unitPrice) || 0);
              return {
                id: `ai-file-${Date.now()}-${idx}`,
                name: String(it.name || '').trim(),
                quantity: Number(qty.toFixed(3)),
                unit,
                unitType: meta.posUnitType,
                unitLabel: meta.shortLabel,
                unitPrice: Number(price.toFixed(2)),
                total: Number((qty * price).toFixed(2))
              };
            });
            applyParsedResult({
              partyName: String(data.partyName || '').trim(),
              partyPhone: data.partyPhone,
              invoiceNumber: data.invoiceNumber,
              invoiceDate: data.invoiceDate,
              detectedTotal: data.detectedTotal,
              items: mappedLines,
              warnings: [],
              source: 'ai'
            });
            return;
          }
        } catch {
          // If PDF fails without server AI, report clearly; for images fallback to local OCR
        }
      }

      if (mimeType === 'application/pdf') {
        setErrorMsg('تعذرت قراءة ملف PDF تلقائياً الآن — تأكد من الاتصال أو انسخ نص الفاتورة.');
        return;
      }

      setParseStatus('جاري القراءة المحلية للصورة...');
      const ocrRes = await runTesseractInvoiceOcr(dataUrl);
      const localRes = parsePastedInvoiceText(ocrRes.rawText || '', {
        knownCustomerNames,
        knownSupplierNames,
        catalogProductNames
      });
      if (!localRes.partyName && ocrRes.supplierHint) {
        localRes.partyName = ocrRes.supplierHint;
      }
      if (!localRes.invoiceDate && ocrRes.invoiceDate) {
        localRes.invoiceDate = ocrRes.invoiceDate;
      }
      applyParsedResult(localRes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحليل الفاتورة، حاول مرة أخرى.');
      if (enableSoundEffects) playSound('error');
    } finally {
      setIsParsing(false);
      setParseStatus(null);
    }
  };

  const handleUpdateLine = (id: string, patch: Partial<ImportedInvoiceLine>) => {
    setLines((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const nextUnit: ImportedInvoiceUnit = patch.unit ?? it.unit;
        const meta = getImportedUnitMeta(nextUnit);
        const nextQty = patch.quantity !== undefined ? Math.max(0, patch.quantity) : it.quantity;
        const nextPrice = patch.unitPrice !== undefined ? Math.max(0, patch.unitPrice) : it.unitPrice;
        return {
          ...it,
          ...patch,
          unit: nextUnit,
          unitType: meta.posUnitType as UnitType,
          unitLabel: meta.shortLabel,
          quantity: nextQty,
          unitPrice: nextPrice,
          total: Number((nextQty * nextPrice).toFixed(2))
        };
      })
    );
  };

  const handleAddEmptyLine = () => {
    const meta = getImportedUnitMeta('pcs');
    setLines((prev) => [
      ...prev,
      {
        id: makeEditLineId(),
        name: '',
        quantity: 1,
        unit: 'pcs',
        unitType: meta.posUnitType,
        unitLabel: meta.shortLabel,
        unitPrice: 0,
        total: 0
      }
    ]);
  };

  const handleConfirm = () => {
    setErrorMsg(null);
    if (blockingValidationError) {
      setErrorMsg(blockingValidationError);
      if (enableSoundEffects) playSound('error');
      return;
    }

    const cleanItems = lines
      .map((it) => ({
        ...it,
        name: it.name.trim(),
        quantity: Math.max(0.01, Number(it.quantity) || 1),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
        total: Number(((Math.max(0.01, Number(it.quantity) || 1)) * Math.max(0, Number(it.unitPrice) || 0)).toFixed(2))
      }))
      .filter((it) => !isEmptyOrPlaceholderItemName(it.name));

    if (cleanItems.length === 0) {
      setErrorMsg('لا توجد أي سلع صالحة لإدخالها للفاتورة.');
      return;
    }

    onConfirmImport({
      partyName: partyName.trim(),
      partyPhone: partyPhone.trim() || undefined,
      invoiceDate: invoiceDate.trim() || undefined,
      items: cleanItems
    });
    resetAndClose();
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/85"
      onClick={resetAndClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[95dvh] sm:max-h-[90dvh] bg-slate-900 text-slate-100 rounded-t-2xl sm:rounded-2xl border border-slate-800 shadow-lg flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <ClipboardPaste className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-white truncate">
                نسخ / استيراد الفاتورة
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {step === 'input'
                  ? 'ألصق نص الفاتورة أو ارفع صورة / PDF — يفصل الزبون/المورد عن السلع تلقائياً'
                  : 'معاينة الفاتورة قبل الحفظ — يمكنك تعديل أي سطر'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 'input' ? (
            <>
              {/* Mode Selector */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('text');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-2 transition-colors ${
                    inputMode === 'text'
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>لصق نص الفاتورة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('file');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-2 transition-colors ${
                    inputMode === 'file'
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FileUp className="w-4 h-4 shrink-0" />
                  <span>رفع صورة / PDF</span>
                </button>
              </div>

              {inputMode === 'text' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-300">
                      نص الفاتورة (عربي / فرنسي / مخلط)
                    </label>
                    <button
                      type="button"
                      onClick={handlePasteFromClipboard}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-400 text-[11px] font-bold flex items-center gap-1.5"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      <span>لصق من الحافظة</span>
                    </button>
                  </div>
                  <textarea
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    rows={8}
                    dir="auto"
                    placeholder={`مثال:\nالزبون: أحمد التازي\n0612345678\nسكر كاليتا 2 كيس x 85\nحليب سنطرال 12 pcs x 4.50\nزيت لوسيور 1 كرتون x 210`}
                    className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 resize-y leading-relaxed"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setSelectedFile(f);
                      setErrorMsg(null);
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[140px] p-5 rounded-xl border-2 border-dashed border-slate-700 hover:border-emerald-500 bg-slate-950 flex flex-col items-center justify-center gap-2 text-center transition-colors"
                  >
                    <Upload className="w-7 h-7 text-emerald-400" />
                    <div className="text-xs sm:text-sm font-black text-white">
                      {selectedFile ? selectedFile.name : 'اضغط لاختيار صورة الفاتورة أو ملف PDF'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {selectedFile
                        ? `${(selectedFile.size / 1024).toFixed(0)} KB — اضغط لتغيير الملف`
                        : 'يدعم الكاميرا، معرض الهاتف، JPG / PNG / PDF'}
                    </div>
                  </button>
                </div>
              )}

              {parseStatus && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-emerald-400 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>{parseStatus}</span>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Step 2: Preview & Inline Edit */}
              {warnings.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/35 text-amber-200 text-[11px] space-y-1">
                  <div className="font-black flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>تنبيهات الفصل التلقائي:</span>
                  </div>
                  {warnings.map((w, idx) => (
                    <div key={idx}>• {w}</div>
                  ))}
                </div>
              )}

              {/* Separated Party Header Card */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-200 flex items-center gap-1.5">
                    <User className="w-4 h-4 text-emerald-400" />
                    <span>الزبون / المورد (مفصول عن السلع)</span>
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {sourceLabel === 'ai' ? 'تحليل ذكي' : 'تحليل مباشر'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={partyName}
                    onChange={(e) => setPartyName(e.target.value)}
                    placeholder="اسم الزبون / المورد (اختياري)"
                    className="sm:col-span-2 px-3 py-2 text-xs font-bold bg-slate-900 border border-slate-700 rounded-lg text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    value={partyPhone}
                    onChange={(e) => setPartyPhone(e.target.value)}
                    placeholder="الهاتف"
                    className="px-3 py-2 text-xs font-mono bg-slate-900 border border-slate-700 rounded-lg text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              {/* Editable Lines Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-200">
                    السلع المستخرجة ({lines.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddEmptyLine}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-400 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ إضافة سطر</span>
                  </button>
                </div>

                {lines.length === 0 ? (
                  <div className="p-5 text-center rounded-xl border border-dashed border-slate-700 text-xs text-slate-400">
                    لا توجد أسطر — اضغط "+ إضافة سطر" أو ارجع لتعديل النص.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {lines.map((line, idx) => {
                      const val = lineValidationMap.get(line.id);
                      const hasError = Boolean(val?.error);
                      const isExisting = Boolean(val?.matched);
                      return (
                        <div
                          key={line.id}
                          className={`p-3 rounded-xl border space-y-2 ${
                            hasError
                              ? 'bg-rose-950/30 border-rose-500/60'
                              : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono text-slate-500 w-5 shrink-0 text-center">
                              {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={line.name}
                              onChange={(e) => handleUpdateLine(line.id, { name: e.target.value })}
                              placeholder="اسم السلعة"
                              dir="auto"
                              className={`flex-1 min-w-0 px-2.5 py-2 text-xs font-bold rounded-lg bg-slate-900 border text-white focus:outline-hidden focus:ring-2 ${
                                hasError
                                  ? 'border-rose-500 focus:ring-rose-500'
                                  : 'border-slate-700 focus:ring-emerald-500'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                              className="p-2 rounded-lg text-rose-400 hover:bg-rose-950/60 shrink-0"
                              aria-label="حذف السطر"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-12 gap-2 items-end">
                            <div className="col-span-3">
                              <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                                الكمية
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={line.quantity === 0 ? '' : String(line.quantity)}
                                onChange={(e) => {
                                  const cleaned = sanitizeDecimalInput(e.target.value);
                                  const num = parseMoroccanNumber(cleaned);
                                  handleUpdateLine(line.id, {
                                    quantity: Number.isFinite(num) && num >= 0 ? num : 0
                                  });
                                }}
                                className="w-full px-2 py-1.5 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-lg text-white tabular-nums"
                              />
                            </div>
                            <div className="col-span-3">
                              <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                                الوحدة
                              </label>
                              <select
                                value={line.unit}
                                onChange={(e) =>
                                  handleUpdateLine(line.id, {
                                    unit: e.target.value as ImportedInvoiceUnit
                                  })
                                }
                                className="w-full px-1.5 py-1.5 text-xs font-bold bg-slate-900 border border-slate-700 rounded-lg text-white"
                              >
                                {IMPORTED_UNIT_OPTIONS.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.labelAr}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="col-span-3">
                              <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                                ثمن الوحدة
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={line.unitPrice === 0 ? '' : String(line.unitPrice)}
                                onChange={(e) => {
                                  const cleaned = sanitizeDecimalInput(e.target.value);
                                  const num = parseMoroccanNumber(cleaned);
                                  handleUpdateLine(line.id, {
                                    unitPrice: Number.isFinite(num) && num >= 0 ? num : 0
                                  });
                                }}
                                placeholder="0.00"
                                className="w-full px-2 py-1.5 text-xs font-mono font-bold bg-slate-900 border border-slate-700 rounded-lg text-white tabular-nums"
                              />
                            </div>
                            <div className="col-span-3 text-end">
                              <div className="text-[10px] font-bold text-slate-400 mb-0.5">
                                المجموع
                              </div>
                              <div className="py-1.5 text-xs font-mono font-black text-emerald-400 tabular-nums truncate">
                                {(line.quantity * line.unitPrice).toFixed(2)} {currencySymbol}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            {hasError ? (
                              <span className="text-rose-300 font-bold flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>{val?.error}</span>
                              </span>
                            ) : isExisting ? (
                              <span className="text-emerald-400 font-bold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>موجودة بالمخزون</span>
                              </span>
                            ) : (
                              <span className="text-amber-300 font-bold">
                                ستُنشأ تلقائياً باسم: "{line.name.trim()}"
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Preview Total Bar */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">المجموع المحسوب تلقائياً</span>
                <span className="text-base font-black font-mono text-emerald-400 tabular-nums">
                  {previewGrandTotal.toFixed(2)} {currencySymbol}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-800 bg-slate-900 flex items-center justify-between gap-2 shrink-0">
          {step === 'input' ? (
            <>
              <button
                type="button"
                onClick={resetAndClose}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isParsing}
                onClick={() => void handleParseClick()}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-black flex items-center gap-2"
              >
                {isParsing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                <span>{isParsing ? 'جاري القراءة...' : 'قراءة ومعاينة الفاتورة'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep('input');
                  setErrorMsg(null);
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800 flex items-center gap-1.5"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>رجوع</span>
              </button>
              <button
                type="button"
                disabled={Boolean(blockingValidationError)}
                onClick={handleConfirm}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs sm:text-sm font-black flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>تأكيد وإدخال للفاتورة</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
