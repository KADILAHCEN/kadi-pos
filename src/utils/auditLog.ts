import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { isCloudAuthenticatedUser, resolveActiveStoreDocIdForUser } from './firestoreSync';

export type AuditActionType =
  | 'price_override'
  | 'order_deleted'
  | 'cash_drawer_open'
  | 'credit_cleared'
  | 'security_change';

export interface AuditLogEntry {
  id: string;
  action: AuditActionType;
  actor: string;
  details: string;
  createdAtIso: string;
}

const AUDIT_STORAGE_KEY = 'kadi_pos_audit_logs_v1';
const MAX_LOCAL_AUDIT_ENTRIES = 500;

function generateAuditId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `audit_${Date.now()}_${rand}`;
}

export function loadLocalAuditLogs(): AuditLogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function recordAuditEvent(params: {
  action: AuditActionType;
  actor?: string;
  details: string;
  syncToCloud?: boolean;
}): Promise<AuditLogEntry> {
  const entry: AuditLogEntry = {
    id: generateAuditId(),
    action: params.action,
    actor: String(params.actor || auth.currentUser?.email || 'pos_operator').trim().slice(0, 160),
    details: String(params.details || '').trim().slice(0, 500),
    createdAtIso: new Date().toISOString()
  };

  if (typeof window !== 'undefined') {
    try {
      const prev = loadLocalAuditLogs();
      const next = [entry, ...prev].slice(0, MAX_LOCAL_AUDIT_ENTRIES);
      window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore localStorage quota errors
    }
  }

  if (params.syncToCloud !== false && isCloudAuthenticatedUser(auth.currentUser)) {
    const storeDocId = resolveActiveStoreDocIdForUser(auth.currentUser);
    const path = `kadi_pos/${storeDocId}/audit_logs/${entry.id}`;
    try {
      await setDoc(doc(db, 'kadi_pos', storeDocId, 'audit_logs', entry.id), {
        id: entry.id,
        action: entry.action,
        actor: entry.actor,
        details: entry.details,
        ownerUid: auth.currentUser.uid,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      // Never block POS operation on background audit sync error, but surface structured diagnostic
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // recorded to console via handleFirestoreError
      }
    }
  }

  return entry;
}
