import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Lock, X, Delete, Mail, KeyRound, Check, ArrowRight, ShieldCheck } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { playSound } from '../../utils/audio';
import { checkPinRateLimit } from '../../utils/pinSecurity';
import { verifyPinWithRateLimit } from '../../utils/backendSecurityClient';
import { auth, signInWithGoogleForFirestore } from '../../firebase';
import { isTechnicalMonitorAdmin } from '../../utils/technicalMonitor';
import { recordAuditEvent } from '../../utils/auditLog';
import {
  formatLockoutDuration,
  isValidNewPinFormat,
  PIN_RECOVERY_ADMIN_EMAIL,
  sendManagerPinRecoveryEmail,
  verifyRecoveryCodeChallenge,
  consumeRecoveryResetTicket
} from '../../utils/pinRecovery';

interface PinGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
}

type ModalView = 'pin' | 'recovery_send' | 'recovery_verify' | 'recovery_reset';

export const PinGateModal: React.FC<PinGateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  title,
  description
}) => {
  const { verifyManagerPin, updateManagerPinHash, language } = usePos();
  const isAr = language === 'ar';

  const [view, setView] = useState<ModalView>('pin');
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);
  const [isVerifying, setIsVerifying] = useState(false);

  // Verified Firebase admin user (required for Gmail recovery)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(() => auth.currentUser);
  const isVerifiedAdmin = isTechnicalMonitorAdmin(firebaseUser);

  // Gmail 6-digit recovery state (code itself is never logged or displayed)
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [recoveryExpiresAtMs, setRecoveryExpiresAtMs] = useState<number | null>(null);
  const [recoverySecondsLeft, setRecoverySecondsLeft] = useState(0);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isSigningInAdmin, setIsSigningInAdmin] = useState(false);
  const [resetTicket, setResetTicket] = useState<string | null>(null);
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmNewPinInput, setConfirmNewPinInput] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setView('pin');
      setPin('');
      setErrorMsg(null);
      setInfoMsg(null);
      setRecoveryCodeInput('');
      setResetTicket(null);
      setNewPinInput('');
      setConfirmNewPinInput('');
      return;
    }
    const status = checkPinRateLimit('kadi_pos_default:manager');
    setLockSeconds(status.allowed ? 0 : status.retryAfterSeconds);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || lockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockSeconds((prev) => {
        if (prev <= 1) {
          setErrorMsg(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, lockSeconds]);

  useEffect(() => {
    if (!isOpen || !recoveryExpiresAtMs || view !== 'recovery_verify') {
      setRecoverySecondsLeft(0);
      return;
    }
    const updateLeft = () => {
      const left = Math.max(0, Math.ceil((recoveryExpiresAtMs - Date.now()) / 1000));
      setRecoverySecondsLeft(left);
    };
    updateLeft();
    const timer = window.setInterval(updateLeft, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, recoveryExpiresAtMs, view]);

  if (!isOpen) return null;

  const submitPin = async (candidate: string) => {
    if (isVerifying || lockSeconds > 0 || candidate.length < 4) return;
    setIsVerifying(true);
    try {
      const outcome = await verifyPinWithRateLimit({
        pin: candidate,
        scope: 'manager',
        storeId: 'kadi_pos_default',
        localCheck: (value) => verifyManagerPin(value, { skipRateLimitRecord: true })
      });
      if (outcome.ok) {
        playSound('success');
        setPin('');
        setErrorMsg(null);
        onSuccess();
        onClose();
      } else {
        playSound('error');
        setPin('');
        if (outcome.retryAfterSeconds && outcome.retryAfterSeconds > 0) {
          setLockSeconds(outcome.retryAfterSeconds);
        }
        const remMsg =
          typeof outcome.remainingAttempts === 'number' && outcome.remainingAttempts > 0
            ? isAr
              ? ` (باقي ${outcome.remainingAttempts} محاولات)`
              : ` (${outcome.remainingAttempts} attempts left)`
            : '';
        setErrorMsg(
          outcome.retryAfterSeconds
            ? isAr
              ? `تسد الدخول مؤقتاً بعد 5 محاولات غلاطة. انتظر ${formatLockoutDuration(outcome.retryAfterSeconds, true)}.`
              : `Locked for ${formatLockoutDuration(outcome.retryAfterSeconds, false)} after 5 failed attempts.`
            : `${isAr ? 'الرقم السري غير صحيح! عاود المحاولة.' : 'Invalid PIN! Please try again.'}${remMsg}`
        );
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleKeyPress = (num: string) => {
    if (lockSeconds > 0 || isVerifying) return;
    if (pin.length < 6) {
      const nextPin = pin + num;
      setPin(nextPin);
      setErrorMsg(null);
      playSound('beep');

      if (nextPin.length === 6) {
        window.setTimeout(() => {
          void submitPin(nextPin);
        }, 100);
      }
    }
  };

  const handleDelete = () => {
    if (lockSeconds > 0 || isVerifying) return;
    setPin((prev) => prev.slice(0, -1));
    setErrorMsg(null);
  };

  const handleSignInAdminForRecovery = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsSigningInAdmin(true);
    try {
      const signedIn = await signInWithGoogleForFirestore();
      setFirebaseUser(signedIn);
      if (!isTechnicalMonitorAdmin(signedIn)) {
        setErrorMsg(
          isAr
            ? 'خاص تدخل بحساب جمايل المشرف الموثق باش تسترجع الرقم السري.'
            : 'Please sign in with the verified admin Google account.'
        );
      }
    } catch {
      setErrorMsg(
        isAr ? 'تعذر تسجيل الدخول بجوجل. عاود جرب.' : 'Google sign-in failed. Please try again.'
      );
    } finally {
      setIsSigningInAdmin(false);
    }
  };

  const handleSendRecoveryCode = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!isVerifiedAdmin) {
      setErrorMsg(
        isAr
          ? 'خاص تدخل الأول بحساب جمايل المشرف الموثق.'
          : 'Sign in with the verified admin Google account first.'
      );
      return;
    }
    setIsSendingCode(true);
    try {
      const res = await sendManagerPinRecoveryEmail({
        targetEmail: PIN_RECOVERY_ADMIN_EMAIL,
        storeScope: 'kadi_pos_default'
      });
      if (!res.ok) {
        playSound('error');
        setErrorMsg(res.error || (isAr ? 'تعذر إرسال الكود.' : 'Could not send recovery code.'));
        return;
      }
      playSound('success');
      setRecoveryExpiresAtMs(res.expiresAtMs || Date.now() + 10 * 60 * 1000);
      setRecoveryCodeInput('');
      setInfoMsg(
        isAr
          ? 'تصيفط كود من 6 أرقام لجمايل المشرف الموثق. صالح 10 دقائق ويستعمل مرة وحدة.'
          : 'A 6-digit code was sent to the verified admin Gmail (valid 10 min, single-use).'
      );
      setView('recovery_verify');
    } finally {
      setIsSendingCode(false);
    }
  };

  const handleVerifyRecoveryCode = () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const res = verifyRecoveryCodeChallenge(recoveryCodeInput, 'kadi_pos_default');
    if (!res.ok || !res.resetTicket) {
      playSound('error');
      setErrorMsg(res.error || (isAr ? 'الكود غير صحيح.' : 'Invalid recovery code.'));
      return;
    }
    playSound('success');
    setResetTicket(res.resetTicket);
    setRecoveryCodeInput('');
    setNewPinInput('');
    setConfirmNewPinInput('');
    setView('recovery_reset');
  };

  const handleCompleteRecoveryReset = () => {
    setErrorMsg(null);
    if (!isValidNewPinFormat(newPinInput)) {
      setErrorMsg(
        isAr ? 'الرقم السري الجديد خاص يكون 4 إلى 6 أرقام.' : 'New PIN must be 4 to 6 digits.'
      );
      return;
    }
    if (newPinInput !== confirmNewPinInput) {
      setErrorMsg(
        isAr ? 'الرقمين الجداد ما متطابقينش.' : 'New PIN entries do not match.'
      );
      return;
    }
    if (!resetTicket || !consumeRecoveryResetTicket(resetTicket, 'kadi_pos_default')) {
      setErrorMsg(
        isAr
          ? 'سالات صلاحية طلب التغيير أو تستعمل قبل. عاود صيفط كود جديد.'
          : 'Recovery session expired or already used. Request a new code.'
      );
      setView('recovery_send');
      setResetTicket(null);
      return;
    }

    updateManagerPinHash(newPinInput);
    void recordAuditEvent({
      action: 'security_change',
      details: 'تم استرجاع وتبديل الرقم السري للمدير عبر كود Gmail موثق'
    });
    playSound('success');
    setLockSeconds(0);
    setNewPinInput('');
    setConfirmNewPinInput('');
    setResetTicket(null);
    onSuccess();
    onClose();
  };

  const slotCount = Math.max(4, pin.length);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center text-center animate-in zoom-in-95 duration-200 text-slate-900 dark:text-white">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 end-4 w-8 h-8 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
          aria-label={isAr ? 'إغلاق' : 'Close'}
        >
          <X className="w-5 h-5" />
        </button>

        {view === 'pin' && (
          <>
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-inner mb-3">
              <Lock className="w-7 h-7 stroke-[2.5]" />
            </div>

            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              {title || (isAr ? 'حماية الدخول بالرقم السري' : 'Enter Manager PIN')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-[260px] leading-relaxed">
              {description ||
                (isAr
                  ? 'دخل الرقم السري ديال المدير (4 إلى 6 أرقام) للمتابعة.'
                  : 'Enter the manager PIN (4–6 digits) to proceed.')}
            </p>

            {/* PIN Indicators (4–6 digits) */}
            <div className="flex items-center justify-center gap-3 my-5">
              {Array.from({ length: slotCount }).map((_, idx) => {
                const isFilled = pin.length > idx;
                return (
                  <div
                    key={idx}
                    className={`w-4 h-4 rounded-full transition-all duration-200 ${
                      isFilled
                        ? 'bg-emerald-600 dark:bg-emerald-400 scale-110 shadow-sm'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                );
              })}
            </div>

            {/* Error / Lockout message */}
            {(errorMsg || lockSeconds > 0) && (
              <div className="mb-4 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold leading-relaxed w-full">
                {lockSeconds > 0
                  ? isAr
                    ? `تسد الدخول مؤقتاً للحماية (${formatLockoutDuration(lockSeconds, true)})`
                    : `Locked for security (${formatLockoutDuration(lockSeconds, false)})`
                  : errorMsg}
              </div>
            )}

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2.5 w-full max-w-[240px] mb-3">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={lockSeconds > 0 || isVerifying}
                  onClick={() => handleKeyPress(digit)}
                  className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 disabled:opacity-45 text-slate-900 dark:text-white font-mono font-bold text-lg transition-all active:scale-95 shadow-2xs"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                disabled={lockSeconds > 0 || isVerifying}
                onClick={() => setPin('')}
                className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 disabled:opacity-45 text-slate-500 font-bold text-xs transition-all active:scale-95"
              >
                {isAr ? 'مسح' : 'Clear'}
              </button>
              <button
                type="button"
                disabled={lockSeconds > 0 || isVerifying}
                onClick={() => handleKeyPress('0')}
                className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 disabled:opacity-45 text-slate-900 dark:text-white font-mono font-bold text-lg transition-all active:scale-95 shadow-2xs"
              >
                0
              </button>
              <button
                type="button"
                disabled={lockSeconds > 0 || isVerifying}
                onClick={handleDelete}
                className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 disabled:opacity-45 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all active:scale-95"
              >
                <Delete className="w-5 h-5 rtl:scale-x-[-1]" />
              </button>
            </div>

            <button
              type="button"
              disabled={lockSeconds > 0 || isVerifying || pin.length < 4}
              onClick={() => void submitPin(pin)}
              className="w-full max-w-[240px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors mb-3"
            >
              <Check className="w-4 h-4" />
              <span>{isAr ? 'دخول' : 'Unlock'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setInfoMsg(null);
                setView('recovery_send');
              }}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1.5 mb-2"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{isAr ? 'نسيت الرقم السري؟' : 'Forgot PIN?'}</span>
            </button>

            <div className="text-[11px] text-slate-400">
              {isAr
                ? 'حماية مفعّلة: كيتسد الدخول 15 دقيقة بعد 5 محاولات غلاطة'
                : 'Locks for 15 minutes after 5 failed attempts'}
            </div>
          </>
        )}

        {view === 'recovery_send' && (
          <div className="w-full space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Mail className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                {isAr ? 'استرجاع الرقم السري بالجمايل' : 'Recover PIN via Gmail'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                {isAr
                  ? 'غادي نصيفطو كود من 6 أرقام لجمايل المشرف الموثق، صالح 10 دقائق ويستعمل مرة وحدة فقط.'
                  : 'A single-use 6-digit code (valid 10 min) will be sent to the verified admin Gmail.'}
              </p>
            </div>

            {isVerifiedAdmin ? (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'حساب المشرف الموثق جاهز' : 'Verified admin account ready'}</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-300 leading-relaxed">
                  {isAr
                    ? 'الأمان: خاص تسجل الدخول الأول بحساب Google الموثق ديال المشرف باش يتصيفط الكود.'
                    : 'Security: Sign in with the verified admin Google account first.'}
                </div>
                <button
                  type="button"
                  disabled={isSigningInAdmin}
                  onClick={() => void handleSignInAdminForRecovery()}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white text-xs font-extrabold transition-colors disabled:opacity-50"
                >
                  {isSigningInAdmin
                    ? isAr
                      ? 'جاري التحقق...'
                      : 'Signing in...'
                    : isAr
                    ? 'دخول بحساب Google الموثق'
                    : 'Sign in with verified Google'}
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold">
                {errorMsg}
              </div>
            )}

            {isVerifiedAdmin && (
              <button
                type="button"
                disabled={isSendingCode}
                onClick={() => void handleSendRecoveryCode()}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <Mail className="w-4 h-4" />
                <span>
                  {isSendingCode
                    ? isAr
                      ? 'جاري الإرسال...'
                      : 'Sending...'
                    : isAr
                    ? 'صيفط كود من 6 أرقام لجمايل المشرف'
                    : 'Send 6-digit code to admin Gmail'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setInfoMsg(null);
                setView('pin');
              }}
              className="w-full py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
            >
              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" />
              <span>{isAr ? 'رجوع للرقم السري' : 'Back to PIN'}</span>
            </button>
          </div>
        )}

        {view === 'recovery_verify' && (
          <div className="w-full space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <KeyRound className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                {isAr ? 'دخل كود التحقق' : 'Enter Verification Code'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {recoverySecondsLeft > 0
                  ? isAr
                    ? `الكود صالح لمدة ${formatLockoutDuration(recoverySecondsLeft, true)} (مرة وحدة).`
                    : `Expires in ${formatLockoutDuration(recoverySecondsLeft, false)} (single-use).`
                  : isAr
                  ? 'سالات مدة الكود. صيفط كود جديد.'
                  : 'Code expired. Request a new code.'}
              </p>
            </div>

            {infoMsg && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                {infoMsg}
              </div>
            )}

            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={recoveryCodeInput}
              onChange={(e) => {
                setRecoveryCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                setErrorMsg(null);
              }}
              placeholder="••••••"
              className="w-full px-4 py-3 text-center text-2xl font-mono font-black tracking-[0.45em] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-emerald-500"
            />

            {errorMsg && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={recoveryCodeInput.length !== 6 || recoverySecondsLeft === 0}
              onClick={handleVerifyRecoveryCode}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-extrabold transition-colors"
            >
              {isAr ? 'تأكيد الكود' : 'Verify Code'}
            </button>

            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                disabled={isSendingCode}
                onClick={() => void handleSendRecoveryCode()}
                className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-50"
              >
                {isAr ? 'عاود صيفط كود جديد' : 'Resend code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setInfoMsg(null);
                  setView('pin');
                }}
                className="font-bold text-slate-500 hover:underline"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        )}

        {view === 'recovery_reset' && (
          <div className="w-full space-y-3.5 text-start">
            <div className="text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                {isAr ? 'دخل رقم سري جديد' : 'Set New Manager PIN'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {isAr
                  ? 'دخل الرقم السري الجديد جوج مرات. غادي يتحفظ مشفّر ويدخلك ديريكت.'
                  : 'Enter your new 4–6 digit PIN twice. It will be stored encrypted.'}
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'الرقم السري الجديد (4 إلى 6 أرقام)' : 'New PIN (4–6 digits)'}
              </label>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={newPinInput}
                onChange={(e) => {
                  setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setErrorMsg(null);
                }}
                placeholder="••••"
                className="w-full px-3.5 py-2.5 text-sm font-mono font-bold tracking-widest bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'عاود الرقم السري الجديد' : 'Confirm New PIN'}
              </label>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={confirmNewPinInput}
                onChange={(e) => {
                  setConfirmNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setErrorMsg(null);
                }}
                placeholder="••••"
                className="w-full px-3.5 py-2.5 text-sm font-mono font-bold tracking-widest bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-emerald-500"
              />
            </div>

            {errorMsg && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold text-center">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleCompleteRecoveryReset}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>{isAr ? 'حفظ والدخول للوحة' : 'Save & Unlock'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
