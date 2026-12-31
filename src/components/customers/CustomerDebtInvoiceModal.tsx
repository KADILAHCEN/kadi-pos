import React, { useEffect, useMemo, useState } from 'react';
import { usePos } from '../../context/PosContext';
import { Customer } from '../../types';
import { buildCustomerDebtInvoiceData } from '../../utils/debtInvoice';
import {
  generateAndDownloadCustomerDebtInvoicePdf,
  downloadAndSendDebtInvoiceViaWhatsApp
} from '../../utils/pdfReport';
import { bluetoothPrinter, BluetoothPrinterState } from '../../utils/bluetoothPrinter';
import { BluetoothPrinterModal } from '../printer/BluetoothPrinterModal';
import { playSound } from '../../utils/audio';
import {
  Printer,
  Bluetooth,
  Download,
  Copy,
  Check,
  X,
  FileText,
  Receipt,
  Loader2,
  AlertTriangle,
  Phone,
  Calendar,
  ShoppingBag,
  ArrowDownRight,
  CheckCircle2,
  MessageCircle
} from 'lucide-react';

interface CustomerDebtInvoiceModalProps {
  customer: Customer;
  onClose: () => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export const CustomerDebtInvoiceModal: React.FC<CustomerDebtInvoiceModalProps> = ({
  customer,
  onClose
}) => {
  const { creditTransactions, orders, products, settings, currencySymbol, language, updateSettings } =
    usePos();
  const isAr = language === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const locale = isAr ? 'ar-MA' : language === 'fr' ? 'fr-MA' : 'en-US';

  const [viewMode, setViewMode] = useState<'detailed' | 'thermal'>('detailed');
  const [printerState, setPrinterState] = useState<BluetoothPrinterState>(() =>
    bluetoothPrinter.getState()
  );
  const [showBtPrinterModal, setShowBtPrinterModal] = useState(false);
  const [statusToast, setStatusToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [sendingWaPdf, setSendingWaPdf] = useState(false);
  const [periodStartDate, setPeriodStartDate] = useState('');
  const [periodEndDate, setPeriodEndDate] = useState('');

  useEffect(() => {
    return bluetoothPrinter.subscribe(setPrinterState);
  }, []);

  const invoiceData = useMemo(
    () =>
      buildCustomerDebtInvoiceData(
        customer,
        creditTransactions,
        orders,
        language,
        {
          startDate: periodStartDate || undefined,
          endDate: periodEndDate || undefined
        },
        products
      ),
    [customer, creditTransactions, orders, language, periodStartDate, periodEndDate, products]
  );

  const hasAnyExpiryDate = useMemo(
    () => invoiceData.purchaseItems.some((item) => Boolean(item.expiryDate?.trim())),
    [invoiceData.purchaseItems]
  );

  const periodLabel = invoiceData.isFilteredByPeriod
    ? `${invoiceData.periodStart || '...'} → ${invoiceData.periodEnd || '...'}`
    : isAr
    ? 'جميع الفترات'
    : language === 'fr'
    ? 'Toutes périodes'
    : 'All Dates';

  const paperWidth = settings.receiptPaperWidth || '80mm';
  const isBtConnected =
    printerState.status === 'connected' || printerState.status === 'printing';
  const isPrintingBt = printerState.status === 'printing';

  const issueDateStr = new Date().toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const formatShortDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(locale, {
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return iso;
    }
  };

  const showToast = (type: 'success' | 'error', message: string) => {
    setStatusToast({ type, message });
    setTimeout(() => {
      setStatusToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // Hidden iframe print — works reliably inside preview iframes & long tables without window.open or dark-mode artifacts
  const handleSystemPrint = () => {
    const isThermal = viewMode === 'thermal';
    const pageRule = isThermal
      ? `@page { size: ${paperWidth === '58mm' ? '58mm' : '80mm'} auto; margin: 3mm; }`
      : `@page { size: A4 portrait; margin: 12mm; }`;

    const detailedColCount = hasAnyExpiryDate ? 7 : 6;
    const purchaseRowsHtml =
      invoiceData.purchaseItems.length === 0
        ? `<tr><td colspan="${isThermal ? 3 : detailedColCount}" style="text-align:center;padding:14px;color:#000000;">${
            isAr ? 'لا توجد مشتريات مسجلة على الحساب' : 'No credit purchases recorded'
          }</td></tr>`
        : invoiceData.purchaseItems
            .map((item) => {
              if (isThermal) {
                return `
                  <tr>
                    <td style="padding:5px 2px;border-bottom:1px dashed #000000;color:#000000;">
                      <div style="font-weight:700;font-size:11px;color:#000000;">${escapeHtml(item.description)}</div>
                      <div style="font-size:9px;color:#000000;">${escapeHtml(
                        formatShortDate(item.date)
                      )} · ${escapeHtml(item.sourceLabel)}</div>
                    </td>
                    <td style="padding:5px 2px;border-bottom:1px dashed #000000;text-align:center;font-family:monospace;font-size:11px;color:#000000;">
                      ${item.quantity} × ${item.unitPrice.toFixed(2)}
                    </td>
                    <td style="padding:5px 2px;border-bottom:1px dashed #000000;text-align:end;font-family:monospace;font-weight:700;font-size:11px;color:#000000;">
                      ${item.total.toFixed(2)}
                    </td>
                  </tr>
                `;
              }
              return `
                <tr style="background:#ffffff;">
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;border-inline-end:1px solid #d1d5db;font-size:11px;color:#000000;">
                    ${escapeHtml(formatShortDate(item.date))}
                  </td>
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;border-inline-end:1px solid #d1d5db;font-size:10px;font-family:monospace;color:#000000;">
                    ${escapeHtml(item.sourceLabel)}
                  </td>
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;border-inline-end:1px solid #d1d5db;font-size:12px;font-weight:600;color:#000000;">
                    ${escapeHtml(item.description)}
                    ${
                      item.discount > 0
                        ? `<div style="font-size:10px;color:#000000;">${
                            isAr ? 'خصم:' : 'Disc:'
                          } -${item.discount.toFixed(2)} ${escapeHtml(currencySymbol)}</div>`
                        : ''
                    }
                  </td>
                  ${
                    hasAnyExpiryDate
                      ? `<td style="padding:8px 6px;border-bottom:1px dashed #000000;border-inline-end:1px solid #d1d5db;text-align:center;font-family:monospace;font-size:11px;white-space:nowrap;color:#000000;">
                          ${escapeHtml(item.expiryDate || '')}
                        </td>`
                      : ''
                  }
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;border-inline-end:1px solid #d1d5db;text-align:center;font-family:monospace;font-size:12px;color:#000000;">
                    ${item.quantity}
                  </td>
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;border-inline-end:1px solid #d1d5db;text-align:center;font-family:monospace;font-size:12px;color:#000000;">
                    ${item.unitPrice.toFixed(2)}
                  </td>
                  <td style="padding:8px 6px;border-bottom:1px dashed #000000;text-align:end;font-family:monospace;font-weight:700;font-size:12px;color:#000000;">
                    ${item.total.toFixed(2)} ${escapeHtml(currencySymbol)}
                  </td>
                </tr>
              `;
            })
            .join('');

    const paymentsHtml =
      invoiceData.paymentItems.length > 0
        ? `
          <div style="margin-top:16px;">
            <div style="font-weight:800;font-size:${isThermal ? '11px' : '13px'};margin-bottom:6px;color:#000000;">
              ${isAr ? 'الدفعات المسددة سابقاً:' : 'Recorded Payments:'}
            </div>
            <table style="width:100%;border-collapse:collapse;">
              ${invoiceData.paymentItems
                .map(
                  (p) => `
                  <tr>
                    <td style="padding:5px 4px;border-bottom:1px dashed #000000;font-size:${
                      isThermal ? '10px' : '11px'
                    };color:#000000;">
                      ${escapeHtml(formatShortDate(p.date))} — ${escapeHtml(p.notes)}
                    </td>
                    <td style="padding:5px 4px;border-bottom:1px dashed #000000;text-align:end;font-family:monospace;font-weight:700;color:#000000;font-size:${
                      isThermal ? '11px' : '12px'
                    };">
                      -${p.amount.toFixed(2)} ${escapeHtml(currencySymbol)}
                    </td>
                  </tr>
                `
                )
                .join('')}
            </table>
          </div>
        `
        : '';

    const html = `<!DOCTYPE html>
      <html lang="${isAr ? 'ar' : language}" dir="${dir}">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(
          isAr ? `فاتورة الدين - ${customer.name}` : `Debt Invoice - ${customer.name}`
        )}</title>
        <style>
          ${pageRule}
          * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body {
            margin: 0;
            padding: ${isThermal ? '4px' : '8px'};
            font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
            color: #000000;
            background: #ffffff;
            direction: ${dir};
          }
          table { width: 100%; border-collapse: collapse; }
        </style>
      </head>
      <body>
        <div style="max-width:${isThermal ? (paperWidth === '58mm' ? '54mm' : '74mm') : '100%'};margin:0 auto;background:#ffffff;color:#000000;">
          <div style="text-align:center;padding-bottom:12px;border-bottom:2px solid #000000;">
            ${
              settings.storeLogo &&
              (settings.storeLogo.startsWith('data:image/') || settings.storeLogo.startsWith('https://'))
                ? `<img src="${escapeHtml(settings.storeLogo)}" alt="${escapeHtml(
                    settings.storeName
                  )}" style="width:${isThermal ? '42px' : '58px'};height:${
                    isThermal ? '42px' : '58px'
                  };object-fit:contain;margin:0 auto 6px;display:block;border-radius:8px;" />`
                : ''
            }
            <div style="font-size:${isThermal ? '15px' : '22px'};font-weight:900;color:#000000;">${escapeHtml(
      settings.storeName
    )}</div>
            ${
              settings.address
                ? `<div style="font-size:${isThermal ? '10px' : '12px'};color:#000000;margin-top:2px;">${escapeHtml(
                    settings.address
                  )}</div>`
                : ''
            }
            ${
              settings.phone
                ? `<div style="font-size:${isThermal ? '10px' : '12px'};color:#000000;font-family:monospace;">${escapeHtml(
                    settings.phone
                  )}</div>`
                : ''
            }
            <div style="display:inline-block;margin-top:8px;padding:4px 12px;border:1px solid #000000;background:#ffffff;color:#000000;font-weight:900;font-size:${
              isThermal ? '11px' : '14px'
            };">
              ${isAr ? 'فاتورة الدين بتفاصيل المشتريات' : 'Customer Debt Invoice (Itemized)'}
            </div>
            ${
              (settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim()
                ? `<div style="margin-top:8px;padding:5px 10px;border:1px dashed #000000;background:#ffffff;color:#000000;font-weight:700;font-size:${
                    isThermal ? '10px' : '12px'
                  };">${escapeHtml(settings.receiptHeaderMsg)}</div>`
                : ''
            }
          </div>

          <div style="margin:12px 0;padding:10px;border:1px solid #000000;background:#ffffff;font-size:${
            isThermal ? '10px' : '12px'
          };color:#000000;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span><strong>${isAr ? 'الزبون:' : 'Customer:'}</strong> ${escapeHtml(
      customer.name
    )}</span>
              <span style="font-family:monospace;">${escapeHtml(customer.phone)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;color:#000000;font-size:${
              isThermal ? '9px' : '11px'
            };">
              <span>${isAr ? 'تاريخ الطباعة:' : 'Issued:'} ${escapeHtml(issueDateStr)}</span>
              <span>${isAr ? 'الفترة:' : language === 'fr' ? 'Période:' : 'Period:'} ${escapeHtml(
      periodLabel
    )}</span>
              <span>${isAr ? 'الفواتير / البنود:' : 'Invoices/Items:'} ${
      invoiceData.ordersCount
    } / ${invoiceData.purchaseItems.length}</span>
            </div>
          </div>

          <div style="font-weight:800;font-size:${
            isThermal ? '11px' : '13px'
          };margin-bottom:6px;color:#000000;">
            ${isAr ? 'تفاصيل المشتريات على الحساب:' : 'Credit Purchases Details:'}
          </div>

          <table>
            <thead>
              <tr style="background:#ffffff;color:#000000;border-top:1px solid #000000;border-bottom:2px solid #000000;font-size:${
                isThermal ? '10px' : '11px'
              };">
                ${
                  isThermal
                    ? `
                      <th style="padding:5px 3px;text-align:start;color:#000000;">${
                        isAr ? 'المنتج' : 'Item'
                      }</th>
                      <th style="padding:5px 3px;text-align:center;color:#000000;">${
                        isAr ? 'ك × ث' : 'Qty×Price'
                      }</th>
                      <th style="padding:5px 3px;text-align:end;color:#000000;">${
                        isAr ? 'المجموع' : 'Total'
                      }</th>
                    `
                    : `
                      <th style="padding:8px 6px;text-align:start;color:#000000;border-inline-end:1px solid #d1d5db;">${
                        isAr ? 'التاريخ' : 'Date'
                      }</th>
                      <th style="padding:8px 6px;text-align:start;color:#000000;border-inline-end:1px solid #d1d5db;">${
                        isAr ? 'رقم الفاتورة' : 'Ref'
                      }</th>
                      <th style="padding:8px 6px;text-align:start;color:#000000;border-inline-end:1px solid #d1d5db;">${
                        isAr ? 'السلعة / البيان' : 'Item Description'
                      }</th>
                      ${
                        hasAnyExpiryDate
                          ? `<th style="padding:8px 6px;text-align:center;color:#000000;white-space:nowrap;border-inline-end:1px solid #d1d5db;">${
                              isAr ? 'تاريخ الصلاحية' : language === 'fr' ? 'Expiration' : 'Expiry'
                            }</th>`
                          : ''
                      }
                      <th style="padding:8px 6px;text-align:center;color:#000000;border-inline-end:1px solid #d1d5db;">${
                        isAr ? 'الكمية' : 'Qty'
                      }</th>
                      <th style="padding:8px 6px;text-align:center;color:#000000;border-inline-end:1px solid #d1d5db;">${
                        isAr ? 'ثمن الوحدة' : 'Unit Price'
                      }</th>
                      <th style="padding:8px 6px;text-align:end;color:#000000;">${
                        isAr ? 'المجموع' : 'Total'
                      }</th>
                    `
                }
              </tr>
            </thead>
            <tbody>
              ${purchaseRowsHtml}
            </tbody>
          </table>

          ${paymentsHtml}

          <div style="margin-top:16px;padding:12px;border:2px solid #000000;background:#ffffff;color:#000000;">
            <div style="display:flex;justify-content:space-between;font-size:${
              isThermal ? '11px' : '12px'
            };margin-bottom:4px;">
              <span>${isAr ? 'مجموع المشتريات بالكريدي:' : 'Total Credit Purchases:'}</span>
              <strong style="font-family:monospace;">${invoiceData.totalPurchasesDebt.toFixed(
                2
              )} ${escapeHtml(currencySymbol)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:${
              isThermal ? '11px' : '12px'
            };color:#000000;margin-bottom:6px;">
              <span>${isAr ? 'إجمالي الدفعات المسددة:' : 'Total Payments:'}</span>
              <strong style="font-family:monospace;">-${invoiceData.totalPayments.toFixed(
                2
              )} ${escapeHtml(currencySymbol)}</strong>
            </div>
            <div style="border-top:2px solid #000000;padding-top:8px;display:flex;justify-content:space-between;font-size:${
              isThermal ? '14px' : '17px'
            };font-weight:900;color:#000000;">
              <span>${isAr ? 'صافي الدين الباقي في الذمة:' : 'Remaining Balance Due:'}</span>
              <span style="font-family:monospace;">${invoiceData.remainingDebt.toFixed(
                2
              )} ${escapeHtml(currencySymbol)}</span>
            </div>
          </div>

          ${
            (settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim()
              ? `<div style="text-align:center;margin-top:16px;font-size:${
                  isThermal ? '10px' : '11px'
                };color:#000000;white-space:pre-line;line-height:1.6;">
                  ${escapeHtml(settings.receiptFooterMsg)}
                </div>`
              : ''
          }
        </div>
      </body>
      </html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (!frameDoc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      showToast('error', isAr ? 'تعذر فتح نافذة الطباعة' : 'Could not prepare print frame');
      return;
    }

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        playSound('success');
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) {
            iframe.parentNode.removeChild(iframe);
          }
        }, 1200);
      }
    }, 150);
  };

  const handleDownloadPdf = () => {
    try {
      const { filename } = generateAndDownloadCustomerDebtInvoicePdf({
        data: invoiceData,
        settings,
        currencySymbol,
        language
      });
      playSound('success');
      showToast(
        'success',
        isAr ? `تم تحميل ملف PDF: ${filename}` : `Downloaded PDF: ${filename}`
      );
    } catch {
      playSound('error');
      showToast('error', isAr ? 'حدث خطأ أثناء إنشاء PDF' : 'Failed to generate PDF');
    }
  };

  const handleDownloadPdfAndWhatsApp = async () => {
    if (sendingWaPdf) return;
    setSendingWaPdf(true);
    try {
      const res = await downloadAndSendDebtInvoiceViaWhatsApp({
        data: invoiceData,
        settings,
        currencySymbol,
        language
      });
      playSound('success');
      showToast(
        'success',
        res.mode === 'native_file_share'
          ? isAr
            ? `تم تحميل ومشاركة فاتورة الدين PDF (${res.filename})`
            : `Shared Debt Invoice PDF (${res.filename})`
          : res.phoneTargeted
          ? isAr
            ? `تم تحميل PDF (${res.filename}) وفتح واتساب الزبون — أرفق الملف واضغط إرسال`
            : `PDF downloaded (${res.filename}) & WhatsApp opened`
          : isAr
          ? `تم تحميل PDF (${res.filename}) وفتح واتساب`
          : `PDF downloaded (${res.filename}) & WhatsApp opened`
      );
    } catch {
      playSound('error');
      showToast('error', isAr ? 'تعذر تجهيز PDF أو فتح واتساب' : 'Failed to share debt PDF');
    } finally {
      setSendingWaPdf(false);
    }
  };

  const executeBluetoothPrint = async () => {
    const res = await bluetoothPrinter.printCustomerDebtInvoice(
      invoiceData,
      settings,
      currencySymbol,
      language
    );
    if (res.success) {
      playSound('success');
      showToast(
        'success',
        isAr
          ? `تمت طباعة فاتورة الدين عبر البلوتوث (${paperWidth})`
          : `Debt invoice printed via Bluetooth (${paperWidth})`
      );
    } else {
      playSound('error');
      showToast('error', res.error || (isAr ? 'فشل الطباعة عبر البلوتوث' : 'Bluetooth print failed'));
    }
  };

  const handleBluetoothPrintClick = async () => {
    if (!bluetoothPrinter.isConnected()) {
      setShowBtPrinterModal(true);
      return;
    }
    await executeBluetoothPrint();
  };

  const handleCopySummary = () => {
    const lines: string[] = [
      `${settings.storeName} — ${isAr ? 'فاتورة الدين بالمشتريات' : 'Debt Invoice'}`,
      `${isAr ? 'الزبون:' : 'Customer:'} ${customer.name} (${customer.phone})`,
      `${isAr ? 'الفترة:' : 'Period:'} ${periodLabel}`,
      `${isAr ? 'التاريخ:' : 'Date:'} ${issueDateStr}`,
      '--------------------------------',
      isAr ? 'تفاصيل المشتريات:' : 'Purchases:'
    ];

    invoiceData.purchaseItems.forEach((it, idx) => {
      lines.push(
        `${idx + 1}. ${it.description} (${it.quantity} × ${it.unitPrice.toFixed(2)}) = ${it.total.toFixed(2)} ${currencySymbol}`
      );
    });

    if (invoiceData.paymentItems.length > 0) {
      lines.push('--------------------------------');
      lines.push(isAr ? 'الدفعات المسددة:' : 'Payments:');
      invoiceData.paymentItems.forEach((p) => {
        lines.push(`- ${formatShortDate(p.date)}: -${p.amount.toFixed(2)} ${currencySymbol}`);
      });
    }

    lines.push('--------------------------------');
    lines.push(
      `${isAr ? 'مجموع المشتريات:' : 'Total Purchases:'} ${invoiceData.totalPurchasesDebt.toFixed(2)} ${currencySymbol}`
    );
    lines.push(
      `${isAr ? 'إجمالي المدفوع:' : 'Total Paid:'} ${invoiceData.totalPayments.toFixed(2)} ${currencySymbol}`
    );
    lines.push(
      `${isAr ? 'الدين الباقي بذمته:' : 'Balance Due:'} ${invoiceData.remainingDebt.toFixed(2)} ${currencySymbol}`
    );

    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/55 animate-in fade-in duration-150"
      dir={dir}
    >
      <div
        className={`w-full ${
          viewMode === 'detailed' ? 'max-w-3xl' : 'max-w-lg'
        } bg-white text-black rounded-3xl shadow-lg border border-black/15 flex flex-col max-h-[94vh] overflow-hidden transition-all duration-200`}
      >
        {/* Top Modal Action Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-black/15 bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-black text-white flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base text-black truncate">
                {isAr ? 'فاتورة الدين بتفاصيل المشتريات' : 'Customer Debt Invoice (Itemized)'}
              </h3>
              <p className="text-[11px] text-neutral-700 truncate">
                {customer.name} · <span className="font-mono">{customer.phone}</span>
              </p>
            </div>
          </div>

          {/* Mode Toggle + Close */}
          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-white border border-black/20">
              <button
                type="button"
                onClick={() => setViewMode('detailed')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                  viewMode === 'detailed'
                    ? 'bg-black text-white'
                    : 'bg-white text-black hover:bg-neutral-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isAr ? 'مفصلة A4' : 'A4 Detailed'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('thermal')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                  viewMode === 'thermal'
                    ? 'bg-black text-white'
                    : 'bg-white text-black hover:bg-neutral-100'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>{isAr ? `حراري (${paperWidth})` : `Thermal (${paperWidth})`}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl text-black hover:bg-neutral-100 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-black/15 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSystemPrint}
              className="px-3.5 py-2 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>{isAr ? 'طباعة الفاتورة' : 'Print Invoice'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="px-3 py-2 rounded-xl bg-white hover:bg-neutral-100 text-black border border-black/25 text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>{isAr ? 'تحميل PDF' : 'Save PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdfAndWhatsApp()}
              disabled={sendingWaPdf}
              className="px-3 py-2 rounded-xl bg-white hover:bg-neutral-100 disabled:opacity-60 text-black border border-black/25 text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95"
              title={isAr ? 'تحميل فاتورة الدين PDF وبعثها في واتساب' : 'Download PDF & Send via WhatsApp'}
            >
              {sendingWaPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MessageCircle className="w-4 h-4" />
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
              disabled={isPrintingBt}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all active:scale-95 ${
                isBtConnected
                  ? 'bg-black text-white border-black hover:bg-neutral-800'
                  : 'bg-white text-black border-black/25 hover:bg-neutral-100'
              }`}
            >
              {isPrintingBt ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Bluetooth className="w-4 h-4" />
              )}
              <span>
                {isBtConnected
                  ? isAr
                    ? `طباعة بلوتوث (${paperWidth})`
                    : `BT Print (${paperWidth})`
                  : isAr
                  ? 'طباعة بالبلوتوث'
                  : 'Bluetooth Print'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="px-3 py-2 rounded-xl bg-white hover:bg-neutral-100 text-black border border-black/25 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ التفاصيل' : 'Copy'}</span>
            </button>
          </div>

          {viewMode === 'thermal' && (
            <div className="inline-flex items-center gap-1 bg-white p-1 rounded-xl border border-black/20">
              {(['80mm', '58mm'] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => updateSettings({ receiptPaperWidth: size })}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-colors ${
                    paperWidth === size
                      ? 'bg-black text-white'
                      : 'bg-white text-black hover:bg-neutral-100'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Period Filter Selector Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-black/15 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold text-black flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>{isAr ? 'فترة الفاتورة:' : language === 'fr' ? 'Période :' : 'Period:'}</span>
            </span>
            <input
              type="date"
              value={periodStartDate}
              onChange={(e) => setPeriodStartDate(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-white border border-black/25 text-xs font-mono text-black"
              title={isAr ? 'من تاريخ' : language === 'fr' ? 'Date début' : 'From'}
            />
            <span className="text-black font-bold">→</span>
            <input
              type="date"
              value={periodEndDate}
              onChange={(e) => setPeriodEndDate(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-white border border-black/25 text-xs font-mono text-black"
              title={isAr ? 'إلى تاريخ' : language === 'fr' ? 'Date fin' : 'To'}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPeriodStartDate('');
                setPeriodEndDate('');
              }}
              className={`px-2.5 py-1 rounded-lg font-bold border transition-colors ${
                !periodStartDate && !periodEndDate
                  ? 'bg-black text-white border-black'
                  : 'bg-white border-black/25 text-black hover:bg-neutral-100'
              }`}
            >
              {isAr ? 'الكل' : language === 'fr' ? 'Tout' : 'All'}
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
                const toYmd = (d: Date) =>
                  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                setPeriodStartDate(toYmd(firstDay));
                setPeriodEndDate(toYmd(now));
              }}
              className="px-2.5 py-1 rounded-lg font-bold bg-white border border-black/25 text-black hover:bg-neutral-100"
            >
              {isAr ? 'هذا الشهر' : language === 'fr' ? 'Ce mois' : 'This Month'}
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const past = new Date(now.getTime() - 29 * 86_400_000);
                const toYmd = (d: Date) =>
                  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                setPeriodStartDate(toYmd(past));
                setPeriodEndDate(toYmd(now));
              }}
              className="px-2.5 py-1 rounded-lg font-bold bg-white border border-black/25 text-black hover:bg-neutral-100"
            >
              {isAr ? 'آخر 30 يوم' : language === 'fr' ? '30 jours' : '30 Days'}
            </button>
          </div>
        </div>

        {/* Status Toast */}
        {statusToast && (
          <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border border-black/25 bg-white text-black shrink-0">
            {statusToast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-black shrink-0" />
            )}
            <span>{statusToast.message}</span>
          </div>
        )}

        {/* Printable Invoice Preview Paper — 100% Pure White & Black */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-white">
          {viewMode === 'detailed' ? (
            /* A4 Detailed Invoice Preview */
            <div className="bg-white text-black rounded-2xl border border-black p-5 sm:p-7 space-y-5 max-w-2xl mx-auto">
              {/* Store Header & Invoice Title */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-black">
                <div className="flex items-start gap-3">
                  {settings.storeLogo && (
                    <img
                      src={settings.storeLogo}
                      alt={settings.storeName}
                      className="w-14 h-14 object-contain rounded-xl border border-black bg-white p-1 shrink-0"
                    />
                  )}
                  <div>
                    <h2 className="text-xl font-black text-black">{settings.storeName}</h2>
                    {settings.address && (
                      <p className="text-xs text-black mt-0.5">{settings.address}</p>
                    )}
                    {settings.phone && (
                      <p className="text-xs text-black font-mono mt-0.5 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        <span>{settings.phone}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-end">
                  <span className="inline-block px-3 py-1 border border-black bg-white text-black text-xs font-black">
                    {isAr ? 'فاتورة الدين بتفاصيل المشتريات' : 'Itemized Debt Invoice'}
                  </span>
                  <div className="text-[11px] text-black mt-1.5 flex items-center justify-end gap-1 font-mono">
                    <Calendar className="w-3 h-3" />
                    <span>{issueDateStr}</span>
                  </div>
                </div>
              </div>

              {/* Customer Card & Quick Totals */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 border border-black bg-white text-xs">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-black">
                    {isAr ? 'بيانات الزبون المدين' : 'Customer Information'}
                  </div>
                  <div className="font-extrabold text-sm text-black">{customer.name}</div>
                  <div className="font-mono text-black">{customer.phone}</div>
                  {customer.notes && <div className="text-xs text-black">{customer.notes}</div>}
                </div>

                <div className="flex flex-col justify-center sm:items-end space-y-1">
                  <div className="text-xs font-semibold text-black">
                    {invoiceData.isFilteredByPeriod
                      ? isAr
                        ? 'الواجب أداؤه خلال الفترة'
                        : language === 'fr'
                        ? 'Total à payer (Période)'
                        : 'Period Balance Due'
                      : isAr
                      ? 'صافي الدين الباقي في الذمة'
                      : language === 'fr'
                      ? 'Total à payer'
                      : 'Remaining Balance Due'}
                  </div>
                  <div className="text-2xl font-extrabold text-black tabular-nums">
                    {invoiceData.remainingDebt.toFixed(2)} {currencySymbol}
                  </div>
                  <div className="text-xs text-black tabular-nums">
                    {isAr
                      ? `${invoiceData.ordersCount} فواتير · ${invoiceData.purchaseItems.length} بنود · ${invoiceData.paymentItems.length} دفعات`
                      : `${invoiceData.ordersCount} invoices · ${invoiceData.purchaseItems.length} items · ${invoiceData.paymentItems.length} payments`}
                  </div>
                  <div className="text-[11px] font-mono font-bold text-black">
                    {periodLabel}
                  </div>
                </div>
              </div>

              {(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() && (
                <div className="px-3.5 py-2 border border-dashed border-black bg-white text-black text-xs font-bold text-center">
                  {settings.receiptHeaderMsg}
                </div>
              )}

              {/* Itemized Purchases Table */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-black text-black mb-2">
                  <ShoppingBag className="w-4 h-4 text-black" />
                  <span>{isAr ? 'تفاصيل المشتريات على الحساب:' : 'Itemized Credit Purchases:'}</span>
                </div>

                <div className="overflow-x-auto border border-black">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-white text-black border-b-2 border-black">
                        <th className="py-2 px-2.5 text-start font-bold border-e border-[#d1d5db]">
                          {isAr ? 'التاريخ' : 'Date'}
                        </th>
                        <th className="py-2 px-2.5 text-start font-bold border-e border-[#d1d5db]">
                          {isAr ? 'المرجع' : 'Ref'}
                        </th>
                        <th className="py-2 px-2.5 text-start font-bold border-e border-[#d1d5db]">
                          {isAr ? 'السلعة / البيان' : 'Item Description'}
                        </th>
                        {hasAnyExpiryDate && (
                          <th className="py-2 px-2 text-center font-bold whitespace-nowrap border-e border-[#d1d5db]">
                            {isAr ? 'تاريخ الصلاحية' : language === 'fr' ? 'Expiration' : 'Expiry'}
                          </th>
                        )}
                        <th className="py-2 px-2 text-center font-bold border-e border-[#d1d5db]">
                          {isAr ? 'الكمية' : 'Qty'}
                        </th>
                        <th className="py-2 px-2 text-center font-bold border-e border-[#d1d5db]">
                          {isAr ? 'ثمن الوحدة' : 'Price'}
                        </th>
                        <th className="py-2 px-2.5 text-end font-bold">
                          {isAr ? 'المجموع' : 'Total'}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoiceData.purchaseItems.length === 0 ? (
                        <tr>
                          <td colSpan={hasAnyExpiryDate ? 7 : 6} className="py-6 text-center text-black">
                            {isAr ? 'لا توجد مشتريات مسجلة لهذا الزبون' : 'No credit purchases found'}
                          </td>
                        </tr>
                      ) : (
                        invoiceData.purchaseItems.map((item) => (
                          <tr key={item.id} className="bg-white border-b border-dashed border-black last:border-b-0">
                            <td className="py-2 px-2.5 text-black whitespace-nowrap font-mono text-[11px] border-e border-[#d1d5db]">
                              {formatShortDate(item.date)}
                            </td>
                            <td className="py-2 px-2.5 text-black whitespace-nowrap font-mono text-[10px] border-e border-[#d1d5db]">
                              {item.sourceLabel}
                            </td>
                            <td className="py-2 px-2.5 font-semibold text-black border-e border-[#d1d5db]">
                              <div>{item.description}</div>
                              {item.discount > 0 && (
                                <div className="text-[10px] text-black font-bold">
                                  {isAr ? 'خصم:' : 'Discount:'} -{item.discount.toFixed(2)}{' '}
                                  {currencySymbol}
                                </div>
                              )}
                            </td>
                            {hasAnyExpiryDate && (
                              <td className="py-2 px-2 text-center font-mono tabular-nums whitespace-nowrap text-black border-e border-[#d1d5db]">
                                {item.expiryDate || ''}
                              </td>
                            )}
                            <td className="py-2 px-2 text-center font-mono tabular-nums text-black border-e border-[#d1d5db]">
                              {item.quantity}
                            </td>
                            <td className="py-2 px-2 text-center font-mono tabular-nums text-black border-e border-[#d1d5db]">
                              {item.unitPrice.toFixed(2)}
                            </td>
                            <td className="py-2 px-2.5 text-end font-mono font-bold tabular-nums text-black whitespace-nowrap">
                              {item.total.toFixed(2)} {currencySymbol}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recorded Payments Section */}
              {invoiceData.paymentItems.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-black text-black mb-2">
                    <ArrowDownRight className="w-4 h-4 text-black" />
                    <span>{isAr ? 'الدفعات المسددة سابقاً:' : 'Recorded Payments:'}</span>
                  </div>
                  <div className="border border-black divide-y divide-dashed divide-black bg-white">
                    {invoiceData.paymentItems.map((pay) => (
                      <div
                        key={pay.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs text-black"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] text-black shrink-0">
                            {formatShortDate(pay.date)}
                          </span>
                          <span className="font-semibold text-black truncate">{pay.notes}</span>
                        </div>
                        <span className="font-mono font-black tabular-nums text-black shrink-0">
                          -{pay.amount.toFixed(2)} {currencySymbol}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Totals Summary Box */}
              <div className="p-4 bg-white border-2 border-black space-y-1.5 text-xs text-black">
                <div className="flex justify-between text-black">
                  <span>{isAr ? 'مجموع المشتريات بالكريدي:' : 'Total Credit Purchases:'}</span>
                  <span className="font-mono font-bold tabular-nums">
                    {invoiceData.totalPurchasesDebt.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <div className="flex justify-between text-black font-bold">
                  <span>{isAr ? 'إجمالي الدفعات المسددة:' : 'Total Payments Received:'}</span>
                  <span className="font-mono tabular-nums">
                    -{invoiceData.totalPayments.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <div className="pt-2 border-t-2 border-black flex justify-between items-center text-base font-black text-black">
                  <span>{isAr ? 'صافي الدين الباقي في الذمة:' : 'Remaining Balance Due:'}</span>
                  <span className="font-mono text-lg text-black tabular-nums">
                    {invoiceData.remainingDebt.toFixed(2)} {currencySymbol}
                  </span>
                </div>
              </div>

              {(settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() && (
                <div className="text-center text-[11px] text-black pt-1 whitespace-pre-line leading-relaxed">
                  {settings.receiptFooterMsg}
                </div>
              )}
            </div>
          ) : (
            /* Thermal Receipt Preview (58mm / 80mm) — 100% Pure White & Black */
            <div
              className={`bg-white text-black border border-black p-4 mx-auto font-sans ${
                paperWidth === '58mm' ? 'max-w-[260px]' : 'max-w-[340px]'
              }`}
            >
              <div className="text-center pb-3 border-b border-dashed border-black">
                {settings.storeLogo && (
                  <img
                    src={settings.storeLogo}
                    alt={settings.storeName}
                    className="w-11 h-11 object-contain mx-auto mb-1 rounded-lg"
                  />
                )}
                <div className="font-black text-sm text-black">{settings.storeName}</div>
                {settings.address && (
                  <div className="text-[10px] text-black mt-0.5">{settings.address}</div>
                )}
                {settings.phone && (
                  <div className="text-[10px] font-mono text-black">{settings.phone}</div>
                )}
                <div className="mt-1.5 inline-block px-2 py-0.5 border border-black bg-white text-black text-[10px] font-black">
                  {isAr ? 'فاتورة الدين بالمشتريات' : 'DEBT INVOICE'}
                </div>
                {(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() && (
                  <div className="mt-1.5 px-2 py-1 border border-dashed border-black bg-white text-black text-[10px] font-bold">
                    {settings.receiptHeaderMsg}
                  </div>
                )}
              </div>

              <div className="py-2.5 border-b border-dashed border-black text-[11px] space-y-0.5 text-black">
                <div className="flex justify-between">
                  <span>{isAr ? 'الزبون:' : 'Customer:'}</span>
                  <span className="font-bold">{customer.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>{isAr ? 'الهاتف:' : 'Phone:'}</span>
                  <span className="font-mono">{customer.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span>{isAr ? 'الفترة:' : 'Period:'}</span>
                  <span className="font-mono text-[10px]">{periodLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span>{isAr ? 'التاريخ:' : 'Date:'}</span>
                  <span className="font-mono text-[10px]">{issueDateStr}</span>
                </div>
              </div>

              <div className="py-2 border-b border-dashed border-black space-y-1.5 text-black">
                <div className="text-[10px] font-black">
                  {isAr ? 'تفاصيل المشتريات:' : 'Purchases:'}
                </div>
                {invoiceData.purchaseItems.length === 0 ? (
                  <div className="text-center text-[10px] py-2">
                    {isAr ? 'لا توجد مشتريات مسجلة' : 'No purchases'}
                  </div>
                ) : (
                  invoiceData.purchaseItems.map((it) => (
                    <div key={it.id} className="text-[11px] flex justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold leading-snug">{it.description}</div>
                        <div className="text-[9px] font-mono">
                          {formatShortDate(it.date)} · {it.quantity} × {it.unitPrice.toFixed(2)}
                        </div>
                      </div>
                      <span className="font-mono font-bold tabular-nums shrink-0">
                        {it.total.toFixed(2)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {invoiceData.paymentItems.length > 0 && (
                <div className="py-2 border-b border-dashed border-black space-y-1 text-black">
                  <div className="text-[10px] font-black">
                    {isAr ? 'الدفعات المسددة:' : 'Payments:'}
                  </div>
                  {invoiceData.paymentItems.map((p) => (
                    <div key={p.id} className="text-[10px] flex justify-between gap-2">
                      <span className="truncate">
                        {formatShortDate(p.date)} · {p.notes}
                      </span>
                      <span className="font-mono font-bold shrink-0">-{p.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="py-2.5 space-y-1 text-[11px] text-black">
                <div className="flex justify-between">
                  <span>{isAr ? 'مجموع المشتريات:' : 'Purchases:'}</span>
                  <span className="font-mono font-bold">
                    {invoiceData.totalPurchasesDebt.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>{isAr ? 'المسدد:' : 'Paid:'}</span>
                  <span className="font-mono">
                    -{invoiceData.totalPayments.toFixed(2)} {currencySymbol}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-black pt-1.5 border-y-2 border-black py-1.5">
                  <span>{isAr ? 'الباقي بذمته:' : 'Balance Due:'}</span>
                  <span className="font-mono">
                    {invoiceData.remainingDebt.toFixed(2)} {currencySymbol}
                  </span>
                </div>
              </div>

              {(settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() && (
                <div className="text-center pt-2 border-t border-dashed border-black text-[9px] text-black whitespace-pre-line leading-relaxed">
                  {settings.receiptFooterMsg}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-black/15 bg-white flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl text-xs font-extrabold bg-black hover:bg-neutral-800 text-white transition-colors"
          >
            {isAr ? 'إغلاق' : 'Close'}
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
