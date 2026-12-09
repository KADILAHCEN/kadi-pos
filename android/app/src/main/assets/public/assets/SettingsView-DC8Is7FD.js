import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { B as sendGmailMessageWithAttachment, H as signOutGoogleWorkspace, Ht as pruneOldCompressedOcrScans, I as getWorkspaceAccessToken, J as formatFriendlySyncError, L as initGoogleWorkspaceAuth, N as downloadDriveFileText, Nt as getLocalTodayYMD, O as BACKUP_FOLDER_NAME, P as ensureKadiDriveFolder, R as listDriveFolderFiles, U as uploadFileToDriveFolder, V as signInWithGoogleWorkspace, Vt as loadCompressedOcrScansFromIndexedDB, X as OFFICIAL_APP_URL, Zt as compressImageFile, _ as prepareCatalogExportItems, b as saveOrShareFileToDevice, cn as playSound, en as formatCompactBytes, f as buildCompleteBackupHtml, h as buildPortableCatalogHtml, it as buildQrImageUrl, j as deleteDriveFile, ln as DEFAULT_THEFT_ALERT_SETTINGS, m as buildCatalogEmailSummaryHtml, n as usePos, p as computeCompleteBackupStats, q as FIRESTORE_COLLECTION, st as openExternalLinkSafely, y as utf8StringToBase64, z as sendGmailHtmlMessage, zt as getStorageEstimate } from "./PosContext-Dmm9MgFt.js";
import { t as getT } from "./translations-jEJC4bAN.js";
import { An as Copy, Ar as Activity, B as ShieldCheck, Bt as Link2, F as SlidersHorizontal, Fn as CloudUpload, Ft as Lock, G as Send, Gn as CircleCheck, Gt as Landmark, Hn as CircleQuestionMark, Ht as Layers, I as Siren, K as Search, Kt as KeyRound, Ln as Clock, Lt as LoaderCircle, Mn as Coins, Mt as Mail, N as Sparkles, Nt as LogOut, O as Sun, On as Database, P as Smartphone, Pn as Cloud, Pt as LogIn, Q as RotateCcw, R as ShoppingBag, Rn as ClipboardList, S as TrendingUp, Sn as ExternalLink, Tn as Download, U as Settings, Ut as Laptop, V as ShieldAlert, W as Settings2, Xt as ImagePlus, Y as Scale, Zn as Check, _t as PackagePlus, a as Wifi, bn as Eye, et as RefreshCw, f as Users, fr as Bluetooth, ft as Pen, g as Upload, gn as FileJson, h as UserCheck, in as Globe, ir as CalendarClock, it as Printer, jt as MapPin, k as Store, kr as Archive, l as VolumeX, ln as FolderOpen, lt as Phone, mn as FileSpreadsheet, mr as BellRing, mt as Palette, n as Zap, o as WifiOff, or as Building2, ot as Plus, p as User, pn as FileText, pt as PenLine, qn as CircleAlert, r as X, rt as QrCode, sn as Gift, st as Play, tr as Calendar, u as Volume2, v as Unlink, vn as FileCode2, w as Trash2, wr as ArrowLeftRight, x as TriangleAlert, xn as EyeOff, xt as Moon, yt as PackageCheck, z as Shield } from "./vendor-ui-BYzNiyuv.js";
import { n as pickPhotoWithCapacitorCamera, t as isNativeCameraPluginAvailable } from "./mobilePhotoPicker-pN227HSj.js";
import { J as TAB_COLOR_PRESETS, K as bluetoothPrinter, N as bluetoothScanner, X as resolveTabVisual, Y as TAB_ICON_OPTIONS, Z as PWAInstallButton, g as buildDailySalesPdfArtifact, k as triggerPdfDownload, q as POS_TAB_CATALOG } from "./index-BVQnimW_.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
import { t as BluetoothPrinterModal } from "./BluetoothPrinterModal-DJ2skAeb.js";
import { t as ImportProductsModal } from "./ImportProductsModal-CzEW_mC0.js";
import { m as saveBranchKey, s as getBranchKeyFromPosBranchId } from "./branchRtdbSync-C5gosfO-.js";
import { t as buildScheduledFinancialEmailHtml } from "./exportReports-C1dpDT-H.js";
import { n as buildPortableCreditLedgerHtml, r as buildPortableCreditLedgerJson, t as buildCreditLedgerEmailSummaryHtml } from "./creditLedgerGmailExport-CS5smc7n.js";
import { g as isCapacitorNativeOrWebView } from "./catalogService-BEkcApPV.js";
import { n as ClearAllInvoicesModal, t as InvoicesTrashModal } from "./InvoicesTrashModal-dt4c-xTz.js";
// src/components/scanner/BluetoothScannerModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var BluetoothScannerModal = ({ isOpen, onClose, onBarcodeMatched }) => {
	const { products, addToCart, settings, updateSettings, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [activeTab, setActiveTab] = (0, import_react.useState)("status");
	const [lastScan, setLastScan] = (0, import_react.useState)(null);
	const [testInput, setTestInput] = (0, import_react.useState)("");
	const [hidLabelInput, setHidLabelInput] = (0, import_react.useState)("");
	const [isWebBluetoothScanning, setIsWebBluetoothScanning] = (0, import_react.useState)(false);
	const [scannerStatus, setScannerStatus] = (0, import_react.useState)(() => bluetoothScanner.getStatus());
	const [bleMessage, setBleMessage] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		const unsubStatus = bluetoothScanner.subscribeStatus(setScannerStatus);
		if (!isOpen) {
			bluetoothScanner.popScope("bluetooth_modal");
			return () => {
				unsubStatus();
			};
		}
		bluetoothScanner.pushScope("bluetooth_modal");
		setBleMessage(null);
		const unsubscribe = bluetoothScanner.onScan((payload) => {
			if (bluetoothScanner.getActiveScope() !== "bluetooth_modal") return;
			setLastScan(payload);
			setTestInput(payload.barcode);
			setActiveTab("test");
			if (products.find((p) => p.barcode === payload.barcode || p.sku.toLowerCase() === payload.barcode.toLowerCase())) {
				if (settings.bluetoothSoundFeedback !== false) playSound("beep");
				if (navigator.vibrate) navigator.vibrate([
					30,
					20,
					30
				]);
				if (settings.bluetoothAutoAddToCart && onBarcodeMatched) onBarcodeMatched(payload.barcode);
			} else playSound("error");
		});
		return () => {
			unsubscribe();
			unsubStatus();
			bluetoothScanner.popScope("bluetooth_modal");
		};
	}, [
		isOpen,
		products,
		settings.bluetoothAutoAddToCart,
		settings.bluetoothSoundFeedback,
		onBarcodeMatched
	]);
	if (!isOpen) return null;
	const matchedProduct = lastScan ? products.find((p) => p.barcode === lastScan.barcode || p.sku.toLowerCase() === lastScan.barcode.toLowerCase()) : null;
	const handleConnectWebBluetooth = async () => {
		setBleMessage(null);
		setIsWebBluetoothScanning(true);
		try {
			const res = await bluetoothScanner.pairWebBluetoothDevice();
			if (res.success) {
				if (settings.bluetoothSoundFeedback !== false) playSound("beep");
				updateSettings({ bluetoothScannerEnabled: true });
				setBleMessage({
					type: "success",
					text: isAr ? `✅ تم ربط "${res.deviceName}" بنجاح! جرب تسكاني شي سلعة دابا.` : `✅ Paired with "${res.deviceName}"!`
				});
			} else if (res.errorCode === "unsupported") {
				bluetoothScanner.pairHidScanner(hidLabelInput || "قارئ بلوتوث HID");
				updateSettings({ bluetoothScannerEnabled: true });
				if (settings.bluetoothSoundFeedback !== false) playSound("beep");
				setBleMessage({
					type: "info",
					text: isAr ? "هاد المتصفح كيخدم بوضع HID القياسي أوتوماتيكياً! غير قرن القارئ من البلوتوث ديال التيليفون ولا البيسي وغيخدم نيشان بلا أنترنت." : "Browser uses standard OS Bluetooth HID mode automatically. Pair in device Bluetooth settings and scan right away."
				});
			} else if (res.errorCode === "failed") setBleMessage({
				type: "warn",
				text: res.errorMessage || (isAr ? "ما قدرناش نتصلو بالقارئ، جرب وضع HID العادي" : "Could not pair BLE scanner")
			});
		} finally {
			setIsWebBluetoothScanning(false);
		}
	};
	const handleConfirmHidPair = () => {
		const info = bluetoothScanner.pairHidScanner(hidLabelInput.trim() || (isAr ? "قارئ باركود بلوتوث (HID)" : "Bluetooth HID Scanner"));
		updateSettings({ bluetoothScannerEnabled: true });
		if (settings.bluetoothSoundFeedback !== false) playSound("beep");
		setBleMessage({
			type: "success",
			text: isAr ? `✅ تسجّل الربط مع "${info.name}" فـ وضع HID — خدام بلا أنترنت!` : `✅ Paired with "${info.name}" in HID mode!`
		});
	};
	const handleSimulateTestScan = () => {
		const code = testInput.trim() || products.find((p) => p.barcode)?.barcode || "6111035000014";
		setTestInput(code);
		bluetoothScanner.simulateScan(code);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150",
		dir: isAr ? "rtl" : "ltr",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh]",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/90 dark:bg-slate-800/60",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-black text-slate-900 dark:text-white text-base",
								children: isAr ? "ربط قارئ باركود بلوتوث (HID)" : "Bluetooth Barcode Scanner (HID Mode)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(WifiOff, { className: "w-3 h-3 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "خدام 100% بلا أنترنت — للبيع، المخزون، وفواتير الشراء" : "Works 100% offline across Sale, Stock & Invoice Scan" })]
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "w-8 h-8 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex border-b border-slate-200 dark:border-slate-800 px-6 pt-2 bg-slate-50/50 dark:bg-slate-800/30 gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setActiveTab("status"),
							className: `pb-2.5 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 ${activeTab === "status" ? "border-blue-600 text-blue-600 dark:text-blue-400" : "border-transparent text-slate-500 hover:text-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الربط والإعدادات" : "Pair & Settings" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setActiveTab("test"),
							className: `pb-2.5 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 ${activeTab === "test" ? "border-blue-600 text-blue-600 dark:text-blue-400" : "border-transparent text-slate-500 hover:text-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فحص وتجربة القارئ" : "Live Scan Test" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setActiveTab("guide"),
							className: `pb-2.5 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 ${activeTab === "guide" ? "border-blue-600 text-blue-600 dark:text-blue-400" : "border-transparent text-slate-500 hover:text-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleQuestionMark, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "كيفاش تربطو" : "Pairing Guide" })]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-6 overflow-y-auto space-y-4 text-xs",
					children: [
						activeTab === "status" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-5 h-5 stroke-[3]" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-black text-emerald-900 dark:text-emerald-200 text-sm",
										children: scannerStatus.enabled ? isAr ? "وضع البلوتوث HID مفعّل وجاهز بلا أنترنت" : "Bluetooth HID Mode Active & Ready Offline" : isAr ? "قارئ البلوتوث موقف حالياً — فعّلو من التحت" : "Bluetooth Scanner Paused"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-emerald-800/90 dark:text-emerald-300/90 mt-0.5 leading-relaxed",
										children: isAr ? "غير تقرن القارئ بالبلوتوث فـ وضع HID، كيعمّر السلعة نيشان فـ شاشة البيع، المخزون، وفواتير الشراء بصوت \"بيب\" وبلا ما تضغط فـ حتى بلاصة." : "Scan anywhere in Sale, Inventory, or Purchase Invoice screens with instant beep feedback — zero internet needed."
									})] })]
								}),
								scannerStatus.pairedDevice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 text-blue-800 dark:text-blue-200 font-black",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-4 h-4 text-blue-600" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: scannerStatus.pairedDevice.name }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-black",
												children: isAr ? "مربوط ✓" : "Paired ✓"
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => bluetoothScanner.unpairScanner(),
										className: "px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Unlink, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حيد الربط" : "Unpair" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl border border-blue-300 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-black text-slate-900 dark:text-white flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-4 h-4 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إقران / البحث عن قارئ بلوتوث" : "Scan & Pair Bluetooth Scanner" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												playSound("beep");
												setBleMessage({
													type: "info",
													text: isAr ? "🔊 بيب! الصوت ديال الماسح خدام مزيان بلا أنترنت." : "🔊 Beep sound verified!"
												});
											},
											className: "px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 hover:bg-slate-100",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جرب صوت \"بيب\"" : "Test Beep" })]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: handleConnectWebBluetooth,
											disabled: isWebBluetoothScanning,
											className: "px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black transition-all disabled:opacity-50 flex items-center gap-1.5 shadow-2xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isWebBluetoothScanning ? isAr ? "كيقلّب على أجهزة بلوتوث..." : "Searching..." : isAr ? "بحث وربط بالبلوتوث (BLE)" : "Search Bluetooth Devices" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1.5 flex-1 min-w-[200px]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												"data-barcode-allow-input": "true",
												value: hidLabelInput,
												onChange: (e) => setHidLabelInput(e.target.value),
												placeholder: isAr ? "إسم القارئ (مثال: Eyoyo / Netum)" : "Scanner name (e.g. Eyoyo)",
												className: "flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: handleConfirmHidPair,
												className: "px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black whitespace-nowrap",
												children: isAr ? "ربط HID" : "Confirm HID"
											})]
										})]
									})]
								}),
								bleMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `p-3 rounded-xl border text-[11px] font-bold ${bleMessage.type === "success" ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200" : bleMessage.type === "warn" ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300" : "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200"}`,
									children: bleMessage.text
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-black text-slate-900 dark:text-white flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings2, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إعدادات قارئ الباركود" : "Scanner Behavior Settings" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-slate-700",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-bold text-slate-800 dark:text-slate-200",
												children: isAr ? "تشغيل استقبال قارئ البلوتوث (HID)" : "Enable Bluetooth Scanner (HID)"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-400",
												children: isAr ? "كيستقبل الباركود فـ شاشة البيع والمخزون والفاتورة" : "Active across Sale, Stock & Invoice Scan"
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => updateSettings({ bluetoothScannerEnabled: !(settings.bluetoothScannerEnabled ?? true) }),
												className: `w-11 h-6 rounded-full transition-colors relative ${settings.bluetoothScannerEnabled ?? true ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"}`,
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${settings.bluetoothScannerEnabled ?? true ? "translate-x-5.5 rtl:-translate-x-5.5" : "translate-x-0.5 rtl:-translate-x-0.5"}` })
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-slate-700",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-bold text-slate-800 dark:text-slate-200",
												children: isAr ? "زيد السلعة نيشان للسلة فاش تسكاني" : "Auto-add scanned item to cart"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-400",
												children: isAr ? "غير يدوز الليزر، كتتزاد السلعة للسلة أوتوماتيك" : "Immediately adds & increments quantity upon scan"
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => updateSettings({ bluetoothAutoAddToCart: !(settings.bluetoothAutoAddToCart ?? true) }),
												className: `w-11 h-6 rounded-full transition-colors relative ${settings.bluetoothAutoAddToCart ?? true ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"}`,
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${settings.bluetoothAutoAddToCart ?? true ? "translate-x-5.5 rtl:-translate-x-5.5" : "translate-x-0.5 rtl:-translate-x-0.5"}` })
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between py-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-bold text-slate-800 dark:text-slate-200",
												children: isAr ? "صوت \"بيب\" فاش ينجح السكان" : "Audio \"Beep\" on Successful Scan"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-400",
												children: isAr ? "صوت بحال لاكيس ديال السوبرمارشي (بلا أنترنت)" : "Plays crisp scanner beep offline"
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => updateSettings({ bluetoothSoundFeedback: !(settings.bluetoothSoundFeedback ?? true) }),
												className: `w-11 h-6 rounded-full transition-colors relative ${settings.bluetoothSoundFeedback ?? true ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"}`,
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${settings.bluetoothSoundFeedback ?? true ? "translate-x-5.5 rtl:-translate-x-5.5" : "translate-x-0.5 rtl:-translate-x-0.5"}` })
											})]
										})
									]
								})
							]
						}),
						activeTab === "test" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-black text-slate-900 dark:text-white",
										children: isAr ? "جرب قارئ الباركود دابا" : "Live Hardware Scan Testing Area"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-slate-500 text-[11px] leading-relaxed",
										children: isAr ? "وجّه قارئ البلوتوث لشي سلعة وضغط الزر، ولا كتب باركود هنا وضغط \"تجربة السكان\" باش تشوف السرعة وصوت بيب." : "Point your paired Bluetooth scanner at any barcode, or type a code and click Test Scan."
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative flex-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												"data-barcode-allow-input": "true",
												value: testInput,
												onChange: (e) => setTestInput(e.target.value),
												onKeyDown: (e) => {
													if (e.key === "Enter") {
														e.preventDefault();
														handleSimulateTestScan();
													}
												},
												placeholder: isAr ? "الباركود غادي يبان هنا..." : "Scanned code appears here...",
												className: "w-full text-base font-mono font-bold px-4 py-2.5 bg-white dark:bg-slate-800 border-2 border-blue-500 rounded-xl text-slate-900 dark:text-white focus:outline-hidden"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "absolute end-3 top-1/2 -translate-y-1/2 text-blue-600",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className: "w-4 h-4 animate-pulse" })
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: handleSimulateTestScan,
											className: "px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black flex items-center gap-1.5 shrink-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تجربة السكان" : "Test Scan" })]
										})]
									})
								]
							}), lastScan && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 space-y-3 animate-in fade-in",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-black text-blue-900 dark:text-blue-200",
											children: isAr ? "نتيجة آخر مسح:" : "Last Scan Result:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] font-mono text-blue-600 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-full border border-blue-200",
											children: lastScan.timestamp
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-3 gap-2 text-center text-xs",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-2 rounded-xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-blue-900",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-slate-400 text-[10px]",
													children: isAr ? "الباركود" : "Barcode"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-mono font-bold text-slate-900 dark:text-white truncate",
													children: lastScan.barcode
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-2 rounded-xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-blue-900",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-slate-400 text-[10px]",
													children: isAr ? "المدة" : "Duration"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-mono font-bold text-emerald-600 tabular-nums",
													children: [lastScan.durationMs, "ms"]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-2 rounded-xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-blue-900",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-slate-400 text-[10px]",
													children: isAr ? "السرعة" : "Speed"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "font-mono font-bold text-blue-600 tabular-nums",
													children: [lastScan.speedMsPerChar, "ms/c"]
												})]
											})
										]
									}),
									matchedProduct ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-800 flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-3",
											children: [matchedProduct.image && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
												src: matchedProduct.image,
												alt: "",
												className: "w-10 h-10 object-cover rounded-lg"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-bold text-slate-900 dark:text-white",
												children: isAr ? matchedProduct.name : matchedProduct.nameEn
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-emerald-600 font-bold tabular-nums",
												children: [
													matchedProduct.price.toFixed(2),
													" ",
													currencySymbol,
													" · ",
													isAr ? "فـ الستوك" : "In stock",
													": ",
													matchedProduct.stock
												]
											})] })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												addToCart(matchedProduct);
												if (settings.bluetoothSoundFeedback !== false) playSound("beep");
											},
											className: "px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1 shadow-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "زيد للسلة" : "Add to Cart" })]
										})]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2 font-bold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سلعة جديدة - هاد الباركود باقي ما تسجّل" : "Barcode not found in catalog" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												onClose();
												window.dispatchEvent(new CustomEvent("kadi:open-quick-new-barcode", { detail: {
													barcode: lastScan.barcode,
													sourceContext: "global"
												} }));
											},
											className: "px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackagePlus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "دخل اسمها و ثمنها" : "Add Product" })]
										})]
									})
								]
							})]
						}),
						activeTab === "guide" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "font-black text-slate-900 dark:text-white text-sm",
									children: isAr ? "كيفاش تربط أي قارئ باركود بلوتوث مع Kadi POS:" : "How to Pair Any Bluetooth Scanner:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ol", {
									className: "space-y-2 list-decimal list-inside text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: isAr ? "شعل القارئ وضغط مطولاً على الزر ديالو ولا سكاني باركود \"Bluetooth HID Mode\" من الكتيب ديالو." : "Power on scanner and put it into Bluetooth HID Keyboard pairing mode." }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: isAr ? "حل البلوتوث فـ التيليفون / التابليت / البيسي وربط مع القارئ (بحال Eyoyo، Netum، Tera، Zebra)." : "Open Bluetooth settings on your phone/tablet/PC and pair with the scanner." }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
											className: "text-emerald-600 dark:text-emerald-400",
											children: isAr ? "خدم نيشان بلا أنترنت: " : "Works Offline Everywhere: "
										}), isAr ? "ملي تكون فـ شاشة البيع، المخزون، ولا تصوير الفاتورة — غير سكاني السلعة! غادي دير \"بيب\" وتتعمر راسها، وإلا كانت سلعة جديدة غتطلع ليك نافذة \"سلعة جديدة - دخل اسمها و ثمنها\"." : "Scan directly in Sale, Inventory, or Invoice Scan screen with instant beep feedback."] })
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-center space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] font-bold text-slate-500",
									children: isAr ? "خدام مع جميع القارئات الليزرية والبلوتوث:" : "Compatible with All HID & BLE Scanners:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap justify-center gap-2 text-xs font-mono font-bold text-slate-700 dark:text-slate-300",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Zebra" }),
										" · ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Honeywell" }),
										" · ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Eyoyo" }),
										" · ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Netum" }),
										" · ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Inateck" }),
										" · ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Tera" }),
										" · ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Datalogic" })
									]
								})]
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/60 flex items-center justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5 text-[11px] text-slate-500 font-bold",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-3.5 h-3.5 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: scannerStatus.pairedDevice ? isAr ? `مربوط: ${scannerStatus.pairedDevice.name}` : `Paired: ${scannerStatus.pairedDevice.name}` : isAr ? "وضع HID شغال فـ الخلفية بلا أنترنت" : "HID listener active offline" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "px-5 py-2 text-xs font-black bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md transition-all",
						children: isAr ? "صافي / سد" : "Done"
					})]
				})
			]
		})
	});
};
// src/components/settings/BranchManagementSection.tsx
var BranchManagementSection = () => {
	const { branches, activeBranchId, setActiveBranchId, addBranch, updateBranch, deleteBranch, branchTransfers, transferStockBetweenBranches, syncBranchData, isSyncing, lastSyncTime, orders, products, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [showAddEditModal, setShowAddEditModal] = (0, import_react.useState)(false);
	const [editingBranch, setEditingBranch] = (0, import_react.useState)(null);
	const [showTransferModal, setShowTransferModal] = (0, import_react.useState)(false);
	const [showTransfersHistory, setShowTransfersHistory] = (0, import_react.useState)(false);
	const [syncToast, setSyncToast] = (0, import_react.useState)(null);
	const [deletingBranch, setDeletingBranch] = (0, import_react.useState)(null);
	const [formName, setFormName] = (0, import_react.useState)("");
	const [formNameEn, setFormNameEn] = (0, import_react.useState)("");
	const [formCode, setFormCode] = (0, import_react.useState)("");
	const [formCity, setFormCity] = (0, import_react.useState)("صفرو");
	const [formAddress, setFormAddress] = (0, import_react.useState)("");
	const [formPhone, setFormPhone] = (0, import_react.useState)("");
	const [formManager, setFormManager] = (0, import_react.useState)("");
	const [formIsMain, setFormIsMain] = (0, import_react.useState)(false);
	const [transferProductId, setTransferProductId] = (0, import_react.useState)("");
	const [transferFromBranchId, setTransferFromBranchId] = (0, import_react.useState)(activeBranchId);
	const [transferToBranchId, setTransferToBranchId] = (0, import_react.useState)(branches.find((b) => b.id !== activeBranchId)?.id || "");
	const [transferQuantity, setTransferQuantity] = (0, import_react.useState)(1);
	const [transferNotes, setTransferNotes] = (0, import_react.useState)("");
	const [transferError, setTransferError] = (0, import_react.useState)(null);
	const openAddModal = () => {
		setEditingBranch(null);
		setFormName("");
		setFormNameEn("");
		setFormCode(`BR-0${branches.length + 1}`);
		setFormCity("صفرو");
		setFormAddress("");
		setFormPhone("+212 5 ");
		setFormManager("");
		setFormIsMain(false);
		setShowAddEditModal(true);
	};
	const openEditModal = (b) => {
		setEditingBranch(b);
		setFormName(b.name);
		setFormNameEn(b.nameEn || "");
		setFormCode(b.code);
		setFormCity(b.city);
		setFormAddress(b.address);
		setFormPhone(b.phone);
		setFormManager(b.managerName);
		setFormIsMain(b.isMain);
		setShowAddEditModal(true);
	};
	const handleSaveBranch = (e) => {
		e.preventDefault();
		if (!formName.trim() || !formCode.trim()) return;
		if (editingBranch) updateBranch(editingBranch.id, {
			name: formName.trim(),
			nameEn: formNameEn.trim() || formName.trim(),
			code: formCode.trim().toUpperCase(),
			city: formCity.trim(),
			address: formAddress.trim(),
			phone: formPhone.trim(),
			managerName: formManager.trim(),
			isMain: formIsMain
		});
		else addBranch({
			name: formName.trim(),
			nameEn: formNameEn.trim() || formName.trim(),
			code: formCode.trim().toUpperCase(),
			city: formCity.trim(),
			address: formAddress.trim(),
			phone: formPhone.trim(),
			managerName: formManager.trim() || "مدير الفرع",
			isMain: formIsMain,
			status: "active"
		});
		setShowAddEditModal(false);
	};
	const handleManualSync = async () => {
		const res = await syncBranchData();
		setSyncToast(res.message);
		setTimeout(() => setSyncToast(null), 3e3);
	};
	const handleExecuteTransfer = (e) => {
		e.preventDefault();
		setTransferError(null);
		if (!transferProductId) {
			setTransferError(isAr ? "يرجى اختيار المنتج المطلوب تحويله" : "Please select a product");
			return;
		}
		if (transferFromBranchId === transferToBranchId) {
			setTransferError(isAr ? "لا يمكن التحويل إلى نفس الفرع" : "Source and destination branches cannot be identical");
			return;
		}
		if (transferQuantity <= 0) {
			setTransferError(isAr ? "الكمية يجب أن تكون أكبر من صفر" : "Quantity must be positive");
			return;
		}
		if (transferStockBetweenBranches(transferProductId, transferFromBranchId, transferToBranchId, transferQuantity, transferNotes)) {
			setShowTransferModal(false);
			setTransferNotes("");
			setTransferQuantity(1);
		} else setTransferError(isAr ? "فشل إتمام التحويل، يرجى التحقق من توفر المخزون" : "Failed to transfer stock");
	};
	const selectedProduct = products.find((p) => p.id === transferProductId);
	const fromBranchObj = branches.find((b) => b.id === transferFromBranchId);
	const currentFromStock = selectedProduct ? selectedProduct.branchStocks?.[transferFromBranchId] !== void 0 ? selectedProduct.branchStocks[transferFromBranchId] : selectedProduct.stock : 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6 max-w-4xl",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "w-5 h-5 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "font-extrabold text-base text-slate-900 dark:text-white",
						children: isAr ? "إدارة الفروع المتعددة ومزامنة المخزون (Multi-Branch)" : "Multi-Branch & Stock Sync"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
					children: isAr ? "إنشاء الفروع (صفرو، فاس...)، تتبع المبيعات والمخزون مستقلاً لكل فرع، وتحويل البضائع مع مزامنة سحابية مركزية." : "Independent branch management, per-branch sales & inventory metrics, and cloud synchronization."
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2 shrink-0",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleManualSync,
							disabled: isSyncing,
							className: "px-3.5 py-2 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition-colors flex items-center gap-2 shadow-2xs disabled:opacity-50",
							title: isAr ? "مزامنة بيانات الفروع مع السحابة" : "Sync branch data",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 ${isSyncing ? "animate-spin text-emerald-600" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSyncing ? isAr ? "جارِ المزامنة..." : "Syncing..." : isAr ? "مزامنة الفروع الآن" : "Sync All Branches" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowTransferModal(true),
							className: "px-3.5 py-2 text-xs font-bold rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 transition-colors flex items-center gap-2 shadow-2xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeftRight, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحويل مخزون بين الفروع" : "Transfer Stock" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: openAddModal,
							className: "px-3.5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1.5 shadow-2xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة فرع جديد" : "Add Branch" })]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 text-xs",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "font-semibold text-slate-700 dark:text-slate-300",
						children: [
							isAr ? "حالة شبكة الفروع:" : "Branch Network Status:",
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
								className: "text-emerald-600 dark:text-emerald-400",
								children: isAr ? "متصلة ومحدثة مع السحابة" : "Online & Connected"
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "text-[11px] text-slate-500 font-mono",
					children: [
						isAr ? "آخر مزامنة:" : "Last sync:",
						" ",
						lastSyncTime
					]
				})]
			}),
			syncToast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-3 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: syncToast })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4",
				children: branches.map((b) => {
					const isActive = b.id === activeBranchId;
					const branchOrders = orders.filter((o) => o.branchId === b.id);
					const branchRevenue = branchOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-4 rounded-2xl border transition-all relative flex flex-col justify-between ${isActive ? "border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 ring-2 ring-emerald-500/20 shadow-xs" : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start justify-between gap-2 mb-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-2 py-0.5 rounded text-[10px] font-mono font-black bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200",
											children: b.code
										}), b.isMain && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
											children: isAr ? "الفرع الرئيسي" : "HQ Main"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
										className: "font-extrabold text-sm text-slate-900 dark:text-white mt-1 truncate",
										children: b.name
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => openEditModal(b),
										className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800",
										title: isAr ? "تعديل بيانات الفرع" : "Edit",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pen, { className: "w-3.5 h-3.5" })
									}), !b.isMain && branches.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setDeletingBranch(b),
										className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30",
										title: isAr ? "حذف الفرع" : "Delete",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1 text-xs text-slate-600 dark:text-slate-400 mb-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-3.5 h-3.5 text-slate-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: b.managerName
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3.5 h-3.5 text-slate-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono text-[11px]",
											children: b.phone
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, { className: "w-3.5 h-3.5 text-slate-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[11px] truncate",
											children: b.address
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs mb-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block text-[10px] text-slate-400",
									children: isAr ? "المبيعات" : "Sales"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-extrabold text-slate-900 dark:text-white tabular-nums",
									children: [
										branchRevenue.toFixed(2),
										" ",
										currencySymbol
									]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block text-[10px] text-slate-400",
									children: isAr ? "الفواتير" : "Orders"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-extrabold text-slate-900 dark:text-white tabular-nums",
									children: branchOrders.length
								})] })]
							})
						] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "pt-2 border-t border-slate-100 dark:border-slate-800",
							children: isActive ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "w-full py-1.5 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الفرع النشط الحالي لنقطة البيع" : "Currently Active Branch" })]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									saveBranchKey(getBranchKeyFromPosBranchId(b.id));
									setActiveBranchId(b.id);
								},
								className: "w-full py-1.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 hover:border-emerald-400 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors",
								children: isAr ? "التبديل والبيع من هذا الفرع" : "Switch to this branch"
							})
						})]
					}, b.id);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex items-center justify-between pt-2",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => setShowTransfersHistory(!showTransfersHistory),
					className: "text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: showTransfersHistory ? isAr ? "إخفاء سجل التحويلات السابقة" : "Hide transfer logs" : isAr ? `عرض سجل التحويلات السابقة بين الفروع (${branchTransfers.length})` : `View Transfer Logs (${branchTransfers.length})` })]
				})
			}),
			showTransfersHistory && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl animate-in fade-in",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
					className: "w-full text-xs text-left rtl:text-right",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
						className: "bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-800",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								className: "p-3",
								children: isAr ? "رقم التحويل" : "Ref"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								className: "p-3",
								children: isAr ? "التاريخ" : "Date"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								className: "p-3",
								children: isAr ? "من فرع" : "From"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								className: "p-3",
								children: isAr ? "إلى فرع" : "To"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								className: "p-3",
								children: isAr ? "السلعة / الكمية" : "Item / Qty"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								className: "p-3",
								children: isAr ? "الحالة" : "Status"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								className: "p-3",
								children: isAr ? "ملاحظات" : "Notes"
							})
						] })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
						className: "divide-y divide-slate-100 dark:divide-slate-800",
						children: branchTransfers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
							colSpan: 7,
							className: "p-6 text-center text-slate-400",
							children: isAr ? "لا توجد تحويلات سابقة مسجلة" : "No transfers yet"
						}) }) : branchTransfers.map((tr) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
							className: "hover:bg-slate-50 dark:hover:bg-slate-800/40",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: "p-3 font-mono font-bold text-emerald-600 dark:text-emerald-400",
									children: tr.transferNumber
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: "p-3 text-slate-500 font-mono",
									children: new Date(tr.date).toLocaleDateString()
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: "p-3 font-semibold text-slate-800 dark:text-slate-200",
									children: tr.fromBranchName
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: "p-3 font-semibold text-slate-800 dark:text-slate-200",
									children: tr.toBranchName
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
									className: "p-3 font-bold text-slate-900 dark:text-white",
									children: [
										tr.productName,
										" (",
										tr.quantity,
										" ",
										tr.unit,
										")"
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: "p-3",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
										children: isAr ? "مكتمل" : "Completed"
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: "p-3 text-slate-500 text-[11px]",
									children: tr.notes || "—"
								})
							]
						}, tr.id))
					})]
				})
			}),
			showAddEditModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSaveBranch,
					className: "w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: editingBranch ? isAr ? "تعديل بيانات الفرع" : "Edit Branch" : isAr ? "إضافة فرع جديد" : "New Branch" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowAddEditModal(false),
								className: "text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "اسم الفرع (بالعربية) *" : "Branch Name (AR) *"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								required: true,
								placeholder: "مثال: فرع صفرو - حي بن صفار",
								value: formName,
								onChange: (e) => setFormName(e.target.value),
								className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "رمز الفرع (Code) *" : "Branch Code *"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								required: true,
								placeholder: "SEF-02",
								value: formCode,
								onChange: (e) => setFormCode(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono font-bold uppercase bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "المدينة *" : "City *"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								required: true,
								placeholder: "صفرو / فاس",
								value: formCity,
								onChange: (e) => setFormCity(e.target.value),
								className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "اسم مدير الفرع" : "Branch Manager"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								placeholder: "الحاج التهامي",
								value: formManager,
								onChange: (e) => setFormManager(e.target.value),
								className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: isAr ? "العنوان التفصيلي" : "Address"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							placeholder: "شارع الحسن الثاني، قرب باب المقام، صفرو",
							value: formAddress,
							onChange: (e) => setFormAddress(e.target.value),
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: isAr ? "رقم الهاتف" : "Phone"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							placeholder: "+212 5 35 66 12 84",
							value: formPhone,
							onChange: (e) => setFormPhone(e.target.value),
							className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								id: "isMainCheckbox",
								checked: formIsMain,
								onChange: (e) => setFormIsMain(e.target.checked),
								className: "w-4 h-4 text-emerald-600 rounded"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								htmlFor: "isMainCheckbox",
								className: "text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer",
								children: isAr ? "تعيين هذا الفرع كمقر رئيسي (HQ)" : "Set as Main Headquarter"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowAddEditModal(false),
								className: "flex-1 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "flex-1 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl",
								children: isAr ? "حفظ الفرع" : "Save Branch"
							})]
						})
					]
				})
			}),
			showTransferModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleExecuteTransfer,
					className: "w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeftRight, { className: "w-5 h-5 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحويل مخزون بين الفروع" : "Transfer Stock Between Branches" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowTransferModal(false),
								className: "text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: isAr ? "اختر المنتج المطلوب تحويله *" : "Product to transfer *"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
							required: true,
							value: transferProductId,
							onChange: (e) => setTransferProductId(e.target.value),
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: "",
								children: isAr ? "-- حدد منتجاً من المخزون --" : "-- Select Product --"
							}), products.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
								value: p.id,
								children: [
									p.name,
									" (المخزون الإجمالي: ",
									p.stock,
									" ",
									p.unitType,
									")"
								]
							}, p.id))]
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "من فرع (المُرسِل)" : "From Branch"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: transferFromBranchId,
								onChange: (e) => setTransferFromBranchId(e.target.value),
								className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl",
								children: branches.map((b) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
									value: b.id,
									children: [
										b.code,
										" - ",
										b.name
									]
								}, b.id))
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "إلى فرع (المُستلِم)" : "To Branch"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: transferToBranchId,
								onChange: (e) => setTransferToBranchId(e.target.value),
								className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl",
								children: branches.map((b) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
									value: b.id,
									children: [
										b.code,
										" - ",
										b.name
									]
								}, b.id))
							})] })]
						}),
						selectedProduct && fromBranchObj && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-xs text-blue-900 dark:text-blue-300 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المخزون المتوفر في الفرع المُرسِل:" : "Available in source branch:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
								className: "font-mono tabular-nums",
								children: [
									currentFromStock,
									" ",
									selectedProduct.unitType
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: isAr ? "الكمية المراد نقلها" : "Quantity"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							min: .1,
							step: "any",
							max: currentFromStock > 0 ? currentFromStock : void 0,
							required: true,
							value: transferQuantity,
							onChange: (e) => setTransferQuantity(parseFloat(e.target.value) || 0),
							className: "w-full px-3 py-2 text-base font-bold font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: isAr ? "ملاحظات التحويل (اختياري)" : "Transfer Notes"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							placeholder: isAr ? "مثال: تعويض نقص زيت الزيتون بفرع فاس" : "e.g. Weekly replenishment",
							value: transferNotes,
							onChange: (e) => setTransferNotes(e.target.value),
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						transferError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs text-rose-600 font-bold flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: transferError })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowTransferModal(false),
								className: "flex-1 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "flex-1 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm",
								children: isAr ? "تأكيد ونقل البضاعة" : "Confirm Transfer"
							})]
						})
					]
				})
			}),
			deletingBranch && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs",
				onClick: () => setDeletingBranch(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95 duration-150",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-extrabold text-sm text-slate-900 dark:text-white",
							children: isAr ? "حذف الفرع" : "Delete Branch"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-600 dark:text-slate-400 mt-1",
							children: isAr ? `هل أنت متأكد من حذف "${deletingBranch.name}"؟` : `Are you sure you want to delete "${deletingBranch.name}"?`
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-end gap-2 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setDeletingBranch(null),
							className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
							children: isAr ? "إلغاء" : "Cancel"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								deleteBranch(deletingBranch.id);
								setDeletingBranch(null);
							},
							className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs",
							children: isAr ? "تأكيد الحذف" : "Delete"
						})]
					})]
				})
			})
		]
	});
};
// src/components/settings/ActivityLogSection.tsx
var ActivityLogSection = () => {
	const { activityLogs, clearActivityLogs, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [selectedCategory, setSelectedCategory] = (0, import_react.useState)("all");
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [confirmingClear, setConfirmingClear] = (0, import_react.useState)(false);
	const filteredLogs = (0, import_react.useMemo)(() => {
		return activityLogs.filter((log) => {
			if (selectedCategory !== "all" && log.category !== selectedCategory) return false;
			if (searchQuery.trim()) {
				const query = searchQuery.trim().toLowerCase();
				const inTitle = log.title.toLowerCase().includes(query);
				const inDesc = log.description.toLowerCase().includes(query);
				const inActor = log.actor.toLowerCase().includes(query);
				const inMeta = log.metadata ? JSON.stringify(log.metadata).toLowerCase().includes(query) : false;
				return inTitle || inDesc || inActor || inMeta;
			}
			return true;
		});
	}, [
		activityLogs,
		selectedCategory,
		searchQuery
	]);
	const stats = (0, import_react.useMemo)(() => {
		let largeSalesCount = 0;
		let largeSalesTotal = 0;
		let inventoryCount = 0;
		let loginsCount = 0;
		activityLogs.forEach((log) => {
			if (log.category === "sale_large") {
				largeSalesCount++;
				if (log.amount) largeSalesTotal += log.amount;
			} else if (log.category === "inventory_major") inventoryCount++;
			else if (log.category === "auth_login") loginsCount++;
		});
		return {
			total: activityLogs.length,
			largeSalesCount,
			largeSalesTotal,
			inventoryCount,
			loginsCount
		};
	}, [activityLogs]);
	const handleExportCsv = () => {
		const headers = [
			"التاريخ والوقت",
			"التصنيف",
			"العملية",
			"التفاصيل",
			"المستخدم",
			"الدور",
			"المبلغ"
		];
		const rows = filteredLogs.map((log) => [
			`"${new Date(log.timestamp).toLocaleString("ar-MA")}"`,
			`"${log.category}"`,
			`"${log.title.replace(/"/g, "\"\"")}"`,
			`"${log.description.replace(/"/g, "\"\"")}"`,
			`"${log.actor}"`,
			`"${log.actorRole === "manager" ? "مدير" : "كاشير"}"`,
			log.amount ? log.amount : ""
		]);
		const csvContent = "﻿" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
		const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `kadi_activity_log_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`;
		link.click();
		URL.revokeObjectURL(url);
	};
	const handleClear = () => {
		clearActivityLogs();
		setConfirmingClear(false);
	};
	const getCategoryDetails = (cat) => {
		switch (cat) {
			case "auth_login": return {
				label: isAr ? "تسجيل دخول" : isFr ? "Connexion" : "Login",
				icon: LogIn,
				colorClass: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900/60"
			};
			case "sale_large": return {
				label: isAr ? "مبيعات كبرى" : isFr ? "Grande vente" : "Large Sale",
				icon: TrendingUp,
				colorClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-900/60"
			};
			case "inventory_major": return {
				label: isAr ? "تعديل مخزون" : isFr ? "Stock majeur" : "Stock Adj",
				icon: PackageCheck,
				colorClass: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-900/60"
			};
			case "settings_change": return {
				label: isAr ? "إعدادات المنشأة" : isFr ? "Paramètres" : "Settings",
				icon: Settings,
				colorClass: "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 border-purple-200 dark:border-purple-900/60"
			};
			default: return {
				label: isAr ? "نظام" : "System",
				icon: ShieldCheck,
				colorClass: "text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
			};
		}
	};
	const formatRelativeTime = (isoString) => {
		try {
			const date = new Date(isoString);
			const diffMs = (/* @__PURE__ */ new Date()).getTime() - date.getTime();
			const diffMins = Math.floor(diffMs / 6e4);
			const diffHours = Math.floor(diffMins / 60);
			const diffDays = Math.floor(diffHours / 24);
			if (diffMins < 1) return isAr ? "الآن" : "Just now";
			if (diffMins < 60) return isAr ? `منذ ${diffMins} دقيقة` : `${diffMins}m ago`;
			if (diffHours < 24) return isAr ? `منذ ${diffHours} ساعة` : `${diffHours}h ago`;
			if (diffDays === 1) return isAr ? "أمس" : "Yesterday";
			if (diffDays < 7) return isAr ? `منذ ${diffDays} أيام` : `${diffDays}d ago`;
			return date.toLocaleDateString(isAr ? "ar-MA" : "fr-FR", {
				month: "short",
				day: "numeric",
				hour: "2-digit",
				minute: "2-digit"
			});
		} catch {
			return isoString;
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 border border-emerald-100 dark:border-emerald-900/50",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardList, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
						className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سجل النشاطات والعمليات الرقابية" : "Audit & Activity Log" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400",
							children: activityLogs.length
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500",
						children: isAr ? "توثيق آلي لأهم العمليات (تسجيل الدخول، مبيعات كبرى، وتعديلات المخزون الجوهرية)" : "Automated audit trail for logins, large sales, and major inventory changes"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleExportCsv,
						disabled: filteredLogs.length === 0,
						className: "flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors disabled:opacity-40",
						title: isAr ? "تحميل كملف CSV" : "Export CSV",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير CSV" : "Export CSV" })]
					}), activityLogs.length > 0 && (confirmingClear ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-2 py-1 rounded-xl",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: handleClear,
							className: "px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold",
							children: isAr ? "تأكيد المسح" : "Confirm"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setConfirmingClear(false),
							className: "px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold",
							children: isAr ? "إلغاء" : "Cancel"
						})]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setConfirmingClear(true),
						className: "flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-colors",
						title: isAr ? "تفريغ السجل" : "Clear Log",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "hidden sm:inline",
							children: isAr ? "تفريغ" : "Clear"
						})]
					}))]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 sm:grid-cols-4 gap-2.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[10px] font-semibold text-slate-500 flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardList, { className: "w-3 h-3 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إجمالي الأحداث" : "Total Events" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-base font-black text-slate-900 dark:text-white mt-1 tabular-nums font-mono",
							children: stats.total
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[10px] font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogIn, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيلات الدخول" : "User Logins" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-base font-black text-blue-700 dark:text-blue-300 mt-1 tabular-nums font-mono",
							children: stats.loginsCount
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مبيعات كبرى" : "Large Sales" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-base font-black text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums font-mono flex items-baseline gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: stats.largeSalesCount }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[10px] font-semibold opacity-80",
								children: [
									"(",
									stats.largeSalesTotal.toFixed(0),
									" ",
									currencySymbol,
									")"
								]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[10px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageCheck, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حركات مخزون جوهرية" : "Stock Movements" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-base font-black text-amber-700 dark:text-amber-300 mt-1 tabular-nums font-mono",
							children: stats.inventoryCount
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin",
					children: [
						{
							id: "all",
							label: isAr ? "الكل" : "All",
							count: activityLogs.length
						},
						{
							id: "auth_login",
							label: isAr ? "تسجيل دخول" : "Logins",
							count: stats.loginsCount
						},
						{
							id: "sale_large",
							label: isAr ? "مبيعات كبرى" : "Large Sales",
							count: stats.largeSalesCount
						},
						{
							id: "inventory_major",
							label: isAr ? "المخزون" : "Stock",
							count: stats.inventoryCount
						},
						{
							id: "settings_change",
							label: isAr ? "الإعدادات" : "Settings",
							count: activityLogs.filter((l) => l.category === "settings_change").length
						}
					].map((tab) => {
						const isActive = selectedCategory === tab.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setSelectedCategory(tab.id),
							className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 ${isActive ? "bg-emerald-600 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tab.label }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: `px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${isActive ? "bg-white/25 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400"}`,
								children: tab.count
							})]
						}, tab.id);
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative min-w-[200px]",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "absolute right-3 rtl:right-3 rtl:left-auto left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: searchQuery,
							onChange: (e) => setSearchQuery(e.target.value),
							placeholder: isAr ? "بحث في السجل بالاسم، العملية، الفاتورة..." : "Search logs...",
							className: "w-full py-1.5 px-8 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
						}),
						searchQuery && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setSearchQuery(""),
							className: "absolute left-2.5 rtl:left-2.5 rtl:right-auto right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600",
							children: "×"
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "space-y-2.5 max-h-[460px] overflow-y-auto pr-1",
				children: filteredLogs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-center py-10 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardList, { className: "w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-bold text-slate-600 dark:text-slate-400",
							children: isAr ? "لا توجد أنشطة مسجلة في هذا التصنيف" : "No activity logs found for this filter"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-slate-400 mt-1",
							children: isAr ? "يتم توثيق تسجيلات الدخول والمبيعات الكبيرة وتعديلات المخزون آلياً فور حدوثها" : "Operations are automatically logged as they happen"
						})
					]
				}) : filteredLogs.map((log) => {
					const cat = getCategoryDetails(log.category);
					const CatIcon = cat.icon;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col sm:flex-row sm:items-start justify-between gap-3 group",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start gap-3 flex-1 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5 ${cat.colorClass}`,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CatIcon, { className: "w-4 h-4" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1 flex-1 min-w-0",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-extrabold text-xs text-slate-900 dark:text-white",
												children: log.title
											}),
											log.severity === "success" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-1.5 py-0.5 text-[9px] font-bold rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300",
												children: isAr ? "ناجحة" : "Success"
											}),
											log.severity === "warning" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-1.5 py-0.5 text-[9px] font-bold rounded-md bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300",
												children: isAr ? "تنبيه" : "Alert"
											}),
											log.amount && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-extrabold text-xs text-emerald-600 dark:text-emerald-400 tabular-nums",
												children: [
													log.amount.toFixed(2),
													" ",
													currencySymbol
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-600 dark:text-slate-300 leading-relaxed",
										children: log.description
									}),
									log.metadata && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-1.5 pt-1",
										children: [
											log.metadata.orderNumber && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2 py-0.5 text-[10px] font-mono font-bold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
												children: log.metadata.orderNumber
											}),
											log.metadata.productName && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "px-2 py-0.5 text-[10px] font-semibold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
												children: ["📦 ", log.metadata.productName]
											}),
											log.metadata.quantityChange !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: `px-2 py-0.5 text-[10px] font-mono font-bold rounded-md ${log.metadata.quantityChange > 0 ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"}`,
												children: [log.metadata.quantityChange > 0 ? "+" : "", log.metadata.quantityChange]
											}),
											log.metadata.details && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[10px] text-slate-400",
												children: ["· ", log.metadata.details]
											})
										]
									})
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1 shrink-0 text-start sm:text-end pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-3 h-3 text-slate-400" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: log.actor }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-[9px] text-slate-400 font-normal",
										children: [
											"(",
											log.actorRole === "manager" ? isAr ? "مدير" : "Manager" : isAr ? "كاشير" : "Cashier",
											")"
										]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[10px] text-slate-400 tabular-nums flex items-center gap-1 mt-0.5",
								title: new Date(log.timestamp).toLocaleString(isAr ? "ar-MA" : "fr-FR"),
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-2.5 h-2.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatRelativeTime(log.timestamp) })]
							})]
						})]
					}, log.id);
				})
			})
		]
	});
};
// src/components/settings/GoogleWorkspaceSyncSection.tsx
var GoogleWorkspaceSyncSection = () => {
	const { settings, updateSettings, buildCompleteUnifiedBackupObject, importDatabaseJson, importUnifiedCatalogFile, orders, expenses, products, categories, customers, creditTransactions, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [wsUser, setWsUser] = (0, import_react.useState)(null);
	const [needsAuth, setNeedsAuth] = (0, import_react.useState)(() => !getWorkspaceAccessToken());
	const [isLoggingIn, setIsLoggingIn] = (0, import_react.useState)(false);
	const [folderId, setFolderId] = (0, import_react.useState)(settings.driveBackupFolderId);
	const [driveFiles, setDriveFiles] = (0, import_react.useState)([]);
	const [isLoadingFiles, setIsLoadingFiles] = (0, import_react.useState)(false);
	const [isBusy, setIsBusy] = (0, import_react.useState)(false);
	const [statusBanner, setStatusBanner] = (0, import_react.useState)(null);
	const [pendingAction, setPendingAction] = (0, import_react.useState)(null);
	const [schedEnabled, setSchedEnabled] = (0, import_react.useState)(settings.scheduledReportEnabled ?? false);
	const [schedEmail, setSchedEmail] = (0, import_react.useState)(settings.scheduledReportEmail || settings.email || "");
	const [schedFreq, setSchedFreq] = (0, import_react.useState)(settings.scheduledReportFrequency || "weekly");
	const [schedAutoDrive, setSchedAutoDrive] = (0, import_react.useState)(settings.scheduledReportAutoDrive ?? false);
	const loadDriveFiles = (0, import_react.useCallback)(async (preferredFolderId) => {
		if (!getWorkspaceAccessToken()) {
			setNeedsAuth(true);
			return;
		}
		setIsLoadingFiles(true);
		try {
			const ensuredId = await ensureKadiDriveFolder(preferredFolderId || folderId);
			if (ensuredId !== folderId) {
				setFolderId(ensuredId);
				updateSettings({ driveBackupFolderId: ensuredId });
			}
			const files = await listDriveFolderFiles(ensuredId);
			setDriveFiles(files);
			setNeedsAuth(false);
		} catch (err) {
			const msg = err instanceof Error ? err.message : "";
			if (msg === "AUTH_REQUIRED" || msg === "AUTH_EXPIRED") setNeedsAuth(true);
			else setStatusBanner({
				type: "error",
				text: msg || (isAr ? "تعذر تحميل ملفات Google Drive" : "Failed to load Google Drive files")
			});
		} finally {
			setIsLoadingFiles(false);
		}
	}, [
		folderId,
		updateSettings,
		isAr
	]);
	(0, import_react.useEffect)(() => {
		const unsub = initGoogleWorkspaceAuth((user) => {
			setWsUser(user);
			setNeedsAuth(false);
			if (!schedEmail && user.email) setSchedEmail(user.email);
		}, () => {
			setNeedsAuth(true);
		});
		return () => unsub();
	}, [schedEmail]);
	const handleGoogleSignIn = async () => {
		setIsLoggingIn(true);
		setStatusBanner(null);
		try {
			const { user, redirected } = await signInWithGoogleWorkspace();
			if (redirected || !user) {
				setStatusBanner({
					type: "success",
					text: isAr ? "جاري التحويل لصفحة تسجيل الدخول بـ Google..." : "Redirecting to Google Sign-In..."
				});
				return;
			}
			setWsUser(user);
			setNeedsAuth(false);
			if (!schedEmail && user.email) setSchedEmail(user.email);
			await loadDriveFiles(folderId);
			setStatusBanner({
				type: "success",
				text: isAr ? `تم الاتصال بحساب Google (${user.email || "متصل"}) بنجاح` : `Connected to Google (${user.email || "active"})`
			});
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Google Sign-In failed";
			setStatusBanner({
				type: "error",
				text: formatFriendlySyncError(msg, isAr)
			});
		} finally {
			setIsLoggingIn(false);
		}
	};
	const handleGoogleSignOut = async () => {
		await signOutGoogleWorkspace();
		setWsUser(null);
		setNeedsAuth(true);
		setDriveFiles([]);
		setStatusBanner({
			type: "success",
			text: isAr ? "تم قطع الاتصال بحساب Google Workspace" : "Disconnected from Google Workspace"
		});
	};
	const handleSaveSchedulePrefs = () => {
		updateSettings({
			scheduledReportEnabled: schedEnabled,
			scheduledReportEmail: schedEmail.trim(),
			scheduledReportFrequency: schedFreq,
			scheduledReportAutoDrive: schedAutoDrive
		});
		setStatusBanner({
			type: "success",
			text: isAr ? "تم حفظ إعدادات التقارير التلقائية والمزامنة" : "Scheduled report settings saved"
		});
		setTimeout(() => setStatusBanner(null), 3500);
	};
	const executeConfirmedAction = async () => {
		if (!pendingAction) return;
		const action = pendingAction;
		setPendingAction(null);
		setIsBusy(true);
		setStatusBanner(null);
		try {
			if (action.type === "upload_backup") {
				const ensuredId = await ensureKadiDriveFolder(folderId);
				const backupObj = await buildCompleteUnifiedBackupObject();
				const stats = computeCompleteBackupStats(backupObj);
				const filename = `KadiPOS_Backup_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`;
				await uploadFileToDriveFolder({
					folderId: ensuredId,
					filename,
					content: JSON.stringify(backupObj, null, 2),
					mimeType: "application/json"
				});
				updateSettings({
					driveBackupFolderId: ensuredId,
					lastBackupAt: (/* @__PURE__ */ new Date()).toISOString()
				});
				await loadDriveFiles(ensuredId);
				setStatusBanner({
					type: "success",
					text: isAr ? `تم رفع النسخة الاحتياطية الكاملة (${filename}: ${stats.ordersCount} فاتورة · ${stats.productsCount} سلعة · ${stats.creditTransactionsCount} عملية كريدي · ${stats.ocrScansCount} صورة فاتورة) إلى "${BACKUP_FOLDER_NAME}"` : `Uploaded complete JSON backup (${filename}) to "${BACKUP_FOLDER_NAME}"`
				});
			} else if (action.type === "upload_complete_all_in_one") {
				const ensuredId = await ensureKadiDriveFolder(folderId);
				const backupObj = await buildCompleteUnifiedBackupObject();
				const stats = computeCompleteBackupStats(backupObj);
				const htmlContent = buildCompleteBackupHtml(backupObj);
				const filename = `KadiPOS_Complete_Backup_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.html`;
				await uploadFileToDriveFolder({
					folderId: ensuredId,
					filename,
					content: htmlContent,
					mimeType: "text/html"
				});
				updateSettings({
					driveBackupFolderId: ensuredId,
					lastBackupAt: (/* @__PURE__ */ new Date()).toISOString()
				});
				await loadDriveFiles(ensuredId);
				setStatusBanner({
					type: "success",
					text: isAr ? `تم رفع النسخة الشاملة في ملف واحد (${filename}: ${stats.ordersCount} فاتورة · ${stats.productsCount} سلعة · ${stats.productImagesCount} صورة · ${stats.creditTransactionsCount} عملية كريدي) إلى Google Drive` : `Uploaded all-in-one backup (${filename}) to Google Drive`
				});
			} else if (action.type === "upload_report") {
				const ensuredId = await ensureKadiDriveFolder(folderId);
				const html = buildScheduledFinancialEmailHtml({
					settings,
					orders,
					expenses,
					products,
					currencySymbol
				});
				const filename = `KadiPOS_Financial_Report_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.html`;
				await uploadFileToDriveFolder({
					folderId: ensuredId,
					filename,
					content: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>${html}</body></html>`,
					mimeType: "text/html"
				});
				await loadDriveFiles(ensuredId);
				setStatusBanner({
					type: "success",
					text: isAr ? `تم حفظ التقرير المالي (${filename}) في Google Drive` : `Saved financial report (${filename}) to Google Drive`
				});
			} else if (action.type === "upload_unified_catalog") {
				const ensuredId = await ensureKadiDriveFolder(folderId);
				const exportItems = await prepareCatalogExportItems(products, categories, true);
				const filename = `KadiPOS_Unified_Catalog_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.html`;
				const htmlContent = buildPortableCatalogHtml({
					items: exportItems,
					settings,
					currencySymbol,
					note: isAr ? "نسخة موحدة بالسلع والصور والأثمان في ملف واحد" : "Unified catalog with photos and prices"
				});
				await uploadFileToDriveFolder({
					folderId: ensuredId,
					filename,
					content: htmlContent,
					mimeType: "text/html"
				});
				await loadDriveFiles(ensuredId);
				setStatusBanner({
					type: "success",
					text: isAr ? `تم حفظ النسخة الموحدة للسلع (${exportItems.length} سلعة في ملف واحد ${filename}) على Google Drive` : `Uploaded unified catalog (${exportItems.length} items) to Google Drive`
				});
			} else if (action.type === "restore_file") {
				const rawJson = await downloadDriveFileText(action.file.id);
				if (!importDatabaseJson(rawJson)) throw new Error(isAr ? "صيغة ملف النسخة الاحتياطية غير صالحة" : "Invalid backup JSON file format");
				setStatusBanner({
					type: "success",
					text: isAr ? `تمت استعادة قاعدة البيانات من "${action.file.name}" بنجاح` : `Database restored cleanly from "${action.file.name}"`
				});
			} else if (action.type === "restore_unified_catalog") {
				const rawContent = await downloadDriveFileText(action.file.id);
				const res = importUnifiedCatalogFile(rawContent, "merge");
				if (!res.success) throw new Error(res.message || (isAr ? "ملف الكتالوج الموحد غير صالح" : "Invalid unified catalog file"));
				setStatusBanner({
					type: "success",
					text: isAr ? `تم استيراد النسخة الموحدة من Drive (+${res.added} جديدة · تحديث ${res.updated} · ${res.imagesRestored} صورة)` : `Unified catalog restored (+${res.added} added, ${res.updated} updated, ${res.imagesRestored} photos)`
				});
			} else if (action.type === "delete_file") {
				await deleteDriveFile(action.file.id);
				setDriveFiles((prev) => prev.filter((f) => f.id !== action.file.id));
				setStatusBanner({
					type: "success",
					text: isAr ? `تم حذف "${action.file.name}" من Google Drive` : `Deleted "${action.file.name}" from Drive`
				});
			} else if (action.type === "send_gmail") {
				const htmlBody = buildScheduledFinancialEmailHtml({
					settings,
					orders,
					expenses,
					products,
					currencySymbol
				});
				const subject = isAr ? `التقرير المالي والمخزني - ${settings.storeName || "Kadi POS"} (${(/* @__PURE__ */ new Date()).toLocaleDateString("ar-MA")})` : `Financial & Inventory Summary - ${settings.storeName || "Kadi POS"} (${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)})`;
				await sendGmailHtmlMessage({
					to: action.to,
					subject,
					htmlBody
				});
				updateSettings({
					lastScheduledReportSentAt: (/* @__PURE__ */ new Date()).toISOString(),
					scheduledReportEmail: action.to
				});
				setStatusBanner({
					type: "success",
					text: isAr ? `تم إرسال التقرير المالي عبر Gmail إلى ${action.to} بنجاح` : `Financial report sent via Gmail to ${action.to}`
				});
			} else if (action.type === "send_catalog_gmail") {
				const exportItems = await prepareCatalogExportItems(products, categories, true);
				const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
				const htmlFile = buildPortableCatalogHtml({
					items: exportItems,
					settings,
					currencySymbol,
					note: isAr ? "نسخة موحدة بالسلع والصور والأثمان في ملف واحد" : "Unified catalog with photos and prices"
				});
				const emailBody = buildCatalogEmailSummaryHtml({
					items: exportItems,
					settings,
					currencySymbol
				});
				await sendGmailMessageWithAttachment({
					to: action.to,
					subject: isAr ? `النسخة الموحدة للسلع والصور والأثمان - ${settings.storeName || "Kadi POS"} (${stamp})` : `Unified Catalog with Photos & Prices - ${settings.storeName || "Kadi POS"} (${stamp})`,
					htmlBody: emailBody,
					attachments: [{
						filename: `KadiPOS_Unified_Catalog_${stamp}.html`,
						mimeType: "text/html; charset=utf-8",
						contentBase64: utf8StringToBase64(htmlFile)
					}]
				});
				setStatusBanner({
					type: "success",
					text: isAr ? `تم إرسال النسخة الموحدة للسلع والصور والأثمان (${exportItems.length} سلعة في ملف واحد) إلى ${action.to} عبر Gmail` : `Unified catalog (${exportItems.length} items in one file) sent via Gmail to ${action.to}`
				});
			} else if (action.type === "send_credit_gmail") {
				const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
				const htmlFile = buildPortableCreditLedgerHtml({
					customers,
					creditTransactions,
					settings,
					currencySymbol,
					scope: "all"
				});
				const jsonFile = buildPortableCreditLedgerJson({
					customers,
					creditTransactions,
					settings,
					currencySymbol,
					scope: "all"
				});
				const emailBody = buildCreditLedgerEmailSummaryHtml({
					customers,
					creditTransactions,
					settings,
					currencySymbol,
					scope: "all"
				});
				await sendGmailMessageWithAttachment({
					to: action.to,
					subject: isAr ? `كناش الكريدي وحسابات الزبناء - ${settings.storeName || "Kadi POS"} (${stamp})` : `Credit Ledger Backup - ${settings.storeName || "Kadi POS"} (${stamp})`,
					htmlBody: emailBody,
					attachments: [{
						filename: `KadiPOS_CreditLedger_${stamp}.html`,
						mimeType: "text/html; charset=utf-8",
						contentBase64: utf8StringToBase64(htmlFile)
					}, {
						filename: `KadiPOS_CreditLedger_Data_${stamp}.json`,
						mimeType: "application/json; charset=utf-8",
						contentBase64: utf8StringToBase64(jsonFile)
					}]
				});
				setStatusBanner({
					type: "success",
					text: isAr ? `تم إرسال كناش الكريدي (${customers.length} زبون و ${creditTransactions.length} حركة) إلى ${action.to} عبر Gmail` : `Credit Ledger (${customers.length} customers) sent via Gmail to ${action.to}`
				});
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Workspace operation failed";
			if (msg === "AUTH_REQUIRED" || msg === "AUTH_EXPIRED") {
				setNeedsAuth(true);
				setStatusBanner({
					type: "error",
					text: isAr ? "انتهت جلسة Google المؤقتة. المرجو تسجيل الدخول مجدداً للمتابعة." : "Google access session expired. Please sign in again."
				});
			} else setStatusBanner({
				type: "error",
				text: msg
			});
		} finally {
			setIsBusy(false);
		}
	};
	const renderConfirmDetails = (action) => {
		if (action.type === "upload_backup") return {
			title: isAr ? "تأكيد رفع النسخة الاحتياطية إلى Google Drive" : "Confirm Google Drive Backup Upload",
			body: isAr ? `سيتم إنشاء ورفع ملف نسخة احتياطية JSON كامل للمبيعات والفواتير والمنتجات بصورها ودفتر الكريدي وصور فواتير الموردين إلى مجلد "${BACKUP_FOLDER_NAME}" في حسابك على Google Drive.` : `A complete JSON backup of your store data, credit ledger, and images will be uploaded to "${BACKUP_FOLDER_NAME}" in your Google Drive.`,
			confirmLabel: isAr ? "رفع إلى Drive الآن" : "Upload to Drive",
			danger: false
		};
		if (action.type === "upload_complete_all_in_one") return {
			title: isAr ? "تأكيد رفع النسخة الشاملة في ملف واحد إلى Drive" : "Confirm Complete All-in-One Backup Upload",
			body: isAr ? `سيتم تجميع ورفع ملف HTML واحد شامل يحتوي على كافة الفواتير والأثمان والكريدي وصور المنتجات وصور الفواتير الممسوحة إلى مجلد "${BACKUP_FOLDER_NAME}" في Google Drive.` : `A single all-in-one HTML backup containing invoices, prices, credit ledger, and product/OCR photos will be uploaded to "${BACKUP_FOLDER_NAME}".`,
			confirmLabel: isAr ? "رفع النسخة الشاملة الآن" : "Upload All-in-One Backup",
			danger: false
		};
		if (action.type === "upload_report") return {
			title: isAr ? "تأكيد حفظ التقرير المالي في Google Drive" : "Confirm Financial Report Upload",
			body: isAr ? `سيتم توليد ملف التقرير المالي والمخزني الحالي وحفظه داخل مجلد "${BACKUP_FOLDER_NAME}" في Google Drive.` : `The current financial and inventory summary report will be uploaded to "${BACKUP_FOLDER_NAME}" in Google Drive.`,
			confirmLabel: isAr ? "حفظ التقرير في Drive" : "Save Report to Drive",
			danger: false
		};
		if (action.type === "upload_unified_catalog") return {
			title: isAr ? "تأكيد رفع النسخة الموحدة للسلع إلى Drive" : "Confirm Unified Catalog Upload",
			body: isAr ? `سيتم إنشاء ملف HTML واحد موحّد يحتوي على ${products.length} سلعة بأسمائها وصورها وأثمانها (وقابل للاستيراد المباشر) ورفعه إلى "${BACKUP_FOLDER_NAME}" في Google Drive.` : `A single unified HTML file containing ${products.length} products, photos, and prices will be uploaded to "${BACKUP_FOLDER_NAME}".`,
			confirmLabel: isAr ? "رفع النسخة الموحدة الآن" : "Upload Unified File",
			danger: false
		};
		if (action.type === "restore_file") return {
			title: isAr ? "تأكيد استعادة النسخة الاحتياطية من Drive" : "Confirm Backup Restore from Drive",
			body: isAr ? `سيتم استبدال البيانات المحلية الحالية بمحتويات الملف "${action.file.name}". تأكد من أخذ نسخة احتياطية حديثة قبل الاستمرار.` : `Current local store data will be replaced with "${action.file.name}". Make sure you want to overwrite local data.`,
			confirmLabel: isAr ? "استعادة البيانات الآن" : "Restore Database",
			danger: true
		};
		if (action.type === "restore_unified_catalog") return {
			title: isAr ? "تأكيد استيراد النسخة الموحدة للسلع من Drive" : "Confirm Unified Catalog Import",
			body: isAr ? `سيتم استخراج السلع والصور والأثمان من الملف الموحد "${action.file.name}" ودمجها داخل المخزون المحلي.` : `Products, photos, and prices from "${action.file.name}" will be merged into your inventory.`,
			confirmLabel: isAr ? "استيراد السلع والصور الآن" : "Import Unified Catalog",
			danger: false
		};
		if (action.type === "delete_file") return {
			title: isAr ? "تأكيد حذف ملف من Google Drive" : "Confirm Delete from Google Drive",
			body: isAr ? `هل أنت متأكد من حذف الملف "${action.file.name}" نهائياً من Google Drive؟ لا يمكن التراجع عن هذا الإجراء.` : `Are you sure you want to permanently delete "${action.file.name}" from Google Drive?`,
			confirmLabel: isAr ? "تأكيد الحذف" : "Delete File",
			danger: true
		};
		if (action.type === "send_catalog_gmail") return {
			title: isAr ? "تأكيد إرسال النسخة الموحدة للسلع عبر Gmail" : "Confirm Send Unified Catalog via Gmail",
			body: isAr ? `سيتم إرسال ملف واحد موحّد (${products.length} سلعة بأسمائها وصورها وأثمانها بصيغة HTML قابلة للعرض والاستيراد) عبر حسابك في Gmail إلى "${action.to}".` : `A single unified HTML file (${products.length} products with photos and prices) will be sent via Gmail to "${action.to}".`,
			confirmLabel: isAr ? "إرسال الملف الموحد عبر Gmail" : "Send Unified File via Gmail",
			danger: false
		};
		if (action.type === "send_credit_gmail") return {
			title: isAr ? "تأكيد إرسال كناش الكريدي عبر Gmail" : "Confirm Send Credit Ledger via Gmail",
			body: isAr ? `سيتم إرسال ملف كناش الكريدي (${customers.length} زبون و ${creditTransactions.length} حركة دين وأداء بصيغة HTML + JSON) عبر حسابك في Gmail إلى "${action.to}".` : `Credit ledger files (${customers.length} customers, ${creditTransactions.length} transactions in HTML + JSON) will be sent via Gmail to "${action.to}".`,
			confirmLabel: isAr ? "إرسال كناش الكريدي عبر Gmail" : "Send Ledger via Gmail",
			danger: false
		};
		return {
			title: isAr ? "تأكيد إرسال التقرير عبر Gmail" : "Confirm Send Report via Gmail",
			body: isAr ? `سيتم إرسال رسالة بريد إلكتروني عبر حسابك في Gmail إلى العنوان "${action.to}" تتضمن ملخص المبيعات والأرباح والمصاريف وتنبيهات المخزون.` : `An HTML financial summary email will be sent via your Gmail account to "${action.to}".`,
			confirmLabel: isAr ? "إرسال عبر Gmail الآن" : "Send via Gmail",
			danger: false
		};
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5 max-w-4xl",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
					className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cloud, { className: "w-4 h-4 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المزامنة السحابية عبر Google Drive وتقارير Gmail" : isFr ? "Synchronisation Google Drive & Rapports Gmail" : "Google Drive Cloud Backup & Gmail Reports" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[11px] text-slate-500 mt-0.5",
					children: isAr ? "احفظ نسخك الاحتياطية في مجلد Kadi POS Backups وأرسل ملخصات المبيعات والربح مباشرة عبر Gmail." : "Store encrypted JSON backups in Kadi POS Backups on Google Drive and send financial summaries via Gmail."
				})] }), needsAuth ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: handleGoogleSignIn,
					disabled: isLoggingIn,
					className: "gsi-material-button inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-xs font-bold shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-60",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "gsi-material-button-state" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "gsi-material-button-content-wrapper flex items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "gsi-material-button-icon w-4 h-4 shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
								version: "1.1",
								xmlns: "http://www.w3.org/2000/svg",
								viewBox: "0 0 48 48",
								style: {
									display: "block",
									width: "100%",
									height: "100%"
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
										fill: "#EA4335",
										d: "M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
										fill: "#4285F4",
										d: "M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
										fill: "#FBBC05",
										d: "M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
										fill: "#34A853",
										d: "M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
										fill: "none",
										d: "M0 0h48v48H0z"
									})
								]
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "gsi-material-button-contents",
							children: isLoggingIn ? isAr ? "جاري الربط..." : "Connecting..." : "Sign in with Google"
						})]
					})]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: wsUser?.email || (isAr ? "حساب Google متصل" : "Google Connected") })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleGoogleSignOut,
						className: "px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فصل" : "Disconnect" })]
					})]
				})]
			}),
			statusBanner && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `p-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 border ${statusBanner.type === "success" ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300"}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "flex items-center gap-2",
					children: [statusBanner.type === "success" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: statusBanner.text })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => setStatusBanner(null),
					className: "p-1 opacity-70 hover:opacity-100",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
				})]
			}),
			needsAuth && isCapacitorNativeOrWebView() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-900 dark:text-amber-200",
				children: isAr ? "تنبيه APK: إذا منع متصفح WebView الداخلي دخول Google بحظر disallowed_useragent، استخدم نسخة PWA من متصفح Chrome أو TWA، أو صدّر ملف النسخة الموحدة/JSON محلياً على الهاتف." : "APK Note: If Google blocks sign-in inside Android WebView, open the PWA in Chrome/TWA or export Unified Catalog/JSON directly to your phone."
			}),
			!needsAuth && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isBusy,
							onClick: () => setPendingAction({ type: "upload_complete_all_in_one" }),
							className: "px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center gap-2 shadow-2xs disabled:opacity-60 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رفع النسخة الشاملة في ملف واحد (الفواتير + الكريدي + الصور)" : "Upload Complete All-in-One Backup" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isBusy,
							onClick: () => setPendingAction({ type: "upload_backup" }),
							className: "px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-2 shadow-2xs disabled:opacity-60 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CloudUpload, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رفع نسخة احتياطية JSON إلى Drive" : "Upload JSON Backup to Drive" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isBusy,
							onClick: () => setPendingAction({ type: "upload_unified_catalog" }),
							className: "px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black flex items-center gap-2 shadow-2xs disabled:opacity-60 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileCode2, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رفع النسخة الموحدة للسلع (HTML بالصور) إلى Drive" : "Upload Unified Catalog to Drive" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isBusy,
							onClick: () => setPendingAction({ type: "upload_report" }),
							className: "px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-2 shadow-2xs disabled:opacity-60 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ التقرير المالي في Drive" : "Save Financial Report to Drive" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isLoadingFiles || isBusy,
							onClick: () => loadDriveFiles(),
							className: "px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 ${isLoadingFiles ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحديث الملفات" : "Refresh Files" })]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/70 dark:bg-slate-950/60",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FolderOpen, { className: "w-4 h-4 text-blue-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `مجلد Google Drive: Kadi POS Backups` : `Drive Folder: Kadi POS Backups` })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-[11px] font-mono text-slate-500",
							children: [
								driveFiles.length,
								" ",
								isAr ? "ملفات" : "files"
							]
						})]
					}), driveFiles.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "p-6 text-center text-xs text-slate-500",
						children: isLoadingFiles ? isAr ? "جاري قراءة الملفات من Google Drive..." : "Loading files from Google Drive..." : isAr ? "لا توجد ملفات مرفوعة في مجلد Kadi POS Backups بعد. اضغط على \"رفع نسخة احتياطية\" أعلاه للبدء." : "No backups uploaded yet in Kadi POS Backups."
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "divide-y divide-slate-200 dark:divide-slate-800 max-h-64 overflow-y-auto",
						children: driveFiles.map((file) => {
							const lowerName = file.name.toLowerCase();
							const isJson = lowerName.endsWith(".json") || file.mimeType.includes("json");
							const isCompleteHtmlBackup = lowerName.includes("complete_backup") && (lowerName.endsWith(".html") || lowerName.endsWith(".htm"));
							const isRestorableBackup = isJson || isCompleteHtmlBackup;
							const isUnifiedCatalogHtml = lowerName.includes("catalog") && (lowerName.endsWith(".html") || lowerName.endsWith(".htm"));
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-white dark:hover:bg-slate-900 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2.5 min-w-0",
									children: [isJson ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileJson, { className: "w-4 h-4 text-emerald-600 shrink-0" }) : isCompleteHtmlBackup ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-emerald-700 shrink-0" }) : isUnifiedCatalogHtml ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileCode2, { className: "w-4 h-4 text-teal-600 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4 text-blue-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-bold text-slate-900 dark:text-white truncate",
											children: file.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[10px] text-slate-500 font-mono",
											children: [
												file.modifiedTime ? new Date(file.modifiedTime).toLocaleString() : "",
												" ",
												file.size ? `· ${(Number(file.size) / 1024).toFixed(1)} KB` : ""
											]
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5",
									children: [
										isRestorableBackup && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: isBusy,
											onClick: () => setPendingAction({
												type: "restore_file",
												file
											}),
											className: "px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold hover:bg-emerald-100 flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استعادة" : "Restore" })]
										}),
										isUnifiedCatalogHtml && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: isBusy,
											onClick: () => setPendingAction({
												type: "restore_unified_catalog",
												file
											}),
											className: "px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-[11px] font-bold hover:bg-teal-100 flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استيراد السلع" : "Import Catalog" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: isBusy,
											onClick: () => setPendingAction({
												type: "delete_file",
												file
											}),
											className: "px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-bold hover:bg-rose-100 flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حذف" : "Delete" })]
										})
									]
								})]
							}, file.id);
						})
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-900/60 flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: settings.autoDriveBackupOnShiftClose !== false,
							onChange: (e) => updateSettings({ autoDriveBackupOnShiftClose: e.target.checked }),
							className: "rounded border-slate-300 text-blue-600"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نسخ احتياطي تلقائي (JSON) في Google Drive عند إغلاق الوردية (Shift Close)" : "Automatic Google Drive JSON backup on shift close" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-600 dark:text-slate-400",
						children: isAr ? "يرفع تلقائياً نسخة شاملة بصيغة JSON إلى مجلد Kadi POS Backups كلما أغلقت الوردية والاتصال بحساب Google متاح." : "Automatically uploads a complete JSON snapshot to Kadi POS Backups whenever a shift is closed."
					})]
				}), settings.lastAutoDriveBackupAt && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-[11px] font-mono px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-2 h-2 rounded-full shrink-0 ${settings.lastAutoDriveBackupStatus === "failed" ? "bg-rose-500" : settings.lastAutoDriveBackupStatus === "auth_required" ? "bg-amber-500" : "bg-emerald-500"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "text-slate-700 dark:text-slate-300",
						children: [
							settings.lastAutoDriveBackupStatus === "failed" ? isAr ? "فشل آخر رفع تلقائي" : "Last auto backup failed" : settings.lastAutoDriveBackupStatus === "auth_required" ? isAr ? "يتطلب تسجيل دخول Google" : "Google auth needed" : isAr ? "آخر نسخ عند إغلاق الوردية:" : "Last shift backup:",
							" ",
							new Date(settings.lastAutoDriveBackupAt).toLocaleString(),
							settings.lastAutoDriveBackupFileName ? ` (${settings.lastAutoDriveBackupFileName})` : ""
						]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-4 h-4 text-rose-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تقارير البريد الإلكتروني (Gmail) والجدولة التلقائية" : "Gmail Financial Summary & Scheduled Sync" })]
						}), settings.lastScheduledReportSentAt && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-[11px] text-slate-500 flex items-center gap-1 font-mono",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CalendarClock, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								isAr ? "آخر إرسال:" : "Last sent:",
								" ",
								new Date(settings.lastScheduledReportSentAt).toLocaleString()
							] })]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 md:grid-cols-3 gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "بريد استلام التقرير المالي" : "Recipient Email"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "email",
								value: schedEmail,
								onChange: (e) => setSchedEmail(e.target.value),
								placeholder: "owner@store.com",
								className: "w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "وتيرة الجدولة عند فتح التطبيق" : "Schedule Frequency"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
								value: schedFreq,
								onChange: (e) => setSchedFreq(e.target.value),
								className: "w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "daily",
									children: isAr ? "يومي (كل 24 ساعة)" : "Daily (Every 24h)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "weekly",
									children: isAr ? "أسبوعي (كل 7 أيام)" : "Weekly (Every 7d)"
								})]
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col justify-end gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: schedAutoDrive,
										onChange: (e) => setSchedAutoDrive(e.target.checked),
										className: "rounded border-slate-300 text-emerald-600"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رفع تلقائي لـ Drive أثناء الجلسة" : "Auto Drive Backup when connected" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: schedEnabled,
										onChange: (e) => setSchedEnabled(e.target.checked),
										className: "rounded border-slate-300 text-emerald-600"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تفعيل التذكير بالتقرير الدوري" : "Enable Scheduled Report Tracking" })]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2.5 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: handleSaveSchedulePrefs,
							className: "px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold hover:bg-slate-800 transition-colors",
							children: isAr ? "حفظ تفضيلات الجدولة" : "Save Schedule Preferences"
						}), !needsAuth && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: isBusy || !schedEmail.trim(),
								onClick: () => setPendingAction({
									type: "send_gmail",
									to: schedEmail.trim()
								}),
								className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-2 disabled:opacity-50 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال التقرير المالي الآن عبر Gmail" : "Send Financial Report via Gmail Now" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: isBusy || !schedEmail.trim(),
								onClick: () => setPendingAction({
									type: "send_catalog_gmail",
									to: schedEmail.trim()
								}),
								className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 disabled:opacity-50 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال ملف السلع والصور إلى Gmail" : "Send Catalog + Photos to Gmail" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: isBusy || !schedEmail.trim(),
								onClick: () => setPendingAction({
									type: "send_credit_gmail",
									to: schedEmail.trim()
								}),
								className: "px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center gap-2 disabled:opacity-50 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال كناش الكريدي إلى Gmail" : "Send Credit Ledger to Gmail" })]
							})
						] })]
					})
				]
			}),
			pendingAction && (() => {
				const meta = renderConfirmDetails(pendingAction);
				return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: `p-2 rounded-xl ${meta.danger ? "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300" : "bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"}`,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
										className: "font-black text-sm text-slate-900 dark:text-white",
										children: meta.title
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setPendingAction(null),
									className: "p-1 text-slate-400 hover:text-slate-600",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs leading-relaxed text-slate-600 dark:text-slate-300",
								children: meta.body
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-end gap-2 pt-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setPendingAction(null),
									className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800",
									children: isAr ? "إلغاء" : "Cancel"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: executeConfirmedAction,
									className: `px-4 py-2 rounded-xl text-xs font-black text-white ${meta.danger ? "bg-rose-600 hover:bg-rose-700" : "bg-blue-600 hover:bg-blue-700"}`,
									children: meta.confirmLabel
								})]
							})
						]
					})
				});
			})()
		]
	});
};
// src/components/settings/DailySalesEmailPdfCard.tsx
function blobToBase64(blob) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			const result = typeof reader.result === "string" ? reader.result : "";
			const commaIdx = result.indexOf(",");
			if (commaIdx >= 0) resolve(result.slice(commaIdx + 1));
			else reject(/* @__PURE__ */ new Error("Invalid PDF data encoding"));
		};
		reader.onerror = () => reject(reader.error || /* @__PURE__ */ new Error("Failed to encode PDF blob"));
		reader.readAsDataURL(blob);
	});
}
var DailySalesEmailPdfCard = () => {
	const { orders, expenses, products, settings, updateSettings, activeBranch, currentShift, currencySymbol, language, addActivityLog, currentUser } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [recipientEmail, setRecipientEmail] = (0, import_react.useState)(settings.scheduledReportEmail || settings.email || "");
	const [reportDate, setReportDate] = (0, import_react.useState)(() => getLocalTodayYMD());
	const [isSending, setIsSending] = (0, import_react.useState)(false);
	const [emailSavedToast, setEmailSavedToast] = (0, import_react.useState)(false);
	const [statusMessage, setStatusMessage] = (0, import_react.useState)(null);
	const isValidEmail = (val) => {
		const trimmed = val.trim();
		return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
	};
	const handleSaveRecipientEmail = () => {
		const clean = recipientEmail.trim();
		if (!isValidEmail(clean)) {
			setStatusMessage({
				type: "error",
				text: isAr ? "يرجى إدخال بريد إلكتروني صحيح أولاً." : isFr ? "Veuillez saisir une adresse e-mail valide." : "Please enter a valid email address first."
			});
			return;
		}
		updateSettings({ scheduledReportEmail: clean });
		setEmailSavedToast(true);
		setStatusMessage(null);
		if (settings.enableSoundEffects) playSound("beep");
		setTimeout(() => setEmailSavedToast(false), 2500);
	};
	const handleDownloadPreviewPdf = () => {
		try {
			const artifact = buildDailySalesPdfArtifact({
				orders,
				expenses,
				products,
				settings,
				activeBranch,
				cashierName: currentShift?.cashierName,
				currencySymbol,
				language,
				reportDate
			});
			triggerPdfDownload(artifact.blob, artifact.filename, artifact.pdf);
			setStatusMessage({
				type: "success",
				text: isAr ? `تم تحميل ملخص المبيعات اليومي PDF (${artifact.filename})` : `Downloaded Daily Sales PDF (${artifact.filename})`
			});
			if (settings.enableSoundEffects) playSound("success");
		} catch (err) {
			setStatusMessage({
				type: "error",
				text: err instanceof Error ? err.message : "Failed to generate PDF"
			});
		}
	};
	const handleSendDailyPdfEmail = async () => {
		const cleanTo = recipientEmail.trim();
		if (!isValidEmail(cleanTo)) {
			setStatusMessage({
				type: "error",
				text: isAr ? "أدخل عنوان بريد إلكتروني صحيح لإرسال التقرير." : isFr ? "Veuillez entrer un e-mail destinataire valide." : "Please enter a valid recipient email address."
			});
			return;
		}
		setIsSending(true);
		setStatusMessage(null);
		try {
			if (!getWorkspaceAccessToken()) {
				if ((await signInWithGoogleWorkspace()).redirected) {
					setIsSending(false);
					return;
				}
				if (!getWorkspaceAccessToken()) throw new Error(isAr ? "يرجى السماح بالوصول إلى Gmail لإرسال ملف PDF." : "Google Gmail permission is required to send the PDF email.");
			}
			const artifact = buildDailySalesPdfArtifact({
				orders,
				expenses,
				products,
				settings,
				activeBranch,
				cashierName: currentShift?.cashierName,
				currencySymbol,
				language,
				reportDate
			});
			const pdfBase64 = await blobToBase64(artifact.blob);
			const storeTitle = settings.storeName || "Kadi POS";
			const subject = isAr ? `ملخص المبيعات اليومي (PDF) - ${storeTitle} (${reportDate})` : isFr ? `Résumé des ventes du jour (PDF) - ${storeTitle} (${reportDate})` : `Daily Sales Summary PDF - ${storeTitle} (${reportDate})`;
			const htmlBody = `
        <div dir="${isAr ? "rtl" : "ltr"}" style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
          <h2 style="margin-bottom: 8px; color: #059669;">${storeTitle} — ${isAr ? "تقرير المبيعات اليومي (PDF)" : "Daily Sales Summary Report"}</h2>
          <p style="margin: 4px 0;"><strong>${isAr ? "التاريخ:" : "Date:"}</strong> ${reportDate}</p>
          <p style="margin: 4px 0;"><strong>${isAr ? "عدد الفواتير:" : "Orders:"}</strong> ${artifact.ordersCount}</p>
          <p style="margin: 4px 0;"><strong>${isAr ? "إجمالي المبيعات:" : "Gross Revenue:"}</strong> ${artifact.revenue.toFixed(2)} ${currencySymbol}</p>
          <p style="margin-top: 12px; color: #475569;">${isAr ? "تجدون رفقته تقرير المبيعات اليومي الكامل بصيغة PDF." : "Please find the complete daily sales summary attached as a PDF document."}</p>
        </div>
      `;
			await sendGmailMessageWithAttachment({
				to: cleanTo,
				subject,
				htmlBody,
				attachments: [{
					filename: artifact.filename,
					mimeType: "application/pdf",
					contentBase64: pdfBase64
				}]
			});
			updateSettings({
				scheduledReportEmail: cleanTo,
				lastScheduledReportSentAt: (/* @__PURE__ */ new Date()).toISOString()
			});
			addActivityLog({
				category: "system",
				title: isAr ? "إرسال تقرير المبيعات اليومي PDF بالبريد" : "Sent Daily Sales Summary PDF Email",
				description: `${artifact.filename} -> ${cleanTo} (${artifact.ordersCount} invoices, ${artifact.revenue.toFixed(2)} ${currencySymbol})`,
				actor: currentUser.name,
				actorRole: currentUser.role,
				severity: "success"
			});
			if (settings.enableSoundEffects) playSound("success");
			setStatusMessage({
				type: "success",
				text: isAr ? `تم إرسال تقرير المبيعات اليومي (${artifact.filename}) بنجاح إلى ${cleanTo}` : isFr ? `Rapport PDF quotidien envoyé avec succès à ${cleanTo}` : `Daily sales summary PDF (${artifact.filename}) sent to ${cleanTo}`
			});
		} catch (err) {
			const rawMsg = err instanceof Error ? err.message : "Failed to send daily sales PDF email";
			setStatusMessage({
				type: "error",
				text: formatFriendlySyncError(rawMsg, isAr)
			});
			if (settings.enableSoundEffects) playSound("error");
		} finally {
			setIsSending(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 max-w-4xl",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال ملخص المبيعات اليومي (PDF) عبر البريد الإلكتروني" : isFr ? "Rapport quotidien des ventes (PDF) par e-mail" : "Daily Sales Summary PDF Email Report" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-500 mt-0.5",
						children: isAr ? "توليد تقرير المبيعات اليومي بصيغة PDF وإرساله مباشرة كمرفق إلى البريد المحدد" : isFr ? "Générez et envoyez le résumé PDF quotidien des ventes vers une adresse e-mail configurée" : "Generate a formatted daily sales summary PDF and send it directly to your configured email address"
					})] })]
				}), settings.lastScheduledReportSentAt && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-xl",
					children: [
						isAr ? "آخر إرسال:" : "Last sent:",
						" ",
						new Date(settings.lastScheduledReportSentAt).toLocaleString()
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 md:grid-cols-3 gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "md:col-span-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
						children: isAr ? "البريد الإلكتروني المستلم للتقرير" : isFr ? "E-mail destinataire" : "Configured Recipient Email"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "email",
							value: recipientEmail,
							onChange: (e) => setRecipientEmail(e.target.value),
							placeholder: "owner@store.com",
							className: "flex-1 px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleSaveRecipientEmail,
							className: "px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0",
							children: [emailSavedToast ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-emerald-400" }) : null, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: emailSavedToast ? isAr ? "تم الحفظ" : "Saved" : isAr ? "حفظ البريد" : "Save Email" })]
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تاريخ التقرير" : isFr ? "Date du rapport" : "Report Date" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "date",
					value: reportDate,
					onChange: (e) => setReportDate(e.target.value || getLocalTodayYMD()),
					className: "w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
				})] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center gap-2.5 pt-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					disabled: isSending,
					onClick: handleSendDailyPdfEmail,
					className: "px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 shadow-xs disabled:opacity-50 transition-all active:scale-95",
					children: [isSending ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSending ? isAr ? "جاري توليد وإرسال PDF..." : "Generating & Sending PDF..." : isAr ? "توليد وإرسال ملخص اليوم PDF بالبريد" : isFr ? "Envoyer le résumé PDF du jour" : "Send Daily Sales PDF Email" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: handleDownloadPreviewPdf,
					className: "px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-2 transition-colors",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4 text-emerald-600" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "معاينة وتحميل PDF اليومي" : isFr ? "Télécharger PDF" : "Download PDF Preview" })
					]
				})]
			}),
			statusMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${statusMessage.type === "success" ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200" : "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"}`,
				children: [statusMessage.type === "success" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0 text-rose-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: statusMessage.text })]
			})
		]
	});
};
// src/components/settings/TabCustomizationSection.tsx
var TabCustomizationSection = () => {
	const { settings, updateSettings, language } = usePos();
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [selectedTabId, setSelectedTabId] = (0, import_react.useState)("pos");
	const [feedback, setFeedback] = (0, import_react.useState)(null);
	const customizations = settings.tabCustomizations || {};
	const activeVisual = resolveTabVisual(selectedTabId, customizations);
	const getTabLabel = (def) => isAr ? def.labelAr : isFr ? def.labelFr : def.labelEn;
	const handleAssign = (updates) => {
		const next = {
			...customizations,
			[selectedTabId]: {
				...customizations[selectedTabId] || {},
				...updates
			}
		};
		updateSettings({ tabCustomizations: next });
		setFeedback(isAr ? `تم تحديث "${getTabLabel(activeVisual.definition)}" بنجاح` : `Updated "${getTabLabel(activeVisual.definition)}"`);
		window.setTimeout(() => setFeedback(null), 2e3);
	};
	const handleResetSingle = () => {
		const next = { ...customizations };
		delete next[selectedTabId];
		updateSettings({ tabCustomizations: next });
		setFeedback(isAr ? "تمت استعادة الإعداد الافتراضي للتبويب" : "Tab reset to default");
		window.setTimeout(() => setFeedback(null), 2e3);
	};
	const handleResetAll = () => {
		updateSettings({ tabCustomizations: {} });
		setFeedback(isAr ? "تمت استعادة جميع الأيقونات والألوان الافتراضية" : "All tabs reset to defaults");
		window.setTimeout(() => setFeedback(null), 2500);
	};
	const colorList = Object.values(TAB_COLOR_PRESETS);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
					className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Palette, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تخصيص أيقونات وألوان التبويبات (POS Tabs)" : isFr ? "Icônes et couleurs personnalisées des onglets" : "Customize POS Tab Icons & Colors" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
					children: isAr ? "اختر أي تبويب لتغيير أيقونته ولونه لسهولة التمييز البصري في الشريط العلوي وشريط الهاتف" : "Pick any POS tab to assign a custom icon and color for instant visual organization across desktop and mobile."
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [feedback && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: feedback })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleResetAll,
						className: "min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استعادة الكل" : "Reset All" })]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2",
				children: POS_TAB_CATALOG.map((tab) => {
					const { IconComponent, colorPreset } = resolveTabVisual(tab.id, customizations);
					const isSelected = selectedTabId === tab.id;
					const isCustomized = Boolean(customizations[tab.id]?.icon || customizations[tab.id]?.color);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setSelectedTabId(tab.id),
						className: `min-h-[46px] p-2.5 rounded-2xl border text-start flex items-center gap-2.5 transition-all ${isSelected ? `${colorPreset.activeNavClass} ${colorPreset.ringClass} shadow-xs` : "bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: `w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${isSelected ? colorPreset.badgeSolidClass : colorPreset.softCardClass} border`,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconComponent, { className: "w-4 h-4" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-extrabold truncate",
								children: getTabLabel(tab)
							}), isCustomized && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[10px] opacity-75 font-bold flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-2.5 h-2.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مخصص" : "Custom" })]
							})]
						})]
					}, tab.id);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-700",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold ${activeVisual.colorPreset.activeNavClass}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(activeVisual.IconComponent, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: getTabLabel(activeVisual.definition) })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] text-slate-500 dark:text-slate-400",
								children: isAr ? "معاينة التبويب النشط" : "Active tab preview"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleResetSingle,
							className: "text-xs font-bold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 flex items-center gap-1 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "افتراضي هذا التبويب" : "Reset this tab" })]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-extrabold text-slate-700 dark:text-slate-300",
							children: isAr ? "1. اختر اللون المميز:" : "1. Choose Accent Color:"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap gap-2",
							children: colorList.map((preset) => {
								const isSelectedColor = activeVisual.colorKey === preset.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => handleAssign({ color: preset.id }),
									className: `min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all ${isSelectedColor ? `${preset.softCardClass} ${preset.ringClass}` : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400"}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-3.5 h-3.5 rounded-full shrink-0 border border-white/50 shadow-2xs",
											style: { backgroundColor: preset.swatchHex }
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? preset.labelAr : preset.labelEn }),
										isSelectedColor && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 shrink-0" })
									]
								}, preset.id);
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-extrabold text-slate-700 dark:text-slate-300",
							children: isAr ? "2. اختر الأيقونة:" : "2. Choose Icon:"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2",
							children: TAB_ICON_OPTIONS.map((opt) => {
								const Icon = opt.icon;
								const isSelectedIcon = activeVisual.iconKey === opt.key;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => handleAssign({ icon: opt.key }),
									title: isAr ? opt.labelAr : opt.labelEn,
									className: `min-h-[44px] p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${isSelectedIcon ? `${activeVisual.colorPreset.activeNavClass} ${activeVisual.colorPreset.ringClass}` : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[9px] font-bold truncate max-w-full",
										children: isAr ? opt.labelAr : opt.labelEn
									})]
								}, opt.key);
							})
						})]
					})
				]
			})
		]
	});
};
// src/components/settings/ConnectedDevicesSection.tsx
function formatRelativeTime(ms, nowMs, isAr) {
	if (!ms || ms <= 0) return isAr ? "غير متوفر" : "N/A";
	const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1e3));
	if (diffSec < 15) return isAr ? "الآن (مباشر)" : "Just now";
	if (diffSec < 60) return isAr ? `منذ ${diffSec} ثانية` : `${diffSec}s ago`;
	const diffMin = Math.floor(diffSec / 60);
	if (diffMin < 60) return isAr ? `منذ ${diffMin} دقيقة` : `${diffMin}m ago`;
	const diffHr = Math.floor(diffMin / 60);
	if (diffHr < 24) return isAr ? `منذ ${diffHr} ساعة` : `${diffHr}h ago`;
	const diffDays = Math.floor(diffHr / 24);
	return isAr ? `منذ ${diffDays} يوم` : `${diffDays}d ago`;
}
function formatSyncDateTime(iso, isAr) {
	if (!iso) return "-";
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return iso;
	return d.toLocaleString(isAr ? "ar-MA" : "en-GB", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit"
	});
}
function isMobileAgent(ua) {
	return /Android|iOS|iPhone|iPad/i.test(ua || "");
}
var ConnectedDevicesSection = () => {
	const { cloudSyncEnabled, setCloudSyncEnabled, cloudSyncState, signInCloudSync, signOutCloudSync, forceCloudSyncNow, renameCurrentDevice, removeConnectedDevice, removeInactiveDevices, addAllowedSyncEmail, removeAllowedSyncEmail, joinCloudStore, usePersonalCloudStore, estimateFirestoreSnapshotUsage, getArchivablePastMonths, archiveOlderMonthsToCloud, fetchCloudMonthlyArchivesList, restoreMonthFromCloudArchive, isOnline, language } = usePos();
	const isAr = language === "ar";
	const [nowMs, setNowMs] = (0, import_react.useState)(() => Date.now());
	const [isEditingName, setIsEditingName] = (0, import_react.useState)(false);
	const [draftDeviceName, setDraftDeviceName] = (0, import_react.useState)(cloudSyncState.deviceName);
	const [copiedId, setCopiedId] = (0, import_react.useState)(false);
	const [copiedStoreId, setCopiedStoreId] = (0, import_react.useState)(false);
	const [joinStoreInput, setJoinStoreInput] = (0, import_react.useState)("");
	const [copiedStoreUrl, setCopiedStoreUrl] = (0, import_react.useState)(false);
	const [isAuthBusy, setIsAuthBusy] = (0, import_react.useState)(false);
	const [isSyncBusy, setIsSyncBusy] = (0, import_react.useState)(false);
	const [isCleaningDevices, setIsCleaningDevices] = (0, import_react.useState)(false);
	const [newStaffEmail, setNewStaffEmail] = (0, import_react.useState)("");
	const [actionMsg, setActionMsg] = (0, import_react.useState)(null);
	const [confirmRemoveId, setConfirmRemoveId] = (0, import_react.useState)(null);
	const [idbStats, setIdbStats] = (0, import_react.useState)(null);
	const [cloudUsage, setCloudUsage] = (0, import_react.useState)(null);
	const [isPruningScans, setIsPruningScans] = (0, import_react.useState)(false);
	const [archivableMonths, setArchivableMonths] = (0, import_react.useState)([]);
	const [cloudArchives, setCloudArchives] = (0, import_react.useState)([]);
	const [isArchivingCloud, setIsArchivingCloud] = (0, import_react.useState)(false);
	const [isLoadingArchives, setIsLoadingArchives] = (0, import_react.useState)(false);
	const [restoringMonthKey, setRestoringMonthKey] = (0, import_react.useState)(null);
	const refreshStorageHealth = async () => {
		try {
			const [est, scans] = await Promise.all([getStorageEstimate(), loadCompressedOcrScansFromIndexedDB()]);
			const ocrTotalBytes = scans.reduce((s, item) => s + (item.compressedBytes || 0), 0);
			setIdbStats({
				usageMB: est.usageMB,
				quotaMB: est.quotaMB,
				percentage: est.percentage,
				ocrCount: scans.length,
				ocrTotalBytes
			});
			setCloudUsage(estimateFirestoreSnapshotUsage());
			setArchivableMonths(getArchivablePastMonths());
		} catch {}
	};
	(0, import_react.useEffect)(() => {
		setDraftDeviceName(cloudSyncState.deviceName);
	}, [cloudSyncState.deviceName]);
	(0, import_react.useEffect)(() => {
		refreshStorageHealth();
		const t = setInterval(() => setNowMs(Date.now()), 1e4);
		return () => clearInterval(t);
	}, [cloudSyncState.lastSyncedAtIso]);
	const isConnectedAndSynced = cloudSyncEnabled && isOnline && cloudSyncState.isSignedIn && (cloudSyncState.status === "synced" || cloudSyncState.status === "syncing");
	const hasSyncError = cloudSyncEnabled && isOnline && cloudSyncState.isSignedIn && cloudSyncState.status === "error";
	const count = cloudSyncState.activeDevicesCount;
	const statusHeadline = !cloudSyncEnabled ? isAr ? "وضع محلي 100% — المزامنة متوقفة (OFF)" : "100% Local Offline-First (Sync OFF)" : isConnectedAndSynced ? `متصل ومزامن مع ${count} أجهزة ✅` : !isOnline ? isAr ? "لا يوجد إنترنت (وضع محلي) ⚠️" : "Offline (Local Mode) ⚠️" : hasSyncError ? isAr ? "خطأ في صلاحيات أو مزامنة السحابة ⚠️" : "Cloud Sync Error ⚠️" : isAr ? "غير متصل بحساب Google ⚠️" : "Google Sign-In Required ⚠️";
	const handleSignIn = async () => {
		setIsAuthBusy(true);
		setActionMsg(null);
		const res = await signInCloudSync();
		setIsAuthBusy(false);
		if (!res.success && res.error) setActionMsg({
			type: "err",
			text: formatFriendlySyncError(res.error, isAr)
		});
		else if (res.redirected) setActionMsg({
			type: "ok",
			text: isAr ? "جاري التحويل لصفحة تسجيل الدخول بحساب Google..." : "Redirecting to Google Sign-In..."
		});
		else if (res.success) setActionMsg({
			type: "ok",
			text: isAr ? "تم ربط حسابك وتفعيل المزامنة الفورية مع Firestore بنجاح" : "Signed in & Firestore real-time sync active"
		});
	};
	const handleManualSync = async () => {
		setIsSyncBusy(true);
		setActionMsg(null);
		try {
			const res = await forceCloudSyncNow(isAr ? "مزامنة يدوية من إدارة الأجهزة" : "Manual sync");
			if (res.success) setActionMsg({
				type: "ok",
				text: isAr ? "تمت المزامنة الفورية ودمج البيانات مع السحابة" : "Synced & merged successfully"
			});
			else if (res.error) setActionMsg({
				type: "err",
				text: formatFriendlySyncError(res.error, isAr)
			});
		} finally {
			setIsSyncBusy(false);
		}
	};
	const handleCleanInactiveDevices = async () => {
		setIsCleaningDevices(true);
		setActionMsg(null);
		try {
			const res = await removeInactiveDevices();
			if (res.error) setActionMsg({
				type: "err",
				text: formatFriendlySyncError(res.error, isAr)
			});
			else setActionMsg({
				type: "ok",
				text: res.removedCount > 0 ? isAr ? `تمت إزالة ${res.removedCount} أجهزة خاملة/قديمة من القائمة بنجاح` : `Removed ${res.removedCount} inactive devices` : isAr ? "جميع الأجهزة المسجلة حالياً نشطة ولا توجد أجهزة خاملة" : "All registered devices are currently active"
			});
		} finally {
			setIsCleaningDevices(false);
		}
	};
	const handleCopyStoreLink = async () => {
		try {
			await navigator.clipboard.writeText(window.location.origin);
			setCopiedStoreUrl(true);
			setTimeout(() => setCopiedStoreUrl(false), 1800);
		} catch {}
	};
	const handleSaveDeviceName = async () => {
		if (!draftDeviceName.trim()) return;
		await renameCurrentDevice(draftDeviceName.trim());
		setIsEditingName(false);
		setActionMsg({
			type: "ok",
			text: isAr ? "تم تحديث اسم هذا الجهاز على جميع الأجهزة" : "Device name updated across all terminals"
		});
	};
	const handleCopyDeviceId = async () => {
		try {
			await navigator.clipboard.writeText(cloudSyncState.deviceId);
			setCopiedId(true);
			setTimeout(() => setCopiedId(false), 1800);
		} catch {}
	};
	const handleAddEmail = async (e) => {
		e.preventDefault();
		if (!newStaffEmail.trim()) return;
		const res = await addAllowedSyncEmail(newStaffEmail.trim());
		if (res.success) {
			setNewStaffEmail("");
			setActionMsg({
				type: "ok",
				text: isAr ? "تمت إضافة البريد الإلكتروني لقائمة الأجهزة المصرح لها" : "Authorized email added"
			});
		} else if (res.error) setActionMsg({
			type: "err",
			text: res.error
		});
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		id: "connected-devices",
		className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5 max-w-4xl",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-start justify-between gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "space-y-1",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: `w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${isConnectedAndSynced ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400" : "bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"}`,
							children: isConnectedAndSynced ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wifi, { className: "w-5 h-5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WifiOff, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "font-black text-base text-slate-900 dark:text-white flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إدارة الأجهزة المتصلة والمزامنة الفورية" : "Connected Devices & Real-time Sync" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
								children: [
									FIRESTORE_COLLECTION,
									"/",
									cloudSyncState.storeDocId
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
							children: isAr ? "التطبيق يعمل 100% محلياً من الهاتف (IndexedDB / localStorage) أولاً، وFirestore اختياري للنسخ الاحتياطي أو المزامنة بين الأجهزة." : "100% Offline-First local persistence (IndexedDB / localStorage); Firestore cloud sync is optional."
						})] })]
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `px-3.5 py-2 rounded-2xl border text-xs font-black flex items-center gap-2 shadow-2xs ${!cloudSyncEnabled ? "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200" : isConnectedAndSynced ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300" : "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-2.5 h-2.5 rounded-full shrink-0 ${!cloudSyncEnabled ? "bg-slate-400" : isConnectedAndSynced ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: statusHeadline })]
					}), cloudSyncState.isSignedIn ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						disabled: !isOnline || isSyncBusy,
						onClick: () => void handleManualSync(),
						className: "px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 ${isSyncBusy ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: cloudSyncEnabled ? isAr ? "مزامنة الآن" : "Sync Now" : isAr ? "رفع نسخة للسحابة الآن" : "Backup to Cloud Now" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => void signOutCloudSync(),
						className: "px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, { className: "w-3.5 h-3.5 text-rose-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "خروج" : "Sign Out" })]
					})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						disabled: !isOnline || isAuthBusy,
						onClick: () => void handleSignIn(),
						className: "px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 transition-colors shadow-sm",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogIn, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAuthBusy ? isAr ? "جاري الربط..." : "Connecting..." : isAr ? "ربط حساب Google (اختياري)" : "Sign In with Google (Optional)" })]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-0.5 max-w-2xl",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-xs font-black text-slate-900 dark:text-white flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المزامنة السحابية التلقائية (نسخة احتياطية اختيارية في Firestore)" : "Automatic Cloud Sync (Optional Firestore Backup)" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: `px-2 py-0.5 rounded-md text-[10px] font-black ${cloudSyncEnabled ? "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300" : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"}`,
							children: cloudSyncEnabled ? "ON" : "OFF"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-600 dark:text-slate-400",
						children: isAr ? "جميع المنتجات والمبيعات والزبناء تُحفظ فوراً على الهاتف (IndexedDB + localStorage) وتُقرأ منه أولاً حتى بدون إنترنت. فعّل هذا الخيار فقط إذا أردت النسخ الاحتياطي السحابي أو الربط بين عدة أجهزة." : "All data saves locally first on device storage. Enable only if you want cloud backup or multi-device sync."
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					role: "switch",
					"aria-checked": cloudSyncEnabled,
					onClick: () => setCloudSyncEnabled(!cloudSyncEnabled),
					className: `px-4 py-2 rounded-xl text-xs font-black transition-colors shrink-0 border ${cloudSyncEnabled ? "bg-emerald-600 hover:bg-emerald-700 border-emerald-500 text-white" : "bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100"}`,
					children: cloudSyncEnabled ? isAr ? "مفعّلة (ON) — اضغط للإيقاف" : "Enabled (ON) — Turn OFF" : isAr ? "متوقفة (OFF) — وضع محلي 100%" : "Disabled (OFF) — 100% Local"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `px-3 py-2 rounded-xl border flex items-center justify-between font-bold ${isOnline ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300" : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "1. اتصال الإنترنت" : "1. Internet" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isOnline ? isAr ? "متصل ✅" : "Online ✅" : isAr ? "منقطع ⚠️" : "Offline ⚠️" })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `px-3 py-2 rounded-xl border flex items-center justify-between font-bold ${cloudSyncState.isSignedIn ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300" : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "2. حساب Google" : "2. Google Auth" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "truncate max-w-[140px]",
							title: cloudSyncState.userEmail || "",
							children: cloudSyncState.isSignedIn ? cloudSyncState.userEmail || (isAr ? "مفعّل ✅" : "Signed in ✅") : isAr ? "غير مسجل ⚠️" : "Required ⚠️"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `px-3 py-2 rounded-xl border flex items-center justify-between font-bold ${isConnectedAndSynced ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300" : hasSyncError ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300" : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "3. حالة المزامنة" : "3. Cloud Sync" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: cloudSyncState.status === "syncing" ? isAr ? "جاري الرفع..." : "Syncing..." : isConnectedAndSynced ? isAr ? "متزامن لحظياً ✅" : "Live ✅" : hasSyncError ? isAr ? "متوقف (خطأ) ⚠️" : "Error ⚠️" : isAr ? "في الانتظار" : "Standby" })]
					})
				]
			}),
			cloudUsage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Database, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سعة مستند Firestore السحابي" : "Firestore Snapshot Budget" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono font-black text-[11px] tabular-nums text-slate-800 dark:text-slate-100",
								dir: "ltr",
								children: [
									formatCompactBytes(cloudUsage.compactBytes),
									" / ",
									formatCompactBytes(cloudUsage.maxBytes),
									" (",
									cloudUsage.usagePercent,
									"%)"
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `h-full rounded-full transition-all ${cloudUsage.usagePercent >= 85 ? "bg-rose-500" : cloudUsage.usagePercent >= 65 ? "bg-amber-500" : "bg-emerald-500"}`,
								style: { width: `${Math.max(4, cloudUsage.usagePercent)}%` }
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[10px] text-slate-500 dark:text-slate-400",
							children: isAr ? "محمي تلقائياً بضغط الصور وحفظ الأرشيف محلياً قبل المزامنة" : "Auto-compacted before cloud sync to stay well under 1 MiB ceiling"
						})
					]
				}), idbStats && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-bold text-slate-700 dark:text-slate-200",
							children: isAr ? "التخزين المحلي (IndexedDB + صور OCR)" : "Local IndexedDB + OCR Archive"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "font-mono font-black text-[11px] tabular-nums text-slate-800 dark:text-slate-100",
							dir: "ltr",
							children: [
								idbStats.usageMB,
								" MB · ",
								idbStats.ocrCount,
								" ",
								isAr ? "فاتورة" : "scans",
								" (",
								formatCompactBytes(idbStats.ocrTotalBytes),
								")"
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[10px] text-slate-500 dark:text-slate-400",
							children: isAr ? `السعة المتاحة بالمتصفح: ${idbStats.quotaMB} MB` : `Browser quota: ${idbStats.quotaMB} MB`
						}), idbStats.ocrCount > 10 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: isPruningScans,
							onClick: async () => {
								setIsPruningScans(true);
								try {
									await pruneOldCompressedOcrScans(10);
									await refreshStorageHealth();
									setActionMsg({
										type: "ok",
										text: isAr ? "تم الاحتفاظ بآخر 10 صور مضغوطة للفواتير وتنظيف القديم بنجاح" : "Kept latest 10 compressed scans and cleared older copies"
									});
								} finally {
									setIsPruningScans(false);
								}
							},
							className: "px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900 text-amber-800 dark:text-amber-200 text-[10px] font-black",
							children: isAr ? "تنظيف الأرشيف القديم (>10)" : "Keep Latest 10"
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3 text-xs",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Archive, { className: "w-4 h-4 text-indigo-600 dark:text-indigo-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الأرشيف السحابي الشهري (تخفيف ضغط Firestore)" : "Monthly Cloud Archives" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
							children: isAr ? "نقل مبيعات ومصاريف وفواتير الأشهر الماضية لمجموعات شهرية مستقلة للحفاظ على سرعة المزامنة واستعادتها عند الحاجة." : "Archive past months into dedicated subcollections to keep live Firestore sync fast and restore any month anytime."
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [cloudSyncState.isOwner && archivableMonths.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: !isOnline || !cloudSyncState.isSignedIn || isArchivingCloud,
								onClick: async () => {
									setIsArchivingCloud(true);
									setActionMsg(null);
									try {
										const res = await archiveOlderMonthsToCloud();
										await refreshStorageHealth();
										if (res.error) setActionMsg({
											type: "err",
											text: res.error
										});
										else {
											setActionMsg({
												type: "ok",
												text: isAr ? `تمت أرشفة ${res.archivedCount} شهر سحابياً وتقليص حجم المستند المباشر بنجاح.` : `Archived ${res.archivedCount} month(s) to cloud subcollection.`
											});
											const listRes = await fetchCloudMonthlyArchivesList();
											setCloudArchives(listRes);
										}
									} finally {
										setIsArchivingCloud(false);
									}
								},
								className: "px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black text-[11px] flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Archive, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isArchivingCloud ? isAr ? "جاري الأرشفة..." : "Archiving..." : isAr ? `أرشفة الأشهر السابقة (${archivableMonths.length})` : `Archive Past Months (${archivableMonths.length})` })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: !isOnline || !cloudSyncState.isSignedIn || isLoadingArchives,
								onClick: async () => {
									setIsLoadingArchives(true);
									setActionMsg(null);
									try {
										const archives = await fetchCloudMonthlyArchivesList();
										setCloudArchives(archives);
										if (archives.length === 0) setActionMsg({
											type: "ok",
											text: isAr ? "لا توجد أشهر مؤرشفة سحابياً بعد." : "No cloud monthly archives found yet."
										});
									} catch (err) {
										setActionMsg({
											type: "err",
											text: err instanceof Error ? err.message : isAr ? "تعذر جلب الأرشيف" : "Failed to load archives"
										});
									} finally {
										setIsLoadingArchives(false);
									}
								},
								className: "px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 disabled:opacity-50 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 ${isLoadingArchives ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جلب الأرشيف السحابي" : "Load Cloud Archives" })]
							})]
						})]
					}),
					archivableMonths.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap gap-1.5 text-[10px]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-bold text-slate-600 dark:text-slate-300 self-center",
							children: isAr ? "أشهر قديمة جاهزة للأرشفة:" : "Ready to archive:"
						}), archivableMonths.slice(0, 6).map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-700 dark:text-slate-300",
							children: [
								m.monthKey,
								" (",
								m.ordersCount + m.expensesCount + m.invoicesCount + m.shiftsCount,
								")"
							]
						}, m.monthKey))]
					}),
					cloudArchives.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1",
						children: cloudArchives.map((arch) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "font-mono font-black text-slate-900 dark:text-white",
									children: arch.monthKey
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[10px] text-slate-500 font-mono tabular-nums",
									children: [
										arch.ordersCount,
										" ",
										isAr ? "طلب" : "orders",
										" · ",
										arch.totalRevenue.toFixed(0),
										" / ",
										arch.totalExpenses.toFixed(0)
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: restoringMonthKey === arch.monthKey,
								onClick: async () => {
									setRestoringMonthKey(arch.monthKey);
									setActionMsg(null);
									try {
										const res = await restoreMonthFromCloudArchive(arch.monthKey);
										setActionMsg({
											type: res.success ? "ok" : "err",
											text: res.message
										});
									} finally {
										setRestoringMonthKey(null);
									}
								},
								className: "px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] flex items-center gap-1 shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: restoringMonthKey === arch.monthKey ? isAr ? "جاري الدمج..." : "Restoring..." : isAr ? "استعادة ودمج" : "Restore" })]
							})]
						}, arch.id))
					})
				]
			}),
			(!isOnline || cloudSyncState.hasPendingLocalChanges) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 font-bold",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Database, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: !isOnline ? isAr ? "أنت تعمل الآن من النسخة الاحتياطية المحلية (localStorage + IndexedDB). ستتم المزامنة والدمج التلقائي فور عودة الإنترنت." : "Operating from offline localStorage/IndexedDB fallback. Auto-sync will merge changes when internet returns." : isAr ? "توجد تعديلات محلية محفوظة أوفلاين جاهزة للدمج والرفع نحو Firestore." : "Offline local changes ready to merge & upload to Firestore." })]
				}), isOnline && cloudSyncState.isSignedIn && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => void handleManualSync(),
					className: "px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-black text-[11px]",
					children: isAr ? "رفع ومزامنة الآن" : "Sync Pending"
				})]
			}),
			(cloudSyncState.lastError || actionMsg) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `p-3.5 rounded-2xl border text-xs font-bold flex flex-wrap items-center justify-between gap-3 ${cloudSyncState.lastError || actionMsg?.type === "err" ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300" : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start gap-2 flex-1 min-w-[200px]",
					children: [(cloudSyncState.lastError || actionMsg?.type === "err") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: cloudSyncState.lastError ? formatFriendlySyncError(cloudSyncState.lastError, isAr) : actionMsg?.text })]
				}), cloudSyncState.lastError && isOnline && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						disabled: isSyncBusy,
						onClick: () => void handleManualSync(),
						className: "px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black",
						children: isAr ? "إعادة المحاولة" : "Retry Sync"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						disabled: isAuthBusy,
						onClick: () => void handleSignIn(),
						className: "px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-[11px] font-black",
						children: isAr ? "تبديل حساب Google" : "Switch Google"
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] text-slate-500 font-semibold",
							children: isAr ? "الأجهزة النشطة الآن" : "Active Synced Devices"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums",
							children: cloudSyncState.activeDevicesCount
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] text-slate-500 font-semibold",
							children: isAr ? "إجمالي الأجهزة المسجلة" : "Registered Devices"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums",
							children: cloudSyncState.devices.length
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] text-slate-500 font-semibold",
							children: isAr ? "آخر تحديث مشترك" : "Last Store Update"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-extrabold text-slate-900 dark:text-white mt-1.5",
							children: cloudSyncState.lastUpdated ? formatRelativeTime(cloudSyncState.lastUpdated, nowMs, isAr) : isAr ? "بانتظار المزامنة" : "Pending"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] text-slate-500 font-semibold",
							children: isAr ? "آخر تعديل بواسطة" : "Last Updated By"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-bold text-slate-800 dark:text-slate-200 mt-1.5 truncate",
							title: cloudSyncState.updatedBy || "",
							children: cloudSyncState.updatedBy || (isAr ? "محلي" : "Local")
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مساحة المتجر السحابية المعزولة (Store Workspace ID)" : "Isolated Store Cloud Workspace" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
						children: isAr ? "كل حساب تاجر يحصل تلقائياً على مساحة مستقلة (store_<uid>). شارك هذا المعرف مع أجهزتك الأخرى أو انضم لمعرف متجر زميل." : "Each merchant account gets an isolated store_<uid> workspace. Share this ID across your terminals or join a colleague store."
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
							className: "px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-bold text-slate-800 dark:text-slate-200",
							children: cloudSyncState.storeDocId
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: async () => {
								try {
									await navigator.clipboard.writeText(cloudSyncState.storeDocId);
									setCopiedStoreId(true);
									setTimeout(() => setCopiedStoreId(false), 1800);
								} catch {}
							},
							className: "px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1",
							children: [copiedStoreId ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedStoreId ? isAr ? "تم النسخ" : "Copied" : isAr ? "نسخ" : "Copy" })]
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2 pt-1",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: joinStoreInput,
							onChange: (e) => setJoinStoreInput(e.target.value),
							placeholder: isAr ? "أدخل معرف متجر للانضمام (مثال: store_abc123...)" : "Enter store ID to join (e.g. store_abc123)",
							className: "flex-1 min-w-[200px] px-3 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white",
							dir: "ltr"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								const res = joinCloudStore(joinStoreInput.trim());
								setActionMsg({
									type: res.success ? "ok" : "err",
									text: res.message
								});
								if (res.success) setJoinStoreInput("");
							},
							className: "px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap transition-colors",
							children: isAr ? "انضمام لمتجر زميل" : "Join Store"
						}),
						cloudSyncState.customStoreDocId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								usePersonalCloudStore();
								setActionMsg({
									type: "ok",
									text: isAr ? "تمت العودة إلى مساحة متجرك الشخصي المستقل بنجاح" : "Switched back to your personal store workspace"
								});
							},
							className: "px-3.5 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 text-xs font-bold whitespace-nowrap",
							children: isAr ? "العودة لمتجري المستقل" : "Back to My Store"
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/60 flex flex-wrap items-center justify-between gap-3",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1 min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black",
							children: isAr ? "هذا الجهاز" : "THIS DEVICE"
						}), isEditingName ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: draftDeviceName,
									onChange: (e) => setDraftDeviceName(e.target.value),
									className: "px-2.5 py-1 text-xs font-bold rounded-lg bg-white dark:bg-slate-900 border border-emerald-400 text-slate-900 dark:text-white",
									placeholder: isAr ? "مثال: كاشير 1 - الباب" : "Terminal name"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void handleSaveDeviceName(),
									className: "px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold",
									children: isAr ? "حفظ" : "Save"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setDraftDeviceName(cloudSyncState.deviceName);
										setIsEditingName(false);
									},
									className: "px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold",
									children: isAr ? "إلغاء" : "Cancel"
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-sm font-black text-slate-900 dark:text-white",
								children: cloudSyncState.deviceName
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setIsEditingName(true),
								className: "p-1 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-white dark:hover:bg-slate-800",
								title: isAr ? "تعديل اسم الجهاز" : "Rename Device",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PenLine, { className: "w-3.5 h-3.5" })
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700",
								children: ["ID: ", cloudSyncState.deviceId]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleCopyDeviceId(),
								className: "inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline",
								children: [copiedId ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedId ? isAr ? "تم النسخ" : "Copied" : isAr ? "نسخ المعرف" : "Copy ID" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleCopyStoreLink(),
								className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50",
								children: [copiedStoreUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link2, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedStoreUrl ? isAr ? "تم نسخ رابط الربط" : "Link Copied" : isAr ? "نسخ رابط فتح المتجر على جهاز آخر" : "Copy Join Link" })]
							}),
							cloudSyncState.userEmail && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-bold text-slate-700 dark:text-slate-300",
								children: ["· ", cloudSyncState.userEmail]
							})
						]
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-2.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
						className: "text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `قائمة الأجهزة المتزامنة مع Firestore (${cloudSyncState.devices.length})` : `Firestore Synced Devices (${cloudSyncState.devices.length})` })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [cloudSyncState.isOwner && cloudSyncState.devices.some((d) => d.deviceId !== cloudSyncState.deviceId && (d.online === false || nowMs - (d.lastUpdatedMs || 0) >= 3e5)) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: isCleaningDevices,
							onClick: () => void handleCleanInactiveDevices(),
							className: "px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-600 hover:text-rose-600 dark:text-slate-300 text-[11px] font-bold transition-colors",
							children: isCleaningDevices ? isAr ? "جاري التنظيف..." : "Cleaning..." : isAr ? "تنظيف الأجهزة الخاملة" : "Remove Inactive"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] text-slate-500",
							children: isAr ? "يتم تحديث القائمة تلقائياً في نفس الثانية" : "Auto-updated live via onSnapshot"
						})]
					})]
				}), !cloudSyncState.isSignedIn ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 text-center space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-bold text-slate-700 dark:text-slate-300",
						children: isAr ? "قم بربط حساب Google على هذا الجهاز وعلى باقي الأجهزة (بنفس البريد أو عبر قائمة المصرح لهم) لعرض ومزامنة جميع الأجهزة فوراً." : "Sign in with Google on this terminal and other POS devices to view & sync all connected devices in real time."
					}), isCapacitorNativeOrWebView() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] font-semibold text-amber-700 dark:text-amber-300",
						children: isAr ? "ملاحظة APK: جميع المبيعات والكريدي تُحفظ تلقائياً في ذاكرة الهاتف الدائمة (IndexedDB). إذا رفضت Google تسجيل الدخول داخل WebView، افتح التطبيق عبر متصفح Chrome أو TWA للمزامنة السحابية." : "APK Note: All sales and credit records are persisted locally on your phone (IndexedDB). If Google blocks WebView OAuth, use Chrome PWA / TWA for cloud sync."
					})]
				}) : cloudSyncState.devices.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "p-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 text-center text-xs text-slate-500",
					children: isAr ? "جاري تسجيل هذا الجهاز ومزامنة البيانات مع السحابة..." : "Registering this device and fetching connected terminals..."
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "space-y-2",
					children: cloudSyncState.devices.map((dev) => {
						const isMe = dev.deviceId === cloudSyncState.deviceId;
						const ageMs = nowMs - (dev.lastUpdatedMs || 0);
						const isWithinWindow = dev.online && (isMe || ageMs < 3e5);
						const isFresh = dev.online && (isMe || ageMs < 12e4);
						const MobileOrDesktopIcon = isMobileAgent(dev.userAgent) ? Smartphone : Laptop;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-3.5 rounded-2xl border transition-colors flex flex-wrap items-center justify-between gap-3 ${isMe ? "bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800" : "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start gap-3 min-w-0 flex-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isWithinWindow ? isFresh ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400" : "bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400" : "bg-slate-200 dark:bg-slate-800 text-slate-500"}`,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MobileOrDesktopIcon, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0 space-y-1 flex-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-black text-slate-900 dark:text-white truncate",
													children: dev.deviceName
												}),
												isMe && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black",
													children: isAr ? "هذا الجهاز" : "This Device"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: `px-2 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 ${isWithinWindow ? isFresh ? "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300" : "bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300" : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`,
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-1.5 h-1.5 rounded-full ${isWithinWindow ? isFresh ? "bg-emerald-500 animate-pulse" : "bg-sky-500" : "bg-slate-400"}` }), isWithinWindow ? isFresh ? isAr ? "متصل الآن" : "Active Now" : isAr ? "متزامن" : "Synced" : isAr ? "خامل / غير متصل" : "Offline / Idle"]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "inline-flex items-center gap-1 font-semibold",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserCheck, { className: "w-3 h-3 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: dev.cashierName })]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-[10px] text-slate-400",
													children: dev.userAgent
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono text-[10px] text-slate-400",
													children: ["#", dev.deviceId]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[11px]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, { className: "w-3 h-3 text-emerald-600 shrink-0" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "آخر نشاط:" : "Last activity:" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-emerald-700 dark:text-emerald-400",
														children: dev.lastActivity
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "inline-flex items-center gap-1 text-slate-500 dark:text-slate-400",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3 h-3 shrink-0" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تاريخ المزامنة:" : "Sync date:" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-mono font-semibold text-slate-700 dark:text-slate-300",
														dir: "ltr",
														children: formatSyncDateTime(dev.lastSyncAt, isAr)
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-[10px] font-bold text-slate-400",
														children: [
															"(",
															formatRelativeTime(dev.lastUpdatedMs, nowMs, isAr),
															")"
														]
													})
												]
											})]
										})
									]
								})]
							}), cloudSyncState.isOwner && !isMe && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "shrink-0",
								children: confirmRemoveId === dev.deviceId ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => {
											removeConnectedDevice(dev.deviceId);
											setConfirmRemoveId(null);
										},
										className: "px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black",
										children: isAr ? "تأكيد الإزالة" : "Confirm"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setConfirmRemoveId(null),
										className: "px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold",
										children: isAr ? "إلغاء" : "Cancel"
									})]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setConfirmRemoveId(dev.deviceId),
									className: "p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors",
									title: isAr ? "إزالة الجهاز من القائمة" : "Remove Device",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
								})
							})]
						}, dev.deviceId);
					})
				})]
			}),
			cloudSyncState.isSignedIn && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-extrabold text-slate-900 dark:text-white",
								children: isAr ? "صلاحية ربط أجهزة إضافية بحسابات Google أخرى" : "Authorized Staff Google Accounts"
							})]
						}), cloudSyncState.ownerEmail && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-[11px] font-mono font-bold text-slate-500",
							children: [
								isAr ? "مالك المتجر:" : "Owner:",
								" ",
								cloudSyncState.ownerEmail
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-500 dark:text-slate-400",
						children: isAr ? "أي جهاز مسجل بنفس حساب المالك يتزامن تلقائياً (حتى 10 أجهزة أو أكثر). إذا أردت ربط جهاز كاشير ببريد Google مختلف، أضف بريده هنا:" : "Any device using the owner account syncs automatically (10+ devices). Add extra cashier Google emails below if needed:"
					}),
					cloudSyncState.isOwner && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: (e) => void handleAddEmail(e),
						className: "flex flex-wrap gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative flex-1 min-w-[220px]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "email",
								dir: "ltr",
								value: newStaffEmail,
								onChange: (e) => setNewStaffEmail(e.target.value),
								placeholder: "cashier@gmail.com",
								className: "w-full ps-9 pe-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							className: "px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "منح صلاحية المزامنة" : "Authorize Email" })]
						})]
					}),
					cloudSyncState.allowedEmails.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap gap-2",
						children: cloudSyncState.allowedEmails.map((em) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: em }), cloudSyncState.isOwner && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void removeAllowedSyncEmail(em),
								className: "text-rose-500 hover:text-rose-700 font-black",
								title: isAr ? "سحب الصلاحية" : "Revoke",
								children: "×"
							})]
						}, em))
					})
				]
			})
		]
	});
};
// src/components/settings/SettingsView.tsx
var SettingsView = () => {
	const { settings, updateSettings, resetToDemoData, exportDatabaseJson, restoreCompleteBackupFile, buildFullBackupObject, buildCompleteUnifiedBackupObject, exportImagesBackupJson, importImagesBackupJson, exportUnifiedCatalogHtmlFile, importUnifiedCatalogFile, exportCompleteAllInOneBackupFile, localSnapshotAt, saveLocalSnapshot, restoreLocalSnapshot, products, categories, remoteOrders, invoicesTrashState, language, users, addUser, updateUser, deleteUser, zakatSummary, cpuSettings, updateCpuSettings, allPalettes, activePalette, selectPalette, createCustomPalette, updateCustomPalette, deleteCustomPalette, notificationPermission, requestNotificationPermission, triggerTestStockAlert, triggerTestTheftAlert, unresolvedTheftAlerts, currentUser, verifyManagerPin, verifyMahalPin, updateMahalPin, cloudSyncState, supabaseSyncState, syncSupabaseNow, isOnline } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [settingsSubTab, setSettingsSubTab] = (0, import_react.useState)(() => {
		try {
			if (sessionStorage.getItem("kadi_settings_subtab") === "devices") {
				sessionStorage.removeItem("kadi_settings_subtab");
				return "devices";
			}
		} catch {}
		return "all";
	});
	(0, import_react.useEffect)(() => {
		const handleOpenDevices = () => {
			setSettingsSubTab("devices");
			try {
				sessionStorage.removeItem("kadi_settings_subtab");
			} catch {}
		};
		window.addEventListener("kadi:open-connected-devices", handleOpenDevices);
		return () => window.removeEventListener("kadi:open-connected-devices", handleOpenDevices);
	}, []);
	const [savedToast, setSavedToast] = (0, import_react.useState)(false);
	const [importError, setImportError] = (0, import_react.useState)(null);
	const [importSuccess, setImportSuccess] = (0, import_react.useState)(null);
	const [isExportingAllInOne, setIsExportingAllInOne] = (0, import_react.useState)(false);
	const [isExportingJson, setIsExportingJson] = (0, import_react.useState)(false);
	const [isRestoringBackup, setIsRestoringBackup] = (0, import_react.useState)(false);
	const [restoredTick, setRestoredTick] = (0, import_react.useState)(0);
	const [mahalPin, setMahalPin] = (0, import_react.useState)(() => {
		try {
			return localStorage.getItem("pin_mahal") || "1234";
		} catch {
			return "1234";
		}
	});
	const [restorePinModalStep, setRestorePinModalStep] = (0, import_react.useState)("closed");
	const [isRestoreButtonUnlocked, setIsRestoreButtonUnlocked] = (0, import_react.useState)(false);
	const [snapshotPinInput, setSnapshotPinInput] = (0, import_react.useState)("");
	const [snapshotPinError, setSnapshotPinError] = (0, import_react.useState)(null);
	const [showChangeMahalPinModal, setShowChangeMahalPinModal] = (0, import_react.useState)(false);
	const [currentMahalPinInput, setCurrentMahalPinInput] = (0, import_react.useState)("");
	const [newMahalPinInput, setNewMahalPinInput] = (0, import_react.useState)("");
	const [newMahalPinError, setNewMahalPinError] = (0, import_react.useState)(null);
	const [mahalPinSuccessMsg, setMahalPinSuccessMsg] = (0, import_react.useState)(null);
	const [showBluetoothModal, setShowBluetoothModal] = (0, import_react.useState)(false);
	const [showBluetoothPrinterModal, setShowBluetoothPrinterModal] = (0, import_react.useState)(false);
	const [btPrinterState, setBtPrinterState] = (0, import_react.useState)(() => bluetoothPrinter.getState());
	const [printerToast, setPrinterToast] = (0, import_react.useState)(null);
	const [showImportProductsModal, setShowImportProductsModal] = (0, import_react.useState)(false);
	const [showClearAllInvoicesModal, setShowClearAllInvoicesModal] = (0, import_react.useState)(false);
	const [showInvoicesTrashModal, setShowInvoicesTrashModal] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		return bluetoothPrinter.subscribe(setBtPrinterState);
	}, []);
	const [storeName, setStoreName] = (0, import_react.useState)(settings.storeName);
	const [storeLogo, setStoreLogo] = (0, import_react.useState)(settings.storeLogo);
	const [logoError, setLogoError] = (0, import_react.useState)(null);
	const [taxNumber, setTaxNumber] = (0, import_react.useState)(settings.taxNumber);
	const [commercialRegistration, setCommercialRegistration] = (0, import_react.useState)(settings.commercialRegistration);
	const [phone, setPhone] = (0, import_react.useState)(settings.phone);
	const [address, setAddress] = (0, import_react.useState)(settings.address);
	const [publicAppUrl, setPublicAppUrl] = (0, import_react.useState)(() => {
		const raw = settings.publicAppUrl?.trim() || "";
		return raw && !raw.includes("kadi-pos-r433") ? raw : OFFICIAL_APP_URL;
	});
	const [showJsonTransferModal, setShowJsonTransferModal] = (0, import_react.useState)(false);
	const [jsonTransferMode, setJsonTransferMode] = (0, import_react.useState)("paste");
	const [jsonTransferText, setJsonTransferText] = (0, import_react.useState)("");
	const [copiedJsonTransfer, setCopiedJsonTransfer] = (0, import_react.useState)(false);
	const [copiedStoreQr, setCopiedStoreQr] = (0, import_react.useState)(false);
	const [currency, setCurrency] = (0, import_react.useState)(settings.currency);
	const [currencySymbol, setCurrencySymbol] = (0, import_react.useState)(settings.currencySymbol);
	const [taxRate, setTaxRate] = (0, import_react.useState)(settings.taxRate);
	const [loyaltyEnabled, setLoyaltyEnabled] = (0, import_react.useState)(settings.loyaltyEnabled ?? true);
	const [loyaltyPointsPer100, setLoyaltyPointsPer100] = (0, import_react.useState)(settings.loyaltyPointsPer100 ?? 10);
	const [loyaltyPointValue, setLoyaltyPointValue] = (0, import_react.useState)(settings.loyaltyPointValue ?? 1);
	const [receiptHeaderMsg, setReceiptHeaderMsg] = (0, import_react.useState)(settings.receiptHeaderMsg ?? "أهلاً وسهلاً بكم! نتمنى لكم تسوقاً سعيداً ومباركاً.");
	const [showReceiptHeaderMsg, setShowReceiptHeaderMsg] = (0, import_react.useState)(settings.showReceiptHeaderMsg ?? true);
	const [receiptFooterMsg, setReceiptFooterMsg] = (0, import_react.useState)(settings.receiptFooterMsg);
	const [showReceiptFooterMsg, setShowReceiptFooterMsg] = (0, import_react.useState)(settings.showReceiptFooterMsg ?? true);
	const [showSimplifiedTaxInvoiceLabel, setShowSimplifiedTaxInvoiceLabel] = (0, import_react.useState)(settings.showSimplifiedTaxInvoiceLabel ?? false);
	const [showTaxOnInvoice, setShowTaxOnInvoice] = (0, import_react.useState)(settings.showTaxOnInvoice ?? false);
	const [enableSoundEffects, setEnableSoundEffects] = (0, import_react.useState)(settings.enableSoundEffects);
	const [enableLowStockPushNotifications, setEnableLowStockPushNotifications] = (0, import_react.useState)(settings.enableLowStockPushNotifications ?? true);
	const [enableLowStockVisualAlerts, setEnableLowStockVisualAlerts] = (0, import_react.useState)(settings.enableLowStockVisualAlerts ?? true);
	const [enableLowStockAudioAlert, setEnableLowStockAudioAlert] = (0, import_react.useState)(settings.enableLowStockAudioAlert ?? true);
	const [theftSettings, setTheftSettings] = (0, import_react.useState)(() => ({
		...DEFAULT_THEFT_ALERT_SETTINGS,
		...settings.theftAlertSettings || {}
	}));
	const [selectedLang, setSelectedLang] = (0, import_react.useState)(settings.language);
	const [themeMode, setThemeMode] = (0, import_react.useState)(settings.themeMode || "auto_system");
	const [protectInventoryWithPin, setProtectInventoryWithPin] = (0, import_react.useState)(settings.protectInventoryWithPin ?? false);
	const [protectSettingsWithPin, setProtectSettingsWithPin] = (0, import_react.useState)(settings.protectSettingsWithPin ?? false);
	const [requirePinForRestoreDefaults, setRequirePinForRestoreDefaults] = (0, import_react.useState)(settings.requirePinForRestoreDefaults ?? false);
	const [allowCashierRestoreDefaults, setAllowCashierRestoreDefaults] = (0, import_react.useState)(settings.allowCashierRestoreDefaults ?? false);
	const [showRestoreDefaultsModal, setShowRestoreDefaultsModal] = (0, import_react.useState)(false);
	const [restorePinInput, setRestorePinInput] = (0, import_react.useState)("");
	const [restorePermissionError, setRestorePermissionError] = (0, import_react.useState)(null);
	const [showManagerPinValue, setShowManagerPinValue] = (0, import_react.useState)(false);
	const [pinSavedToast, setPinSavedToast] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		if (restoredTick === 0) return;
		setStoreName(settings.storeName);
		setStoreLogo(settings.storeLogo);
		setTaxNumber(settings.taxNumber);
		setCommercialRegistration(settings.commercialRegistration);
		setPhone(settings.phone);
		setAddress(settings.address);
		const rawUrl = settings.publicAppUrl?.trim() || "";
		setPublicAppUrl(rawUrl && !rawUrl.includes("kadi-pos-r433") ? rawUrl : OFFICIAL_APP_URL);
		setCurrency(settings.currency);
		setCurrencySymbol(settings.currencySymbol);
		setTaxRate(settings.taxRate);
		setLoyaltyEnabled(settings.loyaltyEnabled ?? true);
		setLoyaltyPointsPer100(settings.loyaltyPointsPer100 ?? 10);
		setLoyaltyPointValue(settings.loyaltyPointValue ?? 1);
		setReceiptHeaderMsg(settings.receiptHeaderMsg ?? "أهلاً وسهلاً بكم! نتمنى لكم تسوقاً سعيداً ومباركاً.");
		setShowReceiptHeaderMsg(settings.showReceiptHeaderMsg ?? true);
		setReceiptFooterMsg(settings.receiptFooterMsg);
		setShowReceiptFooterMsg(settings.showReceiptFooterMsg ?? true);
		setShowSimplifiedTaxInvoiceLabel(settings.showSimplifiedTaxInvoiceLabel ?? false);
		setShowTaxOnInvoice(settings.showTaxOnInvoice ?? false);
		setEnableSoundEffects(settings.enableSoundEffects);
		setEnableLowStockPushNotifications(settings.enableLowStockPushNotifications ?? true);
		setEnableLowStockVisualAlerts(settings.enableLowStockVisualAlerts ?? true);
		setEnableLowStockAudioAlert(settings.enableLowStockAudioAlert ?? true);
		setTheftSettings({
			...DEFAULT_THEFT_ALERT_SETTINGS,
			...settings.theftAlertSettings || {}
		});
		setSelectedLang(settings.language);
		setThemeMode(settings.themeMode || "auto_system");
		setProtectInventoryWithPin(settings.protectInventoryWithPin ?? false);
		setProtectSettingsWithPin(settings.protectSettingsWithPin ?? false);
		setRequirePinForRestoreDefaults(settings.requirePinForRestoreDefaults ?? false);
		setAllowCashierRestoreDefaults(settings.allowCashierRestoreDefaults ?? false);
		try {
			setMahalPin(localStorage.getItem("pin_mahal") || "1234");
		} catch {}
	}, [restoredTick, settings]);
	const [showAddUserModal, setShowAddUserModal] = (0, import_react.useState)(false);
	const [newUserName, setNewUserName] = (0, import_react.useState)("");
	const [newUserRole, setNewUserRole] = (0, import_react.useState)("cashier");
	const [newUserPin, setNewUserPin] = (0, import_react.useState)("0000");
	const [newUserAvatar, setNewUserAvatar] = (0, import_react.useState)("🧑‍💻");
	const [editingUserId, setEditingUserId] = (0, import_react.useState)(null);
	const [editUserName, setEditUserName] = (0, import_react.useState)("");
	const [editUserRole, setEditUserRole] = (0, import_react.useState)("cashier");
	const [editUserPin, setEditUserPin] = (0, import_react.useState)("");
	const [editUserAvatar, setEditUserAvatar] = (0, import_react.useState)("👤");
	const [showPaletteCreator, setShowPaletteCreator] = (0, import_react.useState)(false);
	const [editingPaletteId, setEditingPaletteId] = (0, import_react.useState)(null);
	const [palName, setPalName] = (0, import_react.useState)("");
	const [palPrimary, setPalPrimary] = (0, import_react.useState)("#2563eb");
	const [palAccent, setPalAccent] = (0, import_react.useState)("#38bdf8");
	const [palDarkBg, setPalDarkBg] = (0, import_react.useState)("#04070f");
	const [palDarkCard, setPalDarkCard] = (0, import_react.useState)("#0a1120");
	const [palPreferredMode, setPalPreferredMode] = (0, import_react.useState)("keep");
	const [paletteToast, setPaletteToast] = (0, import_react.useState)(null);
	const openNewPaletteCreator = (template) => {
		setEditingPaletteId(null);
		setPalName(template ? `${isAr ? "نسخة من" : "Copy of"} ${isAr ? template.name : template.nameEn || template.name}` : isAr ? "باليت متجري الخاصة" : "My Store Palette");
		setPalPrimary(template?.primaryColor || "#0ea5e9");
		setPalAccent(template?.accentColor || "#38bdf8");
		setPalDarkBg(template?.darkBgColor || "#04070f");
		setPalDarkCard(template?.darkCardColor || "#0a1120");
		setPalPreferredMode(template?.preferredMode || "keep");
		setShowPaletteCreator(true);
	};
	const openEditPalette = (pal) => {
		setEditingPaletteId(pal.id);
		setPalName(pal.name);
		setPalPrimary(pal.primaryColor);
		setPalAccent(pal.accentColor);
		setPalDarkBg(pal.darkBgColor);
		setPalDarkCard(pal.darkCardColor);
		setPalPreferredMode(pal.preferredMode || "keep");
		setShowPaletteCreator(true);
	};
	const handleSavePalette = () => {
		const cleanName = palName.trim();
		if (!cleanName) return;
		if (editingPaletteId) {
			updateCustomPalette(editingPaletteId, {
				name: cleanName,
				nameEn: cleanName,
				primaryColor: palPrimary,
				accentColor: palAccent,
				darkBgColor: palDarkBg,
				darkCardColor: palDarkCard,
				preferredMode: palPreferredMode
			});
			selectPalette(editingPaletteId);
			setPaletteToast(isAr ? `تم تحديث وتفعيل الباليت "${cleanName}" بنجاح` : `Updated & activated "${cleanName}"`);
		} else {
			createCustomPalette({
				name: cleanName,
				nameEn: cleanName,
				primaryColor: palPrimary,
				accentColor: palAccent,
				darkBgColor: palDarkBg,
				darkCardColor: palDarkCard,
				preferredMode: palPreferredMode
			}, true);
			setPaletteToast(isAr ? `تم إنشاء وتفعيل الباليت "${cleanName}" بنجاح` : `Created & activated "${cleanName}"`);
		}
		setShowPaletteCreator(false);
		setEditingPaletteId(null);
		setTimeout(() => setPaletteToast(null), 3500);
	};
	const [whatsappBusinessPhone, setWhatsappBusinessPhone] = (0, import_react.useState)(settings.whatsappBusinessPhone || settings.phone || "");
	const [cpuTaxRatePct, setCpuTaxRatePct] = (0, import_react.useState)(cpuSettings.taxRatePct);
	const [cpuProfCoeffPct, setCpuProfCoeffPct] = (0, import_react.useState)(cpuSettings.professionCoeffPct);
	const [cpuRetCoeff, setCpuRetCoeff] = (0, import_react.useState)(cpuSettings.retirementCoeff);
	const [cpuRetEnabled, setCpuRetEnabled] = (0, import_react.useState)(cpuSettings.retirementEnabled);
	const [cpuAlertDays, setCpuAlertDays] = (0, import_react.useState)(cpuSettings.alertDaysBeforeDue);
	const [cpuPriorDays, setCpuPriorDays] = (0, import_react.useState)(cpuSettings.priorAccumulatedDays);
	const [cpuBracketsDraft, setCpuBracketsDraft] = (0, import_react.useState)(cpuSettings.cnssBrackets);
	const [receiptPaperWidth, setReceiptPaperWidth] = (0, import_react.useState)(settings.receiptPaperWidth || "80mm");
	const [printerName, setPrinterName] = (0, import_react.useState)(settings.printerName || "طابعة إيصالات افتراضية (80mm / 58mm)");
	const [printerConnectionType, setPrinterConnectionType] = (0, import_react.useState)(settings.printerConnectionType || "browser_dialog");
	const [autoPrintOnCheckout, setAutoPrintOnCheckout] = (0, import_react.useState)(settings.autoPrintOnCheckout || false);
	const [managerPin, setManagerPin] = (0, import_react.useState)(settings.managerPin || "1234");
	(0, import_react.useEffect)(() => {
		if (settings.printerName) setPrinterName(settings.printerName);
		if (settings.printerConnectionType) setPrinterConnectionType(settings.printerConnectionType);
	}, [settings.printerName, settings.printerConnectionType]);
	(0, import_react.useEffect)(() => {
		setProtectInventoryWithPin(settings.protectInventoryWithPin ?? false);
		setProtectSettingsWithPin(settings.protectSettingsWithPin ?? false);
		setRequirePinForRestoreDefaults(settings.requirePinForRestoreDefaults ?? false);
		setAllowCashierRestoreDefaults(settings.allowCashierRestoreDefaults ?? false);
		setShowSimplifiedTaxInvoiceLabel(settings.showSimplifiedTaxInvoiceLabel ?? false);
		setShowTaxOnInvoice(settings.showTaxOnInvoice ?? false);
		setManagerPin(settings.managerPin || "1234");
	}, [
		settings.protectInventoryWithPin,
		settings.protectSettingsWithPin,
		settings.requirePinForRestoreDefaults,
		settings.allowCashierRestoreDefaults,
		settings.showSimplifiedTaxInvoiceLabel,
		settings.showTaxOnInvoice,
		settings.managerPin
	]);
	const [goldPricePerGram, setGoldPricePerGram] = (0, import_react.useState)(settings.goldPricePerGram ?? 750);
	const [zakatCashOnHand, setZakatCashOnHand] = (0, import_react.useState)(settings.zakatCashOnHand ?? 5e3);
	const [zakatPayableDebts, setZakatPayableDebts] = (0, import_react.useState)(settings.zakatPayableDebts ?? 0);
	const dynamicNisabValue = Math.max(0, (goldPricePerGram || 0) * 85);
	const handleSave = (e) => {
		e.preventDefault();
		updateSettings({
			storeName,
			storeLogo,
			taxNumber,
			commercialRegistration,
			phone,
			address,
			currency,
			currencySymbol,
			taxRate: Number(taxRate),
			loyaltyEnabled,
			loyaltyPointsPer100: Math.max(0, Number(loyaltyPointsPer100) || 0),
			loyaltyPointValue: Math.max(0, Number(loyaltyPointValue) || 0),
			receiptHeaderMsg: receiptHeaderMsg.trim(),
			showReceiptHeaderMsg,
			receiptFooterMsg: receiptFooterMsg.trim(),
			showReceiptFooterMsg,
			showSimplifiedTaxInvoiceLabel,
			showTaxOnInvoice,
			enableSoundEffects,
			enableLowStockPushNotifications,
			enableLowStockVisualAlerts,
			enableLowStockAudioAlert,
			theftAlertSettings: theftSettings,
			language: selectedLang,
			themeMode,
			protectInventoryWithPin,
			protectSettingsWithPin,
			requirePinForRestoreDefaults,
			allowCashierRestoreDefaults,
			receiptPaperWidth,
			printerName,
			printerConnectionType,
			autoPrintOnCheckout,
			managerPin: managerPin.trim() || "1234",
			goldPricePerGram: Math.max(0, Number(goldPricePerGram) || 0),
			zakatCashOnHand: Math.max(0, Number(zakatCashOnHand) || 0),
			zakatPayableDebts: Math.max(0, Number(zakatPayableDebts) || 0),
			whatsappBusinessPhone: whatsappBusinessPhone.trim(),
			publicAppUrl: publicAppUrl.trim() || "https://kadi-pos.vercel.app"
		});
		updateCpuSettings({
			taxRatePct: Math.max(0, Number(cpuTaxRatePct) || 0),
			professionCoeffPct: Math.max(0, Number(cpuProfCoeffPct) || 0),
			retirementCoeff: Math.max(0, Number(cpuRetCoeff) || 0),
			retirementEnabled: cpuRetEnabled,
			alertDaysBeforeDue: Math.max(1, Number(cpuAlertDays) || 7),
			priorAccumulatedDays: Math.max(0, Number(cpuPriorDays) || 0),
			cnssBrackets: cpuBracketsDraft
		});
		setSavedToast(true);
		setTimeout(() => setSavedToast(false), 2500);
	};
	const handleAddNewUser = (e) => {
		e.preventDefault();
		if (!newUserName.trim()) return;
		addUser({
			name: newUserName.trim(),
			role: newUserRole,
			pin: newUserPin.trim() || "0000",
			avatar: newUserAvatar,
			active: true
		});
		setNewUserName("");
		setNewUserPin("0000");
		setShowAddUserModal(false);
	};
	const handleTestPrint = async () => {
		if (printerConnectionType === "bluetooth") {
			if (!bluetoothPrinter.isConnected()) {
				setShowBluetoothPrinterModal(true);
				return;
			}
			const res = await bluetoothPrinter.printTestPage(storeName, receiptPaperWidth, language);
			if (res.success) {
				setPrinterToast(isAr ? `تمت الطباعة التجريبية عبر البلوتوث (${receiptPaperWidth})` : `Bluetooth test page sent (${receiptPaperWidth})`);
				setTimeout(() => setPrinterToast(null), 3e3);
			} else if (res.error) {
				setPrinterToast(res.error);
				setTimeout(() => setPrinterToast(null), 4e3);
			}
			return;
		}
		window.print();
	};
	const handleCurrencyChange = (curr) => {
		setCurrency(curr);
		if (curr === "SAR") setCurrencySymbol("ر.س");
		else if (curr === "MAD") setCurrencySymbol("د.م");
		else if (curr === "AED") setCurrencySymbol("د.إ");
		else if (curr === "KWD") setCurrencySymbol("د.ك");
		else if (curr === "USD") setCurrencySymbol("$");
		else if (curr === "EUR") setCurrencySymbol("€");
	};
	const readFileTextSafe = (file) => {
		if (typeof file.text === "function") return file.text();
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = (evt) => resolve(String(evt.target?.result || ""));
			reader.onerror = () => reject(reader.error || /* @__PURE__ */ new Error("Failed to read file"));
			reader.readAsText(file);
		});
	};
	const handleImportFile = async (e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file || isRestoringBackup) return;
		setIsRestoringBackup(true);
		setImportError(null);
		setImportSuccess(null);
		try {
			const content = await readFileTextSafe(file);
			const res = await restoreCompleteBackupFile(content);
			if (res.success) {
				setRestoredTick((t) => t + 1);
				const s = res.stats;
				setImportError(null);
				setImportSuccess(isAr ? s ? `✅ تم استرجاع النسخة الاحتياطية وكلشي رجع كيفما كان (${s.productsCount} سلعة · ${s.productImagesCount} صورة · ${s.ordersCount} فاتورة · ${s.creditTransactionsCount} عملية كريدي · ${s.customersCount} زبون)` : "✅ تم استيراد واسترجاع النسخة الشاملة وكافة البيانات بنجاح!" : s ? `✅ Everything restored cleanly (${s.productsCount} products · ${s.productImagesCount} photos · ${s.ordersCount} invoices · ${s.creditTransactionsCount} credit entries · ${s.customersCount} customers)` : "✅ Complete backup & database restored successfully!");
				setTimeout(() => setImportSuccess(null), 8e3);
			} else {
				setImportSuccess(null);
				setImportError(res.error || (isAr ? "ملف النسخة الاحتياطية غير صالح أو تالف (اختر ملف JSON أو HTML من Kadi POS)" : "Invalid backup file (please select a valid JSON or HTML Kadi POS backup)"));
			}
		} catch {
			setImportSuccess(null);
			setImportError(isAr ? "تعذر قراءة الملف المختار. جرب اختيار الملف من الذاكرة المحلية." : "Failed to read the selected file.");
		} finally {
			setIsRestoringBackup(false);
		}
	};
	const handleImportImagesFile = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = (evt) => {
			const content = evt.target?.result;
			const res = importImagesBackupJson(content);
			if (res.success) {
				setImportError(null);
				const total = res.restoredProducts + res.restoredCategories + (res.restoredLogo ? 1 : 0);
				setImportSuccess(total > 0 ? isAr ? `تم استرجاع الصور بنجاح (${res.restoredProducts} صورة منتج · ${res.restoredCategories} صورة قسم${res.restoredLogo ? " · شعار المتجر" : ""})` : `Images restored (${res.restoredProducts} products, ${res.restoredCategories} categories${res.restoredLogo ? ", store logo" : ""})` : isAr ? "ملف الصور مقروء ولكن جميع الصور المطابقة موجودة مسبقاً" : "Images file read; all matching images are already up to date");
				setTimeout(() => setImportSuccess(null), 5e3);
			} else {
				setImportSuccess(null);
				setImportError(isAr ? "ملف نسخ الصور غير صالح أو تالف" : "Invalid images backup JSON file");
			}
		};
		reader.readAsText(file);
		e.target.value = "";
	};
	const handleImportUnifiedCatalogFile = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = (evt) => {
			const content = String(evt.target?.result || "");
			const res = importUnifiedCatalogFile(content, "merge");
			if (res.success) {
				setImportError(null);
				setImportSuccess(isAr ? `✅ تم استيراد النسخة الموحدة: +${res.added} سلعة جديدة · تحديث ${res.updated} سلعة (${res.imagesRestored} صورة مستعادة)` : `✅ Unified catalog imported: +${res.added} added, ${res.updated} updated (${res.imagesRestored} photos)`);
				setTimeout(() => setImportSuccess(null), 5500);
			} else {
				setImportSuccess(null);
				setImportError(res.message || (isAr ? "الملف لا يحتوي على نسخة موحدة صالحة للسلع (HTML/JSON)" : "Invalid unified catalog file (HTML/JSON)"));
			}
		};
		reader.readAsText(file);
		e.target.value = "";
	};
	const handleNativeLogoPick = async () => {
		setLogoError(null);
		try {
			const compressed = await pickPhotoWithCapacitorCamera({
				source: "photos",
				maxDim: 320,
				quality: .78,
				maxBytes: 63488
			});
			if (compressed) {
				setStoreLogo(compressed);
				updateSettings({ storeLogo: compressed });
			}
		} catch {
			setLogoError(isAr ? "تعذر اختيار الشعار من معرض الصور" : "Could not pick logo from gallery");
		}
	};
	const handleLogoUpload = async (e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		if (file.size > 15728640) {
			setLogoError(isAr ? "حجم الصورة كبير جداً (الحد الأقصى 15 ميغابايت)" : "Image too large (max 15MB)");
			return;
		}
		setLogoError(null);
		try {
			const compressed = await compressImageFile(file, 320, 320, .78, 63488);
			setStoreLogo(compressed);
			updateSettings({ storeLogo: compressed });
		} catch {
			setLogoError(isAr ? "تعذر قراءة الصورة المختارة (جرّب JPG أو PNG)" : "Could not decode selected image");
		}
	};
	const handleRemoveLogo = () => {
		setStoreLogo(void 0);
		setLogoError(null);
		updateSettings({ storeLogo: void 0 });
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-6 space-y-4 sm:space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-xl font-black text-slate-900 dark:text-white",
					children: t.settings_title
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500",
					children: isAr ? "إدارة بيانات المتجر، الأجهزة المتصلة، الرقم الضريبي، العملة والنسخ الاحتياطي" : "Store profile, connected devices, tax number, currency, and data backup"
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setSettingsSubTab("all"),
							className: `px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors ${settingsSubTab === "all" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إعدادات المتجر" : "Store Settings" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setSettingsSubTab("devices"),
							className: `px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors ${settingsSubTab === "devices" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"}`,
							children: [
								isOnline && cloudSyncState.isSignedIn ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wifi, { className: "w-3.5 h-3.5 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WifiOff, { className: "w-3.5 h-3.5 text-amber-500" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إدارة الأجهزة المتصلة" : "Connected Devices" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${isOnline && cloudSyncState.isSignedIn ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300" : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300"}`,
									children: cloudSyncState.devices.length
								})
							]
						})]
					}), savedToast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md animate-in fade-in",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تم حفظ الإعدادات بنجاح" : "Settings saved" })]
					})]
				})]
			}),
			settingsSubTab === "devices" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ConnectedDevicesSection, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ConnectedDevicesSection, {}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSave,
					className: "space-y-6 max-w-4xl",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
									className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Store, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "معلومات المنشأة والمتجر" : "Store Information" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-3.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0",
											children: storeLogo ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
												src: storeLogo,
												alt: "Store Logo",
												className: "w-full h-full object-contain p-1"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "w-6 h-6 text-slate-400" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs font-extrabold text-slate-900 dark:text-white",
												children: isAr ? "شعار المتجر (Logo)" : "Store Brand Logo"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-slate-500 mt-0.5",
												children: isAr ? "يظهر في فواتير البيع، كناش الكريدي، وتقارير PDF (يتم ضغطه تلقائياً حتى 320px)." : "Printed on receipts, debt invoices, and PDF reports (auto-scaled to 320px)."
											}),
											logoError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] font-bold text-rose-600 mt-1",
												children: logoError
											})
										] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											onClick: (e) => {
												if (isNativeCameraPluginAvailable()) {
													e.preventDefault();
													handleNativeLogoPick();
												}
											},
											className: "px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-3.5 h-3.5" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: storeLogo ? isAr ? "تغيير الشعار" : "Change Logo" : isAr ? "رفع شعار" : "Upload Logo" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "file",
													accept: "image/*",
													onChange: handleLogoUpload,
													className: "hidden"
												})
											]
										}), storeLogo && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: handleRemoveLogo,
											className: "px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 hover:bg-rose-100",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حذف" : "Remove" })]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 md:grid-cols-2 gap-4",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
											children: t.store_name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											required: true,
											value: storeName,
											onChange: (e) => setStoreName(e.target.value),
											className: "w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
											children: [t.tax_no, " (ZATCA Fatoora)"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											required: true,
											value: taxNumber,
											onChange: (e) => setTaxNumber(e.target.value),
											className: "w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
											children: t.cr_no
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: commercialRegistration,
											onChange: (e) => setCommercialRegistration(e.target.value),
											className: "w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
											children: t.phone
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: phone,
											onChange: (e) => setPhone(e.target.value),
											className: "w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] })
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "العنوان" : "Address"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: address,
									onChange: (e) => setAddress(e.target.value),
									className: "w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-4 items-center",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "md:col-span-8 space-y-2.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رابط التطبيق الرسمي ورمز QR المتجر" : "Official Store App URL & QR Code" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "url",
												dir: "ltr",
												value: publicAppUrl,
												onChange: (e) => setPublicAppUrl(e.target.value),
												placeholder: OFFICIAL_APP_URL,
												className: "w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed",
												children: isAr ? "يُستخدم هذا الرابط لتوليد رمز QR الحقيقي ومشاركة التطبيق وفتح الكتالوج على هواتف الزبائن." : "Used to generate your scannable store QR code, phone install link, and shared customer catalog."
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-2 pt-0.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: async () => {
														try {
															await navigator.clipboard.writeText(buildQrImageUrl(publicAppUrl || "https://kadi-pos.vercel.app", 300));
															setCopiedStoreQr(true);
															setTimeout(() => setCopiedStoreQr(false), 2e3);
														} catch {}
													},
													className: "px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap",
													children: [copiedStoreQr ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedStoreQr ? isAr ? "تم نسخ رابط QR" : "QR URL Copied" : isAr ? "نسخ رابط صورة QR" : "Copy QR Image URL" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => openExternalLinkSafely(buildQrImageUrl(publicAppUrl || "https://kadi-pos.vercel.app", 300)),
													className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح / تحميل QR" : "Open / Download QR" })]
												})]
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "md:col-span-4 flex flex-col items-center justify-center",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "p-2.5 rounded-2xl bg-white border border-slate-200 shadow-xs",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
												src: buildQrImageUrl(publicAppUrl || "https://kadi-pos.vercel.app", 300),
												alt: isAr ? "رمز QR المتجر" : "Store QR Code",
												width: 128,
												height: 128,
												className: "w-32 h-32 object-contain rounded-lg"
											})
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "mt-1.5 text-[10px] font-bold text-slate-500",
											children: "300 × 300 QR"
										})]
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إعدادات الطابعة الحرارية وتخصيص حجم الورق" : "Thermal Printer & Paper Size" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400",
										children: [
											receiptPaperWidth,
											" ",
											isAr ? "محدد" : "selected"
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 md:grid-cols-2 gap-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2",
										children: isAr ? "حجم رول الورق الحراري (Paper Roll Width):" : "Paper Roll Width:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setReceiptPaperWidth("80mm"),
											className: `p-3.5 rounded-2xl border text-left rtl:text-right transition-all flex flex-col justify-between ${receiptPaperWidth === "80mm" ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-600/30" : "border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between mb-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-extrabold text-sm font-mono",
													children: "80mm (قياسي)"
												}), receiptPaperWidth === "80mm" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-slate-500 dark:text-slate-400 leading-tight",
												children: isAr ? "لطابعات الكاشير والمطاعم القياسية (عرض الفاتورة 76-80 مم)" : "Standard POS receipt printer (76-80mm print width)"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setReceiptPaperWidth("58mm"),
											className: `p-3.5 rounded-2xl border text-left rtl:text-right transition-all flex flex-col justify-between ${receiptPaperWidth === "58mm" ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-600/30" : "border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between mb-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-extrabold text-sm font-mono",
													children: "58mm (مدمج)"
												}), receiptPaperWidth === "58mm" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-slate-500 dark:text-slate-400 leading-tight",
												children: isAr ? "للطابعات المحمولة والبلوتوث الصغير (عرض الفاتورة 48-58 مم)" : "Compact & mobile Bluetooth printer (48-58mm print width)"
											})]
										})]
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
											children: isAr ? "اسم أو طراز الطابعة الحرارية:" : "Thermal Printer Model:"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: printerName,
											onChange: (e) => setPrinterName(e.target.value),
											placeholder: "Xprinter, Epson TM-T20, Sunmi, Bixolon, Star...",
											className: "w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl mb-3"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
											children: isAr ? "نوع التوصيل بالـ POS:" : "Connection Method:"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: printerConnectionType,
											onChange: (e) => setPrinterConnectionType(e.target.value),
											className: "w-full px-3.5 py-2.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "browser_dialog",
													children: isAr ? "طابعة النظام الافتراضية / حوار الطباعة (USB / Driver)" : "System Default / Print Dialog (USB/Driver)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "bluetooth",
													children: isAr ? "طابعة بلوتوث لاسلكية مدمجة (Bluetooth Thermal)" : "Bluetooth Thermal Printer"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "network",
													children: isAr ? "طابعة شبكة محلية LAN / Wi-Fi (Network Thermal)" : "Network Thermal Printer (LAN/Wi-Fi)"
												})
											]
										})
									] })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2.5 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: `w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${btPrinterState.status === "connected" || btPrinterState.status === "printing" ? "bg-emerald-600 text-white" : "bg-indigo-600 text-white"}`,
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-4 h-4" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طابعة الإيصالات اللاسلكية بالبلوتوث (ESC/POS)" : "Bluetooth ESC/POS Thermal Printer" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `px-2 py-0.5 rounded-full text-[10px] font-bold ${btPrinterState.status === "connected" || btPrinterState.status === "printing" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"}`,
													children: btPrinterState.status === "connected" || btPrinterState.status === "printing" ? isAr ? `متصلة: ${btPrinterState.deviceName || "Printer"}` : `Connected: ${btPrinterState.deviceName || "Printer"}` : isAr ? "غير مقترنة" : "Not paired"
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
												children: isAr ? "تدعم اللغة العربية ورموز QR مباشرة لطابعات 58mm و 80mm عبر Web Bluetooth." : "Direct Arabic RTL & QR ESC/POS printing for 58mm and 80mm BLE thermal printers."
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShowBluetoothPrinterModal(true),
										className: "px-3.5 py-2 text-xs font-extrabold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors flex items-center gap-1.5 shadow-2xs shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: btPrinterState.status === "connected" || btPrinterState.status === "printing" ? isAr ? "إدارة الطابعة واختبارها" : "Manage & Test Printer" : isAr ? "ربط طابعة بلوتوث" : "Pair Bluetooth Printer" })]
									})]
								}),
								printerToast && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300",
									children: printerToast
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "checkbox",
											id: "autoPrintCheckbox",
											checked: autoPrintOnCheckout,
											onChange: (e) => setAutoPrintOnCheckout(e.target.checked),
											className: "w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											htmlFor: "autoPrintCheckbox",
											className: "text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer",
											children: isAr ? "طباعة الفاتورة تلقائياً بمجرد إتمام عملية البيع" : "Auto-print receipt immediately upon checkout"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleTestPrint,
										className: "px-3.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: printerConnectionType === "bluetooth" ? isAr ? `طباعة تجريبية بالبلوتوث (${receiptPaperWidth})` : `Bluetooth Test Print (${receiptPaperWidth})` : isAr ? `طباعة تجريبية لمعاينة مقاس (${receiptPaperWidth})` : `Test Print (${receiptPaperWidth})` })]
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
									className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Globe, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "العملة واللغة والضريبة" : "Currency, Tax & Language" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 md:grid-cols-3 gap-4",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
											children: t.currency
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: currency,
											onChange: (e) => handleCurrencyChange(e.target.value),
											className: "w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "SAR",
													children: "SAR (ر.س - ريال سعودي)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "MAD",
													children: "MAD (د.م - درهم مغربي)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "AED",
													children: "AED (د.إ - درهم إماراتي)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "KWD",
													children: "KWD (د.ك - دينار كويتي)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "USD",
													children: "USD ($ - US Dollar)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "EUR",
													children: "EUR (€ - Euro)"
												})
											]
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
											children: t.language_lbl
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: selectedLang,
											onChange: (e) => setSelectedLang(e.target.value),
											className: "w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "ar",
													children: "العربية (Arabic - RTL)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "fr",
													children: "Français (French - LTR)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "en",
													children: "English (English - LTR)"
												})
											]
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
											children: t.vat_rate
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											step: "any",
											disabled: !showTaxOnInvoice,
											value: taxRate,
											onChange: (e) => setTaxRate(parseFloat(e.target.value) || 0),
											className: "w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-50"
										})] })
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-extrabold text-slate-900 dark:text-white",
										children: isAr ? "الضريبة (في الفاتورة)" : "Tax / VAT on Invoice"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-500 mt-0.5",
										children: showTaxOnInvoice ? isAr ? `مفعلة (ON): يظهر سطر الضريبة (${taxRate}%) في الفاتورة والمطبوعات` : `ON: Tax (${taxRate}%) is shown on invoices` : isAr ? "معطلة (OFF): الفاتورة تخرج بالمجموع الفرعي والخصم والمجموع النهائي بدون سطر الضريبة" : "OFF: Tax row is hidden from invoices and not added"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											const next = !showTaxOnInvoice;
											setShowTaxOnInvoice(next);
											updateSettings({ showTaxOnInvoice: next });
										},
										className: `px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${showTaxOnInvoice ? "bg-emerald-600 border-emerald-600 text-white shadow-xs" : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-2.5 h-2.5 rounded-full ${showTaxOnInvoice ? "bg-white" : "bg-slate-400"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: showTaxOnInvoice ? "ON" : "OFF" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "p-2 rounded-xl bg-emerald-600 text-white",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Gift, { className: "w-4 h-4" })
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs font-extrabold text-slate-900 dark:text-white",
												children: isAr ? "برنامج نقاط الولاء للزبناء (كسب واستبدال عند الدفع)" : isFr ? "Programme de Points de Fidélité" : "Customer Loyalty Points Program"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-500 dark:text-slate-400",
												children: isAr ? `كل 100 ${currencySymbol} مشتريات = ${loyaltyPointsPer100} نقطة · كل 1 نقطة = ${loyaltyPointValue} ${currencySymbol} خصم` : `Every 100 ${currencySymbol} spent = ${loyaltyPointsPer100} pts · 1 pt = ${loyaltyPointValue} ${currencySymbol} discount`
											})] })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 cursor-pointer",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "checkbox",
												checked: loyaltyEnabled,
												onChange: (e) => setLoyaltyEnabled(e.target.checked),
												className: "w-4 h-4 text-emerald-600 rounded"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-bold text-slate-800 dark:text-slate-100",
												children: isAr ? "تفعيل نظام النقاط" : "Enable Loyalty"
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 md:grid-cols-2 gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
											children: isAr ? `النقاط المكتسبة لكل 100 ${currencySymbol}` : `Points Earned per 100 ${currencySymbol}`
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											min: 0,
											step: "1",
											disabled: !loyaltyEnabled,
											value: loyaltyPointsPer100,
											onChange: (e) => setLoyaltyPointsPer100(Math.max(0, parseFloat(e.target.value) || 0)),
											className: "w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl disabled:opacity-50"
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
											children: isAr ? `قيمة الخصم لكل 1 نقطة (${currencySymbol})` : `Discount Value per 1 Point (${currencySymbol})`
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											min: 0,
											step: "any",
											disabled: !loyaltyEnabled,
											value: loyaltyPointValue,
											onChange: (e) => setLoyaltyPointValue(Math.max(0, parseFloat(e.target.value) || 0)),
											className: "w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl disabled:opacity-50"
										})] })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs font-extrabold text-slate-900 dark:text-white",
												children: isAr ? "رسالة ترحيبية وملاحظات أسفل الفاتورة (تظهر تلقائياً في الإيصالات)" : "Receipt Welcome Message & Footer Notes"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-500",
												children: isAr ? "تُطبع تلقائياً في الإيصالات الحرارية (80mm/58mm)، الفواتير المفصلة، وملفات PDF" : "Automatically included in thermal prints, detailed invoices, and PDFs"
											})] })]
										})
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 lg:grid-cols-3 gap-4",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "lg:col-span-2 space-y-3",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-xs font-extrabold text-slate-900 dark:text-white",
														children: isAr ? "إظهار عبارة \"فاتورة ضريبية مبسطة\"" : "Show \"Simplified Tax Invoice\" Label"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-[11px] text-slate-500 mt-0.5",
														children: showSimplifiedTaxInvoiceLabel ? isAr ? "مفعل (ON): تظهر عبارة \"فاتورة ضريبية مبسطة\" أعلى الفاتورة" : "ON: \"Simplified Tax Invoice\" appears on receipts" : isAr ? "معطل (OFF): تخرج الفاتورة بالاسم، العنوان، الهاتف، و ICE بدون جملة الضريبة" : "OFF: Receipts show Store Name, Address, Phone & ICE without tax invoice label"
													})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => {
															const next = !showSimplifiedTaxInvoiceLabel;
															setShowSimplifiedTaxInvoiceLabel(next);
															updateSettings({ showSimplifiedTaxInvoiceLabel: next });
														},
														className: `px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${showSimplifiedTaxInvoiceLabel ? "bg-emerald-600 border-emerald-600 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"}`,
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-2.5 h-2.5 rounded-full ${showSimplifiedTaxInvoiceLabel ? "bg-white" : "bg-slate-400"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: showSimplifiedTaxInvoiceLabel ? "ON" : "OFF" })]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center justify-between gap-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
																className: "text-xs font-bold text-slate-700 dark:text-slate-200",
																children: isAr ? "رسالة ترحيبية (أعلى الفاتورة)" : "Welcome Message (Receipt Header)"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
																className: "flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																	type: "checkbox",
																	checked: showReceiptHeaderMsg,
																	onChange: (e) => setShowReceiptHeaderMsg(e.target.checked),
																	className: "rounded border-slate-300 text-emerald-600"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تفعيل في المطبوعات" : "Show on receipts" })]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "text",
															value: receiptHeaderMsg,
															onChange: (e) => setReceiptHeaderMsg(e.target.value),
															disabled: !showReceiptHeaderMsg,
															placeholder: isAr ? "مثال: أهلاً وسهلاً بكم! نتمنى لكم تسوقاً سعيداً..." : "e.g. Welcome to our store!",
															className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-50"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "flex flex-wrap gap-1.5",
															children: (isAr ? [
																"أهلاً وسهلاً بكم! تسوقاً سعيداً ومباركاً",
																"مرحباً بكم في متجرنا · الجودة والخدمة أولاً",
																"تخفيضات وعروض جديدة في انتظاركم يومياً"
															] : ["Welcome! Thank you for shopping with us.", "Fresh quality & best prices every day!"]).map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																disabled: !showReceiptHeaderMsg,
																onClick: () => setReceiptHeaderMsg(preset),
																className: "px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/40 transition-colors disabled:opacity-40",
																children: ["+ ", preset]
															}, preset))
														})
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center justify-between gap-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
																className: "text-xs font-bold text-slate-700 dark:text-slate-200",
																children: isAr ? "ملاحظات أسفل الفاتورة (تذييل الإيصال)" : "Footer Notes (Bottom of Receipt)"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
																className: "flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																	type: "checkbox",
																	checked: showReceiptFooterMsg,
																	onChange: (e) => setShowReceiptFooterMsg(e.target.checked),
																	className: "rounded border-slate-300 text-emerald-600"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تفعيل في المطبوعات" : "Show on receipts" })]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
															rows: 2,
															value: receiptFooterMsg,
															onChange: (e) => setReceiptFooterMsg(e.target.value),
															disabled: !showReceiptFooterMsg,
															placeholder: isAr ? "مثال: شكراً لزيارتكم! السلعة المشتراة تُبدّل خلال 48 ساعة مع إحضار الوصل." : "e.g. Thank you for your visit! Returns accepted within 48h with receipt.",
															className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-50"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "flex flex-wrap gap-1.5",
															children: (isAr ? [
																"شكراً لزيارتكم! مرحباً بكم دائماً.",
																"يمكن استبدال المنتجات خلال 48 ساعة بإحضار الوصل.",
																"للطلب والتوصيل تواصلوا معنا عبر واتساب."
															] : ["Thank you for visiting! See you again.", "Exchanges accepted within 48 hours with receipt."]).map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																disabled: !showReceiptFooterMsg,
																onClick: () => setReceiptFooterMsg((prev) => prev.trim() ? `${prev.trim()}\n${preset}` : preset),
																className: "px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/40 transition-colors disabled:opacity-40",
																children: ["+ ", preset]
															}, preset))
														})
													]
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-2xs flex flex-col justify-between text-center text-[10px] font-sans",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[9px] font-black text-emerald-700 uppercase tracking-wider mb-1.5",
													children: isAr ? "معاينة الإيصال المطبوع" : "Live Receipt Preview"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-black text-xs text-slate-900 truncate",
													children: storeName || settings.storeName
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[9px] text-slate-500 truncate",
													children: address || settings.address
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[9px] text-slate-500 font-mono",
													children: phone || settings.phone
												}),
												(taxNumber || settings.taxNumber) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[8px] text-slate-500 font-mono truncate",
													children: taxNumber || settings.taxNumber
												}),
												showSimplifiedTaxInvoiceLabel && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "mt-1.5 inline-block px-2 py-0.5 rounded bg-slate-100 text-[9px] font-bold text-slate-800",
													children: t.tax_invoice
												}),
												showReceiptHeaderMsg && receiptHeaderMsg.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "mt-2 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[10px] leading-snug",
													children: receiptHeaderMsg
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "my-2.5 border-y border-dashed border-slate-300 py-2 space-y-1 text-[9px] text-slate-500",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex justify-between",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حليب × 2" : "Item × 2" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "font-mono font-bold text-slate-800",
																children: ["16.00 ", currencySymbol]
															})]
														}),
														showTaxOnInvoice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex justify-between text-slate-500",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الضريبة:" : "Tax:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "font-mono font-bold",
																children: [
																	(16 * ((Number(taxRate) || 0) / 100)).toFixed(2),
																	" ",
																	currencySymbol
																]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex justify-between font-black text-slate-900 pt-1 border-t border-slate-100",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المجموع النهائي" : "Total" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "font-mono",
																children: [
																	(showTaxOnInvoice ? 16 * (1 + (Number(taxRate) || 0) / 100) : 16).toFixed(2),
																	" ",
																	currencySymbol
																]
															})]
														})
													]
												})
											] }), showReceiptFooterMsg && receiptFooterMsg.trim() ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] text-slate-600 whitespace-pre-line leading-relaxed pt-1",
												children: receiptFooterMsg
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[9px] text-slate-400 italic pt-1",
												children: isAr ? "(لا توجد ملاحظات سفلية مفعّلة)" : "(Footer notes hidden)"
											})]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-2 flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [enableSoundEffects ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-5 h-5 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "w-5 h-5 text-slate-400 dark:text-slate-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-bold text-slate-900 dark:text-white",
											children: t.sounds
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-400",
											children: isAr ? "صوت مسح الباركود، رنين إتمام الدفع وفتح الدرج" : "Tactile audio beeps and payment chimes"
										})] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setEnableSoundEffects(!enableSoundEffects),
										className: `w-12 h-6 rounded-full transition-colors relative ${enableSoundEffects ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"}`,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${enableSoundEffects ? "translate-x-6.5 rtl:-translate-x-6.5" : "translate-x-0.5 rtl:-translate-x-0.5"}` })
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BellRing, { className: "w-5 h-5 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs font-extrabold text-slate-900 dark:text-white",
												children: isAr ? "تنبيهات نفاد المخزون (Push Notifications & إشعارات بصرية)" : "Low-Stock Push & Visual Notifications"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-slate-400",
												children: isAr ? "تنبيهات فورية عند نزول أي منتج تحت الحد الأدنى حتى خارج شاشة المخزون" : "Instant alerts whenever any item drops below reorder threshold on any screen"
											})] })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [notificationPermission !== "unsupported" && notificationPermission !== "granted" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => void requestNotificationPermission(),
												className: "px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black transition-colors",
												children: notificationPermission === "denied" ? isAr ? "الإشعارات محظورة بالمتصفح" : "Blocked in Browser" : isAr ? "تفعيل إشعارات المتصفح (Push)" : "Allow Browser Push"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => void triggerTestStockAlert(),
												className: "px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black transition-colors",
												children: isAr ? "إرسال تنبيه تجريبي الآن" : "Test Stock Alert"
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 md:grid-cols-3 gap-2.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-bold text-slate-700 dark:text-slate-200",
													children: isAr ? "الإشعارات البصرية العائمة" : "Floating Visual Alerts"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "checkbox",
													checked: enableLowStockVisualAlerts,
													onChange: (e) => setEnableLowStockVisualAlerts(e.target.checked),
													className: "w-4 h-4 text-emerald-600 rounded"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-bold text-slate-700 dark:text-slate-200",
													children: isAr ? "إشعارات الدفع (Push)" : "Browser Push Alerts"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "checkbox",
													checked: enableLowStockPushNotifications,
													onChange: (e) => setEnableLowStockPushNotifications(e.target.checked),
													className: "w-4 h-4 text-emerald-600 rounded"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-bold text-slate-700 dark:text-slate-200",
													children: isAr ? "نغمة تنبيه عند النقص" : "Audio Chime on Low Stock"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "checkbox",
													checked: enableLowStockAudioAlert,
													onChange: (e) => setEnableLowStockAudioAlert(e.target.checked),
													className: "w-4 h-4 text-emerald-600 rounded"
												})]
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 mt-2 border-t border-rose-200/80 dark:border-rose-900/50 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-5 h-5 text-rose-600 dark:text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xs font-extrabold text-slate-900 dark:text-white",
													children: isAr ? "نظام تنبيه السرقة وحماية الصندوق والمخزون (Anti-Theft)" : "Anti-Theft, Shrinkage & Cash Fraud Alert System"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] text-slate-400",
													children: isAr ? "كشف تلقائي لعجز الصندوق، السحوبات النقدية الكبيرة، الخصومات المفرطة، الاسترجاعات المشبوهة وإفراغ الفاتورة" : "Auto-detects drawer shortage, large pay-outs, excessive discounts, refunds & cart voids"
												})] })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => void triggerTestTheftAlert(),
													className: "px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black flex items-center gap-1.5 transition-colors",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Siren, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تجربة تنبيه السرقة والصافرة" : "Test Theft Siren" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-theft-security")),
													className: "px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-[11px] font-bold transition-colors",
													children: isAr ? `مركز الأمان (${unresolvedTheftAlerts.length})` : `Security Center (${unresolvedTheftAlerts.length})`
												})]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
													className: "p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-2 cursor-pointer",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs font-bold text-slate-800 dark:text-slate-100",
														children: isAr ? "تفعيل مراقبة السرقة" : "Enable Anti-Theft"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "checkbox",
														checked: theftSettings.enabled,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															enabled: e.target.checked
														})),
														className: "w-4 h-4 text-rose-600 rounded"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
													className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs font-bold text-slate-700 dark:text-slate-200",
														children: isAr ? "تشغيل صافرة الإنذار" : "Enable Siren Sound"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "checkbox",
														checked: theftSettings.enableSirenSound,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															enableSirenSound: e.target.checked
														})),
														className: "w-4 h-4 text-rose-600 rounded"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
													className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs font-bold text-slate-700 dark:text-slate-200",
														children: isAr ? "إشعار دفع فوري (Push)" : "Push Notification"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "checkbox",
														checked: theftSettings.enablePushNotification,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															enablePushNotification: e.target.checked
														})),
														className: "w-4 h-4 text-rose-600 rounded"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
													className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs font-bold text-slate-700 dark:text-slate-200",
														children: isAr ? "قفل الإغلاق برمز المدير" : "Require Manager PIN"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "checkbox",
														checked: theftSettings.requireManagerPinToDismiss,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															requireManagerPinToDismiss: e.target.checked
														})),
														className: "w-4 h-4 text-rose-600 rounded"
													})]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
														children: isAr ? `حد عجز الصندوق (${currencySymbol})` : `Cash Shortage Threshold (${currencySymbol})`
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "number",
														min: "1",
														value: theftSettings.cashShortageThreshold,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															cashShortageThreshold: Math.max(1, Number(e.target.value) || 0)
														})),
														className: "w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
														children: isAr ? `حد السحب النقدي المشبوه (${currencySymbol})` : `Large Cash Pay-Out (${currencySymbol})`
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "number",
														min: "1",
														value: theftSettings.suspiciousPayoutThreshold,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															suspiciousPayoutThreshold: Math.max(1, Number(e.target.value) || 0)
														})),
														className: "w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
														children: isAr ? `حد تنبيه الاسترجاع (${currencySymbol})` : `Suspicious Refund (${currencySymbol})`
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "number",
														min: "1",
														value: theftSettings.suspiciousRefundThreshold,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															suspiciousRefundThreshold: Math.max(1, Number(e.target.value) || 0)
														})),
														className: "w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
														children: isAr ? "حد الخصم المفرط (%)" : "Excessive Discount (%)"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "number",
														min: "1",
														max: "100",
														value: theftSettings.highDiscountPercentThreshold,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															highDiscountPercentThreshold: Math.min(100, Math.max(1, Number(e.target.value) || 0))
														})),
														className: "w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
														children: isAr ? "حد عجز المخزون (وحدات)" : "Stock Shrinkage (Units)"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "number",
														min: "1",
														value: theftSettings.stockShrinkageUnitsThreshold,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															stockShrinkageUnitsThreshold: Math.max(1, Number(e.target.value) || 0)
														})),
														className: "w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
														children: isAr ? `حد إلغاء السلة الجارية (${currencySymbol})` : `Cart Void Threshold (${currencySymbol})`
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "number",
														min: "1",
														value: theftSettings.cartVoidAmountThreshold,
														onChange: (e) => setTheftSettings((prev) => ({
															...prev,
															cartVoidAmountThreshold: Math.max(1, Number(e.target.value) || 0)
														})),
														className: "w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white"
													})]
												})
											]
										})
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 shadow-xs space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scale, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إعدادات زكاة التجارة ونصاب الذهب (85 جرام)" : "Trade Zakat & 85g Gold Nisab Settings" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "px-3 py-1 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-800 tabular-nums",
										children: [
											isAr ? "النصاب الحالي:" : "Current Nisab:",
											" ",
											dynamicNisabValue.toLocaleString("en-US", {
												minimumFractionDigits: 2,
												maximumFractionDigits: 2
											}),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed",
									children: isAr ? "حدّث سعر جرام الذهب (عيار 24) وفق السعر الجاري في السوق ليتم احتساب قيمة النصاب الشرعي لزكاة عروض التجارة (85 جرام × سعر الجرام) تلقائياً في التقارير." : "Update the current price per gram of 24K gold so the 85g Nisab threshold for trade Zakat updates dynamically in Analytics."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 md:grid-cols-3 gap-4",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
												children: isAr ? `سعر جرام الذهب الحالي (${currencySymbol} / جم) *` : `Gold Price per Gram (${currencySymbol}/g) *`
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "relative",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													step: "any",
													min: "0",
													value: goldPricePerGram === 0 ? "" : goldPricePerGram,
													placeholder: "750",
													onChange: (e) => {
														const val = e.target.value === "" ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
														setGoldPricePerGram(val);
														updateSettings({ goldPricePerGram: val });
													},
													className: "w-full px-3.5 py-2.5 text-sm font-mono font-black bg-amber-50/50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-amber-500 tabular-nums"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "absolute end-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-amber-600",
													children: [currencySymbol, "/g"]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] text-slate-400 mt-1",
												children: isAr ? "يتحدث النصاب (85 جم) مباشرة عند التعديل" : "Updates 85g Nisab immediately"
											})
										] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
												children: isAr ? `السيولة النقدية التجارية (${currencySymbol})` : `Business Cash Liquidity (${currencySymbol})`
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												step: "any",
												min: "0",
												value: zakatCashOnHand === 0 ? "" : zakatCashOnHand,
												placeholder: "0.00",
												onChange: (e) => {
													const val = e.target.value === "" ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
													setZakatCashOnHand(val);
													updateSettings({ zakatCashOnHand: val });
												},
												className: "w-full px-3.5 py-2.5 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl tabular-nums"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] text-slate-400 mt-1",
												children: isAr ? "النقد في الصندوق والبنك المخصص للتجارة" : "Cash in register/bank for trade"
											})
										] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
												children: isAr ? `ديون الموردين المستحقة عليك (${currencySymbol})` : `Supplier Payables to Deduct (${currencySymbol})`
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												step: "any",
												min: "0",
												value: zakatPayableDebts === 0 ? "" : zakatPayableDebts,
												placeholder: "0.00",
												onChange: (e) => {
													const val = e.target.value === "" ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
													setZakatPayableDebts(val);
													updateSettings({ zakatPayableDebts: val });
												},
												className: "w-full px-3.5 py-2.5 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl tabular-nums"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] text-slate-400 mt-1",
												children: isAr ? "تُخصم من وعاء الزكاة قبل الحساب" : "Subtracted from Zakatable base"
											})
										] })
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Coins, { className: "w-5 h-5" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-extrabold text-amber-950 dark:text-amber-200",
											children: isAr ? "معادلة النصاب الشرعي لزكاة التجارة:" : "Dynamic Trade Zakat Nisab Formula:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] font-mono font-bold text-amber-800 dark:text-amber-300 mt-0.5 tabular-nums",
											children: [
												"85 g × ",
												Number(goldPricePerGram || 0).toFixed(2),
												" ",
												currencySymbol,
												" =",
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-sm font-black underline",
													children: [
														dynamicNisabValue.toLocaleString("en-US", {
															minimumFractionDigits: 2,
															maximumFractionDigits: 2
														}),
														" ",
														currencySymbol
													]
												})
											]
										})] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-amber-900 dark:text-amber-200 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 rounded-xl border border-amber-200/80 dark:border-amber-800",
										children: isAr ? "نسبة الزكاة الواجبة: 2.5% (ربع العشر)" : "Zakat Rate: 2.5% (1/40)"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${zakatSummary.hasReachedNisab ? "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800" : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-black text-slate-900 dark:text-white",
											children: zakatSummary.hasReachedNisab ? isAr ? "✅ الحساب الآلي: الوعاء الزكوي تجاوز النصاب — الزكاة المستحقة (2.5%)" : "✅ Auto Calculation: Nisab Exceeded — Zakat Due (2.5%)" : isAr ? "⏳ الحساب الآلي: الوعاء الزكوي لم يبلغ نصاب 85 جرام بعد" : "⏳ Auto Calculation: Zakatable Base Below 85g Nisab"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] text-slate-600 dark:text-slate-400 font-medium flex flex-wrap gap-2",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													isAr ? "المخزون:" : "Stock:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: "font-mono",
														children: zakatSummary.selectedInventoryValue.toFixed(2)
													})
												] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "+" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													isAr ? "الكريدي:" : "Credit:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: "font-mono",
														children: zakatSummary.receivablesTotal.toFixed(2)
													})
												] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "+" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													isAr ? "السيولة:" : "Cash:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: "font-mono",
														children: zakatSummary.cashOnHand.toFixed(2)
													})
												] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "−" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													isAr ? "الديون:" : "Debts:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: "font-mono",
														children: zakatSummary.payableDebts.toFixed(2)
													})
												] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "=" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
													className: "font-mono text-slate-900 dark:text-white",
													children: [
														zakatSummary.zakatableBase.toFixed(2),
														" ",
														currencySymbol
													]
												})
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-end shrink-0",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[10px] font-bold text-slate-500 dark:text-slate-400",
												children: isAr ? "الزكاة الواجبة آلياً:" : "Auto Zakat Due:"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: `text-xl font-black font-mono tabular-nums ${zakatSummary.hasReachedNisab ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}`,
												children: [
													zakatSummary.zakatDue.toLocaleString("en-US", {
														minimumFractionDigits: 2,
														maximumFractionDigits: 2
													}),
													" ",
													currencySymbol
												]
											}),
											zakatSummary.hasReachedNisab && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[10px] font-bold text-emerald-700 dark:text-emerald-300 font-mono",
												children: [
													"+",
													zakatSummary.excessOverNisab.toLocaleString("en-US", {
														minimumFractionDigits: 2,
														maximumFractionDigits: 2
													}),
													" ",
													isAr ? "فوق النصاب" : "over Nisab"
												]
											})
										]
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Moon, { className: "w-4 h-4 text-emerald-500 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مظهر التطبيق — الوضع الليلي الحقيقي وراحة العين" : "Theme & True Dark Eye Comfort" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/70 px-2.5 py-0.5 rounded-full",
										children: themeMode === "auto_system" ? isAr ? "تلقائي حسب الجهاز" : "Auto System" : themeMode === "auto_time" ? isAr ? "ليلي تلقائي (19:00 - 06:00)" : "Auto Night Comfort" : themeMode === "dark" ? isAr ? "وضع ليلي حقيقي (مفعل)" : "True Dark Mode" : isAr ? "وضع فاتح دائم" : "Light"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed",
									children: isAr ? "الوضع الليلي الحقيقي (True Dark Mode) يوفر خلفية داكنة عميقة مع تباين محسّن للنصوص والأيقونات لتقليل إجهاد العين في بيئات العمل المظلمة، مع إمكانية التبديل في أي وقت." : "True Dark Mode provides deep OLED charcoal surfaces with high-contrast text and icons to reduce eye strain in dark work environments."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1",
									children: [
										{
											id: "auto_system",
											title: isAr ? "تلقائي حسب نظام الجهاز" : "Device System",
											desc: isAr ? "يتطابق مع مظهر الهاتف/الكمبيوتر" : "Matches device dark/light setting",
											icon: Sparkles
										},
										{
											id: "auto_time",
											title: isAr ? "تلقائي ليلي لراحة العين" : "Night Eye Comfort",
											desc: isAr ? "مظلم ليلاً (19:00 - 06:00)" : "Dark from 19:00 to 06:00",
											icon: Moon
										},
										{
											id: "light",
											title: isAr ? "وضع فاتح دائم" : "Light Mode",
											desc: isAr ? "مظهر ناصع ومشرق دائماً" : "Always bright light theme",
											icon: Sun
										},
										{
											id: "dark",
											title: isAr ? "الوضع الليلي الحقيقي (موصى به)" : "True Dark Mode",
											desc: isAr ? "داكن عميق مع تباين عالٍ للنصوص والأيقونات" : "Deep dark OLED + high-contrast text & icons",
											icon: Moon
										}
									].map((mode) => {
										const isSelected = themeMode === mode.id;
										const Icon = mode.icon;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setThemeMode(mode.id),
											className: `p-3.5 rounded-2xl border text-start transition-all ${isSelected ? "border-emerald-600 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/50 shadow-xs ring-2 ring-emerald-500/25" : "border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/70 hover:border-slate-300 dark:hover:border-slate-600"}`,
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between mb-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shadow-2xs",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: `w-4 h-4 ${isSelected ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-300"}` })
													}), isSelected && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-2.5 h-2.5 rounded-full bg-emerald-500" })]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-extrabold text-xs text-slate-900 dark:text-white",
													children: mode.title
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] text-slate-500 dark:text-slate-400 mt-0.5",
													children: mode.desc
												})
											]
										}, mode.id);
									})
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							id: "palette-studio",
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Palette, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استوديو الباليت — إنشاء لوحات ألوان للتطبيق والتبديل بينها" : "App Color Palettes & Custom Theme Studio" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
										children: isAr ? "بدّل بضغطة واحدة بين لوحات الألوان الجاهزة أو أنشئ باليت خاصة بك بألوانك المفضلة للأزرار والخلفيات الليلية." : "Switch instantly between built-in palettes or create your own custom color palette."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => showPaletteCreator ? setShowPaletteCreator(false) : openNewPaletteCreator(),
										className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all active:scale-95 shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: showPaletteCreator ? isAr ? "إغلاق الاستوديو" : "Close Studio" : isAr ? "إنشاء باليت جديدة" : "New Palette" })]
									})]
								}),
								paletteToast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: paletteToast })]
								}),
								showPaletteCreator && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-emerald-300/70 dark:border-emerald-700/70 space-y-4 animate-in fade-in",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex items-center justify-between",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-extrabold text-xs text-slate-900 dark:text-white flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: editingPaletteId ? isAr ? "تعديل الباليت المخصصة" : "Edit Custom Palette" : isAr ? "تصميم باليت ألوان جديدة للتطبيق" : "Design New App Palette" })]
										})
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 lg:grid-cols-12 gap-5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "lg:col-span-7 space-y-4",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
														children: isAr ? "اسم الباليت *" : "Palette Name *"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "text",
														value: palName,
														onChange: (e) => setPalName(e.target.value),
														placeholder: isAr ? "مثال: باليت متجري الليلي" : "e.g. Store Midnight",
														className: "w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
													})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
														children: isAr ? "وضع الإضاءة المفضل عند التفعيل" : "Preferred Mode on Switch"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
														value: palPreferredMode,
														onChange: (e) => setPalPreferredMode(e.target.value),
														className: "w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																value: "keep",
																children: isAr ? "الحفاظ على الوضع الحالي (ليلي/فاتح)" : "Keep Current Light/Dark"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																value: "dark",
																children: isAr ? "تفعيل الوضع الليلي الحقيقي تلقائياً" : "Force True Dark Mode"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																value: "light",
																children: isAr ? "تفعيل الوضع الفاتح تلقائياً" : "Force Light Mode"
															})
														]
													})] })]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5",
													children: isAr ? "اختيار سريع للألوان الرئيسية:" : "Quick Brand Swatches:"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "flex flex-wrap items-center gap-2",
													children: [
														{
															p: "#059669",
															a: "#10b981",
															label: "زمردي"
														},
														{
															p: "#2563eb",
															a: "#38bdf8",
															label: "أزرق"
														},
														{
															p: "#7c3aed",
															a: "#c084fc",
															label: "بنفسجي"
														},
														{
															p: "#d97706",
															a: "#fbbf24",
															label: "ذهبي"
														},
														{
															p: "#e11d48",
															a: "#fb7185",
															label: "ياقوتي"
														},
														{
															p: "#0d9488",
															a: "#2dd4bf",
															label: "تركواز"
														},
														{
															p: "#ea580c",
															a: "#fb923c",
															label: "برتقالي"
														},
														{
															p: "#4f46e5",
															a: "#818cf8",
															label: "نيلي"
														}
													].map((sw) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => {
															setPalPrimary(sw.p);
															setPalAccent(sw.a);
														},
														className: `flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all ${palPrimary.toLowerCase() === sw.p ? "border-emerald-500 bg-white dark:bg-slate-900 shadow-2xs ring-2 ring-emerald-500/20" : "border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 hover:border-slate-400"}`,
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "w-3 h-3 rounded-full shrink-0",
															style: { backgroundColor: sw.p }
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-slate-700 dark:text-slate-200",
															children: sw.label
														})]
													}, sw.p))
												})] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
															className: "p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer block",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5",
																children: isAr ? "اللون الرئيسي" : "Primary Color"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center gap-2",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																	type: "color",
																	value: palPrimary,
																	onChange: (e) => setPalPrimary(e.target.value),
																	className: "w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase",
																	children: palPrimary
																})]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
															className: "p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer block",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5",
																children: isAr ? "اللون المميز" : "Accent Color"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center gap-2",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																	type: "color",
																	value: palAccent,
																	onChange: (e) => setPalAccent(e.target.value),
																	className: "w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase",
																	children: palAccent
																})]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
															className: "p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer block",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5",
																children: isAr ? "الخلفية الليلية" : "Dark Canvas"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center gap-2",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																	type: "color",
																	value: palDarkBg,
																	onChange: (e) => setPalDarkBg(e.target.value),
																	className: "w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase",
																	children: palDarkBg
																})]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
															className: "p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer block",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5",
																children: isAr ? "لون البطاقات" : "Dark Card"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center gap-2",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																	type: "color",
																	value: palDarkCard,
																	onChange: (e) => setPalDarkCard(e.target.value),
																	className: "w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase",
																	children: palDarkCard
																})]
															})]
														})
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-[10px] font-bold text-slate-500 dark:text-slate-400",
														children: isAr ? "خلفيات ليلية جاهزة:" : "Dark Surfaces:"
													}), [
														{
															bg: "#04060a",
															card: "#0a0f18",
															label: "OLED أسود عميق"
														},
														{
															bg: "#04070f",
															card: "#0a1120",
															label: "كحلي ليلي"
														},
														{
															bg: "#06050e",
															card: "#100c1f",
															label: "ليلكي غامق"
														},
														{
															bg: "#090704",
															card: "#14100a",
															label: "إسبريسو دافئ"
														},
														{
															bg: "#040907",
															card: "#091410",
															label: "غابة داكنة"
														}
													].map((surf) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => {
															setPalDarkBg(surf.bg);
															setPalDarkCard(surf.card);
														},
														className: "px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:border-emerald-500 flex items-center gap-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "w-2.5 h-2.5 rounded-full border border-slate-500",
															style: { backgroundColor: surf.card }
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: surf.label })]
													}, surf.label))]
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "lg:col-span-5 flex flex-col justify-between gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-4 rounded-2xl border shadow-sm space-y-3",
												style: {
													backgroundColor: palDarkBg,
													borderColor: `${palPrimary}44`
												},
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-[10px] font-bold text-slate-300",
														children: isAr ? "معاينة فورية للباليت" : "Live Palette Preview"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "px-2 py-0.5 rounded-full text-[10px] font-extrabold",
														style: {
															backgroundColor: `${palPrimary}26`,
															color: palAccent
														},
														children: palName || (isAr ? "باليت جديدة" : "New Palette")
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "p-3 rounded-xl border space-y-2.5",
													style: {
														backgroundColor: palDarkCard,
														borderColor: `${palAccent}33`
													},
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center justify-between",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
															className: "text-xs font-extrabold text-white",
															children: settings.storeName
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "font-mono text-xs font-black",
															style: { color: palAccent },
															children: ["245.00 ", currencySymbol]
														})]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "flex-1 py-1.5 rounded-lg text-center text-[11px] font-extrabold text-white",
															style: { backgroundColor: palPrimary },
															children: isAr ? "إتمام البيع" : "Checkout"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "px-2.5 py-1.5 rounded-lg text-[11px] font-bold border",
															style: {
																borderColor: palAccent,
																color: palAccent
															},
															children: isAr ? "فاتورة" : "Receipt"
														})]
													})]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-end gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														setShowPaletteCreator(false);
														setEditingPaletteId(null);
													},
													className: "px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
													children: isAr ? "إلغاء" : "Cancel"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: handleSavePalette,
													disabled: !palName.trim(),
													className: "px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: editingPaletteId ? isAr ? "حفظ التعديلات وتفعيل" : "Save & Apply" : isAr ? "إنشاء وتفعيل الباليت الآن" : "Create & Activate" })]
												})]
											})]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3",
									children: allPalettes.map((pal) => {
										const isCurrent = pal.id === activePalette.id;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											onClick: () => selectPalette(pal.id),
											role: "button",
											tabIndex: 0,
											onKeyDown: (e) => {
												if (e.key === "Enter" || e.key === " ") {
													e.preventDefault();
													selectPalette(pal.id);
												}
											},
											className: `p-3.5 rounded-2xl border text-start cursor-pointer transition-all flex flex-col justify-between gap-3 ${isCurrent ? "border-emerald-600 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/25 shadow-xs" : "border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-start justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "font-extrabold text-xs text-slate-900 dark:text-white truncate flex items-center gap-1.5",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? pal.name : pal.nameEn || pal.name })
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-[10px] text-slate-500 dark:text-slate-400 mt-0.5",
														children: pal.isBuiltIn ? isAr ? "باليت أساسية" : "Built-in Preset" : isAr ? "باليت مخصصة" : "Custom Palette"
													})]
												}), isCurrent ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shrink-0 flex items-center gap-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مفعّلة" : "Active" })]
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold shrink-0",
													children: isAr ? "تبديل" : "Apply"
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between gap-2 pt-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-1.5",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "w-6 h-6 rounded-lg border border-white/50 dark:border-slate-900 shadow-2xs",
															style: { backgroundColor: pal.primaryColor },
															title: "Primary"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "w-6 h-6 rounded-lg border border-white/50 dark:border-slate-900 shadow-2xs",
															style: { backgroundColor: pal.accentColor },
															title: "Accent"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "w-6 h-6 rounded-lg border border-slate-300 dark:border-slate-600 shadow-2xs",
															style: { backgroundColor: pal.darkCardColor },
															title: "Dark Card"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "w-6 h-6 rounded-lg border border-slate-300 dark:border-slate-600 shadow-2xs",
															style: { backgroundColor: pal.darkBgColor },
															title: "Dark Background"
														})
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-1",
													onClick: (e) => e.stopPropagation(),
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => openNewPaletteCreator(pal),
														className: "p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors",
														title: isAr ? "نسخ وتخصيص باليت جديدة" : "Duplicate & customize",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" })
													}), !pal.isBuiltIn && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => openEditPalette(pal),
														className: "p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition-colors",
														title: isAr ? "تعديل الباليت" : "Edit palette",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PenLine, { className: "w-3.5 h-3.5" })
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => deleteCustomPalette(pal.id),
														className: "p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors",
														title: isAr ? "حذف الباليت" : "Delete palette",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
													})] })]
												})]
											})]
										}, pal.id);
									})
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إدارة المستخدمين والصلاحيات وحماية الأقسام" : "User Management, Roles & PIN Protection" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 mt-0.5",
										children: isAr ? "إضافة مستخدمين بصلاحيات (مدير / كاشير)، وتفعيل حماية الدخول للمخزون والإعدادات برمز PIN." : "Manage staff roles (Manager / Cashier) and protect Inventory & Settings with a PIN."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShowAddUserModal(!showAddUserModal),
										className: "px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-all active:scale-95 shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ إضافة مستخدم جديد" : "+ Add User" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xs font-bold text-slate-900 dark:text-white",
													children: isAr ? "حماية المخزون برمز PIN" : "Protect Inventory with PIN"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] text-slate-400",
													children: isAr ? "طلب الرمز السري عند الدخول للمخزون" : "Require PIN to view/adjust stock"
												})] })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "checkbox",
												checked: protectInventoryWithPin,
												onChange: (e) => {
													const val = e.target.checked;
													setProtectInventoryWithPin(val);
													updateSettings({ protectInventoryWithPin: val });
												},
												className: "w-4 h-4 text-emerald-600 rounded cursor-pointer"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-4 h-4 text-emerald-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xs font-bold text-slate-900 dark:text-white",
													children: isAr ? "إلغاء الحماية على الإعدادات والكود السري" : "Settings & Secret Code Open Access"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold",
													children: isAr ? "تم إلغاء القفل برقم سري على الإعدادات للوصول المباشر والتعديل" : "PIN lock on Settings & Secret Code is disabled for direct access"
												})] })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black shrink-0",
												children: isAr ? "مفتوح" : "Open"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-4 h-4 text-rose-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xs font-bold text-slate-900 dark:text-white",
													children: isAr ? "إذن استعادة البيانات الافتراضية برمز PIN" : "Require PIN to Restore Default Data"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] text-slate-400",
													children: isAr ? "طلب إذن المدير (PIN) قبل مسح المعطيات وإرجاع الافتراضي" : "Require Manager PIN approval before reset"
												})] })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "checkbox",
												checked: requirePinForRestoreDefaults,
												onChange: (e) => {
													const val = e.target.checked;
													setRequirePinForRestoreDefaults(val);
													updateSettings({ requirePinForRestoreDefaults: val });
												},
												className: "w-4 h-4 text-rose-600 rounded cursor-pointer"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserCheck, { className: "w-4 h-4 text-indigo-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xs font-bold text-slate-900 dark:text-white",
													children: isAr ? "منح إذن الاستعادة للكاشير" : "Allow Cashier Restore Permission"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] text-slate-400",
													children: isAr ? "السماح لغير المدير بطلب استعادة البيانات الافتراضية" : "Permit non-manager staff to restore defaults"
												})] })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "checkbox",
												checked: allowCashierRestoreDefaults,
												onChange: (e) => {
													const val = e.target.checked;
													setAllowCashierRestoreDefaults(val);
													updateSettings({ allowCashierRestoreDefaults: val });
												},
												className: "w-4 h-4 text-indigo-600 rounded cursor-pointer"
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "max-w-md space-y-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-800 dark:text-slate-200",
											children: isAr ? "إعدادات الكود السري للمدير (Manager PIN)" : "Primary Manager Security PIN"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "relative flex-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: showManagerPinValue ? "text" : "password",
													maxLength: 6,
													value: managerPin,
													onChange: (e) => setManagerPin(e.target.value),
													placeholder: "1234",
													className: "w-full px-3.5 py-2.5 pe-10 text-sm font-mono font-bold tracking-widest bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-emerald-500"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setShowManagerPinValue((prev) => !prev),
													className: "absolute end-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200",
													title: showManagerPinValue ? isAr ? "إخفاء الرمز" : "Hide PIN" : isAr ? "إظهار الرمز" : "Show PIN",
													children: showManagerPinValue ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4" })
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => {
													const cleanPin = managerPin.trim() || "1234";
													setManagerPin(cleanPin);
													updateSettings({
														managerPin: cleanPin,
														protectSettingsWithPin: false
													});
													setPinSavedToast(true);
													window.setTimeout(() => setPinSavedToast(false), 2500);
												},
												className: "px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ الكود السري" : "Save PIN" })]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-[11px]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-slate-500 dark:text-slate-400",
												children: !managerPin.trim() || managerPin.trim() === "1234" ? isAr ? "الافتراضي: 1234 — تعديل مباشر بدون قيود" : "Default: 1234 — direct edit unlocked" : isAr ? "رمز سري مخصص مفعّل لحماية الإدارة" : "Custom Manager PIN active"
											}), pinSavedToast && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold text-emerald-600 dark:text-emerald-400",
												children: isAr ? "تم حفظ الكود السري ✅" : "PIN saved ✅"
											})]
										}),
										(!managerPin.trim() || managerPin.trim() === "1234") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/70 text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تنبيه أمان: الكود السري للمدير ما زال هو الافتراضي (1234). يُنصح بتغييره إلى رقم خاص لحماية المخزون وإعدادات الاستعادة." : "Security Notice: Manager PIN is still the default (1234). Change it to a personal PIN to protect inventory & reset actions." })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "pt-2 border-t border-slate-200 dark:border-slate-700/70 space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => {
													setCurrentMahalPinInput("");
													setNewMahalPinInput("");
													setNewMahalPinError(null);
													setShowChangeMahalPinModal(true);
												},
												className: "w-full py-2.5 px-4 rounded-xl bg-slate-700 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors shadow-2xs",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "🔑 بدل الرقم السري" : "🔑 Change Snapshot PIN" })]
											}), mahalPinSuccessMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-400",
												children: mahalPinSuccessMsg
											})]
										})
									]
								}),
								showAddUserModal && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 space-y-3 animate-in fade-in",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-bold text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "بيانات المستخدم الجديد" : "New User Credentials" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 sm:grid-cols-4 gap-3",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "sm:col-span-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1",
														children: isAr ? "اسم المستخدم *" : "Name *"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "text",
														required: true,
														value: newUserName,
														onChange: (e) => setNewUserName(e.target.value),
														placeholder: isAr ? "مثال: يوسف الإدريسي" : "e.g. Youssef",
														className: "w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1",
													children: isAr ? "الصلاحية / الدور *" : "Role *"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
													value: newUserRole,
													onChange: (e) => setNewUserRole(e.target.value),
													className: "w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
															value: "cashier",
															children: isAr ? "كاشير (مبيعات فقط)" : "Cashier"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
															value: "courier",
															children: isAr ? "موزّع / توصيل (Livreur)" : "Courier (Delivery)"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
															value: "manager",
															children: isAr ? "مدير (كامل الصلاحيات)" : "Manager"
														})
													]
												})] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1",
													children: isAr ? "رمز PIN السري (4 أرقام)" : "PIN (4 digits)"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													maxLength: 4,
													value: newUserPin,
													onChange: (e) => setNewUserPin(e.target.value),
													className: "w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
												})] })
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between pt-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[11px] text-slate-500",
													children: isAr ? "الرمز التعبيري:" : "Avatar:"
												}), [
													"👨‍💼",
													"🧑‍💻",
													"🛵",
													"👩‍💼",
													"🧕",
													"🧔",
													"🧑"
												].map((av) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setNewUserAvatar(av),
													className: `w-7 h-7 rounded-lg flex items-center justify-center text-sm border transition-all ${newUserAvatar === av ? "border-emerald-600 bg-white dark:bg-slate-800 scale-110 shadow-xs" : "border-transparent opacity-70 hover:opacity-100"}`,
													children: av
												}, av))]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setShowAddUserModal(false),
													className: "px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300",
													children: isAr ? "إلغاء" : "Cancel"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: handleAddNewUser,
													className: "px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs shadow-xs",
													children: isAr ? "حفظ المستخدم" : "Save User"
												})]
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden",
									children: users.map((u) => {
										const isEditingThis = editingUserId === u.id;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "p-3.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors",
											children: isEditingThis ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "grid grid-cols-1 sm:grid-cols-4 gap-2.5",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "sm:col-span-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
																className: "block text-[10px] font-bold text-slate-500 mb-1",
																children: isAr ? "الاسم الجديد للمستخدم *" : "User Name *"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																type: "text",
																value: editUserName,
																onChange: (e) => setEditUserName(e.target.value),
																className: "w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-emerald-400 rounded-xl text-xs font-bold"
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
															className: "block text-[10px] font-bold text-slate-500 mb-1",
															children: isAr ? "الصلاحية" : "Role"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
															value: editUserRole,
															onChange: (e) => setEditUserRole(e.target.value),
															className: "w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold",
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																	value: "cashier",
																	children: isAr ? "كاشير" : "Cashier"
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																	value: "courier",
																	children: isAr ? "موزّع / توصيل (Livreur)" : "Courier (Delivery)"
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																	value: "manager",
																	children: isAr ? "مدير" : "Manager"
																})
															]
														})] }),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
															className: "block text-[10px] font-bold text-slate-500 mb-1",
															children: isAr ? "رمز PIN" : "PIN"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "text",
															maxLength: 4,
															value: editUserPin,
															onChange: (e) => setEditUserPin(e.target.value),
															className: "w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
														})] })
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center justify-between gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "flex items-center gap-1",
														children: [
															"👨‍💼",
															"🧑‍💻",
															"🛵",
															"👩‍💼",
															"🧕",
															"🧔",
															"🧑"
														].map((av) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => setEditUserAvatar(av),
															className: `w-7 h-7 rounded-lg flex items-center justify-center text-sm border ${editUserAvatar === av ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950" : "border-transparent opacity-65"}`,
															children: av
														}, av))
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => setEditingUserId(null),
															className: "px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold",
															children: isAr ? "إلغاء" : "Cancel"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => {
																if (!editUserName.trim()) return;
																const cleanPin = editUserPin.trim();
																updateUser(u.id, {
																	name: editUserName.trim(),
																	role: editUserRole,
																	...cleanPin && cleanPin !== "****" ? { pin: cleanPin } : {},
																	avatar: editUserAvatar
																});
																setEditingUserId(null);
															},
															className: "px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ التعديل" : "Save" })]
														})]
													})]
												})]
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-3",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xl shadow-2xs",
														children: u.avatar || "👤"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: u.name }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: `px-2 py-0.5 rounded-md text-[10px] font-black ${u.role === "manager" ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300" : u.role === "courier" ? "bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300" : "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300"}`,
															children: u.role === "manager" ? isAr ? "مدير" : "Manager" : u.role === "courier" ? isAr ? "موزّع (Livreur)" : "Courier" : isAr ? "كاشير" : "Cashier"
														})]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[11px] text-slate-400 font-mono mt-0.5",
														children: [
															"PIN: ",
															u.pin ? "••••" : "لا يوجد",
															" · تاريخ الإضافة: ",
															u.createdAt
														]
													})] })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => {
															setEditingUserId(u.id);
															setEditUserName(u.name);
															setEditUserRole(u.role);
															setEditUserPin(u.pin === "****" ? "" : u.pin);
															setEditUserAvatar(u.avatar || "👤");
														},
														className: "px-2.5 py-1.5 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 transition-colors flex items-center gap-1",
														title: isAr ? "تعديل اسم وصلاحيات المستخدم" : "Edit User",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PenLine, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تعديل" : "Edit" })]
													}), users.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => deleteUser(u.id),
														className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors",
														title: isAr ? "حذف المستخدم" : "Delete User",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
													})]
												})]
											})
										}, u.id);
									})
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 shadow-xs space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إعدادات ضرائبي CPU وجدول CNSS والبيع عن بعد" : "CPU Tax, CNSS & Remote WhatsApp Settings" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 mt-0.5",
										children: isAr ? "كلشي قابل للتعديل: نسبة الضريبة 10%، معامل المهنة 6%، معامل التقاعد 1.57، جدول CNSS، ورقم واتساب الكتالوج." : "Customize tax %, profession %, retirement multiplier, CNSS brackets & catalog WhatsApp phone."
									})] })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "نسبة الضريبة CPU (%)" : "CPU Tax Rate (%)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											step: "any",
											min: "0",
											value: cpuTaxRatePct,
											onChange: (e) => setCpuTaxRatePct(parseFloat(e.target.value) || 0),
											className: "w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "معامل المهنة (%)" : "Profession Coeff (%)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											step: "any",
											min: "0",
											value: cpuProfCoeffPct,
											onChange: (e) => setCpuProfCoeffPct(parseFloat(e.target.value) || 0),
											className: "w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "معامل التقاعد (× AMO)" : "Retirement Coeff (× AMO)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											step: "any",
											min: "0",
											value: cpuRetCoeff,
											onChange: (e) => setCpuRetCoeff(parseFloat(e.target.value) || 0),
											className: "w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "أيام CNSS المجمعة سابقاً" : "Prior CNSS Days"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											min: "0",
											value: cpuPriorDays,
											onChange: (e) => setCpuPriorDays(parseInt(e.target.value, 10) || 0),
											className: "w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "التنبيه قبل موعد الدفع (أيام)" : "Alert Before Due (days)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											min: "1",
											value: cpuAlertDays,
											onChange: (e) => setCpuAlertDays(parseInt(e.target.value, 10) || 7),
											className: "w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "رقم واتساب لاستقبال الطلبات" : "WhatsApp Orders Phone"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "tel",
											value: whatsappBusinessPhone,
											onChange: (e) => setWhatsappBusinessPhone(e.target.value),
											placeholder: "06XXXXXXXX",
											className: "w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] })
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-xs font-bold text-slate-900 dark:text-white",
										children: isAr ? "تفعيل بريم التقاعد CNSS افتراضياً" : "Enable CNSS Retirement by Default"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-500",
										children: isAr ? "يمكن تشغيله أو إيقافه أيضاً من صفحة ضرائبي CPU" : "Can also be toggled directly inside CPU Tax view"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: cpuRetEnabled,
										onChange: (e) => setCpuRetEnabled(e.target.checked),
										className: "w-4 h-4 text-emerald-600 rounded cursor-pointer"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-extrabold text-slate-700 dark:text-slate-300",
											children: isAr ? "جدول بريمات CNSS (AMO الشهري حسب شريحة الضريبة السنوية):" : "CNSS Monthly AMO Brackets:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setCpuBracketsDraft(cpuSettings.cnssBrackets),
											className: "text-[11px] font-bold text-emerald-600 hover:underline flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحديث" : "Sync" })]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-2 sm:grid-cols-4 gap-2",
										children: cpuBracketsDraft.map((br, bIdx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] space-y-1",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-bold text-slate-700 dark:text-slate-200 truncate",
													title: br.label,
													children: br.label.split("(")[0].trim()
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] text-slate-400 font-mono",
													children: [
														br.minAnnualTax,
														" - ",
														br.maxAnnualTax ?? "∞"
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													step: "any",
													min: "0",
													value: br.monthlyAmo,
													onChange: (e) => {
														const val = Math.max(0, parseFloat(e.target.value) || 0);
														setCpuBracketsDraft((prev) => prev.map((item, idx) => idx === bIdx ? {
															...item,
															monthlyAmo: val
														} : item));
													},
													className: "w-full px-2 py-1 text-xs font-mono font-black bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-lg"
												})
											]
										}, br.id))
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TabCustomizationSection, {}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-2",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PWAInstallButton, { variant: "settings" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "font-black text-sm text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-4 h-4 text-blue-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "قارئ الباركود الخارجي بالبلوتوث (HID Mode)" : "External Bluetooth Barcode Scanner (HID)" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-2 h-2 rounded-full bg-emerald-500 animate-pulse" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: settings.bluetoothScannerEnabled ?? true ? isAr ? "شغال بلا أنترنت (HID)" : "Active Offline (HID)" : isAr ? "موقف مؤقتاً" : "Paused" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed",
									children: isAr ? "اربط أي قارئ باركود بلوتوث (Eyoyo, Netum, Tera, Zebra, Inateck) فـ وضع HID. خدام 100% بلا أنترنت: كيعمر السلعة أوتوماتيك فـ شاشة البيع، المخزون، وفواتير الشراء مع صوت \"بيب\"، وإلا كانت سلعة جديدة كيسجّل الباركود ديالها للمرات الجاية." : "Pair any Bluetooth barcode scanner in HID mode. Works 100% offline in Sale, Inventory, and Invoice Scan screens with beep feedback and auto-save for new barcodes."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-3 pt-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setShowBluetoothModal(true),
											className: "px-4 py-2.5 text-xs font-black rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors flex items-center gap-2 shadow-2xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ربط قارئ باركود بلوتوث" : "Pair Bluetooth Barcode Scanner" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												playSound("beep");
												setPrinterToast(isAr ? "🔊 بيب! صوت قارئ الباركود خدام مزيان بلا أنترنت." : "🔊 Scanner beep tested offline!");
												setTimeout(() => setPrinterToast(null), 2500);
											},
											className: "px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "🔊 تجربة صوت \"بيب\"" : "Test Beep" })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer ms-auto",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "checkbox",
												checked: settings.bluetoothScannerEnabled ?? true,
												onChange: (e) => updateSettings({ bluetoothScannerEnabled: e.target.checked }),
												className: "w-4 h-4 accent-blue-600 rounded"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تفعيل المسح السريع بالبلوتوث" : "Enable Bluetooth Scanning" })]
										})
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "font-black text-sm text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scale, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "باركود الميزان الإلكتروني (EAN-13 للوزن والثمن)" : "Electronic Scale Barcode (EAN-13 Weight & Price)" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "checkbox",
											checked: settings.scaleBarcodeConfig?.enabled ?? true,
											onChange: (e) => updateSettings({ scaleBarcodeConfig: {
												enabled: e.target.checked,
												weightPrefixes: settings.scaleBarcodeConfig?.weightPrefixes ?? [
													"20",
													"21",
													"25",
													"26"
												],
												pricePrefixes: settings.scaleBarcodeConfig?.pricePrefixes ?? [
													"22",
													"23",
													"24",
													"27",
													"28",
													"29"
												]
											} }),
											className: "w-4 h-4 accent-emerald-600 rounded"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تفعيل قراءة باركود الميزان تلقائياً" : "Enable Auto Scale Parsing" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed",
									children: isAr ? "قراءة ملصقات الميزان (13 رقماً: بادئة 2x + رمز PLU من 5 أرقام + الوزن بالغرام أو الثمن بالسنتيم). اربط كل سلعة برمز PLU الخاص بها لإضافتها بالسلة تلقائياً." : "Decode 13-digit scale barcodes (2-digit prefix + 5-digit PLU + weight/price). Match products by PLU for instant cart addition."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "بادئات الوزن بالغرام (مفصولة بفاصلة)" : "Weight Prefixes (grams)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										dir: "ltr",
										value: (settings.scaleBarcodeConfig?.weightPrefixes ?? [
											"20",
											"21",
											"25",
											"26"
										]).join(","),
										onChange: (e) => {
											const arr = e.target.value.split(/[,\s]+/).map((s) => s.replace(/\D/g, "").slice(0, 2)).filter((s) => s.length === 2);
											updateSettings({ scaleBarcodeConfig: {
												enabled: settings.scaleBarcodeConfig?.enabled ?? true,
												weightPrefixes: arr.length > 0 ? arr : [
													"20",
													"21",
													"25",
													"26"
												],
												pricePrefixes: settings.scaleBarcodeConfig?.pricePrefixes ?? [
													"22",
													"23",
													"24",
													"27",
													"28",
													"29"
												]
											} });
										},
										placeholder: "20,21,25,26",
										className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
										children: isAr ? "بادئات الثمن الإجمالي (مفصولة بفاصلة)" : "Price Prefixes (centimes)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										dir: "ltr",
										value: (settings.scaleBarcodeConfig?.pricePrefixes ?? [
											"22",
											"23",
											"24",
											"27",
											"28",
											"29"
										]).join(","),
										onChange: (e) => {
											const arr = e.target.value.split(/[,\s]+/).map((s) => s.replace(/\D/g, "").slice(0, 2)).filter((s) => s.length === 2);
											updateSettings({ scaleBarcodeConfig: {
												enabled: settings.scaleBarcodeConfig?.enabled ?? true,
												weightPrefixes: settings.scaleBarcodeConfig?.weightPrefixes ?? [
													"20",
													"21",
													"25",
													"26"
												],
												pricePrefixes: arr.length > 0 ? arr : [
													"22",
													"23",
													"24",
													"27",
													"28",
													"29"
												]
											} });
										},
										placeholder: "22,23,24,27,28,29",
										className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
									})] })]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "submit",
							className: "px-6 py-3 rounded-2xl font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm",
							children: isAr ? "حفظ كافة التعديلات" : "Save Changes"
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BranchManagementSection, {}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "max-w-4xl",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ActivityLogSection, {})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BluetoothScannerModal, {
					isOpen: showBluetoothModal,
					onClose: () => setShowBluetoothModal(false)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BluetoothPrinterModal, {
					isOpen: showBluetoothPrinterModal,
					onClose: () => setShowBluetoothPrinterModal(false)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DailySalesEmailPdfCard, {}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(GoogleWorkspaceSyncSection, {}),
				(() => {
					const latestAt = settings.lastBackupAt || localSnapshotAt;
					const daysSinceBackup = latestAt ? Math.floor((Date.now() - new Date(latestAt).getTime()) / 864e5) : null;
					const needsBackupAlert = daysSinceBackup === null || daysSinceBackup >= 7;
					const handleExportRemoteOrdersCsv = () => {
						const headers = [
							"OrderNumber",
							"Date",
							"Customer",
							"Phone",
							"Zone",
							"DeliveryFee",
							"GrandTotal",
							"Status"
						];
						const rows = remoteOrders.map((r) => [
							r.orderNumber,
							r.createdAt.slice(0, 10),
							`"${r.customerName}"`,
							r.customerPhone,
							`"${r.deliveryZoneName}"`,
							r.deliveryFee,
							r.grandTotal,
							r.status
						]);
						const csv = "﻿" + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
						saveOrShareFileToDevice({
							content: csv,
							filename: `kadi_remote_orders_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`,
							mimeType: "text/csv;charset=utf-8",
							title: isAr ? "طلبات التوصيل CSV" : "Remote Orders CSV"
						});
					};
					const handleExportProductsCsv = () => {
						const headers = [
							"ID",
							"Name",
							"SKU",
							"Barcode",
							"Cost",
							"Price",
							"Stock"
						];
						const rows = products.map((p) => [
							p.id,
							`"${p.name}"`,
							p.sku,
							p.barcode,
							p.costPrice,
							p.price,
							p.stock
						]);
						const csv = "﻿" + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
						saveOrShareFileToDevice({
							content: csv,
							filename: `kadi_catalog_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`,
							mimeType: "text/csv;charset=utf-8",
							title: isAr ? "كتالوج السلع CSV" : "Catalog CSV"
						});
					};
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 max-w-4xl",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
									className: "font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "النسخ الاحتياطي الذكي ونقاط الاستعادة" : "Smart Backup & Snapshot Restore" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 mt-0.5",
									children: isAr ? "حماية كاملة للمبيعات، كناش الكريدي، ضرائبي CPU، وفواتير الموردين" : "Full protection for sales, credit ledger, CPU records, and supplier invoices"
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `px-3 py-1.5 rounded-xl text-[11px] font-black border flex items-center gap-1.5 ${needsBackupAlert ? "bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300" : "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: latestAt ? isAr ? `آخر نسخة: ${new Date(latestAt).toLocaleString("ar-MA")} ${daysSinceBackup !== null && daysSinceBackup >= 7 ? "(مضى +7 أيام!)" : ""}` : `Last backup: ${new Date(latestAt).toLocaleDateString()}` : isAr ? "تنبيه: لم يتم أخذ نسخة احتياطية بعد" : "Alert: No backup taken yet" })]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									disabled: isExportingJson || isRestoringBackup,
									onClick: async () => {
										if (isExportingJson) return;
										setIsExportingJson(true);
										setImportError(null);
										setImportSuccess(null);
										try {
											const res = await exportDatabaseJson();
											setImportSuccess(`✅ تم حفظ النسخة الاحتياطية بنجاح في التنزيلات (${res.stats.productsCount} منتج · ${res.stats.ordersCount} فاتورة) — ${res.filename}`);
											setTimeout(() => setImportSuccess(null), 8e3);
										} catch (err) {
											setImportSuccess(null);
											const rawMsg = err instanceof Error ? err.message : String(err || "");
											const arabicErr = !rawMsg ? "تعذر حفظ ملف النسخة الاحتياطية في مجلد التنزيلات" : /[\u0600-\u06FF]/.test(rawMsg) ? rawMsg : `حدث خطأ أثناء حفظ النسخة الاحتياطية: ${rawMsg}`;
											setImportError(arabicErr);
										} finally {
											setIsExportingJson(false);
										}
									},
									className: "w-full p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white transition-all flex items-center justify-between gap-3 shadow-sm active:scale-[0.99] text-start",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-3 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-5 h-5" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-sm font-black leading-tight",
												children: isExportingJson ? isAr ? "جاري الحفظ في التنزيلات..." : "جاري الحفظ في التنزيلات..." : isAr ? "تصدير نسخة احتياطية" : "Export Complete Backup"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-emerald-50/90 mt-0.5 truncate",
												children: isAr ? "ملف واحد فيه كلشي: السلعة + التصاور + الفواتير + الكريدي" : "One file with everything: Products + Photos + Invoices + Credit"
											})]
										})]
									})
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: `w-full p-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white transition-all flex items-center justify-between gap-3 shadow-sm cursor-pointer active:scale-[0.99] text-start ${isRestoringBackup ? "opacity-60 pointer-events-none" : ""}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-3 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-5 h-5" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-sm font-black leading-tight",
												children: isRestoringBackup ? isAr ? "جاري استرجاع البيانات والصور..." : "Restoring backup..." : isAr ? "استرجاع النسخة الاحتياطية" : "Restore Backup File"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-blue-50/90 mt-0.5 truncate",
												children: isAr ? "اختر الملف (JSON أو HTML) ليرجع كلشي كيفما كان" : "Choose backup file (JSON or HTML) to restore everything"
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "file",
										accept: "*/*",
										disabled: isRestoringBackup,
										onChange: handleImportFile,
										className: "hidden"
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2 pt-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: supabaseSyncState.isSyncing,
									onClick: async () => {
										setImportError(null);
										setImportSuccess(null);
										const res = await syncSupabaseNow();
										if (res.success) {
											setImportSuccess(`✅ ${res.message}`);
											setTimeout(() => setImportSuccess(null), 6e3);
										} else setImportError(res.error || res.message);
									},
									className: "px-4 py-2 text-xs font-black rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 transition-colors flex items-center gap-2 shadow-2xs disabled:opacity-60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 shrink-0 ${supabaseSyncState.isSyncing ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: supabaseSyncState.isSyncing ? isAr ? "جاري المزامنة مع Supabase..." : "Syncing with Supabase..." : isAr ? "مزامنة الآن (Supabase)" : "Sync Now (Supabase)" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
									children: supabaseSyncState.lastSyncedAt ? isAr ? `آخر مزامنة تلقائية (kadi_db ⇄ Supabase كل 30ث): ${new Date(supabaseSyncState.lastSyncedAt).toLocaleTimeString("ar-MA")}` : `Last sync (every 30s): ${new Date(supabaseSyncState.lastSyncedAt).toLocaleTimeString()}` : isAr ? "حفظ محلي في kadi_db + مزامنة تلقائية كل 30 ثانية" : "Saved in kadi_db + auto-sync every 30s"
								})]
							}),
							importSuccess && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-bold",
								children: importSuccess
							}),
							importError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-bold",
								children: importError
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2.5 pt-1 border-t border-slate-100 dark:border-slate-800",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: isExportingAllInOne,
										onClick: async () => {
											if (isExportingAllInOne) return;
											setIsExportingAllInOne(true);
											setImportError(null);
											try {
												const res = await exportCompleteAllInOneBackupFile();
												setImportSuccess(isAr ? `✅ تم حفظ النسخة الاحتياطية HTML الشاملة في ملف واحد (${res.stats.ordersCount} فاتورة · ${res.stats.productsCount} سلعة · ${res.stats.productImagesCount} صورة منتج · ${res.stats.creditTransactionsCount} عملية كريدي): ${res.filename}` : `✅ Complete HTML backup saved (${res.stats.ordersCount} invoices, ${res.stats.productsCount} products, ${res.stats.productImagesCount} photos, ${res.stats.creditTransactionsCount} credit entries)`);
												setTimeout(() => setImportSuccess(null), 7e3);
											} catch (err) {
												setImportSuccess(null);
												setImportError(err instanceof Error ? err.message : isAr ? "تعذر إنشاء النسخة الاحتياطية الشاملة" : "Complete backup export failed");
											} finally {
												setIsExportingAllInOne(false);
											}
										},
										className: "px-4 py-2.5 text-xs font-black rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white transition-colors flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isExportingAllInOne ? isAr ? "جاري تجميع كل البيانات والصور..." : "Building complete backup..." : isAr ? "نسخة HTML للعرض والطباعة (ملف واحد)" : "Printable HTML Archive (All-in-One)" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											const res = saveLocalSnapshot();
											setImportError(null);
											setImportSuccess(res.success ? isAr ? `✅ تم حفظ نقطة استعادة سريعة في المتصفح (${new Date(res.timestamp).toLocaleTimeString("ar-MA")})` : "✅ Local snapshot saved!" : isAr ? "تعذر حفظ نقطة الاستعادة" : "Snapshot failed");
										},
										className: "px-4 py-2.5 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 transition-colors flex items-center gap-2 shadow-2xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نقطة استعادة سريعة" : "Save Quick Snapshot" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "w-full sm:w-auto flex flex-wrap items-center gap-2 p-2 rounded-2xl border-2 border-amber-300/90 dark:border-amber-700/80 bg-amber-50/70 dark:bg-amber-950/30",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${isRestoreButtonUnlocked ? "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300" : "bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-3 h-3 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isRestoreButtonUnlocked ? isAr ? "مفتوح مؤقتاً" : "Unlocked" : isAr ? "زر محمي ومقفل" : "Protected & Locked" })]
										}), !isRestoreButtonUnlocked ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: true,
											title: isAr ? "الزر مقفول للحماية — اضغط على فتح الحماية بالرقم السري أولاً" : "Locked for protection — unlock with PIN first",
											className: "px-3.5 py-2 text-xs font-black rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-not-allowed opacity-85",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استعادة آخر نقطة حفظ" : "Restore Last Snapshot" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setSnapshotPinInput("");
												setSnapshotPinError(null);
												setRestorePinModalStep("pin");
											},
											className: "px-4 py-2 text-xs font-black rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white transition-colors flex items-center gap-1.5 shadow-sm active:scale-95",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "🔓 فك قفل الاستعادة بالرقم السري" : "🔓 Unlock Restore with PIN" })]
										})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setRestorePinModalStep("confirm"),
											className: "px-4 py-2 text-xs font-black rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white transition-colors flex items-center gap-1.5 shadow-sm active:scale-95",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استعادة آخر نقطة حفظ الآن" : "Restore Last Snapshot Now" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setIsRestoreButtonUnlocked(false),
											className: "px-3 py-2 text-xs font-bold rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "قفل الزر" : "Lock" })]
										})] })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											setCurrentMahalPinInput("");
											setNewMahalPinInput("");
											setNewMahalPinError(null);
											setShowChangeMahalPinModal(true);
										},
										className: "px-4 py-2.5 text-xs font-extrabold rounded-xl bg-slate-700 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white transition-colors flex items-center gap-2 shadow-2xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "🔑 بدل الرقم السري" : "🔑 Change Snapshot PIN" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: async () => {
											setJsonTransferMode("copy");
											setCopiedJsonTransfer(false);
											setShowJsonTransferModal(true);
											try {
												const unified = await buildCompleteUnifiedBackupObject();
												setJsonTransferText(JSON.stringify(unified));
											} catch {
												setJsonTransferText(JSON.stringify(buildFullBackupObject()));
											}
										},
										className: "px-4 py-2.5 text-xs font-black rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 transition-colors flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نقل سريع JSON (نسخ / لصق للأجهزة و APK)" : "Quick Copy / Paste JSON Transfer" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											const res = exportImagesBackupJson();
											setImportError(null);
											setImportSuccess(isAr ? `تم حفظ ملف الصور بنجاح (${res.productImagesCount} صورة منتج · ${res.categoryImagesCount} صورة قسم)` : `Images backup saved (${res.productImagesCount} products, ${res.categoryImagesCount} categories)`);
											setTimeout(() => setImportSuccess(null), 5e3);
										},
										className: "px-4 py-2.5 text-xs font-black rounded-xl bg-violet-600 hover:bg-violet-700 text-white transition-colors flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ الصور" : "Save Images" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "px-4 py-2.5 text-xs font-black rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-2 shadow-2xs cursor-pointer whitespace-nowrap shrink-0",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-4 h-4" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استرجاع الصور" : "Restore Images" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "file",
												accept: "*/*",
												onChange: handleImportImagesFile,
												className: "hidden"
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: async () => {
											try {
												const res = await exportUnifiedCatalogHtmlFile();
												setImportError(null);
												setImportSuccess(isAr ? `✅ تم إنشاء النسخة الموحدة في ملف واحد (${res.count} سلعة · ${res.withImages} صورة): ${res.filename}` : `✅ Unified single-file catalog saved (${res.count} products, ${res.withImages} photos)`);
												setTimeout(() => setImportSuccess(null), 6e3);
											} catch (err) {
												setImportSuccess(null);
												setImportError(err instanceof Error ? err.message : "Unified export failed");
											}
										},
										className: "px-4 py-2.5 text-xs font-black rounded-xl bg-teal-600 hover:bg-teal-700 text-white transition-colors flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نسخة موحدة: السلع + الصور + الأثمان (ملف واحد)" : "Unified Catalog File (HTML + Photos + Prices)" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "px-4 py-2.5 text-xs font-black rounded-xl border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 text-teal-800 dark:text-teal-200 transition-colors flex items-center gap-2 shadow-2xs cursor-pointer whitespace-nowrap shrink-0",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-4 h-4" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استيراد النسخة الموحدة (HTML / JSON)" : "Import Unified Catalog (HTML / JSON)" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "file",
												accept: "*/*",
												onChange: handleImportUnifiedCatalogFile,
												className: "hidden"
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleExportProductsCsv,
										className: "px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير الكتالوج CSV" : "Catalog CSV" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleExportRemoteOrdersCsv,
										className: "px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-4 h-4 text-violet-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير طلبات التوصيل CSV" : "Orders CSV" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShowImportProductsModal(true),
										className: "px-4 py-2.5 text-xs font-bold rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition-colors flex items-center gap-2 shadow-2xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استيراد قائمة المنتجات من إكسل / CSV" : "Import Products (Excel/CSV)" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											setRestorePinInput("");
											setRestorePermissionError(null);
											setShowRestoreDefaultsModal(true);
										},
										className: "px-4 py-2.5 text-xs font-bold rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition-colors flex items-center gap-2 shadow-2xs",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-4 h-4" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.reset_demo })
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShowClearAllInvoicesModal(true),
										className: "px-4 py-2.5 text-xs font-bold rounded-xl border border-rose-300 dark:border-rose-800/80 bg-rose-100/80 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 hover:bg-rose-200/70 transition-colors flex items-center gap-2 shadow-2xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4 text-rose-600 dark:text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مسح جميع الفواتير" : "Clear All Invoices" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShowInvoicesTrashModal(true),
										className: "px-4 py-2.5 text-xs font-bold rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 transition-colors flex items-center gap-2 shadow-2xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4 text-amber-600 dark:text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [isAr ? "سلة المهملات (30 يوم)" : "Invoices Trash (30d)", invoicesTrashState.batches.length > 0 ? ` (${invoicesTrashState.batches.reduce((s, b) => s + b.orders.length, 0)})` : ""] })]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-500 dark:text-slate-400",
								children: isAr ? `الصور المحفوظة محلياً حالياً: ${products.filter((p) => Boolean(p.image)).length} صورة سلعة · ${categories.filter((c) => Boolean(c.image)).length} صورة قسم` : `Local images stored: ${products.filter((p) => Boolean(p.image)).length} products · ${categories.filter((c) => Boolean(c.image)).length} categories`
							}),
							showRestoreDefaultsModal && (() => {
								const hasRolePermission = currentUser.role === "manager" || allowCashierRestoreDefaults;
								const needsManagerPin = requirePinForRestoreDefaults || !hasRolePermission;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4",
									dir: isAr ? "rtl" : "ltr",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-start gap-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-6 h-6" })
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
														className: "text-base font-black text-slate-900 dark:text-white",
														children: isAr ? "إذن استعادة البيانات الافتراضية" : "Default Data Restore Permission"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed",
														children: isAr ? "هاد العملية غادي تمسح المبيعات، الكريدي، والمصاريف الحالية وترجع البيانات الافتراضية من جديد." : "This action will erase current sales, credit ledger, and changes and restore initial default data."
													})]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: `p-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${hasRolePermission ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" : "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300"}`,
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: hasRolePermission ? isAr ? `الحساب الحالي (${currentUser.name}): عندو صلاحية الطلب` : `Account (${currentUser.name}): Authorized` : isAr ? `تنبيه: حساب (${currentUser.name}) ما عندوش إذن الاستعادة بلا كود المدير` : `Restricted: ${currentUser.name} needs Manager PIN override` })]
												})
											}),
											needsManagerPin && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-xs font-extrabold text-slate-700 dark:text-slate-300",
													children: isAr ? "أدخل رمز المدير السري (Manager PIN) للموافقة ومنح الإذن:" : "Enter Manager PIN to authorize restore:"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "password",
													maxLength: 6,
													value: restorePinInput,
													onChange: (e) => {
														setRestorePinInput(e.target.value);
														setRestorePermissionError(null);
													},
													placeholder: "••••",
													autoFocus: true,
													className: "w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-base font-black tracking-widest text-slate-900 dark:text-white focus:border-rose-500 focus:outline-hidden"
												})]
											}),
											restorePermissionError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-black text-rose-700 dark:text-rose-300",
												children: restorePermissionError
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														const res = saveLocalSnapshot();
														setImportSuccess(res.success ? isAr ? "✅ تم حفظ نسخة احتياطية سريعة قبل الاستعادة" : "✅ Safety snapshot saved!" : null);
													},
													className: "px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-black",
													children: isAr ? "حفظ نسخة أمان أولاً" : "Backup First"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setShowRestoreDefaultsModal(false),
														className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold",
														children: isAr ? "إلغاء" : "Cancel"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => {
															if (needsManagerPin && !verifyManagerPin(restorePinInput)) {
																setRestorePermissionError(isAr ? "رمز المدير (PIN) غير صحيح — ما عندكش إذن استعادة البيانات." : "Invalid Manager PIN — permission denied.");
																return;
															}
															resetToDemoData();
															setShowRestoreDefaultsModal(false);
															setRestorePinInput("");
															setImportError(null);
															setImportSuccess(isAr ? "✅ تمت استعادة البيانات الافتراضية بإذن المدير بنجاح." : "✅ Default data restored successfully.");
														},
														className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "منح الإذن والاستعادة الآن" : "Authorize & Restore" })]
													})]
												})]
											})
										]
									})
								});
							})()
						]
					});
				})(),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImportProductsModal, {
					isOpen: showImportProductsModal,
					onClose: () => setShowImportProductsModal(false)
				}),
				restorePinModalStep !== "closed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4",
					dir: isAr ? "rtl" : "ltr",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800/70 rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-4",
						children: restorePinModalStep === "pin" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: (e) => {
								e.preventDefault();
								if (verifyMahalPin(snapshotPinInput.trim())) {
									playSound("beep");
									setSnapshotPinError(null);
									setIsRestoreButtonUnlocked(true);
									setRestorePinModalStep("closed");
									setSnapshotPinInput("");
								} else {
									playSound("error");
									setSnapshotPinError(isAr ? "❌ الرقم السري غالط! ما تقدرش تفك قفل الاستعادة." : "❌ Wrong PIN! Unlock denied.");
								}
							},
							className: "space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-[#e67e22] flex items-center justify-center shrink-0",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-6 h-6" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
											className: "text-base font-black text-slate-900 dark:text-white",
											children: isAr ? "🔒 زر الاستعادة محمي ومقفل" : "🔒 Protected Restore Button"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
											children: isAr ? "أدخل الرقم السري باش تفك القفل على زر استعادة آخر نقطة حفظ:" : "Enter your 4-digit PIN to unlock the Restore Last Snapshot button:"
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "password",
									inputMode: "numeric",
									maxLength: 4,
									value: snapshotPinInput,
									onChange: (e) => {
										setSnapshotPinInput(e.target.value.replace(/\D/g, "").slice(0, 4));
										setSnapshotPinError(null);
									},
									placeholder: "••••",
									autoFocus: true,
									className: "w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-lg font-black tracking-widest text-slate-900 dark:text-white focus:border-[#e67e22] focus:outline-hidden"
								}),
								snapshotPinError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-black text-rose-700 dark:text-rose-300 text-center",
									children: snapshotPinError
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-end gap-2 pt-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => {
											setRestorePinModalStep("closed");
											setSnapshotPinInput("");
											setSnapshotPinError(null);
										},
										className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold",
										children: isAr ? "إلغاء" : "Cancel"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "submit",
										className: "px-4 py-2 rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white text-xs font-black flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فك قفل الزر" : "Unlock Button" })]
									})]
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 flex items-center justify-center shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-6 h-6" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
										className: "text-base font-black text-slate-900 dark:text-white",
										children: isAr ? "⚠️ واش متأكد؟" : "⚠️ Are you sure?"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed",
										children: isAr ? "غادي ترجع لآخر حفظ و غتمسح اللي زدتي من بعد." : "You will restore the last saved snapshot and erase changes made afterwards."
									})]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setRestorePinModalStep("closed");
										setSnapshotPinInput("");
									},
									className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold",
									children: isAr ? "إلغاء" : "Cancel"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: async () => {
										const ok = await restoreLocalSnapshot();
										setRestorePinModalStep("closed");
										setIsRestoreButtonUnlocked(false);
										setSnapshotPinInput("");
										if (ok) {
											setImportError(null);
											setImportSuccess(isAr ? "✅ صافي، تمت الاستعادة وأُعيد قفل الزر للحماية" : "✅ Snapshot restored & button re-locked!");
										} else setImportError(isAr ? "⚠️ لا توجد نقطة حفظ محفوظة بعد — اضغط على حفظ نقطة استعادة سريعة أولاً." : "No local snapshot saved yet.");
									},
									className: "px-4 py-2 rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white text-xs font-black flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تأكيد الاستعادة" : "Confirm Restore" })]
								})]
							})]
						})
					})
				}),
				showChangeMahalPinModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4",
					dir: isAr ? "rtl" : "ltr",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: (e) => {
							e.preventDefault();
							if (!verifyMahalPin(currentMahalPinInput.trim())) {
								playSound("error");
								setNewMahalPinError(isAr ? "❌ الرقم السري الحالي غالط! ما تقدرش تبدلو." : "❌ Current PIN is incorrect!");
								return;
							}
							const cleanPin = newMahalPinInput.trim();
							if (/^\d{4}$/.test(cleanPin)) {
								updateMahalPin(cleanPin);
								setMahalPin(cleanPin);
								setShowChangeMahalPinModal(false);
								setCurrentMahalPinInput("");
								setNewMahalPinInput("");
								setNewMahalPinError(null);
								const msg = isAr ? `✅ تبدل الرقم السري، الجديد هو: ${cleanPin} — ما تنساهش` : `✅ PIN updated to: ${cleanPin}`;
								setMahalPinSuccessMsg(msg);
								setImportError(null);
								setImportSuccess(msg);
								playSound("success");
							} else {
								playSound("error");
								setNewMahalPinError(isAr ? "⚠️ خصو يكون 4 أرقام" : "⚠️ Must be exactly 4 digits");
							}
						},
						className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-6 h-6" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
										className: "text-base font-black text-slate-900 dark:text-white",
										children: isAr ? "🔑 بدل الرقم السري" : "🔑 Change Snapshot PIN"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
										children: isAr ? "كتب الرقم السري الحالي ثم دير رقم جديد من 4 أرقام" : "Enter current PIN then set a new 4-digit PIN"
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
									children: isAr ? "الرقم السري الحالي" : "Current PIN"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "password",
									inputMode: "numeric",
									maxLength: 4,
									value: currentMahalPinInput,
									onChange: (e) => {
										setCurrentMahalPinInput(e.target.value.replace(/\D/g, "").slice(0, 4));
										setNewMahalPinError(null);
									},
									placeholder: "••••",
									autoFocus: true,
									className: "w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-base font-black tracking-widest text-slate-900 dark:text-white focus:border-amber-500 focus:outline-hidden"
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
									children: isAr ? "الرقم السري الجديد (4 أرقام)" : "New PIN (4 digits)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									inputMode: "numeric",
									maxLength: 4,
									value: newMahalPinInput,
									onChange: (e) => {
										setNewMahalPinInput(e.target.value.replace(/\D/g, "").slice(0, 4));
										setNewMahalPinError(null);
									},
									placeholder: "1234",
									className: "w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-base font-black tracking-widest text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-hidden"
								})] })]
							}),
							newMahalPinError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-xs font-black text-amber-800 dark:text-amber-300 text-center",
								children: newMahalPinError
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-end gap-2 pt-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setShowChangeMahalPinModal(false);
										setCurrentMahalPinInput("");
										setNewMahalPinInput("");
										setNewMahalPinError(null);
									},
									className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold",
									children: isAr ? "إلغاء" : "Cancel"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									className: "px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ الرقم الجديد" : "Save New PIN" })]
								})]
							})
						]
					})
				}),
				showJsonTransferModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-sm font-black text-slate-900 dark:text-white",
									children: isAr ? "نقل سريع لبيانات المتجر (Chrome ↔ APK)" : "Quick Store Data Transfer (JSON)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
									children: isAr ? "انسخ بياناتك من kadi-pos.vercel.app في Chrome والصقها داخل تطبيق الأندرويد APK لاستعادة السلع والمخزون والأرباح فوراً." : "Copy your JSON backup from Chrome and paste it inside the APK or another device."
								})] })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setJsonTransferMode("copy");
										setJsonTransferText(JSON.stringify(buildFullBackupObject()));
									},
									className: `flex-1 py-2 rounded-xl text-xs font-black transition-colors ${jsonTransferMode === "copy" ? "bg-emerald-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"}`,
									children: isAr ? "1. نسخ بيانات هذا الجهاز" : "1. Copy This Device"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setJsonTransferMode("paste");
										setJsonTransferText("");
									},
									className: `flex-1 py-2 rounded-xl text-xs font-black transition-colors ${jsonTransferMode === "paste" ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"}`,
									children: isAr ? "2. لصق واستيراد من جهاز آخر" : "2. Paste & Restore"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
								dir: "ltr",
								value: jsonTransferText,
								onChange: (e) => setJsonTransferText(e.target.value),
								readOnly: jsonTransferMode === "copy",
								rows: 7,
								placeholder: jsonTransferMode === "paste" ? isAr ? "الصق نص JSON المنسوخ من متصفح Chrome هنا..." : "Paste JSON backup text here..." : "",
								className: "w-full rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 p-3 text-[11px] font-mono text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-emerald-500"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-end gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setShowJsonTransferModal(false),
									className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold",
									children: isAr ? "إغلاق" : "Close"
								}), jsonTransferMode === "copy" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: async () => {
										try {
											await navigator.clipboard.writeText(jsonTransferText);
											setCopiedJsonTransfer(true);
											setTimeout(() => setCopiedJsonTransfer(false), 2500);
										} catch {}
									},
									className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5",
									children: [copiedJsonTransfer ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedJsonTransfer ? isAr ? "تم النسخ!" : "Copied!" : isAr ? "نسخ جميع البيانات" : "Copy All Data" })]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: isRestoringBackup,
									onClick: async () => {
										const res = await restoreCompleteBackupFile(jsonTransferText.trim());
										if (res.success) {
											setRestoredTick((t) => t + 1);
											setImportError(null);
											setImportSuccess(isAr ? "✅ تم استيراد واسترجاع كافة بيانات المتجر بنجاح!" : "✅ Store data imported successfully!");
											setShowJsonTransferModal(false);
											setTimeout(() => setImportSuccess(null), 5e3);
										} else setImportError(res.error || (isAr ? "نص JSON غير صالح أو ناقص" : "Invalid JSON backup text"));
									},
									className: "px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استيراد البيانات الآن" : "Import Now" })]
								})]
							})
						]
					})
				})
			] }),
			showClearAllInvoicesModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClearAllInvoicesModal, {
				onClose: () => setShowClearAllInvoicesModal(false),
				onSuccess: (message) => {
					setImportError(null);
					setImportSuccess(message);
					setTimeout(() => setImportSuccess(null), 6e3);
				}
			}),
			showInvoicesTrashModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(InvoicesTrashModal, {
				onClose: () => setShowInvoicesTrashModal(false),
				onSuccess: (message) => {
					setImportError(null);
					setImportSuccess(message);
					setTimeout(() => setImportSuccess(null), 6e3);
				}
			})
		]
	});
};
export { SettingsView };
