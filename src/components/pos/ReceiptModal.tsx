import React, { useEffect, useMemo, useState } from 'react';
import { Customer, Order } from '../../types';
import { usePos } from '../../context/PosContext';
import { getT } from '../../utils/translations';
import { generateQRMatrix } from '../../utils/zatca';
import { bluetoothPrinter, BluetoothPrinterState } from '../../utils/bluetoothPrinter';
import { BluetoothPrinterModal } from '../printer/BluetoothPrinterModal';
import { playSound } from '../../utils/audio';
import {
  generateAndDownloadDetailedInvoicePdf,
  downloadAndSendInvoiceViaWhatsApp,
  buildOrderWhatsAppSummaryText
} from '../../utils/pdfReport';
import { resolveOrderItemExpiryDate } from '../../utils/invoiceExpiry';
import { cleanPhoneForWhatsApp, openExternalLinkSafely } from '../../utils/remoteCatalog';
import {
  Printer,
  Share2,
  Check,
  X,
  Bluetooth,
  Loader2,
  FileText,
  Download,
  MessageCircle,
  Plus,
  Phone,
  UserCheck,
  TrendingUp
} from 'lucide-react';
import {
  buildProductCostMap,
  calculateOrderSalesMetrics
} from '../../utils/posLedgerMath';

