import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ClipboardPaste,
  CloudUpload,
  Code2,
  Contrast,
  Copy,
  FileSpreadsheet,
  FileText,
  Loader2,
  PackageCheck,
  PackagePlus,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  ScanBarcode,
  SlidersHorizontal,
  Trash2,
  Truck,
  Upload,
  User,
  WifiOff,
  X
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import {
  Customer,
  GeminiSmartInvoiceResult,
  Invoice,
  InvoiceLine,
  Product,
  SmartInvoiceUnit
} from '../../types';
import {
  SMART_INVOICE_UNITS,
  buildNormalizedInvoiceRecord,
  loadNormalizedInvoicesFromStorage,
  matchExistingCustomer,
  matchExistingSupplier,
  normalizeBarcodeKey,
  normalizeSmartUnit,
  resolveInvoiceProductMatch,
  sanitizeGeminiSmartInvoiceResult,
  saveNormalizedInvoiceToStorage,
  smartUnitToPosUnitType,
  validateSmartInvoiceLine
} from '../../utils/invoiceDataModel';
import { parsePastedInvoiceText } from '../../utils/invoiceImportParser';
import { SAFE_RASTER_IMAGE_ACCEPT } from '../../utils/imageUtils';
import {
  enhanceInvoiceImage,
  type EnhancedInvoiceImageResult,
  type InvoiceEnhanceMode
} from '../../utils/invoiceImageEnhance';
import {
  callScanInvoiceEdgeFunction,
  formatUnsyncedInvoicesBadge,
  getPendingScannedInvoicesCount,
  OFFLINE_SAVED_SUCCESS_MESSAGE,
  PENDING_SCANNED_INVOICES_CHANGED_EVENT,
  PENDING_SCANNED_INVOICES_KEY,
  saveScannedInvoiceWithOfflineSupport,
  syncPendingScannedInvoices,
  uploadInvoiceImageToCloudinary
} from '../../utils/scanInvoiceService';
import { getLocalTodayYMD } from '../../utils/expenses';
import { playSound } from '../../utils/audio';
import { EmptyStateCard, StickyPageHeader, useScrollRestore } from '../ui/UnifiedLayout';
import { getSavedViewState, setSavedViewState } from '../../utils/viewStateMemory';

type InputSourceTab = 'file' | 'text';
type SmartInvoicePage = 'import' | 'history';

interface EditableSmartLine {
  id: string;
  barcode: string;
  productName: string;
  qty: number;
  unit: SmartInvoiceUnit;
  price: number;
  /** User confirmed to rename the existing matched product's saved name to the invoice name (default false). */
  confirmRenameExisting?: boolean;
  /** User explicit decision when fuzzy match (>85%) asks "هل هذه نفس السلعة؟". */
  fuzzyDecision?: 'same' | 'create_new';
  /** Existing product ID chosen by user when fuzzyDecision === 'same'. */
  linkedProductId?: string;
}

interface SaveSummaryState {
  invoiceId: string;
  invoiceNumber: string;
  supplierName: string;
  supplierCreated: boolean;
  customerName?: string;
  customerCreated?: boolean;
  deliveryPerson?: string;
  updatedProductsCount: number;
  createdProductsCount: number;
  linesCount: number;
  total: number;
  cloudinaryUrl?: string;
  supabaseSaved: boolean;
  savedOffline?: boolean;
  statusMessage?: string;
  supabaseError?: string;
}

