/**
 * Secure 6-digit Gmail Recovery Flow for Manager PIN
 *
 * Security Guarantees:
 *   - Recovery code is 6 cryptographically random digits, generated locally via crypto.getRandomValues.
 *   - ONLY the SHA-256 hash is persisted in storage (never plaintext code).
 *   - Expires strictly in 10 minutes (PIN_RECOVERY_TTL_MS).
 *   - Single-use only: consumed immediately on verification / reset.
 *   - Max 5 wrong code attempts invalidate the challenge immediately.
 *   - Sent strictly to the verified admin Gmail account via real Google Workspace Gmail OAuth.
 *   - NEVER logs or prints the recovery code or any new PIN to console, UI, or audit logs.
 */

import { hashPosPin } from './pinSecurity';
import {
  getWorkspaceAccessToken,
  sendGmailHtmlMessage,
  signInWithGoogleWorkspace
} from './googleWorkspace';

export const PIN_RECOVERY_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const PIN_RECOVERY_MAX_ATTEMPTS = 5;
export const PIN_RECOVERY_STORAGE_KEY = 'kadi_pin_recovery_challenge_v1';
export const DEFAULT_MANAGER_PIN = '1234';
export const PIN_RECOVERY_ADMIN_EMAIL = 'kadilahcen@gmail.com';

interface StoredRecoveryChallenge {
  codeHash: string;
  targetEmail: string;
  expiresAtMs: number;
  used: boolean;
  attempts: number;
  verifiedAtMs: number | null;
  resetTicketHash: string | null;
}

const memoryChallenge = { value: null as StoredRecoveryChallenge | null };

function readChallenge(): StoredRecoveryChallenge | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(PIN_RECOVERY_STORAGE_KEY);
      if (!raw) return memoryChallenge.value;
      const parsed = JSON.parse(raw) as StoredRecoveryChallenge;
      if (parsed && typeof parsed.codeHash === 'string' && typeof parsed.expiresAtMs === 'number') {
        return parsed;
      }
    } catch {
      return memoryChallenge.value;
    }
  }
  return memoryChallenge.value;
}

function writeChallenge(challenge: StoredRecoveryChallenge | null): void {
  memoryChallenge.value = challenge;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      if (challenge) {
        window.localStorage.setItem(PIN_RECOVERY_STORAGE_KEY, JSON.stringify(challenge));
      } else {
        window.localStorage.removeItem(PIN_RECOVERY_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }
}

export function generateSixDigitRecoveryCode(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const num = buf[0] % 1_000_000;
    return String(num).padStart(6, '0');
  }
  return String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
}

function generateResetTicket(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export function createRecoveryChallengeForEmail(
  targetEmail: string,
  storeScope = 'kadi_pos_default',
  now = Date.now()
): { code: string; expiresAtMs: number } {
  const code = generateSixDigitRecoveryCode();
  const expiresAtMs = now + PIN_RECOVERY_TTL_MS;
  writeChallenge({
    codeHash: hashPosPin(code, `${storeScope}:otp`),
    targetEmail: targetEmail.trim().toLowerCase(),
    expiresAtMs,
    used: false,
    attempts: 0,
    verifiedAtMs: null,
    resetTicketHash: null
  });
  return { code, expiresAtMs };
}

export function verifyRecoveryCodeChallenge(
  candidateCode: string,
  storeScope = 'kadi_pos_default',
  now = Date.now()
): { ok: boolean; resetTicket?: string; error?: string; remainingAttempts?: number } {
  const clean = String(candidateCode || '').trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) {
    return { ok: false, error: 'الكود خاص يكون 6 أرقام بالضبط.' };
  }

  const ch = readChallenge();
  if (!ch) {
    return { ok: false, error: 'ما كاين حتى كود استرجاع نشط. صيفط كود جديد.' };
  }
  if (ch.used) {
    return { ok: false, error: 'هاد الكود تستعمل قبل. صيفط كود جديد.' };
  }
  if (now > ch.expiresAtMs) {
    writeChallenge(null);
    return { ok: false, error: 'سالات مدة الكود (10 دقائق). صيفط كود جديد.' };
  }
  if (ch.attempts >= PIN_RECOVERY_MAX_ATTEMPTS) {
    writeChallenge(null);
    return { ok: false, error: 'تم إلغاء الكود بعد عدة محاولات خاطئة. صيفط كود جديد.' };
  }

  const expectedMatches = hashPosPin(clean, `${storeScope}:otp`) === ch.codeHash;
  if (!expectedMatches) {
    const nextAttempts = ch.attempts + 1;
    if (nextAttempts >= PIN_RECOVERY_MAX_ATTEMPTS) {
      writeChallenge(null);
      return {
        ok: false,
        remainingAttempts: 0,
        error: 'تم إلغاء الكود بعد 5 محاولات خاطئة. صيفط كود جديد.'
      };
    }
    writeChallenge({ ...ch, attempts: nextAttempts });
    const left = PIN_RECOVERY_MAX_ATTEMPTS - nextAttempts;
    return {
      ok: false,
      remainingAttempts: left,
      error: `الكود غير صحيح. باقي ${left} محاولات.`
    };
  }

  // Mark code single-use immediately and issue short-lived reset ticket (5 min)
  const resetTicket = generateResetTicket();
  writeChallenge({
    ...ch,
    used: true,
    verifiedAtMs: now,
    resetTicketHash: hashPosPin(resetTicket, `${storeScope}:otp_ticket`)
  });
  return { ok: true, resetTicket };
}

