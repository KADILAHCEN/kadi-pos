import { getApps, initializeApp, FirebaseApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  signInAnonymously,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
  UserCredential
} from 'firebase/auth';
import {
  Firestore,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  doc,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

let appInstance: FirebaseApp | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!appInstance) {
    const existing = getApps();
    appInstance = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  }
  return appInstance;
}

function createFirestoreClient(firebaseApp: FirebaseApp): Firestore {
  try {
    return initializeFirestore(
      firebaseApp,
      {
        experimentalForceLongPolling: true,
        localCache: memoryLocalCache()
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  }
}

function createAuthClient(firebaseApp: FirebaseApp): Auth {
  // Initialize Auth without global popupRedirectResolver so Firebase Auth does NOT
  // proactively open https://<authDomain>/__/auth/iframe at startup (which triggers
  // auth/network-request-failed in restricted iframes or offline sessions).
  try {
    return initializeAuth(firebaseApp, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence
      ]
    });
  } catch {
    return getAuth(firebaseApp);
  }
}

export const app = getFirebaseApp();
export const db = createFirestoreClient(app);
export const auth = createAuthClient(app);
export const activeFirebaseConfig = firebaseConfig;

export const REQUIRED_FIREBASE_AUTH_DOMAIN = 'kadi-pos.firebaseapp.com';
const GOOGLE_REDIRECT_PENDING_KEY = 'kadi_google_redirect_pending_v1';

export function getFirebaseAuthorizedDomainInfo(): {
  authDomain: string;
  isExpectedAuthDomain: boolean;
  currentHost: string;
} {
  const authDomain = (firebaseConfig.authDomain || '').trim();
  const currentHost = typeof window !== 'undefined' ? window.location.hostname || '' : '';
  return {
    authDomain,
    isExpectedAuthDomain: authDomain === REQUIRED_FIREBASE_AUTH_DOMAIN,
    currentHost
  };
}

export function runWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 10_000,
  timeoutMessage = 'Request timed out after 10 seconds'
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`deadline-exceeded: ${timeoutMessage}`));
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const syncGoogleProvider = new GoogleAuthProvider();
syncGoogleProvider.setCustomParameters({ prompt: 'select_account' });

export function isCapacitorNativeOrWebView(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
    return true;
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  return /; wv\)/i.test(ua);
}

export function normalizeGoogleAuthError(err: unknown): Error {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  const combined = `${code} ${msg}`.toLowerCase();

  if (combined.includes('disallowed_useragent')) {
    return new Error('DISALLOWED_WEBVIEW_OAUTH');
  }
  if (code === 'auth/unauthorized-domain' || combined.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return new Error(`UNAUTHORIZED_DOMAIN:${host}`);
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error('auth/popup-closed-by-user');
  }
  if (code === 'auth/network-request-failed' || combined.includes('network-request-failed')) {
    const friendly = new Error(
      'auth/network-request-failed: تعذر الاتصال بخدمة مصادقة Google. تحقق من الاتصال بالإنترنت أو اسمح بالنوافذ المنبثقة لهذا الموقع.'
    ) as Error & { code?: string };
    friendly.code = 'auth/network-request-failed';
    return friendly;
  }
  return err instanceof Error ? err : new Error(msg);
}

export function markGoogleRedirectPending(pending: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (pending) {
      window.sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, String(Date.now()));
    } else {
      window.sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function consumeGoogleRedirectPendingFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY);
    if (!raw) return false;
    window.sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < 15 * 60 * 1000;
  } catch {
    return false;
  }
}

function shouldFallbackToRedirect(err: unknown): boolean {
  const code = String((err as { code?: unknown })?.code || '').toLowerCase();
  const msg = String(err instanceof Error ? err.message : err || '').toLowerCase();
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment' ||
    msg.includes('popup-blocked') ||
    msg.includes('operation-not-supported-in-this-environment')
  );
}

export async function signInWithGoogleCredential(
  provider: GoogleAuthProvider = syncGoogleProvider
): Promise<{ user: User | null; credential: UserCredential | null; redirected: boolean }> {
  // Prefer signInWithPopup on standard browsers/iframes because redirect domains in preview
  // environments are not auto-registered and __/auth/iframe redirect probes can fail.
  if (!isCapacitorNativeOrWebView()) {
    try {
      const credential = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
      markGoogleRedirectPending(false);
      return { user: credential.user, credential, redirected: false };
    } catch (popupErr) {
      if (!shouldFallbackToRedirect(popupErr)) {
        throw normalizeGoogleAuthError(popupErr);
      }
    }
  }

  try {
    markGoogleRedirectPending(true);
    await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
    return { user: null, credential: null, redirected: true };
  } catch (err) {
    markGoogleRedirectPending(false);
    throw normalizeGoogleAuthError(err);
  }
}

export async function signInWithGoogleForFirestore(): Promise<User | null> {
  const res = await signInWithGoogleCredential(syncGoogleProvider);
  return res.user;
}

