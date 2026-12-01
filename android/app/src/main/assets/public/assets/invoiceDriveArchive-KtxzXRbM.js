import { C as serverTimestamp, _ as updateDoc, b as doc, d as limit, g as setDoc, m as query, p as onSnapshot, s as deleteDoc, u as getDocs, v as where, y as collection } from "./vendor-firebase-Biajb3ee.js";
import { It as OperationType, Mt as uploadFileToDriveFolder, Rt as auth, Sn as safeLocalStorageSet, Tt as getWorkspaceAccessToken, Vt as handleFirestoreError, bt as deleteDriveFile, wt as ensureKadiInvoicesDriveFolder, xn as safeLocalStorageGet, zt as db } from "./index-Cg8ur98g.js";
// src/utils/invoiceDriveArchive.ts
var INVOICE_SCANS_COLLECTION = "invoice_scans";
var LOCAL_INVOICE_ARCHIVE_CACHE_KEY = "kadi_pos_invoice_scans_cache_v1";
var VALID_DOC_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
function clampStr(val, maxLen) {
	return String(val || "").trim().slice(0, maxLen);
}
function toTimestampMs(raw) {
	if (typeof raw === "number" && Number.isFinite(raw)) return raw;
	if (raw && typeof raw === "object" && "toMillis" in raw) {
		const fn = raw.toMillis;
		if (typeof fn === "function") {
			const ms = fn.call(raw);
			if (Number.isFinite(ms)) return ms;
		}
	}
	if (typeof raw === "string") {
		const ms = Date.parse(raw);
		if (Number.isFinite(ms)) return ms;
	}
	return Date.now();
}
function parseDocToRecord(id, data) {
	const resolvedDate = clampStr((typeof data.date === "string" ? data.date : data.invoiceDate) || "", 32);
	const resolvedUid = clampStr((typeof data.userId === "string" ? data.userId : data.ownerUid) || "", 128);
	const resolvedEmail = clampStr((typeof data.userEmail === "string" ? data.userEmail : data.ownerEmail) || "", 160);
	return {
		id,
		driveFileId: clampStr(data.driveFileId, 256),
		driveFolderId: typeof data.driveFolderId === "string" && data.driveFolderId ? clampStr(data.driveFolderId, 256) : void 0,
		fileName: clampStr(data.fileName, 256) || "invoice-image",
		mimeType: clampStr(data.mimeType, 120) || "image/jpeg",
		fileSize: typeof data.fileSize === "number" && data.fileSize >= 0 ? data.fileSize : void 0,
		webViewLink: typeof data.webViewLink === "string" && data.webViewLink ? clampStr(data.webViewLink, 512) : void 0,
		invoiceNumber: clampStr(data.invoiceNumber, 120),
		vendorName: clampStr(data.vendorName, 160),
		date: resolvedDate,
		invoiceDate: resolvedDate || void 0,
		vendorIce: typeof data.vendorIce === "string" && data.vendorIce ? clampStr(data.vendorIce, 20) : void 0,
		totalAmount: typeof data.totalAmount === "number" && Number.isFinite(data.totalAmount) ? Math.max(0, data.totalAmount) : void 0,
		notes: typeof data.notes === "string" && data.notes ? clampStr(data.notes, 500) : void 0,
		userId: resolvedUid,
		userEmail: resolvedEmail,
		createdAtMs: toTimestampMs(data.createdAt),
		updatedAtMs: toTimestampMs(data.updatedAt)
	};
}
function loadCachedInvoiceDriveRecords() {
	try {
		const raw = safeLocalStorageGet(LOCAL_INVOICE_ARCHIVE_CACHE_KEY, "");
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}
function saveCachedInvoiceDriveRecords(records) {
	try {
		safeLocalStorageSet(LOCAL_INVOICE_ARCHIVE_CACHE_KEY, JSON.stringify(records.slice(0, 100)));
	} catch {}
}
function upsertLocalCacheRecord(record) {
	saveCachedInvoiceDriveRecords([record, ...loadCachedInvoiceDriveRecords().filter((r) => r.id !== record.id)].sort((a, b) => b.createdAtMs - a.createdAtMs));
}
function buildInvoiceUploadFilename(params) {
	const extFromMime = params.mimeType === "application/pdf" ? "pdf" : params.mimeType === "image/png" ? "png" : params.mimeType === "image/webp" ? "webp" : "jpg";
	const sanitizePart = (s) => s.trim().replace(/[\\/:*?"<>|#%]+/g, "-").replace(/\s+/g, "_").slice(0, 48);
	const vendorPart = sanitizePart(params.vendorName || "");
	const invPart = sanitizePart(params.invoiceNumber || "");
	const datePart = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
	if (vendorPart || invPart) return `${[
		"KadiPOS_Invoice",
		vendorPart,
		invPart,
		datePart
	].filter(Boolean).join("_")}.${extFromMime}`.slice(0, 256);
	if (params.originalName && params.originalName.trim()) return clampStr(params.originalName, 256);
	return `KadiPOS_Invoice_${datePart}_${Date.now().toString().slice(-4)}.${extFromMime}`;
}
async function uploadInvoiceFileToGoogleDrive(params) {
	if (!getWorkspaceAccessToken()) throw new Error("AUTH_REQUIRED");
	const mimeType = clampStr(params.fileBlob.type || "image/jpeg", 120) || "image/jpeg";
	const filename = buildInvoiceUploadFilename({
		originalName: params.originalFileName,
		invoiceNumber: params.invoiceNumber,
		vendorName: params.vendorName,
		mimeType
	});
	const folderId = await ensureKadiInvoicesDriveFolder(params.preferredFolderId);
	const driveItem = await uploadFileToDriveFolder({
		folderId,
		filename,
		content: params.fileBlob,
		mimeType
	});
	if (!driveItem.id) throw new Error("Google Drive did not return a file ID");
	const parsedSize = Number(driveItem.size) || params.fileBlob.size || 0;
	return {
		driveFileId: clampStr(driveItem.id, 256),
		driveFolderId: clampStr(folderId, 256),
		fileName: clampStr(driveItem.name || filename, 256),
		mimeType: clampStr(driveItem.mimeType || mimeType, 120),
		fileSize: Math.min(104857600, Math.max(0, Math.round(parsedSize))),
		webViewLink: driveItem.webViewLink ? clampStr(driveItem.webViewLink, 512) : void 0
	};
}
async function saveInvoiceScanToFirestore(params) {
	const user = auth.currentUser;
	if (!user || !user.emailVerified || !user.email) throw new Error("AUTH_REQUIRED");
	if (!VALID_DOC_ID_REGEX.test(user.uid)) throw new Error("Invalid Firebase UID for invoice scan record");
	const docId = `scan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
	const docPath = `${INVOICE_SCANS_COLLECTION}/${docId}`;
	const cleanDriveId = clampStr(params.driveUpload.driveFileId, 256);
	const cleanFolderId = clampStr(params.driveUpload.driveFolderId, 256);
	const cleanFileName = clampStr(params.driveUpload.fileName, 256) || "invoice-image";
	const cleanMime = clampStr(params.driveUpload.mimeType, 120) || "image/jpeg";
	const cleanWebViewLink = params.driveUpload.webViewLink ? clampStr(params.driveUpload.webViewLink, 512) : void 0;
	const cleanFileSize = Math.min(104857600, Math.max(0, Math.round(Number(params.driveUpload.fileSize) || 0)));
	const cleanInvoiceNum = clampStr(params.invoiceNumber, 120);
	const cleanVendorName = clampStr(params.vendorName, 160);
	const cleanDate = clampStr(params.date, 32);
	const cleanIce = clampStr((params.vendorIce || "").replace(/[^0-9]/g, ""), 20);
	const cleanNotes = clampStr(params.notes, 500);
	const cleanTotal = typeof params.totalAmount === "number" && Number.isFinite(params.totalAmount) ? Math.max(0, Number(params.totalAmount.toFixed(2))) : void 0;
	const cleanUserEmail = clampStr(user.email, 160);
	const firestorePayload = {
		driveFileId: cleanDriveId,
		driveFolderId: cleanFolderId,
		fileName: cleanFileName,
		mimeType: cleanMime,
		fileSize: cleanFileSize,
		invoiceNumber: cleanInvoiceNum,
		vendorName: cleanVendorName,
		date: cleanDate,
		userId: user.uid,
		userEmail: cleanUserEmail,
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp()
	};
	if (cleanWebViewLink) firestorePayload.webViewLink = cleanWebViewLink;
	if (cleanIce) firestorePayload.vendorIce = cleanIce;
	if (cleanTotal !== void 0) firestorePayload.totalAmount = cleanTotal;
	if (cleanNotes) firestorePayload.notes = cleanNotes;
	try {
		await setDoc(doc(db, INVOICE_SCANS_COLLECTION, docId), firestorePayload);
	} catch (err) {
		handleFirestoreError(err, OperationType.CREATE, docPath);
	}
	const nowMs = Date.now();
	const record = {
		id: docId,
		driveFileId: cleanDriveId,
		driveFolderId: cleanFolderId,
		fileName: cleanFileName,
		mimeType: cleanMime,
		fileSize: cleanFileSize,
		webViewLink: cleanWebViewLink,
		invoiceNumber: cleanInvoiceNum,
		vendorName: cleanVendorName,
		date: cleanDate,
		invoiceDate: cleanDate || void 0,
		vendorIce: cleanIce || void 0,
		totalAmount: cleanTotal,
		notes: cleanNotes || void 0,
		userId: user.uid,
		userEmail: cleanUserEmail,
		createdAtMs: nowMs,
		updatedAtMs: nowMs
	};
	upsertLocalCacheRecord(record);
	return record;
}
async function updateInvoiceDriveMetadataInFirestore(recordId, patch) {
	if (!VALID_DOC_ID_REGEX.test(recordId)) return;
	const user = auth.currentUser;
	if (!user || !user.emailVerified) return;
	const docPath = `${INVOICE_SCANS_COLLECTION}/${recordId}`;
	const updatePayload = { updatedAt: serverTimestamp() };
	if (patch.invoiceNumber !== void 0) updatePayload.invoiceNumber = clampStr(patch.invoiceNumber, 120);
	if (patch.vendorName !== void 0) updatePayload.vendorName = clampStr(patch.vendorName, 160);
	if (patch.date !== void 0) updatePayload.date = clampStr(patch.date, 32);
	if (patch.vendorIce !== void 0) updatePayload.vendorIce = clampStr(patch.vendorIce.replace(/[^0-9]/g, ""), 20);
	if (patch.totalAmount !== void 0 && Number.isFinite(patch.totalAmount)) updatePayload.totalAmount = Math.max(0, Number(patch.totalAmount.toFixed(2)));
	if (patch.notes !== void 0) updatePayload.notes = clampStr(patch.notes, 500);
	try {
		await updateDoc(doc(db, INVOICE_SCANS_COLLECTION, recordId), updatePayload);
	} catch (err) {
		handleFirestoreError(err, OperationType.UPDATE, docPath);
	}
}
async function listInvoiceDriveRecordsFromFirestore(user) {
	if (!user.emailVerified) return [];
	const q = query(collection(db, INVOICE_SCANS_COLLECTION), where("userId", "==", user.uid), limit(100));
	try {
		const records = (await getDocs(q)).docs.map((d) => parseDocToRecord(d.id, d.data())).sort((a, b) => b.createdAtMs - a.createdAtMs);
		saveCachedInvoiceDriveRecords(records);
		return records;
	} catch (err) {
		handleFirestoreError(err, OperationType.LIST, INVOICE_SCANS_COLLECTION);
	}
}
function subscribeInvoiceDriveRecords(user, onData, onError) {
	const q = query(collection(db, INVOICE_SCANS_COLLECTION), where("userId", "==", user.uid), limit(100));
	return onSnapshot(q, (snap) => {
		const records = snap.docs.map((d) => parseDocToRecord(d.id, d.data())).sort((a, b) => b.createdAtMs - a.createdAtMs);
		saveCachedInvoiceDriveRecords(records);
		onData(records);
	}, (error) => {
		try {
			handleFirestoreError(error, OperationType.LIST, INVOICE_SCANS_COLLECTION);
		} catch (wrapped) {
			onError?.(wrapped instanceof Error ? wrapped.message : String(error));
		}
	});
}
async function deleteInvoiceDriveRecord(params) {
	const { record, alsoDeleteFromDrive } = params;
	if (!VALID_DOC_ID_REGEX.test(record.id)) throw new Error("Invalid invoice scan document ID");
	if (alsoDeleteFromDrive && record.driveFileId) await deleteDriveFile(record.driveFileId);
	const docPath = `${INVOICE_SCANS_COLLECTION}/${record.id}`;
	try {
		await deleteDoc(doc(db, INVOICE_SCANS_COLLECTION, record.id));
	} catch (err) {
		handleFirestoreError(err, OperationType.DELETE, docPath);
	}
	saveCachedInvoiceDriveRecords(loadCachedInvoiceDriveRecords().filter((r) => r.id !== record.id));
}
export { subscribeInvoiceDriveRecords as a, saveInvoiceScanToFirestore as i, listInvoiceDriveRecordsFromFirestore as n, updateInvoiceDriveMetadataInFirestore as o, loadCachedInvoiceDriveRecords as r, uploadInvoiceFileToGoogleDrive as s, deleteInvoiceDriveRecord as t };
