import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { a as inspectTrackCapabilities, c as openHighResCameraStream, d as triggerTrackSingleShotFocus, i as decodeBarcodeFromImageFile, n as applyTrackTorchConstraint, r as attachStreamAndPlayVideo, t as applyHardwareZoomConstraint, u as startFastBarcodeLoop } from "./fastBarcodeEngine-C2SjcyEM.js";
import { $ as RefreshCw, E as Tag, G as Search, Hn as CircleCheck, I as ShoppingCart, Jt as ImagePlus, Wn as CircleAlert, Zn as Camera, cn as Focus, fr as Barcode, gt as PackagePlus, ln as Flashlight, q as ScanLine, r as X, t as ZoomIn, vn as Eye, yn as EyeOff } from "./vendor-ui-cArkjv07.js";
import { n as usePos, on as playSound } from "./PosContext-Bp79RfsZ.js";
import { t as bluetoothScanner } from "./bluetoothScanner-BHhXZDfX.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/pos/PriceCheckerModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var PriceCheckerModal = () => {
	const { products, categories, cart, addToCart, settings, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [isOpen, setIsOpen] = (0, import_react.useState)(false);
	const [foundProductId, setFoundProductId] = (0, import_react.useState)(null);
	const [notFoundCode, setNotFoundCode] = (0, import_react.useState)(null);
	const [showAchat, setShowAchat] = (0, import_react.useState)(false);
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [addedToast, setAddedToast] = (0, import_react.useState)(false);
	const [outOfStockError, setOutOfStockError] = (0, import_react.useState)(null);
	const [cameraActive, setCameraActive] = (0, import_react.useState)(false);
	const [cameraError, setCameraError] = (0, import_react.useState)(null);
	const [torchSupported, setTorchSupported] = (0, import_react.useState)(false);
	const [torchOn, setTorchOn] = (0, import_react.useState)(false);
	const [macroZoom, setMacroZoom] = (0, import_react.useState)(1);
	const [hardwareCaps, setHardwareCaps] = (0, import_react.useState)({
		torch: false,
		zoomMin: 1,
		zoomMax: 1,
		zoomStep: .1,
		supportsZoom: false,
		supportsContinuousFocus: false
	});
	const [focusReticle, setFocusReticle] = (0, import_react.useState)(null);
	const [cameraRetryNonce, setCameraRetryNonce] = (0, import_react.useState)(0);
	const videoRef = (0, import_react.useRef)(null);
	const streamRef = (0, import_react.useRef)(null);
	const stopFastLoopRef = (0, import_react.useRef)(null);
	const macroZoomRef = (0, import_react.useRef)(1);
	const imageInputRef = (0, import_react.useRef)(null);
	const lastScanRef = (0, import_react.useRef)({
		code: "",
		time: 0
	});
	(0, import_react.useEffect)(() => {
		macroZoomRef.current = macroZoom;
	}, [macroZoom]);
	const foundProduct = (0, import_react.useMemo)(() => foundProductId ? products.find((p) => p.id === foundProductId) : void 0, [foundProductId, products]);
	const stopCamera = (0, import_react.useCallback)(() => {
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
	}, []);
	const closeModal = (0, import_react.useCallback)(() => {
		stopCamera();
		bluetoothScanner.popScope("price_checker");
		setIsOpen(false);
	}, [stopCamera]);
	const lookupBarcode = (0, import_react.useCallback)((rawCode, fromUserAction = false) => {
		const code = rawCode.trim();
		if (!code) return;
		const now = Date.now();
		if (!fromUserAction && lastScanRef.current.code === code && now - lastScanRef.current.time < 950) return;
		lastScanRef.current = {
			code,
			time: now
		};
		const matched = products.find((p) => p.barcode === code || p.sku.toLowerCase() === code.toLowerCase() || p.id === code);
		if (matched) {
			setFoundProductId(matched.id);
			setNotFoundCode(null);
			setShowAchat(false);
			setAddedToast(false);
			setOutOfStockError(null);
			if (settings.enableSoundEffects) playSound("beep");
			if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(25);
		} else {
			setFoundProductId(null);
			setNotFoundCode(code);
			setShowAchat(false);
			setAddedToast(false);
			if (settings.enableSoundEffects) playSound("error");
			if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate([
				25,
				30,
				25
			]);
		}
	}, [products, settings.enableSoundEffects]);
	const lookupRef = (0, import_react.useRef)(lookupBarcode);
	(0, import_react.useEffect)(() => {
		lookupRef.current = lookupBarcode;
	}, [lookupBarcode]);
	(0, import_react.useEffect)(() => {
		const handleOpen = () => {
			setFoundProductId(null);
			setNotFoundCode(null);
			setShowAchat(false);
			setSearchQuery("");
			setAddedToast(false);
			setCameraError(null);
			lastScanRef.current = {
				code: "",
				time: 0
			};
			setIsOpen(true);
			setCameraRetryNonce((n) => n + 1);
		};
		window.addEventListener("kadi:open-price-checker", handleOpen);
		return () => window.removeEventListener("kadi:open-price-checker", handleOpen);
	}, []);
	(0, import_react.useEffect)(() => {
		if (!isOpen) {
			bluetoothScanner.popScope("price_checker");
			return;
		}
		bluetoothScanner.pushScope("price_checker");
		const unsubScan = bluetoothScanner.onScan((payload) => {
			if (bluetoothScanner.getActiveScope() !== "price_checker") return;
			lookupRef.current(payload.barcode, true);
		});
		const handleQuickCreated = (evt) => {
			const detail = evt.detail;
			if (detail?.sourceContext !== "price_checker" || !detail.product) return;
			setFoundProductId(detail.product.id);
			setNotFoundCode(null);
			setShowAchat(false);
		};
		window.addEventListener("kadi:quick-barcode-product-created", handleQuickCreated);
		return () => {
			unsubScan();
			bluetoothScanner.popScope("price_checker");
			window.removeEventListener("kadi:quick-barcode-product-created", handleQuickCreated);
		};
	}, [isOpen]);
	(0, import_react.useEffect)(() => {
		if (!isOpen) {
			stopCamera();
			return;
		}
		let mounted = true;
		async function startLiveCamera() {
			setCameraError(null);
			try {
				const stream = await openHighResCameraStream();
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
				stopFastLoopRef.current = startFastBarcodeLoop({
					video,
					scanFormatMode: "all",
					macroZoomRef,
					onDetected: (hit) => {
						if (!mounted) return;
						lookupRef.current(hit.text);
					}
				});
			} catch (err) {
				if (!mounted) return;
				stopCamera();
				const errName = err instanceof Error ? err.name : "";
				const unavailable = err instanceof Error && err.message === "CAMERA_UNAVAILABLE";
				setCameraError(unavailable ? isAr ? "الكاميرا غير مدعومة هنا — استعمل خانة البحث أو صورة الباركود أو قارئ البلوتوث." : "Camera unavailable — use search, photo scan, or Bluetooth scanner." : errName === "NotReadableError" || errName === "TrackStartError" ? isAr ? "الكاميرا مشغولة بتطبيق آخر — أغلقه ثم أعد المحاولة." : "Camera is busy in another app — close it and retry." : errName === "NotAllowedError" || errName === "PermissionDeniedError" ? isAr ? "تم رفض إذن الكاميرا — فعّل الإذن ثم اضغط إعادة المحاولة." : "Camera permission denied — enable access and retry." : isAr ? "تعذر فتح الكاميرا — اضغط إعادة المحاولة أو اكتب الباركود / اسم السلعة." : "Could not open camera — retry or search manually.");
			}
		}
		startLiveCamera();
		return () => {
			mounted = false;
			stopCamera();
		};
	}, [
		isOpen,
		cameraRetryNonce,
		isAr,
		stopCamera
	]);
	const handleToggleTorch = async () => {
		const next = !torchOn;
		const track = streamRef.current?.getVideoTracks?.()[0];
		if (await applyTrackTorchConstraint(track, next)) setTorchOn(next);
	};
	const handleSelectMacroZoom = async (level) => {
		setMacroZoom(level);
		macroZoomRef.current = level;
		const track = streamRef.current?.getVideoTracks?.()[0];
		if (track) {
			await applyHardwareZoomConstraint(track, level);
			await triggerTrackSingleShotFocus(track);
		}
	};
	const handleTriggerFocus = async (evt) => {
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
	const handleImageFileScan = async (e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		try {
			const result = await decodeBarcodeFromImageFile(file, "all");
			if (result?.text) lookupBarcode(result.text, true);
			else {
				setNotFoundCode("");
				setFoundProductId(null);
				setCameraError(isAr ? "ما بانش الباركود واضح فالتصويرة — جرب تصويرة أوضح." : "Barcode not found in image.");
			}
		} catch {
			setCameraError(isAr ? "ما بانش الباركود واضح فالتصويرة — جرب تصويرة أوضح." : "Barcode not found in image.");
		}
	};
	const manualMatches = (0, import_react.useMemo)(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return [];
		return products.filter((p) => p.name.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)).slice(0, 6);
	}, [products, searchQuery]);
	const handleSearchSubmit = (e) => {
		e.preventDefault();
		const q = searchQuery.trim();
		if (!q) return;
		const byCode = products.find((p) => p.barcode === q || p.sku.toLowerCase() === q.toLowerCase());
		if (byCode) {
			lookupBarcode(byCode.barcode || byCode.sku, true);
			return;
		}
		if (manualMatches.length > 0) {
			const first = manualMatches[0];
			setFoundProductId(first.id);
			setNotFoundCode(null);
			setShowAchat(false);
			setAddedToast(false);
			if (settings.enableSoundEffects) playSound("beep");
			return;
		}
		lookupBarcode(q, true);
	};
	if (!isOpen) return null;
	const foundCategory = foundProduct ? categories.find((c) => c.id === foundProduct.categoryId) : void 0;
	const riyalPrice = foundProduct ? Math.round(foundProduct.price * 20) : 0;
	const unitProfit = foundProduct ? foundProduct.price - foundProduct.costPrice : 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4",
		dir: isAr ? "rtl" : "ltr",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-xl max-h-[94vh] rounded-3xl bg-slate-950 border border-slate-800 text-white shadow-2xl flex flex-col overflow-hidden",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-900/90",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tag, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-base sm:text-lg font-black text-white",
						children: isAr ? "شحال الثمن" : "Price Checker"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-400",
						children: isAr ? `فحص سريع من مخزون الحانوت (${products.length} منتج مسجل)` : `Instant check from store inventory (${products.length} items)`
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: closeModal,
					className: "p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white",
					"aria-label": isAr ? "إغلاق" : "Close",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						onClick: (e) => {
							if (cameraActive) handleTriggerFocus(e);
						},
						className: "relative rounded-2xl overflow-hidden bg-black border border-slate-800 min-h-[220px] flex items-center justify-center cursor-crosshair",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
								ref: videoRef,
								autoPlay: true,
								playsInline: true,
								muted: true,
								style: { transform: !hardwareCaps.supportsZoom && macroZoom > 1 ? `scale(${macroZoom === 2 ? 1.55 : 2.1})` : void 0 },
								className: "w-full h-56 sm:h-64 object-cover transition-transform duration-150"
							}),
							focusReticle && cameraActive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								style: {
									left: `${focusReticle.x}%`,
									top: `${focusReticle.y}%`
								},
								className: "absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-xl border-2 border-amber-400 pointer-events-none"
							}),
							cameraActive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "pointer-events-none absolute inset-0 flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `rounded-2xl border-2 border-amber-400/90 shadow-[0_0_0_999px_rgba(0,0,0,0.4)] relative transition-all duration-150 ${macroZoom === 3 ? "w-36 h-20" : macroZoom === 2 ? "w-44 h-24" : "w-56 h-28"}`,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-x-3 top-1/2 -translate-y-1/2 h-0.5 bg-rose-500/85" })
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								onClick: (e) => e.stopPropagation(),
								className: "absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => imageInputRef.current?.click(),
									className: "px-2.5 py-1.5 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-white flex items-center gap-1.5 backdrop-blur-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "w-3.5 h-3.5 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "من صورة" : "Photo" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleTriggerFocus(),
											className: "px-2.5 py-1.5 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-emerald-300 flex items-center gap-1 backdrop-blur-xs",
											title: isAr ? "تركيز سريع" : "Focus",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Focus, { className: "w-3.5 h-3.5" })
										}),
										torchSupported && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void handleToggleTorch(),
											className: `px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 backdrop-blur-xs ${torchOn ? "bg-amber-400 text-slate-950" : "bg-slate-900/85 text-white border border-slate-700"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flashlight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فلاش" : "Flash" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setCameraRetryNonce((n) => n + 1),
											className: "px-2.5 py-1.5 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-white flex items-center gap-1 backdrop-blur-xs",
											title: isAr ? "إعادة تشغيل الكاميرا" : "Restart camera",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" })
										})
									]
								})]
							}),
							cameraActive && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								onClick: (e) => e.stopPropagation(),
								className: "absolute bottom-2.5 start-2.5 inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/85 border border-slate-700/80 backdrop-blur-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "px-1.5 text-[10px] font-bold text-slate-300 flex items-center gap-1 whitespace-nowrap",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ZoomIn, { className: "w-3 h-3 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حجم الكود:" : "Zoom:" })]
								}), [
									1,
									2,
									3
								].map((lvl) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void handleSelectMacroZoom(lvl),
									className: `px-2 py-0.5 rounded-lg text-[10px] font-black tabular-nums transition-colors whitespace-nowrap ${macroZoom === lvl ? "bg-amber-400 text-slate-950" : "text-slate-200 hover:bg-slate-800"}`,
									children: lvl === 1 ? "1×" : lvl === 2 ? isAr ? "2× صغير" : "2× Small" : isAr ? "3× دقيق" : "3× Micro"
								}, lvl))]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								ref: imageInputRef,
								type: "file",
								accept: "image/*",
								onChange: (e) => void handleImageFileScan(e),
								className: "hidden"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-center text-xs font-bold text-slate-300 flex items-center justify-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-4 h-4 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "وجّه الكاميرا نحو الباركود لمسح المنتج" : "Point the camera at a barcode to check price" })]
					}),
					cameraError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-3.5 py-2.5 rounded-xl bg-amber-950/50 border border-amber-800 text-amber-200 text-xs flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: cameraError }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setCameraRetryNonce((n) => n + 1),
							className: "px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black shrink-0",
							children: isAr ? "إعادة" : "Retry"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleSearchSubmit,
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: searchQuery,
									onChange: (e) => setSearchQuery(e.target.value),
									placeholder: isAr ? "أو اكتب الباركود / اسم السلعة يدوياً..." : "Or enter barcode / product name...",
									className: "w-full ps-9 pe-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-500 font-semibold focus:outline-none focus:border-amber-400"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black shrink-0",
								children: isAr ? "فحص" : "Check"
							})]
						}), manualMatches.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap gap-1.5",
							children: manualMatches.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									setFoundProductId(m.id);
									setNotFoundCode(null);
									setShowAchat(false);
									setAddedToast(false);
									setSearchQuery("");
								},
								className: "px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: m.name }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono text-emerald-400",
									children: [
										m.price.toFixed(2),
										" ",
										currencySymbol
									]
								})]
							}, m.id))
						})]
					}),
					foundProduct ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 sm:p-5 rounded-2xl bg-slate-900 border-2 border-emerald-500/80 space-y-4 shadow-lg",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-start justify-between gap-3",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3 min-w-0",
									children: [foundProduct.image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: foundProduct.image,
										alt: foundProduct.name,
										className: "w-14 h-14 rounded-xl object-cover border border-slate-700 shrink-0"
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-14 h-14 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Barcode, { className: "w-6 h-6 text-emerald-400" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-base sm:text-lg font-black text-white truncate",
											children: isAr ? foundProduct.name : foundProduct.nameEn || foundProduct.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-400",
											children: [
												foundProduct.barcode && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded bg-slate-800 font-mono text-slate-300",
													children: foundProduct.barcode
												}),
												foundCategory && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded bg-slate-800 text-slate-300",
													children: isAr ? foundCategory.name : foundCategory.nameEn
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `px-2 py-0.5 rounded font-bold ${foundProduct.stock <= foundProduct.lowStockThreshold ? "bg-rose-950 text-rose-300 border border-rose-800" : "bg-emerald-950 text-emerald-300 border border-emerald-800"}`,
													children: isAr ? `المخزون: ${foundProduct.stock}` : `Stock: ${foundProduct.stock}`
												})
											]
										})]
									})]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-emerald-950/60 border border-emerald-700/70 text-center space-y-1",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-emerald-300",
										children: isAr ? "ثمن البيع" : "Sell Price"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-4xl sm:text-5xl font-black font-mono tabular-nums text-emerald-400",
										children: [
											foundProduct.price.toFixed(2),
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xl sm:text-2xl",
												children: currencySymbol
											})
										]
									}),
									isAr && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-sm font-black text-amber-300 font-mono",
										children: [
											"≈ ",
											riyalPrice.toLocaleString("en-US"),
											" ريال"
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setShowAchat((v) => !v),
									className: "w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-xs font-bold text-slate-300 flex items-center justify-center gap-2 transition-colors",
									children: showAchat ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-4 h-4 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إخفاء ثمن الشراء (الأشا)" : "Hide Cost Price" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إظهار ثمن الشراء (خاص بالتاجر فقط)" : "Show Cost Price (Merchant Only)" })] })
								}), showAchat && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-slate-400 text-[11px]",
										children: isAr ? "ثمن الشراء (Achat):" : "Cost Price:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-mono font-black text-amber-300 text-sm",
										children: [
											foundProduct.costPrice.toFixed(2),
											" ",
											currencySymbol
										]
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-slate-400 text-[11px]",
										children: isAr ? "الربح الصافي للوحدة:" : "Unit Profit:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-mono font-black text-emerald-400 text-sm",
										children: [
											"+",
											unitProfit.toFixed(2),
											" ",
											currencySymbol
										]
									})] })]
								})]
							}),
							outOfStockError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								role: "alert",
								className: "px-4 py-2.5 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-extrabold text-center shadow-lg",
								children: outOfStockError
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [(() => {
									const inCartQty = cart.filter((ci) => ci.productId === foundProduct.id).reduce((sum, ci) => sum + ci.quantity, 0);
									const isNafed = Math.max(0, Number((foundProduct.stock - inCartQty).toFixed(2))) <= 0;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => {
											if (isNafed) {
												playSound("error");
												setOutOfStockError(isAr ? `نفذ - ${foundProduct.name} ما بقاش` : `Out of stock - ${foundProduct.name}`);
												return;
											}
											setOutOfStockError(null);
											addToCart(foundProduct);
											setAddedToast(true);
											if (settings.enableSoundEffects) playSound("beep");
										},
										className: `flex-1 py-2.5 px-4 rounded-xl text-white text-xs font-black flex items-center justify-center gap-2 ${isNafed ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"}`,
										children: addedToast ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تزادت للسلة!" : "Added to Cart!" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingCart, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isNafed ? isAr ? "نفذ — ما بقاش" : "Out of Stock" : isAr ? "أضف للسلة" : "Add to Cart" })] })
									});
								})(), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										setFoundProductId(null);
										setNotFoundCode(null);
										setShowAchat(false);
										setAddedToast(false);
										setOutOfStockError(null);
									},
									className: "py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مسح منتج آخر" : "Scan Next" })]
								})]
							})
						]
					}) : notFoundCode !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 sm:p-5 rounded-2xl bg-rose-950/40 border border-rose-700/80 text-center space-y-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-center gap-2 text-rose-300 text-sm font-black",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-5 h-5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "هذا المنتج غير مسجل في المخزون" : "This product is not registered in inventory" })]
							}),
							notFoundCode && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "inline-block px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-slate-300",
								children: notFoundCode
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-center gap-2 pt-1",
								children: [notFoundCode && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										window.dispatchEvent(new CustomEvent("kadi:open-quick-new-barcode", { detail: {
											barcode: notFoundCode,
											sourceContext: "price_checker"
										} }));
									},
									className: "px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackagePlus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سجّل السلعة دابا (مع بحث تلقائي)" : "Register Item Now" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setNotFoundCode(null),
									className: "px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold",
									children: isAr ? "مسح مرة أخرى" : "Scan Again"
								})]
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-5 rounded-2xl bg-slate-900/70 border border-slate-800 text-center text-xs text-slate-400 space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "font-bold text-slate-200",
							children: isAr ? "في انتظار قراءة الباركود..." : "Waiting for barcode scan..."
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: isAr ? "اسكان بالكاميرا، قارئ البلوتوث، أو اكتب الباركود/الاسم الفوق لمعرفة الثمن فوراً." : "Use live camera, Bluetooth scanner, or search above." })]
					})
				]
			})]
		})
	});
};
export { PriceCheckerModal };
