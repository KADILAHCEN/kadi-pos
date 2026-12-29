import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Database,
  Edit3,
  FileSearch,
  Image as ImageIcon,
  KeyRound,
  Lock,
  PauseCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
  XCircle
} from 'lucide-react';
import { auth, signInWithGoogleForFirestore } from '../../firebase';
import { usePos } from '../../context/PosContext';
import { StickyPageHeader } from '../ui/UnifiedLayout';
import {
  loadTechnicalMonitorAuditLogs,
  recordAuditEvent,
  type AuditLogEntry
} from '../../utils/auditLog';
import {
  buildAuditSummaryForReport,
  extractShortCloudinaryLabel,
  grantTechnicalMonitorPinSession,
  isTechnicalMonitorAccessGranted,
  isTechnicalMonitorAdmin,
  loadLastMonitorReport,
  revokeTechnicalMonitorPinSession,
  runTechnicalMonitorScan,
  saveLastMonitorReport,
  TECHNICAL_MONITOR_ADMIN_EVENT,
  type MonitorFinding,
  type MonitorSeverity,
  type TechnicalMonitorReport
} from '../../utils/technicalMonitor';
import { PinGateModal } from '../auth/PinGateModal';

function formatDateTimeAr(iso?: string | null): string {
  if (!iso) return 'ما دارش فحص مازال';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  try {
    return new Intl.DateTimeFormat('ar-MA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(new Date(parsed));
  } catch {
    return new Date(parsed).toISOString();
  }
}

function severityMeta(severity: MonitorSeverity) {
  if (severity === 'red') {
    return {
      label: 'عطب حقيقي',
      sectionTitle: 'عطب دابا (خاصو تدخل)',
      borderClass: 'border-rose-200 dark:border-rose-800/80',
      bgClass: 'bg-rose-50/70 dark:bg-rose-950/30',
      badgeClass: 'bg-rose-600 text-white',
      textClass: 'text-rose-800 dark:text-rose-200',
      dotClass: 'bg-rose-600',
      icon: XCircle
    };
  }
  if (severity === 'yellow') {
    return {
      label: 'ملاحظة',
      sectionTitle: 'ملاحظات اختيارية',
      borderClass: 'border-amber-200 dark:border-amber-800/80',
      bgClass: 'bg-amber-50/70 dark:bg-amber-950/30',
      badgeClass: 'bg-amber-500 text-slate-950',
      textClass: 'text-amber-900 dark:text-amber-200',
      dotClass: 'bg-amber-500',
      icon: AlertTriangle
    };
  }
  if (severity === 'gray') {
    return {
      label: 'ماشي عطب',
      sectionTitle: 'حالة عادية (الفحص ما كملش)',
      borderClass: 'border-slate-300 dark:border-slate-700',
      bgClass: 'bg-slate-100/90 dark:bg-slate-800/60',
      badgeClass: 'bg-slate-500 text-white',
      textClass: 'text-slate-800 dark:text-slate-200',
      dotClass: 'bg-slate-500',
      icon: WifiOff
    };
  }
  return {
    label: 'خدام مزيان',
    sectionTitle: 'خدام مزيان',
    borderClass: 'border-emerald-200 dark:border-emerald-800/80',
    bgClass: 'bg-emerald-50/70 dark:bg-emerald-950/30',
    badgeClass: 'bg-emerald-600 text-white',
    textClass: 'text-emerald-900 dark:text-emerald-200',
    dotClass: 'bg-emerald-600',
    icon: CheckCircle2
  };
}

function FindingRow({
  finding,
  expanded,
  onToggle
}: {
  finding: MonitorFinding;
  expanded: boolean;
  onToggle: () => void;
}) {
  const meta = severityMeta(finding.severity);
  const Icon = meta.icon;
  return (
    <div
      className={`rounded-xl border transition-colors ${meta.borderClass} ${
        expanded ? meta.bgClass : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-start"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dotClass}`} aria-hidden="true" />
          <Icon className={`w-4 h-4 shrink-0 ${meta.textClass}`} />
          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
            {finding.title}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {finding.requiresManualAction && (
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-[10px] font-bold">
              يدوي
            </span>
          )}
          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${meta.badgeClass}`}>
            {finding.severity === 'red'
              ? 'عطب'
              : finding.severity === 'yellow'
              ? 'ملاحظة'
              : finding.severity === 'gray'
              ? 'عادي'
              : 'مزيان'}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {finding.summary}
          </p>

          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/70 rounded-lg px-3 py-1.5 break-words">
            {finding.evidence}
          </div>

          {finding.items && finding.items.length > 0 && (
            <ul className="space-y-1 max-h-48 overflow-y-auto bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/70 rounded-lg p-2.5 text-[11px] text-slate-700 dark:text-slate-300">
              {finding.items.map((line, idx) => (
                <li key={`${finding.id}_item_${idx}`} className="font-mono break-words">
                  • {line}
                </li>
              ))}
            </ul>
          )}

          <p className="text-xs text-slate-800 dark:text-slate-200">
            <span className="font-black">الإصلاح المقترح:</span> {finding.recommendation}
          </p>
        </div>
      )}
    </div>
  );
}

function CollapsibleSection({
  title,
  badge,
  badgeClassName,
  borderClassName = 'border-slate-200 dark:border-slate-800',
  defaultOpen = false,
  children
}: {
  title: string;
  badge?: string;
  badgeClassName?: string;
  borderClassName?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section
      className={`rounded-2xl bg-white dark:bg-slate-900 border ${borderClassName} overflow-hidden`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-start hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
      >
        <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
          {title}
        </h2>
        <div className="flex items-center gap-2 shrink-0">
          {badge && (
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                badgeClassName || 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {badge}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>
      {open && (
        <div className="border-t border-slate-200 dark:border-slate-800">{children}</div>
      )}
    </section>
  );
}

const WHATSAPP_STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  real_configured: { label: 'مضبوط بصيغة صالحة', tone: 'text-emerald-700 dark:text-emerald-300' },
  empty: { label: 'خاوي', tone: 'text-amber-700 dark:text-amber-300' },
  placeholder_default: { label: 'رقم افتراضي وهمي', tone: 'text-amber-700 dark:text-amber-300' },
  invalid: { label: 'صيغة غير صالحة', tone: 'text-rose-700 dark:text-rose-300' }
};

export function TechnicalMonitorView() {
  const { settings, cloudSyncEnabled, isOnline, setCurrentTab } = usePos();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(() => auth.currentUser);
  const [monitorSessionTick, setMonitorSessionTick] = useState(0);
  const [showPinUnlockModal, setShowPinUnlockModal] = useState(false);
  const [authReady, setAuthReady] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [report, setReport] = useState<TechnicalMonitorReport | null>(() => loadLastMonitorReport());
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [normalEventLogs, setNormalEventLogs] = useState<AuditLogEntry[]>([]);
  const [activeLogTab, setActiveLogTab] = useState<'faults' | 'events'>('faults');
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<'all' | MonitorSeverity>('all');
  const [expandedFindingIds, setExpandedFindingIds] = useState<Record<string, boolean>>({});
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);

  const isScanningRef = useRef(false);
  const prevOnlineRef = useRef<boolean>(isOnline);
  const prevSyncEnabledRef = useRef<boolean>(cloudSyncEnabled);
  const awaitingRecoveryRef = useRef<boolean>(false);
  const recoveryFiredForCurrentStateRef = useRef<boolean>(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
    });
    const onSessionChange = () => setMonitorSessionTick((t) => t + 1);
    window.addEventListener(TECHNICAL_MONITOR_ADMIN_EVENT, onSessionChange);
    return () => {
      unsub();
      window.removeEventListener(TECHNICAL_MONITOR_ADMIN_EVENT, onSessionChange);
    };
  }, []);

  const isEmailAdmin = useMemo(() => isTechnicalMonitorAdmin(firebaseUser), [firebaseUser]);
  const isAdmin = useMemo(
    () => isTechnicalMonitorAccessGranted(firebaseUser),
    [firebaseUser, monitorSessionTick]
  );

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    setIsLoadingLogs(true);
    void Promise.all([
      loadTechnicalMonitorAuditLogs(30, { onlyNormalEvents: false }),
      loadTechnicalMonitorAuditLogs(30, { onlyNormalEvents: true })
    ])
      .then(([faults, events]) => {
        if (active) {
          setAuditLogs(faults);
          setNormalEventLogs(events);
        }
      })
      .finally(() => {
        if (active) setIsLoadingLogs(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const handleAdminSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithGoogleForFirestore();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول بحساب المشرف.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRunScan = useCallback(
    async (opts?: { isRecoveryScan?: boolean }) => {
      if (!isAdmin || isScanningRef.current) return;
      isScanningRef.current = true;
      setScanError(null);
      if (!opts?.isRecoveryScan) {
        setRecoveryNotice(null);
      }
      setIsScanning(true);
      try {
        const actorEmail = firebaseUser?.email || 'manager_pin_session';
        const effectiveOnlineNow =
          typeof navigator !== 'undefined' ? navigator.onLine !== false && isOnline : isOnline;
        const nextReport = await runTechnicalMonitorScan({
          settings,
          scannedBy: actorEmail,
          isOnline: effectiveOnlineNow,
          syncEnabled: cloudSyncEnabled,
          isRecoveryScan: Boolean(opts?.isRecoveryScan)
        });
        setReport(nextReport);
        saveLastMonitorReport(nextReport);

        const isRealLoggableScan = nextReport.diagnostic?.shouldRecordInFaultLog !== false;
        if (!isRealLoggableScan) {
          awaitingRecoveryRef.current = true;
          recoveryFiredForCurrentStateRef.current = false;
          setRecoveryNotice(null);
          const eventEntry = await recordAuditEvent({
            action: 'technical_monitor_event',
            actor: actorEmail,
            details: buildAuditSummaryForReport(nextReport),
            syncToCloud: false
          });
          setNormalEventLogs((prev) =>
            [eventEntry, ...prev.filter((x) => x.id !== eventEntry.id)].slice(0, 30)
          );
        } else {
          if (opts?.isRecoveryScan && nextReport.summary.redCount === 0) {
            setRecoveryNotice('رجع الاتصال، كلشي خدام');
            awaitingRecoveryRef.current = false;
            const recEntry = await recordAuditEvent({
              action: 'technical_monitor_event',
              actor: actorEmail,
              details: 'حدث عادي | رجع الاتصال، كلشي خدام',
              syncToCloud: false
            });
            setNormalEventLogs((prev) =>
              [recEntry, ...prev.filter((x) => x.id !== recEntry.id)].slice(0, 30)
            );
          } else if (opts?.isRecoveryScan) {
            awaitingRecoveryRef.current = false;
          }

          const entry = await recordAuditEvent({
            action: 'technical_monitor_scan',
            actor: actorEmail,
            details: buildAuditSummaryForReport(nextReport),
            syncToCloud: true
          });
          setAuditLogs((prev) => [entry, ...prev.filter((x) => x.id !== entry.id)].slice(0, 30));
        }
      } catch (err) {
        setScanError(err instanceof Error ? err.message : 'وقع خطأ أثناء الفحص التقني.');
      } finally {
        isScanningRef.current = false;
        setIsScanning(false);
      }
    },
    [cloudSyncEnabled, firebaseUser?.email, isAdmin, isOnline, settings]
  );

  // Auto re-check ONCE when internet returns OR when sync is turned back ON
  useEffect(() => {
    const cameOnline = !prevOnlineRef.current && isOnline;
    const syncTurnedOn = !prevSyncEnabledRef.current && cloudSyncEnabled;
    const wentOffline = prevOnlineRef.current && !isOnline;
    const syncTurnedOff = prevSyncEnabledRef.current && !cloudSyncEnabled;

    prevOnlineRef.current = isOnline;
    prevSyncEnabledRef.current = cloudSyncEnabled;

    if (wentOffline || syncTurnedOff) {
      awaitingRecoveryRef.current = true;
      recoveryFiredForCurrentStateRef.current = false;
      setRecoveryNotice(null);
      return;
    }

    if (!isAdmin) return;
    if ((cameOnline || syncTurnedOn) && !recoveryFiredForCurrentStateRef.current) {
      // If both were off and only one came back, still run once so the message accurately reflects the remaining blocker!
      recoveryFiredForCurrentStateRef.current = true;
      void handleRunScan({ isRecoveryScan: true });
    }
  }, [cloudSyncEnabled, handleRunScan, isAdmin, isOnline]);

  const redFindings = useMemo(
    () => (report ? report.findings.filter((f) => f.severity === 'red') : []),
    [report]
  );
  const yellowFindings = useMemo(
    () => (report ? report.findings.filter((f) => f.severity === 'yellow') : []),
    [report]
  );
  const greenFindings = useMemo(
    () => (report ? report.findings.filter((f) => f.severity === 'green') : []),
    [report]
  );
  const grayFindings = useMemo(
    () => (report ? report.findings.filter((f) => f.severity === 'gray') : []),
    [report]
  );
  const orderedFindings = useMemo(
    () => [...grayFindings, ...redFindings, ...yellowFindings, ...greenFindings],
    [grayFindings, redFindings, yellowFindings, greenFindings]
  );
  const visibleFindings = useMemo(
    () =>
      severityFilter === 'all'
        ? orderedFindings
        : orderedFindings.filter((f) => f.severity === severityFilter),
    [orderedFindings, severityFilter]
  );

  const toggleFinding = (id: string) => {
    setExpandedFindingIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allVisibleExpanded =
    visibleFindings.length > 0 && visibleFindings.every((f) => Boolean(expandedFindingIds[f.id]));

  const toggleExpandAllVisible = () => {
    if (allVisibleExpanded) {
      setExpandedFindingIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const f of visibleFindings) next[f.id] = true;
      setExpandedFindingIds(next);
    }
  };

  // Strict Admin-Only Gate
  if (!authReady || !isAdmin) {
    return (
      <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-8 flex items-center justify-center" dir="rtl">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-black text-slate-900 dark:text-white">
              المراقب التقني — خاص بالمشرف فقط
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              هاد الصفحة ما كتبانش للزبناء ولا لغير حساب المشرف الموثّق. سجل الدخول بحساب الإدارة باش تفتح الفحص والتقارير.
            </p>
          </div>
          {firebaseUser && !isAdmin && (
            <div className="text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
              الحساب الحالي ما عندوش صلاحية الدخول لهاد الصفحة.
            </div>
          )}
          {authError && (
            <div className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
              {authError}
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowPinUnlockModal(true)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black transition-colors"
          >
            فتح بالرقم السري للمشرف
          </button>
          <button
            type="button"
            disabled={isSigningIn}
            onClick={handleAdminSignIn}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-60 text-white text-sm font-black transition-colors"
          >
            {isSigningIn ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول بحساب Google الموثق'}
          </button>
        </div>
        <PinGateModal
          isOpen={showPinUnlockModal}
          onClose={() => setShowPinUnlockModal(false)}
          onSuccess={() => grantTechnicalMonitorPinSession()}
          title="فتح المراقب التقني"
          description="دخل الرقم السري ديال المشرف باش تفتح الفحص والتقارير."
        />
      </div>
    );
  }

  const overallMeta = report ? severityMeta(report.summary.overallStatus) : null;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950" dir="rtl">
      <StickyPageHeader
        title="المراقب التقني"
        subtitle={`المستوى 1: قراءة وفحص فقط · آخر فحص: ${formatDateTimeAr(report?.checkedAtIso)}${report ? ` (${report.durationMs}ms)` : ''}`}
        subtitleTone={
          !report
            ? 'slate'
            : report.summary.overallStatus === 'gray'
            ? 'slate'
            : report.summary.overallStatus === 'red'
            ? 'red'
            : report.summary.overallStatus === 'yellow'
            ? 'amber'
            : 'green'
        }
        isAr={true}
        bleed={false}
        rightSlot={
          <div className="flex items-center gap-2 shrink-0">
            {!isEmailAdmin && (
              <button
                type="button"
                onClick={() => revokeTechnicalMonitorPinSession()}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
              >
                قفل
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleRunScan()}
              disabled={isScanning}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-black flex items-center gap-2 transition-colors shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'جاري الفحص...' : 'فحص دابا'}</span>
            </button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto space-y-6 pb-8">
          {scanError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3.5 text-xs font-bold text-rose-800 dark:text-rose-200">
              {scanError}
            </div>
          )}

          {/* Compact 3-Level Permissions Strip */}
          <section className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300">
              <FileSearch className="w-3.5 h-3.5 shrink-0" />
              <span>مستوى 1: فحص فقط</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-300">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>مستوى 2: موقوف بإذنك</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300">
              <Ban className="w-3.5 h-3.5 shrink-0" />
              <span>مستوى 3: ممنوع نهائياً</span>
            </span>
          </section>

          {!report ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
              <ShieldCheck className="w-10 h-10 mx-auto text-slate-400" />
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                مازال ما دار حتى فحص
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                اضغط على زر "فحص دابا" باش يفحص Supabase وCloudinary وCloudflare Worker الحي والإعدادات، ويعطيك التقرير بالدارجة.
              </p>
              <button
                type="button"
                onClick={() => void handleRunScan()}
                disabled={isScanning}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
                <span>فحص دابا</span>
              </button>
            </div>
          ) : (
            <>
              {/* Exact Diagnostic Banner (clearly separates offline / sync_off / both / real fault / recovery) */}
              {(() => {
                const diag = report.diagnostic;
                const liveBlocker =
                  !cloudSyncEnabled && !isOnline
                    ? {
                        state: 'sync_off_and_offline' as const,
                        severity: 'gray' as const,
                        message: 'المزامنة موقفة من عندك، والإنترنت مقطوعة',
                        detail: 'شعل المزامنة ورجع الإنترنت باش يعاود الفحص بوحدو. هاد الحالة ماشي عطب.'
                      }
                    : !cloudSyncEnabled
                    ? {
                        state: 'sync_off' as const,
                        severity: 'gray' as const,
                        message: 'المزامنة متوقفة من عندك، شعلها باش نفحص',
                        detail: 'المساعد التقني ما كيفحصش أصلاً والمزامنة موقفة من عندك. هاد الحالة ماشي عطب.'
                      }
                    : !isOnline
                    ? {
                        state: 'offline' as const,
                        severity: 'gray' as const,
                        message: 'الإنترنت متوقفة عن التطبيق، الفحص ما كملش',
                        detail: 'وضع الطيران أو ما كاين لا واي فاي لا بيانات. هاد الحالة ماشي عطب.'
                      }
                    : null;

                const activeBanner = liveBlocker
                  ? { ...liveBlocker, isRealFault: false }
                  : recoveryNotice
                  ? {
                      state: 'healthy' as const,
                      severity: 'green' as const,
                      message: recoveryNotice,
                      detail: 'تعاود الفحص تلقائياً بعد رجوع الاتصال أو تشغيل المزامنة، والخدمات خدامة مزيان.',
                      isRealFault: false
                    }
                  : diag;

                if (!activeBanner) return null;
                const bannerMeta = severityMeta(activeBanner.severity);
                const BannerIcon =
                  activeBanner.state === 'sync_off'
                    ? PauseCircle
                    : activeBanner.state === 'offline' || activeBanner.state === 'sync_off_and_offline'
                    ? WifiOff
                    : bannerMeta.icon;

                return (
                  <section
                    className={`rounded-2xl border p-4 sm:p-5 flex items-start gap-3.5 ${bannerMeta.borderClass} ${bannerMeta.bgClass}`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        activeBanner.severity === 'gray'
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          : activeBanner.severity === 'red'
                          ? 'bg-rose-600 text-white'
                          : activeBanner.severity === 'yellow'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      <BannerIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className={`text-sm sm:text-base font-black ${bannerMeta.textClass}`}>
                          {activeBanner.message}
                        </h2>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${bannerMeta.badgeClass}`}>
                          {bannerMeta.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {activeBanner.detail}
                      </p>
                    </div>
                  </section>
                );
              })()}

              {report.diagnostic?.scanCompleted !== false && (
                <>
              {/* Summary KPIs */}
              <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div className={`rounded-xl border p-3.5 ${overallMeta?.borderClass} ${overallMeta?.bgClass}`}>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">الحالة العامة</div>
                  <div className={`text-lg font-black mt-1 ${overallMeta?.textClass}`}>
                    {overallMeta?.label}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-1">
                    🔴 {report.summary.redCount} · 🟡 {report.summary.yellowCount} · 🟢 {report.summary.greenCount}
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Database className="w-3.5 h-3.5" />
                    <span>Supabase منشور</span>
                  </div>
                  <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {report.supabase.publishedCount}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    إجمالي: {report.supabase.totalCount ?? '؟'} · {report.supabase.latencyMs}ms
                  </div>
                  {report.supabase.fetchStatus && report.supabase.fetchStatus !== 'ok' && (
                    <div
                      className={`mt-1 text-[10px] font-bold ${
                        report.supabase.fetchStatus === 'empty_zero'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {report.supabase.fetchStatus === 'empty_zero'
                        ? 'نجح ورجع 0'
                        : report.supabase.fetchStatus === 'missing_env'
                        ? 'متغيرات ناقصة'
                        : `خطأ${report.supabase.errorHttpStatus ? ` HTTP ${report.supabase.errorHttpStatus}` : ''}`}
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Cloud className="w-3.5 h-3.5" />
                    <span>Cloudflare الحي</span>
                  </div>
                  <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {report.cloudflare.productCount}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {report.cloudflare.engine}
                    {report.cloudflare.workerVersion ? ` · v${report.cloudflare.workerVersion}` : ''} · {report.cloudflare.latencyMs}ms
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>صور Cloudinary</span>
                  </div>
                  <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {report.cloudinary.uniqueUrlsChecked}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                    مكسورة: {report.cloudinary.brokenUrls.length} · خاوية: {report.supabase.missingImages.length}
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>عمود cost (الطريق العمومي)</span>
                  </div>
                  <div
                    className={`text-sm font-black mt-2 ${
                      report.supabase.anonCanReadCost
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {report.supabase.anonCanReadCost === true
                      ? 'مكشوف فالمتجر العمومي'
                      : report.supabase.anonCanReadCost === false
                      ? 'محمي فالمتجر العمومي'
                      : 'غير معروف'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Cloudflare: {report.cloudflare.hasCostField ? 'تسريب' : 'خالي'}
                    {report.cloudflare.posGuardProtected === true
                      ? ' · POS (?scope=pos): محمي'
                      : report.cloudflare.posGuardProtected === false
                      ? ' · POS (?scope=pos): مكشوف'
                      : ''}
                  </div>
                </div>
              </section>

              {/* Live Comparison Table: Supabase vs Cloudflare */}
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    مقارنة Supabase مع Cloudflare الحي
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-black ${
                      report.cloudflare.parity.isExactMatch
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {report.cloudflare.parity.isExactMatch ? 'متطابقين 100%' : 'غير متطابقين'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-right">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-4 py-2.5 font-bold">العنصر</th>
                        <th className="px-4 py-2.5 font-bold">Supabase</th>
                        <th className="px-4 py-2.5 font-bold">Cloudflare الحي</th>
                        <th className="px-4 py-2.5 font-bold">الحالة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr>
                        <td className="px-4 py-2.5 font-bold">عدد المنتجات المنشورة</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">{report.supabase.publishedCount}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">{report.cloudflare.productCount}</td>
                        <td className="px-4 py-2.5 font-bold">
                          {report.cloudflare.parity.countDelta === 0 ? '✅ متطابق' : `❌ فرق ${report.cloudflare.parity.countDelta}`}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">اختلاف الأسماء</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">—</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">{report.cloudflare.parity.nameMismatches.length}</td>
                        <td className="px-4 py-2.5 font-bold">
                          {report.cloudflare.parity.nameMismatches.length === 0 ? '✅ متطابق' : '❌ كاين فرق'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">اختلاف الأثمنة</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">—</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">{report.cloudflare.parity.priceMismatches.length}</td>
                        <td className="px-4 py-2.5 font-bold">
                          {report.cloudflare.parity.priceMismatches.length === 0 ? '✅ متطابق' : '❌ كاين فرق'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">اختلاف روابط الصور</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">—</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">{report.cloudflare.parity.imageMismatches.length}</td>
                        <td className="px-4 py-2.5 font-bold">
                          {report.cloudflare.parity.imageMismatches.length === 0 ? '✅ متطابق' : '⚠️ كاين فرق'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">Cache-Control</td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">مباشر</td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">{report.cloudflare.cacheControl}</td>
                        <td className="px-4 py-2.5 font-bold">
                          {/no-store/i.test(report.cloudflare.cacheControl) ? '⚠️ بلا Cache' : '✅ مزيان'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Compact Findings List — all checks collapsed by default, expand on click */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `الكل (${orderedFindings.length})` },
                        { id: 'red', label: `عطب (${redFindings.length})` },
                        { id: 'yellow', label: `تحذير (${yellowFindings.length})` },
                        { id: 'green', label: `مزيان (${greenFindings.length})` }
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setSeverityFilter(chip.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                          severityFilter === chip.id
                            ? chip.id === 'red'
                              ? 'bg-rose-600 text-white'
                              : chip.id === 'yellow'
                              ? 'bg-amber-500 text-slate-950'
                              : chip.id === 'green'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  {visibleFindings.length > 0 && (
                    <button
                      type="button"
                      onClick={toggleExpandAllVisible}
                      className="text-[11px] font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline"
                    >
                      {allVisibleExpanded ? 'طي الكل' : 'فتح الكل'}
                    </button>
                  )}
                </div>

                {visibleFindings.length === 0 ? (
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-500">
                    ما كاين حتى فحص فهاد الفئة.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {visibleFindings.map((f) => (
                      <FindingRow
                        key={f.id}
                        finding={f}
                        expanded={Boolean(expandedFindingIds[f.id])}
                        onToggle={() => toggleFinding(f.id)}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* Collapsible Secondary Sections (all collapsed by default for a short, clean page) */}
              <div className="space-y-2">
                <CollapsibleSection
                  title="مقارنة Supabase مع Cloudflare الحي"
                  badge={
                    report.cloudflare.parity.isExactMatch
                      ? 'متطابقين 100%'
                      : `${report.supabase.publishedCount} مقابل ${report.cloudflare.productCount}`
                  }
                  badgeClassName={
                    report.cloudflare.parity.isExactMatch
                      ? 'bg-emerald-600 text-white'
                      : 'bg-rose-600 text-white'
                  }
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-right">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="px-4 py-2.5 font-bold">العنصر</th>
                          <th className="px-4 py-2.5 font-bold">Supabase</th>
                          <th className="px-4 py-2.5 font-bold">Cloudflare الحي</th>
                          <th className="px-4 py-2.5 font-bold">الحالة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        <tr>
                          <td className="px-4 py-2.5 font-bold">عدد المنتجات المنشورة</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{report.supabase.publishedCount}</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{report.cloudflare.productCount}</td>
                          <td className="px-4 py-2.5 font-bold">
                            {report.cloudflare.parity.countDelta === 0
                              ? '✅ متطابق'
                              : `❌ فرق ${report.cloudflare.parity.countDelta}`}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-bold">اختلاف الأسماء</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">—</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{report.cloudflare.parity.nameMismatches.length}</td>
                          <td className="px-4 py-2.5 font-bold">
                            {report.cloudflare.parity.nameMismatches.length === 0 ? '✅ متطابق' : '❌ كاين فرق'}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-bold">اختلاف الأثمنة</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">—</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{report.cloudflare.parity.priceMismatches.length}</td>
                          <td className="px-4 py-2.5 font-bold">
                            {report.cloudflare.parity.priceMismatches.length === 0 ? '✅ متطابق' : '❌ كاين فرق'}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-bold">اختلاف روابط الصور</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">—</td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{report.cloudflare.parity.imageMismatches.length}</td>
                          <td className="px-4 py-2.5 font-bold">
                            {report.cloudflare.parity.imageMismatches.length === 0 ? '✅ متطابق' : '⚠️ كاين فرق'}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-bold">Cache-Control</td>
                          <td className="px-4 py-2.5 font-mono text-[11px]">مباشر</td>
                          <td className="px-4 py-2.5 font-mono text-[11px]">{report.cloudflare.cacheControl}</td>
                          <td className="px-4 py-2.5 font-bold">
                            {/no-store/i.test(report.cloudflare.cacheControl) ? '⚠️ بلا Cache' : '✅ مزيان'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CollapsibleSection>

                <CollapsibleSection
                  title="فحص الإعدادات ومتغيرات البيئة (بلا عرض القيم)"
                  badge={
                    report.settingsAndEnv.envChecks.some(
                      (e) => e.scope === 'browser_public' && !e.present
                    )
                      ? 'كاين ناقص'
                      : 'موجودة'
                  }
                  badgeClassName={
                    report.settingsAndEnv.envChecks.some(
                      (e) => e.scope === 'browser_public' && !e.present
                    )
                      ? 'bg-rose-600 text-white'
                      : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  }
                >
                  <div className="p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2">
                        <span className="font-bold">رقم واتساب الكتالوج</span>
                        <div className="flex items-center gap-2">
                          <span className={`font-black ${WHATSAPP_STATUS_LABEL[report.settingsAndEnv.whatsappCatalogPhoneStatus]?.tone || ''}`}>
                            {WHATSAPP_STATUS_LABEL[report.settingsAndEnv.whatsappCatalogPhoneStatus]?.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                sessionStorage.setItem('kadi_settings_open_page', 'store');
                              } catch {
                                // ignore
                              }
                              setCurrentTab('settings');
                              window.dispatchEvent(new CustomEvent('kadi:open-store-whatsapp-settings'));
                            }}
                            data-testid="monitor-edit-whatsapp-btn"
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>تعديل رقم الواتساب</span>
                          </button>
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2">
                        <span className="font-bold">رقم واتساب البيع عن بعد</span>
                        <span className={`font-black ${WHATSAPP_STATUS_LABEL[report.settingsAndEnv.whatsappBusinessPhoneStatus]?.tone || ''}`}>
                          {WHATSAPP_STATUS_LABEL[report.settingsAndEnv.whatsappBusinessPhoneStatus]?.label}
                        </span>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-right">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                          <tr>
                            <th className="px-3 py-2 font-bold">المتغير</th>
                            <th className="px-3 py-2 font-bold">المكان</th>
                            <th className="px-3 py-2 font-bold">الحالة</th>
                            <th className="px-3 py-2 font-bold">ملاحظة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {report.settingsAndEnv.envChecks.map((env) => (
                            <tr key={env.key}>
                              <td className="px-3 py-2 font-mono">{env.key}</td>
                              <td className="px-3 py-2">
                                {env.scope === 'browser_public' ? 'عمومي (المتصفح)' : 'سري (السيرفر فقط)'}
                              </td>
                              <td className="px-3 py-2 font-black">
                                {env.scope === 'server_secret' ? (
                                  <span className="text-emerald-700 dark:text-emerald-300">غير موجود فالمتصفح ✅</span>
                                ) : env.present ? (
                                  <span className="text-emerald-700 dark:text-emerald-300">موجود</span>
                                ) : (
                                  <span className="text-rose-700 dark:text-rose-300">ناقص</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{env.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </CollapsibleSection>

                <CollapsibleSection
                  title="مقترحات المستوى 2 (معاينة فقط)"
                  badge={`${report.level2Proposals.length} مقترح`}
                  badgeClassName="bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300"
                  borderClassName="border-amber-200 dark:border-amber-800/70"
                >
                  <div className="p-4 space-y-3">
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      هاد الإصلاحات موقوفة حالياً حتى تراجع التقرير وتفعلها بإذن صريح فكل مرة.
                    </p>
                    {report.level2Proposals.length === 0 ? (
                      <p className="text-xs text-slate-500">ما كاين حتى مقترح إصلاح آمن دابا.</p>
                    ) : (
                      <div className="space-y-2">
                        {report.level2Proposals.map((prop) => (
                          <div
                            key={prop.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2 text-xs"
                          >
                            <div className="font-black text-slate-900 dark:text-white">
                              {prop.productName}{' '}
                              <span className="font-mono text-[10px] text-slate-500">({prop.productId})</span>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400">{prop.reason}</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[10px]">
                              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-2 break-all">
                                <div className="font-sans font-bold text-rose-700 dark:text-rose-300 mb-0.5">الحالي (قبل):</div>
                                {extractShortCloudinaryLabel(prop.currentValue)}
                              </div>
                              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-2 break-all">
                                <div className="font-sans font-bold text-emerald-700 dark:text-emerald-300 mb-0.5">المقترح من D1 (بعد):</div>
                                {extractShortCloudinaryLabel(prop.proposedValue)}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled
                                className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 text-[11px] font-bold cursor-not-allowed"
                              >
                                موافقة (موقوف — المستوى 1 فقط)
                              </button>
                              <button
                                type="button"
                                disabled
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 text-[11px] font-bold cursor-not-allowed"
                              >
                                إلغاء
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CollapsibleSection>

                <CollapsibleSection
                  title="شنو ما يقدرش المتصفح يفحصو بوحدو"
                  badge={`${report.unverifiedItems.length} عناصر`}
                >
                  <ul className="p-4 space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {report.unverifiedItems.map((line, idx) => (
                      <li key={`unv_${idx}`}>• {line}</li>
                    ))}
                  </ul>
                </CollapsibleSection>
              </div>
              </>
              )}
            </>
          )}

          {/* Collapsible Immutable Audit Log (strictly separated: Faults/Scans vs Normal Events) */}
          <CollapsibleSection
            title="سجل المراقبة والأحداث"
            badge={
              isLoadingLogs
                ? 'جاري التحميل...'
                : `${auditLogs.length} فحص/عطب · ${normalEventLogs.length} حدث عادي`
            }
          >
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveLogTab('faults')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeLogTab === 'faults'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                سجل الأعطاب والفحوصات ({auditLogs.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveLogTab('events')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeLogTab === 'events'
                    ? 'bg-slate-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                الأحداث العادية ({normalEventLogs.length})
              </button>
            </div>
            {(activeLogTab === 'faults' ? auditLogs : normalEventLogs).length === 0 ? (
              <p className="p-4 text-xs text-slate-500">
                {activeLogTab === 'faults'
                  ? 'ما كاين حتى عطب أو فحص مسجل بعد (الحالات الوهمية ما كتدخلش هنا).'
                  : 'ما كاين حتى حدث عادي مسجل بعد (انقطاع الإنترنت أو إيقاف المزامنة أو رجوع الاتصال).'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-4 py-2 font-bold">الوقت</th>
                      <th className="px-4 py-2 font-bold">النوع</th>
                      <th className="px-4 py-2 font-bold">التفاصيل</th>
                      <th className="px-4 py-2 font-bold">الحساب</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(activeLogTab === 'faults' ? auditLogs : normalEventLogs).map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-2 font-mono text-[11px] whitespace-nowrap">
                          {formatDateTimeAr(log.createdAtIso)}
                        </td>
                        <td className="px-4 py-2 font-bold whitespace-nowrap">
                          {log.action === 'technical_monitor_fix'
                            ? 'إصلاح بموافقة'
                            : log.action === 'technical_monitor_event'
                            ? 'حدث عادي'
                            : 'فحص مستوى 1'}
                        </td>
                        <td className="px-4 py-2 font-mono text-[11px] break-words">
                          {log.details}
                        </td>
                        <td className="px-4 py-2 font-mono text-[11px] whitespace-nowrap">
                          {log.actor}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CollapsibleSection>
        </div>
      </div>
    </div>
  );
}
