import { o as __toESM, r as __exportAll } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { n as usePos, on as playSound } from "./PosContext-D12rrcE0.js";
import { t as getT } from "./translations-jEJC4bAN.js";
import { a as inspectTrackCapabilities, c as openHighResCameraStream, d as triggerTrackSingleShotFocus, i as decodeBarcodeFromImageFile, l as sampleVideoAmbientLuminance, n as applyTrackTorchConstraint, o as isTwoDimensionalFormat, r as attachStreamAndPlayVideo, s as listAvailableVideoCameras, t as applyHardwareZoomConstraint, u as startFastBarcodeLoop } from "./fastBarcodeEngine-C2SjcyEM.js";
import { $ as RefreshCw, Bt as Layers, Jn as Check, Jt as ImagePlus, Wn as CircleAlert, Zn as Camera, cn as Focus, fr as Barcode, ln as Flashlight, n as Zap, nt as QrCode, q as ScanLine, r as X, t as ZoomIn } from "./vendor-ui-cArkjv07.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/utils/scaleBarcode.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var DEFAULT_SCALE_BARCODE_CONFIG = {
	enabled: true,
	weightPrefixes: [
		"20",
		"21",
		"25",
		"26"
	],
	pricePrefixes: [
		"22",
		"23",
		"24",
		"27",
		"28",
		"29"
	]
};
function normalizeScaleBarcodeConfig(cfg) {
	if (!cfg) return DEFAULT_SCALE_BARCODE_CONFIG;
	return {
		enabled: cfg.enabled ?? true,
		weightPrefixes: Array.isArray(cfg.weightPrefixes) && cfg.weightPrefixes.length > 0 ? cfg.weightPrefixes.map((p) => p.trim()).filter(Boolean) : DEFAULT_SCALE_BARCODE_CONFIG.weightPrefixes,
		pricePrefixes: Array.isArray(cfg.pricePrefixes) && cfg.pricePrefixes.length > 0 ? cfg.pricePrefixes.map((p) => p.trim()).filter(Boolean) : DEFAULT_SCALE_BARCODE_CONFIG.pricePrefixes
	};
}
function isScaleBarcodeCandidate(code, cfg) {
	const config = normalizeScaleBarcodeConfig(cfg);
	if (!config.enabled) return null;
	const clean = code.trim();
	if (!/^\d{13}$/.test(clean)) return null;
	const prefix = clean.slice(0, 2);
	const isWeight = config.weightPrefixes.includes(prefix);
	const isPrice = config.pricePrefixes.includes(prefix);
	if (!isWeight && !isPrice) return null;
	const plu = clean.slice(2, 7);
	const pluNormalized = String(parseInt(plu, 10));
	const valueDigits = parseInt(clean.slice(7, 12), 10);
	if (!Number.isFinite(valueDigits)) return null;
	return {
		prefix,
		mode: isWeight ? "weight" : "price",
		plu,
		pluNormalized,
		valueDigits
	};
}
function matchProductByScalePlu(products, plu, pluNormalized, prefix) {
	const pluLower = plu.toLowerCase();
	const normLower = pluNormalized.toLowerCase();
	const fullPrefixPlu = prefix ? `${prefix}${plu}` : "";
	const byPlu = products.find((p) => {
		const sp = (p.scalePlu || "").trim();
		if (!sp) return false;
		const spNorm = /^\d+$/.test(sp) ? String(parseInt(sp, 10)) : sp.toLowerCase();
		return sp === plu || spNorm === normLower || sp.toLowerCase() === pluLower;
	});
	if (byPlu) return byPlu;
	const byBarcode = products.find((p) => {
		const b = (p.barcode || "").trim();
		if (!b) return false;
		const bNorm = /^\d+$/.test(b) ? String(parseInt(b, 10)) : b;
		return b === plu || bNorm === pluNormalized || fullPrefixPlu && b.startsWith(fullPrefixPlu);
	});
	if (byBarcode) return byBarcode;
	return products.find((p) => {
		const s = (p.sku || "").trim().toLowerCase();
		return s === pluLower || s === normLower;
	}) || null;
}
function parseScaleBarcode(code, products, cfg) {
	const candidate = isScaleBarcodeCandidate(code, cfg);
	if (!candidate) return null;
	const clean = code.trim();
	const product = matchProductByScalePlu(products, candidate.plu, candidate.pluNormalized, candidate.prefix);
	let weightKg = 0;
	let embeddedPrice = 0;
	let quantity = 0;
	if (product?.unitType === "gram") {
		if (candidate.mode === "weight") {
			const grams = Math.max(1, candidate.valueDigits);
			weightKg = Number((grams / 1e3).toFixed(3));
			quantity = grams;
			embeddedPrice = Number((grams * product.price).toFixed(2));
		} else {
			embeddedPrice = Number((candidate.valueDigits / 100).toFixed(2));
			quantity = product.price > 0 ? Math.max(1, Math.round(embeddedPrice / product.price)) : 1;
			weightKg = Number((quantity / 1e3).toFixed(3));
		}
	} else if (candidate.mode === "weight") {
		weightKg = Number((candidate.valueDigits / 1e3).toFixed(3));
		embeddedPrice = product ? Number((weightKg * product.price).toFixed(2)) : 0;
		quantity = Math.max(.001, weightKg);
	} else {
		embeddedPrice = Number((candidate.valueDigits / 100).toFixed(2));
		weightKg = product && product.price > 0 ? Number((embeddedPrice / product.price).toFixed(3)) : 1;
		quantity = Math.max(.001, weightKg);
	}
	return {
		rawCode: clean,
		prefix: candidate.prefix,
		plu: candidate.plu,
		pluNormalized: candidate.pluNormalized,
		mode: candidate.mode,
		valueDigits: candidate.valueDigits,
		weightKg,
		embeddedPrice,
		quantity,
		product
	};
}
// src/components/pos/BarcodeScannerModal.tsx
var BarcodeScannerModal_exports = /* @__PURE__ */ __exportAll({ BarcodeScannerModal: () => BarcodeScannerModal });
var import_jsx_runtime = require_jsx_runtime();
var DARK_LUMINANCE_THRESHOLD = 68;
function resolveScannedPayload(rawText) {
	const trimmed = rawText.trim();
	if (!trimmed) return "";
	if (trimmed.startsWith("{") && trimmed.endsWith("}")) try {
		const parsed = JSON.parse(trimmed);
		const candidate = parsed.barcode ?? parsed.sku ?? parsed.code ?? parsed.id;
		if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
		if (typeof candidate === "number") return String(candidate);
	} catch {}
	if (/^https?:\/\//i.test(trimmed)) try {
		const url = new URL(trimmed);
		const paramCode = url.searchParams.get("barcode") || url.searchParams.get("sku") || url.searchParams.get("code") || url.searchParams.get("product");
		if (paramCode && paramCode.trim()) return paramCode.trim();
	} catch {}
	return trimmed;
}
var BarcodeScannerModal = ({ onClose, onScanned, mode = "pos", title, defaultScanFormat = "all", allowContinuous = false, defaultContinuous = false }) => {
	const { products, language, settings } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const [scanFormatMode, setScanFormatMode] = (0, import_react.useState)(defaultScanFormat);
	const [manualCode, setManualCode] = (0, import_react.useState)("");
	const [cameraActive, setCameraActive] = (0, import_react.useState)(false);
	const [cameraError, setCameraError] = (0, import_react.useState)(null);
	const [continuousMode, setContinuousMode] = (0, import_react.useState)(Boolean(defaultContinuous));
	const [sessionHistory, setSessionHistory] = (0, import_react.useState)([]);
	const [lastScannedBanner, setLastScannedBanner] = (0, import_react.useState)(null);
	const [devices, setDevices] = (0, import_react.useState)([]);
	const [selectedDeviceId, setSelectedDeviceId] = (0, import_react.useState)(void 0);
	const [torchSupported, setTorchSupported] = (0, import_react.useState)(false);
	const [torchOn, setTorchOn] = (0, import_react.useState)(false);
	const [autoTorchActivated, setAutoTorchActivated] = (0, import_react.useState)(false);
	const [macroZoom, setMacroZoom] = (0, import_react.useState)(1);
	const [hardwareCaps, setHardwareCaps] = (0, import_react.useState)({
		torch: false,
		zoomMin: 1,
		zoomMax: 1,
		zoomStep: .1,
		supportsZoom: false,
		supportsContinuousFocus: false
	});
	const [cameraRetryNonce, setCameraRetryNonce] = (0, import_react.useState)(0);
	const [focusReticle, setFocusReticle] = (0, import_react.useState)(null);
	const [imageScanMsg, setImageScanMsg] = (0, import_react.useState)(null);
	const videoRef = (0, import_react.useRef)(null);
	const streamRef = (0, import_react.useRef)(null);
	const stopFastLoopRef = (0, import_react.useRef)(null);
	const macroZoomRef = (0, import_react.useRef)(1);
	const imageInputRef = (0, import_react.useRef)(null);
	const luminanceCanvasRef = (0, import_react.useRef)(null);
	const userToggledTorchRef = (0, import_react.useRef)(false);
	const autoTorchTimerRef = (0, import_react.useRef)(null);
	const lastScanRef = (0, import_react.useRef)({
		code: "",
		time: 0
	});
	const isClosingRef = (0, import_react.useRef)(false);
	(0, import_react.useEffect)(() => {
		macroZoomRef.current = macroZoom;
	}, [macroZoom]);
	const productLookupMap = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		for (let i = 0; i < products.length; i++) {
			const p = products[i];
			if (p.barcode) {
				const b = p.barcode.trim();
				if (b && !map.has(b)) map.set(b, p);
			}
			if (p.sku) {
				const s = p.sku.trim().toLowerCase();
				if (s && !map.has(s)) map.set(s, p);
			}
			if (p.id && !map.has(p.id)) map.set(p.id, p);
		}
		return map;
	}, [products]);
	const applyHardwareTorch = (0, import_react.useCallback)(async (enabled) => {
		const activeTrack = streamRef.current?.getVideoTracks?.()[0];
		return applyTrackTorchConstraint(activeTrack, enabled);
	}, []);
	const stopScanner = (0, import_react.useCallback)(() => {
		if (autoTorchTimerRef.current !== null) {
			window.clearTimeout(autoTorchTimerRef.current);
			autoTorchTimerRef.current = null;
		}
		try {
			stopFastLoopRef.current?.();
		} catch {}
		stopFastLoopRef.current = null;
		if (streamRef.current) {
			streamRef.current.getTracks().forEach((track) => {
				try {
					track.stop();
				} catch {}
			});
			streamRef.current = null;
		}
		if (videoRef.current) videoRef.current.srcObject = null;
		setCameraActive(false);
		setTorchOn(false);
		setTorchSupported(false);
		setAutoTorchActivated(false);
	}, []);
	const handleDetectedCode = (0, import_react.useCallback)((rawCode, format) => {
		const literal = rawCode.trim();
		if (!literal || isClosingRef.current) return;
		const directMatch = productLookupMap.get(literal) || productLookupMap.get(literal.toLowerCase());
		const code = directMatch ? literal : resolveScannedPayload(literal);
		if (!code) return;
		const now = Date.now();
		const cooldownMs = continuousMode ? 650 : 850;
		if (lastScanRef.current.code === code && now - lastScanRef.current.time < cooldownMs) return;
		lastScanRef.current = {
			code,
			time: now
		};
		const matched = directMatch || productLookupMap.get(code) || productLookupMap.get(code.toLowerCase());
		const scaleParsed = !matched ? parseScaleBarcode(code, products, settings.scaleBarcodeConfig) : null;
		const effectiveMatched = matched || scaleParsed?.product || null;
		const isQr = isTwoDimensionalFormat(format, scanFormatMode);
		if (continuousMode || settings.enableSoundEffects) playSound(effectiveMatched || mode === "field" ? "beep" : "error");
		if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(effectiveMatched ? 22 : [
			25,
			30,
			25
		]);
		const productName = effectiveMatched ? scaleParsed?.product ? `${isAr ? effectiveMatched.name : effectiveMatched.nameEn} (${effectiveMatched.unitType === "gram" ? scaleParsed.quantity : scaleParsed.quantity.toFixed(3)} ${effectiveMatched.unitType === "liter" ? "L" : effectiveMatched.unitType === "gram" ? isAr ? "غ" : "g" : "kg"})` : isAr ? effectiveMatched.name : effectiveMatched.nameEn : void 0;
		setLastScannedBanner({
			code,
			productName,
			found: !!effectiveMatched,
			isQr
		});
		if (continuousMode) setSessionHistory((prev) => {
			const existingIdx = prev.findIndex((item) => item.code === code);
			const timeLabel = (/* @__PURE__ */ new Date()).toLocaleTimeString([], {
				hour: "2-digit",
				minute: "2-digit",
				second: "2-digit"
			});
			if (existingIdx >= 0) {
				const updated = [...prev];
				const current = updated[existingIdx];
				updated.splice(existingIdx, 1);
				return [{
					...current,
					count: current.count + 1,
					scannedAt: timeLabel
				}, ...updated];
			}
			return [{
				id: `${code}-${now}`,
				code,
				productName,
				found: !!effectiveMatched,
				scannedAt: timeLabel,
				count: 1,
				isQr
			}, ...prev];
		});
		onScanned(scaleParsed?.product ? code : effectiveMatched ? effectiveMatched.barcode || effectiveMatched.sku || code : code);
		if (!continuousMode || mode === "field" && !allowContinuous) {
			isClosingRef.current = true;
			window.setTimeout(() => {
				stopScanner();
				onClose();
			}, 55);
		}
	}, [
		allowContinuous,
		continuousMode,
		isAr,
		mode,
		onClose,
		onScanned,
		productLookupMap,
		products,
		scanFormatMode,
		settings.enableSoundEffects,
		settings.scaleBarcodeConfig,
		stopScanner
	]);
	const detectedCallbackRef = (0, import_react.useRef)(handleDetectedCode);
	(0, import_react.useEffect)(() => {
		detectedCallbackRef.current = handleDetectedCode;
	}, [handleDetectedCode]);
	const scanFormatModeRef = (0, import_react.useRef)(scanFormatMode);
	(0, import_react.useEffect)(() => {
		scanFormatModeRef.current = scanFormatMode;
	}, [scanFormatMode]);
	(0, import_react.useEffect)(() => {
		let mounted = true;
		isClosingRef.current = false;
		userToggledTorchRef.current = false;
		const scheduleAutoTorchEvaluation = (attempt = 0) => {
			if (!mounted || userToggledTorchRef.current) return;
			const delayMs = attempt === 0 ? 220 : 250;
			autoTorchTimerRef.current = window.setTimeout(async () => {
				if (!mounted || userToggledTorchRef.current || isClosingRef.current) return;
				if (!luminanceCanvasRef.current) luminanceCanvasRef.current = document.createElement("canvas");
				const sample = sampleVideoAmbientLuminance(videoRef.current, luminanceCanvasRef.current);
				if (!sample.ready) {
					if (attempt < 5) scheduleAutoTorchEvaluation(attempt + 1);
					return;
				}
				if (sample.meanLuminance < DARK_LUMINANCE_THRESHOLD) {
					const hwEnabled = await applyHardwareTorch(true);
					if (!mounted || userToggledTorchRef.current) return;
					if (hwEnabled) {
						setTorchSupported(true);
						setTorchOn(true);
						setAutoTorchActivated(true);
					}
				}
			}, delayMs);
		};
		async function initAndStartCamera() {
			setCameraError(null);
			setCameraActive(false);
			try {
				const stream = await openHighResCameraStream(selectedDeviceId);
				if (!mounted) {
					stream.getTracks().forEach((t) => t.stop());
					return;
				}
				streamRef.current = stream;
				const video = videoRef.current;
				if (!video) {
					stream.getTracks().forEach((t) => t.stop());
					return;
				}
				await attachStreamAndPlayVideo(video, stream);
				if (!mounted) return;
				setCameraActive(true);
				const activeTrack = stream.getVideoTracks()[0];
				const caps = inspectTrackCapabilities(activeTrack);
				setHardwareCaps(caps);
				if (caps.torch) setTorchSupported(true);
				if (macroZoomRef.current > 1 && caps.supportsZoom) applyHardwareZoomConstraint(activeTrack, macroZoomRef.current);
				scheduleAutoTorchEvaluation(0);
				const videoDevices = await listAvailableVideoCameras();
				if (mounted) setDevices(videoDevices);
			} catch (err) {
				if (!mounted) return;
				stopScanner();
				const errName = err instanceof Error ? err.name : "";
				const unavailable = (err instanceof Error ? err.message : "") === "CAMERA_UNAVAILABLE";
				const notAllowed = errName === "NotAllowedError" || errName === "PermissionDeniedError";
				const inUse = errName === "NotReadableError" || errName === "TrackStartError";
				const insecure = typeof window !== "undefined" && !window.isSecureContext;
				setCameraError(insecure ? isAr ? "الكاميرا تتطلب اتصالاً آمناً (HTTPS). يمكنك مسح صورة باركود أو إدخال الرقم يدوياً." : "Camera requires HTTPS. Scan from image or enter barcode manually." : unavailable ? isAr ? "المتصفح لا يدعم الوصول المباشر للكاميرا. يمكنك مسح صورة باركود أو إدخال الرقم يدوياً." : "Camera API unavailable. Scan from image or enter barcode manually." : inUse ? isAr ? "الكاميرا مستخدمة حالياً من تطبيق آخر — أغلقه ثم اضغط \"إعادة المحاولة\"." : "Camera is busy in another app. Close it and tap Retry." : notAllowed ? isAr ? "تم رفض إذن الكاميرا — فعّل الإذن من إعدادات المتصفح ثم اضغط \"سمح للكاميرا\"." : "Camera permission denied. Enable camera access and tap Allow Camera." : isAr ? "تعذر فتح الكاميرا — اضغط على \"سمح للكاميرا\" لتفعيلها أو استخدم المسح من صورة." : "Camera access denied or unavailable. Click Allow Camera or scan from image.");
			}
		}
		initAndStartCamera();
		return () => {
			mounted = false;
			stopScanner();
		};
	}, [
		selectedDeviceId,
		cameraRetryNonce,
		applyHardwareTorch,
		stopScanner,
		isAr
	]);
	(0, import_react.useEffect)(() => {
		if (!cameraActive || !videoRef.current) return;
		let active = true;
		try {
			stopFastLoopRef.current?.();
		} catch {}
		stopFastLoopRef.current = startFastBarcodeLoop({
			video: videoRef.current,
			scanFormatMode,
			macroZoomRef,
			onDetected: (hit) => {
				if (!active || isClosingRef.current) return;
				detectedCallbackRef.current(hit.text, hit.format);
			}
		});
		return () => {
			active = false;
			try {
				stopFastLoopRef.current?.();
			} catch {}
			stopFastLoopRef.current = null;
		};
	}, [cameraActive, scanFormatMode]);
	const handleSelectMacroZoom = async (level) => {
		setMacroZoom(level);
		macroZoomRef.current = level;
		const activeTrack = streamRef.current?.getVideoTracks?.()[0];
		if (activeTrack) {
			await applyHardwareZoomConstraint(activeTrack, level);
			await triggerTrackSingleShotFocus(activeTrack);
		}
	};
	const handleToggleTorch = async () => {
		userToggledTorchRef.current = true;
		setAutoTorchActivated(false);
		const next = !torchOn;
		if (await applyHardwareTorch(next)) {
			setTorchOn(next);
			setTorchSupported(true);
		} else {
			setTorchOn(false);
			setTorchSupported(false);
		}
	};
	const handleTriggerAutoFocus = async (evt) => {
		if (evt) {
			const rect = evt.currentTarget.getBoundingClientRect();
			setFocusReticle({
				x: Math.round((evt.clientX - rect.left) / Math.max(1, rect.width) * 100),
				y: Math.round((evt.clientY - rect.top) / Math.max(1, rect.height) * 100)
			});
		} else setFocusReticle({
			x: 50,
			y: 50
		});
		window.setTimeout(() => setFocusReticle(null), 900);
		const track = streamRef.current?.getVideoTracks?.()[0];
		await triggerTrackSingleShotFocus(track);
	};
	const handleSwitchCamera = () => {
		if (devices.length < 2) return;
		const activeDeviceId = streamRef.current?.getVideoTracks?.()[0]?.getSettings?.().deviceId || selectedDeviceId;
		const currentIndex = activeDeviceId ? devices.findIndex((d) => d.deviceId === activeDeviceId) : 0;
		const nextIndex = (Math.max(0, currentIndex) + 1) % devices.length;
		userToggledTorchRef.current = false;
		stopScanner();
		setSelectedDeviceId(devices[nextIndex].deviceId);
	};
	const handleScanFromImageFile = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setImageScanMsg(null);
		try {
			const result = await decodeBarcodeFromImageFile(file, scanFormatMode);
			if (result?.text) handleDetectedCode(result.text, result.format);
			else {
				playSound("error");
				setImageScanMsg(isAr ? "لم يتم العثور على باركود أو رمز QR واضح في الصورة." : "No barcode or QR code detected in image.");
			}
		} catch {
			playSound("error");
			setImageScanMsg(isAr ? "تعذر قراءة الباركود من هذه الصورة. تأكد من وضوح الخطوط والأرقام." : "Could not read barcode from image. Ensure clear focus.");
		} finally {
			if (e.target) e.target.value = "";
		}
	};
	const handleSubmitManual = (e) => {
		e.preventDefault();
		if (manualCode.trim()) {
			handleDetectedCode(manualCode.trim());
			if (continuousMode) setManualCode("");
		}
	};
	const totalSessionScans = sessionHistory.reduce((sum, item) => sum + item.count, 0);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
						className: "font-black text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: title || (scanFormatMode === "qr" ? isAr ? "ماسح رموز QR للمنتجات" : "Product QR Code Scanner" : isAr ? "الماسح الضوئي الذكي (باركود و QR)" : t.scan_barcode) }), continuousMode && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-white",
							children: isAr ? "متتالي" : "SMART"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-500 dark:text-slate-400",
						children: isAr ? "يدعم الباركود الخطي (EAN-13 / Code-128) ورموز QR للمنتجات" : "Supports linear barcodes (EAN-13, Code-128) & product QR codes"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => {
						stopScanner();
						onClose();
					},
					className: "p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-5 space-y-4 overflow-y-auto",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setScanFormatMode("all"),
								className: `py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all ${scanFormatMode === "all" ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "باركود + QR" : "All Codes" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setScanFormatMode("barcode"),
								className: `py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all ${scanFormatMode === "barcode" ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Barcode, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "باركود خطي" : "1D Barcode" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setScanFormatMode("qr"),
								className: `py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all ${scanFormatMode === "qr" ? "bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رمز QR للمنتجات" : "Product QR" })]
							})
						]
					}),
					(mode === "pos" || allowContinuous) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setContinuousMode((prev) => !prev),
						className: `w-full p-3 rounded-2xl border text-start flex items-center justify-between gap-3 transition-all active:scale-[0.99] ${continuousMode ? "bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/20" : "bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-emerald-400"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${continuousMode ? "bg-white/20 text-white" : "bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400"}`,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className: "w-4 h-4" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs sm:text-sm font-black flex items-center gap-1.5",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "وضع القارئ الذكي (مسح متتالي)" : "Smart Reader Mode (Continuous Scan)" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `text-[11px] truncate ${continuousMode ? "text-emerald-100" : "text-slate-500 dark:text-slate-400"}`,
									children: continuousMode ? isAr ? "مفعّل — امسح عدة منتجات متتالية دون إغلاق الكاميرا" : "Active — Scan multiple items back-to-back without closing" : isAr ? "اضغط لتفعيل المسح المستمر لعدة سلع مع صوت تنبيه مميز" : "Tap to scan multiple items continuously with chime"
								})]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: `px-2.5 py-1 rounded-xl text-[11px] font-black shrink-0 ${continuousMode ? "bg-white text-emerald-700" : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"}`,
							children: continuousMode ? isAr ? "مفعّل ✓" : "ON ✓" : isAr ? "تشغيل" : "OFF"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						onClick: (e) => {
							if (cameraActive) handleTriggerAutoFocus(e);
						},
						className: "relative aspect-16/10 w-full bg-slate-950 rounded-2xl overflow-hidden flex items-center justify-center border-2 border-slate-800 shadow-inner cursor-crosshair",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
								ref: videoRef,
								autoPlay: true,
								playsInline: true,
								muted: true,
								style: { transform: !hardwareCaps.supportsZoom && macroZoom > 1 ? `scale(${macroZoom === 2 ? 1.55 : 2.1})` : void 0 },
								className: `w-full h-full object-cover transition-transform duration-150 ${cameraActive ? "opacity-100" : "opacity-0"}`
							}),
							focusReticle && cameraActive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								style: {
									left: `${focusReticle.x}%`,
									top: `${focusReticle.y}%`
								},
								className: "absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-xl border-2 border-emerald-400 pointer-events-none"
							}),
							!cameraActive && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs text-center p-5 gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-9 h-9 text-emerald-400 opacity-80" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "max-w-xs leading-relaxed",
										children: cameraError || (isAr ? "جاري تشغيل الكاميرا بدقة عالية وتهيئة القارئ السريع..." : "Starting HD camera & fast barcode engine...")
									}),
									cameraError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: (e) => {
											e.stopPropagation();
											setCameraRetryNonce((n) => n + 1);
										},
										className: "px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سمح للكاميرا" : "Allow Camera" })]
									})
								]
							}),
							cameraActive && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
								scanFormatMode === "qr" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "absolute inset-0 flex items-center justify-center pointer-events-none",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: `relative border-2 border-indigo-400/85 rounded-2xl shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] flex items-center justify-center transition-all duration-150 ${macroZoom >= 2 ? "w-32 h-32 sm:w-36 sm:h-36" : "w-44 h-44 sm:w-48 sm:h-48"}`,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "w-9 h-9 text-indigo-300/40" })
									})
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `absolute border-2 border-emerald-400/80 rounded-2xl pointer-events-none shadow-[0_0_0_9999px_rgba(2,6,23,0.42)] transition-all duration-150 ${macroZoom === 3 ? "inset-x-20 inset-y-12 sm:inset-x-28 sm:inset-y-14" : macroZoom === 2 ? "inset-x-12 inset-y-9 sm:inset-x-16 sm:inset-y-11" : "inset-6 sm:inset-8"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-x-12 top-1/2 -translate-y-1/2 h-0.5 bg-rose-500 shadow-[0_0_10px_#f43f5e] pointer-events-none" })] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									onClick: (e) => e.stopPropagation(),
									className: "absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `px-2.5 py-1 rounded-xl bg-slate-950/80 text-[11px] font-bold flex items-center gap-1.5 backdrop-blur-xs ${scanFormatMode === "qr" ? "text-indigo-300" : "text-emerald-300"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate max-w-[170px] sm:max-w-none",
											children: continuousMode ? isAr ? `مسح متتالي (${totalSessionScans})` : `Smart Scan (${totalSessionScans})` : macroZoom > 1 ? isAr ? `وضع الكود الصغير (${macroZoom}×)` : `Small Barcode Macro (${macroZoom}×)` : scanFormatMode === "qr" ? isAr ? "وجّه نحو رمز QR" : "Aim at QR code" : isAr ? "قراءة سريعة للكود" : "Fast barcode scan"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => void handleTriggerAutoFocus(),
												className: "px-2.5 py-1.5 min-h-[36px] rounded-xl bg-slate-950/80 hover:bg-slate-900 text-emerald-300 backdrop-blur-xs transition-colors flex items-center gap-1 text-[11px] font-bold",
												title: isAr ? "تركيز سريع" : "Quick Auto-Focus",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Focus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "hidden sm:inline",
													children: isAr ? "تركيز" : "Focus"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: handleToggleTorch,
												className: `px-2.5 py-1.5 min-h-[36px] rounded-xl backdrop-blur-xs transition-colors flex items-center gap-1 text-[11px] font-bold ${torchOn ? "bg-amber-400 text-slate-950" : "bg-slate-950/80 text-white hover:bg-slate-900"}`,
												title: isAr ? "فلاش" : "Flashlight",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flashlight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "hidden sm:inline",
													children: autoTorchActivated && torchOn ? isAr ? "فلاش تلقائي" : "Auto Flash" : isAr ? "فلاش" : "Flash"
												})]
											}),
											devices.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: handleSwitchCamera,
												className: "p-2 min-h-[36px] min-w-[36px] rounded-xl bg-slate-950/80 hover:bg-slate-900 text-white backdrop-blur-xs transition-colors flex items-center justify-center gap-1 text-[11px] font-bold",
												title: isAr ? "تبديل الكاميرا" : "Switch Camera",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" })
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									onClick: (e) => e.stopPropagation(),
									className: "absolute bottom-2.5 inset-x-2.5 flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/85 border border-slate-700/80 backdrop-blur-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "px-2 text-[10px] font-bold text-slate-300 flex items-center gap-1 whitespace-nowrap",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ZoomIn, { className: "w-3 h-3 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حجم الكود:" : "Zoom:" })]
										}), [
											1,
											2,
											3
										].map((lvl) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleSelectMacroZoom(lvl),
											className: `px-2.5 py-1 rounded-lg text-[11px] font-black tabular-nums transition-colors whitespace-nowrap ${macroZoom === lvl ? "bg-amber-400 text-slate-950" : "text-slate-200 hover:bg-slate-800"}`,
											children: lvl === 1 ? "1×" : lvl === 2 ? isAr ? "2× صغير" : "2× Small" : isAr ? "3× دقيق" : "3× Micro"
										}, lvl))]
									}), autoTorchActivated && torchOn && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "px-2.5 py-1 rounded-xl bg-amber-400/95 text-slate-950 text-[10px] font-black flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flashlight, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فلاش تلقائي" : "Auto Flash" })]
									})]
								})
							] })
						]
					}),
					lastScannedBanner && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in ${lastScannedBanner.found || mode === "field" ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200" : "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 min-w-0",
							children: [lastScannedBanner.found || mode === "field" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "truncate",
								children: lastScannedBanner.productName ? `${isAr ? "تم مسح وإضافة:" : "Scanned & added:"} ${lastScannedBanner.productName}` : `${isAr ? "تم التقاط الكود:" : "Code read:"} ${lastScannedBanner.code}`
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1.5 shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10 text-[9px] font-black",
								children: lastScannedBanner.isQr ? "QR" : "1D"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono text-[11px]",
								children: lastScannedBanner.code
							})]
						})]
					}),
					continuousMode && sessionHistory.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-xs font-black text-emerald-800 dark:text-emerald-300",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `سجل الجلسة (${totalSessionScans} منتج ممسوح)` : `Session Queue (${totalSessionScans} items)` })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									stopScanner();
									onClose();
								},
								className: "px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black transition-colors",
								children: isAr ? `إتمام وإنهاء (${totalSessionScans})` : `Done (${totalSessionScans})`
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "max-h-28 overflow-y-auto space-y-1 pr-1",
							children: sessionHistory.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "px-1.5 py-0.2 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-mono font-black shrink-0",
										children: ["×", item.count]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-bold text-slate-900 dark:text-white truncate",
										children: item.productName || item.code
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-[10px] text-slate-400 shrink-0",
									children: item.scannedAt
								})]
							}, item.id))
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => imageInputRef.current?.click(),
								className: "px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: scanFormatMode === "qr" ? isAr ? "مسح رمز QR من صورة / ملف" : "Scan QR from Photo / File" : isAr ? "مسح باركود / QR من صورة" : "Scan Barcode / QR from Photo" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								ref: imageInputRef,
								type: "file",
								accept: "image/*",
								onChange: handleScanFromImageFile,
								className: "hidden"
							}),
							continuousMode && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									stopScanner();
									onClose();
								},
								className: "px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 hover:opacity-90 transition-opacity",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إغلاق الماسح والعودة للسلة" : "Done Scanning" })]
							})
						]
					}),
					imageScanMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold",
						children: imageScanMsg
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleSubmitManual,
						className: "flex gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: manualCode,
							onChange: (e) => setManualCode(e.target.value),
							placeholder: scanFormatMode === "qr" ? isAr ? "أو الصق محتوى رمز QR للمنتج هنا..." : "Or paste product QR payload/code..." : isAr ? "أو أدخل رقم الباركود أو QR يدوياً..." : "Or enter barcode / QR code manually...",
							className: "flex-1 px-3.5 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							className: "px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shrink-0 flex items-center gap-1.5",
							children: [scanFormatMode === "qr" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Barcode, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تطبيق" : "Apply" })]
						})]
					}),
					mode === "pos" && products.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-xs font-bold text-slate-600 dark:text-slate-400 mb-2",
						children: isAr ? "سلع جاهزة للتجربة السريعة:" : "Quick Barcode Presets:"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-1.5 max-h-40 overflow-y-auto pr-1",
						children: products.slice(0, 5).map((prod) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => handleDetectedCode(prod.barcode),
							className: "w-full p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 bg-white dark:bg-slate-800/60 text-left rtl:text-right flex items-center justify-between text-xs transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-bold text-slate-900 dark:text-white truncate max-w-[200px]",
								children: isAr ? prod.name : prod.nameEn
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono text-emerald-600 dark:text-emerald-400 font-bold text-[11px]",
								children: prod.barcode
							})]
						}, prod.id))
					})] })
				]
			})]
		})
	});
};
export { BarcodeScannerModal_exports as n, parseScaleBarcode as r, BarcodeScannerModal as t };
