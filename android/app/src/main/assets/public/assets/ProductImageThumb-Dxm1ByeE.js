import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { $t as resolveProductImageUrl, Bt as loadCachedProductImageFromIDB, It as ensureProductImageCachedOffline, Kt as setKeyVal, Lt as getKeyVal, Rt as getMemoryCachedProductImage } from "./PosContext-D12rrcE0.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/utils/openFoodFacts.ts
var BARCODE_CACHE_KEY_PREFIX = "barcode_lookup_cache:";
var OPEN_FACTS_SOURCES = [
	{
		id: "openfoodfacts",
		label: "Open Food Facts",
		buildUrl: (barcode) => `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json`
	},
	{
		id: "openbeautyfacts",
		label: "Open Beauty Facts",
		buildUrl: (barcode) => `https://world.openbeautyfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json`
	},
	{
		id: "openproductsfacts",
		label: "Open Products Facts",
		buildUrl: (barcode) => `https://world.openproductsfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json`
	}
];
var cleanText = (value) => typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
var formatDisplayName = (baseName, brand, quantity) => {
	if (!baseName) return "";
	let result = baseName;
	if (brand) {
		const primaryBrand = brand.split(",")[0].trim();
		if (primaryBrand && !result.toLowerCase().includes(primaryBrand.toLowerCase())) result = `${primaryBrand} - ${result}`;
	}
	if (quantity && !result.toLowerCase().includes(quantity.toLowerCase())) result = `${result} (${quantity})`;
	return result;
};
async function getCachedBarcodeFromIndexedDB(barcode) {
	try {
		const cached = await getKeyVal(`${BARCODE_CACHE_KEY_PREFIX}${barcode}`);
		if (cached && cached.found && cached.name) {
			let offlineImageUrl = cached.imageUrl;
			if (offlineImageUrl && !offlineImageUrl.startsWith("data:image/")) {
				const idbImg = await loadCachedProductImageFromIDB(void 0, offlineImageUrl);
				if (idbImg) offlineImageUrl = idbImg;
			}
			return {
				...cached,
				imageUrl: offlineImageUrl || "",
				fromCache: true
			};
		}
		return null;
	} catch {
		return null;
	}
}
async function saveBarcodeToIndexedDB(result) {
	if (!result.found || !result.barcode || !result.name) return;
	try {
		const entry = {
			...result,
			fromCache: false,
			cachedAt: Date.now()
		};
		await setKeyVal(`${BARCODE_CACHE_KEY_PREFIX}${result.barcode}`, entry);
	} catch {}
}
async function lookupProductByBarcode(rawBarcode, externalSignal, perSourceTimeoutMs = 4500) {
	const barcode = cleanText(rawBarcode);
	if (barcode.length < 6) return {
		found: false,
		barcode,
		name: "",
		nameEn: "",
		brand: "",
		imageUrl: "",
		quantityLabel: ""
	};
	const cached = await getCachedBarcodeFromIndexedDB(barcode);
	if (cached) return cached;
	if (typeof navigator !== "undefined" && navigator.onLine === false) return {
		found: false,
		offline: true,
		barcode,
		name: "",
		nameEn: "",
		brand: "",
		imageUrl: "",
		quantityLabel: ""
	};
	let lastError;
	for (const source of OPEN_FACTS_SOURCES) {
		if (externalSignal?.aborted) return {
			found: false,
			barcode,
			name: "",
			nameEn: "",
			brand: "",
			imageUrl: "",
			quantityLabel: "",
			error: "aborted"
		};
		const controller = new AbortController();
		const timeoutId = window.setTimeout(() => controller.abort(), perSourceTimeoutMs);
		const handleExternalAbort = () => controller.abort();
		if (externalSignal) externalSignal.addEventListener("abort", handleExternalAbort, { once: true });
		try {
			const response = await fetch(source.buildUrl(barcode), {
				method: "GET",
				headers: { Accept: "application/json" },
				signal: controller.signal
			});
			if (!response.ok) {
				lastError = `HTTP ${response.status}`;
				continue;
			}
			const data = await response.json();
			if (data?.status !== 1 || !data.product) continue;
			const p = data.product;
			const brand = cleanText(p.brands);
			const quantityLabel = cleanText(p.quantity);
			const arName = cleanText(p.product_name_ar) || cleanText(p.generic_name_ar) || cleanText(p.product_name) || cleanText(p.product_name_fr) || cleanText(p.product_name_en) || cleanText(p.generic_name_fr) || cleanText(p.generic_name) || brand;
			const latinName = cleanText(p.product_name_fr) || cleanText(p.product_name_en) || cleanText(p.product_name) || cleanText(p.generic_name_fr) || cleanText(p.generic_name) || arName;
			const imageUrl = cleanText(p.image_front_small_url) || cleanText(p.image_front_url) || cleanText(p.image_url);
			const formattedPrimary = formatDisplayName(arName, brand, quantityLabel);
			const formattedLatin = formatDisplayName(latinName, brand, quantityLabel);
			if (!formattedPrimary && !formattedLatin) continue;
			const hit = {
				found: true,
				fromCache: false,
				source: source.id,
				sourceLabel: source.label,
				barcode,
				name: formattedPrimary || formattedLatin,
				nameEn: formattedLatin || formattedPrimary,
				brand,
				imageUrl,
				quantityLabel
			};
			await saveBarcodeToIndexedDB(hit);
			if (imageUrl) ensureProductImageCachedOffline({ src: imageUrl }).then((localDataUrl) => {
				if (localDataUrl && localDataUrl.startsWith("data:image/")) saveBarcodeToIndexedDB({
					...hit,
					imageUrl: localDataUrl
				});
			});
			return hit;
		} catch (err) {
			const isAbort = err instanceof DOMException && err.name === "AbortError";
			if (externalSignal?.aborted) return {
				found: false,
				barcode,
				name: "",
				nameEn: "",
				brand: "",
				imageUrl: "",
				quantityLabel: "",
				error: "aborted"
			};
			lastError = isAbort ? "timeout" : err instanceof Error ? err.message : "network_error";
		} finally {
			window.clearTimeout(timeoutId);
			if (externalSignal) externalSignal.removeEventListener("abort", handleExternalAbort);
		}
	}
	return {
		found: false,
		offline: typeof navigator !== "undefined" && navigator.onLine === false,
		barcode,
		name: "",
		nameEn: "",
		brand: "",
		imageUrl: "",
		quantityLabel: "",
		error: lastError
	};
}
// src/components/pos/ProductImageThumb.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
/**
* Offline-first product/category thumbnail that:
* 1. Looks up IndexedDB phone storage FIRST (by productId or URL cache).
* 2. Only falls back to internet URL when missing from IndexedDB, then downloads,
*    compresses (<=300x300, <100KB), and caches in IndexedDB for future offline use.
* 3. Falls back gracefully to the product's color badge & initials/icon if unavailable.
*/
var ProductImageThumb = ({ src, productId, alt, color = "#059669", fallbackText, fallbackIcon, className = "w-full h-full object-cover", fallbackClassName, lazy = false }) => {
	const resolvedSrc = resolveProductImageUrl(src);
	const initialLocalHit = getMemoryCachedProductImage(productId, resolvedSrc);
	const [cachedSrc, setCachedSrc] = (0, import_react.useState)(initialLocalHit);
	const [failedSrc, setFailedSrc] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		let active = true;
		setFailedSrc(null);
		if (resolvedSrc && /^data:image\//i.test(resolvedSrc)) {
			setCachedSrc(resolvedSrc);
			return;
		}
		const immediate = getMemoryCachedProductImage(productId, resolvedSrc);
		if (immediate) {
			setCachedSrc(immediate);
			return;
		}
		setCachedSrc(null);
		if (!resolvedSrc && !productId) return;
		loadCachedProductImageFromIDB(productId, resolvedSrc).then((idbImg) => {
			if (!active) return;
			if (idbImg) {
				setCachedSrc(idbImg);
				setFailedSrc(null);
				return;
			}
			if (resolvedSrc && /^https?:\/\//i.test(resolvedSrc)) ensureProductImageCachedOffline({
				productId,
				src: resolvedSrc
			}).then((fetchedDataUrl) => {
				if (!active) return;
				if (fetchedDataUrl) {
					setCachedSrc(fetchedDataUrl);
					setFailedSrc(null);
				}
			});
		});
		return () => {
			active = false;
		};
	}, [productId, resolvedSrc]);
	(0, import_react.useEffect)(() => {
		if (!failedSrc || typeof window === "undefined") return;
		const handleOnline = () => {
			setFailedSrc(null);
			if (resolvedSrc && /^https?:\/\//i.test(resolvedSrc)) ensureProductImageCachedOffline({
				productId,
				src: resolvedSrc
			}).then((fetchedDataUrl) => {
				if (fetchedDataUrl) {
					setCachedSrc(fetchedDataUrl);
					setFailedSrc(null);
				}
			});
		};
		window.addEventListener("online", handleOnline);
		return () => window.removeEventListener("online", handleOnline);
	}, [
		failedSrc,
		productId,
		resolvedSrc
	]);
	const effectiveSrc = cachedSrc || resolvedSrc;
	if (!effectiveSrc || failedSrc === effectiveSrc) {
		const label = (fallbackText ?? alt ?? "??").trim().slice(0, 2);
		return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: fallbackClassName || `${className} flex items-center justify-center text-white font-bold select-none`,
			style: { backgroundColor: color || "#059669" },
			"aria-label": alt,
			children: fallbackIcon || /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label })
		});
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
		src: effectiveSrc,
		alt,
		referrerPolicy: "no-referrer",
		loading: lazy ? "lazy" : void 0,
		onError: () => setFailedSrc(effectiveSrc),
		className
	});
};
export { lookupProductByBarcode as n, ProductImageThumb as t };
