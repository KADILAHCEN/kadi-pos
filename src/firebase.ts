import { getApps, initializeApp, FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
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
import { getStorage } from 'firebase/storage';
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

export const app = getFirebaseApp();
export const db = createFirestoreClient(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
void setPersistence(auth, browserLocalPersistence).catch(() => {});
export const activeFirebaseConfig = firebaseConfig;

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
  return err instanceof Error ? err : new Error(msg);
}

export async function signInWithGoogleForFirestore(): Promise<User | null> {
  try {
    const cred = await signInWithPopup(auth, syncGoogleProvider);
    return cred.user;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
    if (
      !isCapacitorNativeOrWebView() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, syncGoogleProvider);
      return null;
    }
    if (
      isCapacitorNativeOrWebView() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        msg.includes('disallowed_useragent'))
    ) {
      throw new Error('DISALLOWED_WEBVIEW_OAUTH');
    }
    throw normalizeGoogleAuthError(err);
  }
}

let pendingRedirectResultPromise: Promise<UserCredential | null> | null = null;

export function consumeGoogleRedirectCredential(): Promise<UserCredential | null> {
  if (!pendingRedirectResultPromise) {
    pendingRedirectResultPromise = getRedirectResult(auth)
      .then((result) => {
        return result ?? null;
      })
      .catch(() => null);
  }
  return pendingRedirectResultPromise;
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  const res = await consumeGoogleRedirectCredential();
  return res?.user || null;
}

export async function ensureFirebaseAuthSession(): Promise<User> {
  if (auth.currentUser) {
    return auth.currentUser;
  }
  try {
    const cred = await runWithTimeout(
      signInAnonymously(auth),
      10_000,
      'انتهت مهلة تسجيل الدخول التلقائي (signInAnonymously)'
    );
    return cred.user;
  } catch (err) {
    console.error('Firebase signInAnonymously error:', err);
    throw err;
  }
}

export async function signOutFromFirestore(): Promise<void> {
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
