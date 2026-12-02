import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  User
} from 'firebase/auth';
import {
  auth,
  consumeGoogleRedirectCredential,
  isCapacitorNativeOrWebView,
  normalizeGoogleAuthError
} from '../firebase';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/gmail.send'
];

export const BACKUP_FOLDER_NAME = 'Kadi POS Backups';
export const INVOICES_FOLDER_NAME = 'Kadi POS Invoices';

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'consent', include_granted_scopes: 'true' });

export const WORKSPACE_AUTH_CHANGED_EVENT = 'kadi:workspace-auth-changed';

// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let cachedTokenExpiresAt = 0;
let isSigningIn = false;

const TOKEN_DEFAULT_TTL_MS = 50 * 60 * 1000;

function setCachedToken(token: string | null) {
  cachedAccessToken = token;
  cachedTokenExpiresAt = token ? Date.now() + TOKEN_DEFAULT_TTL_MS : 0;
  notifyWorkspaceAuthChanged();
}

function notifyWorkspaceAuthChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(WORKSPACE_AUTH_CHANGED_EVENT, {
        detail: { hasToken: Boolean(getWorkspaceAccessToken()) }
      })
    );
  }
}

export interface GoogleDriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export const initGoogleWorkspaceAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthCleared?: () => void
) => {
  let cancelled = false;
  void consumeGoogleRedirectCredential().then((result) => {
    if (cancelled || !result?.user) return;
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      setCachedToken(credential.accessToken);
      onAuthSuccess?.(result.user, credential.accessToken);
    }
  });

  const unsub = onAuthStateChanged(auth, (user) => {
    const token = getWorkspaceAccessToken();
    if (user && token) {
      onAuthSuccess?.(user, token);
    } else if (!user) {
      setCachedToken(null);
      onAuthCleared?.();
    } else if (!isSigningIn && !token) {
      onAuthCleared?.();
    }
  });

  return () => {
    cancelled = true;
    unsub();
  };
};

export const signInWithGoogleWorkspace = async (): Promise<{
  user: User | null;
  accessToken: string | null;
  redirected?: boolean;
}> => {
  isSigningIn = true;
  try {
    const res = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(res);
    const token = credential?.accessToken || null;
    if (token) {
      setCachedToken(token);
    }
    return {
      user: res.user,
      accessToken: token,
      redirected: false
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
    if (
      !isCapacitorNativeOrWebView() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, provider);
      return { user: null, accessToken: null, redirected: true };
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
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (): string | null => {
  if (!cachedAccessToken) return null;
  if (cachedTokenExpiresAt > 0 && Date.now() >= cachedTokenExpiresAt) {
    cachedAccessToken = null;
    cachedTokenExpiresAt = 0;
    return null;
  }
  return cachedAccessToken;
};

export const getCurrentWorkspaceUser = (): User | null => {
  try {
    return auth.currentUser;
  } catch {
    return null;
  }
};

export const signOutGoogleWorkspace = async (): Promise<void> => {
  setCachedToken(null);
  await auth.signOut();
};

async function requireToken(): Promise<string> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }
  return token;
}

async function driveFetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const token = await requireToken();
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {})
    }
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    notifyWorkspaceAuthChanged();
    throw new Error('AUTH_EXPIRED');
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Drive API error (${res.status}): ${errBody || res.statusText}`);
  }

  return res.json() as Promise<T>;
}

export async function ensureKadiDriveFolderByName(
  folderName: string,
  preferredId?: string
): Promise<string> {
  if (preferredId) {
    try {
      const check = await driveFetchJson<{ id: string; trashed?: boolean }>(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(preferredId)}?fields=id,trashed`
      );
      if (check?.id && !check.trashed) {
        return check.id;
      }
    } catch {
      // Folder may no longer exist or be accessible; create/search below
    }
  }

  const q = encodeURIComponent(
    `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const search = await driveFetchJson<{ files?: { id: string }[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&spaces=drive`
  );

  if (search.files && search.files.length > 0) {
    return search.files[0].id;
  }

  const created = await driveFetchJson<{ id: string }>(
    'https://www.googleapis.com/drive/v3/files?fields=id',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder'
      })
    }
  );
  return created.id;
}

export async function ensureKadiDriveFolder(preferredId?: string): Promise<string> {
  return ensureKadiDriveFolderByName(BACKUP_FOLDER_NAME, preferredId);
}

export async function ensureKadiInvoicesDriveFolder(preferredId?: string): Promise<string> {
  return ensureKadiDriveFolderByName(INVOICES_FOLDER_NAME, preferredId);
}