interface ReceiptModalProps {
  order: Order;
  onClose: () => void;
  initialViewMode?: 'thermal' | 'detailed';
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  order,
  onClose,
  initialViewMode = 'thermal'
}) => {
  const { settings, updateSettings, currencySymbol, language, customers, products, addCustomer, linkCustomerToOrder } =
    usePos();
  const t = getT(language);
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [viewMode, setViewMode] = useState<'thermal' | 'detailed'>(initialViewMode);
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>(settings.receiptPaperWidth || '80mm');
  const [showMerchantProfit, setShowMerchantProfit] = useState(false);
  const [btPrinterState, setBtPrinterState] = useState<BluetoothPrinterState>(() =>
    bluetoothPrinter.getState()
  );
  const [showBtPrinterModal, setShowBtPrinterModal] = useState(false);
  const [btFeedback, setBtFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [sendingWaPdf, setSendingWaPdf] = useState(false);

  // Quick customer lookup/registration by phone directly on invoice for WhatsApp send
  const [linkedCustomer, setLinkedCustomer] = useState<Customer | null>(null);
  const [waPhoneInput, setWaPhoneInput] = useState('');
  const [showQuickRegForm, setShowQuickRegForm] = useState(false);
  const [quickRegName, setQuickRegName] = useState('');
  const [quickRegPhone, setQuickRegPhone] = useState('');

  const effectiveOrder = useMemo<Order>(() => {
    if (!linkedCustomer) return order;
    return {
      ...order,
      customerId: linkedCustomer.id,
      customerName: linkedCustomer.name,
      customerPhone: linkedCustomer.phone
    };
  }, [order, linkedCustomer]);

  const initialOrderPhone = useMemo(() => {
    if (order.customerPhone) return order.customerPhone;
    if (order.customerId) {
      return customers.find((c) => c.id === order.customerId)?.phone || '';
    }
    return '';
  }, [order.customerPhone, order.customerId, customers]);

  const matchedCustomerByPhone = useMemo(() => {
    const digits = waPhoneInput.replace(/\D+/g, '');
    if (digits.length < 6) return null;
    return (
      customers.find((c) => {
        const cDigits = (c.phone || '').replace(/\D+/g, '');
        return cDigits.length >= 6 && (cDigits === digits || cDigits.endsWith(digits) || digits.endsWith(cDigits));
      }) || null
    );
  }, [waPhoneInput, customers]);

  const waDigits = waPhoneInput.replace(/\D+/g, '');
  const isUnregisteredPhoneEntered = waDigits.length >= 6 && !matchedCustomerByPhone;

  const resolvedCustomerPhone = useMemo(() => {
    if (linkedCustomer?.phone) return linkedCustomer.phone;
    if (matchedCustomerByPhone?.phone) return matchedCustomerByPhone.phone;
    if (waPhoneInput.trim()) return waPhoneInput.trim();
    return initialOrderPhone;
  }, [linkedCustomer, matchedCustomerByPhone, waPhoneInput, initialOrderPhone]);

  useEffect(() => {
    setViewMode(initialViewMode);
    setLinkedCustomer(null);
    setShowQuickRegForm(false);
    setQuickRegName('');
    setQuickRegPhone('');
    setWaPhoneInput(initialOrderPhone);
  }, [initialViewMode, order.id, initialOrderPhone]);

  useEffect(() => {
    return bluetoothPrinter.subscribe(setBtPrinterState);
  }, []);

  // Generate QR matrix for SVG rendering
  const qrMatrix = useMemo(() => {
    return generateQRMatrix(order.zatcaQrString || order.orderNumber, 25);
  }, [order]);

  const orderSalesMetrics = useMemo(() => {
    const costMap = buildProductCostMap(products);
    const metrics = calculateOrderSalesMetrics(order, costMap);
    const pct = metrics.amount > 0 ? ((metrics.profit / metrics.amount) * 100).toFixed(1) : '0.0';
    return { ...metrics, profitPercent: pct };
  }, [order, products]);

  const taxLabel = useMemo(() => {
    if (!order.taxTotal || order.taxTotal <= 0) {
      return `${t.vat_tax} (0%)`;
    }
    const taxableBase = Math.max(0.01, order.subtotal - (order.discountTotal || 0));
    const rate = Math.round((order.taxTotal / taxableBase) * 1000) / 10;
    return rate > 0 ? `${t.vat_tax} (${rate}%)` : t.vat_tax;
  }, [order.taxTotal, order.subtotal, order.discountTotal, t.vat_tax]);

  const paymentMethodLabel = useMemo(() => {
    const method = effectiveOrder.paymentMethod;
    if (method === 'cash') return isAr ? 'نقداً (كاش)' : isFr ? 'Espèces' : 'Cash';
    if (method === 'card') return isAr ? 'بطاقة بنكية' : isFr ? 'Carte bancaire' : 'Card';
    if (method === 'credit') return isAr ? 'بالكريدي (آجل)' : isFr ? 'Crédit' : 'Credit';
    if (method === 'split') return isAr ? 'دفع مجزأ' : isFr ? 'Paiement mixte' : 'Split';
    return String(method || '').toUpperCase();
  }, [effectiveOrder.paymentMethod, isAr, isFr]);

  const totalItemsQty = useMemo(
    () => order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
    [order.items]
  );

  const itemExpiries = useMemo(
    () => order.items.map((it) => resolveOrderItemExpiryDate(it, products)),
    [order.items, products]
  );
  const hasAnyExpiryDate = useMemo(
    () => itemExpiries.some((exp) => Boolean(exp)),
    [itemExpiries]
  );

  const handlePrint = () => {
    window.print();
  };

  const executeBluetoothPrint = async () => {
    setBtFeedback(null);
    const res = await bluetoothPrinter.printOrderReceipt(
      effectiveOrder,
      { ...settings, receiptPaperWidth: paperWidth },
      currencySymbol,
      language
    );
    if (res.success) {
      playSound('success');
      setBtFeedback({
        ok: true,
        msg: isAr ? `تمت طباعة الفاتورة عبر البلوتوث (${paperWidth})` : `Printed via Bluetooth (${paperWidth})`
      });
    } else {
      playSound('error');
      setBtFeedback({
        ok: false,
        msg: res.error || (isAr ? 'فشل الطباعة عبر البلوتوث' : 'Bluetooth print failed')
      });
    }
    setTimeout(() => setBtFeedback(null), 4000);
  };

  const handleBluetoothPrintClick = async () => {
    if (!bluetoothPrinter.isConnected()) {
      setShowBtPrinterModal(true);
      return;
    }
    await executeBluetoothPrint();
  };

  const handleWhatsAppShare = (phoneOverride?: string, orderOverride?: Order) => {
    const targetOrder = orderOverride || effectiveOrder;
    const cleanPhone = cleanPhoneForWhatsApp(phoneOverride || resolvedCustomerPhone);
    const summaryText = buildOrderWhatsAppSummaryText(targetOrder, settings, currencySymbol, language);
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(summaryText)}`
      : `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
    openExternalLinkSafely(url);
  };

  const handleDownloadDetailedPdf = () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setBtFeedback(null);
    try {
      const res = generateAndDownloadDetailedInvoicePdf({
        order: effectiveOrder,
        settings,
        currencySymbol,
        language,
        products
      });
      playSound('success');
      setBtFeedback({
        ok: true,
        msg: isAr
          ? `تم تحميل الفاتورة بصيغة PDF بنجاح: ${res.filename}`
          : `Downloaded Invoice PDF: ${res.filename}`
      });
    } catch (err) {
      playSound('error');
      const msg = err instanceof Error ? err.message : '';
      setBtFeedback({
        ok: false,
        msg: isAr
          ? `تعذر إنشاء ملف PDF للفاتورة ${msg ? `(${msg})` : ''}`
          : `Failed to generate PDF ${msg ? `(${msg})` : ''}`
      });
    } finally {
      setDownloadingPdf(false);
      setTimeout(() => setBtFeedback(null), 4500);
    }
  };

  const handleDownloadPdfAndSendWhatsApp = async (phoneOverride?: string, orderOverride?: Order) => {
    if (sendingWaPdf) return;
    setSendingWaPdf(true);
    setBtFeedback(null);
    try {
      const targetOrder = orderOverride || effectiveOrder;
      const targetPhone = phoneOverride || resolvedCustomerPhone;
      const res = await downloadAndSendInvoiceViaWhatsApp({
        order: targetOrder,
        settings,
        currencySymbol,
        language,
        customerPhoneOverride: targetPhone,
        products
      });
      playSound('success');
      setBtFeedback({
        ok: true,
        msg:
          res.mode === 'native_file_share'
            ? isAr
              ? `تم تحميل ومشاركة الفاتورة PDF (${res.filename}) بنجاح`
              : `Shared Invoice PDF (${res.filename})`
            : res.phoneTargeted
            ? isAr
              ? `تم تحميل PDF (${res.filename}) وفتح واتساب الزبون — أرفق الملف واضغط إرسال`
              : `PDF downloaded (${res.filename}) & WhatsApp opened for customer`
            : isAr
            ? `تم تحميل PDF (${res.filename}) وفتح واتساب — اختر الزبون وأرفق الملف`
            : `PDF downloaded (${res.filename}) & WhatsApp opened`
      });
    } catch (err) {
      playSound('error');
      const msg = err instanceof Error ? err.message : '';
      setBtFeedback({
        ok: false,
        msg: isAr
          ? `تعذر تحميل وإرسال الفاتورة ${msg ? `(${msg})` : ''}`
          : `Failed to send PDF via WhatsApp ${msg ? `(${msg})` : ''}`
      });
    } finally {
      setSendingWaPdf(false);
      setTimeout(() => setBtFeedback(null), 5500);
    }
  };

  const handleRegisterAndSendWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = quickRegName.trim();
    const cleanPhone = quickRegPhone.trim();
    if (!cleanName || !cleanPhone) return;

    const existing = customers.find((c) => {
      const cDigits = (c.phone || '').replace(/\D+/g, '');
      const nDigits = cleanPhone.replace(/\D+/g, '');
      return cDigits.length >= 6 && cDigits === nDigits;
    });
    const customer = existing || addCustomer({ name: cleanName, phone: cleanPhone });
    linkCustomerToOrder(order.id, customer);
    setLinkedCustomer(customer);
    setWaPhoneInput(customer.phone);
    setShowQuickRegForm(false);
    setQuickRegName('');
    setQuickRegPhone('');

    const updatedOrder: Order = {
      ...order,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone
    };
    void handleDownloadPdfAndSendWhatsApp(customer.phone, updatedOrder);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 animate-in fade-in duration-150">
      <div
        className={`relative w-full transition-all duration-200 ${
          viewMode === 'detailed'
            ? 'max-w-3xl'
            : paperWidth === '58mm'
            ? 'max-w-[320px]'
            : 'max-w-sm'
        } bg-white text-black rounded-2xl shadow-lg border border-black/15 overflow-hidden flex flex-col max-h-[92vh]`}
      >
        {/* Actions Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-black/15 bg-white shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={handlePrint}
              className="px-2.5 py-1.5 text-xs font-bold bg-black hover:bg-neutral-800 text-white rounded-xl flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>
                {viewMode === 'detailed'
                  ? (isAr ? 'طباعة الفاتورة المفصلة' : 'Print Detailed Invoice')
                  : `${t.print_receipt} (${paperWidth})`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadDetailedPdf}
              disabled={downloadingPdf}
              className="px-2.5 py-1.5 text-xs font-bold bg-white hover:bg-neutral-100 disabled:opacity-60 text-black border border-black/25 rounded-xl flex items-center gap-1.5 transition-colors"
            >
              {downloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{downloadingPdf ? (isAr ? 'جاري التحميل...' : 'Saving...') : (isAr ? 'تحميل PDF' : 'Save PDF')}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPdfAndSendWhatsApp()}
              disabled={sendingWaPdf}
              className="px-2.5 py-1.5 text-xs font-bold bg-white hover:bg-neutral-100 disabled:opacity-60 text-black border border-black/25 rounded-xl flex items-center gap-1.5 transition-colors"
              title={isAr ? 'تحميل الفاتورة PDF وبعثها في واتساب مباشرة' : 'Download PDF & Send via WhatsApp'}
            >
              {sendingWaPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MessageCircle className="w-3.5 h-3.5" />
              )}
              <span>
                {sendingWaPdf
                  ? (isAr ? 'جاري التجهيز...' : 'Preparing...')
                  : (isAr ? 'PDF + واتساب' : 'PDF + WhatsApp')}
              </span>
            </button>
            <button
              type="button"
              onClick={handleBluetoothPrintClick}
              disabled={btPrinterState.status === 'printing'}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-60 border ${
                btPrinterState.status === 'connected' || btPrinterState.status === 'printing'
                  ? 'bg-black text-white border-black hover:bg-neutral-800'
                  : 'bg-white text-black border-black/25 hover:bg-neutral-100'
              }`}
              title={isAr ? 'طباعة مباشرة على طابعة البلوتوث الحرارية' : 'Direct Bluetooth ESC/POS Print'}
            >
              {btPrinterState.status === 'printing' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Bluetooth className="w-3.5 h-3.5" />
              )}
              <span>
                {btPrinterState.status === 'printing'
                  ? (isAr ? 'جاري الطباعة...' : 'Printing...')
                  : (isAr ? 'بلوتوث' : 'BT Print')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleWhatsAppShare()}
              className="p-1.5 text-black hover:bg-neutral-100 border border-black/20 rounded-xl transition-colors"
              title={t.share_whatsapp}
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Thermal vs Detailed Invoice Switcher */}
            <div className="flex items-center p-0.5 bg-white border border-black/20 rounded-lg text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setViewMode('thermal')}
                className={`px-2 py-1 rounded-md transition-colors flex items-center gap-1 ${
                  viewMode === 'thermal'
                    ? 'bg-black text-white'
                    : 'bg-white text-black hover:bg-neutral-100'
                }`}
              >
                <Printer className="w-3 h-3" />
                <span>{isAr ? 'إيصال حراري' : 'Thermal'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('detailed')}
                className={`px-2 py-1 rounded-md transition-colors flex items-center gap-1 ${
                  viewMode === 'detailed'
                    ? 'bg-black text-white'
                    : 'bg-white text-black hover:bg-neutral-100'
                }`}
              >
                <FileText className="w-3 h-3" />
                <span>{isAr ? 'فاتورة مفصلة' : 'Detailed'}</span>
              </button>
            </div>

            {/* Quick 80mm / 58mm Paper Switcher (only in thermal mode) */}
            {viewMode === 'thermal' && (
              <div className="flex items-center p-0.5 bg-white border border-black/20 rounded-lg text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setPaperWidth('80mm');
                    updateSettings({ receiptPaperWidth: '80mm' });
                  }}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    paperWidth === '80mm'
                      ? 'bg-black text-white'
                      : 'bg-white text-black hover:bg-neutral-100'
                  }`}
                >
                  80mm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaperWidth('58mm');
                    updateSettings({ receiptPaperWidth: '58mm' });
                  }}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    paperWidth === '58mm'
                      ? 'bg-black text-white'
                      : 'bg-white text-black hover:bg-neutral-100'
                  }`}
                >
                  58mm
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowMerchantProfit((prev) => !prev)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors flex items-center gap-1 ${
                showMerchantProfit
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-black/25 hover:bg-neutral-100'
              }`}
              title={isAr ? 'إظهار أو إخفاء تكلفة المبيعات والربح (نسخة التاجر)' : 'Toggle Merchant Cost & Profit Box'}
            >
              <TrendingUp className="w-3 h-3" />
              <span>{isAr ? 'التكلفة والربح' : 'Cost & Profit'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-black hover:bg-neutral-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Bluetooth Print Status Feedback Banner */}
        {btFeedback && (
          <div className="px-4 py-2 text-xs font-bold border-b border-black/15 bg-white text-black shrink-0">
            {btFeedback.msg}
          </div>
        )}

        {/* Quick Customer Phone Entry -> + زبون جديد (Name + Phone only) -> Direct WhatsApp Send */}
        <div className="px-4 py-2.5 border-b border-black/15 bg-white shrink-0 print:hidden space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[170px]">
              <Phone className="w-3.5 h-3.5 text-neutral-600 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="tel"
                dir="ltr"
                value={waPhoneInput}
                onChange={(e) => {
                  setWaPhoneInput(e.target.value);
                  if (showQuickRegForm) {
                    setQuickRegPhone(e.target.value);
                  }
                }}
                placeholder={isAr ? 'رقم هاتف الزبون لإرسال الفاتورة في واتساب...' : 'Customer phone for WhatsApp...'}
                className="w-full ps-8 pe-2.5 py-1.5 text-xs font-mono bg-white border border-black/25 rounded-xl text-black placeholder:text-neutral-500 focus:outline-hidden focus:ring-2 focus:ring-black"
              />
            </div>

            {(matchedCustomerByPhone || linkedCustomer) && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-black/25 text-black text-[11px] font-bold">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{(linkedCustomer || matchedCustomerByPhone)?.name}</span>
              </div>
            )}

            {isUnregisteredPhoneEntered && !showQuickRegForm && (
              <button
                type="button"
                onClick={() => {
                  setQuickRegPhone(waPhoneInput.trim());
                  setQuickRegName('');
                  setShowQuickRegForm(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-black flex items-center gap-1 transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? '+ زبون جديد' : '+ New Customer'}</span>
              </button>
            )}

            {waDigits.length >= 6 && !isUnregisteredPhoneEntered && (
              <button
                type="button"
                onClick={() => void handleDownloadPdfAndSendWhatsApp()}
                disabled={sendingWaPdf}
                className="px-3 py-1.5 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1 transition-colors shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{isAr ? 'إرسال في واتساب' : 'Send WhatsApp'}</span>
              </button>
            )}
          </div>

          {showQuickRegForm && (
            <form
              onSubmit={handleRegisterAndSendWhatsApp}
              className="p-2.5 rounded-xl bg-white border border-black/25 flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                required
                autoFocus
                value={quickRegName}
                onChange={(e) => setQuickRegName(e.target.value)}
                placeholder={isAr ? 'الاسم الكامل للزبون' : 'Customer Name'}
                className="flex-1 min-w-[130px] px-2.5 py-1.5 text-xs bg-white border border-black/25 rounded-lg text-black placeholder:text-neutral-500"
              />
              <input
                type="tel"
                required
                dir="ltr"
                value={quickRegPhone}
                onChange={(e) => setQuickRegPhone(e.target.value)}
                placeholder="06xxxxxxxx"
                className="w-36 px-2.5 py-1.5 text-xs font-mono bg-white border border-black/25 rounded-lg text-black placeholder:text-neutral-500"
              />
              <button
                type="submit"
                disabled={!quickRegName.trim() || !quickRegPhone.trim() || sendingWaPdf}
                className="px-3 py-1.5 rounded-lg bg-black hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{isAr ? 'تسجيل وإرسال واتساب' : 'Save & WhatsApp'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQuickRegForm(false)}
                className="p-1.5 text-black hover:bg-neutral-100 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        {/* Scrollable Receipt Body & Printable Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-white flex justify-center">
          {viewMode === 'detailed' ? (
            /* DETAILED ITEMIZED COMMERCIAL INVOICE — 100% PURE WHITE & BLACK */
            <div
              id="thermal-receipt-print"
              className="w-full max-w-2xl bg-white text-black border border-black rounded-2xl p-6 sm:p-8 font-sans select-text space-y-5"
            >
              {/* Invoice Top Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-dashed border-black">
                <div className="flex items-start gap-3">
                  {settings.storeLogo && (
                    <img
                      src={settings.storeLogo}
                      alt={settings.storeName}
                      className="w-14 h-14 object-contain rounded-lg border border-black p-1 shrink-0"
                    />
                  )}
                  <div>
                    <h2 className="text-xl font-bold text-black">{settings.storeName}</h2>
                    {settings.address && <p className="text-xs text-black mt-1">{settings.address}</p>}
                    {settings.phone && <p className="text-xs text-black font-mono mt-0.5">{settings.phone}</p>}
                    {(settings.taxNumber || settings.commercialRegistration) && (
                      <p className="text-[11px] text-black font-mono mt-1">
                        {settings.taxNumber ? `${t.tax_no}: ${settings.taxNumber}` : ''}
                        {settings.taxNumber && settings.commercialRegistration ? ' · ' : ''}
                        {settings.commercialRegistration ? `${t.cr_no}: ${settings.commercialRegistration}` : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-end">
                  <div className="text-sm font-bold text-black">
                    {settings.showSimplifiedTaxInvoiceLabel === true
                      ? t.tax_invoice
                      : isAr
                      ? 'فاتورة مفصلة'
                      : 'Detailed Invoice'}
                  </div>
                  <div className="text-base font-bold font-mono text-black mt-1">
                    {effectiveOrder.orderNumber}
                  </div>
                  <div className="text-xs text-black font-mono mt-0.5">
                    {new Date(effectiveOrder.date).toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR')}{' '}
                    {new Date(effectiveOrder.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>

              {(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() && (
                <div className="px-4 py-2 border border-dashed border-black text-black text-xs font-bold text-center">
                  {settings.receiptHeaderMsg}
                </div>
              )}

              {/* Customer & Cashier Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 border-y border-dashed border-black text-xs">
                <div>
                  <div className="text-[11px] text-black">{t.customer_name}</div>
                  <div className="font-bold text-black mt-0.5">
                    {effectiveOrder.customerName || (isAr ? 'عميل عام' : 'Walk-in Customer')}
                  </div>
                  {effectiveOrder.customerPhone && (
                    <div className="text-[10px] font-mono text-black mt-0.5">{effectiveOrder.customerPhone}</div>
                  )}
                  {effectiveOrder.customerAddress && (
                    <div className="text-[10px] text-black mt-0.5">{effectiveOrder.customerAddress}</div>
                  )}
                </div>
                <div>
                  <div className="text-[11px] text-black">{t.cashier}</div>
                  <div className="font-bold text-black mt-0.5">{order.cashierName || '-'}</div>
                </div>
                <div>
                  <div className="text-[11px] text-black">{isAr ? 'طريقة الدفع' : 'Payment'}</div>
                  <div className="font-bold text-black mt-0.5">{paymentMethodLabel}</div>
                  {order.paymentMethod === 'split' && order.splitDetails && (
                    <div className="text-[10px] font-mono text-black mt-0.5">
                      {isAr ? 'كاش:' : 'Cash:'} {(order.splitDetails.cash || 0).toFixed(2)} ·{' '}
                      {isAr ? 'بطاقة:' : 'Card:'} {((order.splitDetails.card || 0) + (order.splitDetails.applePay || 0)).toFixed(2)}
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-[11px] text-black">{isAr ? 'عدد الأصناف' : 'Line Items'}</div>
                  <div className="font-bold font-mono tabular-nums text-black mt-0.5">
                    {order.items.length} ({totalItemsQty} {isAr ? 'قطعة' : 'qty'})
                  </div>
                </div>
              </div>

              {order.note?.trim() && (
                <div className="px-3 py-2 border border-dashed border-black text-xs text-black">
                  <span className="font-bold">{isAr ? 'ملاحظات:' : 'Notes:'}</span> {order.note}
                </div>
              )}

              {/* Detailed Products & Prices Table */}
              <div className="border-y border-black overflow-hidden">
                <table className="w-full text-start border-collapse text-xs detailed-invoice-table">
                  <thead className="text-black font-bold border-b border-dashed border-black">
                    <tr>
                      <th className="py-2 px-2 text-start detailed-col-sep">#</th>
                      <th className="py-2 px-2 text-start detailed-col-sep">{isAr ? 'المنتج' : 'Product'}</th>
                      {hasAnyExpiryDate && (
                        <th className="py-2 px-2 text-center whitespace-nowrap detailed-col-sep">
                          {isAr ? 'تاريخ الصلاحية' : isFr ? 'Expiration' : 'Expiry'}
                        </th>
                      )}
                      <th className="py-2 px-2 text-center detailed-col-sep">{isAr ? 'الكمية' : 'Qty'}</th>
                      <th className="py-2 px-2 text-end detailed-col-sep">{isAr ? 'الثمن' : 'Unit Price'}</th>
                      <th className="py-2 px-2 text-end detailed-col-sep">{t.discount}</th>
                      <th className="py-2 px-2 text-end">{t.total}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((it, idx) => (
                      <tr key={idx} className="border-b border-dashed border-black last:border-b-0">
                        <td className="py-2 px-2 font-mono tabular-nums text-black detailed-col-sep">{idx + 1}</td>
                        <td className="py-2 px-2 detailed-col-sep">
                          <div className="font-bold text-black">{it.productName}</div>
                          {(it.variantName || (it.modifiers && it.modifiers.length > 0)) && (
                            <div className="text-[10px] text-black mt-0.5">
                              {it.variantName}
                              {it.modifiers && it.modifiers.length > 0 ? ` · ${it.modifiers.join(', ')}` : ''}
                            </div>
                          )}
                        </td>
                        {hasAnyExpiryDate && (
                          <td className="py-2 px-2 text-center font-mono tabular-nums whitespace-nowrap text-black detailed-col-sep">
                            {itemExpiries[idx] || ''}
                          </td>
                        )}
                        <td className="py-2 px-2 text-center font-mono font-bold tabular-nums text-black detailed-col-sep">
                          {it.quantity}
                        </td>
                        <td className="py-2 px-2 text-end font-mono tabular-nums text-black detailed-col-sep">
                          {it.price.toFixed(2)} {currencySymbol}
                        </td>
                        <td className="py-2 px-2 text-end font-mono tabular-nums text-black detailed-col-sep">
                          {it.discount > 0 ? `-${it.discount.toFixed(2)} ${currencySymbol}` : '-'}
                        </td>
                        <td className="py-2 px-2 text-end font-mono font-bold tabular-nums text-black">
                          {it.total.toFixed(2)} {currencySymbol}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Financial Totals & QR */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-6 pt-2">
                <div className="flex items-center gap-3">
                  <div className="p-2 border border-black shrink-0">
                    <svg
                      viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                      className="w-20 h-20"
                      shapeRendering="crispEdges"
                    >
                      {qrMatrix.map((row, rIdx) =>
                        row.map((cell, cIdx) =>
                          cell ? (
                            <rect
                              key={`${rIdx}-${cIdx}`}
                              x={cIdx}
                              y={rIdx}
                              width="1"
                              height="1"
                              fill="#000000"
                            />
                          ) : null
                        )
                      )}
                    </svg>
                  </div>
                  <div className="text-[11px] text-black space-y-1">
                    <div className="font-bold text-black">
                      {isAr ? 'فاتورة معتمدة' : 'Certified Invoice'}
                    </div>
                    {(settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() && (
                      <div className="whitespace-pre-line leading-relaxed text-black">{settings.receiptFooterMsg}</div>
                    )}
                  </div>
                </div>

                <div className="w-full sm:w-64 space-y-1.5 text-xs text-black">
                  <div className="flex justify-between py-0.5">
                    <span>{t.subtotal}:</span>
                    <span className="font-mono tabular-nums font-bold">
                      {order.subtotal.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                  {order.discountTotal > 0 && (
                    <div className="flex justify-between py-0.5 font-bold">
                      <span>{t.discount}:</span>
                      <span className="font-mono tabular-nums">
                        -{order.discountTotal.toFixed(2)} {currencySymbol}
                      </span>
                    </div>
                  )}
                  {settings.showTaxOnInvoice === true && (
                    <div className="flex justify-between py-0.5">
                      <span>{taxLabel}:</span>
                      <span className="font-mono tabular-nums font-bold">
                        {order.taxTotal.toFixed(2)} {currencySymbol}
                      </span>
                    </div>
                  )}
                  {typeof order.deliveryFee === 'number' && order.deliveryFee > 0 && (
                    <div className="flex justify-between py-0.5 font-bold">
                      <span>{isAr ? `التوصيل (${order.deliveryZoneName || 'توصيل'}):` : `Delivery (${order.deliveryZoneName || ''}):`}</span>
                      <span className="font-mono tabular-nums">
                        +{order.deliveryFee.toFixed(2)} {currencySymbol}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[17px] font-bold py-2 mt-1 border-y-2 border-black text-black">
                    <span>{t.total_to_pay}:</span>
                    <span className="font-mono tabular-nums">
                      {order.grandTotal.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                  {order.amountTendered && order.amountTendered > order.grandTotal && (
                    <div className="pt-1 text-[11px] text-black flex justify-between font-mono tabular-nums">
                      <span>{t.amount_received}: {order.amountTendered.toFixed(2)}</span>
                      <span>{t.change_due}: {order.changeAmount?.toFixed(2)}</span>
                    </div>
                  )}
                  {showMerchantProfit && (
                    <div className="mt-2 border border-black p-2 text-center text-xs space-y-1">
                      <div className="flex justify-between">
                        <span>{isAr ? 'تكلفة المبيعات:' : 'Sales Cost:'}</span>
                        <span className="font-mono font-bold">
                          {orderSalesMetrics.cost.toFixed(2)} {currencySymbol}
                        </span>
                      </div>
                      <div className="flex justify-between font-bold">
                        <span>{isAr ? 'الربح الصافي:' : 'Net Profit:'}</span>
                        <span className="font-mono">
                          {orderSalesMetrics.profit.toFixed(2)} {currencySymbol} ({orderSalesMetrics.profitPercent}%)
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* THERMAL RECEIPT — 100% PURE WHITE (#FFFFFF) & BLACK (#000000) WITH FULL DETAILS */
            <div
              id="thermal-receipt-print"
              className={`w-full bg-white text-black border border-black font-sans select-text transition-all ${
                paperWidth === '58mm'
                  ? 'print-paper-58mm max-w-[260px] p-2.5 text-[10px]'
                  : 'print-paper-80mm max-w-[80mm] p-4 text-[13px]'
              }`}
            >
              {/* Store Name & Info */}
              <div className="text-center pb-2.5">
                {settings.storeLogo && (
                  <img
                    src={settings.storeLogo}
                    alt={settings.storeName}
                    className="w-12 h-12 object-contain mx-auto mb-1.5"
                  />
                )}
                <div className="text-[20px] font-bold leading-tight text-black">
                  {settings.storeName}
                </div>
                {(settings.address || settings.phone) && (
                  <div className="text-[12px] text-black mt-1 leading-snug">
                    {settings.address}
                    {settings.phone ? (
                      <>
                        {settings.address ? <br /> : null}
                        <span className="font-mono">Tel: {settings.phone}</span>
                      </>
                    ) : null}
                  </div>
                )}
                {(settings.taxNumber || settings.commercialRegistration) && (
                  <div className="text-[10.5px] text-black font-mono mt-0.5">
                    {settings.taxNumber ? `${t.tax_no}: ${settings.taxNumber}` : ''}
                    {settings.taxNumber && settings.commercialRegistration ? ' · ' : ''}
                    {settings.commercialRegistration ? `${t.cr_no}: ${settings.commercialRegistration}` : ''}
                  </div>
                )}
                {settings.showSimplifiedTaxInvoiceLabel === true && (
                  <div className="mt-1.5 inline-block px-2 py-0.5 border border-black text-[10px] font-bold">
                    {t.tax_invoice}
                  </div>
                )}
                {(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() && (
                  <div className="mt-2 px-2 py-1 border border-dashed border-black text-[11px] font-bold text-black leading-snug">
                    {settings.receiptHeaderMsg}
                  </div>
                )}
              </div>

              {/* Invoice Info Bar */}
              <div className="border-y border-dashed border-black py-2 mb-2.5 space-y-1 text-[11.5px]">
                <div className="flex justify-between gap-2">
                  <span>
                    {isAr ? 'فاتورة:' : `${t.invoice_no}:`}{' '}
                    <span className="font-bold font-mono">{effectiveOrder.orderNumber}</span>
                  </span>
                  <span className="font-mono">
                    {new Date(effectiveOrder.date).toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR')}{' '}
                    {new Date(effectiveOrder.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-[11px]">
                  <span>
                    {t.cashier}: <span className="font-bold">{order.cashierName || '-'}</span>
                  </span>
                  <span>
                    {isAr ? 'الدفع:' : 'Pay:'} <span className="font-bold">{paymentMethodLabel}</span>
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-[11px]">
                  <span>
                    {t.customer_name}:{' '}
                    <span className="font-bold">
                      {effectiveOrder.customerName || (isAr ? 'عميل عام' : 'Walk-in')}
                    </span>
                  </span>
                  {effectiveOrder.customerPhone && (
                    <span className="font-mono">{effectiveOrder.customerPhone}</span>
                  )}
                </div>
                {effectiveOrder.customerAddress && (
                  <div className="text-[10.5px]">
                    {isAr ? 'العنوان:' : 'Address:'} {effectiveOrder.customerAddress}
                  </div>
                )}
                {order.note?.trim() && (
                  <div className="text-[10.5px]">
                    {isAr ? 'ملاحظات:' : 'Notes:'} {order.note}
                  </div>
                )}
              </div>

              {/* 4-Column Items Table: المنتج | الكمية | الثمن | المجموع */}
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-dashed border-black font-bold">
                    <th className="py-1.5 text-start">{isAr ? 'المنتج' : t.item}</th>
                    <th className="py-1.5 text-center">{isAr ? 'الكمية' : t.qty}</th>
                    <th className="py-1.5 text-end">{isAr ? 'الثمن' : 'Price'}</th>
                    <th className="py-1.5 text-end">{isAr ? 'المجموع' : t.total}</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((it, idx) => (
                    <tr key={idx} className="border-b border-dashed border-black">
                      <td className="py-1.5 pe-1 font-medium leading-tight">
                        <div>{it.productName}</div>
                        {(it.variantName || (it.modifiers && it.modifiers.length > 0)) && (
                          <div className="text-[10px]">
                            {it.variantName}
                            {it.modifiers && it.modifiers.length > 0 ? ` · ${it.modifiers.join(', ')}` : ''}
                          </div>
                        )}
                        {it.discount > 0 && (
                          <div className="text-[10px] font-mono">
                            {t.discount}: -{it.discount.toFixed(2)} {currencySymbol}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 text-center font-mono font-bold tabular-nums">
                        {it.quantity}
                      </td>
                      <td className="py-1.5 text-end font-mono tabular-nums">
                        {it.price.toFixed(2)}
                      </td>
                      <td className="py-1.5 text-end font-mono font-bold tabular-nums">
                        {it.total.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals Section */}
              <div className="mt-2.5 text-[12.5px] space-y-1">
                <div className="flex justify-between py-0.5 text-[11px]">
                  <span>{isAr ? 'عدد الأصناف / القطع:' : 'Items / Qty:'}</span>
                  <span className="font-mono tabular-nums font-bold">
                    {order.items.length} / {totalItemsQty}
                  </span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span>{isAr ? 'المبلغ الإجمالي:' : `${t.subtotal}:`}</span>
                  <span className="font-mono tabular-nums font-bold">
                    {order.subtotal.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                {order.discountTotal > 0 && (
                  <div className="flex justify-between py-0.5 font-bold">
                    <span>{t.discount}:</span>
                    <span className="font-mono tabular-nums">
                      -{order.discountTotal.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                )}
                {settings.showTaxOnInvoice === true && (
                  <div className="flex justify-between py-0.5">
                    <span>{taxLabel}:</span>
                    <span className="font-mono tabular-nums">
                      {order.taxTotal.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                )}
                {typeof order.deliveryFee === 'number' && order.deliveryFee > 0 && (
                  <div className="flex justify-between py-0.5 font-bold">
                    <span>{isAr ? `التوصيل (${order.deliveryZoneName || 'توصيل'}):` : `Delivery (${order.deliveryZoneName || ''}):`}</span>
                    <span className="font-mono tabular-nums">
                      +{order.deliveryFee.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center font-bold text-[17px] border-y-2 border-black mt-1.5 py-2">
                  <span>{isAr ? 'الصافي للدفع:' : `${t.total_to_pay}:`}</span>
                  <span className="font-mono tabular-nums">
                    {order.grandTotal.toFixed(2)} {currencySymbol}
                  </span>
                </div>
              </div>

              {/* Optional Merchant Cost & Profit Box */}
              {showMerchantProfit && (
                <div className="mt-2.5 border border-black p-2 text-[12px] text-center space-y-1">
                  <div className="flex justify-between">
                    <span>{isAr ? 'تكلفة المبيعات:' : 'Sales Cost:'}</span>
                    <span className="font-mono font-bold">
                      {orderSalesMetrics.cost.toFixed(2)} {currencySymbol}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span>{isAr ? 'الربح الصافي:' : 'Net Profit:'}</span>
                    <span className="font-mono">
                      {orderSalesMetrics.profit.toFixed(2)} {currencySymbol} ({orderSalesMetrics.profitPercent}%)
                    </span>
                  </div>
                </div>
              )}

              {/* Payment & Change */}
              <div className="py-2 border-b border-dashed border-black text-[11px] space-y-0.5">
                <div className="flex justify-between">
                  <span>{isAr ? 'طريقة الدفع:' : 'Payment:'}</span>
                  <span className="font-bold">{paymentMethodLabel}</span>
                </div>
                {order.paymentMethod === 'split' && order.splitDetails && (
                  <div className="flex justify-between font-mono text-[10.5px]">
                    <span>{isAr ? 'تفصيل الدفع:' : 'Split:'}</span>
                    <span>
                      {isAr ? 'كاش:' : 'Cash:'} {(order.splitDetails.cash || 0).toFixed(2)} ·{' '}
                      {isAr ? 'بطاقة:' : 'Card:'} {((order.splitDetails.card || 0) + (order.splitDetails.applePay || 0)).toFixed(2)}
                    </span>
                  </div>
                )}
                {order.amountTendered && order.amountTendered > order.grandTotal && (
                  <>
                    <div className="flex justify-between">
                      <span>{t.amount_received}:</span>
                      <span className="font-mono">{order.amountTendered.toFixed(2)} {currencySymbol}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>{t.change_due}:</span>
                      <span className="font-mono">{order.changeAmount?.toFixed(2)} {currencySymbol}</span>
                    </div>
                  </>
                )}
                {order.pointsRedeemed && order.pointsRedeemed > 0 && (
                  <div className="flex justify-between font-bold pt-0.5">
                    <span>{isAr ? 'النقاط المستبدلة:' : 'Points redeemed:'}</span>
                    <span>-{order.pointsRedeemed} pts</span>
                  </div>
                )}
                {order.pointsEarned && order.pointsEarned > 0 && (
                  <div className="flex justify-between font-bold pt-0.5">
                    <span>{isAr ? 'النقاط المكتسبة:' : 'Points earned:'}</span>
                    <span>+{order.pointsEarned} pts</span>
                  </div>
                )}
              </div>

              {/* ZATCA Simplified E-Invoice QR Code */}
              <div className="py-3 flex flex-col items-center justify-center">
                <div className="p-1.5 border border-black">
                  <svg
                    viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                    className="w-24 h-24"
                    shapeRendering="crispEdges"
                  >
                    {qrMatrix.map((row, rIdx) =>
                      row.map((cell, cIdx) =>
                        cell ? (
                          <rect
                            key={`${rIdx}-${cIdx}`}
                            x={cIdx}
                            y={rIdx}
                            width="1"
                            height="1"
                            fill="#000000"
                          />
                        ) : null
                      )
                    )}
                  </svg>
                </div>
                <div className="text-[10px] text-black font-mono mt-1">
                  {isAr ? 'فاتورة معتمدة إلكترونياً' : 'ZATCA E-Invoice Certified'}
                </div>
              </div>

              {/* Footer note */}
              <div className="text-center mt-2 pt-2 border-t border-dashed border-black text-[12px] text-black whitespace-pre-line leading-relaxed">
                {(settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim()
                  ? settings.receiptFooterMsg
                  : isAr
                  ? 'شكراً لتسوقكم معنا!'
                  : 'Thank you for your visit!'}
              </div>
            </div>
          )}
        </div>

        {/* Footer Done Button */}
        <div className="p-4 border-t border-black/15 bg-white shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-2xl font-bold text-white bg-black hover:bg-neutral-800 transition-colors flex items-center justify-center gap-2"
          >
            <Check className="w-5 h-5" />
            <span>{isAr ? 'تم - طلب جديد' : isFr ? 'Terminé - Nouvelle vente' : 'Done - New Order'}</span>
          </button>
        </div>
      </div>

      {/* Bluetooth Printer Pairing Modal */}
      <BluetoothPrinterModal
        isOpen={showBtPrinterModal}
        onClose={() => setShowBtPrinterModal(false)}
        onConnectedAndPrint={async () => {
          setShowBtPrinterModal(false);
          await executeBluetoothPrint();
        }}
      />
    </div>
  );
};
