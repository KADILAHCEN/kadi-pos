import { a as runTransaction, i as ref, n as onValue, o as set, r as push, t as getDatabase } from "./vendor-firebase-QwNe-HSH.js";
import { l as activeFirebaseConfig, m as getFirebaseApp, x as isSyntheticOrDemoProduct } from "./catalogService-DqRUpQVP.js";
import { Wt as safeLocalStorageSet } from "./PosContext-Bp79RfsZ.js";
// src/utils/branchRtdbSync.ts
var BRANCH_CONFIGS = {
	sefrou: {
		key: "sefrou",
		labelAr: "فرع صفرو",
		shortAr: "صفرو",
		posBranchId: "branch-sefrou-main",
		rtdbPath: "branches/sefrou/products",
		accentColor: "emerald",
		devices: [{
			id: "sefrou-dev1",
			defaultName: "جهاز صفرو 1",
			slotIndex: 1
		}, {
			id: "sefrou-dev2",
			defaultName: "جهاز صفرو 2",
			slotIndex: 2
		}]
	},
	branche2: {
		key: "branche2",
		labelAr: "فرع 2",
		shortAr: "فرع 2",
		posBranchId: "branch-sefrou-bensffar",
		rtdbPath: "branches/branche2/products",
		accentColor: "blue",
		devices: [{
			id: "branche2-dev1",
			defaultName: "جهاز فرع 2 - 1",
			slotIndex: 1
		}, {
			id: "branche2-dev2",
			defaultName: "جهاز فرع 2 - 2",
			slotIndex: 2
		}]
	},
	branche3: {
		key: "branche3",
		labelAr: "فرع 3",
		shortAr: "فرع 3",
		posBranchId: "branch-fes-saada",
		rtdbPath: "branches/branche3/products",
		accentColor: "indigo",
		devices: [{
			id: "branche3-dev1",
			defaultName: "جهاز فرع 3 - 1",
			slotIndex: 1
		}, {
			id: "branche3-dev2",
			defaultName: "جهاز فرع 3 - 2",
			slotIndex: 2
		}]
	}
};
var ORDERED_BRANCH_KEYS = [
	"sefrou",
	"branche2",
	"branche3"
];
var INITIAL_BRANCH_PRODUCT_TEMPLATES = [];
var LOCAL_STORE_PREFIX = "kadi_branch_rtdb_v1_";
var ACTIVE_BRANCH_KEY_STORAGE = "kadi_rtdb_active_branch_key";
var DEVICE_SLOT_PREFIX = "kadi_rtdb_device_slot_";
var DEVICE_CUSTOM_NAME_PREFIX = "kadi_rtdb_device_name_";
var RTDB_URL_STORAGE_KEY = "kadi_rtdb_database_url";
var BROADCAST_CHANNEL_NAME = "kadi_branch_rtdb_channel_v1";
var BRANCH_RTDB_CHANGED_EVENT = "kadi:branch-rtdb-changed";
function buildDefaultProductsMap() {
	const now = Date.now();
	const map = {};
	for (const tpl of INITIAL_BRANCH_PRODUCT_TEMPLATES) map[tpl.id] = {
		id: tpl.id,
		name: tpl.name,
		stock: tpl.stock,
		initialStock: tpl.stock,
		updatedAt: now
	};
	return map;
}
function getBranchKeyFromPosBranchId(posBranchId) {
	if (posBranchId === "branch-sefrou-bensffar") return "branche2";
	if (posBranchId === "branch-fes-saada") return "branche3";
	return "sefrou";
}
function saveBranchKey(key) {
	safeLocalStorageSet(ACTIVE_BRANCH_KEY_STORAGE, key);
}
function getDeviceSlotForBranch(branchKey) {
	const cfg = BRANCH_CONFIGS[branchKey];
	let slotId = cfg.devices[0].id;
	try {
		const saved = localStorage.getItem(`${DEVICE_SLOT_PREFIX}${branchKey}`);
		if (saved && cfg.devices.some((d) => d.id === saved)) slotId = saved;
	} catch {}
	const slot = cfg.devices.find((d) => d.id === slotId) || cfg.devices[0];
	let customName = slot.defaultName;
	try {
		const savedName = localStorage.getItem(`${DEVICE_CUSTOM_NAME_PREFIX}${slot.id}`);
		if (savedName && savedName.trim()) customName = savedName.trim().slice(0, 48);
	} catch {}
	return {
		deviceId: slot.id,
		deviceName: customName,
		slotIndex: slot.slotIndex
	};
}
function saveDeviceSlotForBranch(branchKey, deviceId, customName) {
	const cfg = BRANCH_CONFIGS[branchKey];
	const slot = cfg.devices.find((d) => d.id === deviceId) || cfg.devices[0];
	safeLocalStorageSet(`${DEVICE_SLOT_PREFIX}${branchKey}`, slot.id);
	if (typeof customName === "string" && customName.trim()) safeLocalStorageSet(`${DEVICE_CUSTOM_NAME_PREFIX}${slot.id}`, customName.trim().slice(0, 48));
	return getDeviceSlotForBranch(branchKey);
}
function isValidRtdbUrl(url) {
	if (!url) return false;
	const trimmed = url.trim();
	return /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(firebaseio\.com|firebasedatabase\.app)\/?$/i.test(trimmed);
}
function extractRtdbDbNameFromInput(input) {
	if (!input) return null;
	const trimmed = input.trim();
	const consoleMatch = trimmed.match(/console\.firebase\.google\.com\/project\/[^/]+\/database\/([a-z0-9-]+)/i);
	if (consoleMatch?.[1]) return consoleMatch[1];
	const directMatch = trimmed.match(/^https:\/\/([a-z0-9-]+)(?:\.[a-z0-9-]+)*\.(?:firebaseio\.com|firebasedatabase\.app)/i);
	if (directMatch?.[1]) return directMatch[1];
	return null;
}
function buildCandidateRtdbUrls(dbNameOrProjectId) {
	const clean = dbNameOrProjectId.trim().replace(/\/+$/, "");
	const dbName = clean.endsWith("-default-rtdb") ? clean : `${clean}-default-rtdb`;
	return [
		`https://${dbName}.firebaseio.com`,
		`https://${dbName}.europe-west1.firebasedatabase.app`,
		`https://${dbName}.asia-southeast1.firebasedatabase.app`
	];
}
async function probeSingleRtdbUrl(url) {
	try {
		const controller = new AbortController();
		const timer = window.setTimeout(() => controller.abort(), 3500);
		const res = await fetch(`${url.replace(/\/+$/, "")}/.json?shallow=true`, {
			method: "GET",
			signal: controller.signal
		});
		window.clearTimeout(timer);
		return res.status === 200 || res.status === 401 || res.status === 403;
	} catch {
		return false;
	}
}
async function resolveAndSaveRtdbUrlFromInput(rawInput) {
	const trimmed = rawInput.trim();
	if (!trimmed) {
		setConfiguredRtdbUrl(null);
		return { url: null };
	}
	if (isValidRtdbUrl(trimmed)) {
		const clean = trimmed.replace(/\/+$/, "");
		setConfiguredRtdbUrl(clean);
		return { url: clean };
	}
	const dbName = extractRtdbDbNameFromInput(trimmed);
	if (dbName) {
		const candidates = buildCandidateRtdbUrls(dbName);
		for (const candidate of candidates) if (await probeSingleRtdbUrl(candidate)) {
			setConfiguredRtdbUrl(candidate);
			return { url: candidate };
		}
		setConfiguredRtdbUrl(candidates[0]);
		return { url: candidates[0] };
	}
	return {
		url: null,
		error: "الرابط خاصو يكون بحال: https://kadi-pos-default-rtdb.firebaseio.com أو .firebasedatabase.app"
	};
}
async function detectAndConnectProjectRtdb(projectId) {
	const existing = getConfiguredRtdbUrl();
	if (existing) return existing;
	const pid = (projectId || activeFirebaseConfig.projectId || "").trim();
	if (!pid) return null;
	const candidates = buildCandidateRtdbUrls(pid);
	for (const candidate of candidates) if (await probeSingleRtdbUrl(candidate)) {
		setConfiguredRtdbUrl(candidate);
		return candidate;
	}
	return null;
}
function getConfiguredRtdbUrl() {
	try {
		const saved = localStorage.getItem(RTDB_URL_STORAGE_KEY);
		if (isValidRtdbUrl(saved)) return saved.trim().replace(/\/+$/, "");
	} catch {}
	const envUrl = "https://kadi-pos-default-rtdb.europe-west1.firebasedatabase.app/";
	if (isValidRtdbUrl(envUrl)) return envUrl.trim().replace(/\/+$/, "");
	const cfgUrl = activeFirebaseConfig.databaseURL;
	if (typeof cfgUrl === "string" && isValidRtdbUrl(cfgUrl)) return cfgUrl.trim().replace(/\/+$/, "");
	return null;
}
function setConfiguredRtdbUrl(url) {
	try {
		if (!url || !url.trim()) localStorage.removeItem(RTDB_URL_STORAGE_KEY);
		else if (isValidRtdbUrl(url)) localStorage.setItem(RTDB_URL_STORAGE_KEY, url.trim().replace(/\/+$/, ""));
		if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(BRANCH_RTDB_CHANGED_EVENT));
	} catch {}
}
function getRtdbInstance() {
	const url = getConfiguredRtdbUrl();
	if (!url) return null;
	try {
		return getDatabase(getFirebaseApp(), url);
	} catch {
		return null;
	}
}
function loadLocalBranchSnapshot(branchKey) {
	const storageKey = `${LOCAL_STORE_PREFIX}${branchKey}`;
	try {
		const raw = localStorage.getItem(storageKey);
		if (raw) {
			const parsed = JSON.parse(raw);
			if (parsed && parsed.products && typeof parsed.products === "object") {
				const defaultDevices = {};
				BRANCH_CONFIGS[branchKey].devices.forEach((d) => {
					defaultDevices[d.id] = {
						deviceId: d.id,
						deviceName: d.defaultName,
						slotIndex: d.slotIndex,
						lastSeen: parsed.devices?.[d.id]?.lastSeen || 0,
						lastAction: parsed.devices?.[d.id]?.lastAction
					};
				});
				return {
					branchKey,
					products: parsed.products,
					sales: Array.isArray(parsed.sales) ? parsed.sales : [],
					devices: {
						...defaultDevices,
						...parsed.devices || {}
					},
					lastUpdated: Number(parsed.lastUpdated) || Date.now()
				};
			}
		}
	} catch {}
	const defaultDevices = {};
	BRANCH_CONFIGS[branchKey].devices.forEach((d) => {
		defaultDevices[d.id] = {
			deviceId: d.id,
			deviceName: d.defaultName,
			slotIndex: d.slotIndex,
			lastSeen: 0
		};
	});
	const initial = {
		branchKey,
		products: buildDefaultProductsMap(),
		sales: [],
		devices: defaultDevices,
		lastUpdated: Date.now()
	};
	saveLocalBranchSnapshot(initial);
	return initial;
}
function broadcastSnapshot(snapshot) {
	try {
		if (typeof BroadcastChannel !== "undefined") {
			const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
			ch.postMessage({
				type: "BRANCH_UPDATE",
				branchKey: snapshot.branchKey,
				snapshot
			});
			ch.close();
		}
	} catch {}
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(BRANCH_RTDB_CHANGED_EVENT, { detail: { branchKey: snapshot.branchKey } }));
}
function saveLocalBranchSnapshot(snapshot, broadcast = false) {
	safeLocalStorageSet(`${LOCAL_STORE_PREFIX}${snapshot.branchKey}`, JSON.stringify(snapshot));
	if (broadcast) broadcastSnapshot(snapshot);
}
function normalizeRtdbProducts(rawProducts) {
	if (!rawProducts || typeof rawProducts !== "object") return {};
	const out = {};
	Object.entries(rawProducts).forEach(([id, val]) => {
		if (!val || typeof val !== "object") return;
		const item = val;
		const cleanName = typeof item.name === "string" ? item.name.trim() : "";
		const cleanId = item.id || id;
		if (!cleanName || isSyntheticOrDemoProduct({
			id: cleanId,
			name: cleanName
		})) return;
		out[id] = {
			id: cleanId,
			name: cleanName,
			stock: typeof item.stock === "number" && Number.isFinite(item.stock) ? Math.max(0, item.stock) : 0,
			initialStock: typeof item.initialStock === "number" ? item.initialStock : 0,
			updatedAt: typeof item.updatedAt === "number" ? item.updatedAt : Date.now(),
			updatedByDevice: item.updatedByDevice
		};
	});
	return out;
}
function normalizeRtdbSales(rawSales) {
	if (!rawSales || typeof rawSales !== "object") return [];
	return (Array.isArray(rawSales) ? rawSales : Object.values(rawSales)).filter((x) => !!x && typeof x === "object" && "productName" in x).sort((a, b) => Date.parse(b.timestamp || "") - Date.parse(a.timestamp || "")).slice(0, 120);
}
function subscribeBranchData(branchKey, onSnapshot, onSyncState) {
	let active = true;
	let current = loadLocalBranchSnapshot(branchKey);
	onSnapshot(current);
	const rtdbUrl = getConfiguredRtdbUrl();
	const rtdb = getRtdbInstance();
	if (!rtdb || !rtdbUrl) onSyncState({
		mode: "local",
		rtdbConnected: false,
		rtdbUrl: null,
		error: null
	});
	else onSyncState({
		mode: "rtdb",
		rtdbConnected: false,
		rtdbUrl,
		error: null
	});
	let ch = null;
	if (typeof BroadcastChannel !== "undefined") try {
		ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
		ch.onmessage = (event) => {
			if (!active) return;
			const msg = event.data;
			if (msg?.type === "BRANCH_UPDATE" && msg.branchKey === branchKey && msg.snapshot) {
				current = msg.snapshot;
				saveLocalBranchSnapshot(current, false);
				onSnapshot(current);
			}
		};
	} catch {
		ch = null;
	}
	const handleStorage = (evt) => {
		if (!active) return;
		if (evt.key === `${LOCAL_STORE_PREFIX}${branchKey}`) {
			current = loadLocalBranchSnapshot(branchKey);
			onSnapshot(current);
		}
	};
	const handleCustom = (evt) => {
		if (!active) return;
		const detail = evt.detail;
		if (!detail?.branchKey || detail.branchKey === branchKey) {
			current = loadLocalBranchSnapshot(branchKey);
			onSnapshot(current);
		}
	};
	window.addEventListener("storage", handleStorage);
	window.addEventListener(BRANCH_RTDB_CHANGED_EVENT, handleCustom);
	const unsubFns = [];
	if (rtdb && rtdbUrl) {
		const productsRef = ref(rtdb, `branches/${branchKey}/products`);
		const salesRef = ref(rtdb, `branches/${branchKey}/sales`);
		const devicesRef = ref(rtdb, `branches/${branchKey}/devices`);
		const unsubProducts = onValue(productsRef, (snap) => {
			if (!active) return;
			if (!snap.exists()) {
				const existingProducts = current.products && Object.keys(current.products).length > 0 ? current.products : null;
				if (!existingProducts) {
					onSyncState({
						mode: "rtdb",
						rtdbConnected: true,
						rtdbUrl,
						error: null
					});
					return;
				}
				set(productsRef, existingProducts).then(() => {
					if (!active) return;
					onSyncState({
						mode: "rtdb",
						rtdbConnected: true,
						rtdbUrl,
						error: null
					});
				}).catch((err) => {
					if (!active) return;
					const msg = err instanceof Error ? err.message : "تعذر الكتابة في Firebase Realtime Database";
					onSyncState({
						mode: "rtdb",
						rtdbConnected: false,
						rtdbUrl,
						error: msg
					});
				});
				return;
			}
			const normalized = normalizeRtdbProducts(snap.val());
			current = {
				...current,
				products: normalized,
				lastUpdated: Date.now()
			};
			saveLocalBranchSnapshot(current, false);
			onSnapshot(current);
			onSyncState({
				mode: "rtdb",
				rtdbConnected: true,
				rtdbUrl,
				error: null
			});
		}, (err) => {
			if (!active) return;
			onSyncState({
				mode: "rtdb",
				rtdbConnected: false,
				rtdbUrl,
				error: err.message || "تعذر الاتصال بـ Firebase Realtime Database"
			});
		});
		unsubFns.push(unsubProducts);
		const unsubSales = onValue(salesRef, (snap) => {
			if (!active) return;
			const salesList = normalizeRtdbSales(snap.val());
			current = {
				...current,
				sales: salesList,
				lastUpdated: Date.now()
			};
			saveLocalBranchSnapshot(current, false);
			onSnapshot(current);
		});
		unsubFns.push(unsubSales);
		const unsubDevices = onValue(devicesRef, (snap) => {
			if (!active) return;
			const val = snap.val();
			if (val && typeof val === "object") {
				current = {
					...current,
					devices: {
						...current.devices,
						...val
					},
					lastUpdated: Date.now()
				};
				saveLocalBranchSnapshot(current, false);
				onSnapshot(current);
			}
		});
		unsubFns.push(unsubDevices);
	}
	return () => {
		active = false;
		window.removeEventListener("storage", handleStorage);
		window.removeEventListener(BRANCH_RTDB_CHANGED_EVENT, handleCustom);
		if (ch) ch.close();
		unsubFns.forEach((fn) => fn());
	};
}
async function adjustBranchProductStock(params) {
	const { branchKey, productId, delta, deviceId, deviceName } = params;
	const snapshot = loadLocalBranchSnapshot(branchKey);
	const existing = snapshot.products[productId];
	if (!existing) return {
		success: false,
		newStock: 0,
		error: "المنتوج ما كاينش فهاد الفرع"
	};
	if (delta < 0 && existing.stock <= 0) return {
		success: false,
		newStock: 0,
		error: `❌ ${existing.name} تسالا (المخزون: 0)`
	};
	const now = Date.now();
	const nextStock = Math.max(0, existing.stock + delta);
	const entry = {
		id: `bs-${now}-${Math.random().toString(36).slice(2, 6)}`,
		branchKey,
		productId,
		productName: existing.name,
		delta,
		type: delta < 0 ? "sale" : "restock",
		stockAfter: nextStock,
		deviceId,
		deviceName,
		timestamp: new Date(now).toISOString()
	};
	const slot = BRANCH_CONFIGS[branchKey].devices.find((d) => d.id === deviceId)?.slotIndex || 1;
	saveLocalBranchSnapshot({
		...snapshot,
		products: {
			...snapshot.products,
			[productId]: {
				...existing,
				stock: nextStock,
				updatedAt: now,
				updatedByDevice: deviceName
			}
		},
		sales: [entry, ...snapshot.sales].slice(0, 120),
		devices: {
			...snapshot.devices,
			[deviceId]: {
				deviceId,
				deviceName,
				slotIndex: slot,
				lastSeen: now,
				lastAction: `${delta < 0 ? "بيع -1" : "زيد +1"} · ${existing.name}`
			}
		},
		lastUpdated: now
	}, true);
	const rtdb = getRtdbInstance();
	if (rtdb) try {
		const productRef = ref(rtdb, `branches/${branchKey}/products/${productId}`);
		await runTransaction(productRef, (currentNode) => {
			const base = currentNode && typeof currentNode === "object" ? currentNode : existing;
			const currStock = typeof base.stock === "number" ? base.stock : existing.stock;
			const computed = delta < 0 ? Math.max(0, currStock + delta) : currStock + delta;
			return {
				...base,
				stock: computed,
				updatedAt: now,
				updatedByDevice: deviceName
			};
		});
		await push(ref(rtdb, `branches/${branchKey}/sales`), entry);
		await set(ref(rtdb, `branches/${branchKey}/devices/${deviceId}`), {
			deviceId,
			deviceName,
			slotIndex: slot,
			lastSeen: now,
			lastAction: `${delta < 0 ? "بيع -1" : "زيد +1"} · ${existing.name}`
		});
	} catch {}
	return {
		success: true,
		newStock: nextStock
	};
}
async function addBranchProduct(params) {
	const cleanName = params.name.trim();
	if (!cleanName) return {
		success: false,
		error: "كتب سميت المنتوج أولا"
	};
	const safeStock = Math.max(0, Math.round(Number(params.stock) || 0));
	const id = `prod_${Date.now().toString(36)}`;
	const now = Date.now();
	const snapshot = loadLocalBranchSnapshot(params.branchKey);
	const newItem = {
		id,
		name: cleanName,
		stock: safeStock,
		initialStock: safeStock,
		updatedAt: now,
		updatedByDevice: params.deviceName
	};
	saveLocalBranchSnapshot({
		...snapshot,
		products: {
			...snapshot.products,
			[id]: newItem
		},
		lastUpdated: now
	}, true);
	const rtdb = getRtdbInstance();
	if (rtdb) try {
		await set(ref(rtdb, `branches/${params.branchKey}/products/${id}`), newItem);
	} catch {}
	return { success: true };
}
async function resetBranchToDefaults(branchKey) {
	const snapshot = loadLocalBranchSnapshot(branchKey);
	const defaults = buildDefaultProductsMap();
	saveLocalBranchSnapshot({
		...snapshot,
		products: defaults,
		lastUpdated: Date.now()
	}, true);
	const rtdb = getRtdbInstance();
	if (rtdb) try {
		await set(ref(rtdb, `branches/${branchKey}/products`), defaults);
	} catch {}
}
async function clearBranchSalesLog(branchKey) {
	saveLocalBranchSnapshot({
		...loadLocalBranchSnapshot(branchKey),
		sales: [],
		lastUpdated: Date.now()
	}, true);
	const rtdb = getRtdbInstance();
	if (rtdb) try {
		await set(ref(rtdb, `branches/${branchKey}/sales`), null);
	} catch {}
}
async function pingBranchDevicePresence(branchKey, deviceId, deviceName) {
	const now = Date.now();
	const slot = BRANCH_CONFIGS[branchKey].devices.find((d) => d.id === deviceId)?.slotIndex || 1;
	const snapshot = loadLocalBranchSnapshot(branchKey);
	const nextDev = {
		deviceId,
		deviceName,
		slotIndex: slot,
		lastSeen: now,
		lastAction: snapshot.devices[deviceId]?.lastAction || "متصل الآن"
	};
	saveLocalBranchSnapshot({
		...snapshot,
		devices: {
			...snapshot.devices,
			[deviceId]: nextDev
		},
		lastUpdated: now
	}, true);
	const rtdb = getRtdbInstance();
	if (rtdb) try {
		await set(ref(rtdb, `branches/${branchKey}/devices/${deviceId}`), nextDev);
	} catch {}
}
export { subscribeBranchData as _, clearBranchSalesLog as a, getConfiguredRtdbUrl as c, pingBranchDevicePresence as d, resetBranchToDefaults as f, setConfiguredRtdbUrl as g, saveDeviceSlotForBranch as h, adjustBranchProductStock as i, getDeviceSlotForBranch as l, saveBranchKey as m, ORDERED_BRANCH_KEYS as n, detectAndConnectProjectRtdb as o, resolveAndSaveRtdbUrlFromInput as p, addBranchProduct as r, getBranchKeyFromPosBranchId as s, BRANCH_CONFIGS as t, loadLocalBranchSnapshot as u };