export interface GoogleRedirectOutcome {
  user: User | null;
  credential: UserCredential | null;
  wasRedirectAttempt: boolean;
  error: Error | null;
}

let pendingRedirectOutcomePromise: Promise<GoogleRedirectOutcome> | null = null;

export function consumeGoogleRedirectOutcome(): Promise<GoogleRedirectOutcome> {
  if (!pendingRedirectOutcomePromise) {
    const wasRedirectAttempt = consumeGoogleRedirectPendingFlag();
    if (!wasRedirectAttempt) {
      // Only query getRedirectResult when our app actually initiated a redirect;
      // otherwise Firebase Auth opens a hidden __/auth/iframe that can fail with auth/network-request-failed.
      pendingRedirectOutcomePromise = Promise.resolve({
        user: auth.currentUser || null,
        credential: null,
        wasRedirectAttempt: false,
        error: null
      });
    } else {
      pendingRedirectOutcomePromise = getRedirectResult(auth, browserPopupRedirectResolver)
        .then((result) => {
          const user = result?.user || auth.currentUser || null;
          if (!user) {
            return {
              user: null,
              credential: null,
              wasRedirectAttempt: true,
              error: new Error('GOOGLE_REDIRECT_INCOMPLETE')
            };
          }
          return {
            user,
            credential: result ?? null,
            wasRedirectAttempt: true,
            error: null
          };
        })
        .catch((err) => ({
          user: null,
          credential: null,
          wasRedirectAttempt: true,
          error: normalizeGoogleAuthError(err)
        }));
    }
  }
  return pendingRedirectOutcomePromise;
}

export async function consumeGoogleRedirectCredential(): Promise<UserCredential | null> {
  const outcome = await consumeGoogleRedirectOutcome();
  return outcome.credential;
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  const outcome = await consumeGoogleRedirectOutcome();
  return outcome.user;
}

let anonymousAuthDisabled = false;

export function isAnonymousAuthDisabledError(err: unknown): boolean {
  const code = String((err as { code?: unknown })?.code || '').toLowerCase();
  const msg = String(err instanceof Error ? err.message : err || '').toLowerCase();
  return (
    code === 'auth/admin-restricted-operation' ||
    code === 'auth/operation-not-allowed' ||
    msg.includes('admin-restricted-operation') ||
    msg.includes('operation-not-allowed')
  );
}

export function isAnonymousAuthUnavailable(): boolean {
  return anonymousAuthDisabled;
}

export function normalizeAnonymousAuthError(err: unknown): Error {
  if (isAnonymousAuthDisabledError(err)) {
    anonymousAuthDisabled = true;
    const friendly = new Error(
      'تسجيل الدخول المجهول (Anonymous) غير مفعّل في Firebase Console (auth/admin-restricted-operation). يرجى تسجيل الدخول بحساب Google، أو تفعيل Anonymous من Authentication > Sign-in method.'
    ) as Error & { code?: string };
    friendly.code = 'auth/admin-restricted-operation';
    return friendly;
  }
  const code = String((err as { code?: unknown })?.code || '').toLowerCase();
  const msg = String(err instanceof Error ? err.message : err || '').toLowerCase();
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    const friendly = new Error(
      'auth/network-request-failed: تعذر الاتصال بخدمة المصادقة في Firebase. يرجى التحقق من الاتصال بالإنترنت.'
    ) as Error & { code?: string };
    friendly.code = 'auth/network-request-failed';
    return friendly;
  }
  return err instanceof Error ? err : new Error(String(err || 'Anonymous sign-in failed'));
}

export async function signInAnonymouslyForSync(): Promise<User> {
  if (auth.currentUser) {
    return auth.currentUser;
  }
  if (anonymousAuthDisabled) {
    throw normalizeAnonymousAuthError({ code: 'auth/admin-restricted-operation' });
  }
  try {
    const cred = await runWithTimeout(
      signInAnonymously(auth),
      10_000,
      'انتهت مهلة المتابعة بدون حساب (signInAnonymously)'
    );
    return cred.user;
  } catch (err) {
    const normalized = normalizeAnonymousAuthError(err);
    if (isAnonymousAuthDisabledError(err)) {
      console.warn('Firebase anonymous auth is disabled in console (auth/admin-restricted-operation); Google sign-in required.');
    } else {
      console.warn('Firebase signInAnonymously warning:', normalized.message);
    }
    throw normalized;
  }
}

export async function ensureFirebaseAuthSession(): Promise<User> {
  return signInAnonymouslyForSync();
}

export async function signOutFromFirestore(): Promise<void> {
  markGoogleRedirectPending(false);
  await signOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  code?: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const rawCode =
    error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
    ...(rawCode ? { code: rawCode } : {}),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error:', rawCode || 'unknown', rawMessage, errInfo);
  const wrapped = new Error(JSON.stringify(errInfo)) as Error & { code?: string };
  if (rawCode) wrapped.code = rawCode;
  throw wrapped;
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        return;
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}

void testConnection();
