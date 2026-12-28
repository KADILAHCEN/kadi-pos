import { beforeEach, describe, expect, it } from 'vitest';
import {
  PIN_RECOVERY_ADMIN_EMAIL,
  PIN_RECOVERY_STORAGE_KEY,
  PIN_RECOVERY_TTL_MS,
  clearRecoveryChallenge,
  consumeRecoveryResetTicket,
  createRecoveryChallengeForEmail,
  formatLockoutDuration,
  generateSixDigitRecoveryCode,
  isValidNewPinFormat,
  verifyRecoveryCodeChallenge
} from '../pinRecovery';
import {
  PIN_LOCKOUT_WINDOW_MS,
  PIN_MAX_FAILED_ATTEMPTS,
  checkPinRateLimit,
  clearPinRateLimit,
  hashPosPin,
  recordPinAttempt,
  verifyPosPin
} from '../pinSecurity';

describe('Manager PIN security, hashing, lockout & Gmail 6-digit recovery', () => {
  const scope = 'test_store_scope';

  beforeEach(() => {
    clearRecoveryChallenge();
    clearPinRateLimit(`${scope}:manager`);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it('generates 6-digit recovery codes and stores only SHA-256 hash', () => {
    const code = generateSixDigitRecoveryCode();
    expect(/^\d{6}$/.test(code)).toBe(true);

    const created = createRecoveryChallengeForEmail(PIN_RECOVERY_ADMIN_EMAIL, scope, 1_000_000);
    expect(/^\d{6}$/.test(created.code)).toBe(true);
    expect(created.expiresAtMs).toBe(1_000_000 + PIN_RECOVERY_TTL_MS);

    if (typeof window !== 'undefined' && window.localStorage) {
      const storedRaw = window.localStorage.getItem(PIN_RECOVERY_STORAGE_KEY) || '';
      expect(storedRaw).toContain('codeHash');
      expect(storedRaw).not.toContain(created.code);
    }
  });

  it('rejects expired recovery codes after 10 minutes', () => {
    const t0 = 5_000_000;
    const { code } = createRecoveryChallengeForEmail(PIN_RECOVERY_ADMIN_EMAIL, scope, t0);
    const expiredCheck = verifyRecoveryCodeChallenge(code, scope, t0 + PIN_RECOVERY_TTL_MS + 1);
    expect(expiredCheck.ok).toBe(false);
  });

  it('enforces single-use on both recovery code and reset ticket', () => {
    const t0 = 10_000_000;
    const { code } = createRecoveryChallengeForEmail(PIN_RECOVERY_ADMIN_EMAIL, scope, t0);

    const first = verifyRecoveryCodeChallenge(code, scope, t0 + 1000);
    expect(first.ok).toBe(true);
    expect(typeof first.resetTicket).toBe('string');

    // Replay of the same 6-digit code MUST fail
    const replay = verifyRecoveryCodeChallenge(code, scope, t0 + 2000);
    expect(replay.ok).toBe(false);

    // First ticket consumption succeeds
    expect(consumeRecoveryResetTicket(first.resetTicket!, scope, t0 + 3000)).toBe(true);
    // Replay of the reset ticket MUST fail
    expect(consumeRecoveryResetTicket(first.resetTicket!, scope, t0 + 4000)).toBe(false);
  });

  it('invalidates recovery challenge after 5 wrong code attempts', () => {
    const t0 = 20_000_000;
    const { code } = createRecoveryChallengeForEmail(PIN_RECOVERY_ADMIN_EMAIL, scope, t0);
    const wrongCode = code === '000000' ? '111111' : '000000';

    for (let i = 1; i <= 5; i++) {
      const res = verifyRecoveryCodeChallenge(wrongCode, scope, t0 + i * 1000);
      expect(res.ok).toBe(false);
    }

    // Even the real code must be rejected after 5 failed attempts
    const afterInvalidated = verifyRecoveryCodeChallenge(code, scope, t0 + 6000);
    expect(afterInvalidated.ok).toBe(false);
  });

  it('locks PIN login for exactly 15 minutes after 5 failed attempts', () => {
    expect(PIN_MAX_FAILED_ATTEMPTS).toBe(5);
    expect(PIN_LOCKOUT_WINDOW_MS).toBe(15 * 60 * 1000);

    const t0 = 30_000_000;
    const rateKey = `${scope}:manager`;
    for (let i = 1; i < 5; i++) {
      const r = recordPinAttempt(rateKey, false, t0 + i * 100);
      expect(r.allowed).toBe(true);
      expect(r.remainingAttempts).toBe(5 - i);
    }

    const fifth = recordPinAttempt(rateKey, false, t0 + 500);
    expect(fifth.allowed).toBe(false);
    expect(fifth.retryAfterSeconds).toBe(900);

    // Still locked at 14m 59s
    expect(checkPinRateLimit(rateKey, t0 + 500 + 15 * 60 * 1000 - 1000).allowed).toBe(false);
    // Unlocks after 15m
    expect(checkPinRateLimit(rateKey, t0 + 500 + 15 * 60 * 1000 + 1000).allowed).toBe(true);
  });

  it('validates new PIN format, verifies SHA-256 hash strictly, and formats durations', () => {
    expect(isValidNewPinFormat('1234')).toBe(true);
    expect(isValidNewPinFormat('987654')).toBe(true);
    expect(isValidNewPinFormat('123')).toBe(false);
    expect(isValidNewPinFormat('12ab')).toBe(false);

    const customHash = hashPosPin('5829', scope);
    expect(customHash).not.toContain('5829');
    expect(verifyPosPin('5829', customHash, null, scope)).toBe(true);
    expect(verifyPosPin('1234', customHash, null, scope)).toBe(false);

    expect(formatLockoutDuration(900, true)).toBe('15 د 00 ث');
    expect(formatLockoutDuration(45, true)).toBe('45 ث');
  });
});
