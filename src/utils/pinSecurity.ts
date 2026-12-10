import { AppUser, CloudSyncedStaffUser } from '../types';

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

export function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  const W = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let a = H[0], b = H[1], c = H[2], d = H[3];
    let e = H[4], f = H[5], g = H[6], h = H[7];

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

export function hashPosPin(pin: string, storeScope = 'kadi_pos_default'): string {
  const clean = (pin || '').trim();
  if (!clean) return '';
  return `sha256:${sha256Hex(`${storeScope}::${clean}`)}`;
}

export function verifyPosPin(
  candidatePin: string,
  storedHash?: string | null,
  fallbackPlainPin?: string | null,
  storeScope = 'kadi_pos_default'
): boolean {
  const clean = (candidatePin || '').trim();
  if (!clean) return false;
  if (storedHash && storedHash.startsWith('sha256:')) {
    return hashPosPin(clean, storeScope) === storedHash;
  }
  if (fallbackPlainPin) {
    return clean === fallbackPlainPin.trim();
  }
  return false;
}

export function toCloudSyncedStaffUser(
  user: AppUser,
  storeScope = 'kadi_pos_default'
): CloudSyncedStaffUser {
  const computedHash =
    user.pin && user.pin !== '****'
      ? hashPosPin(user.pin, storeScope)
      : user.pinHash || hashPosPin('1234', storeScope);
  return {
    id: user.id,
    name: user.name.trim().slice(0, 80),
    role: user.role,
    pinHash: computedHash,
    ...(user.avatar ? { avatar: user.avatar } : {}),
    active: user.active !== false,
    createdAt: user.createdAt || new Date().toISOString().slice(0, 10),
    ...(user.updatedAt ? { updatedAt: user.updatedAt } : {})
  };
}

export const PIN_MAX_FAILED_ATTEMPTS = 5;
export const PIN_LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const PIN_RATE_LIMIT_STORAGE_PREFIX = 'kadi_pin_rl_v1_';

interface PinRateLimitRecord {
  failures: number[];
  lockedUntil: number;
}

const memoryPinRateLimitMap = new Map<string, PinRateLimitRecord>();

function readPinRateLimitRecord(scope: string): PinRateLimitRecord {
  const key = `${PIN_RATE_LIMIT_STORAGE_PREFIX}${scope}`;
  const fallback = memoryPinRateLimitMap.get(key) || { failures: [], lockedUntil: 0 };
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PinRateLimitRecord>;
    return {
      failures: Array.isArray(parsed.failures)
        ? parsed.failures.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
        : [],
      lockedUntil: typeof parsed.lockedUntil === 'number' && Number.isFinite(parsed.lockedUntil) ? parsed.lockedUntil : 0
    };
  } catch {
    return fallback;
  }
}

function writePinRateLimitRecord(scope: string, record: PinRateLimitRecord): void {
  const key = `${PIN_RATE_LIMIT_STORAGE_PREFIX}${scope}`;
  memoryPinRateLimitMap.set(scope, record);
  memoryPinRateLimitMap.set(key, record);
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(record));
  } catch {
    // ignore storage quota errors
  }
}

export function checkPinRateLimit(
  scope = 'manager',
  now = Date.now()
): { allowed: boolean; remainingAttempts: number; retryAfterSeconds: number; lockedUntil: number } {
  const rec = readPinRateLimitRecord(scope);
  if (rec.lockedUntil > now) {
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
      lockedUntil: rec.lockedUntil
    };
  }
  const recentFailures = rec.failures.filter((ts) => ts > now - PIN_LOCKOUT_WINDOW_MS);
  if (recentFailures.length !== rec.failures.length || rec.lockedUntil > 0) {
    writePinRateLimitRecord(scope, { failures: recentFailures, lockedUntil: 0 });
  }
  return {
    allowed: true,
    remainingAttempts: Math.max(0, PIN_MAX_FAILED_ATTEMPTS - recentFailures.length),
    retryAfterSeconds: 0,
    lockedUntil: 0
  };
}

export function recordPinAttempt(
  scope = 'manager',
  success: boolean,
  now = Date.now()
): { allowed: boolean; remainingAttempts: number; retryAfterSeconds: number; lockedUntil: number } {
  if (success) {
    const key = `${PIN_RATE_LIMIT_STORAGE_PREFIX}${scope}`;
    memoryPinRateLimitMap.delete(key);
    memoryPinRateLimitMap.delete(scope);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore
      }
    }
    return { allowed: true, remainingAttempts: PIN_MAX_FAILED_ATTEMPTS, retryAfterSeconds: 0, lockedUntil: 0 };
  }

  const rec = readPinRateLimitRecord(scope);
  const recentFailures = rec.failures.filter((ts) => ts > now - PIN_LOCKOUT_WINDOW_MS);
  recentFailures.push(now);
  const lockedUntil =
    recentFailures.length >= PIN_MAX_FAILED_ATTEMPTS ? now + PIN_LOCKOUT_WINDOW_MS : 0;
  writePinRateLimitRecord(scope, { failures: recentFailures, lockedUntil });

  if (lockedUntil > now) {
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil - now) / 1000)),
      lockedUntil
    };
  }

  return {
    allowed: true,
    remainingAttempts: Math.max(0, PIN_MAX_FAILED_ATTEMPTS - recentFailures.length),
    retryAfterSeconds: 0,
    lockedUntil: 0
  };
}

export function clearPinRateLimit(scope = 'manager'): void {
  void recordPinAttempt(scope, true);
}