const makeRowId = (idx: number) =>
  `sline-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;

export const SmartInvoiceImportView: React.FC = () => {
  const {
    products,
    categories,
    suppliers,
    customers,
    currencySymbol,
    settings,
    addSupplier,
    addCustomer,
    addProduct,
    updateProduct,
    addSupplierInvoice
  } = usePos();

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const analyzeSectionRef = useRef<HTMLDivElement>(null);

  const [sourceTab, setSourceTabState] = useState<InputSourceTab>(() =>
    getSavedViewState<InputSourceTab>('smartInvoice.sourceTab', 'file')
  );
  const setSourceTab = (tab: InputSourceTab) => {
    setSourceTabState(tab);
    setSavedViewState('smartInvoice.sourceTab', tab);
  };
  const [rawText, setRawText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string>('');
  const [previewImgFailed, setPreviewImgFailed] = useState(false);
  const [enhanceMode, setEnhanceMode] = useState<InvoiceEnhanceMode>('enhanced');
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [autoDeskew, setAutoDeskew] = useState<boolean>(true);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhancedResult, setEnhancedResult] = useState<EnhancedInvoiceImageResult | null>(null);
  const [uploadedCloudinaryUrl, setUploadedCloudinaryUrl] = useState<string>('');
  const [offlineLocalImageDataUrl, setOfflineLocalImageDataUrl] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [pendingInvoicesCount, setPendingInvoicesCount] = useState<number>(() =>
    getPendingScannedInvoicesCount()
  );
  const [isSyncingPending, setIsSyncingPending] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState('');
  const [analysisError, setAnalysisError] = useState('');
  const [analysisHint, setAnalysisHint] = useState('');

  // Separated editable preview state
  const [hasPreview, setHasPreview] = useState(false);
  const [supplierName, setSupplierName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [deliveryPerson, setDeliveryPerson] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(getLocalTodayYMD());
  const [lines, setLines] = useState<EditableSmartLine[]>([]);

  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSummary, setSaveSummary] = useState<SaveSummaryState | null>(null);
  const [activePage, setActivePageState] = useState<SmartInvoicePage>(() =>
    getSavedViewState<SmartInvoicePage>('smartInvoice.activePage', 'import')
  );
  const setActivePage = (page: SmartInvoicePage) => {
    setActivePageState(page);
    setSavedViewState('smartInvoice.activePage', page);
  };
  const { ref: smartInvoiceScrollRef, onScroll: handleSmartInvoiceScroll } = useScrollRestore(
    `smart_invoice_${activePage}`
  );
  const [jsonAlertText, setJsonAlertText] = useState('');
  const [jsonAlertOpen, setJsonAlertOpen] = useState(false);
  const [jsonCopied, setJsonCopied] = useState(false);
  const [historyData, setHistoryData] = useState<{
    invoices: Invoice[];
    lines: InvoiceLine[];
  }>(() => loadNormalizedInvoicesFromStorage());

  const defaultCategoryId = categories[0]?.id || 'cat-general';
  const latestProductsRef = useRef<Product[]>(products);
  latestProductsRef.current = products;

  const runPendingInvoiceSync = async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (getPendingScannedInvoicesCount() === 0) return;

    setIsSyncingPending(true);
    try {
      const res = await syncPendingScannedInvoices({
        getLatestProducts: () => latestProductsRef.current
      });
      setPendingInvoicesCount(res.remainingCount);
      if (res.syncedCount > 0) {
        setSyncNotice(
          res.syncedCount === 1
            ? 'تمت مزامنة فاتورة معلقة واحدة مع Supabase بنجاح.'
            : `تمت مزامنة ${res.syncedCount} فواتير معلقة مع Supabase بنجاح.`
        );
      }
    } finally {
      setIsSyncingPending(false);
      setPendingInvoicesCount(getPendingScannedInvoicesCount());
    }
  };

  useEffect(() => {
    const refreshPending = () => setPendingInvoicesCount(getPendingScannedInvoicesCount());
    const handleOnline = () => {
      setIsOnline(true);
      void runPendingInvoiceSync();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncNotice('');
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === PENDING_SCANNED_INVOICES_KEY) refreshPending();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(PENDING_SCANNED_INVOICES_CHANGED_EVENT, refreshPending);
    window.addEventListener('storage', handleStorage);

    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      void runPendingInvoiceSync();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(PENDING_SCANNED_INVOICES_CHANGED_EVENT, refreshPending);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const knownSupplierNames = useMemo(
    () => suppliers.map((s) => s.name).filter(Boolean),
    [suppliers]
  );
  const knownCustomerNames = useMemo(
    () => customers.map((c) => c.name).filter(Boolean),
    [customers]
  );
  const catalogProductNames = useMemo(
    () => products.map((p) => p.name).filter(Boolean),
    [products]
  );

  const matchedSupplier = useMemo(
    () => matchExistingSupplier(supplierName, suppliers),
    [supplierName, suppliers]
  );
  const matchedCustomer = useMemo(
    () => matchExistingCustomer(customerName, customers),
    [customerName, customers]
  );

  const barcodeOccurrences = useMemo(() => {
    const counts = new Map<string, number>();
    lines.forEach((l) => {
      const key = normalizeBarcodeKey(l.barcode);
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }, [lines]);

  const lineDiagnostics = useMemo(() => {
    return lines.map((line) => {
      const validation = validateSmartInvoiceLine(
        {
          productName: line.productName,
          qty: line.qty,
          price: line.price
        },
        {
          supplierName,
          customerName,
          deliveryPerson,
          knownCustomerNames,
          knownSupplierNames,
          catalogProductNames
        }
      );

      const resolution = resolveInvoiceProductMatch(
        line.barcode,
        line.productName,
        products
      );

      const barcodeKey = normalizeBarcodeKey(line.barcode);
      const isDuplicateBarcodeInInvoice = Boolean(
        barcodeKey && (barcodeOccurrences.get(barcodeKey) || 0) > 1
      );

      // Step 1 (barcode exact) ALWAYS takes priority and overrides any old fuzzy decision
      let resolvedProduct: Product | undefined;
      let needsFuzzyDecision = false;

      if (resolution.mode === 'barcode_exact') {
        resolvedProduct = resolution.product;
      } else if (resolution.mode === 'fuzzy_suggestion') {
        if (line.fuzzyDecision === 'same') {
          resolvedProduct =
            products.find((p) => p.id === line.linkedProductId) || resolution.product;
        } else if (line.fuzzyDecision === 'create_new') {
          resolvedProduct = undefined;
        } else {
          needsFuzzyDecision = true;
        }
      }

      return {
        id: line.id,
        validation,
        resolution,
        resolvedProduct,
        needsFuzzyDecision,
        isDuplicateBarcodeInInvoice
      };
    });
  }, [
    lines,
    supplierName,
    customerName,
    deliveryPerson,
    knownCustomerNames,
    knownSupplierNames,
    catalogProductNames,
    products,
    barcodeOccurrences
  ]);

  const totalAmount = useMemo(
    () =>
      Number(
        lines
          .reduce(
            (sum, l) =>
              sum + Math.max(0, Number(l.qty) || 0) * Math.max(0, Number(l.price) || 0),
            0
          )
          .toFixed(2)
      ),
    [lines]
  );

  const invalidCount = useMemo(
    () => lineDiagnostics.filter((d) => !d.validation.isValid).length,
    [lineDiagnostics]
  );

  const pendingFuzzyCount = useMemo(
    () => lineDiagnostics.filter((d) => d.validation.isValid && d.needsFuzzyDecision).length,
    [lineDiagnostics]
  );

  const supplierMatchesDelivery = useMemo(() => {
    const s = supplierName.trim().toLowerCase();
    const d = deliveryPerson.trim().toLowerCase();
    return Boolean(s && d && s === d);
  }, [supplierName, deliveryPerson]);

  // Re-run client-side contrast / B&W / deskew / rotation enhancement whenever image or settings change
  useEffect(() => {
    if (!selectedFile) {
      setEnhancedResult(null);
      return;
    }
    const isPdf =
      selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name || '');
    if (isPdf) {
      setEnhancedResult(null);
      return;
    }

    let cancelled = false;
    setIsEnhancing(true);
    enhanceInvoiceImage(selectedFile, {
      mode: enhanceMode,
      rotationDeg,
      autoDeskew
    })
      .then((res) => {
        if (!cancelled) {
          setEnhancedResult(res);
          setPreviewImgFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setEnhancedResult(null);
        }
      })
      .finally(() => {
        if (!cancelled) setIsEnhancing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFile, enhanceMode, rotationDeg, autoDeskew]);

  const resetAll = () => {
    setHasPreview(false);
    setSupplierName('');
    setCustomerName('');
    setDeliveryPerson('');
    setInvoiceNumber('');
    setInvoiceDate(getLocalTodayYMD());
    setLines([]);
    setRawText('');
    setSelectedFile(null);
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl('');
    }
    setPreviewImgFailed(false);
    setEnhanceMode('enhanced');
    setRotationDeg(0);
    setAutoDeskew(true);
    setEnhancedResult(null);
    setUploadedCloudinaryUrl('');
    setOfflineLocalImageDataUrl('');
    setAnalysisStage('');
    setAnalysisError('');
    setAnalysisHint('');
    setSaveError('');
    setSaveSummary(null);
    setJsonAlertText('');
    setJsonAlertOpen(false);
    setJsonCopied(false);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const applyParsedResult = (parsed: GeminiSmartInvoiceResult, hint: string) => {
    setSupplierName(parsed.supplierName || '');
    setCustomerName(parsed.customerName || '');
    setDeliveryPerson(parsed.deliveryPerson || '');
    setInvoiceNumber(parsed.invoiceNumber || '');
    setInvoiceDate(parsed.date || getLocalTodayYMD());
    setLines(
      parsed.items.map((it, idx) => ({
        id: makeRowId(idx),
        barcode: it.barcode || '',
        productName: it.productName || '',
        qty: it.qty > 0 ? it.qty : 1,
        unit: normalizeSmartUnit(it.unit),
        price: Number.isFinite(it.priceWithVAT) && it.priceWithVAT >= 0 ? it.priceWithVAT : 0
      }))
    );
    setAnalysisHint(hint);
    setHasPreview(true);
    setSaveSummary(null);
    setSaveError('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    e.target.value = '';
    if (!file) {
      setAnalysisError('لم يتم اختيار أي ملف. أعد اختيار صورة الفاتورة أو ملف PDF.');
      return;
    }
    setAnalysisError('');
    setAnalysisStage('');
    setAnalysisHint('');
    setSaveError('');
    setSaveSummary(null);
    setSelectedFile(file);
    setEnhancedResult(null);
    setUploadedCloudinaryUrl('');
    setOfflineLocalImageDataUrl('');
    setRotationDeg(0);
    setPreviewImgFailed(false);

    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    const isLikelyImage =
      !isPdf &&
      (file.type.startsWith('image/') ||
        /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif|dng)$/i.test(file.name || '') ||
        !file.type);

    if (isLikelyImage) {
      try {
        setFilePreviewUrl(URL.createObjectURL(file));
      } catch {
        setFilePreviewUrl('');
      }
    } else {
      setFilePreviewUrl('');
    }

    // Bring the uploaded preview + big green "تحليل الفاتورة الآن" button immediately into view
    setTimeout(() => {
      analyzeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setRawText(text);
        setAnalysisError('');
      }
    } catch {
      setAnalysisError('اضغط مطولاً داخل خانة النص واختر لصق (Paste).');
    }
  };

  const handleAnalyzeInvoice = async () => {
    setAnalysisError('');
    setAnalysisHint('');
    setSaveError('');
    setSaveSummary(null);

    const isTextMode = sourceTab === 'text';
    if (isTextMode) {
      if (!rawText.trim()) {
        setAnalysisError('الصق نص الفاتورة أو رسالة واتساب أولاً ثم اضغط «تحليل الفاتورة الآن».');
        return;
      }
      // Text/WhatsApp mode runs locally without calling /api/* or Gemini from the browser
      const parsed = parsePastedInvoiceText(rawText, {
        knownCustomerNames,
        knownSupplierNames,
        catalogProductNames
      });
      const converted: GeminiSmartInvoiceResult = sanitizeGeminiSmartInvoiceResult(
        {
          supplierName: parsed.partyName || '',
          customerName: '',
          deliveryPerson: '',
          invoiceNumber: parsed.invoiceNumber || '',
          date: parsed.invoiceDate || getLocalTodayYMD(),
          items: parsed.items.map((it) => ({
            barcode: '',
            productName: it.name,
            qty: it.quantity,
            unit: normalizeSmartUnit(it.unitLabel),
            priceWithVAT: it.unitPrice
          }))
        },
        {
          knownCustomerNames,
          knownSupplierNames,
          catalogProductNames
        }
      );
      const compactJson = converted.items.map((it) => ({
        name: it.productName,
        barcode: it.barcode,
        qty: it.qty,
        price: it.priceWithVAT
      }));
      setJsonAlertText(JSON.stringify(compactJson, null, 2));
      setJsonCopied(false);
      applyParsedResult(
        converted,
        'تم تحليل نص واتساب محلياً — راجع المورد والباركود والأسطر قبل الحفظ.'
      );
      if (settings.enableSoundEffects) playSound('success');
      return;
    }

    if (!selectedFile) {
      setAnalysisError('اختر صورة الفاتورة أو التقطها بالكاميرا أولاً ثم اضغط «تحليل الفاتورة الآن».');
      return;
    }

    setIsAnalyzing(true);
    try {
      const isPdf =
        selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name || '');

      let uploadBlob: Blob = selectedFile;
      let localDataUrl = '';
      let skewNote = '';

      if (!isPdf) {
        setAnalysisStage('جاري تحسين الصورة (تباين / أبيض وأسود / تصحيح الميلان)...');
        let readyEnhanced = enhancedResult;
        if (!readyEnhanced) {
          try {
            readyEnhanced = await Promise.race([
              enhanceInvoiceImage(selectedFile, {
                mode: enhanceMode,
                rotationDeg,
                autoDeskew
              }),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('enhance-timeout')), 14_000)
              )
            ]);
            setEnhancedResult(readyEnhanced);
          } catch {
            readyEnhanced = null;
          }
        }
        if (readyEnhanced) {
          uploadBlob = readyEnhanced.blob;
          localDataUrl = readyEnhanced.dataUrl;
          if (readyEnhanced.detectedSkewDeg !== 0) {
            skewNote = ` (تم تصحيح الميلان ${readyEnhanced.detectedSkewDeg}°)`;
          }
        }
      }

      if (localDataUrl) {
        setOfflineLocalImageDataUrl(localDataUrl);
      }

      const openOfflinePreview = () => {
        setLines((prev) =>
          prev.length > 0
            ? prev
            : [
                {
                  id: makeRowId(0),
                  barcode: '',
                  productName: '',
                  qty: 1,
                  unit: 'حبات',
                  price: 0
                }
              ]
        );
        setAnalysisHint(
          `أنت في وضع عدم الاتصال (بدون إنترنت)${skewNote} — أضف سلع الفاتورة واحفظها محلياً، وستُرفع الصورة وتُزامَن تلقائياً عند عودة الإنترنت.`
        );
        setHasPreview(true);
        setSaveSummary(null);
        setSaveError('');
      };

      // Offline Mode: allow immediate local entry & local saving without blocking on network
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        openOfflinePreview();
        return;
      }

      // Step 2: Upload enhanced image directly to Cloudinary (no /api/* call)
      setAnalysisStage('جاري رفع الصورة إلى Cloudinary...');
      const cloudRes = await uploadInvoiceImageToCloudinary(uploadBlob, selectedFile.name);
      setUploadedCloudinaryUrl(cloudRes.secureUrl);

      // Step 3: Call Supabase Edge Function `scan-invoice` (reads GEMINI_API_KEY from Supabase Secrets)
      setAnalysisStage('جاري قراءة الفاتورة عبر scan-invoice...');
      const edgeRes = await callScanInvoiceEdgeFunction(cloudRes.secureUrl);

      const formattedJson =
        edgeRes.items.length > 0
          ? JSON.stringify(edgeRes.items, null, 2)
          : JSON.stringify(edgeRes.rawResponse ?? edgeRes.items, null, 2);
      setJsonAlertText(formattedJson);
      setJsonCopied(false);
      setJsonAlertOpen(true);

      if (edgeRes.metadata?.supplierName) {
        setSupplierName((prev) => prev || edgeRes.metadata?.supplierName || '');
      }
      if (edgeRes.metadata?.customerName) {
        setCustomerName((prev) => prev || edgeRes.metadata?.customerName || '');
      }
      if (edgeRes.metadata?.deliveryPerson) {
        setDeliveryPerson((prev) => prev || edgeRes.metadata?.deliveryPerson || '');
      }
      if (edgeRes.metadata?.invoiceNumber) {
        setInvoiceNumber((prev) => prev || edgeRes.metadata?.invoiceNumber || '');
      }
      setInvoiceDate((prev) => edgeRes.metadata?.date || prev || getLocalTodayYMD());
      setLines(
        edgeRes.items.map((it, idx) => ({
          id: makeRowId(idx),
          barcode: it.barcode || '',
          productName: it.name || '',
          qty: it.qty > 0 ? it.qty : 1,
          unit: 'حبات',
          price: Number.isFinite(it.price) && it.price >= 0 ? it.price : 0
        }))
      );
      setAnalysisHint(
        edgeRes.items.length > 0
          ? `تمت قراءة ${edgeRes.items.length} منتوج عبر Cloudinary + scan-invoice${skewNote}.`
          : `أرجعت الدالة scan-invoice استجابة ناجحة لكن بدون سلع مطابقة — اضغط «عرض JSON» لمراجعة الرد الخام كما وصل من الخادم${skewNote}.`
      );
      setHasPreview(true);
      setSaveSummary(null);
      setSaveError('');
      if (settings.enableSoundEffects) playSound('success');
    } catch (err) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setLines((prev) =>
          prev.length > 0
            ? prev
            : [
                {
                  id: makeRowId(0),
                  barcode: '',
                  productName: '',
                  qty: 1,
                  unit: 'حبات',
                  price: 0
                }
              ]
        );
        setAnalysisHint(
          'انقطع الاتصال بالإنترنت — يمكنك إكمال سلع الفاتورة وحفظها محلياً، وستُزامَن تلقائياً عند عودة الإنترنت.'
        );
        setHasPreview(true);
        setSaveSummary(null);
        setSaveError('');
        return;
      }
      const detail =
        err instanceof Error && err.message
          ? err.message
          : String(err || 'خطأ غير معروف أثناء رفع أو تحليل الفاتورة.');
      setAnalysisError(detail);
    } finally {
      setIsAnalyzing(false);
      setAnalysisStage('');
    }
  };

  const updateLine = (id: string, patch: Partial<EditableSmartLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    setSaveError('');
  };

  const removeLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
    setSaveError('');
  };

  const addEmptyLine = () => {
    setLines((prev) => [
      ...prev,
      {
        id: makeRowId(prev.length),
        barcode: '',
        productName: '',
        qty: 1,
        unit: 'حبات',
        price: 0
      }
    ]);
    setSaveError('');
  };

  const handleSaveAll = async () => {
    setSaveError('');

    const cleanSupplierName = supplierName.trim() || 'مورد فاتورة مصوّرة';
    const cleanCustomerName = customerName.trim();
    const cleanDelivery = deliveryPerson.trim();
    const cleanInvoiceNo = invoiceNumber.trim() || `INV-${Date.now().toString().slice(-6)}`;
    const cleanDate = invoiceDate || getLocalTodayYMD();

    if (supplierMatchesDelivery) {
      setSaveError('اسم المورد لا يمكن أن يكون نفسه اسم عميل التوصيل.');
      return;
    }
    if (lines.length === 0) {
      setSaveError('لا توجد منتوجات في الفاتورة للحفظ.');
      return;
    }
    if (invalidCount > 0) {
      const firstErr = lineDiagnostics.find((d) => !d.validation.isValid)?.validation.error;
      setSaveError(
        firstErr || 'توجد أسطر غير صالحة أو تحتوي على اسم شخص — صحّحها أو احذفها قبل الحفظ.'
      );
      return;
    }
    if (pendingFuzzyCount > 0) {
      setSaveError(
        `يوجد ${pendingFuzzyCount} منتوج مشابه بنسبة تفوق 85% — أكد أولاً «هل هذه نفس السلعة؟» قبل الحفظ لمنع التكرار.`
      );
      return;
    }

    setIsSaving(true);
    try {
      // 1. Auto-resolve or create Supplier { id, name }
      let resolvedSupplier = matchExistingSupplier(cleanSupplierName, suppliers);
      let supplierCreated = false;
      if (!resolvedSupplier) {
        resolvedSupplier = addSupplier({
          name: cleanSupplierName,
          notes: 'أُنشئ تلقائياً من استيراد فاتورة ذكي'
        });
        supplierCreated = true;
      }

      // 2. Auto-resolve or create Customer { id, name } (only if distinct from supplier & delivery person)
      let resolvedCustomer: Customer | undefined;
      let customerCreated = false;
      if (
        cleanCustomerName &&
        cleanCustomerName.toLowerCase() !== cleanSupplierName.toLowerCase() &&
        cleanCustomerName.toLowerCase() !== cleanDelivery.toLowerCase()
      ) {
        resolvedCustomer = matchExistingCustomer(cleanCustomerName, customers);
        if (!resolvedCustomer) {
          resolvedCustomer = addCustomer({
            name: cleanCustomerName,
            phone: ''
          });
          customerCreated = true;
        }
      }

      // 3. Strict 3-step anti-duplication loop (barcode = ONE single product, never duplicated)
      // Maintain workingCatalog so repeated barcodes/items inside the SAME invoice update ONE record!
      const workingCatalog: Product[] = products.map((p) => ({ ...p }));
      const touchedProductIds = new Set<string>();
      let updatedProductsCount = 0;
      let createdProductsCount = 0;

      for (const line of lines) {
        const cleanName = line.productName.trim();
        const rawBarcode = line.barcode.trim().replace(/[\s\-_]+/g, '');
        const cleanBarcode = rawBarcode;
        const qty = Number(Math.max(0.01, Number(line.qty) || 1).toFixed(3));
        const priceWithVat = Number(Math.max(0, Number(line.price) || 0).toFixed(2));
        const posUnitType = smartUnitToPosUnitType(line.unit);

        const stepResolution = resolveInvoiceProductMatch(
          cleanBarcode,
          cleanName,
          workingCatalog
        );

        let targetExisting: Product | undefined;

        if (stepResolution.mode === 'barcode_exact') {
          // Rule 1: Barcode matches -> ALWAYS use existing product (never create new!)
          targetExisting = stepResolution.product;
        } else if (stepResolution.mode === 'fuzzy_suggestion') {
          if (line.fuzzyDecision === 'same') {
            targetExisting =
              workingCatalog.find((p) => p.id === line.linkedProductId) ||
              stepResolution.product;
          } else if (line.fuzzyDecision !== 'create_new') {
            // Hard safety block: never auto-create unresolved >85% fuzzy match
            throw new Error(`المرجو تأكيد ما إذا كان "${cleanName}" هو نفسه "${stepResolution.product.name}".`);
          }
        }

        if (targetExisting) {
          const prevStock = Math.max(0, Number(targetExisting.stock) || 0);
          const nextStock = Number((prevStock + qty).toFixed(3));
          const isBarcodeExact = stepResolution.mode === 'barcode_exact';

          // Strict rule: if barcode already exists, increment quantity ONLY.
          // Keep original saved name & prices untouched unless user explicitly confirms renaming.
          const shouldRename = Boolean(line.confirmRenameExisting && cleanName.length >= 2);
          const nextPatch: Partial<Product> = isBarcodeExact
            ? {
                stock: nextStock,
                ...(shouldRename ? { name: cleanName, nameEn: cleanName } : {})
              }
            : {
                stock: nextStock,
                costPrice: priceWithVat > 0 ? priceWithVat : targetExisting.costPrice,
                ...(!targetExisting.barcode && cleanBarcode ? { barcode: cleanBarcode } : {}),
                ...(shouldRename ? { name: cleanName, nameEn: cleanName } : {})
              };

          updateProduct(targetExisting.id, nextPatch);
          touchedProductIds.add(targetExisting.id);

          // Keep workingCatalog synchronized for subsequent lines in the same invoice
          const idxInWorking = workingCatalog.findIndex((p) => p.id === targetExisting!.id);
          if (idxInWorking !== -1) {
            workingCatalog[idxInWorking] = { ...workingCatalog[idxInWorking], ...nextPatch };
          }
          updatedProductsCount += 1;
        } else {
          // Rule 3: No barcode match and no unresolved >85% fuzzy match -> create ONE new product
          const suggestedSellPrice =
            priceWithVat > 0 ? Number((priceWithVat * 1.25).toFixed(2)) : 0;
          const createRes = addProduct({
            name: cleanName,
            nameEn: cleanName,
            sku:
              cleanBarcode ||
              `SKU-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`,
            barcode: cleanBarcode,
            categoryId: defaultCategoryId,
            price: suggestedSellPrice,
            costPrice: priceWithVat,
            stock: qty,
            lowStockThreshold: 5,
            unitType: posUnitType,
            needsPriceSetup: suggestedSellPrice <= 0
          });

          if (createRes.product) {
            touchedProductIds.add(createRes.product.id);
            const idxInWorking = workingCatalog.findIndex(
              (p) => p.id === createRes.product!.id
            );
            if (idxInWorking !== -1) {
              workingCatalog[idxInWorking] = { ...createRes.product };
            } else {
              workingCatalog.push({ ...createRes.product });
            }
          }
          createdProductsCount += 1;
        }
      }

      const touchedProducts = workingCatalog.filter((p) => touchedProductIds.has(p.id));

      // 4. Persist normalized relational Invoice + InvoiceLine[]
      const invoiceId = `ninv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const { invoice, lines: normalizedLines } = buildNormalizedInvoiceRecord({
        id: invoiceId,
        supplier: { id: resolvedSupplier.id, name: resolvedSupplier.name },
        customer: resolvedCustomer || null,
        deliveryPerson: cleanDelivery || undefined,
        invoiceNumber: cleanInvoiceNo,
        date: cleanDate,
        lines: lines.map((l) => ({
          barcode: l.barcode,
          productName: l.productName,
          qty: l.qty,
          unit: l.unit,
          price: l.price
        }))
      });
      saveNormalizedInvoiceToStorage(invoice, normalizedLines);

      // 5. Persist linked SupplierInvoice record in Kadi POS (Firestore + IndexedDB synced)
      addSupplierInvoice({
        supplierId: resolvedSupplier.id,
        supplierName: resolvedSupplier.name,
        customerId: resolvedCustomer?.id,
        customerName: resolvedCustomer?.name,
        deliveryPerson: cleanDelivery || undefined,
        invoiceNumber: cleanInvoiceNo,
        date: cleanDate,
        totalAmount: invoice.total,
        paidAmount: 0,
        itemsCount: normalizedLines.length,
        itemsSummary: normalizedLines.map((l) => ({
          barcode: l.barcode || undefined,
          productName: l.productName,
          quantity: l.qty,
          unitCost: l.price,
          unitType: smartUnitToPosUnitType(l.unit),
          unitLabel: l.unit
        })),
        scannedViaCamera: sourceTab === 'file',
        notes: cleanDelivery ? `عميل التوصيل: ${cleanDelivery}` : undefined
      });

      // 6. Save scanned invoice & lines into Supabase (or queue locally when offline with automatic sync on reconnect)
      const supabaseSaveRes = await saveScannedInvoiceWithOfflineSupport({
        imageUrl: uploadedCloudinaryUrl,
        localImageDataUrl:
          !uploadedCloudinaryUrl ? offlineLocalImageDataUrl || enhancedResult?.dataUrl : undefined,
        supplierName: resolvedSupplier.name,
        customerName: resolvedCustomer?.name || '',
        deliveryPerson: cleanDelivery || '',
        invoiceNumber: cleanInvoiceNo,
        invoiceDate: cleanDate,
        totalAmount: invoice.total,
        items: normalizedLines.map((l) => ({
          name: l.productName,
          barcode: l.barcode || '',
          qty: l.qty,
          price: l.price
        })),
        touchedProducts
      });

      setPendingInvoicesCount(getPendingScannedInvoicesCount());
      setHistoryData(loadNormalizedInvoicesFromStorage());
      setSaveSummary({
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        supplierName: resolvedSupplier.name,
        supplierCreated,
        customerName: resolvedCustomer?.name,
        customerCreated,
        deliveryPerson: cleanDelivery || undefined,
        updatedProductsCount,
        createdProductsCount,
        linesCount: normalizedLines.length,
        total: invoice.total,
        cloudinaryUrl: uploadedCloudinaryUrl || undefined,
        supabaseSaved: supabaseSaveRes.ok && !supabaseSaveRes.savedOffline,
        savedOffline: supabaseSaveRes.savedOffline,
        statusMessage: supabaseSaveRes.savedOffline
          ? OFFLINE_SAVED_SUCCESS_MESSAGE
          : supabaseSaveRes.message,
        supabaseError:
          !supabaseSaveRes.ok ? supabaseSaveRes.error : undefined
      });
      setHasPreview(false);
      if (settings.enableSoundEffects) playSound('success');
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ الفاتورة والمنتوجات.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const supplierNameById = useMemo(() => {
    const map = new Map<string, string>();
    suppliers.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [suppliers]);

  const customerNameById = useMemo(() => {
    const map = new Map<string, string>();
    customers.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [customers]);

  return (
    <div
      dir="rtl"
      className="flex-1 flex flex-col w-full h-full min-h-0 min-w-0 overflow-hidden bg-slate-50 dark:bg-slate-950"
    >
      {/* Scrollable Body (keeps fixed action bar pinned above MobileBottomNav with zero scroll clipping) */}
      <div
        ref={smartInvoiceScrollRef}
        onScroll={handleSmartInvoiceScroll}
        className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden"
      >
        <div className="w-full max-w-full lg:max-w-5xl lg:mx-auto px-3 lg:px-5 pt-3 lg:pt-4 pb-6 space-y-3 lg:space-y-4">
          <StickyPageHeader
            title={activePage === 'history' ? 'سجل الفواتير المستوردة' : 'استيراد فاتورة ذكي'}
            subtitle={
              pendingInvoicesCount > 0
                ? `${formatUnsyncedInvoicesBadge(pendingInvoicesCount)}`
                : historyData.invoices.length > 0
                ? `${historyData.invoices.length} فاتورة محفوظة`
                : 'تصوير أو لصق الفاتورة وتحديث المخزون تلقائياً'
            }
            subtitleTone={pendingInvoicesCount > 0 ? 'amber' : 'green'}
            isAr={true}
            onBack={activePage === 'history' ? () => setActivePage('import') : undefined}
            backLabel="استيراد فاتورة"
            rightSlot={
              <div className="flex items-center gap-1.5">
                {pendingInvoicesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isOnline && !isSyncingPending) {
                        void runPendingInvoiceSync();
                      }
                    }}
                    className="min-h-[38px] px-2.5 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[11px] font-black flex items-center gap-1 transition-colors"
                  >
                    {isSyncingPending ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <WifiOff className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{formatUnsyncedInvoicesBadge(pendingInvoicesCount)}</span>
                  </button>
                )}

                {activePage === 'import' && historyData.invoices.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActivePage('history')}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>السجل ({historyData.invoices.length})</span>
                  </button>
                )}

                {activePage === 'import' && (hasPreview || saveSummary || selectedFile || rawText) && (
                  <button
                    type="button"
                    onClick={resetAll}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>جديدة</span>
                  </button>
                )}
              </div>
            }
          />

          {/* Offline Status / Pending Sync Banner */}
          {(!isOnline || pendingInvoicesCount > 0 || syncNotice) && (
            <div
              className={`w-full min-w-0 rounded-none lg:rounded-2xl border-x-0 border-y lg:border px-3 py-2.5 lg:px-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold ${
                !isOnline || pendingInvoicesCount > 0
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
                  : 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {isSyncingPending ? (
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0 text-amber-700 dark:text-amber-300" />
                ) : !isOnline || pendingInvoicesCount > 0 ? (
                  <WifiOff className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-300" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
                <span className="break-words">
                  {isSyncingPending
                    ? 'عودة الإنترنت: جاري مزامنة الفواتير والسلع المعلقة تلقائياً...'
                    : !isOnline
                    ? 'الوضع غير متصل (بدون إنترنت) — ستُحفظ الفواتير محلياً وتظهر السلع في المخزون فوراً.'
                    : pendingInvoicesCount > 0
                    ? `${formatUnsyncedInvoicesBadge(pendingInvoicesCount)} — جاهزة للمزامنة مع Supabase.`
                    : syncNotice}
                </span>
              </div>

              {isOnline && pendingInvoicesCount > 0 && !isSyncingPending && (
                <button
                  type="button"
                  onClick={() => void runPendingInvoiceSync()}
                  className="shrink-0 min-h-[32px] px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black flex items-center gap-1 transition-colors"
                >
                  <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                  <span>مزامنة الآن</span>
                </button>
              )}
            </div>
          )}

          {/* Main Invoice Import Workspace (preserved via hidden when viewing History) */}
          <div className={activePage === 'import' ? 'space-y-3 lg:space-y-4' : 'hidden'}>
          {/* Save Success Summary */}
          {saveSummary && (
        <div className="w-full min-w-0 bg-emerald-50 dark:bg-emerald-950/35 rounded-none lg:rounded-2xl border-x-0 border-y lg:border border-emerald-200 dark:border-emerald-700/60 px-3 py-3 lg:p-5 space-y-2.5">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0 flex-1">
              <h2 className="text-sm font-black text-emerald-900 dark:text-emerald-200 break-words">
                تم حفظ الفاتورة رقم {saveSummary.invoiceNumber} بنجاح
              </h2>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 break-words">
                المورد: <span className="font-black">{saveSummary.supplierName}</span>
                {saveSummary.supplierCreated ? ' (أُنشئ تلقائياً)' : ''}
                {saveSummary.customerName
                  ? ` · الزبون: ${saveSummary.customerName}${saveSummary.customerCreated ? ' (أُنشئ تلقائياً)' : ''}`
                  : ''}
                {saveSummary.deliveryPerson
                  ? ` · عميل التوصيل: ${saveSummary.deliveryPerson} (كمعلومة فقط)`
                  : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            <div className="w-full min-w-0 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/50 p-2.5">
              <div className="text-slate-500 dark:text-slate-400 font-bold">عدد السطور</div>
              <div className="font-black font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {saveSummary.linesCount}
              </div>
            </div>
            <div className="w-full min-w-0 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/50 p-2.5">
              <div className="text-slate-500 dark:text-slate-400 font-bold">منتوجات محدّثة</div>
              <div className="font-black font-mono text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                {saveSummary.updatedProductsCount}
              </div>
            </div>
            <div className="w-full min-w-0 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/50 p-2.5">
              <div className="text-slate-500 dark:text-slate-400 font-bold">منتوجات جديدة</div>
              <div className="font-black font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {saveSummary.createdProductsCount}
              </div>
            </div>
            <div className="w-full min-w-0 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/50 p-2.5">
              <div className="text-slate-500 dark:text-slate-400 font-bold">المجموع الكلي</div>
              <div className="font-black font-mono text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                {saveSummary.total.toFixed(2)} {currencySymbol}
              </div>
            </div>
          </div>

          {saveSummary.savedOffline ? (
            <div
              role="status"
              className="text-xs font-black text-amber-900 dark:text-amber-100 bg-amber-100/90 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 rounded-xl px-3 py-2.5 flex items-center gap-2"
            >
              <WifiOff className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-300" />
              <span>{saveSummary.statusMessage || OFFLINE_SAVED_SUCCESS_MESSAGE}</span>
            </div>
          ) : saveSummary.supabaseSaved ? (
            <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <CloudUpload className="w-3.5 h-3.5 shrink-0" />
              <span>تم حفظ الفاتورة والمنتوجات في جدول Supabase بنجاح.</span>
            </div>
          ) : saveSummary.supabaseError ? (
            <div className="text-[11px] font-bold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-2.5 py-2 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span className="break-words">{saveSummary.supabaseError}</span>
            </div>
          ) : null}
        </div>
      )}

      {/* Step 1: Input Area (Image / PDF / WhatsApp Text) */}
      {!hasPreview && (
        <div className="w-full min-w-0 bg-white dark:bg-slate-900 rounded-none lg:rounded-2xl border-x-0 border-y lg:border border-slate-200 dark:border-slate-800 px-3 py-3 lg:p-5 space-y-3">
          {/* Source Tabs - 100% width */}
          <div className="w-full grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setSourceTab('file');
                setAnalysisError('');
              }}
              className={`w-full min-w-0 min-h-[42px] px-2 rounded-lg text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-colors ${
                sourceTab === 'file'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span className="truncate">صورة / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceTab('text');
                setAnalysisError('');
              }}
              className={`w-full min-w-0 min-h-[42px] px-2 rounded-lg text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-colors ${
                sourceTab === 'text'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <ClipboardPaste className="w-4 h-4 shrink-0" />
              <span className="truncate">نص واتساب</span>
            </button>
          </div>

          {sourceTab === 'file' ? (
            <div className="w-full min-w-0 space-y-2.5">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleFileChange}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept={`${SAFE_RASTER_IMAGE_ACCEPT},application/pdf`}
                className="hidden"
                onChange={handleFileChange}
              />

              {selectedFile ? (
                <div className="w-full min-w-0 space-y-2">
                  {/* Uploaded image preview strictly capped at 200px height on mobile, tablet & desktop */}
                  <div className="w-full min-w-0 rounded-xl border border-emerald-500/50 bg-slate-50 dark:bg-slate-950 overflow-hidden">
                    <div className="w-full px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-1.5 flex-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black text-emerald-900 dark:text-emerald-200 truncate">
                            {selectedFile.name}
                          </div>
                          <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-mono truncate">
                            {(selectedFile.size / 1024).toFixed(0)} KB · {selectedFile.type || 'image'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => {
                          setSelectedFile(null);
                          setEnhancedResult(null);
                          setUploadedCloudinaryUrl('');
                          setRotationDeg(0);
                          setPreviewImgFailed(false);
                          setAnalysisError('');
                          setAnalysisStage('');
                          if (filePreviewUrl) {
                            URL.revokeObjectURL(filePreviewUrl);
                            setFilePreviewUrl('');
                          }
                        }}
                        className="shrink-0 min-h-[32px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-black flex items-center gap-1 disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    </div>

                    {(enhancedResult?.dataUrl || filePreviewUrl) && !previewImgFailed ? (
                      <div className="relative w-full h-[200px] max-h-[200px] bg-slate-100 dark:bg-slate-950 flex items-center justify-center p-2 overflow-hidden">
                        <img
                          src={enhancedResult?.dataUrl || filePreviewUrl}
                          alt="معاينة الفاتورة المرفوعة"
                          onError={() => setPreviewImgFailed(true)}
                          className="h-full max-h-[184px] max-w-full w-auto rounded-lg object-contain border border-slate-200 dark:border-slate-800"
                        />
                        {isEnhancing && (
                          <div className="absolute inset-0 bg-slate-950/35 flex items-center justify-center text-white text-xs font-black gap-1.5">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>جاري تحسين الصورة...</span>
                          </div>
                        )}
                        {!isEnhancing && enhancedResult && enhancedResult.detectedSkewDeg !== 0 && (
                          <span className="absolute bottom-2 start-2 px-2 py-0.5 rounded-md bg-emerald-700/90 text-white text-[10px] font-black">
                            تصحيح ميلان {enhancedResult.detectedSkewDeg}°
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="w-full h-[120px] flex items-center justify-center gap-2.5 px-3 text-slate-600 dark:text-slate-300">
                        <FileText className="w-7 h-7 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-bold truncate">
                          الملف جاهز للتحليل ({selectedFile.name})
                        </span>
                      </div>
                    )}

                    {/* Pre-OCR Image Enhancement Controls (Contrast / B&W / Rotate / Auto-Deskew) */}
                    {!(selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name || '')) && (
                      <div className="w-full px-2.5 py-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                        <button
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() => setEnhanceMode('enhanced')}
                          className={`min-h-[34px] px-2 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 border transition-colors ${
                            enhanceMode === 'enhanced'
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">تباين عالي</span>
                        </button>
                        <button
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() => setEnhanceMode('bw')}
                          className={`min-h-[34px] px-2 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 border transition-colors ${
                            enhanceMode === 'bw'
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <Contrast className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">أبيض وأسود</span>
                        </button>
                        <button
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() => setEnhanceMode('color')}
                          className={`min-h-[34px] px-2 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 border transition-colors ${
                            enhanceMode === 'color'
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span className="truncate">أصلي</span>
                        </button>
                        <button
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() => setRotationDeg((prev) => (prev + 90) % 360)}
                          className="min-h-[34px] px-2 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 border bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        >
                          <RotateCw className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">تدوير {rotationDeg ? `${rotationDeg}°` : '90°'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() => setAutoDeskew((prev) => !prev)}
                          className={`col-span-2 sm:col-span-1 min-h-[34px] px-2 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 border transition-colors ${
                            autoDeskew
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span className="truncate">تصحيح الميلان</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Full-width replace buttons */}
                  <div className="w-full grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => cameraInputRef.current?.click()}
                      className="w-full min-w-0 min-h-[42px] px-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">تصوير أخرى</span>
                    </button>
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full min-w-0 min-h-[42px] px-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">تغيير الملف</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="w-full min-h-[88px] px-3 py-3 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 bg-slate-50 dark:bg-slate-950/60 flex flex-col items-center justify-center gap-1.5 transition-colors"
                  >
                    <Camera className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      التقاط صورة بالكاميرا
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      فاتورة، تيكي، أو بون باليد
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[88px] px-3 py-3 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 bg-slate-50 dark:bg-slate-950/60 flex flex-col items-center justify-center gap-1.5 transition-colors"
                  >
                    <FileText className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      رفع صورة أو PDF
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      JPG, PNG, WEBP, PDF
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="w-full min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 truncate">
                  الصق نص الفاتورة أو رسالة واتساب
                </label>
                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  className="shrink-0 min-h-[34px] px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>لصق</span>
                </button>
              </div>
              <textarea
                rows={6}
                value={rawText}
                data-barcode-allow-input="true"
                onChange={(e) => {
                  setRawText(e.target.value);
                  setAnalysisError('');
                }}
                placeholder="مثال:\nشركة الأطلس للتوزيع\nالزبون: محل الكادي\n6111245678901 حليب 2 كرطونة 110\nزيت المائدة 5 لتر 92.50"
                className="w-full min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          )}

          {/* Anchor ref for scroll hint if needed */}
          <div ref={analyzeSectionRef} />
        </div>
      )}

      {/* Step 2: Editable Preview Table with Separated Identities */}
      {hasPreview && (
        <div className="w-full min-w-0 space-y-2 lg:space-y-4">
          {analysisHint && (
            <div className="w-full min-w-0 bg-emerald-50 dark:bg-emerald-950/35 rounded-none lg:rounded-xl border-x-0 border-y lg:border border-emerald-200 dark:border-emerald-800/60 px-3 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="break-words">{analysisHint}</span>
              </div>
              {jsonAlertText && (
                <button
                  type="button"
                  onClick={() => {
                    setJsonCopied(false);
                    setJsonAlertOpen(true);
                  }}
                  className="shrink-0 min-h-[34px] px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-[11px] font-black flex items-center gap-1.5"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>عرض JSON</span>
                </button>
              )}
            </div>
          )}

          {/* Separated Entity Header Cards: full-width stacked on mobile, 3-col on desktop */}
          <div className="w-full min-w-0 grid grid-cols-1 lg:grid-cols-3 gap-0 lg:gap-3 divide-y divide-slate-200 dark:divide-slate-800 lg:divide-y-0 border-y lg:border-0 border-slate-200 dark:border-slate-800">
            {/* Supplier */}
            <div className="w-full min-w-0 bg-white dark:bg-slate-900 lg:rounded-2xl lg:border lg:border-slate-200 lg:dark:border-slate-800 px-3 py-3 lg:p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5 min-w-0 truncate">
                  <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">المورد (اختياري)</span>
                </label>
                {supplierName.trim() && (
                  <span
                    className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded-md ${
                      matchedSupplier
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                    }`}
                  >
                    {matchedSupplier ? 'مورد موجود' : 'سيُنشأ'}
                  </span>
                )}
              </div>
              <input
                type="text"
                dir="auto"
                data-barcode-allow-input="true"
                value={supplierName}
                onChange={(e) => {
                  setSupplierName(e.target.value);
                  setSaveError('');
                }}
                placeholder="اسم الشركة / المورد"
                className={`w-full min-w-0 min-h-[42px] px-3 rounded-xl border bg-slate-50 dark:bg-slate-950 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                  supplierMatchesDelivery
                    ? 'border-rose-500 focus:ring-rose-500'
                    : 'border-slate-300 dark:border-slate-700 focus:ring-emerald-500'
                }`}
              />
            </div>

            {/* Customer */}
            <div className="w-full min-w-0 bg-white dark:bg-slate-900 lg:rounded-2xl lg:border lg:border-slate-200 lg:dark:border-slate-800 px-3 py-3 lg:p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5 min-w-0 truncate">
                  <User className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                  <span className="truncate">الزبون (اختياري)</span>
                </label>
                {customerName.trim() && (
                  <span
                    className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded-md ${
                      matchedCustomer
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {matchedCustomer ? 'زبون موجود' : 'سيُنشأ'}
                  </span>
                )}
              </div>
              <input
                type="text"
                dir="auto"
                data-barcode-allow-input="true"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="من خانة الزبون فقط"
                className="w-full min-w-0 min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Delivery Person (strictly metadata only) */}
            <div className="w-full min-w-0 bg-white dark:bg-slate-900 lg:rounded-2xl lg:border lg:border-slate-200 lg:dark:border-slate-800 px-3 py-3 lg:p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5 min-w-0 truncate">
                  <Truck className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="truncate">عميل التوصيل</span>
                </label>
                <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  معلومة فقط
                </span>
              </div>
              <input
                type="text"
                dir="auto"
                data-barcode-allow-input="true"
                value={deliveryPerson}
                onChange={(e) => setDeliveryPerson(e.target.value)}
                placeholder="اسم الموزع / السائق"
                className="w-full min-w-0 min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Invoice Metadata Row */}
          <div className="w-full min-w-0 bg-white dark:bg-slate-900 rounded-none lg:rounded-2xl border-x-0 border-y lg:border border-slate-200 dark:border-slate-800 px-3 py-3 lg:p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="w-full min-w-0">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                رقم الفاتورة
              </label>
              <input
                type="text"
                dir="ltr"
                data-barcode-allow-input="true"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="INV-..."
                className="mt-1 w-full min-w-0 min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="w-full min-w-0">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                التاريخ
              </label>
              <input
                type="date"
                dir="ltr"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="mt-1 w-full min-w-0 min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="w-full min-w-0 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                المجموع الكلي (TTC)
              </span>
              <span className="text-lg font-black font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                {totalAmount.toFixed(2)} {currencySymbol}
              </span>
            </div>
          </div>

          {/* Editable Lines Table - 100% width, zero side border/overflow on mobile */}
          <div className="w-full min-w-0 bg-white dark:bg-slate-900 rounded-none lg:rounded-2xl border-x-0 border-y lg:border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="w-full px-3 py-3 lg:px-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-black text-slate-900 dark:text-white">
                  معاينة المنتوجات ({lines.length})
                </h2>
                {invalidCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300 text-[11px] font-black">
                    {invalidCount} سطر يحتاج تصحيح
                  </span>
                )}
                {pendingFuzzyCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 text-[11px] font-black">
                    {pendingFuzzyCount} سلع متشابهة تحتاج تأكيد
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={addEmptyLine}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-black flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة سطر</span>
              </button>
            </div>

            {lines.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                لا توجد منتوجات مستخرجة بعد. اضغط على «إضافة سطر» لإضافة منتوج أو أعد تحليل الفاتورة.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {/* Desktop Column Headers */}
                <div className="hidden lg:grid lg:grid-cols-[150px_1fr_90px_115px_120px_110px_44px] gap-2 px-4 py-2 bg-slate-50 dark:bg-slate-950/70 text-[11px] font-black text-slate-500 dark:text-slate-400">
                  <div>الباركود</div>
                  <div>اسم المنتوج</div>
                  <div>الكمية</div>
                  <div>الوحدة</div>
                  <div>السعر بالضريبة</div>
                  <div>المجموع</div>
                  <div />
                </div>

                {lines.map((line, idx) => {
                  const diag = lineDiagnostics[idx];
                  const isValid = diag?.validation.isValid ?? true;
                  const resolution = diag?.resolution;
                  const resolvedProduct = diag?.resolvedProduct;
                  const needsFuzzyDecision = diag?.needsFuzzyDecision ?? false;
                  const isDupBarcode = diag?.isDuplicateBarcodeInInvoice ?? false;
                  const lineTotal =
                    Math.max(0, Number(line.qty) || 0) * Math.max(0, Number(line.price) || 0);

                  return (
                    <div
                      key={line.id}
                      className={`p-3 lg:px-4 lg:py-2.5 space-y-2 ${
                        !isValid
                          ? 'bg-rose-50/70 dark:bg-rose-950/25'
                          : needsFuzzyDecision
                          ? 'bg-amber-50/70 dark:bg-amber-950/20'
                          : ''
                      }`}
                    >
                      <div className="grid grid-cols-2 lg:grid-cols-[150px_1fr_90px_115px_120px_110px_44px] gap-2 items-center">
                        {/* Barcode */}
                        <div className="col-span-2 lg:col-span-1 relative">
                          <ScanBarcode className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            dir="ltr"
                            data-barcode-allow-input="true"
                            value={line.barcode}
                            onChange={(e) =>
                              updateLine(line.id, {
                                barcode: e.target.value,
                                fuzzyDecision: undefined,
                                linkedProductId: undefined,
                                confirmRenameExisting: false
                              })
                            }
                            placeholder="باركود (المعرّف الوحيد)"
                            className={`w-full min-h-[40px] ps-8 pe-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                              resolution?.mode === 'barcode_exact'
                                ? 'border-emerald-500 focus:ring-emerald-500'
                                : 'border-slate-300 dark:border-slate-700 focus:ring-emerald-500'
                            }`}
                          />
                        </div>

                        {/* Product Name */}
                        <div className="col-span-2 lg:col-span-1 space-y-1">
                          <input
                            type="text"
                            dir="auto"
                            data-barcode-allow-input="true"
                            value={line.productName}
                            onChange={(e) =>
                              updateLine(line.id, {
                                productName: e.target.value,
                                fuzzyDecision: undefined,
                                linkedProductId: undefined
                              })
                            }
                            placeholder="اسم المنتوج فقط"
                            className={`w-full min-h-[40px] px-2.5 rounded-lg border bg-white dark:bg-slate-950 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                              !isValid
                                ? 'border-rose-500 focus:ring-rose-500'
                                : needsFuzzyDecision
                                ? 'border-amber-500 focus:ring-amber-500'
                                : 'border-slate-300 dark:border-slate-700 focus:ring-emerald-500'
                            }`}
                          />
                          {isValid && line.productName.trim() && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-bold">
                              {resolution?.mode === 'barcode_exact' && resolvedProduct ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                  <PackageCheck className="w-3 h-3 shrink-0" />
                                  <span>
                                    تطابق باركود: «{resolvedProduct.name}» (يُحدّث المخزون والسعر فقط)
                                  </span>
                                </span>
                              ) : resolvedProduct ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                  <PackageCheck className="w-3 h-3 shrink-0" />
                                  <span>
                                    مرتبط بسلعة: «{resolvedProduct.name}» (سيُزاد {line.qty})
                                  </span>
                                </span>
                              ) : needsFuzzyDecision ? (
                                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>انتبه: يوجد منتوج مشابه بنسبة {resolution?.mode === 'fuzzy_suggestion' ? resolution.similarity : 0}%</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                                  <PackagePlus className="w-3 h-3 shrink-0" />
                                  <span>منتوج جديد — سيُنشأ بالباركود والاسم</span>
                                </span>
                              )}

                              {isDupBarcode && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  باركود مكرر — سيُدمج في سلعة واحدة
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Qty */}
                        <div>
                          <label className="lg:hidden text-[10px] font-bold text-slate-500">
                            الكمية
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            dir="ltr"
                            value={line.qty}
                            onChange={(e) =>
                              updateLine(line.id, {
                                qty: Math.max(0, parseFloat(e.target.value) || 0)
                              })
                            }
                            className="w-full min-h-[40px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>

                        {/* Unit */}
                        <div>
                          <label className="lg:hidden text-[10px] font-bold text-slate-500">
                            الوحدة
                          </label>
                          <select
                            value={line.unit}
                            onChange={(e) =>
                              updateLine(line.id, {
                                unit: normalizeSmartUnit(e.target.value)
                              })
                            }
                            className="w-full min-h-[40px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          >
                            {SMART_INVOICE_UNITS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Price with VAT */}
                        <div>
                          <label className="lg:hidden text-[10px] font-bold text-slate-500">
                            السعر بالضريبة
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            dir="ltr"
                            value={line.price}
                            onChange={(e) =>
                              updateLine(line.id, {
                                price: Math.max(0, parseFloat(e.target.value) || 0)
                              })
                            }
                            className="w-full min-h-[40px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono font-bold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>

                        {/* Line Total */}
                        <div className="flex items-center justify-between lg:justify-start gap-2">
                          <span className="lg:hidden text-[10px] font-bold text-slate-500">
                            المجموع:
                          </span>
                          <span className="text-sm font-black font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {lineTotal.toFixed(2)} {currencySymbol}
                          </span>
                        </div>

                        {/* Delete */}
                        <div className="flex justify-end col-span-2 lg:col-span-1">
                          <button
                            type="button"
                            onClick={() => removeLine(line.id)}
                            className="min-w-[38px] min-h-[38px] rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
                            title="حذف السطر"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Rule 1: Barcode exact match with different name -> keep saved name unless user opts in */}
                      {isValid &&
                        resolution?.mode === 'barcode_exact' &&
                        resolution.nameDiffers &&
                        resolvedProduct && (
                          <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="text-emerald-900 dark:text-emerald-200 font-bold">
                              نفس الباركود مسجل باسم <span className="font-black">«{resolvedProduct.name}»</span> — لن يتغير الاسم الأصلي تلقائياً.
                            </div>
                            <label className="inline-flex items-center gap-1.5 font-black text-emerald-800 dark:text-emerald-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(line.confirmRenameExisting)}
                                onChange={(e) =>
                                  updateLine(line.id, {
                                    confirmRenameExisting: e.target.checked
                                  })
                                }
                                className="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span>تحديث الاسم إلى «{line.productName}»</span>
                            </label>
                          </div>
                        )}

                      {/* Rule 2: Fuzzy match > 85% -> MUST ask "هل هذه نفس السلعة؟" before creating */}
                      {isValid && resolution?.mode === 'fuzzy_suggestion' && needsFuzzyDecision && (
                        <div className="rounded-xl bg-amber-100/80 dark:bg-amber-950/45 border border-amber-300 dark:border-amber-700/70 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
                            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            <span>
                              هل هذه نفس السلعة؟{' '}
                              <span className="font-black">«{resolution.product.name}»</span>{' '}
                              ({resolution.similarity}% تشابه)
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateLine(line.id, {
                                  fuzzyDecision: 'same',
                                  linkedProductId: resolution.product.id
                                })
                              }
                              className="min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                            >
                              نعم، نفس السلعة
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateLine(line.id, {
                                  fuzzyDecision: 'create_new',
                                  linkedProductId: undefined
                                })
                              }
                              className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-black"
                            >
                              لا، أنشئ منتوجاً جديداً
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Allow changing previous fuzzy decision */}
                      {isValid && resolution?.mode === 'fuzzy_suggestion' && !needsFuzzyDecision && (
                        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          <span>
                            {line.fuzzyDecision === 'same'
                              ? `تم ربطها بالسلعة الموجودة «${resolution.product.name}».`
                              : 'سيُنشأ كمنتوج جديد بناءً على اختيارك.'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateLine(line.id, {
                                fuzzyDecision: undefined,
                                linkedProductId: undefined
                              })
                            }
                            className="text-emerald-700 dark:text-emerald-400 underline font-black"
                          >
                            تغيير القرار
                          </button>
                        </div>
                      )}

                      {!isValid && diag?.validation.error && (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{diag.validation.error}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom inline save bar removed — now pinned permanently at bottom of screen */}
        </div>
      )}
      </div>

      {/* Normalized Imported Invoices Archive Sub-page (no accordion) */}
      {activePage === 'history' && (
        historyData.invoices.length === 0 ? (
          <EmptyStateCard
            icon={FileText}
            title="سجل الفواتير فارغ"
            description="ستظهر الفواتير المستوردة والمحفوظة هنا."
            tone="slate"
          />
        ) : (
        <div className="w-full min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {historyData.invoices.slice(0, 20).map((inv) => {
              const invLines = historyData.lines.filter((l) => l.invoiceId === inv.id);
              const supName = supplierNameById.get(inv.supplierId) || 'مورد';
              const custName = inv.customerId ? customerNameById.get(inv.customerId) : '';
              return (
                <div key={inv.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-black text-slate-900 dark:text-white">
                      {supName} — <span className="font-mono text-slate-500">{inv.invoiceNumber}</span>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {inv.date} · {invLines.length} منتوج
                      {custName ? ` · الزبون: ${custName}` : ''}
                      {inv.deliveryPerson ? ` · التوصيل: ${inv.deliveryPerson}` : ''}
                    </div>
                  </div>
                  <div className="font-black font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {Number(inv.total || 0).toFixed(2)} {currencySymbol}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        )
      )}
        </div>
      </div>

      {/* Pinned Bottom Action Bar — always visible on 390px phone, tablet, and desktop (zero scroll needed) */}
      {activePage === 'import' && (
      <div className="shrink-0 w-full bg-white dark:bg-slate-900 border-t-2 border-slate-200 dark:border-slate-800 px-3 py-2.5 lg:px-5 lg:py-3 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] z-20">
        <div className="w-full max-w-full lg:max-w-5xl lg:mx-auto space-y-2">
          {!hasPreview ? (
            <>
              {isAnalyzing && (
                <div
                  role="status"
                  aria-live="polite"
                  className="w-full rounded-xl bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-200 dark:border-emerald-800/70 px-3 py-2 text-xs font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
                >
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">
                    {analysisStage || 'جاري التحليل...'} — المرجو الانتظار
                  </span>
                </div>
              )}

              {analysisError && (
                <div
                  role="alert"
                  className="w-full max-h-[120px] overflow-y-auto rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 px-3 py-2 space-y-1.5 text-xs text-rose-900 dark:text-rose-100"
                >
                  <div className="flex items-start gap-1.5 font-black">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                    <span className="break-words whitespace-pre-wrap">{analysisError}</span>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleAnalyzeInvoice}
                className={`w-full min-h-[54px] px-4 py-3 rounded-xl text-white text-base font-black flex items-center justify-center gap-2 transition-colors shadow-sm ${
                  isAnalyzing
                    ? 'bg-emerald-700 cursor-wait'
                    : (sourceTab === 'file' ? Boolean(selectedFile) : Boolean(rawText.trim()))
                    ? 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
                    : 'bg-emerald-600/85 hover:bg-emerald-600'
                }`}
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                    <span>{analysisStage || 'جاري التحليل...'}</span>
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="w-5 h-5 shrink-0" />
                    <span>تحليل الفاتورة الآن</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              {saveError && (
                <div
                  role="alert"
                  className="w-full max-h-[88px] overflow-y-auto rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 px-3 py-2 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-start gap-1.5"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                  <span className="break-words">{saveError}</span>
                </div>
              )}

              <div className="w-full flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHasPreview(false)}
                  className="shrink-0 min-h-[52px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black transition-colors"
                >
                  رجوع
                </button>
                <button
                  type="button"
                  disabled={
                    isSaving ||
                    invalidCount > 0 ||
                    pendingFuzzyCount > 0 ||
                    supplierMatchesDelivery ||
                    lines.length === 0
                  }
                  onClick={handleSaveAll}
                  className="flex-1 min-w-0 min-h-[52px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-black flex items-center justify-center gap-2 transition-colors"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span className="truncate">جاري الحفظ...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        حفظ الفاتورة ({totalAmount.toFixed(2)} {currencySymbol})
                      </span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      )}

      {/* In-App JSON Alert Dialog (safe replacement for blocked iframe window.alert) */}
      {jsonAlertOpen && jsonAlertText && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="smart-invoice-json-alert-title"
          className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
          onClick={() => setJsonAlertOpen(false)}
        >
          <div
            dir="rtl"
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 border border-emerald-600/25 flex items-center justify-center shrink-0">
                  <Code2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h3
                  id="smart-invoice-json-alert-title"
                  className="text-sm sm:text-base font-black text-slate-900 dark:text-white"
                >
                  نتيجة قراءة الفاتورة (JSON)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setJsonAlertOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-auto flex-1 bg-slate-50 dark:bg-slate-950">
              <pre
                dir="ltr"
                className="text-xs font-mono text-slate-800 dark:text-emerald-200 whitespace-pre-wrap break-words leading-relaxed text-left select-all"
              >
                {jsonAlertText}
              </pre>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(jsonAlertText);
                    setJsonCopied(true);
                  } catch {
                    setJsonCopied(false);
                  }
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-black flex items-center gap-1.5 transition-colors"
              >
                {jsonCopied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>نسخ JSON</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setJsonAlertOpen(false)}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black transition-colors"
              >
                موافق / متابعة المعاينة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
