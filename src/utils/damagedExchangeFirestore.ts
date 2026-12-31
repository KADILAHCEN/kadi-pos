import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, runWithTimeout } from '../firebase';
import type {
  DamageExchangeRecord,
  DamageReversalRecord,
  DamagedGoodsRecord
} from '../types';
import {
  ensureStoreParentDocExists,
  isCloudAuthenticatedUser,
  resolveActiveStoreDocId
} from './firestoreSync';

const DAMAGED_RECORDS_SUBCOL = 'damaged_records';
const DAMAGE_REVERSALS_SUBCOL = 'damage_reversals';
const DAMAGE_EXCHANGES_SUBCOL = 'damage_exchanges';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function pushDamagedRecordToFirestore(
  record: DamagedGoodsRecord,
  actorName: string
): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (!isCloudAuthenticatedUser(auth.currentUser)) return false;
  const user = auth.currentUser!;
  const ensured = await ensureStoreParentDocExists({
    user,
    deviceId: 'pos',
    deviceName: 'Kadi POS',
    cashierName: actorName || 'مدير'
  });
  const docPath = `kadi_pos/${ensured.storeDocId}/${DAMAGED_RECORDS_SUBCOL}/${record.id}`;
  try {
    const payload = stripUndefined({
      ...record,
      ownerUid: ensured.ownerUid,
      createdAtServer: serverTimestamp()
    });
    await runWithTimeout(
      setDoc(doc(db, 'kadi_pos', ensured.storeDocId, DAMAGED_RECORDS_SUBCOL, record.id), payload),
      10_000,
      'انتهت مهلة مزامنة سجل التلف في Firestore'
    );
    return true;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    } catch {
      return false;
    }
  }
}

export async function pushDamageReversalToFirestore(
  reversal: DamageReversalRecord,
  actorName: string,
  parentRecord?: DamagedGoodsRecord
): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (!isCloudAuthenticatedUser(auth.currentUser)) return false;
  const user = auth.currentUser!;
  if (parentRecord) {
    await pushDamagedRecordToFirestore(parentRecord, actorName);
  }
  const ensured = await ensureStoreParentDocExists({
    user,
    deviceId: 'pos',
    deviceName: 'Kadi POS',
    cashierName: actorName || 'مدير'
  });
  const docPath = `kadi_pos/${ensured.storeDocId}/${DAMAGE_REVERSALS_SUBCOL}/${reversal.id}`;
  try {
    const payload = stripUndefined({
      ...reversal,
      ownerUid: ensured.ownerUid,
      createdAtServer: serverTimestamp()
    });
    await runWithTimeout(
      setDoc(doc(db, 'kadi_pos', ensured.storeDocId, DAMAGE_REVERSALS_SUBCOL, reversal.id), payload),
      10_000,
      'انتهت مهلة مزامنة العملية العكسية للتلف في Firestore'
    );
    return true;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    } catch {
      return false;
    }
  }
}

export async function pushDamageExchangeToFirestore(
  exchange: DamageExchangeRecord,
  actorName: string,
  parentRecord?: DamagedGoodsRecord
): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (!isCloudAuthenticatedUser(auth.currentUser)) return false;
  const user = auth.currentUser!;
  if (parentRecord) {
    await pushDamagedRecordToFirestore(parentRecord, actorName);
  }
  const ensured = await ensureStoreParentDocExists({
    user,
    deviceId: 'pos',
    deviceName: 'Kadi POS',
    cashierName: actorName || 'مدير'
  });
  const docPath = `kadi_pos/${ensured.storeDocId}/${DAMAGE_EXCHANGES_SUBCOL}/${exchange.id}`;
  try {
    const payload = stripUndefined({
      ...exchange,
      ownerUid: ensured.ownerUid,
      createdAtServer: serverTimestamp()
    });
    await runWithTimeout(
      setDoc(doc(db, 'kadi_pos', ensured.storeDocId, DAMAGE_EXCHANGES_SUBCOL, exchange.id), payload),
      10_000,
      'انتهت مهلة مزامنة سجل التبديل في Firestore'
    );
    return true;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    } catch {
      return false;
    }
  }
}

export async function fetchDamagedGoodsLedgerFromFirestore(): Promise<{
  damagedRecords: DamagedGoodsRecord[];
  damageReversals: DamageReversalRecord[];
  damageExchanges: DamageExchangeRecord[];
} | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  if (!isCloudAuthenticatedUser(auth.currentUser)) return null;
  const user = auth.currentUser!;
  const storeDocId = resolveActiveStoreDocId(user.uid);

  const loadCol = async <T>(subcol: string): Promise<T[]> => {
    const path = `kadi_pos/${storeDocId}/${subcol}`;
    try {
      const q = query(collection(db, 'kadi_pos', storeDocId, subcol), limit(500));
      const snap = await runWithTimeout(getDocs(q), 8_000, `Timeout reading ${path}`);
      return snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const { ownerUid: _o, createdAtServer: _cs, ...rest } = raw;
        return rest as unknown as T;
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        return [];
      }
    }
  };

  const [damagedRecords, damageReversals, damageExchanges] = await Promise.all([
    loadCol<DamagedGoodsRecord>(DAMAGED_RECORDS_SUBCOL),
    loadCol<DamageReversalRecord>(DAMAGE_REVERSALS_SUBCOL),
    loadCol<DamageExchangeRecord>(DAMAGE_EXCHANGES_SUBCOL)
  ]);

  return {
    damagedRecords,
    damageReversals,
    damageExchanges
  };
}
