import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { En as Database, Hn as CircleCheck, Jn as Check, N as Smartphone, Nt as Lock, St as Minus, Xt as History, Z as RotateCcw, a as Wifi, at as Plus, o as WifiOff, r as X, rr as Building2, ut as Pencil, w as Trash2, x as TriangleAlert } from "./vendor-ui-cArkjv07.js";
import { k as onAuthStateChanged } from "./vendor-firebase-QwNe-HSH.js";
import { n as usePos, on as playSound } from "./PosContext-D12rrcE0.js";
import { l as activeFirebaseConfig, u as auth, v as signInWithGoogleForFirestore } from "./catalogService-BEkcApPV.js";
import { _ as subscribeBranchData, a as clearBranchSalesLog, c as getConfiguredRtdbUrl, d as pingBranchDevicePresence, f as resetBranchToDefaults, g as setConfiguredRtdbUrl, h as saveDeviceSlotForBranch, i as adjustBranchProductStock, l as getDeviceSlotForBranch, m as saveBranchKey, n as ORDERED_BRANCH_KEYS, o as detectAndConnectProjectRtdb, p as resolveAndSaveRtdbUrlFromInput, r as addBranchProduct, s as getBranchKeyFromPosBranchId, t as BRANCH_CONFIGS, u as loadLocalBranchSnapshot } from "./branchRtdbSync-DTrOhc2J.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/branches/BranchInventoryView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var BranchInventoryView = () => {
	const { activeBranchId, setActiveBranchId, settings, verifyMahalPin } = usePos();
	const [branchKey, setBranchKey] = (0, import_react.useState)(() => getBranchKeyFromPosBranchId(activeBranchId));
	const branchConfig = BRANCH_CONFIGS[branchKey];
	(0, import_react.useEffect)(() => {
		const mapped = getBranchKeyFromPosBranchId(activeBranchId);
		if (mapped !== branchKey) setBranchKey(mapped);
	}, [activeBranchId]);
	const [deviceInfo, setDeviceInfo] = (0, import_react.useState)(() => getDeviceSlotForBranch(branchKey));
	(0, import_react.useEffect)(() => {
		setDeviceInfo(getDeviceSlotForBranch(branchKey));
	}, [branchKey]);
	const [snapshot, setSnapshot] = (0, import_react.useState)(() => loadLocalBranchSnapshot(branchKey));
	const [syncState, setSyncState] = (0, import_react.useState)({
		mode: "local",
		rtdbConnected: false,
		rtdbUrl: getConfiguredRtdbUrl(),
		error: null
	});
	const [isEditingDeviceName, setIsEditingDeviceName] = (0, import_react.useState)(false);
	const [deviceNameDraft, setDeviceNameDraft] = (0, import_react.useState)(deviceInfo.deviceName);
	const [showAddForm, setShowAddForm] = (0, import_react.useState)(false);
	const [newProdName, setNewProdName] = (0, import_react.useState)("");
	const [newProdStock, setNewProdStock] = (0, import_react.useState)("20");
	const [showRtdbModal, setShowRtdbModal] = (0, import_react.useState)(false);
	const [rtdbUrlInput, setRtdbUrlInput] = (0, import_react.useState)(() => getConfiguredRtdbUrl() || "");
	const [rtdbUrlError, setRtdbUrlError] = (0, import_react.useState)(null);
	const [rtdbReconnectTick, setRtdbReconnectTick] = (0, import_react.useState)(0);
	const [authUser, setAuthUser] = (0, import_react.useState)(() => auth.currentUser);
	const [isProbingRtdb, setIsProbingRtdb] = (0, import_react.useState)(false);
	const [resetModalStep, setResetModalStep] = (0, import_react.useState)("closed");
	const [resetPinInput, setResetPinInput] = (0, import_react.useState)("");
	const [resetPinError, setResetPinError] = (0, import_react.useState)(null);
	const [toastMsg, setToastMsg] = (0, import_react.useState)(null);
	const showToast = (text, isError = false) => {
		setToastMsg({
			text,
			isError
		});
		window.setTimeout(() => {
			setToastMsg((prev) => prev?.text === text ? null : prev);
		}, 2600);
	};
	(0, import_react.useEffect)(() => {
		const unsubAuth = onAuthStateChanged(auth, (u) => {
			setAuthUser(u);
			setRtdbReconnectTick((v) => v + 1);
		});
		return () => unsubAuth();
	}, []);
	(0, import_react.useEffect)(() => {
		if (getConfiguredRtdbUrl()) return;
		let cancelled = false;
		setIsProbingRtdb(true);
		detectAndConnectProjectRtdb(activeFirebaseConfig.projectId).then((detectedUrl) => {
			if (cancelled || !detectedUrl) return;
			setRtdbUrlInput(detectedUrl);
			setRtdbReconnectTick((v) => v + 1);
		}).finally(() => {
			if (!cancelled) setIsProbingRtdb(false);
		});
		return () => {
			cancelled = true;
		};
	}, []);
	(0, import_react.useEffect)(() => {
		const unsub = subscribeBranchData(branchKey, (nextSnap) => setSnapshot(nextSnap), (nextSync) => setSyncState(nextSync));
		pingBranchDevicePresence(branchKey, deviceInfo.deviceId, deviceInfo.deviceName);
		return () => {
			unsub();
		};
	}, [
		branchKey,
		deviceInfo.deviceId,
		deviceInfo.deviceName,
		rtdbReconnectTick
	]);
	const handleSwitchBranch = (nextKey) => {
		saveBranchKey(nextKey);
		setBranchKey(nextKey);
		setActiveBranchId(BRANCH_CONFIGS[nextKey].posBranchId);
		setResetModalStep("closed");
		setResetPinInput("");
		setResetPinError(null);
		setIsEditingDeviceName(false);
	};
	const handleSwitchDeviceSlot = (slotId) => {
		const updated = saveDeviceSlotForBranch(branchKey, slotId);
		setDeviceInfo(updated);
		setDeviceNameDraft(updated.deviceName);
		setIsEditingDeviceName(false);
		pingBranchDevicePresence(branchKey, updated.deviceId, updated.deviceName);
		showToast(`تم التحويل إلى: ${updated.deviceName}`);
	};
	const handleSaveDeviceName = (e) => {
		e.preventDefault();
		if (!deviceNameDraft.trim()) return;
		const updated = saveDeviceSlotForBranch(branchKey, deviceInfo.deviceId, deviceNameDraft.trim());
		setDeviceInfo(updated);
		setIsEditingDeviceName(false);
		pingBranchDevicePresence(branchKey, updated.deviceId, updated.deviceName);
		showToast(`✅ تم تحديث اسم الجهاز إلى "${updated.deviceName}"`);
	};
	const handleAdjustStock = async (prod, delta) => {
		const res = await adjustBranchProductStock({
			branchKey,
			productId: prod.id,
			delta,
			deviceId: deviceInfo.deviceId,
			deviceName: deviceInfo.deviceName
		});
		if (!res.success) {
			if (settings.enableSoundEffects !== false) playSound("error");
			showToast(res.error || "تعذر تحديث المخزون", true);
			return;
		}
		if (settings.enableSoundEffects !== false) playSound(delta < 0 ? "beep" : "success");
	};
	const handleAddNewBranchProduct = async (e) => {
		e.preventDefault();
		const res = await addBranchProduct({
			branchKey,
			name: newProdName,
			stock: Number(newProdStock) || 0,
			deviceId: deviceInfo.deviceId,
			deviceName: deviceInfo.deviceName
		});
		if (!res.success) {
			showToast(res.error || "أدخل اسم المنتوج", true);
			return;
		}
		setNewProdName("");
		setNewProdStock("20");
		setShowAddForm(false);
		if (settings.enableSoundEffects !== false) playSound("success");
		showToast(`✅ تزاد المنتوج غير في ${branchConfig.labelAr}`);
	};
	const handleSaveRtdbUrl = async (e) => {
		e.preventDefault();
		const cleaned = rtdbUrlInput.trim();
		if (!cleaned) {
			setConfiguredRtdbUrl(null);
			setRtdbUrlError(null);
			setRtdbReconnectTick((v) => v + 1);
			setShowRtdbModal(false);
			showToast("تم تفعيل الوضع المحلي الفوري بين نوافذ المتصفح");
			return;
		}
		setIsProbingRtdb(true);
		const res = await resolveAndSaveRtdbUrlFromInput(cleaned);
		setIsProbingRtdb(false);
		if (res.error) {
			setRtdbUrlError(res.error);
			return;
		}
		if (res.url) setRtdbUrlInput(res.url);
		setRtdbUrlError(null);
		setRtdbReconnectTick((v) => v + 1);
		setShowRtdbModal(false);
		showToast("✅ تم ربط Firebase Realtime Database بنجاح!");
	};
	const handleGoogleSignIn = async () => {
		try {
			if (!await signInWithGoogleForFirestore()) {
				showToast("جاري التحويل لصفحة تسجيل الدخول بـ Google...");
				return;
			}
			setRtdbReconnectTick((v) => v + 1);
			showToast("✅ تم تسجيل الدخول بنجاح! جاري مزامنة الفروع...");
		} catch {
			showToast("تعذر إتمام تسجيل الدخول بـ Google", true);
		}
	};
	const orderedProducts = (0, import_react.useMemo)(() => {
		return Object.values(snapshot.products).sort((a, b) => a.name.localeCompare(b.name, "ar"));
	}, [snapshot.products]);
	const branchSalesOnly = (0, import_react.useMemo)(() => snapshot.sales.filter((s) => s.type === "sale"), [snapshot.sales]);
	const totalUnitsLeft = (0, import_react.useMemo)(() => orderedProducts.reduce((sum, p) => sum + (Number(p.stock) || 0), 0), [orderedProducts]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		dir: "rtl",
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-100 dark:bg-slate-950 p-3 sm:p-5 space-y-4 pb-24 lg:pb-6",
		children: [
			toastMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: `fixed top-16 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl shadow-2xl text-sm font-black flex items-center gap-2 animate-in fade-in slide-in-from-top-2 ${toastMsg.isError ? "bg-rose-600 text-white" : "bg-slate-900 dark:bg-emerald-700 text-white"}`,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: toastMsg.text })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col lg:flex-row lg:items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start sm:items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "w-6 h-6" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
							className: "text-xl sm:text-2xl font-black text-slate-900 dark:text-white",
							children: ["مخزون ", branchConfig.labelAr]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 mt-0.5",
							children: "مخزون ومبيعات مستقلة 100% · البيع هنا ما كينقصش من الفروع الآخرين"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowRtdbModal(true),
							className: `min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-black flex items-center gap-2 transition-colors ${syncState.rtdbConnected ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300" : "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300"}`,
							children: [syncState.rtdbConnected ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wifi, { className: "w-4 h-4 text-emerald-600 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Database, { className: "w-4 h-4 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: syncState.rtdbConnected ? "متصل بالمزامنة الفورية ✅" : isProbingRtdb ? "جاري الاتصال..." : "إعداد المزامنة السحابية" })]
						})
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 xl:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs font-black text-slate-500 dark:text-slate-400",
							children: "الفروع (3):"
						}), ORDERED_BRANCH_KEYS.map((key) => {
							const cfg = BRANCH_CONFIGS[key];
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => handleSwitchBranch(key),
								className: `min-h-[44px] px-4 py-2 rounded-xl text-sm font-black transition-all border ${key === branchKey ? "bg-emerald-600 border-emerald-600 text-white shadow-sm" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400"}`,
								children: cfg.labelAr
							}, key);
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700/80",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 flex-wrap",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "w-4 h-4 text-emerald-600 shrink-0" }), isEditingDeviceName ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: handleSaveDeviceName,
								className: "flex items-center gap-1.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: deviceNameDraft,
										onChange: (e) => setDeviceNameDraft(e.target.value),
										className: "px-2.5 py-1 rounded-lg border border-emerald-500 bg-white dark:bg-slate-900 text-xs font-black text-slate-900 dark:text-white",
										autoFocus: true
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "submit",
										className: "p-1.5 rounded-lg bg-emerald-600 text-white",
										title: "حفظ",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setIsEditingDeviceName(false),
										className: "p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold text-slate-500 dark:text-slate-400",
										children: "اسم الجهاز:"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm font-black",
										children: deviceInfo.deviceName
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => {
											setDeviceNameDraft(deviceInfo.deviceName);
											setIsEditingDeviceName(true);
										},
										className: "p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500",
										title: "تغيير اسم الجهاز",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" })
									})
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-1.5",
							children: branchConfig.devices.map((dev) => {
								const active = dev.id === deviceInfo.deviceId;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => handleSwitchDeviceSlot(dev.id),
									className: `min-h-[36px] px-3 py-1 rounded-xl text-xs font-black transition-colors ${active ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900" : "bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500"}`,
									children: ["جهاز ", dev.slotIndex]
								}, dev.id);
							})
						})]
					})]
				})]
			}),
			syncState.mode === "rtdb" && !syncState.rtdbConnected && syncState.error && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "bg-amber-50 dark:bg-amber-950/50 border-2 border-amber-300 dark:border-amber-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start gap-2.5 text-amber-950 dark:text-amber-100",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5 text-amber-600 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-xs sm:text-sm space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "font-black",
							children: [
								"قاعدة البيانات ",
								activeFirebaseConfig.projectId,
								"-default-rtdb موجودة لكن صلاحيات القراءة/الكتابة مقفولة حالياً"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-amber-800 dark:text-amber-300 font-bold",
							children: !authUser ? "سجّل الدخول بحساب Google أو فعّل قواعد branches في Firebase Realtime Database Rules." : "المستخدم مسجل، افتح تبويب Rules في Realtime Database وسمح بالوصول لمسار branches."
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2 shrink-0",
					children: [!authUser && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => void handleGoogleSignIn(),
						className: "min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black",
						children: "تسجيل الدخول بـ Google"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setShowRtdbModal(true),
						className: "min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black",
						children: "عرض قواعد Realtime DB"
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-bold text-slate-500 dark:text-slate-400",
							children: "الفرع النشط"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5",
							children: branchConfig.labelAr
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-bold text-slate-500 dark:text-slate-400",
							children: "مجموع المخزون هنا"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums",
							children: [totalUnitsLeft, " حبة"]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs font-bold text-slate-500 dark:text-slate-400",
							children: ["مبيعات ", branchConfig.shortAr]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xl font-black text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums",
							children: [branchSalesOnly.length, " عملية"]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-xs font-bold text-slate-500 dark:text-slate-400",
							children: "أجهزة هذا الفرع"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-sm font-black text-slate-900 dark:text-white mt-0.5",
							children: "2 أجهزة مستقلة"
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowAddForm((prev) => !prev),
							className: "min-h-[42px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "سلعة جديدة" })]
						})]
					})
				]
			}),
			showAddForm && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: handleAddNewBranchProduct,
				className: "bg-white dark:bg-slate-900 rounded-2xl border-2 border-emerald-500 p-4 flex flex-col sm:flex-row items-end gap-3 shadow-sm",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex-1 w-full",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-black text-slate-700 dark:text-slate-300 mb-1",
							children: [
								"سميت المنتوج (غير في ",
								branchConfig.labelAr,
								")"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: newProdName,
							onChange: (e) => setNewProdName(e.target.value),
							placeholder: "مثال: أتاي، زيت لوسيور، كسكس...",
							className: "w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "w-full sm:w-36",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-black text-slate-700 dark:text-slate-300 mb-1",
							children: "الكمية الأولية"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							min: "0",
							value: newProdStock,
							onChange: (e) => setNewProdStock(e.target.value),
							className: "w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-black text-slate-900 dark:text-white"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 w-full sm:w-auto",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							className: "flex-1 sm:flex-initial min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black",
							children: ["حفظ في ", branchConfig.shortAr]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setShowAddForm(false),
							className: "min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold",
							children: "إلغاء"
						})]
					})
				]
			}),
			orderedProducts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-base font-black text-slate-800 dark:text-slate-100",
						children: [
							"لا توجد سلع مسجلة في ",
							branchConfig.labelAr,
							" حالياً"
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-bold text-slate-500 dark:text-slate-400",
						children: "أضف أول سلعة لهذا الفرع لبدء تتبع المخزون والمبيعات بين الأجهزة."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setShowAddForm(true),
						className: "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "إضافة سلعة جديدة" })]
					})
				]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4",
				children: orderedProducts.map((prod) => {
					const isOut = prod.stock <= 0;
					const isLow = prod.stock > 0 && prod.stock <= 10;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `bg-white dark:bg-slate-900 rounded-3xl border-2 p-5 shadow-xs flex flex-col justify-between gap-4 transition-all ${isOut ? "border-rose-500 ring-2 ring-rose-500/20" : isLow ? "border-amber-400" : "border-slate-200 dark:border-slate-800"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-snug",
									children: prod.name
								}), prod.updatedByDevice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[11px] font-bold text-slate-400 mt-1",
									children: ["آخر تعديل: ", prod.updatedByDevice]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `px-2.5 py-1 rounded-xl text-xs font-black shrink-0 ${isOut ? "bg-rose-600 text-white" : isLow ? "bg-amber-500 text-slate-950" : "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"}`,
									children: isOut ? "نفذ ❌" : isLow ? "قريب يسالي" : "متوفر ✅"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 text-center",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-xs font-extrabold text-slate-500 dark:text-slate-400",
									children: ["المخزون في ", branchConfig.labelAr]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `text-5xl font-black tabular-nums mt-1 ${isOut ? "text-rose-600 dark:text-rose-400" : isLow ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`,
									children: prod.stock
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void handleAdjustStock(prod, -1),
									className: `min-h-[64px] rounded-2xl font-black text-lg sm:text-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 ${isOut ? "bg-rose-200 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 cursor-not-allowed" : "bg-rose-600 hover:bg-rose-700 text-white"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-6 h-6 stroke-[3]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "بيع -1" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void handleAdjustStock(prod, 1),
									className: "min-h-[64px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-lg sm:text-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-95",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-6 h-6 stroke-[3]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "زيد +1" })]
								})]
							})
						]
					}, prod.id);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 lg:grid-cols-3 gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"أجهزة ",
									branchConfig.labelAr,
									" (2)"
								] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-bold text-slate-400",
								children: "من أصل 6 أجهزة"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-2.5",
							children: branchConfig.devices.map((slot) => {
								const status = snapshot.devices[slot.id];
								const isMe = slot.id === deviceInfo.deviceId;
								const isRecentlyActive = status && status.lastSeen > 0 && Date.now() - status.lastSeen < 3e5;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${isMe ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700" : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-black text-sm text-slate-900 dark:text-white flex items-center gap-2",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-2.5 h-2.5 rounded-full shrink-0 ${isMe || isRecentlyActive ? "bg-emerald-500 animate-pulse" : "bg-slate-300 dark:bg-slate-600"}` }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "truncate",
													children: isMe ? deviceInfo.deviceName : status?.deviceName || slot.defaultName
												}),
												isMe && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black",
													children: "هذا الجهاز"
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs text-slate-500 dark:text-slate-400 mt-1 truncate",
											children: status?.lastAction || "جاهز للبيع والمزامنة"
										})]
									}), !isMe && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleSwitchDeviceSlot(slot.id),
										className: "px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 hover:border-emerald-500 shrink-0",
										children: "استعمال"
									})]
								}, slot.id);
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "pt-2 border-t border-slate-100 dark:border-slate-800",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									setResetPinInput("");
									setResetPinError(null);
									setResetModalStep("pin");
								},
								className: "w-full min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-300 text-slate-700 dark:text-slate-200 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"🔒 إرجاع مخزون ",
									branchConfig.shortAr,
									" للأصل (94/50/80/30)"
								] })]
							})
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/40",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-sm sm:text-base font-black text-slate-900 dark:text-white",
								children: [
									"سجل مبيعات ",
									branchConfig.labelAr,
									" بوحدو (",
									snapshot.sales.length,
									")"
								]
							})]
						}), snapshot.sales.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void clearBranchSalesLog(branchKey),
							className: "px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["مسح سجل ", branchConfig.shortAr] })]
						})]
					}), snapshot.sales.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-10 text-center text-slate-400 flex flex-col items-center justify-center gap-2 flex-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-9 h-9 text-emerald-500 opacity-75" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-sm font-bold",
							children: [
								"باقي ما كاين حتى عملية في ",
								branchConfig.labelAr,
								" — جرب تضغط على \"بيع -1\" أو \"زيد +1\""
							]
						})]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto",
						children: snapshot.sales.map((entry) => {
							const isSale = entry.type === "sale";
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `px-2.5 py-1 rounded-xl text-xs font-black shrink-0 ${isSale ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"}`,
										children: isSale ? "بيع -1" : "زيد +1"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-black text-sm text-slate-900 dark:text-white truncate",
											children: entry.productName
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["📱 ", entry.deviceName] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["المتبقي: ", entry.stockAfter] })
											]
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-mono font-bold text-slate-400 tabular-nums shrink-0",
									children: new Date(entry.timestamp).toLocaleTimeString("ar-MA", {
										hour: "2-digit",
										minute: "2-digit",
										second: "2-digit"
									})
								})]
							}, entry.id);
						})
					})]
				})]
			}),
			showRtdbModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4",
				onClick: () => setShowRtdbModal(false),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSaveRtdbUrl,
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Database, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-base font-black text-slate-900 dark:text-white",
									children: "ربط Firebase Realtime Database"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-slate-400",
									children: "مزامنة فورية بين 6 أجهزة في 3 فروع عبر المسارات المستقلة"
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowRtdbModal(false),
								className: "p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300",
							children: "مزامنة فورية ومستقلة بين أجهزة كل فرع (فرع صفرو، فرع 2، فرع 3)."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-black text-slate-700 dark:text-slate-300 mb-1.5",
								children: "رابط Firebase Realtime Database (Database URL):"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "url",
								value: rtdbUrlInput,
								onChange: (e) => {
									setRtdbUrlInput(e.target.value);
									if (rtdbUrlError) setRtdbUrlError(null);
								},
								placeholder: `https://${activeFirebaseConfig.projectId}-default-rtdb.firebaseio.com`,
								className: "w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white dir-ltr text-left"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-2 flex flex-wrap gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										setRtdbUrlInput(`https://${activeFirebaseConfig.projectId}-default-rtdb.firebaseio.com`);
										setRtdbUrlError(null);
									},
									className: "px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-700 dark:text-slate-300 dir-ltr",
									children: [
										"US: ",
										activeFirebaseConfig.projectId,
										"-default-rtdb.firebaseio.com"
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										setRtdbUrlInput(`https://${activeFirebaseConfig.projectId}-default-rtdb.europe-west1.firebasedatabase.app`);
										setRtdbUrlError(null);
									},
									className: "px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-700 dark:text-slate-300 dir-ltr",
									children: [
										"EU: ",
										activeFirebaseConfig.projectId,
										"-default-rtdb.europe-west1.firebasedatabase.app"
									]
								})]
							}),
							rtdbUrlError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-1.5 text-xs font-bold text-rose-600 flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: rtdbUrlError })]
							}),
							syncState.error && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(WifiOff, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: syncState.error })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] font-bold text-slate-700 dark:text-slate-300",
										children: "في Firebase Console ← Realtime Database ← Rules أضف:"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
										className: "p-2.5 rounded-lg bg-slate-900 text-emerald-300 text-[10px] font-mono overflow-x-auto dir-ltr text-left",
										children: `{
  "rules": {
    "branches": {
      ".read": "auth != null",
      ".write": "auth != null"
    }
  }
}`
									}),
									!authUser && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void handleGoogleSignIn(),
										className: "w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black",
										children: "تسجيل الدخول بحساب Google لتفعيل المزامنة"
									})
								]
							})
						] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-end gap-2 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowRtdbModal(false),
								className: "px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300",
								children: "إغلاق"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black",
								children: "حفظ وتفعيل المزامنة"
							})]
						})
					]
				})
			}),
			resetModalStep !== "closed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4",
				dir: "rtl",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800/70 rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-4",
					children: resetModalStep === "pin" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: (e) => {
							e.preventDefault();
							if (verifyMahalPin(resetPinInput.trim())) {
								playSound("beep");
								setResetPinError(null);
								setResetModalStep("confirm");
							} else {
								playSound("error");
								setResetPinError("الكود غالط ❌");
							}
						},
						className: "space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-6 h-6" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
										className: "text-base font-black text-slate-900 dark:text-white",
										children: "هاد الزر مقفول 🔒"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-xs text-slate-500 dark:text-slate-400 mt-1",
										children: [
											"دخل الكود باش ترجع مخزون ",
											branchConfig.labelAr,
											" للأصل:"
										]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "password",
								inputMode: "numeric",
								maxLength: 6,
								value: resetPinInput,
								onChange: (e) => {
									setResetPinInput(e.target.value.replace(/\D/g, "").slice(0, 6));
									if (resetPinError) setResetPinError(null);
								},
								placeholder: "••••",
								autoFocus: true,
								className: "w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center font-mono text-lg font-black tracking-widest text-slate-900 dark:text-white focus:border-amber-500 focus:outline-hidden"
							}),
							resetPinError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-black text-rose-700 dark:text-rose-300 text-center",
								children: resetPinError
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-end gap-2 pt-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setResetModalStep("closed");
										setResetPinInput("");
										setResetPinError(null);
									},
									className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold",
									children: "إلغاء"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									className: "px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "تأكيد الكود" })]
								})]
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-6 h-6" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
									className: "text-base font-black text-rose-700 dark:text-rose-300",
									children: "تأكيد تفريغ مخزون الفرع"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs font-bold text-slate-600 dark:text-slate-300 mt-1 leading-relaxed",
									children: [
										"متأكد بغيتي تفرّغ سلع مخزون ",
										branchConfig.labelAr,
										" بالكامل؟ هادشي ما كيرجعش!"
									]
								})]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-end gap-2 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setResetModalStep("closed");
									setResetPinInput("");
									setResetPinError(null);
								},
								className: "px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold",
								children: "إلغاء"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									resetBranchToDefaults(branchKey);
									setResetModalStep("closed");
									setResetPinInput("");
									setResetPinError(null);
									showToast(`تم تفريغ مخزون ${branchConfig.labelAr} ✅`);
								},
								className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "نعم، فرّغ المخزون" })]
							})]
						})]
					})
				})
			})
		]
	});
};
export { BranchInventoryView };