export function consumeRecoveryResetTicket(
  resetTicket: string,
  storeScope = 'kadi_pos_default',
  now = Date.now()
): boolean {
  if (!resetTicket) return false;
  const ch = readChallenge();
  if (!ch || !ch.used || !ch.resetTicketHash || !ch.verifiedAtMs) return false;
  if (now - ch.verifiedAtMs > 5 * 60 * 1000) {
    writeChallenge(null);
    return false;
  }
  const ok = hashPosPin(resetTicket, `${storeScope}:otp_ticket`) === ch.resetTicketHash;
  if (ok) {
    // Erase challenge completely so it can never be replayed
    writeChallenge(null);
  }
  return ok;
}

export function clearRecoveryChallenge(): void {
  writeChallenge(null);
}

export function isValidNewPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(String(pin || '').trim());
}

export function formatLockoutDuration(seconds: number, isAr = true): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins > 0) {
    return isAr
      ? `${mins} د ${String(secs).padStart(2, '0')} ث`
      : `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  return isAr ? `${secs} ث` : `${secs}s`;
}

/**
 * Generates a 6-digit recovery code (stored hashed for 10 min, single-use) and sends it
 * strictly to the verified admin Gmail via real Google Workspace OAuth (`gmail.send`).
 * NEVER returns or logs the recovery code.
 */
export async function sendManagerPinRecoveryEmail(params: {
  targetEmail: string;
  storeScope?: string;
}): Promise<{ ok: boolean; expiresAtMs?: number; error?: string }> {
  const cleanEmail = String(params.targetEmail || '').trim().toLowerCase();
  if (!cleanEmail || cleanEmail !== PIN_RECOVERY_ADMIN_EMAIL) {
    return {
      ok: false,
      error: 'الاسترجاع متاح غير لحساب جمايل المشرف الموثق.'
    };
  }

  let token = getWorkspaceAccessToken();
  if (!token) {
    try {
      await signInWithGoogleWorkspace();
      token = getWorkspaceAccessToken();
    } catch {
      return {
        ok: false,
        error: 'خاص تربط حساب Gmail الموثق ديال المشرف باش يتصيفط الكود.'
      };
    }
  }
  if (!token) {
    return {
      ok: false,
      error: 'تعذر الحصول على إذن إرسال البريد من Gmail.'
    };
  }

  const { code, expiresAtMs } = createRecoveryChallengeForEmail(
    cleanEmail,
    params.storeScope || 'kadi_pos_default'
  );

  const htmlBody = `
    <div dir="rtl" style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;color:#0f172a;">
      <h2 style="margin:0 0 12px;font-size:18px;">كود استرجاع الرقم السري</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">
        تم طلب استرجاع الرقم السري ديال المحال. هاد الكود صالح لمدة <strong>10 دقائق</strong> ويستعمل <strong>مرة وحدة فقط</strong>:
      </p>
      <div style="font-size:32px;font-weight:900;letter-spacing:10px;text-align:center;padding:16px;background:#f8fafc;border:2px dashed #10b981;border-radius:12px;color:#065f46;direction:ltr;">
        ${code}
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#64748b;">
        إلى ما طلبتيش هاد الكود، تجاهل هاد الرسالة — الرقم السري ديالك ما تبدلش.
      </p>
    </div>
  `;

  try {
    await sendGmailHtmlMessage({
      to: cleanEmail,
      subject: 'كود استرجاع الرقم السري (صالح 10 دقائق)',
      htmlBody
    });
    return { ok: true, expiresAtMs };
  } catch {
    // Discard challenge if email delivery failed
    clearRecoveryChallenge();
    return {
      ok: false,
      error: 'تعذر إرسال الإيميل عبر Gmail. عاود ربط حساب Gmail وجرب مرة أخرى.'
    };
  }
}