export async function listDriveFolderFiles(folderId: string): Promise<GoogleDriveFileItem[]> {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const data = await driveFetchJson<{ files?: GoogleDriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=30&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)`
  );
  return data.files || [];
}

export async function uploadFileToDriveFolder(params: {
  folderId: string;
  filename: string;
  content: string | Blob;
  mimeType: string;
}): Promise<GoogleDriveFileItem> {
  const token = await requireToken();
  const metadata = {
    name: params.filename,
    parents: [params.folderId]
  };

  const boundary = `kadi_pos_boundary_${Date.now()}`;
  const contentBlob =
    params.content instanceof Blob
      ? params.content
      : new Blob([params.content], { type: params.mimeType });

  const multipartBody = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
      contentBlob,
      `\r\n--${boundary}--`
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    }
  );

  if (res.status === 401) {
    cachedAccessToken = null;
    notifyWorkspaceAuthChanged();
    throw new Error('AUTH_EXPIRED');
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Drive upload failed (${res.status}): ${errText}`);
  }

  return res.json() as Promise<GoogleDriveFileItem>;
}

export async function uploadJsonBackupToGoogleDrive(params: {
  backupObject: Record<string, unknown>;
  filename: string;
  preferredFolderId?: string;
}): Promise<{ folderId: string; file: GoogleDriveFileItem }> {
  const folderId = await ensureKadiDriveFolder(params.preferredFolderId);
  const file = await uploadFileToDriveFolder({
    folderId,
    filename: params.filename,
    content: JSON.stringify(params.backupObject, null, 2),
    mimeType: 'application/json'
  });
  return { folderId, file };
}

export async function downloadDriveFileText(fileId: string): Promise<string> {
  const token = await requireToken();
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` }
    }
  );
  if (res.status === 401) {
    cachedAccessToken = null;
    notifyWorkspaceAuthChanged();
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(`Failed to download Drive file (${res.status})`);
  }
  return res.text();
}

export async function downloadDriveFileBlob(fileId: string): Promise<Blob> {
  const token = await requireToken();
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` }
    }
  );
  if (res.status === 401) {
    cachedAccessToken = null;
    notifyWorkspaceAuthChanged();
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(`Failed to load Drive file (${res.status})`);
  }
  return res.blob();
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  const token = await requireToken();
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    }
  );
  if (res.status === 401) {
    cachedAccessToken = null;
    notifyWorkspaceAuthChanged();
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok && res.status !== 204) {
    throw new Error(`Failed to delete Drive file (${res.status})`);
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(''));
}

function encodeBase64UrlFromBytes(bytes: Uint8Array): string {
  return uint8ToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeRfc2047Subject(subject: string): string {
  const bytes = new TextEncoder().encode(subject);
  return `=?UTF-8?B?${uint8ToBase64(bytes)}?=`;
}

function wrapBase6476(b64: string): string {
  return b64.replace(/(.{1,76})/g, '$1\r\n').trimEnd();
}

export async function sendGmailHtmlMessage(params: {
  to: string;
  subject: string;
  htmlBody: string;
}): Promise<{ id: string }> {
  const token = await requireToken();
  const bodyB64 = wrapBase6476(uint8ToBase64(new TextEncoder().encode(params.htmlBody)));
  const mime = [
    `To: ${params.to.trim()}`,
    `Subject: ${encodeRfc2047Subject(params.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    bodyB64
  ].join('\r\n');

  const raw = encodeBase64UrlFromBytes(new TextEncoder().encode(mime));

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ raw })
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    notifyWorkspaceAuthChanged();
    throw new Error('AUTH_EXPIRED');
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gmail send error (${res.status}): ${errText}`);
  }

  return res.json() as Promise<{ id: string }>;
}

export interface GmailAttachmentInput {
  filename: string;
  mimeType: string;
  contentBase64: string;
}

export async function sendGmailMessageWithAttachment(params: {
  to: string;
  subject: string;
  htmlBody: string;
  attachments: GmailAttachmentInput[];
}): Promise<{ id: string }> {
  const token = await requireToken();
  const boundary = `kadi_mime_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const htmlB64 = wrapBase6476(uint8ToBase64(new TextEncoder().encode(params.htmlBody)));

  const mimeSections: string[] = [
    `To: ${params.to.trim()}`,
    `Subject: ${encodeRfc2047Subject(params.subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    htmlB64
  ];

  for (const att of params.attachments) {
    const encodedFilename = encodeRfc2047Subject(att.filename);
    mimeSections.push(
      `--${boundary}`,
      `Content-Type: ${att.mimeType}; name="${encodedFilename}"`,
      `Content-Disposition: attachment; filename="${encodedFilename}"`,
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase6476(att.contentBase64)
    );
  }

  mimeSections.push(`--${boundary}--`);

  const fullMime = mimeSections.join('\r\n');
  const raw = encodeBase64UrlFromBytes(new TextEncoder().encode(fullMime));

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ raw })
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    notifyWorkspaceAuthChanged();
    throw new Error('AUTH_EXPIRED');
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gmail attachment send error (${res.status}): ${errText}`);
  }

  return res.json() as Promise<{ id: string }>;
}
