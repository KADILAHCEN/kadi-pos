import React, { useState } from 'react';
import {
  FileText,
  Mail,
  Send,
  Download,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Loader2,
  Check
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { buildDailySalesPdfArtifact, triggerPdfDownload } from '../../utils/pdfReport';
import { getLocalTodayYMD } from '../../utils/expenses';
import {
  getWorkspaceAccessToken,
  sendGmailMessageWithAttachment,
  signInWithGoogleWorkspace
} from '../../utils/googleWorkspace';
import { formatFriendlySyncError } from '../../utils/firestoreSync';
import { playSound } from '../../utils/audio';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx >= 0) {
        resolve(result.slice(commaIdx + 1));
      } else {
        reject(new Error('Invalid PDF data encoding'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode PDF blob'));
    reader.readAsDataURL(blob);
  });
}

export const DailySalesEmailPdfCard: React.FC = () => {
  const {
    orders,
    expenses,
    products,
    settings,
    updateSettings,
    activeBranch,
    currentShift,
    currencySymbol,
    language,
    addActivityLog,
    currentUser
  } = usePos();

  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [recipientEmail, setRecipientEmail] = useState<string>(
    settings.scheduledReportEmail || settings.email || ''
  );
  const [reportDate, setReportDate] = useState<string>(() => getLocalTodayYMD());
  const [isSending, setIsSending] = useState(false);
  const [emailSavedToast, setEmailSavedToast] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isValidEmail = (val: string): boolean => {
    const trimmed = val.trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  };

  const handleSaveRecipientEmail = () => {
    const clean = recipientEmail.trim();
    if (!isValidEmail(clean)) {
      setStatusMessage({
        type: 'error',
        text: isAr
          ? 'يرجى إدخال بريد إلكتروني صحيح أولاً.'
          : isFr
          ? 'Veuillez saisir une adresse e-mail valide.'
          : 'Please enter a valid email address first.'
      });
      return;
    }
    updateSettings({ scheduledReportEmail: clean });
    setEmailSavedToast(true);
    setStatusMessage(null);
    if (settings.enableSoundEffects) playSound('beep');
    setTimeout(() => setEmailSavedToast(false), 2500);
  };

  const handleDownloadPreviewPdf = () => {
    try {
      const artifact = buildDailySalesPdfArtifact({
        orders,
        expenses,
        products,
        settings,
        activeBranch,
        cashierName: currentShift?.cashierName,
        currencySymbol,
        language,
        reportDate
      });
      triggerPdfDownload(artifact.blob, artifact.filename, artifact.pdf);
      setStatusMessage({
        type: 'success',
        text: isAr
          ? `تم تحميل ملخص المبيعات اليومي PDF (${artifact.filename})`
          : `Downloaded Daily Sales PDF (${artifact.filename})`
      });
      if (settings.enableSoundEffects) playSound('success');
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to generate PDF'
      });
    }
  };

  const handleSendDailyPdfEmail = async () => {
    const cleanTo = recipientEmail.trim();
    if (!isValidEmail(cleanTo)) {
      setStatusMessage({
        type: 'error',
        text: isAr
          ? 'أدخل عنوان بريد إلكتروني صحيح لإرسال التقرير.'
          : isFr
          ? 'Veuillez entrer un e-mail destinataire valide.'
          : 'Please enter a valid recipient email address.'
      });
      return;
    }

    setIsSending(true);
    setStatusMessage(null);

    try {
      // Ensure we have a valid Gmail Workspace token before building & transmitting
      if (!getWorkspaceAccessToken()) {
        const authRes = await signInWithGoogleWorkspace();
        if (authRes.redirected) {
          setIsSending(false);
          return;
        }
        if (!getWorkspaceAccessToken()) {
          throw new Error(
            isAr
              ? 'يرجى السماح بالوصول إلى Gmail لإرسال ملف PDF.'
              : 'Google Gmail permission is required to send the PDF email.'
          );
        }
      }

      const artifact = buildDailySalesPdfArtifact({
        orders,
        expenses,
        products,
        settings,
        activeBranch,
        cashierName: currentShift?.cashierName,
        currencySymbol,
        language,
        reportDate
      });

      const pdfBase64 = await blobToBase64(artifact.blob);
      const storeTitle = settings.storeName || 'Kadi POS';
      const subject = isAr
        ? `ملخص المبيعات اليومي (PDF) - ${storeTitle} (${reportDate})`
        : isFr
        ? `Résumé des ventes du jour (PDF) - ${storeTitle} (${reportDate})`
        : `Daily Sales Summary PDF - ${storeTitle} (${reportDate})`;

      const htmlBody = `
        <div dir="${isAr ? 'rtl' : 'ltr'}" style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
          <h2 style="margin-bottom: 8px; color: #059669;">${storeTitle} — ${isAr ? 'تقرير المبيعات اليومي (PDF)' : 'Daily Sales Summary Report'}</h2>
          <p style="margin: 4px 0;"><strong>${isAr ? 'التاريخ:' : 'Date:'}</strong> ${reportDate}</p>
          <p style="margin: 4px 0;"><strong>${isAr ? 'عدد الفواتير:' : 'Orders:'}</strong> ${artifact.ordersCount}</p>
          <p style="margin: 4px 0;"><strong>${isAr ? 'إجمالي المبيعات:' : 'Gross Revenue:'}</strong> ${artifact.revenue.toFixed(2)} ${currencySymbol}</p>
          <p style="margin-top: 12px; color: #475569;">${isAr ? 'تجدون رفقته تقرير المبيعات اليومي الكامل بصيغة PDF.' : 'Please find the complete daily sales summary attached as a PDF document.'}</p>
        </div>
      `;

      await sendGmailMessageWithAttachment({
        to: cleanTo,
        subject,
        htmlBody,
        attachments: [
          {
            filename: artifact.filename,
            mimeType: 'application/pdf',
            contentBase64: pdfBase64
          }
        ]
      });

      updateSettings({
        scheduledReportEmail: cleanTo,
        lastScheduledReportSentAt: new Date().toISOString()
      });

      addActivityLog({
        category: 'system',
        title: isAr ? 'إرسال تقرير المبيعات اليومي PDF بالبريد' : 'Sent Daily Sales Summary PDF Email',
        description: `${artifact.filename} -> ${cleanTo} (${artifact.ordersCount} invoices, ${artifact.revenue.toFixed(2)} ${currencySymbol})`,
        actor: currentUser.name,
        actorRole: currentUser.role,
        severity: 'success'
      });

      if (settings.enableSoundEffects) playSound('success');
      setStatusMessage({
        type: 'success',
        text: isAr
          ? `تم إرسال تقرير المبيعات اليومي (${artifact.filename}) بنجاح إلى ${cleanTo}`
          : isFr
          ? `Rapport PDF quotidien envoyé avec succès à ${cleanTo}`
          : `Daily sales summary PDF (${artifact.filename}) sent to ${cleanTo}`
      });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Failed to send daily sales PDF email';
      setStatusMessage({
        type: 'error',
        text: formatFriendlySyncError(rawMsg, isAr)
      });
      if (settings.enableSoundEffects) playSound('error');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <span>
                {isAr
                  ? 'إرسال ملخص المبيعات اليومي (PDF) عبر البريد الإلكتروني'
                  : isFr
                  ? 'Rapport quotidien des ventes (PDF) par e-mail'
                  : 'Daily Sales Summary PDF Email Report'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {isAr
                ? 'توليد تقرير المبيعات اليومي بصيغة PDF وإرساله مباشرة كمرفق إلى البريد المحدد'
                : isFr
                ? 'Générez et envoyez le résumé PDF quotidien des ventes vers une adresse e-mail configurée'
                : 'Generate a formatted daily sales summary PDF and send it directly to your configured email address'}
            </p>
          </div>
        </div>

        {settings.lastScheduledReportSentAt && (
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-xl">
            {isAr ? 'آخر إرسال:' : 'Last sent:'}{' '}
            {new Date(settings.lastScheduledReportSentAt).toLocaleString()}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            {isAr ? 'البريد الإلكتروني المستلم للتقرير' : isFr ? 'E-mail destinataire' : 'Configured Recipient Email'}
          </label>
          <div className="flex gap-2">
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="owner@store.com"
              className="flex-1 px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
            />
            <button
              type="button"
              onClick={handleSaveRecipientEmail}
              className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
            >
              {emailSavedToast ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : null}
              <span>{emailSavedToast ? (isAr ? 'تم الحفظ' : 'Saved') : (isAr ? 'حفظ البريد' : 'Save Email')}</span>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isAr ? 'تاريخ التقرير' : isFr ? 'Date du rapport' : 'Report Date'}</span>
          </label>
          <input
            type="date"
            value={reportDate}
            onChange={(e) => setReportDate(e.target.value || getLocalTodayYMD())}
            className="w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="button"
          disabled={isSending}
          onClick={handleSendDailyPdfEmail}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 shadow-xs disabled:opacity-50 transition-all active:scale-95"
        >
          {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>
            {isSending
              ? isAr
                ? 'جاري توليد وإرسال PDF...'
                : 'Generating & Sending PDF...'
              : isAr
              ? 'توليد وإرسال ملخص اليوم PDF بالبريد'
              : isFr
              ? 'Envoyer le résumé PDF du jour'
              : 'Send Daily Sales PDF Email'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleDownloadPreviewPdf}
          className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-2 transition-colors"
        >
          <FileText className="w-4 h-4 text-emerald-600" />
          <Download className="w-3.5 h-3.5" />
          <span>{isAr ? 'معاينة وتحميل PDF اليومي' : isFr ? 'Télécharger PDF' : 'Download PDF Preview'}</span>
        </button>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}
    </div>
  );
};
