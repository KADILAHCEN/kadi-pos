// src/utils/bluetoothScanner.ts
var PAIRED_STORAGE_KEY = "kadi_paired_bt_scanner";
var DEFAULT_CONFIG = {
	enabled: true,
	maxInterKeyDelayMs: 85,
	minBarcodeLength: 3,
	suffixKey: "Any",
	preventInputPollution: true
};
var BLE_SCANNER_SERVICES = [
	"6e400001-b5a3-f393-e0a9-e50e24dcca9e",
	"0000ffe0-0000-1000-8000-00805f9b34fb",
	"49535343-fe7d-4ae5-8fa9-9fafd205e455",
	"00001812-0000-1000-8000-00805f9b34fb",
	"generic_access",
	"battery_service",
	"device_information"
];
function loadPairedDeviceFromStorage() {
	if (typeof window === "undefined") return null;
	try {
		const raw = window.localStorage.getItem(PAIRED_STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw);
		if (parsed && parsed.name) return parsed;
		return null;
	} catch {
		return null;
	}
}
function savePairedDeviceToStorage(info) {
	if (typeof window === "undefined") return;
	try {
		if (info) window.localStorage.setItem(PAIRED_STORAGE_KEY, JSON.stringify(info));
		else window.localStorage.removeItem(PAIRED_STORAGE_KEY);
	} catch {}
}
function setNativeInputValue(el, value) {
	const proto = el instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
	const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
	if (descriptor && descriptor.set) descriptor.set.call(el, value);
	else el.value = value;
	el.dispatchEvent(new Event("input", { bubbles: true }));
}
var BluetoothScannerManager = class {
	constructor() {
		this.config = { ...DEFAULT_CONFIG };
		this.buffer = "";
		this.firstCharTime = 0;
		this.lastCharTime = 0;
		this.autoFlushTimer = null;
		this.listeners = /* @__PURE__ */ new Set();
		this.statusListeners = /* @__PURE__ */ new Set();
		this.isListening = false;
		this.lastScannedCode = "";
		this.lastScanPayload = null;
		this.scanCount = 0;
		this.pairedDevice = loadPairedDeviceFromStorage();
		this.bleConnectedName = null;
		this.activeBleDevice = null;
		this.bleTextBuffer = "";
		this.scopeStack = [];
		this.activeInputAtBurstStart = null;
		this.handleKeyDown = this.handleKeyDown.bind(this);
	}
	init(customConfig) {
		if (customConfig) this.config = {
			...this.config,
			...customConfig
		};
		if (typeof window !== "undefined" && !this.isListening) {
			window.addEventListener("keydown", this.handleKeyDown, { capture: true });
			this.isListening = true;
			this.notifyStatus();
		}
	}
	updateConfig(newConfig) {
		this.config = {
			...this.config,
			...newConfig
		};
		this.notifyStatus();
	}
	pushScope(scope) {
		this.scopeStack = [...this.scopeStack.filter((s) => s !== scope), scope];
	}
	popScope(scope) {
		this.scopeStack = this.scopeStack.filter((s) => s !== scope);
	}
	getActiveScope() {
		return this.scopeStack.length > 0 ? this.scopeStack[this.scopeStack.length - 1] : null;
	}
	onScan(callback) {
		this.listeners.add(callback);
		return () => {
			this.listeners.delete(callback);
		};
	}
	getStatus() {
		return {
			listening: this.isListening,
			enabled: this.config.enabled,
			pairedDevice: this.pairedDevice,
			bleConnectedName: this.bleConnectedName,
			lastScan: this.lastScanPayload,
			scanCount: this.scanCount
		};
	}
	subscribeStatus(callback) {
		this.statusListeners.add(callback);
		callback(this.getStatus());
		return () => {
			this.statusListeners.delete(callback);
		};
	}
	notifyStatus() {
		const snap = this.getStatus();
		this.statusListeners.forEach((fn) => fn(snap));
	}
	clearAutoFlushTimer() {
		if (this.autoFlushTimer !== null && typeof window !== "undefined") {
			window.clearTimeout(this.autoFlushTimer);
			this.autoFlushTimer = null;
		}
	}
	rollbackPollutedInput(code) {
		if (!this.config.preventInputPollution || !this.activeInputAtBurstStart) return;
		const { el, initialValue } = this.activeInputAtBurstStart;
		this.activeInputAtBurstStart = null;
		if (!el || !document.contains(el)) return;
		if (el.dataset.barcodeAllowInput === "true") return;
		if (el.value !== initialValue && (el.value.endsWith(code) || el.value.includes(code))) try {
			setNativeInputValue(el, initialValue);
		} catch {
			el.value = initialValue;
		}
	}
	emitScan(rawCode, source, durationMs, speedMsPerChar) {
		const code = rawCode.trim();
		if (code.length < this.config.minBarcodeLength) return;
		this.lastScannedCode = code;
		this.scanCount += 1;
		const payload = {
			barcode: code,
			charCount: code.length,
			durationMs: Math.max(1, Math.round(durationMs)),
			speedMsPerChar: Number(speedMsPerChar.toFixed(1)),
			timestamp: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
			source
		};
		this.lastScanPayload = payload;
		if (source === "bluetooth_hid" && !this.pairedDevice) {
			this.pairedDevice = {
				name: "Bluetooth Scanner (HID)",
				mode: "hid",
				pairedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
			savePairedDeviceToStorage(this.pairedDevice);
		}
		this.listeners.forEach((fn) => fn(payload));
		if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("pos:bluetooth_barcode_scanned", { detail: payload }));
		this.notifyStatus();
	}
	resetBuffer() {
		this.clearAutoFlushTimer();
		this.buffer = "";
		this.firstCharTime = 0;
		this.lastCharTime = 0;
		this.activeInputAtBurstStart = null;
	}
	handleKeyDown(e) {
		if (!this.config.enabled) return;
		const now = Date.now();
		const timeSinceLast = now - this.lastCharTime;
		if (this.config.suffixKey === "Enter" && e.key === "Enter" || this.config.suffixKey === "Tab" && e.key === "Tab" || this.config.suffixKey === "Any" && (e.key === "Enter" || e.key === "Tab")) {
			if (this.buffer.length >= this.config.minBarcodeLength) {
				const totalDuration = now - this.firstCharTime;
				const avgSpeed = this.buffer.length > 0 ? totalDuration / this.buffer.length : 0;
				if (avgSpeed <= this.config.maxInterKeyDelayMs || this.buffer.length >= 8) {
					e.preventDefault();
					e.stopPropagation();
					const code = this.buffer.trim();
					this.rollbackPollutedInput(code);
					this.resetBuffer();
					this.emitScan(code, "bluetooth_hid", totalDuration, avgSpeed);
					return;
				}
			}
			this.resetBuffer();
			return;
		}
		if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
			if (this.buffer.length > 0 && timeSinceLast > this.config.maxInterKeyDelayMs * 2.5) this.resetBuffer();
			if (this.buffer.length === 0) {
				this.firstCharTime = now;
				const active = typeof document !== "undefined" ? document.activeElement : null;
				if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) this.activeInputAtBurstStart = {
					el: active,
					initialValue: active.value
				};
				else this.activeInputAtBurstStart = null;
			}
			this.buffer += e.key;
			this.lastCharTime = now;
			this.clearAutoFlushTimer();
			if (typeof window !== "undefined" && this.buffer.length >= 6) this.autoFlushTimer = window.setTimeout(() => {
				const code = this.buffer.trim();
				const duration = this.lastCharTime - this.firstCharTime;
				const avg = code.length > 0 ? duration / code.length : 999;
				if (code.length >= 8 && avg <= 45 && /^[A-Za-z0-9\-_.]+$/.test(code)) {
					this.rollbackPollutedInput(code);
					this.resetBuffer();
					this.emitScan(code, "bluetooth_hid", duration, avg);
				} else this.resetBuffer();
			}, 160);
		}
	}
	/**
	* Mark any external HID Bluetooth scanner (already paired in OS Bluetooth settings) as paired in Kadi POS
	*/
	pairHidScanner(name = "قارئ باركود بلوتوث (HID)") {
		const info = {
			name: name.trim() || "قارئ باركود بلوتوث (HID)",
			mode: "hid",
			pairedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
		this.pairedDevice = info;
		savePairedDeviceToStorage(info);
		this.init();
		this.notifyStatus();
		return info;
	}
	/**
	* Direct pairing via Web Bluetooth API (works on Chrome Android / Desktop for BLE GATT scanners)
	*/
	async pairWebBluetoothDevice() {
		const navBle = typeof navigator !== "undefined" ? navigator.bluetooth : void 0;
		if (!navBle) return {
			success: false,
			errorCode: "unsupported",
			errorMessage: "Web Bluetooth not supported in this browser"
		};
		try {
			const device = await navBle.requestDevice({
				acceptAllDevices: true,
				optionalServices: BLE_SCANNER_SERVICES
			});
			const deviceName = device.name || "Bluetooth Scanner";
			this.activeBleDevice = device;
			if (device.gatt) try {
				const services = await (await device.gatt.connect()).getPrimaryServices().catch(() => []);
				for (const service of services) {
					const chars = await service.getCharacteristics().catch(() => []);
					for (const ch of chars) if (ch.properties?.notify || ch.properties?.indicate) try {
						await ch.startNotifications();
						ch.addEventListener("characteristicvaluechanged", (ev) => {
							const dv = ev.target?.value;
							if (!dv) return;
							const chunk = new TextDecoder().decode(dv.buffer);
							this.bleTextBuffer += chunk;
							if (this.bleTextBuffer.includes("\n") || this.bleTextBuffer.includes("\r")) {
								const lines = this.bleTextBuffer.split(/[\r\n]+/);
								this.bleTextBuffer = lines.pop() || "";
								for (const line of lines) {
									const trimmed = line.trim();
									if (trimmed.length >= this.config.minBarcodeLength) this.emitScan(trimmed, "web_bluetooth", 18, 2);
								}
							}
						});
					} catch {}
				}
				device.addEventListener?.("gattserverdisconnected", () => {
					this.bleConnectedName = null;
					this.notifyStatus();
				});
			} catch {}
			this.bleConnectedName = deviceName;
			this.pairedDevice = {
				id: device.id,
				name: deviceName,
				mode: "web_bluetooth",
				pairedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
			savePairedDeviceToStorage(this.pairedDevice);
			this.init();
			this.notifyStatus();
			return {
				success: true,
				deviceName
			};
		} catch (err) {
			const e = err;
			if (e?.name === "NotFoundError") return {
				success: false,
				errorCode: "cancelled"
			};
			return {
				success: false,
				errorCode: "failed",
				errorMessage: e?.message || "Bluetooth connection failed"
			};
		}
	}
	unpairScanner() {
		try {
			if (this.activeBleDevice?.gatt?.connected) this.activeBleDevice.gatt.disconnect?.();
		} catch {}
		this.activeBleDevice = null;
		this.bleConnectedName = null;
		this.pairedDevice = null;
		savePairedDeviceToStorage(null);
		this.notifyStatus();
	}
	/**
	* Simulate a hardware barcode scan (for offline testing in Settings)
	*/
	simulateScan(barcode) {
		const clean = barcode.trim();
		if (!clean) return;
		this.emitScan(clean, "manual", Math.max(12, clean.length * 4), 4);
	}
	getLastScannedCode() {
		return this.lastScannedCode;
	}
	destroy() {
		this.resetBuffer();
		if (typeof window !== "undefined" && this.isListening) {
			window.removeEventListener("keydown", this.handleKeyDown, { capture: true });
			this.isListening = false;
		}
		this.listeners.clear();
		this.statusListeners.clear();
	}
};
var bluetoothScanner = new BluetoothScannerManager();
export { bluetoothScanner as t };
