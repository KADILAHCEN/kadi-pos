import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Jt as MAX_PRODUCT_IMAGE_BYTES, Z as OFFICIAL_WEBSITE_URL, Zt as compressImageFile, cn as playSound, n as usePos, st as openExternalLinkSafely } from "./PosContext-Dmm9MgFt.js";
import { n as pickPhotoWithCapacitorCamera, t as isNativeCameraPluginAvailable } from "./mobilePhotoPicker-pN227HSj.js";
import { F as BarcodeScannerModal, G as ProductCameraModal, N as bluetoothScanner, W as parseScaleBarcode } from "./index-BVQnimW_.js";
import { PublicCatalogView } from "./PublicCatalogView-DgIU9h-A.js";
import { t as catalog_empty_shelf_1796573053200_default } from "./catalog_empty_shelf_1796573053200-D_aTU4QA.js";
import { $ as Rocket, An as Copy, Gn as CircleCheck, Ht as Layers, J as ScanLine, Jn as ChevronUp, K as Search, Lt as LoaderCircle, N as Sparkles, Sn as ExternalLink, X as Save, Xn as ChevronDown, Xt as ImagePlus, Zn as Check, bn as Eye, er as Camera, g as Upload, ht as Package, in as Globe, jt as MapPin, k as Store, lt as Phone, ot as Plus, r as X, w as Trash2 } from "./vendor-ui-BYzNiyuv.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/remote/ScanPublishView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var DEFAULT_BATCH_SLOT_COUNT = 30;
var BATCH_SLOTS_STORAGE_KEY = "kadi_pos_scan_publish_slots_v1";
function createEmptySlots(count, startIndex = 0) {
	return Array.from({ length: count }, (_, idx) => ({
		slotKey: `slot-${startIndex + idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
		productId: null,
		priceDraft: ""
	}));
}
function loadInitialSlots() {
	if (typeof window === "undefined") return createEmptySlots(DEFAULT_BATCH_SLOT_COUNT);
	try {
		const raw = window.localStorage.getItem(BATCH_SLOTS_STORAGE_KEY);
		if (!raw) return createEmptySlots(DEFAULT_BATCH_SLOT_COUNT);
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed) || parsed.length < DEFAULT_BATCH_SLOT_COUNT) {
			const mapped = (Array.isArray(parsed) ? parsed : []).map((it, idx) => {
				const obj = it && typeof it === "object" ? it : {};
				return {
					slotKey: typeof obj.slotKey === "string" ? obj.slotKey : `slot-${idx + 1}`,
					productId: typeof obj.productId === "string" ? obj.productId : null,
					priceDraft: typeof obj.priceDraft === "string" ? obj.priceDraft : ""
				};
			});
			return [...mapped, ...createEmptySlots(Math.max(0, DEFAULT_BATCH_SLOT_COUNT - mapped.length), mapped.length)];
		}
		return parsed.map((it, idx) => {
			const obj = it && typeof it === "object" ? it : {};
			return {
				slotKey: typeof obj.slotKey === "string" ? obj.slotKey : `slot-${idx + 1}`,
				productId: typeof obj.productId === "string" ? obj.productId : null,
				priceDraft: typeof obj.priceDraft === "string" ? obj.priceDraft : ""
			};
		});
	} catch {
		return createEmptySlots(DEFAULT_BATCH_SLOT_COUNT);
	}
}
function parsePriceNumber(raw) {
	const normalized = (raw || "").replace(/,/g, ".").replace(/[^\d.]/g, "");
	const val = Number.parseFloat(normalized);
	if (!Number.isFinite(val) || val < 0) return 0;
	return Number(val.toFixed(2));
}
function formatUnitArabic(unitType) {
	switch (unitType) {
		case "kg": return "كغ";
		case "gram": return "غ";
		case "liter": return "لتر";
		case "box": return "صندوق";
		default: return "حبة";
	}
}
var ScanPublishView = () => {
	const { products, categories, deliveryZones, settings, updateSettings, currencySymbol, language, updateProduct, bulkUpdateProducts, publishedWebProductIds, publishProductsToWeb, unpublishProductFromWeb } = usePos();
	const isAr = language === "ar";
	const savedWebsiteImage = settings.websiteImage || settings.storeLogo || "";
	const savedStoreName = settings.storeName || "";
	const savedStorePhone = settings.whatsappBusinessPhone || settings.phone || "";
	const savedStoreAddress = settings.address || "";
	const savedStoreDescription = settings.storeDescription || "";
	const [draftWebsiteImage, setDraftWebsiteImage] = (0, import_react.useState)(savedWebsiteImage);
	const [draftStoreName, setDraftStoreName] = (0, import_react.useState)(savedStoreName);
	const [draftStorePhone, setDraftStorePhone] = (0, import_react.useState)(savedStorePhone);
	const [draftStoreAddress, setDraftStoreAddress] = (0, import_react.useState)(savedStoreAddress);
	const [draftStoreDescription, setDraftStoreDescription] = (0, import_react.useState)(savedStoreDescription);
	const [isWebsiteDraftDirty, setIsWebsiteDraftDirty] = (0, import_react.useState)(false);
	const [isCompressingWebsiteImage, setIsCompressingWebsiteImage] = (0, import_react.useState)(false);
	const [isSavingWebsiteProfile, setIsSavingWebsiteProfile] = (0, import_react.useState)(false);
	const [isEditWebsiteOpen, setIsEditWebsiteOpen] = (0, import_react.useState)(true);
	(0, import_react.useEffect)(() => {
		if (isWebsiteDraftDirty) return;
		setDraftWebsiteImage(savedWebsiteImage);
		setDraftStoreName(savedStoreName);
		setDraftStorePhone(savedStorePhone);
		setDraftStoreAddress(savedStoreAddress);
		setDraftStoreDescription(savedStoreDescription);
	}, [
		isWebsiteDraftDirty,
		savedWebsiteImage,
		savedStoreName,
		savedStorePhone,
		savedStoreAddress,
		savedStoreDescription
	]);
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [showSearchDropdown, setShowSearchDropdown] = (0, import_react.useState)(false);
	const searchInputRef = (0, import_react.useRef)(null);
	const [selectedProductId, setSelectedProductId] = (0, import_react.useState)(null);
	const [draftPrice, setDraftPrice] = (0, import_react.useState)("");
	const [pendingPhoto, setPendingPhoto] = (0, import_react.useState)("");
	const [isCompressingPhoto, setIsCompressingPhoto] = (0, import_react.useState)(false);
	const [isPublishingSingle, setIsPublishingSingle] = (0, import_react.useState)(false);
	const [isSavingPhoto, setIsSavingPhoto] = (0, import_react.useState)(false);
	const [slots, setSlots] = (0, import_react.useState)(() => loadInitialSlots());
	const [autoFillOnScan, setAutoFillOnScan] = (0, import_react.useState)(true);
	const [isPublishingBatch, setIsPublishingBatch] = (0, import_react.useState)(false);
	const [activeSlotPickerIndex, setActiveSlotPickerIndex] = (0, import_react.useState)(null);
	const [slotPickerQuery, setSlotPickerQuery] = (0, import_react.useState)("");
	const [showBarcodeModal, setShowBarcodeModal] = (0, import_react.useState)(false);
	const [barcodeScanTarget, setBarcodeScanTarget] = (0, import_react.useState)("spotlight");
	const [cameraTarget, setCameraTarget] = (0, import_react.useState)(null);
	const [showWebsitePreview, setShowWebsitePreview] = (0, import_react.useState)(false);
	const [copiedLink, setCopiedLink] = (0, import_react.useState)(false);
	const [feedbackBanner, setFeedbackBanner] = (0, import_react.useState)(null);
	const feedbackTimerRef = (0, import_react.useRef)(null);
	const showToast = (0, import_react.useCallback)((text, ok = true) => {
		setFeedbackBanner({
			ok,
			text
		});
		if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
		feedbackTimerRef.current = window.setTimeout(() => {
			setFeedbackBanner(null);
		}, 3800);
	}, []);
	(0, import_react.useEffect)(() => {
		return () => {
			if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
		};
	}, []);
	const productsById = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		for (const p of products) map.set(p.id, p);
		return map;
	}, [products]);
	const categoriesById = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		for (const c of categories) map.set(c.id, isAr ? c.name : c.nameEn || c.name);
		return map;
	}, [categories, isAr]);
	const publishedIdSet = (0, import_react.useMemo)(() => new Set(publishedWebProductIds), [publishedWebProductIds]);
	const activeProduct = (0, import_react.useMemo)(() => selectedProductId ? productsById.get(selectedProductId) || null : null, [selectedProductId, productsById]);
	(0, import_react.useEffect)(() => {
		if (activeProduct) {
			setDraftPrice(String(activeProduct.price ?? ""));
			setPendingPhoto(activeProduct.image || "");
		} else {
			setDraftPrice("");
			setPendingPhoto("");
		}
	}, [activeProduct?.id]);
	(0, import_react.useEffect)(() => {
		if (activeProduct) setDraftPrice(String(activeProduct.price ?? ""));
	}, [activeProduct?.price]);
	(0, import_react.useEffect)(() => {
		if (activeProduct && !pendingPhoto && activeProduct.image) setPendingPhoto(activeProduct.image);
	}, [activeProduct?.image, pendingPhoto]);
	(0, import_react.useEffect)(() => {
		setSlots((prev) => {
			let changed = false;
			const cleaned = prev.map((s) => {
				if (s.productId && !productsById.has(s.productId)) {
					changed = true;
					return {
						...s,
						productId: null,
						priceDraft: ""
					};
				}
				return s;
			});
			return changed ? cleaned : prev;
		});
	}, [productsById]);
	(0, import_react.useEffect)(() => {
		if (typeof window === "undefined") return;
		try {
			window.localStorage.setItem(BATCH_SLOTS_STORAGE_KEY, JSON.stringify(slots));
		} catch {}
	}, [slots]);
	const assignProductToSlot = (0, import_react.useCallback)((product, targetSlotIdx) => {
		setSlots((prev) => {
			const alreadyIdx = prev.findIndex((s) => s.productId === product.id);
			if (alreadyIdx !== -1 && targetSlotIdx === void 0) return prev.map((s, idx) => idx === alreadyIdx ? {
				...s,
				priceDraft: String(product.price ?? "")
			} : s);
			const idxToUse = targetSlotIdx !== void 0 ? targetSlotIdx : prev.findIndex((s) => s.productId === null);
			if (idxToUse === -1) return [...prev, {
				slotKey: `slot-${prev.length + 1}-${Date.now()}`,
				productId: product.id,
				priceDraft: String(product.price ?? "")
			}];
			return prev.map((s, idx) => idx === idxToUse ? {
				...s,
				productId: product.id,
				priceDraft: String(product.price ?? "")
			} : s);
		});
	}, []);
	const selectSpotlightProduct = (0, import_react.useCallback)((product, options) => {
		setSelectedProductId(product.id);
		setDraftPrice(String(product.price ?? ""));
		setPendingPhoto(product.image || "");
		setShowSearchDropdown(false);
		if (options?.slotIndex !== void 0) assignProductToSlot(product, options.slotIndex);
		else if (options?.alsoAddToBatch) assignProductToSlot(product);
	}, [assignProductToSlot]);
	(0, import_react.useEffect)(() => {
		const handleQuickCreated = (evt) => {
			const detail = evt.detail;
			if (detail?.product) {
				selectSpotlightProduct(detail.product, { alsoAddToBatch: autoFillOnScan });
				showToast(isAr ? `تسجلات "${detail.product.name}" وتزادت دابا باش تنشرها` : `Added "${detail.product.name}" ready to publish`);
			}
		};
		window.addEventListener("kadi:quick-barcode-product-created", handleQuickCreated);
		return () => window.removeEventListener("kadi:quick-barcode-product-created", handleQuickCreated);
	}, [
		selectSpotlightProduct,
		autoFillOnScan,
		isAr,
		showToast
	]);
	const handleBarcodeLookup = (0, import_react.useCallback)((rawCode, target = "spotlight") => {
		const clean = (rawCode || "").trim();
		if (!clean) return;
		const matched = parseScaleBarcode(clean, products, settings.scaleBarcodeConfig)?.product || products.find((p) => p.barcode && p.barcode.trim() === clean || p.sku && p.sku.trim().toLowerCase() === clean.toLowerCase());
		if (matched) {
			if (settings.bluetoothSoundFeedback !== false) playSound("beep");
			if (typeof target === "number") {
				selectSpotlightProduct(matched, { slotIndex: target });
				setShowBarcodeModal(false);
				showToast(isAr ? `تم وضع "${matched.name}" في البلاصة #${target + 1}` : `Placed "${matched.name}" in slot #${target + 1}`);
			} else {
				selectSpotlightProduct(matched, { alsoAddToBatch: autoFillOnScan });
				showToast(isAr ? `لقينا "${matched.name}" (${Number(matched.price || 0).toFixed(2)} ${currencySymbol})` : `Found "${matched.name}"`);
			}
			return;
		}
		playSound("error");
		setShowBarcodeModal(false);
		window.dispatchEvent(new CustomEvent("kadi:open-quick-new-barcode", { detail: {
			barcode: clean,
			sourceContext: "inventory"
		} }));
	}, [
		products,
		settings.scaleBarcodeConfig,
		settings.bluetoothSoundFeedback,
		selectSpotlightProduct,
		autoFillOnScan,
		currencySymbol,
		isAr,
		showToast
	]);
	(0, import_react.useEffect)(() => {
		if (showBarcodeModal || cameraTarget !== null || activeSlotPickerIndex !== null) {
			bluetoothScanner.popScope("scan_publish");
			return;
		}
		bluetoothScanner.pushScope("scan_publish");
		const unsub = bluetoothScanner.onScan((payload) => {
			if (bluetoothScanner.getActiveScope() !== "scan_publish") return;
			handleBarcodeLookup(payload.barcode, "spotlight");
		});
		return () => {
			unsub();
			bluetoothScanner.popScope("scan_publish");
		};
	}, [
		showBarcodeModal,
		cameraTarget,
		activeSlotPickerIndex,
		handleBarcodeLookup
	]);
	const searchResults = (0, import_react.useMemo)(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return products.slice(0, 12);
		return products.filter((p) => p.name.toLowerCase().includes(q) || p.nameEn && p.nameEn.toLowerCase().includes(q) || p.barcode && p.barcode.toLowerCase().includes(q) || p.sku && p.sku.toLowerCase().includes(q)).slice(0, 24);
	}, [products, searchQuery]);
	const missingPhotoSuggestions = (0, import_react.useMemo)(() => products.filter((p) => !p.image).slice(0, 6), [products]);
	const handlePickSpotlightPhotoNative = async () => {
		if (isCompressingPhoto) return;
		setIsCompressingPhoto(true);
		try {
			const compressed = await pickPhotoWithCapacitorCamera({
				source: "photos",
				maxDim: 300,
				quality: .72,
				maxBytes: MAX_PRODUCT_IMAGE_BYTES
			});
			if (compressed) {
				setPendingPhoto(compressed);
				playSound("click");
			}
		} catch {
			showToast(isAr ? "تعذر اختيار الصورة من الهاتف" : "Failed to pick selected image", false);
		} finally {
			setIsCompressingPhoto(false);
		}
	};
	const handleSpotlightFileUpload = async (e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		setIsCompressingPhoto(true);
		try {
			const compressed = await compressImageFile(file, 300, 300, .72, MAX_PRODUCT_IMAGE_BYTES);
			setPendingPhoto(compressed);
			playSound("click");
		} catch {
			showToast(isAr ? "تعذر معالجة الصورة المختارة" : "Failed to process selected image", false);
		} finally {
			setIsCompressingPhoto(false);
		}
	};
	const handleSaveSpotlightPhotoOnly = async () => {
		if (!activeProduct || !pendingPhoto) return;
		setIsSavingPhoto(true);
		try {
			updateProduct(activeProduct.id, { image: pendingPhoto });
			playSound("beep");
			showToast(isAr ? `تحفظات صورة "${activeProduct.name}" في التطبيق بنجاح` : `Photo saved to app for "${activeProduct.name}"`);
		} finally {
			setIsSavingPhoto(false);
		}
	};
	const handleSaveSpotlightPriceOnly = () => {
		if (!activeProduct) return;
		const cleanPrice = parsePriceNumber(draftPrice);
		if (cleanPrice <= 0) {
			showToast(isAr ? "دخل ثمن صحيح أكبر من 0" : "Enter a valid price > 0", false);
			return;
		}
		updateProduct(activeProduct.id, { price: cleanPrice });
		setSlots((prev) => prev.map((s) => s.productId === activeProduct.id ? {
			...s,
			priceDraft: String(cleanPrice)
		} : s));
		playSound("beep");
		showToast(isAr ? `تبدل ثمن "${activeProduct.name}" إلى ${cleanPrice.toFixed(2)} ${currencySymbol}` : `Updated price for "${activeProduct.name}"`);
	};
	const handlePublishSpotlightNow = async () => {
		if (!activeProduct) return;
		const cleanPrice = parsePriceNumber(draftPrice);
		if (cleanPrice <= 0) {
			showToast(isAr ? "المرجو كتابة الثمن قبل النشر" : "Please enter a valid price before publishing", false);
			return;
		}
		setIsPublishingSingle(true);
		try {
			const updates = {};
			const nextProductsOverride = products.map((p) => {
				if (p.id !== activeProduct.id) return p;
				const priceChanged = Number(cleanPrice) !== Number(p.price);
				const photoChanged = Boolean(pendingPhoto && pendingPhoto !== (p.image || ""));
				if (priceChanged) updates.price = cleanPrice;
				if (photoChanged) updates.image = pendingPhoto;
				return {
					...p,
					...priceChanged ? { price: cleanPrice } : {},
					...photoChanged ? { image: pendingPhoto } : {},
					updatedAt: Date.now()
				};
			});
			if (Object.keys(updates).length > 0) updateProduct(activeProduct.id, updates);
			setSlots((prev) => prev.map((s) => s.productId === activeProduct.id ? {
				...s,
				priceDraft: String(cleanPrice)
			} : s));
			const res = await publishProductsToWeb([activeProduct.id], {
				mode: "merge",
				productsOverride: nextProductsOverride
			});
			playSound("beep");
			showToast(res.cloudSynced ? isAr ? `تنشرات "${activeProduct.name}" في الموقع دابا بـ ${cleanPrice.toFixed(2)} ${currencySymbol}!` : `Published "${activeProduct.name}" live on the website!` : isAr ? `تنشرات "${activeProduct.name}" في الكتالوج المحلي (فعّل حساب Google للمزامنة السحابية)` : `Published "${activeProduct.name}" to storefront`);
		} catch {
			showToast(isAr ? "وقع خطأ أثناء النشر، عاود المحاولة" : "Failed to publish product", false);
		} finally {
			setIsPublishingSingle(false);
		}
	};
	const handlePickSlotPhotoNative = async (slotIndex, productId) => {
		try {
			const compressed = await pickPhotoWithCapacitorCamera({
				source: "photos",
				maxDim: 300,
				quality: .72,
				maxBytes: MAX_PRODUCT_IMAGE_BYTES
			});
			if (!compressed) return;
			updateProduct(productId, { image: compressed });
			if (selectedProductId === productId) setPendingPhoto(compressed);
			playSound("beep");
			showToast(isAr ? `تحفظات الصورة فالتطبيق (البلاصة #${slotIndex + 1})` : `Saved photo to app (Slot #${slotIndex + 1})`);
		} catch {
			showToast(isAr ? "تعذر اختيار الصورة من الهاتف" : "Failed to pick photo", false);
		}
	};
	const handleSlotFileUpload = async (slotIndex, productId, e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		try {
			const compressed = await compressImageFile(file, 300, 300, .72, MAX_PRODUCT_IMAGE_BYTES);
			updateProduct(productId, { image: compressed });
			if (selectedProductId === productId) setPendingPhoto(compressed);
			playSound("beep");
			showToast(isAr ? `تحفظات الصورة فالتطبيق (البلاصة #${slotIndex + 1})` : `Saved photo to app (Slot #${slotIndex + 1})`);
		} catch {
			showToast(isAr ? "تعذر معالجة الصورة" : "Image compression failed", false);
		}
	};
	const filledBatchEntries = (0, import_react.useMemo)(() => {
		const out = [];
		slots.forEach((slot, slotIndex) => {
			if (!slot.productId) return;
			const product = productsById.get(slot.productId);
			if (product) out.push({
				slotIndex,
				slot,
				product
			});
		});
		return out;
	}, [slots, productsById]);
	const handlePublishBatchNow = async () => {
		if (filledBatchEntries.length === 0) {
			showToast(isAr ? "عمّر على الأقل سلعة وحدة في البلايص قبل النشر" : "Fill at least one slot first", false);
			return;
		}
		setIsPublishingBatch(true);
		try {
			const bulkChanges = [];
			const priceOverrideMap = /* @__PURE__ */ new Map();
			const batchIds = [];
			for (const entry of filledBatchEntries) {
				batchIds.push(entry.product.id);
				const parsed = parsePriceNumber(entry.slot.priceDraft);
				if (parsed > 0 && Number(parsed) !== Number(entry.product.price)) {
					priceOverrideMap.set(entry.product.id, parsed);
					bulkChanges.push({
						id: entry.product.id,
						changes: { price: parsed },
						reason: "تعديل الثمن قبل النشر في الموقع"
					});
				}
			}
			if (bulkChanges.length > 0) bulkUpdateProducts(bulkChanges);
			const nextProductsOverride = products.map((p) => {
				const nextPrice = priceOverrideMap.get(p.id);
				return nextPrice !== void 0 ? {
					...p,
					price: nextPrice,
					updatedAt: Date.now()
				} : p;
			});
			const res = await publishProductsToWeb(batchIds, {
				mode: "merge",
				productsOverride: nextProductsOverride
			});
			playSound("beep");
			showToast(res.cloudSynced ? isAr ? `تنشروا ${batchIds.length} سلعة في الموقع دقة وحدة!` : `Published ${batchIds.length} items live to the website!` : isAr ? `تحفظ ونشر ${batchIds.length} سلعة في الموقع بنجاح` : `Published ${batchIds.length} items to storefront`);
		} catch {
			showToast(isAr ? "تعذر النشر الجماعي، عاود المحاولة" : "Batch publish failed", false);
		} finally {
			setIsPublishingBatch(false);
		}
	};
	const handleAddMoreSlots = (countToAdd) => {
		setSlots((prev) => [...prev, ...createEmptySlots(countToAdd, prev.length)]);
		playSound("click");
	};
	const handleAutoFillSlots = () => {
		const existingIds = new Set(slots.map((s) => s.productId).filter((id) => Boolean(id)));
		const availableCandidates = products.filter((p) => !existingIds.has(p.id) && p.price > 0);
		if (availableCandidates.length === 0) {
			showToast(isAr ? "ما كاينينش سلع أخرى متوفرة للتعبئة" : "No more available products", false);
			return;
		}
		let cursor = 0;
		setSlots((prev) => prev.map((slot) => {
			if (slot.productId || cursor >= availableCandidates.length) return slot;
			const chosen = availableCandidates[cursor++];
			return {
				...slot,
				productId: chosen.id,
				priceDraft: String(chosen.price ?? "")
			};
		}));
		playSound("click");
		showToast(isAr ? `تعمرو ${cursor} بلاصة أوتوماتيكياً من السلع المتوفرة` : `Filled ${cursor} slots`);
	};
	const handleClearBatchSlots = () => {
		setSlots(createEmptySlots(DEFAULT_BATCH_SLOT_COUNT));
		playSound("click");
	};
	const liveWebsiteUrl = `${OFFICIAL_WEBSITE_URL}/`;
	const handlePickWebsitePhotoNative = async () => {
		if (isCompressingWebsiteImage) return;
		setIsCompressingWebsiteImage(true);
		try {
			const compressed = await pickPhotoWithCapacitorCamera({
				source: "photos",
				maxDim: 480,
				quality: .74,
				maxBytes: 66560
			});
			if (compressed) {
				setDraftWebsiteImage(compressed);
				setIsWebsiteDraftDirty(true);
				playSound("click");
				showToast(isAr ? "تجهزات الصورة، ضغط على \"حفظ التعديلات\" باش تبان في الموقع" : "Photo ready. Click Save Changes to update the website.");
			}
		} catch {
			showToast(isAr ? "تعذر اختيار الصورة من الهاتف" : "Failed to pick photo", false);
		} finally {
			setIsCompressingWebsiteImage(false);
		}
	};
	const handleWebsitePhotoUpload = async (e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		setIsCompressingWebsiteImage(true);
		try {
			const compressed = await compressImageFile(file, 480, 480, .74, 66560);
			setDraftWebsiteImage(compressed);
			setIsWebsiteDraftDirty(true);
			playSound("click");
			showToast(isAr ? "تجهزات الصورة، ضغط على \"حفظ التعديلات\" باش تبان في الموقع" : "Photo ready. Click Save Changes to update the website.");
		} catch {
			showToast(isAr ? "تعذر معالجة الصورة المختارة" : "Failed to process image", false);
		} finally {
			setIsCompressingWebsiteImage(false);
		}
	};
	const handleSaveWebsiteEdits = async () => {
		const cleanName = draftStoreName.trim();
		const cleanPhone = draftStorePhone.trim();
		const cleanAddress = draftStoreAddress.trim();
		const cleanDescription = draftStoreDescription.trim().slice(0, 300);
		if (!cleanName) {
			showToast(isAr ? "عافاك كتب اسم المحال قبل حفظ التعديلات" : "Please enter a store name first", false);
			return;
		}
		setIsSavingWebsiteProfile(true);
		try {
			const patch = {
				storeName: cleanName,
				phone: cleanPhone,
				whatsappBusinessPhone: cleanPhone,
				address: cleanAddress,
				storeDescription: cleanDescription,
				websiteImage: draftWebsiteImage
			};
			updateSettings(patch);
			const mergedSettings = {
				...settings,
				...patch,
				updatedAt: Date.now()
			};
			const res = await publishProductsToWeb(publishedWebProductIds, {
				mode: "merge",
				settingsOverride: mergedSettings,
				profileOnly: true
			});
			setIsWebsiteDraftDirty(false);
			playSound("beep");
			showToast(res.cloudSynced ? isAr ? "تم حفظ التعديلات وتبدلوا في الموقع مباشرة!" : "Saved & updated live on your website!" : isAr ? "تم حفظ التعديلات وتحديث واجهة الموقع!" : "Website edits saved & updated!");
		} catch {
			showToast(isAr ? "تعذر حفظ تعديلات الموقع، عاود المحاولة" : "Failed to save website changes", false);
		} finally {
			setIsSavingWebsiteProfile(false);
		}
	};
	const handleCopyWebsiteLink = async () => {
		try {
			await navigator.clipboard.writeText(liveWebsiteUrl);
			setCopiedLink(true);
			setTimeout(() => setCopiedLink(false), 2e3);
			showToast(isAr ? `تنسخ رابط الموقع: ${liveWebsiteUrl}` : `Copied: ${liveWebsiteUrl}`);
		} catch {
			showToast(isAr ? "تعذر النسخ التلقائي" : "Copy failed", false);
		}
	};
	const publishedProductsList = (0, import_react.useMemo)(() => publishedWebProductIds.map((id) => productsById.get(id)).filter((p) => Boolean(p)), [publishedWebProductIds, productsById]);
	const slotPickerCandidates = (0, import_react.useMemo)(() => {
		const q = slotPickerQuery.trim().toLowerCase();
		if (!q) return products.slice(0, 30);
		return products.filter((p) => p.name.toLowerCase().includes(q) || p.nameEn && p.nameEn.toLowerCase().includes(q) || p.barcode && p.barcode.toLowerCase().includes(q) || p.sku && p.sku.toLowerCase().includes(q)).slice(0, 40);
	}, [products, slotPickerQuery]);
	const activePhotoToShow = activeProduct ? pendingPhoto || activeProduct.image || "" : "";
	const hasUnsavedPhoto = Boolean(activeProduct && pendingPhoto && pendingPhoto !== (activeProduct.image || ""));
	const parsedDraftPrice = parsePriceNumber(draftPrice);
	const hasUnsavedPrice = Boolean(activeProduct && parsedDraftPrice > 0 && parsedDraftPrice !== Number(activeProduct.price));
	const isActiveAlreadyPublished = Boolean(activeProduct && publishedIdSet.has(activeProduct.id));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 h-full overflow-y-auto bg-stone-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 pb-24 lg:pb-10",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
						className: "flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-stone-200 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
							className: "text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سكان و نشر" : "Scan & Publish" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs sm:text-sm text-stone-600 dark:text-slate-400 mt-1",
							children: isAr ? "قلّب على السلعة ولا سكانيها، زيد الصورة إذا كانت ناقصة، بدّل الثمن ونشرها فالموقع دابا." : "Search or scan items, add missing photos, adjust prices and publish live."
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-4 text-xs text-stone-600 dark:text-slate-400 px-3 py-2 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Globe, { className: "w-4 h-4 text-emerald-600 shrink-0" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فالموقع:" : "Live:" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
													className: "font-mono tabular-nums text-slate-900 dark:text-white text-sm",
													children: publishedProductsList.length
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-stone-300 dark:text-slate-700",
											children: "|"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-4 h-4 text-stone-500 shrink-0" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "البلايص:" : "Slots:" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
													className: "font-mono tabular-nums text-slate-900 dark:text-white text-sm",
													children: [
														filledBatchEntries.length,
														"/",
														slots.length
													]
												})
											]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => openExternalLinkSafely(liveWebsiteUrl),
									className: "px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-extrabold text-white flex items-center gap-1.5 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح الموقع المباشر" : "Open Live Site" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowWebsitePreview(true),
									className: "px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 hover:border-emerald-500 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "معاينة داخل التطبيق" : "Preview" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleCopyWebsiteLink,
									className: "px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 hover:border-stone-400 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 transition-colors",
									children: [copiedLink ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-4 h-4 text-stone-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedLink ? isAr ? "تنسخ الرابط" : "Copied" : isAr ? "نسخ رابط الموقع" : "Copy Link" })]
								})
							]
						})]
					}),
					feedbackBanner && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 transition-all ${feedbackBanner.ok ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200" : "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: feedbackBanner.text })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setFeedbackBanner(null),
							className: "p-1 opacity-70 hover:opacity-100",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-slate-800 flex items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5 min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Store, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تعديل الموقع" : "Edit Website" }), isWebsiteDraftDirty && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[11px] font-bold text-amber-600 dark:text-amber-400",
											children: ["· ", isAr ? "تعديلات مازال ما تحفظاتش" : "Unsaved changes"]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] sm:text-xs text-stone-500 dark:text-slate-400 truncate",
										children: isAr ? "بدّل صورة المحال والسمية والنمرة والعنوان والوصف وتبان مباشرة في الموقع." : "Customize your website store photo, name, phone, address, and description."
									})]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setIsEditWebsiteOpen((v) => !v),
								className: "px-3 py-1.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 hover:bg-stone-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 shrink-0 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isEditWebsiteOpen ? isAr ? "إخفاء" : "Hide" : isAr ? "فتح" : "Open" }), isEditWebsiteOpen ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "w-4 h-4" })]
							})]
						}), isEditWebsiteOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 sm:p-5 space-y-5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 md:grid-cols-12 gap-5 items-start",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "md:col-span-4 space-y-2.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-extrabold text-slate-700 dark:text-slate-300",
											children: isAr ? "1. صورة الموقع" : "1. Website Photo"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative aspect-[4/3] w-full rounded-2xl border border-stone-200 dark:border-slate-700 bg-stone-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center",
											children: [draftWebsiteImage ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
												src: draftWebsiteImage,
												alt: draftStoreName || (isAr ? "صورة المحال" : "Store Photo"),
												referrerPolicy: "no-referrer",
												className: "w-full h-full object-cover"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-col items-center justify-center gap-2 text-center p-4 text-stone-500 dark:text-slate-400",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Store, { className: "w-8 h-8 text-emerald-600/80" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-bold",
													children: isAr ? "ما كايناش صورة للموقع دابا" : "No website photo yet"
												})]
											}), isCompressingWebsiteImage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "absolute inset-0 bg-slate-950/60 flex items-center justify-center gap-2 text-white text-xs font-bold",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جاري تجهيز الصورة..." : "Processing..." })]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												htmlFor: "edit-website-photo-input",
												onClick: (e) => {
													if (isNativeCameraPluginAvailable()) {
														e.preventDefault();
														handlePickWebsitePhotoNative();
													}
												},
												className: "flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-4 h-4 shrink-0" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "بدل الصورة" : "Change Photo" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														id: "edit-website-photo-input",
														type: "file",
														accept: "image/*",
														onChange: (e) => void handleWebsitePhotoUpload(e),
														className: "sr-only"
													})
												]
											}), draftWebsiteImage && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => {
													setDraftWebsiteImage("");
													setIsWebsiteDraftDirty(true);
													playSound("click");
												},
												title: isAr ? "مسح الصورة" : "Remove photo",
												"aria-label": isAr ? "مسح الصورة" : "Remove photo",
												className: "p-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-stone-500 hover:text-rose-600 transition-colors",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
											})]
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "md:col-span-8 space-y-3.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												htmlFor: "website-store-name-input",
												className: "block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5",
												children: isAr ? "2. اسم المحال" : "2. Store Name"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "relative",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Store, { className: "w-4 h-4 text-stone-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													id: "website-store-name-input",
													type: "text",
													maxLength: 140,
													value: draftStoreName,
													onChange: (e) => {
														setDraftStoreName(e.target.value);
														setIsWebsiteDraftDirty(true);
													},
													placeholder: isAr ? "مثال: محال البركة" : "Store name...",
													className: "w-full ps-9 pe-3 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600"
												})]
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												htmlFor: "website-store-phone-input",
												className: "block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5",
												children: isAr ? "3. رقم الهاتف" : "3. Phone Number"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "relative",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-4 h-4 text-stone-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													id: "website-store-phone-input",
													type: "tel",
													dir: "ltr",
													maxLength: 40,
													value: draftStorePhone,
													onChange: (e) => {
														setDraftStorePhone(e.target.value);
														setIsWebsiteDraftDirty(true);
													},
													placeholder: "06XXXXXXXX",
													className: "w-full ps-9 pe-3 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm font-mono font-bold text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600"
												})]
											})] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											htmlFor: "website-store-address-input",
											className: "block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5",
											children: isAr ? "4. العنوان ديال المحال" : "4. Store Address"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, { className: "w-4 h-4 text-stone-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												id: "website-store-address-input",
												type: "text",
												maxLength: 220,
												value: draftStoreAddress,
												onChange: (e) => {
													setDraftStoreAddress(e.target.value);
													setIsWebsiteDraftDirty(true);
												},
												placeholder: isAr ? "الحي، الشارع، المدينة..." : "Store address...",
												className: "w-full ps-9 pe-3 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600"
											})]
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between mb-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												htmlFor: "website-store-desc-input",
												className: "text-xs font-extrabold text-slate-700 dark:text-slate-300",
												children: isAr ? "5. وصف قصير للمحال" : "5. Short Store Description"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] font-mono tabular-nums text-stone-400",
												children: [draftStoreDescription.length, "/300"]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
											id: "website-store-desc-input",
											rows: 2,
											maxLength: 300,
											value: draftStoreDescription,
											onChange: (e) => {
												setDraftStoreDescription(e.target.value);
												setIsWebsiteDraftDirty(true);
											},
											placeholder: isAr ? "مثال: مواد غذائية طرية يومياً بأحسن الأثمنة مع التوصيل للدار..." : "Short description about your shop...",
											className: "w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600 resize-none"
										})] })
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleSaveWebsiteEdits(),
								disabled: isSavingWebsiteProfile,
								className: "w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-base sm:text-lg font-black flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer disabled:opacity-60",
								children: [isSavingWebsiteProfile ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-5 h-5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-5 h-5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSavingWebsiteProfile ? isAr ? "جاري حفظ التعديلات..." : "Saving..." : isAr ? "حفظ التعديلات" : "Save Changes" })]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "relative z-20 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col sm:flex-row items-stretch sm:items-center gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-5 h-5 text-stone-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										ref: searchInputRef,
										type: "text",
										value: searchQuery,
										onFocus: () => setShowSearchDropdown(true),
										onChange: (e) => {
											setSearchQuery(e.target.value);
											setShowSearchDropdown(true);
										},
										onKeyDown: (e) => {
											if (e.key === "Enter" && searchResults.length > 0) {
												e.preventDefault();
												selectSpotlightProduct(searchResults[0], { alsoAddToBatch: false });
											}
										},
										placeholder: isAr ? "قلّب بسمية السلعة أو الكود بار (مثال: أتاي، حليب، زيت...)" : "Search product by name, barcode, or SKU...",
										className: "w-full ps-11 pe-10 py-3 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition-colors"
									}),
									searchQuery && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => {
											setSearchQuery("");
											setShowSearchDropdown(true);
											searchInputRef.current?.focus();
										},
										"aria-label": isAr ? "مسح البحث" : "Clear search",
										className: "absolute end-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-stone-400 hover:text-slate-700 dark:hover:text-white",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									setBarcodeScanTarget("spotlight");
									setShowBarcodeModal(true);
								},
								className: "px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center gap-2.5 shrink-0 transition-colors cursor-pointer",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-5 h-5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سكانير الكود بار" : "Scan Barcode" })]
							})]
						}), showSearchDropdown && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "fixed inset-0 z-10",
							onClick: () => setShowSearchDropdown(false)
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "relative z-20 mt-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg max-h-72 overflow-y-auto divide-y divide-stone-100 dark:divide-slate-800",
							children: searchResults.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-6 text-center text-xs text-stone-500",
								children: isAr ? "ما لقايناش سلعة بهاد السمية" : "No matching product found"
							}) : searchResults.map((prod) => {
								const isPublished = publishedIdSet.has(prod.id);
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => selectSpotlightProduct(prod, { alsoAddToBatch: false }),
									className: "w-full px-3.5 py-2.5 text-start hover:bg-stone-50 dark:hover:bg-slate-800/70 flex items-center justify-between gap-3 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-3 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-11 h-11 rounded-lg bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center",
											children: prod.image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
												src: prod.image,
												alt: prod.name,
												referrerPolicy: "no-referrer",
												className: "w-full h-full object-cover"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-5 h-5 text-stone-400" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-sm font-bold text-slate-900 dark:text-white truncate",
												children: prod.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-stone-500 dark:text-slate-400 truncate",
												children: [
													categoriesById.get(prod.categoryId) || (isAr ? "عام" : "General"),
													" · ",
													prod.image ? isAr ? "عندها صورة" : "Has photo" : isAr ? "بلا صورة" : "No photo",
													isPublished ? ` · ${isAr ? "منشورة" : "Live"}` : ""
												]
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-end shrink-0",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-sm font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400",
											children: [
												Number(prod.price || 0).toFixed(2),
												" ",
												currencySymbol
											]
										})
									})]
								}, prod.id);
							})
						})] })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
						className: "bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs",
						children: !activeProduct ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 sm:p-8 flex flex-col items-center text-center gap-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-14 h-14 rounded-2xl bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 flex items-center justify-center text-emerald-600",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-7 h-7" })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "max-w-md space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "text-base sm:text-lg font-black text-slate-900 dark:text-white",
										children: isAr ? "اختار سلعة باش تشوفها وتنشرها" : "Search or scan a product to begin"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs sm:text-sm text-stone-500 dark:text-slate-400",
										children: isAr ? "اكتب سمية السلعة لفوق ولا ضغط على \"سكانير الكود بار\" — ولا اختار وحدة من السلع اللي محتاجين صورة:" : "Search above, scan a barcode, or pick a quick suggestion below."
									})]
								}),
								(missingPhotoSuggestions.length > 0 || products.length > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-full max-w-4xl pt-2",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-start",
										children: (missingPhotoSuggestions.length > 0 ? missingPhotoSuggestions : products.slice(0, 6)).map((prod) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => selectSpotlightProduct(prod),
											className: "p-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 hover:border-emerald-500 transition-colors flex flex-col gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "aspect-square rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 overflow-hidden flex items-center justify-center",
												children: prod.image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
													src: prod.image,
													alt: prod.name,
													referrerPolicy: "no-referrer",
													className: "w-full h-full object-cover"
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "w-5 h-5 text-stone-400" })
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xs font-bold text-slate-900 dark:text-white truncate",
													children: prod.name
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[11px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 mt-0.5",
													children: [
														Number(prod.price || 0).toFixed(2),
														" ",
														currencySymbol
													]
												})]
											})]
										}, prod.id))
									})
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "md:col-span-5 space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "aspect-square max-h-72 w-full mx-auto rounded-2xl bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 overflow-hidden relative flex items-center justify-center",
										children: [activePhotoToShow ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: activePhotoToShow,
											alt: activeProduct.name,
											referrerPolicy: "no-referrer",
											className: "w-full h-full object-cover"
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: catalog_empty_shelf_1796573053200_default,
											alt: activeProduct.name,
											className: "w-full h-full object-cover opacity-40"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-stone-900/35",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "w-12 h-12 rounded-xl bg-white/95 dark:bg-slate-900/95 flex items-center justify-center text-stone-700 dark:text-slate-200 mb-2 shadow-sm",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-6 h-6" })
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-bold text-white drop-shadow-sm",
												children: isAr ? "هاد السلعة ما عندهاش صورة دابا" : "No photo yet for this item"
											})]
										})] }), isCompressingPhoto && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "absolute inset-0 bg-slate-950/60 flex items-center justify-center text-white text-xs font-bold gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جاري تجهيز الصورة..." : "Processing..." })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											htmlFor: "scan-publish-spotlight-gallery",
											onClick: (e) => {
												if (isNativeCameraPluginAvailable()) {
													e.preventDefault();
													handlePickSpotlightPhotoNative();
												}
											},
											className: "py-2.5 px-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 hover:bg-stone-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer transition-colors",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-4 h-4 text-emerald-600 shrink-0" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صورة من الهاتف" : "Phone Gallery" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													id: "scan-publish-spotlight-gallery",
													type: "file",
													accept: "image/*",
													onChange: handleSpotlightFileUpload,
													className: "sr-only"
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setCameraTarget("spotlight"),
											className: "py-2.5 px-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 hover:bg-stone-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-4 h-4 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصوير بالكاميرا" : "Take Photo" })]
										})]
									}),
									hasUnsavedPhoto && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleSaveSpotlightPhotoOnly,
										disabled: isSavingPhoto,
										className: "w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors",
										children: [isSavingPhoto ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ الصورة باش تبقى في التطبيق" : "Save Photo to App" })]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "md:col-span-7 flex flex-col justify-between gap-5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-start justify-between gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
												className: "text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-snug",
												children: activeProduct.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setSelectedProductId(null),
												className: "p-1.5 rounded-lg text-stone-400 hover:text-slate-700 dark:hover:text-white shrink-0",
												title: isAr ? "إغلاق البطاقة" : "Close",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-xs sm:text-sm text-stone-500 dark:text-slate-400",
											children: [
												categoriesById.get(activeProduct.categoryId) || (isAr ? "عام" : "General"),
												" · ",
												formatUnitArabic(activeProduct.unitType),
												" · ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono tabular-nums",
													children: [
														isAr ? "المخزون:" : "Stock:",
														" ",
														Number(activeProduct.stock || 0)
													]
												}),
												activeProduct.barcode ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono tabular-nums",
													children: [" · ", activeProduct.barcode]
												}) : null,
												isActiveAlreadyPublished ? ` · ${isAr ? "منشورة حالياً في الموقع" : "Live on website"}` : ""
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-xl bg-stone-50 dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 space-y-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												htmlFor: "spotlight-price-input",
												className: "text-xs font-extrabold text-slate-700 dark:text-slate-300",
												children: isAr ? `ثمن البيع قبل النشر (${currencySymbol}):` : `Selling Price (${currencySymbol}):`
											}), hasUnsavedPrice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] font-mono tabular-nums text-stone-400 line-through",
												children: [
													Number(activeProduct.price || 0).toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												id: "spotlight-price-input",
												type: "number",
												step: "0.01",
												min: "0",
												dir: "ltr",
												value: draftPrice,
												onChange: (e) => setDraftPrice(e.target.value),
												className: "flex-1 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-600 text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-600"
											}), hasUnsavedPrice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: handleSaveSpotlightPriceOnly,
												className: "px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-600 hover:border-emerald-600 text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 shrink-0 transition-colors",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ الثمن" : "Save Price" })]
											})]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: handlePublishSpotlightNow,
											disabled: isPublishingSingle,
											className: "w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-base sm:text-lg font-black flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer disabled:opacity-60",
											children: [isPublishingSingle ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-5 h-5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rocket, { className: "w-5 h-5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isActiveAlreadyPublished ? isAr ? "تحديث ونشر في الموقع دابا" : "Update & Publish Now" : isAr ? "نشر" : "Publish Now" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex flex-wrap items-center justify-between gap-2",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => {
													const cleanPrice = parsePriceNumber(draftPrice);
													if (cleanPrice > 0 && cleanPrice !== Number(activeProduct.price)) updateProduct(activeProduct.id, { price: cleanPrice });
													if (pendingPhoto && pendingPhoto !== (activeProduct.image || "")) updateProduct(activeProduct.id, { image: pendingPhoto });
													assignProductToSlot({
														...activeProduct,
														price: cleanPrice > 0 ? cleanPrice : activeProduct.price
													});
													playSound("click");
													showToast(isAr ? `تزادت "${activeProduct.name}" للائحة النشر الجماعي` : `Added "${activeProduct.name}" to batch list`);
												},
												className: "flex-1 py-2.5 px-4 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "زيدها فبلاصة للنشر الجماعي (30+)" : "Add to Batch Queue" })]
											})
										})]
									})
								]
							})]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-base sm:text-lg font-black text-slate-900 dark:text-white",
									children: isAr ? `نشر ${slots.length} سلعة دقة وحدة` : `Batch Publish (${slots.length} Slots)`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-stone-500 dark:text-slate-400 mt-0.5",
									children: isAr ? `عامرة دابا ${filledBatchEntries.length} من أصل ${slots.length} بلاصة — تقدر تبدل الثمن ولا الصورة فكل بلاصة قبل ما تنشر.` : `${filledBatchEntries.length} of ${slots.length} slots filled. Edit price or photo inline before publishing all.`
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setAutoFillOnScan((prev) => !prev),
											className: `px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${autoFillOnScan ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300" : "bg-stone-50 dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-stone-600 dark:text-slate-300"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: autoFillOnScan ? isAr ? "المسح كيعمر البلايص تلقائياً" : "Auto-fill on scan: ON" : isAr ? "المسح للمعاينة فقط" : "Auto-fill on scan: OFF" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: handleAutoFillSlots,
											className: "px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-stone-50 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تعمير سريع من المخزون" : "Quick Fill" })]
										}),
										filledBatchEntries.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: handleClearBatchSlots,
											className: "px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:text-rose-600 text-xs font-bold text-stone-600 dark:text-slate-300 transition-colors",
											children: isAr ? "تفريغ البلايص" : "Clear"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: handlePublishBatchNow,
											disabled: isPublishingBatch || filledBatchEntries.length === 0,
											className: "px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black flex items-center gap-2 transition-colors disabled:opacity-45 cursor-pointer",
											children: [isPublishingBatch ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rocket, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `نشر (${filledBatchEntries.length}) دقة وحدة` : `Publish All (${filledBatchEntries.length})` })]
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3",
								children: slots.map((slot, slotIdx) => {
									const prod = slot.productId ? productsById.get(slot.productId) || null : null;
									const slotNumLabel = String(slotIdx + 1).padStart(2, "0");
									const inputId = `slot-upload-${slot.slotKey}`;
									if (!prod) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-dashed border-stone-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 p-3 flex flex-col justify-between min-h-[210px] hover:border-emerald-500/70 transition-colors",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-[11px] font-mono tabular-nums text-stone-400",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["#", slotNumLabel] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => {
													setBarcodeScanTarget(slotIdx);
													setShowBarcodeModal(true);
												},
												title: isAr ? "سكاني كود بار لهاد البلاصة" : "Scan into slot",
												className: "p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-slate-800 text-stone-500 hover:text-emerald-600",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-3.5 h-3.5" })
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setSlotPickerQuery("");
												setActiveSlotPickerIndex(slotIdx);
											},
											className: "flex-1 flex flex-col items-center justify-center gap-2 text-center py-4 group cursor-pointer",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "w-10 h-10 rounded-xl bg-stone-100 dark:bg-slate-800 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 border border-stone-200 dark:border-slate-700 flex items-center justify-center text-stone-500 group-hover:text-emerald-600 transition-colors",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-5 h-5" })
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-bold text-stone-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white",
												children: isAr ? "اختار سلعة" : "Pick product"
											})]
										})]
									}, slot.slotKey);
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between shadow-2xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "aspect-[4/3] bg-stone-100 dark:bg-slate-800 relative overflow-hidden flex items-center justify-center",
											children: [
												prod.image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
													src: prod.image,
													alt: prod.name,
													referrerPolicy: "no-referrer",
													loading: "lazy",
													className: "w-full h-full object-cover"
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "w-full h-full flex flex-col items-center justify-center gap-1.5 p-2 text-center bg-stone-100 dark:bg-slate-800",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "w-6 h-6 text-stone-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
															htmlFor: inputId,
															onClick: (e) => {
																if (isNativeCameraPluginAvailable()) {
																	e.preventDefault();
																	handlePickSlotPhotoNative(slotIdx, prod.id);
																}
															},
															className: "px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer hover:border-emerald-500",
															children: [isAr ? "من الهاتف" : "Gallery", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																id: inputId,
																type: "file",
																accept: "image/*",
																onChange: (e) => void handleSlotFileUpload(slotIdx, prod.id, e),
																className: "sr-only"
															})]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => setCameraTarget({ slotIndex: slotIdx }),
															className: "p-1 rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-emerald-600 hover:border-emerald-500",
															title: isAr ? "تصوير" : "Camera",
															children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-3.5 h-3.5" })
														})]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-mono tabular-nums font-bold",
													children: ["#", slotNumLabel]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setSlots((prev) => prev.map((s, i) => i === slotIdx ? {
														...s,
														productId: null,
														priceDraft: ""
													} : s)),
													"aria-label": isAr ? "إزالة من البلاصة" : "Clear slot",
													className: "absolute top-1.5 end-1.5 w-6 h-6 rounded-md bg-white/90 dark:bg-slate-900/90 text-stone-500 hover:text-rose-600 flex items-center justify-center shadow-xs",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => selectSpotlightProduct(prod),
												className: "w-full text-start text-xs font-extrabold text-slate-900 dark:text-white line-clamp-2 hover:text-emerald-600 transition-colors",
												children: prod.name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													step: "0.01",
													min: "0",
													dir: "ltr",
													value: slot.priceDraft,
													onChange: (e) => {
														const val = e.target.value;
														setSlots((prev) => prev.map((s, i) => i === slotIdx ? {
															...s,
															priceDraft: val
														} : s));
													},
													className: "w-full px-2 py-1 rounded-lg bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-mono font-black tabular-nums text-emerald-700 dark:text-emerald-400 focus:outline-hidden focus:border-emerald-600"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[10px] font-bold text-stone-500 shrink-0",
													children: currencySymbol
												})]
											})]
										})]
									}, slot.slotKey);
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => handleAddMoreSlots(1),
											className: "px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 hover:border-emerald-600 text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center justify-center gap-2 transition-colors cursor-pointer",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "زيد بلاصة" : "Add Slot" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => handleAddMoreSlots(5),
											className: "px-3.5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 hover:border-stone-400 text-xs font-bold text-stone-700 dark:text-slate-300 transition-colors cursor-pointer",
											children: isAr ? "+5 بلايص" : "+5 Slots"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => handleAddMoreSlots(10),
											className: "px-3.5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 hover:border-stone-400 text-xs font-bold text-stone-700 dark:text-slate-300 transition-colors cursor-pointer",
											children: isAr ? "+10 بلايص" : "+10 Slots"
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handlePublishBatchNow,
									disabled: isPublishingBatch || filledBatchEntries.length === 0,
									className: "px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-45 cursor-pointer",
									children: [isPublishingBatch ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rocket, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `نشر ${filledBatchEntries.length} سلعة في الموقع دابا` : `Publish ${filledBatchEntries.length} Products Live` })]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-stone-100 dark:border-slate-800 pb-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
								className: "text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Globe, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `السلع المنشورة حالياً في الموقع (${publishedProductsList.length})` : `Currently Published on Website (${publishedProductsList.length})` })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-stone-500 dark:text-slate-400 mt-0.5",
								children: isAr ? "أي تبديل في الثمن أو مسح سلعة من التطبيق كيتحدث تلقائياً في الموقع فنفس اللحظة." : "Price changes and deletions in the app update the live website automatically."
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2 self-start sm:self-auto",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => openExternalLinkSafely(liveWebsiteUrl),
									className: "px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-extrabold text-white flex items-center gap-1.5 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										dir: "ltr",
										children: "kadi-pos-website-v2.vercel.app"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowWebsitePreview(true),
									className: "px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "معاينة هنا" : "Preview" })]
								})]
							})]
						}), publishedProductsList.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "py-8 text-center text-xs text-stone-500 dark:text-slate-400",
							children: isAr ? "مازال ما نشرت حتى سلعة من هنا — سكاني أو اختار سلعة لفوق وضغط على \"نشر\"." : "No products published yet. Select an item above and click Publish."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5",
							children: publishedProductsList.map((prod) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 flex items-center justify-between gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => selectSpotlightProduct(prod),
									className: "flex items-center gap-2.5 min-w-0 flex-1 text-start",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-11 h-11 rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center",
										children: prod.image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: prod.image,
											alt: prod.name,
											referrerPolicy: "no-referrer",
											className: "w-full h-full object-cover"
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-4 h-4 text-stone-400" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-extrabold text-slate-900 dark:text-white truncate",
											children: prod.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xs font-mono font-black tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5",
											children: [
												Number(prod.price || 0).toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void unpublishProductFromWeb(prod.id),
									title: isAr ? "سحب من الموقع" : "Remove from website",
									className: "p-2 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
								})]
							}, prod.id))
						})]
					})
				]
			}),
			activeSlotPickerIndex !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4",
				onClick: () => setActiveSlotPickerIndex(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm font-black text-slate-900 dark:text-white",
								children: isAr ? `اختيار سلعة للبلاصة #${activeSlotPickerIndex + 1}` : `Pick product for Slot #${activeSlotPickerIndex + 1}`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setActiveSlotPickerIndex(null),
								className: "p-1.5 rounded-lg text-stone-400 hover:text-slate-700 dark:hover:text-white",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 border-b border-stone-100 dark:border-slate-800 flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-stone-400 absolute start-3 top-1/2 -translate-y-1/2" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									autoFocus: true,
									value: slotPickerQuery,
									onChange: (e) => setSlotPickerQuery(e.target.value),
									placeholder: isAr ? "ابحث بالاسم أو الباركود..." : "Search product...",
									className: "w-full ps-9 pe-3 py-2 rounded-xl bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold focus:outline-hidden focus:border-emerald-600"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									const idx = activeSlotPickerIndex;
									setActiveSlotPickerIndex(null);
									setBarcodeScanTarget(idx);
									setShowBarcodeModal(true);
								},
								className: "px-3 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سكان" : "Scan" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex-1 overflow-y-auto divide-y divide-stone-100 dark:divide-slate-800",
							children: slotPickerCandidates.map((prod) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									assignProductToSlot(prod, activeSlotPickerIndex);
									setActiveSlotPickerIndex(null);
									playSound("click");
								},
								className: "w-full p-3 text-start hover:bg-stone-50 dark:hover:bg-slate-800/70 flex items-center justify-between gap-3 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-10 h-10 rounded-lg bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center",
										children: prod.image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: prod.image,
											alt: prod.name,
											referrerPolicy: "no-referrer",
											className: "w-full h-full object-cover"
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-4 h-4 text-stone-400" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-extrabold text-slate-900 dark:text-white truncate",
											children: prod.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-stone-500",
											children: prod.image ? isAr ? "مصوّرة" : "Has photo" : isAr ? "بلا صورة" : "No photo"
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs font-mono font-black tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0",
									children: [
										Number(prod.price || 0).toFixed(2),
										" ",
										currencySymbol
									]
								})]
							}, prod.id))
						})
					]
				})
			}),
			showBarcodeModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BarcodeScannerModal, {
				mode: "field",
				allowContinuous: barcodeScanTarget === "spotlight" && autoFillOnScan,
				defaultContinuous: false,
				title: isAr ? "سكان الكود بار للنشر في الموقع" : "Scan Barcode to Publish",
				onClose: () => setShowBarcodeModal(false),
				onScanned: (code) => handleBarcodeLookup(code, barcodeScanTarget)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProductCameraModal, {
				isOpen: cameraTarget !== null,
				isAr,
				title: isAr ? "تصوير السلعة للنشر في الموقع" : "Capture Product Photo",
				onClose: () => setCameraTarget(null),
				onCapture: (dataUrl) => {
					if (cameraTarget === "spotlight") {
						setPendingPhoto(dataUrl);
						playSound("beep");
					} else if (cameraTarget && typeof cameraTarget === "object") {
						const slotItem = slots[cameraTarget.slotIndex];
						if (slotItem?.productId) {
							updateProduct(slotItem.productId, { image: dataUrl });
							if (selectedProductId === slotItem.productId) setPendingPhoto(dataUrl);
							playSound("beep");
							showToast(isAr ? "تحفظات الصورة فالتطبيق بنجاح" : "Photo saved to app");
						}
					}
					setCameraTarget(null);
				}
			}),
			showWebsitePreview && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 bg-slate-950/80 overflow-y-auto",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PublicCatalogView, {
					isPreview: true,
					onClosePreview: () => setShowWebsitePreview(false)
				})
			})
		]
	});
};
export { ScanPublishView };
