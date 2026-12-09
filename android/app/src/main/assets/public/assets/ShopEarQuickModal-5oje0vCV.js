import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Nt as getLocalTodayYMD, n as usePos, xt as sanitizeDecimalInput, yt as parseMoroccanNumber } from "./PosContext-Bp79RfsZ.js";
import { c as safeParseJsonResponse } from "./index-CvydgY-j.js";
import { Fn as ClipboardList, Ft as LoaderCircle, G as Search, Hn as CircleCheck, Sn as Ear, Tt as MicOff, at as Plus, ct as Phone, p as User, r as X, wt as Mic } from "./vendor-ui-cArkjv07.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/shopEar/ShopEarQuickModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var cleanSpokenProductName = (raw) => raw.trim().replace(/^(سول\s+على|سولت\s+على|بغى|بغات|بغاو|باغي|كاين|واش\s+كاين|عطيني|عندك|خصنا|ما\s+كاينش|ما\s+لقيناش)\s+/i, "").trim();
var ShopEarQuickModal = () => {
	const { products, customers, shopEarRequests, addShopEarRequest, setCurrentTab, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [isOpen, setIsOpen] = (0, import_react.useState)(false);
	const [itemName, setItemName] = (0, import_react.useState)("");
	const [selectedProductId, setSelectedProductId] = (0, import_react.useState)(void 0);
	const [estimatedPrice, setEstimatedPrice] = (0, import_react.useState)("");
	const [customerSearch, setCustomerSearch] = (0, import_react.useState)("");
	const [selectedCustomerId, setSelectedCustomerId] = (0, import_react.useState)(void 0);
	const [customerPhone, setCustomerPhone] = (0, import_react.useState)("");
	const [inputSource, setInputSource] = (0, import_react.useState)("manual");
	const [savedNotice, setSavedNotice] = (0, import_react.useState)(null);
	const [isListening, setIsListening] = (0, import_react.useState)(false);
	const [isTranscribing, setIsTranscribing] = (0, import_react.useState)(false);
	const [voiceError, setVoiceError] = (0, import_react.useState)(null);
	const recognitionRef = (0, import_react.useRef)(null);
	const mediaRecorderRef = (0, import_react.useRef)(null);
	const chunksRef = (0, import_react.useRef)([]);
	(0, import_react.useEffect)(() => {
		const handleOpen = (ev) => {
			const detail = ev?.detail;
			if (detail?.initialQuery) setItemName(detail.initialQuery);
			setSavedNotice(null);
			setVoiceError(null);
			setIsOpen(true);
		};
		window.addEventListener("kadi:open-shop-ear-modal", handleOpen);
		return () => window.removeEventListener("kadi:open-shop-ear-modal", handleOpen);
	}, []);
	(0, import_react.useEffect)(() => {
		return () => {
			try {
				recognitionRef.current?.stop();
			} catch {}
			if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") try {
				mediaRecorderRef.current.stop();
			} catch {}
		};
	}, []);
	const todayYMD = getLocalTodayYMD();
	const todayQuickChips = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		shopEarRequests.forEach((req) => {
			if (req.dateKey !== todayYMD || req.status === "notified") return;
			const prev = map.get(req.normalizedName);
			if (prev) prev.count += 1;
			else map.set(req.normalizedName, {
				itemName: req.itemName,
				count: 1,
				productId: req.productId,
				price: req.estimatedUnitPrice
			});
		});
		return Array.from(map.values()).sort((a, b) => b.count - a.count).slice(0, 6);
	}, [shopEarRequests, todayYMD]);
	const catalogSuggestions = (0, import_react.useMemo)(() => {
		const q = itemName.trim().toLowerCase();
		if (!q) return products.filter((p) => p.stock <= p.lowStockThreshold).sort((a, b) => a.stock - b.stock).slice(0, 5);
		return products.filter((p) => p.name.toLowerCase().includes(q) || p.nameEn && p.nameEn.toLowerCase().includes(q) || p.barcode && p.barcode.toLowerCase().includes(q)).sort((a, b) => a.stock - b.stock).slice(0, 6);
	}, [products, itemName]);
	const customerSuggestions = (0, import_react.useMemo)(() => {
		const q = customerSearch.trim().toLowerCase();
		if (!q) return [];
		return customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone && c.phone.toLowerCase().includes(q)).slice(0, 4);
	}, [customers, customerSearch]);
	const stopVoiceCapture = () => {
		if (recognitionRef.current) {
			try {
				recognitionRef.current.stop();
			} catch {}
			recognitionRef.current = null;
		}
		if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") try {
			mediaRecorderRef.current.stop();
		} catch {}
		setIsListening(false);
	};
	const startFallbackRecorder = async () => {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			const recorder = new MediaRecorder(stream);
			chunksRef.current = [];
			recorder.ondataavailable = (e) => {
				if (e.data.size > 0) chunksRef.current.push(e.data);
			};
			recorder.onstop = async () => {
				stream.getTracks().forEach((t) => t.stop());
				setIsListening(false);
				const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
				if (blob.size < 200) return;
				setIsTranscribing(true);
				try {
					const reader = new FileReader();
					const base64 = await new Promise((resolve, reject) => {
						reader.onloadend = () => {
							resolve(String(reader.result || "").split(",")[1] || "");
						};
						reader.onerror = reject;
						reader.readAsDataURL(blob);
					});
					const res = await fetch("/api/ai/transcribe", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							audioBase64: base64,
							mimeType: blob.type || "audio/webm"
						})
					});
					const transcribedText = (await safeParseJsonResponse(res)).data?.text;
					if (transcribedText) {
						setItemName(cleanSpokenProductName(transcribedText));
						setInputSource("voice");
						setSelectedProductId(void 0);
					} else setVoiceError(isAr ? "ما قدرناش نفهمو الصوت، عاود تكلم ولا كتب السمية." : "Could not transcribe audio.");
				} catch {
					setVoiceError(isAr ? "تعذر تحويل الصوت، جرب الكتابة." : "Audio transcription failed.");
				} finally {
					setIsTranscribing(false);
				}
			};
			mediaRecorderRef.current = recorder;
			recorder.start();
			setIsListening(true);
		} catch {
			setVoiceError(isAr ? "المرجو السماح للميكروفون أو كتابة اسم السلعة." : "Microphone permission required.");
		}
	};
	const handleToggleVoice = () => {
		setVoiceError(null);
		if (isListening) {
			stopVoiceCapture();
			return;
		}
		const win = window;
		const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
		if (SpeechRec) try {
			const rec = new SpeechRec();
			rec.lang = isAr ? "ar-MA" : "fr-FR";
			rec.continuous = false;
			rec.interimResults = true;
			rec.onresult = (event) => {
				const transcript = Array.from(event.results).map((r) => r[0]?.transcript || "").join(" ").trim();
				if (transcript) {
					setItemName(cleanSpokenProductName(transcript));
					setInputSource("voice");
					setSelectedProductId(void 0);
				}
			};
			rec.onerror = () => {
				setIsListening(false);
				recognitionRef.current = null;
				startFallbackRecorder();
			};
			rec.onend = () => {
				setIsListening(false);
				recognitionRef.current = null;
			};
			recognitionRef.current = rec;
			setIsListening(true);
			rec.start();
			return;
		} catch {}
		startFallbackRecorder();
	};
	const handleSelectCatalogProduct = (p) => {
		setItemName(p.name);
		setSelectedProductId(p.id);
		setEstimatedPrice(p.price > 0 ? String(p.price) : "");
		setInputSource("catalog");
	};
	const handleSubmit = (e) => {
		e.preventDefault();
		const clean = itemName.trim();
		if (!clean) return;
		const priceNum = parseMoroccanNumber(estimatedPrice);
		addShopEarRequest({
			itemName: clean,
			productId: selectedProductId,
			estimatedUnitPrice: priceNum > 0 ? priceNum : void 0,
			customerId: selectedCustomerId,
			customerName: customerSearch.trim() || void 0,
			customerPhone: customerPhone.trim() || void 0,
			inputSource
		});
		const todaySameCount = shopEarRequests.filter((r) => r.dateKey === todayYMD && r.itemName.trim().toLowerCase() === clean.toLowerCase()).length + 1;
		setSavedNotice(isAr ? `تسجلات "${clean}" — سول عليها ${todaySameCount} ديال الناس اليوم` : `Logged "${clean}" (${todaySameCount}x today)`);
		setItemName("");
		setSelectedProductId(void 0);
		setEstimatedPrice("");
		setCustomerSearch("");
		setSelectedCustomerId(void 0);
		setCustomerPhone("");
		setInputSource("manual");
	};
	const handleQuickBump = (chip) => {
		addShopEarRequest({
			itemName: chip.itemName,
			productId: chip.productId,
			estimatedUnitPrice: chip.price,
			inputSource: "manual"
		});
		const todaySameCount = shopEarRequests.filter((r) => r.dateKey === todayYMD && r.itemName.trim().toLowerCase() === chip.itemName.trim().toLowerCase()).length + 1;
		setSavedNotice(isAr ? `+1 على "${chip.itemName}" — سول عليها ${todaySameCount} ديال الناس اليوم` : `+1 for "${chip.itemName}" (${todaySameCount}x today)`);
	};
	if (!isOpen) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ear, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-sm sm:text-base font-black text-slate-900 dark:text-white",
						children: isAr ? "ودن الحانوت — السلعة المطلوبة" : "Shop Ear — Requested Item"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-500 dark:text-slate-400",
						children: isAr ? "سول زبون على سلعة ما كايناش؟ سجلها بالكتابة ولا بالصوت في ثانية." : "Log out-of-stock or requested items by typing or voice."
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => {
						stopVoiceCapture();
						setIsOpen(false);
					},
					className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: handleSubmit,
				className: "p-4 space-y-4 overflow-y-auto",
				children: [
					savedNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savedNotice })]
					}),
					todayQuickChips.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5",
						children: isAr ? "سولو عليها اليوم (اضغط +1 للتكرار السريع):" : "Asked today (tap +1):"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap gap-1.5",
						children: todayQuickChips.map((chip) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => handleQuickBump(chip),
							className: "px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-1.5 transition-colors",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3 h-3" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: chip.itemName }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 text-[10px] font-black font-mono tabular-nums",
									children: chip.count
								})
							]
						}, chip.itemName))
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5",
							children: isAr ? "شنو السلعة اللي سول عليها الزبون؟" : "Which item did the customer ask for?"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: itemName,
									onChange: (e) => {
										setItemName(e.target.value);
										setSelectedProductId(void 0);
										setInputSource("manual");
									},
									placeholder: isAr ? "مثال: حليب نيدو كبير..." : "e.g., Nido Milk Large...",
									autoFocus: true,
									required: true,
									className: "w-full ps-9 pe-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleToggleVoice,
								disabled: isTranscribing,
								className: `px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shrink-0 transition-colors ${isListening ? "bg-rose-600 text-white" : "bg-amber-500 hover:bg-amber-600 text-slate-950"}`,
								title: isAr ? "سجل اسم السلعة بالصوت" : "Record item name by voice",
								children: [isTranscribing ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : isListening ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MicOff, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isTranscribing ? isAr ? "جاري الفهم..." : "Wait..." : isListening ? isAr ? "وقف" : "Stop" : isAr ? "بالصوت" : "Voice" })]
							})]
						}),
						voiceError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-rose-600 dark:text-rose-400 mt-1",
							children: voiceError
						}),
						catalogSuggestions.length > 0 && !selectedProductId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "mt-2 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-36 overflow-y-auto",
							children: catalogSuggestions.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => handleSelectCatalogProduct(p),
								className: "w-full px-3 py-1.5 text-start flex items-center justify-between gap-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-bold text-slate-800 dark:text-slate-200 truncate",
									children: p.name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: `text-[10px] font-mono tabular-nums shrink-0 ${p.stock <= 0 ? "text-rose-600 dark:text-rose-400 font-black" : "text-slate-500 dark:text-slate-400"}`,
									children: [
										p.stock <= 0 ? isAr ? "سالا (0)" : "Out (0)" : `${isAr ? "الباقي" : "Stock"}: ${p.stock}`,
										" ",
										"· ",
										p.price.toFixed(0),
										" ",
										currencySymbol
									]
								})]
							}, p.id))
						})
					] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "اسم الزبون (اختياري — باش تصيفط ليه مني تجي)" : "Customer Name (optional)"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: customerSearch,
										onChange: (e) => {
											setCustomerSearch(e.target.value);
											setSelectedCustomerId(void 0);
										},
										placeholder: isAr ? "مثال: سي محمد / فاطمة..." : "Customer name...",
										className: "w-full ps-8 pe-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
									})]
								}),
								customerSuggestions.length > 0 && !selectedCustomerId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "absolute left-0 right-0 z-10 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg divide-y divide-slate-100 dark:divide-slate-800",
									children: customerSuggestions.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											setSelectedCustomerId(c.id);
											setCustomerSearch(c.name);
											if (c.phone) setCustomerPhone(c.phone);
										},
										className: "w-full px-3 py-1.5 text-start text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold text-slate-900 dark:text-white",
											children: c.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] font-mono text-slate-400",
											children: c.phone
										})]
									}, c.id))
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
							children: isAr ? "رقم واتساب ديالو (اختياري)" : "WhatsApp Phone (optional)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "tel",
								value: customerPhone,
								onChange: (e) => setCustomerPhone(e.target.value),
								placeholder: "06XXXXXXXX",
								className: "w-full ps-8 pe-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-amber-500"
							})]
						})] })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
						children: isAr ? `ثمن البيع التقريبي (${currencySymbol}) — اختياري لحساب الفلوس اللي ضاعت` : `Estimated Price (${currencySymbol}) - optional`
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "text",
						inputMode: "decimal",
						value: estimatedPrice,
						onChange: (e) => setEstimatedPrice(sanitizeDecimalInput(e.target.value)),
						placeholder: isAr ? "مثال: 65" : "0",
						className: "w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-amber-500"
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2 pt-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								stopVoiceCapture();
								setIsOpen(false);
								setCurrentTab("shop_ear");
							},
							className: "px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardList, { className: "w-3.5 h-3.5 text-amber-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ورقة الجملة والملخص" : "Wholesale Sheet" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							disabled: !itemName.trim(),
							className: "px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-1.5 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ear, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سجل في ودن الحانوت" : "Save Request" })]
						})]
					})
				]
			})]
		})
	});
};
export { ShopEarQuickModal };
