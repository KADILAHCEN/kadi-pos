import { A as setPersistence, C as initializeFirestore, D as getAuth, E as browserLocalPersistence, F as initializeApp, M as signInWithRedirect, N as signOut, O as getRedirectResult, P as getApps, S as getFirestore, T as GoogleAuthProvider, b as collection, c as getDoc, d as limit, f as memoryLocalCache, g as setDoc, j as signInWithPopup, l as getDocFromServer, m as query, p as onSnapshot, u as getDocs, v as where, w as serverTimestamp, x as doc } from "./vendor-firebase-QwNe-HSH.js";
// src/utils/defaultProductsCleanup.ts
var ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;
/**
* Normalizes product titles solely to match exact unwanted legacy default demo products
* while keeping real merchant products (e.g. "حليب سنترال", "زيت زيتون بلدي") untouched.
*/
function normalizeProductNameForCleanup(raw) {
	if (!raw || typeof raw !== "string") return "";
	return raw.replace(ARABIC_DIACRITICS_REGEX, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/[()\[\]]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function stripTrailingSizeTokens(norm) {
	return norm.replace(/(?:^|\s)(?:1\s*l|1l|1\s*لتر|1\s*ليتر|لتر\s*واحد)(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
}
var LEGACY_DEMO_NAME_SIGNATURES = /* @__PURE__ */ new Set([
	"حليب سنترال معقم طازج uht",
	"حليب سنطرال معقم طازج uht",
	"حليب معقم طازج uht سنترال",
	"حليب معقم طازج uht سنطرال",
	"حليب سنترال معقم طازج",
	"حليب سنطرال معقم طازج",
	"lait frais sterilise uht centrale",
	"lait frais stérilisé uht centrale",
	"lait sterilise uht centrale",
	"centrale uht milk",
	"زيت زيتون بكر ممتاز وادي سوس",
	"زيت زيتون بكر ممتاز واد سوس",
	"زيت زيتون وادي سوس بكر ممتاز",
	"زيت زيتون واد سوس بكر ممتاز",
	"huile d'olive vierge extra oued souss",
	"huile d’olive vierge extra oued souss",
	"huile dolive vierge extra oued souss",
	"oued souss extra virgin olive oil"
]);
/**
* Returns true ONLY if the product matches the exact legacy default demo products
* ("حليب سنترال معقم طازج UHT" or "زيت زيتون بكر ممتاز وادي سوس" and their exact demo variants).
*/
function isLegacyDefaultDemoProduct(product) {
	if (!product || typeof product !== "object") return false;
	const arNorm = stripTrailingSizeTokens(normalizeProductNameForCleanup(product.name));
	const enNorm = stripTrailingSizeTokens(normalizeProductNameForCleanup(product.nameEn));
	return arNorm.length > 0 && LEGACY_DEMO_NAME_SIGNATURES.has(arNorm) || enNorm.length > 0 && LEGACY_DEMO_NAME_SIGNATURES.has(enNorm);
}
var SYNTHETIC_DEMO_NAME_SIGNATURES = /* @__PURE__ */ new Set([
	"منتج تجريبي",
	"سلعة تجريبية",
	"منتوج تجريبي",
	"صنف تجريبي",
	"منتج وهمي",
	"سلعة وهمية",
	"تجريبي",
	"demo product",
	"test product",
	"sample product",
	"seed product",
	"dummy product",
	"produit demo",
	"produit test",
	"produit de test",
	"exemple produit"
]);
var EXPLICIT_DEMO_ID_REGEX = /^(?:prod[-_]?demo|sup[-_]?demo|demo[-_]|seed[-_])/i;
var RAW_AUTO_ID_AS_NAME_REGEX = /^(?:prod|sup|demo|seed|item|product)[-_]\d+(?:[-_a-z0-9]*)?$/i;
var SYNTHETIC_PREFIX_ID_REGEX = /^(?:prod|sup|demo|seed)[-_]/i;
var NUMBERED_DEMO_AR_REGEX = /^(?:منتج|سلعة|منتوج|صنف)\s*(?:تجريبي|تجريبية|وهمي|وهمية)\s*(?:#?\d+)?$/;
var NUMBERED_DEMO_EN_REGEX = /^(?:demo|test|sample|dummy|seed)\s*(?:product|item)\s*(?:#?\d+)?$/i;
/**
* Identifies demo, seed, empty-name, or auto-ID-named products (such as `prod-17948...`)
* while strictly preserving every real merchant product (even if its ID starts with `prod-`).
*/
function isSyntheticOrDemoProduct(product) {
	if (!product || typeof product !== "object") return false;
	if (isLegacyDefaultDemoProduct(product)) return true;
	const id = typeof product.id === "string" ? product.id.trim() : "";
	if (id && EXPLICIT_DEMO_ID_REGEX.test(id)) return true;
	const rawName = typeof product.name === "string" ? product.name.trim() : "";
	if (!rawName) return true;
	if (RAW_AUTO_ID_AS_NAME_REGEX.test(rawName)) return true;
	if (id && SYNTHETIC_PREFIX_ID_REGEX.test(id) && rawName.toLowerCase() === id.toLowerCase()) return true;
	const arNorm = normalizeProductNameForCleanup(rawName);
	const enNorm = normalizeProductNameForCleanup(product.nameEn);
	if (arNorm && (SYNTHETIC_DEMO_NAME_SIGNATURES.has(arNorm) || NUMBERED_DEMO_AR_REGEX.test(arNorm) || NUMBERED_DEMO_EN_REGEX.test(arNorm)) || enNorm && (SYNTHETIC_DEMO_NAME_SIGNATURES.has(enNorm) || NUMBERED_DEMO_AR_REGEX.test(enNorm) || NUMBERED_DEMO_EN_REGEX.test(enNorm))) return true;
	return false;
}
function splitOutAllDemoAndSyntheticProducts(items) {
	const clean = [];
	const removed = [];
	for (const item of items) if (isSyntheticOrDemoProduct(item)) removed.push(item);
	else clean.push(item);
	return {
		clean,
		removed
	};
}
function mergeProductTombstones(base, snapshots) {
	const byId = { ...base?.byId || {} };
	const byBarcode = { ...base?.byBarcode || {} };
	for (const [id, snap] of Object.entries(snapshots || {})) {
		if (!id || !snap) continue;
		const ts = Number(snap.deletedAt) || 0;
		if (ts <= 0) continue;
		if (ts > (byId[id] || 0)) byId[id] = ts;
		const cleanBc = (snap.barcode || "").trim().toLowerCase();
		if (cleanBc && ts > (byBarcode[cleanBc] || 0)) byBarcode[cleanBc] = ts;
	}
	return {
		byId,
		byBarcode
	};
}
function isProductDeletedByTombstones(product, tombstones) {
	if (!product || !product.id) return false;
	const cleanBc = (product.barcode || "").trim().toLowerCase();
	const deletedAt = Math.max(tombstones.byId[product.id] || 0, cleanBc ? tombstones.byBarcode[cleanBc] || 0 : 0);
	if (deletedAt <= 0) return false;
	return deletedAt >= (Number(product.updatedAt) || 0);
}
var firebase_applet_config_default = {
	projectId: "kadi-pos",
	appId: "1:110404757345:web:0cf453780a8603e81e0720",
	apiKey: "AIzaSyDx5gyCHWzI_sjNQTOQ39wfPufvdJigfao",
	authDomain: "kadi-pos.firebaseapp.com",
	firestoreDatabaseId: "ai-studio-kadipos-128c1990-d21a-4176-9184-a82ee8be4a2e",
	storageBucket: "kadi-pos.firebasestorage.app",
	messagingSenderId: "110404757345",
	measurementId: "",
	oAuthClientId: "110404757345-hn4a5udiushi7rkoa2ij9orbg0f0hgag.apps.googleusercontent.com",
	recaptchaSiteKey: ""
};
// src/firebase.ts
var appInstance = null;
function getFirebaseApp() {
	if (!appInstance) {
		const existing = getApps();
		appInstance = existing.length > 0 ? existing[0] : initializeApp(firebase_applet_config_default);
	}
	return appInstance;
}
function createFirestoreClient(firebaseApp) {
	try {
		return initializeFirestore(firebaseApp, {
			experimentalForceLongPolling: true,
			localCache: memoryLocalCache()
		}, firebase_applet_config_default.firestoreDatabaseId);
	} catch {
		return getFirestore(firebaseApp, firebase_applet_config_default.firestoreDatabaseId);
	}
}
var app = getFirebaseApp();
var db = createFirestoreClient(app);
var auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {});
var activeFirebaseConfig = firebase_applet_config_default;
var syncGoogleProvider = new GoogleAuthProvider();
syncGoogleProvider.setCustomParameters({ prompt: "select_account" });
function isCapacitorNativeOrWebView() {
	if (typeof window === "undefined") return false;
	const cap = window.Capacitor;
	if (cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform()) return true;
	const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
	return /; wv\)/i.test(ua);
}
function normalizeGoogleAuthError(err) {
	const code = err?.code || "";
	const msg = err instanceof Error ? err.message : String(err);
	const combined = `${code} ${msg}`.toLowerCase();
	if (combined.includes("disallowed_useragent")) return /* @__PURE__ */ new Error("DISALLOWED_WEBVIEW_OAUTH");
	if (code === "auth/unauthorized-domain" || combined.includes("unauthorized-domain")) {
		const host = typeof window !== "undefined" ? window.location.hostname : "";
		return /* @__PURE__ */ new Error(`UNAUTHORIZED_DOMAIN:${host}`);
	}
	if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return /* @__PURE__ */ new Error("auth/popup-closed-by-user");
	return err instanceof Error ? err : new Error(msg);
}
async function signInWithGoogleForFirestore() {
	try {
		return (await signInWithPopup(auth, syncGoogleProvider)).user;
	} catch (err) {
		const code = err?.code || "";
		const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
		if (!isCapacitorNativeOrWebView() && (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment")) {
			await signInWithRedirect(auth, syncGoogleProvider);
			return null;
		}
		if (isCapacitorNativeOrWebView() && (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment" || msg.includes("disallowed_useragent"))) throw new Error("DISALLOWED_WEBVIEW_OAUTH");
		throw normalizeGoogleAuthError(err);
	}
}
var pendingRedirectResultPromise = null;
function consumeGoogleRedirectCredential() {
	if (!pendingRedirectResultPromise) pendingRedirectResultPromise = getRedirectResult(auth).then((result) => {
		if (result?.user) console.log("متصل بنجاح", result.user);
		return result ?? null;
	}).catch(() => null);
	return pendingRedirectResultPromise;
}
async function consumeGoogleRedirectResult() {
	return (await consumeGoogleRedirectCredential())?.user || null;
}
async function signOutFromFirestore() {
	await signOut(auth);
}
var OperationType = /* @__PURE__ */ function(OperationType) {
	OperationType["CREATE"] = "create";
	OperationType["UPDATE"] = "update";
	OperationType["DELETE"] = "delete";
	OperationType["LIST"] = "list";
	OperationType["GET"] = "get";
	OperationType["WRITE"] = "write";
	return OperationType;
}({});
function handleFirestoreError(error, operationType, path) {
	const errInfo = {
		error: error instanceof Error ? error.message : String(error),
		authInfo: {
			userId: auth.currentUser?.uid,
			email: auth.currentUser?.email,
			emailVerified: auth.currentUser?.emailVerified,
			isAnonymous: auth.currentUser?.isAnonymous,
			tenantId: auth.currentUser?.tenantId,
			providerInfo: auth.currentUser?.providerData?.map((provider) => ({
				providerId: provider.providerId,
				email: provider.email
			})) || []
		},
		operationType,
		path
	};
	console.error("Firestore Error: ", JSON.stringify(errInfo));
	throw new Error(JSON.stringify(errInfo));
}
async function testConnection() {
	if (typeof navigator !== "undefined" && navigator.onLine === false) return;
	try {
		await getDocFromServer(doc(db, "test", "connection"));
	} catch (error) {
		if (error instanceof Error && error.message.includes("the client is offline")) {
			await new Promise((resolve) => setTimeout(resolve, 1500));
			if (typeof navigator !== "undefined" && navigator.onLine === false) return;
			try {
				await getDocFromServer(doc(db, "test", "connection"));
				return;
			} catch (retryError) {
				if (retryError instanceof Error && retryError.message.includes("the client is offline")) console.error("Please check your Firebase configuration.");
			}
		}
	}
}
testConnection();
// src/website/catalogService.ts
var KADI_POS_COLLECTION = "kadi_pos";
var PUBLIC_CATALOG_COLLECTION = "public_catalog";
var DEFAULT_PUBLIC_CATALOG_ID = "main";
var CURRENCY_LABELS = {
	MAD: "د.م",
	SAR: "ر.س",
	AED: "د.إ",
	KWD: "د.ك",
	USD: "$",
	EUR: "€"
};
function resolveCurrencyLabel(rawCurrency) {
	const code = (rawCurrency || "").trim().toUpperCase();
	if (!code) return "د.م";
	return CURRENCY_LABELS[code] || rawCurrency.trim().slice(0, 16);
}
function formatUnitLabel(unit) {
	switch (unit) {
		case "kg": return "كغ";
		case "gram": return "غ";
		case "liter": return "لتر";
		case "box": return "كرتون";
		default: return "حبة";
	}
}
function isValidFirestoreId(id) {
	return /^[a-zA-Z0-9_\-]{1,128}$/.test((id || "").trim());
}
function sanitizeUnitType(raw) {
	if (raw === "kg" || raw === "gram" || raw === "liter" || raw === "box" || raw === "piece") return raw;
	return "piece";
}
function mapRawProducts(rawProducts) {
	if (!Array.isArray(rawProducts)) return [];
	const out = [];
	for (const item of rawProducts.slice(0, 2500)) {
		if (!item || typeof item !== "object") continue;
		const p = item;
		const id = typeof p.id === "string" ? p.id.trim().slice(0, 128) : "";
		const name = typeof p.name === "string" ? p.name.trim().slice(0, 160) : "";
		const nameEn = typeof p.nameEn === "string" ? p.nameEn.trim().slice(0, 160) : "";
		if (!id || !name || isSyntheticOrDemoProduct({
			id,
			name,
			nameEn
		})) continue;
		const priceNum = Number(p.price);
		const stockNum = Number(p.stock);
		const imageStr = typeof p.image === "string" ? p.image.trim() : void 0;
		const variants = Array.isArray(p.variants) ? p.variants.slice(0, 20).filter((v) => Boolean(v && typeof v === "object")).map((v) => ({
			id: typeof v.id === "string" ? v.id.slice(0, 80) : "",
			name: typeof v.name === "string" ? v.name.slice(0, 100) : "",
			price: Number.isFinite(Number(v.price)) ? Number(v.price) : 0,
			stock: Number.isFinite(Number(v.stock)) ? Number(v.stock) : 0
		})).filter((v) => v.id && v.name) : void 0;
		out.push({
			id,
			name,
			...typeof p.nameEn === "string" && p.nameEn.trim() ? { nameEn: p.nameEn.trim().slice(0, 160) } : {},
			categoryId: typeof p.categoryId === "string" && p.categoryId.trim() ? p.categoryId.trim().slice(0, 128) : "general",
			price: Number.isFinite(priceNum) && priceNum >= 0 ? Number(priceNum.toFixed(2)) : 0,
			stock: Number.isFinite(stockNum) ? Number(stockNum.toFixed(3)) : 0,
			unitType: sanitizeUnitType(p.unitType),
			...imageStr && imageStr.length <= 2e5 ? { image: imageStr } : {},
			...typeof p.color === "string" && p.color.trim() ? { color: p.color.trim().slice(0, 32) } : {},
			...variants && variants.length > 0 ? { variants } : {},
			...Number.isFinite(Number(p.updatedAt)) ? { updatedAt: Number(p.updatedAt) } : {}
		});
	}
	return out;
}
function mapRawCategories(rawCategories) {
	if (!Array.isArray(rawCategories)) return [];
	const out = [];
	for (const item of rawCategories.slice(0, 200)) {
		if (!item || typeof item !== "object") continue;
		const c = item;
		const id = typeof c.id === "string" ? c.id.trim().slice(0, 128) : "";
		const name = typeof c.name === "string" ? c.name.trim().slice(0, 120) : "";
		if (!id || !name) continue;
		out.push({
			id,
			name,
			...typeof c.nameEn === "string" && c.nameEn.trim() ? { nameEn: c.nameEn.trim().slice(0, 120) } : {},
			...typeof c.color === "string" && c.color.trim() ? { color: c.color.trim().slice(0, 32) } : {}
		});
	}
	return out;
}
function parseKadiPosStoreToCatalog(docId, data) {
	const settings = data.settings && typeof data.settings === "object" && !Array.isArray(data.settings) ? data.settings : {};
	const storeName = typeof settings.storeName === "string" && settings.storeName.trim() ? settings.storeName.trim().slice(0, 160) : "kadi pos";
	const storeAddress = typeof settings.storeAddress === "string" && settings.storeAddress.trim() ? settings.storeAddress.trim().slice(0, 240) : void 0;
	const storePhone = typeof settings.storePhone === "string" && settings.storePhone.trim() ? settings.storePhone.trim().slice(0, 40) : typeof settings.phone === "string" && settings.phone.trim() ? settings.phone.trim().slice(0, 40) : void 0;
	const storeImage = typeof settings.websiteImage === "string" && settings.websiteImage.trim() ? settings.websiteImage.trim().slice(0, 14e4) : typeof settings.storeLogo === "string" && settings.storeLogo.trim() ? settings.storeLogo.trim().slice(0, 14e4) : void 0;
	const storeDescription = typeof settings.storeDescription === "string" && settings.storeDescription.trim() ? settings.storeDescription.trim().slice(0, 500) : void 0;
	return {
		catalogId: docId,
		storeName,
		...storeAddress ? { storeAddress } : {},
		...storePhone ? { storePhone } : {},
		...storeImage ? { storeImage } : {},
		...storeDescription ? { storeDescription } : {},
		currency: resolveCurrencyLabel(typeof settings.currency === "string" ? settings.currency : void 0),
		categories: mapRawCategories(data.categories),
		products: mapRawProducts(data.products),
		sourceDocId: docId,
		sourceLastUpdated: Number.isFinite(Number(data.lastUpdated)) ? Number(data.lastUpdated) : 0,
		isPublished: true,
		ownerUid: typeof data.ownerUid === "string" ? data.ownerUid : void 0
	};
}
function parsePublicCatalogDoc(catalogId, data) {
	return {
		catalogId,
		storeName: typeof data.storeName === "string" && data.storeName.trim() ? data.storeName.trim().slice(0, 160) : "kadi pos",
		...typeof data.storeAddress === "string" && data.storeAddress.trim() ? { storeAddress: data.storeAddress.trim().slice(0, 240) } : {},
		...typeof data.storePhone === "string" && data.storePhone.trim() ? { storePhone: data.storePhone.trim().slice(0, 40) } : {},
		...typeof data.storeImage === "string" && data.storeImage.trim() ? { storeImage: data.storeImage.trim().slice(0, 14e4) } : {},
		...typeof data.storeDescription === "string" && data.storeDescription.trim() ? { storeDescription: data.storeDescription.trim().slice(0, 500) } : {},
		currency: typeof data.currency === "string" && data.currency.trim() ? resolveCurrencyLabel(data.currency) : "د.م",
		categories: mapRawCategories(data.categories),
		products: mapRawProducts(data.products),
		sourceDocId: typeof data.sourceDocId === "string" ? data.sourceDocId : catalogId,
		sourceLastUpdated: Number.isFinite(Number(data.sourceLastUpdated)) ? Number(data.sourceLastUpdated) : 0,
		isPublished: data.isPublished !== false,
		ownerUid: typeof data.ownerUid === "string" ? data.ownerUid : void 0
	};
}
/**
* Subscribe to the merchant's live Kadi POS store document in Firestore when signed in.
* Checks `kadi_pos/store_<uid>` first, then queries owned stores, then `kadi_pos/store` fallback.
*/
async function resolveOwnerKadiPosDocId(user) {
	const perUserId = `store_${user.uid}`;
	if (isValidFirestoreId(perUserId)) {
		const perUserPath = `${KADI_POS_COLLECTION}/${perUserId}`;
		try {
			if ((await getDoc(doc(db, KADI_POS_COLLECTION, perUserId))).exists()) return perUserId;
		} catch (error) {
			const code = error?.code || "";
			if (code && code !== "not-found" && code !== "permission-denied") handleFirestoreError(error, OperationType.GET, perUserPath);
		}
	}
	const listPath = KADI_POS_COLLECTION;
	try {
		const q = query(collection(db, KADI_POS_COLLECTION), where("ownerUid", "==", user.uid), limit(5));
		const snaps = await getDocs(q);
		if (!snaps.empty) return snaps.docs[0].id;
	} catch (error) {
		const code = error?.code || "";
		if (code && code !== "permission-denied") handleFirestoreError(error, OperationType.LIST, listPath);
	}
	const legacyPath = `${KADI_POS_COLLECTION}/store`;
	try {
		if ((await getDoc(doc(db, KADI_POS_COLLECTION, "store"))).exists()) return "store";
	} catch (error) {
		const code = error?.code || "";
		if (code && code !== "permission-denied" && code !== "not-found") handleFirestoreError(error, OperationType.GET, legacyPath);
	}
	return null;
}
function subscribeOwnerKadiPosCatalog(docId, onData, onError) {
	const cleanId = isValidFirestoreId(docId) ? docId : "store";
	const targetPath = `${KADI_POS_COLLECTION}/${cleanId}`;
	const docRef = doc(db, KADI_POS_COLLECTION, cleanId);
	return onSnapshot(docRef, (snapshot) => {
		if (!snapshot.exists()) {
			onData(null);
			return;
		}
		onData(parseKadiPosStoreToCatalog(snapshot.id, snapshot.data()));
	}, (error) => {
		try {
			handleFirestoreError(error, OperationType.GET, targetPath);
		} catch (wrapped) {
			onError(wrapped instanceof Error ? wrapped : new Error(String(error)));
		}
	});
}
/**
* Fetch the publicly published storefront catalog from Firestore (`public_catalog`).
* Works for any website visitor without requiring login.
*/
async function fetchPublicStorefrontCatalog(requestedCatalogId) {
	const candidateId = requestedCatalogId && isValidFirestoreId(requestedCatalogId) ? requestedCatalogId.trim() : DEFAULT_PUBLIC_CATALOG_ID;
	const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${candidateId}`;
	try {
		const directSnap = await getDoc(doc(db, PUBLIC_CATALOG_COLLECTION, candidateId));
		if (directSnap.exists()) {
			const parsed = parsePublicCatalogDoc(directSnap.id, directSnap.data());
			if (parsed.isPublished) return parsed;
		}
	} catch (error) {
		const code = error?.code || "";
		if (code !== "permission-denied" && code !== "not-found") handleFirestoreError(error, OperationType.GET, targetPath);
	}
	try {
		const q = query(collection(db, PUBLIC_CATALOG_COLLECTION), where("isPublished", "==", true), limit(1));
		const listSnap = await getDocs(q);
		if (!listSnap.empty) {
			const first = listSnap.docs[0];
			return parsePublicCatalogDoc(first.id, first.data());
		}
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, PUBLIC_CATALOG_COLLECTION);
	}
	return null;
}
function subscribePublicStorefrontCatalog(catalogId, onData, onError) {
	const cleanId = isValidFirestoreId(catalogId) ? catalogId : DEFAULT_PUBLIC_CATALOG_ID;
	const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${cleanId}`;
	return onSnapshot(doc(db, PUBLIC_CATALOG_COLLECTION, cleanId), (snapshot) => {
		if (!snapshot.exists()) {
			onData(null);
			return;
		}
		onData(parsePublicCatalogDoc(snapshot.id, snapshot.data()));
	}, (error) => {
		try {
			handleFirestoreError(error, OperationType.GET, targetPath);
		} catch (wrapped) {
			onError(wrapped instanceof Error ? wrapped : new Error(String(error)));
		}
	});
}
/**
* Compact products if large base64 data URIs push payload near Firestore's 1MB document limit.
*/
function compactCatalogProductsForPublish(products) {
	const sanitized = products.filter((p) => !isSyntheticOrDemoProduct(p)).slice(0, 2500).map((p) => {
		const out = {
			id: p.id,
			name: p.name.slice(0, 160),
			categoryId: p.categoryId.slice(0, 128),
			price: Number.isFinite(p.price) ? Number(p.price.toFixed(2)) : 0,
			stock: Number.isFinite(p.stock) ? Number(p.stock.toFixed(3)) : 0,
			unitType: p.unitType
		};
		if (p.nameEn) out.nameEn = p.nameEn.slice(0, 160);
		if (p.color) out.color = p.color.slice(0, 32);
		if (p.variants && p.variants.length > 0) out.variants = p.variants;
		if (typeof p.updatedAt === "number") out.updatedAt = p.updatedAt;
		if (p.image) out.image = p.image;
		return out;
	});
	if (JSON.stringify(sanitized).length <= 82e4) return sanitized;
	return sanitized.map((p) => {
		if (p.image && p.image.startsWith("data:") && p.image.length > 2500) {
			const { image: _dropped, ...rest } = p;
			return rest;
		}
		return p;
	});
}
/**
* Publish sanitized storefront products (photo, price, quantity, categories, store info)
* into `/public_catalog/{catalogId}` so public website visitors can browse them from Firestore.
*/
async function publishCatalogSnapshot(params) {
	const targetId = params.catalogId && isValidFirestoreId(params.catalogId) ? params.catalogId : DEFAULT_PUBLIC_CATALOG_ID;
	const targetPath = `${PUBLIC_CATALOG_COLLECTION}/${targetId}`;
	const docRef = doc(db, PUBLIC_CATALOG_COLLECTION, targetId);
	const compactProducts = compactCatalogProductsForPublish(params.catalog.products);
	const compactCategories = params.catalog.categories.slice(0, 200).map((c) => ({
		id: c.id.slice(0, 128),
		name: c.name.slice(0, 120),
		...c.nameEn ? { nameEn: c.nameEn.slice(0, 120) } : {},
		...c.color ? { color: c.color.slice(0, 32) } : {}
	}));
	try {
		const existingSnap = await getDoc(docRef);
		if (existingSnap.exists()) {
			const existingData = existingSnap.data();
			if (existingData.ownerUid && existingData.ownerUid !== params.user.uid) {
				const scopedId = `store_${params.user.uid}`;
				return publishCatalogSnapshot({
					...params,
					catalogId: scopedId
				});
			}
			const updatePayload = {
				storeName: (params.catalog.storeName || "kadi pos").slice(0, 160),
				currency: (params.catalog.currency || "د.م").slice(0, 16),
				categories: compactCategories,
				products: compactProducts,
				isPublished: true,
				sourceDocId: params.catalog.sourceDocId.slice(0, 128),
				sourceLastUpdated: params.catalog.sourceLastUpdated || Date.now(),
				ownerUid: existingData.ownerUid,
				createdAt: existingData.createdAt,
				updatedAt: serverTimestamp()
			};
			if (params.catalog.storeAddress && params.catalog.storeAddress.trim()) updatePayload.storeAddress = params.catalog.storeAddress.trim().slice(0, 240);
			if (params.catalog.storePhone && params.catalog.storePhone.trim()) updatePayload.storePhone = params.catalog.storePhone.trim().slice(0, 40);
			if (params.catalog.storeImage && params.catalog.storeImage.trim() && params.catalog.storeImage.trim().length <= 14e4) updatePayload.storeImage = params.catalog.storeImage.trim();
			if (params.catalog.storeDescription && params.catalog.storeDescription.trim()) updatePayload.storeDescription = params.catalog.storeDescription.trim().slice(0, 500);
			await setDoc(docRef, updatePayload, { merge: false });
			return targetId;
		}
		const createPayload = {
			storeName: (params.catalog.storeName || "kadi pos").slice(0, 160),
			currency: (params.catalog.currency || "د.م").slice(0, 16),
			categories: compactCategories,
			products: compactProducts,
			isPublished: true,
			sourceDocId: params.catalog.sourceDocId.slice(0, 128),
			sourceLastUpdated: params.catalog.sourceLastUpdated || Date.now(),
			ownerUid: params.user.uid,
			createdAt: serverTimestamp(),
			updatedAt: serverTimestamp()
		};
		if (params.catalog.storeAddress && params.catalog.storeAddress.trim()) createPayload.storeAddress = params.catalog.storeAddress.trim().slice(0, 240);
		if (params.catalog.storePhone && params.catalog.storePhone.trim()) createPayload.storePhone = params.catalog.storePhone.trim().slice(0, 40);
		if (params.catalog.storeImage && params.catalog.storeImage.trim() && params.catalog.storeImage.trim().length <= 14e4) createPayload.storeImage = params.catalog.storeImage.trim();
		if (params.catalog.storeDescription && params.catalog.storeDescription.trim()) createPayload.storeDescription = params.catalog.storeDescription.trim().slice(0, 500);
		await setDoc(docRef, createPayload);
		return targetId;
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, targetPath);
	}
}
export { splitOutAllDemoAndSyntheticProducts as C, mergeProductTombstones as S, normalizeGoogleAuthError as _, resolveOwnerKadiPosDocId as a, isProductDeletedByTombstones as b, OperationType as c, consumeGoogleRedirectCredential as d, consumeGoogleRedirectResult as f, isCapacitorNativeOrWebView as g, handleFirestoreError as h, resolveCurrencyLabel as i, activeFirebaseConfig as l, getFirebaseApp as m, formatUnitLabel as n, subscribeOwnerKadiPosCatalog as o, db as p, publishCatalogSnapshot as r, subscribePublicStorefrontCatalog as s, fetchPublicStorefrontCatalog as t, auth as u, signInWithGoogleForFirestore as v, isSyntheticOrDemoProduct as x, signOutFromFirestore as y };
