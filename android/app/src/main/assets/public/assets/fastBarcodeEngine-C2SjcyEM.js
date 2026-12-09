import { a as GlobalHistogramBinarizer, i as HybridBinarizer, n as MultiFormatReader, o as DecodeHintType_default, r as BarcodeFormat_default, s as BinaryBitmap, t as RGBLuminanceSource } from "./vendor-barcode-CSZI6IIV.js";
// src/utils/fastBarcodeEngine.ts
var LINEAR_ZXING_FORMATS = [
	BarcodeFormat_default.EAN_13,
	BarcodeFormat_default.EAN_8,
	BarcodeFormat_default.UPC_A,
	BarcodeFormat_default.UPC_E,
	BarcodeFormat_default.CODE_128,
	BarcodeFormat_default.CODE_39,
	BarcodeFormat_default.CODE_93,
	BarcodeFormat_default.ITF,
	BarcodeFormat_default.CODABAR,
	BarcodeFormat_default.RSS_14,
	BarcodeFormat_default.RSS_EXPANDED
];
var QR_ZXING_FORMATS = [
	BarcodeFormat_default.QR_CODE,
	BarcodeFormat_default.DATA_MATRIX,
	BarcodeFormat_default.AZTEC,
	BarcodeFormat_default.PDF_417
];
var LINEAR_NATIVE_FORMATS = [
	"ean_13",
	"ean_8",
	"upc_a",
	"upc_e",
	"code_128",
	"code_39",
	"code_93",
	"itf",
	"codabar"
];
var QR_NATIVE_FORMATS = [
	"qr_code",
	"data_matrix",
	"aztec",
	"pdf417"
];
function getZxingFormats(mode) {
	if (mode === "barcode") return LINEAR_ZXING_FORMATS;
	if (mode === "qr") return QR_ZXING_FORMATS;
	return [...LINEAR_ZXING_FORMATS, ...QR_ZXING_FORMATS];
}
function getNativeFormats(mode) {
	if (mode === "barcode") return LINEAR_NATIVE_FORMATS;
	if (mode === "qr") return QR_NATIVE_FORMATS;
	return [...LINEAR_NATIVE_FORMATS, ...QR_NATIVE_FORMATS];
}
function isTwoDimensionalFormat(format, mode) {
	const fmtStr = typeof format === "string" ? format.toLowerCase() : "";
	return format === BarcodeFormat_default.QR_CODE || format === BarcodeFormat_default.DATA_MATRIX || format === BarcodeFormat_default.AZTEC || format === BarcodeFormat_default.PDF_417 || fmtStr === "qr_code" || fmtStr === "data_matrix" || fmtStr === "aztec" || fmtStr === "pdf417" || mode === "qr";
}
/**
* Queries track hardware capabilities (torch, hardware optical/sensor zoom, continuous focus).
*/
function inspectTrackCapabilities(track) {
	const fallback = {
		torch: false,
		zoomMin: 1,
		zoomMax: 1,
		zoomStep: .1,
		supportsZoom: false,
		supportsContinuousFocus: false
	};
	if (!track || typeof track.getCapabilities !== "function") return fallback;
	try {
		const caps = track.getCapabilities();
		const zoomMin = typeof caps.zoom?.min === "number" ? caps.zoom.min : 1;
		const zoomMax = typeof caps.zoom?.max === "number" ? caps.zoom.max : 1;
		const zoomStep = typeof caps.zoom?.step === "number" && caps.zoom.step > 0 ? caps.zoom.step : .1;
		const focusModes = Array.isArray(caps.focusMode) ? caps.focusMode : [];
		return {
			torch: Boolean(caps.torch),
			zoomMin,
			zoomMax,
			zoomStep,
			supportsZoom: zoomMax > zoomMin + .1,
			supportsContinuousFocus: focusModes.includes("continuous")
		};
	} catch {
		return fallback;
	}
}
/**
* Ordered camera constraint candidates from crisp rear HD down to universal `{ video: true }`,
* preventing OverconstrainedError / NotFoundError / stale deviceId failures across Android, iOS, and desktop webcams.
*/
function buildCameraConstraintCandidates(deviceId) {
	const candidates = [];
	if (deviceId) {
		candidates.push({
			video: {
				deviceId: { exact: deviceId },
				width: { ideal: 1920 },
				height: { ideal: 1080 },
				frameRate: { ideal: 30 }
			},
			audio: false
		});
		candidates.push({
			video: { deviceId: { exact: deviceId } },
			audio: false
		});
	}
	candidates.push({
		video: {
			facingMode: { ideal: "environment" },
			width: { ideal: 1920 },
			height: { ideal: 1080 },
			frameRate: { ideal: 30 }
		},
		audio: false
	});
	candidates.push({
		video: {
			facingMode: { ideal: "environment" },
			width: { ideal: 1280 },
			height: { ideal: 720 }
		},
		audio: false
	});
	candidates.push({
		video: { facingMode: { ideal: "environment" } },
		audio: false
	});
	candidates.push({
		video: true,
		audio: false
	});
	return candidates;
}
/**
* Opens the rear camera with progressive fallback all the way down to `{ video: true }`,
* ensuring camera preview opens reliably even when HD or specific deviceId constraints fail.
*/
async function openHighResCameraStream(deviceId) {
	if (typeof navigator === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("CAMERA_UNAVAILABLE");
	const candidates = buildCameraConstraintCandidates(deviceId);
	let lastError = null;
	for (let i = 0; i < candidates.length; i++) try {
		const stream = await navigator.mediaDevices.getUserMedia(candidates[i]);
		const track = stream.getVideoTracks()[0];
		if (track?.applyConstraints) await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
		return stream;
	} catch (err) {
		lastError = err;
		const errName = err instanceof DOMException ? err.name : err?.name;
		if (errName === "NotAllowedError" || errName === "PermissionDeniedError" || errName === "SecurityError") throw err;
	}
	throw lastError instanceof Error ? lastError : /* @__PURE__ */ new Error("CAMERA_OPEN_FAILED");
}
/**
* Attaches a MediaStream to an HTMLVideoElement with full iOS/Android inline attributes
* and waits cleanly for video metadata & playback readiness before scanning frames.
*/
async function attachStreamAndPlayVideo(video, stream) {
	video.muted = true;
	video.autoplay = true;
	video.playsInline = true;
	video.setAttribute("playsinline", "true");
	video.setAttribute("webkit-playsinline", "true");
	video.setAttribute("muted", "true");
	video.srcObject = stream;
	await new Promise((resolve) => {
		if (video.readyState >= 1 && video.videoWidth > 0) {
			resolve();
			return;
		}
		let settled = false;
		const finish = () => {
			if (settled) return;
			settled = true;
			video.removeEventListener("loadedmetadata", finish);
			video.removeEventListener("canplay", finish);
			window.clearTimeout(timerId);
			resolve();
		};
		const timerId = window.setTimeout(finish, 1800);
		video.addEventListener("loadedmetadata", finish, { once: true });
		video.addEventListener("canplay", finish, { once: true });
	});
	try {
		await video.play();
	} catch {}
}
async function listAvailableVideoCameras() {
	if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return [];
	try {
		return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
	} catch {
		return [];
	}
}
async function applyHardwareZoomConstraint(track, desiredMultiplier) {
	if (!track || typeof track.applyConstraints !== "function") return false;
	const caps = inspectTrackCapabilities(track);
	if (!caps.supportsZoom) return false;
	const clamped = Math.min(caps.zoomMax, Math.max(caps.zoomMin, desiredMultiplier));
	try {
		await track.applyConstraints({ advanced: [{ zoom: clamped }] });
		return true;
	} catch {
		return false;
	}
}
async function triggerTrackSingleShotFocus(track) {
	if (!track || typeof track.applyConstraints !== "function") return;
	try {
		await track.applyConstraints({ advanced: [{ focusMode: "single-shot" }] });
		window.setTimeout(() => {
			track.applyConstraints?.({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
		}, 550);
	} catch {}
}
async function applyTrackTorchConstraint(track, enabled) {
	if (!track || typeof track.applyConstraints !== "function") return false;
	try {
		await track.applyConstraints({ advanced: [{ torch: enabled }] });
		return true;
	} catch {
		return false;
	}
}
/**
* Computes average luminance of a video frame for auto-flash detection in dim shops.
*/
function sampleVideoAmbientLuminance(video, scratchCanvas) {
	if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) return {
		ready: false,
		meanLuminance: 255
	};
	const canvas = scratchCanvas || document.createElement("canvas");
	const w = 64;
	const h = 48;
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) return {
		ready: false,
		meanLuminance: 255
	};
	ctx.drawImage(video, 0, 0, w, h);
	const pixels = ctx.getImageData(0, 0, w, h).data;
	let sumLum = 0;
	let maxChannel = 0;
	for (let i = 0; i < pixels.length; i += 4) {
		const r = pixels[i];
		const g = pixels[i + 1];
		const b = pixels[i + 2];
		if (r > maxChannel) maxChannel = r;
		if (g > maxChannel) maxChannel = g;
		if (b > maxChannel) maxChannel = b;
		sumLum += .299 * r + .587 * g + .114 * b;
	}
	if (maxChannel === 0) return {
		ready: false,
		meanLuminance: 255
	};
	return {
		ready: true,
		meanLuminance: sumLum / 3072
	};
}
/**
* Converts RGBA pixels into a fast Uint8ClampedArray grayscale buffer,
* optionally applying min/max contrast stretching + mild bar-edge enhancement for tiny/faded barcodes.
*/
function rgbaToGrayscaleBuffer(rgba, pixelCount, outBuf, stretchContrast) {
	let minL = 255;
	let maxL = 0;
	for (let i = 0, p = 0; p < pixelCount; i += 4, p++) {
		const luma = 77 * rgba[i] + 150 * rgba[i + 1] + 29 * rgba[i + 2] >> 8;
		outBuf[p] = luma;
		if (stretchContrast) {
			if (luma < minL) minL = luma;
			if (luma > maxL) maxL = luma;
		}
	}
	if (stretchContrast && maxL - minL > 18 && maxL - minL < 220) {
		const scale = 255 / (maxL - minL);
		for (let p = 0; p < pixelCount; p++) {
			const boosted = 128 + ((outBuf[p] - minL) * scale - 128) * 1.18;
			outBuf[p] = boosted <= 0 ? 0 : boosted >= 255 ? 255 : boosted | 0;
		}
	}
	return outBuf;
}
function tryDecodeGrayBuffer(reader, grayBuffer, width, height, tryHarder, formats) {
	const hints = /* @__PURE__ */ new Map();
	hints.set(DecodeHintType_default.POSSIBLE_FORMATS, formats);
	if (tryHarder) hints.set(DecodeHintType_default.TRY_HARDER, true);
	const source = new RGBLuminanceSource(grayBuffer, width, height);
	try {
		const bitmap = new BinaryBitmap(new HybridBinarizer(source));
		const res = reader.decode(bitmap, hints);
		const text = res.getText();
		if (text) return {
			text,
			format: res.getBarcodeFormat?.()
		};
	} catch {} finally {
		reader.reset();
	}
	if (tryHarder) try {
		const bitmapGlobal = new BinaryBitmap(new GlobalHistogramBinarizer(source));
		const res = reader.decode(bitmapGlobal, hints);
		const text = res.getText();
		if (text) return {
			text,
			format: res.getBarcodeFormat?.()
		};
	} catch {} finally {
		reader.reset();
	}
	return null;
}
/**
* Starts an ultra-fast, zero-allocation multi-scale barcode loop combining:
* 1) Hardware/OS BarcodeDetector API (full frame + zoomed center macro crop)
* 2) Custom ZXing MultiFormatReader running interleaved ROI, 2.2x contrast-stretched micro-macro crop,
*    and TRY_HARDER full/rotated sweeps.
*/
function startFastBarcodeLoop(options) {
	const { video, scanFormatMode, macroZoomRef, onDetected } = options;
	let stopped = false;
	let timerId = null;
	let frameCounter = 0;
	const formats = getZxingFormats(scanFormatMode);
	const reader = new MultiFormatReader();
	const workCanvas = document.createElement("canvas");
	const workCtx = workCanvas.getContext("2d", { willReadFrequently: true });
	let grayScratch = /* @__PURE__ */ new Uint8ClampedArray(48e4);
	const nativeCanvas = document.createElement("canvas");
	const nativeCtx = nativeCanvas.getContext("2d");
	let nativeDetector = null;
	let nativeInitStarted = false;
	const initNativeDetector = async () => {
		if (nativeInitStarted) return;
		nativeInitStarted = true;
		const DetectorCtor = window.BarcodeDetector;
		if (!DetectorCtor) return;
		const requested = getNativeFormats(scanFormatMode);
		try {
			let usable = requested;
			if (DetectorCtor.getSupportedFormats) {
				const supported = await DetectorCtor.getSupportedFormats();
				usable = requested.filter((f) => supported.includes(f));
				if (usable.length === 0) return;
			}
			if (!stopped) nativeDetector = new DetectorCtor({ formats: usable });
		} catch {
			nativeDetector = null;
		}
	};
	initNativeDetector();
	const ensureGrayBuffer = (size) => {
		if (grayScratch.length < size) grayScratch = new Uint8ClampedArray(size);
		return grayScratch;
	};
	const scanCroppedRegion = (vw, vh, cropFracW, cropFracH, targetMaxW, targetMaxH, stretchContrast, tryHarder, rotate90 = false) => {
		if (!workCtx) return null;
		const sx = Math.max(0, Math.round(vw * (1 - cropFracW) / 2));
		const sy = Math.max(0, Math.round(vh * (1 - cropFracH) / 2));
		const sw = Math.max(32, Math.round(vw * cropFracW));
		const sh = Math.max(32, Math.round(vh * cropFracH));
		const scale = Math.min(targetMaxW / sw, targetMaxH / sh, 2.6);
		const dw = Math.max(32, Math.round(sw * scale));
		const dh = Math.max(32, Math.round(sh * scale));
		const outW = rotate90 ? dh : dw;
		const outH = rotate90 ? dw : dh;
		if (workCanvas.width !== outW || workCanvas.height !== outH) {
			workCanvas.width = outW;
			workCanvas.height = outH;
		}
		workCtx.save();
		workCtx.imageSmoothingEnabled = true;
		workCtx.imageSmoothingQuality = "high";
		if (rotate90) {
			workCtx.translate(outW / 2, outH / 2);
			workCtx.rotate(Math.PI / 2);
			workCtx.drawImage(video, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
		} else workCtx.drawImage(video, sx, sy, sw, sh, 0, 0, dw, dh);
		workCtx.restore();
		const imgData = workCtx.getImageData(0, 0, outW, outH);
		const pixelCount = outW * outH;
		const buf = ensureGrayBuffer(pixelCount);
		rgbaToGrayscaleBuffer(imgData.data, pixelCount, buf, stretchContrast);
		return tryDecodeGrayBuffer(reader, buf, outW, outH, tryHarder, formats);
	};
	const runTick = async () => {
		if (stopped) return;
		const vw = video.videoWidth;
		const vh = video.videoHeight;
		if (video.readyState >= 2 && vw > 0 && vh > 0) {
			frameCounter++;
			const zoomLevel = macroZoomRef.current || 1;
			const isTinyMode = zoomLevel >= 1.8;
			if (nativeDetector) try {
				const runCropNative = isTinyMode || frameCounter % 2 === 0;
				let nativeFound = [];
				if (runCropNative && nativeCtx) {
					const cropFrac = zoomLevel >= 2.5 ? .36 : isTinyMode ? .46 : .56;
					const sx = Math.round(vw * (1 - cropFrac) / 2);
					const sy = Math.round(vh * (1 - cropFrac) / 2);
					const sw = Math.max(40, Math.round(vw * cropFrac));
					const sh = Math.max(40, Math.round(vh * cropFrac));
					const upW = Math.min(960, Math.round(sw * 1.8));
					const upH = Math.min(720, Math.round(sh * 1.8));
					if (nativeCanvas.width !== upW || nativeCanvas.height !== upH) {
						nativeCanvas.width = upW;
						nativeCanvas.height = upH;
					}
					nativeCtx.imageSmoothingEnabled = true;
					nativeCtx.imageSmoothingQuality = "high";
					nativeCtx.drawImage(video, sx, sy, sw, sh, 0, 0, upW, upH);
					nativeFound = await nativeDetector.detect(nativeCanvas);
				} else nativeFound = await nativeDetector.detect(video);
				if (!stopped && nativeFound && nativeFound.length > 0) for (let i = 0; i < nativeFound.length; i++) {
					const raw = nativeFound[i]?.rawValue?.trim();
					if (raw) {
						onDetected({
							text: raw,
							format: nativeFound[i]?.format,
							engine: "native"
						});
						if (!stopped) timerId = window.setTimeout(() => void runTick(), 30);
						return;
					}
				}
			} catch {}
			if (stopped) return;
			const phase = frameCounter % 4;
			let hit = null;
			let engineTag = "zxing-roi";
			if (isTinyMode || phase === 1) {
				const cropW = zoomLevel >= 2.6 ? .28 : .38;
				hit = scanCroppedRegion(vw, vh, cropW, scanFormatMode === "qr" ? cropW : zoomLevel >= 2.6 ? .22 : .3, 760, scanFormatMode === "qr" ? 560 : 340, true, true, false);
				engineTag = "zxing-macro";
			} else if (phase === 0 || phase === 2) {
				hit = scanCroppedRegion(vw, vh, .68, scanFormatMode === "barcode" ? .44 : .62, 760, 460, phase === 2, phase === 2, false);
				engineTag = "zxing-roi";
			} else {
				const doRotate = frameCounter % 8 === 7;
				hit = scanCroppedRegion(vw, vh, doRotate ? .65 : .94, doRotate ? .65 : .94, 840, 600, true, true, doRotate);
				engineTag = "zxing-full";
			}
			if (!stopped && hit?.text) onDetected({
				text: hit.text,
				format: hit.format,
				engine: engineTag
			});
		}
		if (!stopped) {
			const nextDelay = nativeDetector ? 26 : 34;
			timerId = window.setTimeout(() => void runTick(), nextDelay);
		}
	};
	timerId = window.setTimeout(() => void runTick(), 20);
	return () => {
		stopped = true;
		if (timerId !== null) {
			window.clearTimeout(timerId);
			timerId = null;
		}
		workCanvas.width = 0;
		workCanvas.height = 0;
		nativeCanvas.width = 0;
		nativeCanvas.height = 0;
	};
}
/**
* Multi-pass decoder for uploaded photos / WhatsApp images / gallery pictures containing
* regular OR very small/tilted barcodes.
*/
async function decodeBarcodeFromImageFile(file, scanFormatMode = "all") {
	const formats = getZxingFormats(scanFormatMode);
	const reader = new MultiFormatReader();
	let source = null;
	let srcW = 0;
	let srcH = 0;
	let closeBitmap = null;
	let revokeUrl = null;
	if (typeof createImageBitmap === "function") try {
		const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
		source = bitmap;
		srcW = bitmap.width;
		srcH = bitmap.height;
		closeBitmap = () => bitmap.close();
	} catch {}
	if (!source) {
		const objectUrl = URL.createObjectURL(file);
		revokeUrl = () => URL.revokeObjectURL(objectUrl);
		const img = await new Promise((resolve, reject) => {
			const el = new Image();
			el.onload = () => resolve(el);
			el.onerror = () => reject(/* @__PURE__ */ new Error("IMAGE_LOAD_ERROR"));
			el.src = objectUrl;
		});
		source = img;
		srcW = img.naturalWidth || img.width;
		srcH = img.naturalHeight || img.height;
	}
	const canvas = document.createElement("canvas");
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx || srcW <= 0 || srcH <= 0) {
		closeBitmap?.();
		revokeUrl?.();
		return null;
	}
	try {
		const DetectorCtor = window.BarcodeDetector;
		if (DetectorCtor) try {
			const detector = new DetectorCtor({ formats: getNativeFormats(scanFormatMode) });
			const nScale = Math.min(1, 1600 / Math.max(srcW, srcH));
			canvas.width = Math.max(32, Math.round(srcW * nScale));
			canvas.height = Math.max(32, Math.round(srcH * nScale));
			ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
			const hit = (await detector.detect(canvas)).find((f) => f.rawValue?.trim());
			if (hit?.rawValue) return {
				text: hit.rawValue.trim(),
				format: hit.format
			};
		} catch {}
		const attemptCanvasPass = (cropFrac, targetMaxDim, rotateDeg, stretchContrast) => {
			const sx = Math.round(srcW * (1 - cropFrac) / 2);
			const sy = Math.round(srcH * (1 - cropFrac) / 2);
			const sw = Math.max(32, Math.round(srcW * cropFrac));
			const sh = Math.max(32, Math.round(srcH * cropFrac));
			const scale = Math.min(2.5, targetMaxDim / Math.max(sw, sh));
			const dw = Math.max(32, Math.round(sw * scale));
			const dh = Math.max(32, Math.round(sh * scale));
			const outW = rotateDeg === 90 ? dh : dw;
			const outH = rotateDeg === 90 ? dw : dh;
			canvas.width = outW;
			canvas.height = outH;
			ctx.save();
			ctx.imageSmoothingEnabled = true;
			ctx.imageSmoothingQuality = "high";
			if (rotateDeg === 90) {
				ctx.translate(outW / 2, outH / 2);
				ctx.rotate(Math.PI / 2);
				ctx.drawImage(source, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
			} else ctx.drawImage(source, sx, sy, sw, sh, 0, 0, dw, dh);
			ctx.restore();
			const data = ctx.getImageData(0, 0, outW, outH).data;
			const buf = new Uint8ClampedArray(outW * outH);
			rgbaToGrayscaleBuffer(data, outW * outH, buf, stretchContrast);
			return tryDecodeGrayBuffer(reader, buf, outW, outH, true, formats);
		};
		return attemptCanvasPass(1, 1400, 0, false) || attemptCanvasPass(1, 1400, 0, true) || attemptCanvasPass(.5, 1100, 0, true) || attemptCanvasPass(1, 1200, 90, true);
	} finally {
		canvas.width = 0;
		canvas.height = 0;
		closeBitmap?.();
		revokeUrl?.();
	}
}
export { inspectTrackCapabilities as a, openHighResCameraStream as c, triggerTrackSingleShotFocus as d, decodeBarcodeFromImageFile as i, sampleVideoAmbientLuminance as l, applyTrackTorchConstraint as n, isTwoDimensionalFormat as o, attachStreamAndPlayVideo as r, listAvailableVideoCameras as s, applyHardwareZoomConstraint as t, startFastBarcodeLoop as u };
