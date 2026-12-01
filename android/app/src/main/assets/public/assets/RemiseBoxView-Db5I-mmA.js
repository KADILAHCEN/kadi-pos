import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { On as playSound, _t as saveRemiseBoxData, dt as MANUAL_REMISE_TYPES, ft as createEmptyWallet, gt as roundMoney, ht as loadRemiseBoxData, lt as usePos, mt as getWalletStarCount, pt as getWalletAvailableBalance, ut as require_jsx_runtime } from "./index-Cg8ur98g.js";
import { r as isRemiseBlacklistedName, s as runRemiseInvoiceOcr } from "./offlineInvoiceOcr-B64fFTsm.js";
import { $t as HandCoins, C as Trash2, Ft as LoaderCircle, G as Search, St as Minus, Un as CircleCheck, Yt as History, Zn as Camera, at as Plus, b as TriangleAlert, c as Wallet, jn as Coins, k as Star, pn as FilePlus2, r as X, rr as Building2, vn as Eye, w as Target, x as TrendingUp, yn as EyeOff } from "./vendor-ui-BbcAwi9B.js";
// src/components/remise/RemiseBoxView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var OTHER_COMPANY_VALUE = "شركة أخرى";
var OTHER_PRODUCT_VALUE = "سلعة أخرى - كتبها هنا";
var FIXED_VENDORS_MAP = {
	IDEAL: {
		name: "OUALI ALAMI AHMED",
		code: "E16"
	},
	"LES DOMAINES": {
		name: "فندور LES DOMAINES",
		code: "-"
	},
	OMAR: {
		name: "فندور OMAR",
		code: "-"
	}
};
var CORE_REMISE_PRODUCTS = [
	"LEVURE IDEAL 100 SAC",
	"LEVURE IDEAL 50 SAC",
	"CACAO SPECIAL",
	"SUCRE VANILLINE",
	"ETUI SUCRE",
	"SUCRE MORCEAUX",
	"FARINE",
	"HUILE"
];
var createLineFromPreset = (selectedOption = CORE_REMISE_PRODUCTS[0], qty = "1", brut = "", net = "", customName = "") => ({
	id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
	selectedOption,
	customName,
	qty,
	brut,
	net
});
var createInitialExampleLines = () => [
	createLineFromPreset("LEVURE IDEAL 100 SAC", "7", "273", "252.01"),
	createLineFromPreset("CACAO SPECIAL", "15", "118.5", "118.5"),
	createLineFromPreset("SUCRE VANILLINE", "1", "39", "36"),
	createLineFromPreset("ETUI SUCRE", "15", "105", "105")
];
var getLineProductName = (line) => line.selectedOption === OTHER_PRODUCT_VALUE ? line.customName.trim() : line.selectedOption.trim();
var containsVendorOrTotalLeak = (productName, currentVendor) => {
	const upper = productName.toUpperCase().trim();
	if (!upper) return false;
	if (isRemiseBlacklistedName(upper)) return true;
	if (upper.includes("OUALI") || upper.includes("ALAMI")) return true;
	return currentVendor.toUpperCase().split(/\s+/).map((t) => t.trim()).filter((t) => t.length >= 3 && t !== "فندور").some((tok) => upper.includes(tok));
};
var fmtMoney = (n) => Number(n || 0).toLocaleString("en-US", {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2
});
var fmtDateMA = (iso) => {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
	try {
		return d.toLocaleDateString("ar-MA", {
			year: "numeric",
			month: "2-digit",
			day: "2-digit"
		});
	} catch {
		return iso.slice(0, 10);
	}
};
var RemiseBoxView = () => {
	const { customers, addCustomer, updateCustomer, suppliers, supplierInvoices, products, categories, adjustStock, addProduct, currencySymbol, settings, language } = usePos();
	const isAr = language === "ar";
	const pointValue = Math.max(0, Number(settings.loyaltyPointValue ?? 1));
	const [data, setData] = (0, import_react.useState)(() => loadRemiseBoxData());
	const [actionMode, setActionMode] = (0, import_react.useState)("invoice");
	const fileInputRef = (0, import_react.useRef)(null);
	const [previewUrl, setPreviewUrl] = (0, import_react.useState)(null);
	const [isScanningOcr, setIsScanningOcr] = (0, import_react.useState)(false);
	const [ocrProgress, setOcrProgress] = (0, import_react.useState)(0);
	const [ocrStatusMsg, setOcrStatusMsg] = (0, import_react.useState)("");
	const [ocrRawText, setOcrRawText] = (0, import_react.useState)("");
	const [showOcrText, setShowOcrText] = (0, import_react.useState)(false);
	const [autoCountNote, setAutoCountNote] = (0, import_react.useState)("");
	const [companyChoice, setCompanyChoice] = (0, import_react.useState)("IDEAL");
	const [companyOtherInput, setCompanyOtherInput] = (0, import_react.useState)("");
	const [vendorInput, setVendorInput] = (0, import_react.useState)(FIXED_VENDORS_MAP.IDEAL.name);
	const [vendorCodeInput, setVendorCodeInput] = (0, import_react.useState)(FIXED_VENDORS_MAP.IDEAL.code);
	const [invNumInput, setInvNumInput] = (0, import_react.useState)("");
	const [invoiceLines, setInvoiceLines] = (0, import_react.useState)(() => createInitialExampleLines());
	const [paidOverrideInput, setPaidOverrideInput] = (0, import_react.useState)("");
	const [invoiceFeedback, setInvoiceFeedback] = (0, import_react.useState)(null);
	const [manualCompany, setManualCompany] = (0, import_react.useState)("");
	const [manualNewCompany, setManualNewCompany] = (0, import_react.useState)("");
	const [manualAmount, setManualAmount] = (0, import_react.useState)("");
	const [manualType, setManualType] = (0, import_react.useState)(MANUAL_REMISE_TYPES[0]);
	const [manualNote, setManualNote] = (0, import_react.useState)("");
	const [manualFeedback, setManualFeedback] = (0, import_react.useState)(null);
	const [investCompany, setInvestCompany] = (0, import_react.useState)("");
	const [investAmount, setInvestAmount] = (0, import_react.useState)("");
	const [investChoice, setInvestChoice] = (0, import_react.useState)("offer");
	const [soldQtyInput, setSoldQtyInput] = (0, import_react.useState)("");
	const [sellPriceInput, setSellPriceInput] = (0, import_react.useState)("");
	const [buyProductNote, setBuyProductNote] = (0, import_react.useState)("");
	const [buyQtyInput, setBuyQtyInput] = (0, import_react.useState)("1");
	const [buySellPriceInput, setBuySellPriceInput] = (0, import_react.useState)("");
	const [linkBuyToInventory, setLinkBuyToInventory] = (0, import_react.useState)(true);
	const [saveGoalInput, setSaveGoalInput] = (0, import_react.useState)("");
	const [investFeedback, setInvestFeedback] = (0, import_react.useState)(null);
	const [editingGoalCompany, setEditingGoalCompany] = (0, import_react.useState)(null);
	const [editingGoalValue, setEditingGoalValue] = (0, import_react.useState)("");
	const [historySearch, setHistorySearch] = (0, import_react.useState)("");
	const [historyCompanyFilter, setHistoryCompanyFilter] = (0, import_react.useState)("all");
	const [historyTypeFilter, setHistoryTypeFilter] = (0, import_react.useState)("all");
	const [confirmDeleteHistoryId, setConfirmDeleteHistoryId] = (0, import_react.useState)(null);
	const [confirmClearAll, setConfirmClearAll] = (0, import_react.useState)(false);
	const [custNameInput, setCustNameInput] = (0, import_react.useState)("");
	const [custPhoneInput, setCustPhoneInput] = (0, import_react.useState)("");
	const [custPointsInput, setCustPointsInput] = (0, import_react.useState)("1");
	const [custSearch, setCustSearch] = (0, import_react.useState)("");
	const [pointsFeedback, setPointsFeedback] = (0, import_react.useState)(null);
	const skipLocalSyncDispatchRef = (0, import_react.useRef)(false);
	(0, import_react.useEffect)(() => {
		saveRemiseBoxData(data);
		if (skipLocalSyncDispatchRef.current) {
			skipLocalSyncDispatchRef.current = false;
			return;
		}
		window.dispatchEvent(new CustomEvent("kadi:remise-box-local-change"));
	}, [data]);
	(0, import_react.useEffect)(() => {
		const handleReloadFromBackup = () => {
			skipLocalSyncDispatchRef.current = true;
			setData(loadRemiseBoxData());
		};
		window.addEventListener("kadi:remise-box-updated", handleReloadFromBackup);
		return () => {
			window.removeEventListener("kadi:remise-box-updated", handleReloadFromBackup);
		};
	}, []);
	(0, import_react.useEffect)(() => {
		return () => {
			if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
		};
	}, [previewUrl]);
	const walletList = (0, import_react.useMemo)(() => Object.values(data.wallets).sort((a, b) => getWalletAvailableBalance(b) - getWalletAvailableBalance(a)), [data.wallets]);
	(0, import_react.useEffect)(() => {
		if (walletList.length === 0) return;
		if (!manualCompany || !data.wallets[manualCompany]) setManualCompany(walletList[0].company);
		if (!investCompany || !data.wallets[investCompany]) setInvestCompany(walletList[0].company);
	}, [
		walletList,
		manualCompany,
		investCompany,
		data.wallets
	]);
	const companyDropdownOptions = (0, import_react.useMemo)(() => {
		const base = [
			"IDEAL",
			"LES DOMAINES",
			"OMAR"
		];
		const extra = /* @__PURE__ */ new Set();
		walletList.forEach((w) => {
			if (!base.includes(w.company)) extra.add(w.company);
		});
		suppliers.forEach((s) => {
			const n = s.name?.trim();
			if (n && !base.includes(n)) extra.add(n);
		});
		supplierInvoices.forEach((inv) => {
			const n = inv.supplierName?.trim();
			if (n && !base.includes(n)) extra.add(n);
		});
		return [
			...base,
			...Array.from(extra).sort((a, b) => a.localeCompare(b)),
			OTHER_COMPANY_VALUE
		];
	}, [
		walletList,
		suppliers,
		supplierInvoices
	]);
	const productDropdownOptions = (0, import_react.useMemo)(() => {
		const set = new Set(CORE_REMISE_PRODUCTS);
		products.slice(0, 80).forEach((p) => {
			const n = p.name?.trim();
			if (n && !containsVendorOrTotalLeak(n, vendorInput)) set.add(n);
		});
		return [...Array.from(set), OTHER_PRODUCT_VALUE];
	}, [products, vendorInput]);
	const handleSelectCompany = (nextChoice) => {
		setCompanyChoice(nextChoice);
		if (FIXED_VENDORS_MAP[nextChoice]) {
			setVendorInput(FIXED_VENDORS_MAP[nextChoice].name);
			setVendorCodeInput(FIXED_VENDORS_MAP[nextChoice].code);
		} else if (nextChoice !== OTHER_COMPANY_VALUE && data.wallets[nextChoice]) {
			const existingVendors = Object.keys(data.wallets[nextChoice].vendors || {});
			if (existingVendors.length > 0) {
				const firstVendor = existingVendors[0];
				setVendorInput(firstVendor);
				setVendorCodeInput(data.wallets[nextChoice].vendorCodes?.[firstVendor] || "-");
			} else {
				setVendorInput(`فندور ${nextChoice}`);
				setVendorCodeInput("-");
			}
		} else if (nextChoice === OTHER_COMPANY_VALUE) {
			setVendorInput("");
			setVendorCodeInput("");
		} else {
			setVendorInput(`فندور ${nextChoice}`);
			setVendorCodeInput("-");
		}
	};
	const isFixedCompanyVendor = !!FIXED_VENDORS_MAP[companyChoice];
	const totals = (0, import_react.useMemo)(() => {
		return walletList.reduce((acc, w) => {
			const bal = getWalletAvailableBalance(w);
			acc.collected = roundMoney(acc.collected + w.collected);
			acc.used = roundMoney(acc.used + w.used);
			acc.available = roundMoney(acc.available + bal);
			acc.offersProfit = roundMoney(acc.offersProfit + w.offersProfit);
			return acc;
		}, {
			collected: 0,
			used: 0,
			available: 0,
			offersProfit: 0
		});
	}, [walletList]);
	const invoiceLineSummary = (0, import_react.useMemo)(() => {
		let totalBrut = 0;
		let totalNet = 0;
		for (const line of invoiceLines) {
			const b = parseFloat(line.brut || "0");
			const n = parseFloat(line.net || "0");
			if (Number.isFinite(b) && b > 0) totalBrut += b;
			if (Number.isFinite(n) && n > 0) totalNet += n;
		}
		totalBrut = roundMoney(totalBrut);
		totalNet = roundMoney(totalNet);
		let totalRemise = roundMoney(Math.max(0, totalBrut - totalNet));
		const paidOverride = parseFloat(paidOverrideInput || "0");
		if (Number.isFinite(paidOverride) && paidOverride > 0 && totalBrut > paidOverride) totalRemise = roundMoney(Math.max(totalRemise, totalBrut - paidOverride));
		return {
			totalBrut,
			totalNet,
			totalRemise
		};
	}, [invoiceLines, paidOverrideInput]);
	const previewOfferProfit = (0, import_react.useMemo)(() => {
		const amt = parseFloat(investAmount || "0");
		const q = parseFloat(soldQtyInput || "0");
		const sp = parseFloat(sellPriceInput || "0");
		if (!Number.isFinite(amt) || amt <= 0) return null;
		if (!Number.isFinite(q) || !Number.isFinite(sp) || q === 0 && sp === 0) return null;
		return roundMoney(q * sp - amt);
	}, [
		investAmount,
		soldQtyInput,
		sellPriceInput
	]);
	const selectedInvestWallet = investCompany ? data.wallets[investCompany] : void 0;
	const selectedInvestBalance = selectedInvestWallet ? getWalletAvailableBalance(selectedInvestWallet) : 0;
	const handleInvoicePhotoSelected = async (e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
		const nextUrl = URL.createObjectURL(file);
		setPreviewUrl(nextUrl);
		setIsScanningOcr(true);
		setOcrProgress(10);
		setOcrStatusMsg("⏳ كنقرا الفاتورة... تسنى شوية...");
		setInvoiceFeedback(null);
		try {
			const res = await runRemiseInvoiceOcr(file, (pct) => setOcrProgress(pct));
			setOcrRawText(res.rawText);
			if (res.companyHint) handleSelectCompany(res.companyHint);
			if (res.vendor && !isFixedCompanyVendor) setVendorInput(res.vendor);
			if (res.vendorCode && !isFixedCompanyVendor) setVendorCodeInput(res.vendorCode);
			if (res.invoiceNumber) setInvNumInput(res.invoiceNumber);
			const safeItems = res.items.filter((item) => !containsVendorOrTotalLeak(item.name, res.vendor || vendorInput));
			if (safeItems.length === 0) {
				setInvoiceLines([createLineFromPreset()]);
				setAutoCountNote("0 — ما لقيتش السطور تلقائياً، اختار من الليستة لتحت");
				setOcrStatusMsg("✅ ساليت القراءة، ولكن ما بانوش سطور واضحين. اختار السلعة من الليستة.");
			} else {
				setInvoiceLines(safeItems.map((item, idx) => {
					const matchedOption = productDropdownOptions.find((opt) => opt !== OTHER_PRODUCT_VALUE && opt.toUpperCase() === item.name.toUpperCase());
					return {
						id: `ocr-${Date.now()}-${idx}`,
						selectedOption: matchedOption || OTHER_PRODUCT_VALUE,
						customName: matchedOption ? "" : item.name,
						qty: String(item.qty || 1),
						brut: item.brut > 0 ? String(item.brut) : "",
						net: item.net > 0 ? String(item.net) : ""
					};
				}));
				setAutoCountNote(`${safeItems.length} سلعة — وجدت ${safeItems.length} سطر بوحدي`);
				setOcrStatusMsg("✅ ساليت القراءة! لقيت السلع وعمرتهم ليك لتحت. راجعهم وعاد حفظ.");
			}
			playSound("success");
		} catch {
			playSound("error");
			setOcrStatusMsg("❌ ما قدرتش نقرا التصويرة، صورها في الضو مزيان وعاود.");
		} finally {
			setIsScanningOcr(false);
		}
	};
	const handleUpdateLine = (id, patch) => {
		setInvoiceLines((prev) => prev.map((line) => line.id === id ? {
			...line,
			...patch
		} : line));
	};
	const handleAddBlankLine = () => {
		setInvoiceLines((prev) => [...prev, createLineFromPreset()]);
		setAutoCountNote("");
		playSound("click");
	};
	const handleResetInvoiceLines = () => {
		setInvoiceLines([createLineFromPreset()]);
		setAutoCountNote("");
		setInvoiceFeedback(null);
		playSound("click");
	};
	const handleRemoveLine = (id) => {
		setInvoiceLines((prev) => {
			const next = prev.filter((line) => line.id !== id);
			return next.length > 0 ? next : [createLineFromPreset()];
		});
		setAutoCountNote("");
		playSound("click");
	};
	const handleAddInvoice = (e) => {
		e.preventDefault();
		const company = companyChoice === OTHER_COMPANY_VALUE ? companyOtherInput.trim() : companyChoice.trim();
		const vendor = vendorInput.trim();
		const vendorCode = vendorCodeInput.trim();
		const invNum = invNumInput.trim();
		if (!company) {
			playSound("error");
			setInvoiceFeedback({
				text: "ختار أو كتب سميت الشركة أولاً (مثال: IDEAL)",
				isError: true
			});
			return;
		}
		const validProds = [];
		for (const line of invoiceLines) {
			const cleanName = getLineProductName(line);
			if (!cleanName) continue;
			if (containsVendorOrTotalLeak(cleanName, vendor)) {
				playSound("error");
				setInvoiceFeedback({
					text: `⛔ "${cleanName}" ماشي سلعة! هادي سميت فندور ولا TOTAL. حيدها أو اختار سلعة من الليستة.`,
					isError: true
				});
				return;
			}
			const q = Math.max(0, Number(line.qty || "0"));
			const b = roundMoney(parseFloat(line.brut || "0"));
			const n = roundMoney(parseFloat(line.net || "0"));
			if (n > b) {
				playSound("error");
				setInvoiceFeedback({
					text: `⛔ ${cleanName}: NET (${fmtMoney(n)}) أكبر من BRUT (${fmtMoney(b)}). راجع الأرقام.`,
					isError: true
				});
				return;
			}
			const lineRemise = roundMoney(Math.max(0, b - n));
			validProds.push({
				name: cleanName,
				qty: q || 1,
				brut: b,
				net: n,
				remise: lineRemise
			});
		}
		if (validProds.length === 0) {
			playSound("error");
			setInvoiceFeedback({
				text: "زيد سلعة وحدة على الأقل من الليستة.",
				isError: true
			});
			return;
		}
		const totalRemise = invoiceLineSummary.totalRemise;
		if (totalRemise <= 0) {
			playSound("error");
			setInvoiceFeedback({
				text: "الريميز المحسوب هو 0 درهم — تأكد أن BRUT أكبر من NET فشي سطر على الأقل.",
				isError: true
			});
			return;
		}
		const nowIso = (/* @__PURE__ */ new Date()).toISOString();
		const vendorKey = vendor ? vendorCode && vendorCode !== "-" ? `${vendor} (${vendorCode})` : vendor : "";
		setData((prev) => {
			const existing = prev.wallets[company] || createEmptyWallet(company);
			const nextVendors = { ...existing.vendors };
			const nextCodes = { ...existing.vendorCodes };
			if (vendor) {
				nextVendors[vendor] = (nextVendors[vendor] || 0) + 1;
				if (vendorCode && vendorCode !== "-") nextCodes[vendor] = vendorCode;
			}
			const updatedWallet = {
				...existing,
				collected: roundMoney(existing.collected + totalRemise),
				fromInvoice: roundMoney(existing.fromInvoice + totalRemise),
				vendors: nextVendors,
				vendorCodes: nextCodes,
				updatedAt: nowIso
			};
			const linesSumRemise = roundMoney(validProds.reduce((s, p) => s + p.remise, 0));
			const extraFromPaid = roundMoney(Math.max(0, totalRemise - linesSumRemise));
			const newEntries = validProds.map((p, idx) => ({
				id: `rem-inv-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
				date: nowIso,
				company,
				vendor: vendor || vendorKey || "-",
				vendorCode: vendorCode && vendorCode !== "-" ? vendorCode : void 0,
				invoiceNumber: invNum || void 0,
				type: "invoice",
				typeLabel: invNum ? `فاتورة ${invNum}` : "فاتورة",
				product: p.name,
				qty: p.qty,
				amount: idx === 0 && extraFromPaid > 0 ? roundMoney(p.remise + extraFromPaid) : p.remise,
				brut: p.brut > 0 ? p.brut : void 0,
				net: p.net > 0 ? p.net : void 0,
				note: `Q:${p.qty} · BRUT:${fmtMoney(p.brut)} · NET:${fmtMoney(p.net)}${idx === 0 && extraFromPaid > 0 ? ` (+${fmtMoney(extraFromPaid)} فرق الأداء)` : ""}`
			}));
			return {
				wallets: {
					...prev.wallets,
					[company]: updatedWallet
				},
				history: [...newEntries, ...prev.history]
			};
		});
		playSound("success");
		setManualCompany(company);
		setInvestCompany(company);
		setInvoiceFeedback({ text: `تسجلات! ${validProds.length} سلع، الريميز: ${fmtMoney(totalRemise)} ${currencySymbol} — الفندور: ${vendor || "-"} (ما تحسبش كسلعة)` });
		setInvNumInput("");
		setPaidOverrideInput("");
		setInvoiceLines([createLineFromPreset()]);
		setAutoCountNote("");
	};
	const handleAddManual = (e) => {
		e.preventDefault();
		const targetCompany = (manualCompany === "__new__" ? manualNewCompany : manualCompany).trim();
		const amt = roundMoney(parseFloat(manualAmount || "0"));
		if (!targetCompany || amt <= 0) {
			playSound("error");
			setManualFeedback({
				text: "ختار أو كتب سميت الشركة وكتب مبلغ صحيح أكبر من 0",
				isError: true
			});
			return;
		}
		const nowIso = (/* @__PURE__ */ new Date()).toISOString();
		setData((prev) => {
			const existing = prev.wallets[targetCompany] || createEmptyWallet(targetCompany);
			const updatedWallet = {
				...existing,
				collected: roundMoney(existing.collected + amt),
				manual: roundMoney(existing.manual + amt),
				updatedAt: nowIso
			};
			const entry = {
				id: `rem-man-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
				date: nowIso,
				company: targetCompany,
				vendor: "يدوي",
				type: "manual",
				typeLabel: `يدوي - ${manualType}`,
				product: "-",
				amount: amt,
				note: manualNote.trim() || manualType
			};
			return {
				wallets: {
					...prev.wallets,
					[targetCompany]: updatedWallet
				},
				history: [entry, ...prev.history]
			};
		});
		playSound("success");
		setManualCompany(targetCompany);
		setManualNewCompany("");
		setManualAmount("");
		setManualNote("");
		setManualFeedback({ text: `تزادت ${fmtMoney(amt)} ${currencySymbol} يدوياً في صندوق ${targetCompany}` });
	};
	const handleInvest = (e) => {
		e.preventDefault();
		const company = investCompany.trim();
		if (!company || !data.wallets[company]) {
			playSound("error");
			setInvestFeedback({
				text: "ختار الشركة أولاً",
				isError: true
			});
			return;
		}
		const wallet = data.wallets[company];
		const balance = getWalletAvailableBalance(wallet);
		const amt = roundMoney(parseFloat(investAmount || "0"));
		if (investChoice === "save") {
			const goalVal = roundMoney(parseFloat(saveGoalInput || "0"));
			if (goalVal <= 0 && amt <= 0) {
				playSound("error");
				setInvestFeedback({
					text: "كتب الهدف ديال الادخار أو المبلغ اللي باغي تجمع",
					isError: true
				});
				return;
			}
			const nowIso = (/* @__PURE__ */ new Date()).toISOString();
			setData((prev) => {
				const currentW = prev.wallets[company];
				if (!currentW) return prev;
				const updatedWallet = {
					...currentW,
					goal: goalVal > 0 ? goalVal : currentW.goal,
					updatedAt: nowIso
				};
				const entry = {
					id: `rem-sav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
					date: nowIso,
					company,
					vendor: "صندوق الريميز",
					type: "save",
					typeLabel: "ادخار وتحديد هدف",
					product: "-",
					amount: amt > 0 ? amt : balance,
					note: goalVal > 0 ? `خليتيه يتجمع · الهدف: ${fmtMoney(goalVal)} ${currencySymbol}` : "خليتيه يتجمع في الصندوق"
				};
				return {
					wallets: {
						...prev.wallets,
						[company]: updatedWallet
					},
					history: [entry, ...prev.history]
				};
			});
			playSound("success");
			setInvestFeedback({ text: goalVal > 0 ? `خليتيه يتجمع في صندوق ${company}. الهدف الجديد: ${fmtMoney(goalVal)} ${currencySymbol}` : `خليتيه يتجمع في صندوق ${company}.` });
			setSaveGoalInput("");
			return;
		}
		if (amt <= 0) {
			playSound("error");
			setInvestFeedback({
				text: "كتب المبلغ اللي بغيتي تستثمر",
				isError: true
			});
			return;
		}
		if (amt > balance) {
			playSound("error");
			setInvestFeedback({
				text: `ما عندكش هاد المبلغ في صندوق ${company}. الرصيد المتاح: ${fmtMoney(balance)} ${currencySymbol}`,
				isError: true
			});
			return;
		}
		const nowIso = (/* @__PURE__ */ new Date()).toISOString();
		if (investChoice === "offer") {
			const q = Number(soldQtyInput || "0");
			const sp = Number(sellPriceInput || "0");
			const profit = roundMoney(q * sp - amt);
			setData((prev) => {
				const currentW = prev.wallets[company];
				if (!currentW) return prev;
				const updatedWallet = {
					...currentW,
					used: roundMoney(currentW.used + amt),
					offersProfit: roundMoney(currentW.offersProfit + profit),
					updatedAt: nowIso
				};
				const entry = {
					id: `rem-off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
					date: nowIso,
					company,
					vendor: "استثمار عرض",
					type: "offer",
					typeLabel: "1 - عرض ترويجي",
					product: buyProductNote.trim() || "عرض خاص",
					amount: amt,
					profit,
					soldQty: q > 0 ? q : void 0,
					sellPrice: sp > 0 ? sp : void 0,
					note: `تباعت ${q} حبة بـ ${fmtMoney(sp)} ${currencySymbol} · الصافي ${profit >= 0 ? "+" : ""}${fmtMoney(profit)} ${currencySymbol}`
				};
				return {
					wallets: {
						...prev.wallets,
						[company]: updatedWallet
					},
					history: [entry, ...prev.history]
				};
			});
			playSound("success");
			setInvestFeedback({
				text: `عرض: ربحتي ${profit >= 0 ? "+" : ""}${fmtMoney(profit)} ${currencySymbol} (${profit >= 0 ? "عرض ناجح" : "عرض ما خدمش — راجع الثمن أو الكمية"})`,
				isError: profit < 0
			});
			setInvestAmount("");
			setSoldQtyInput("");
			setSellPriceInput("");
			setBuyProductNote("");
			return;
		}
		const productTitle = buyProductNote.trim() || "سلعة من الريميز";
		const buyQty = Math.max(0, Number(buyQtyInput || "0"));
		const buySellPrice = Math.max(0, Number(buySellPriceInput || "0"));
		const normalizedProd = productTitle.toLowerCase();
		const matchedCatalogProduct = buyProductNote.trim() ? products.find((p) => p.name.trim().toLowerCase() === normalizedProd || p.nameEn.trim().toLowerCase() === normalizedProd) : void 0;
		let inventorySyncNote = "";
		if (linkBuyToInventory && buyQty > 0 && buyProductNote.trim()) {
			if (matchedCatalogProduct) {
				adjustStock(matchedCatalogProduct.id, buyQty, `شراء من صندوق الريميز (${company}) — راس المال 0`, "restock");
				inventorySyncNote = ` · تم إضافة +${buyQty} إلى مخزون "${matchedCatalogProduct.name}"`;
			} else {
				const defaultCat = categories.find((c) => c.id !== "cat-all")?.id || categories[0]?.id || "cat-oils-grains";
				const fallbackSellPrice = buySellPrice > 0 ? buySellPrice : roundMoney(amt / buyQty * 1.25) || 1;
				if (addProduct({
					name: productTitle,
					nameEn: productTitle,
					sku: `REM-${Date.now().toString().slice(-5)}`,
					barcode: "",
					categoryId: defaultCat,
					price: fallbackSellPrice,
					costPrice: 0,
					stock: buyQty,
					lowStockThreshold: 3,
					unitType: "piece",
					color: "#059669"
				}).success) inventorySyncNote = ` · تم إنشاء "${productTitle}" في المخزون (+${buyQty} بتكلفة 0 ${currencySymbol})`;
			}
		}
		setData((prev) => {
			const currentW = prev.wallets[company];
			if (!currentW) return prev;
			const updatedWallet = {
				...currentW,
				used: roundMoney(currentW.used + amt),
				updatedAt: nowIso
			};
			const entry = {
				id: `rem-buy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
				date: nowIso,
				company,
				vendor: "شراء سلعة من الريميز",
				type: "buy",
				typeLabel: "2 - شراء سلعة جديدة",
				product: productTitle,
				qty: buyQty > 0 ? buyQty : void 0,
				amount: amt,
				note: `سلعة راس مالها 0 من جيبك — ربحها 100% صافي${inventorySyncNote}`
			};
			return {
				wallets: {
					...prev.wallets,
					[company]: updatedWallet
				},
				history: [entry, ...prev.history]
			};
		});
		playSound("success");
		setInvestFeedback({ text: `شريتي سلعة جديدة بـ ${fmtMoney(amt)} ${currencySymbol} من فلوس الريميز. الربح ديالها 100% صافي، حيت راس مالها 0 من جيبك.${inventorySyncNote}` });
		setInvestAmount("");
		setBuyProductNote("");
		setBuyQtyInput("1");
		setBuySellPriceInput("");
	};
	const handleSaveWalletGoal = (company) => {
		const val = roundMoney(parseFloat(editingGoalValue || "0"));
		setData((prev) => {
			const w = prev.wallets[company];
			if (!w) return prev;
			return {
				...prev,
				wallets: {
					...prev.wallets,
					[company]: {
						...w,
						goal: val > 0 ? val : void 0,
						updatedAt: (/* @__PURE__ */ new Date()).toISOString()
					}
				}
			};
		});
		setEditingGoalCompany(null);
		setEditingGoalValue("");
		playSound("click");
	};
	const handleDeleteHistoryEntry = (entry) => {
		setData((prev) => {
			const nextHistory = prev.history.filter((h) => h.id !== entry.id);
			const w = prev.wallets[entry.company];
			if (!w) return {
				...prev,
				history: nextHistory
			};
			const nextWallet = {
				...w,
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
			if (entry.type === "invoice") {
				nextWallet.collected = roundMoney(Math.max(0, nextWallet.collected - entry.amount));
				nextWallet.fromInvoice = roundMoney(Math.max(0, nextWallet.fromInvoice - entry.amount));
			} else if (entry.type === "manual") {
				nextWallet.collected = roundMoney(Math.max(0, nextWallet.collected - entry.amount));
				nextWallet.manual = roundMoney(Math.max(0, nextWallet.manual - entry.amount));
			} else if (entry.type === "offer") {
				nextWallet.used = roundMoney(Math.max(0, nextWallet.used - entry.amount));
				if (typeof entry.profit === "number") nextWallet.offersProfit = roundMoney(nextWallet.offersProfit - entry.profit);
			} else if (entry.type === "buy") nextWallet.used = roundMoney(Math.max(0, nextWallet.used - entry.amount));
			return {
				wallets: {
					...prev.wallets,
					[entry.company]: nextWallet
				},
				history: nextHistory
			};
		});
		setConfirmDeleteHistoryId(null);
		playSound("click");
	};
	const handleClearAllRemise = () => {
		setData({
			wallets: {},
			history: []
		});
		setConfirmClearAll(false);
		setInvoiceFeedback(null);
		setManualFeedback(null);
		setInvestFeedback(null);
		playSound("click");
	};
	const handleAddCustomerPoints = (e) => {
		e.preventDefault();
		const rawName = custNameInput.trim();
		const pts = Math.round(Number(custPointsInput || "0"));
		if (!rawName || !Number.isFinite(pts) || pts === 0) {
			playSound("error");
			setPointsFeedback({
				text: "كتب سميت الزبون وعدد النقاط (مثال: 1)",
				isError: true
			});
			return;
		}
		const matched = customers.find((c) => c.name.trim().toLowerCase() === rawName.toLowerCase() || custPhoneInput.trim() && c.phone.trim() === custPhoneInput.trim());
		if (matched) {
			const nextPts = Math.max(0, Math.round((matched.points || 0) + pts));
			updateCustomer(matched.id, {
				points: nextPts,
				updatedAt: Date.now()
			});
			playSound("success");
			setPointsFeedback({ text: `${pts >= 0 ? "تزادت" : "تنقصات"} ${Math.abs(pts)} نقطة للزبون ${matched.name} (الرصيد: ${nextPts} نقطة)` });
		} else {
			if (pts < 0) {
				playSound("error");
				setPointsFeedback({
					text: "ما يمكنش تنقص نقاط لزبون ما مسجلش بعد.",
					isError: true
				});
				return;
			}
			const created = addCustomer({
				name: rawName,
				phone: custPhoneInput.trim() || "-",
				balance: 0,
				notes: "مضاف من صندوق الريميز ونقاط الزبناء"
			});
			updateCustomer(created.id, {
				points: pts,
				tier: pts >= 500 ? "Platinum" : pts >= 200 ? "Gold" : "Silver",
				updatedAt: Date.now()
			});
			playSound("success");
			setPointsFeedback({ text: `تسجل الزبون ${created.name} بـ ${pts} نقطة ومربوط بالكاشير` });
		}
		setCustNameInput("");
		setCustPhoneInput("");
		setCustPointsInput("1");
	};
	const handleQuickAdjustPoints = (customerId, currentPoints, delta) => {
		const next = Math.max(0, Math.round((currentPoints || 0) + delta));
		updateCustomer(customerId, {
			points: next,
			updatedAt: Date.now()
		});
		playSound("click");
	};
	const filteredHistory = (0, import_react.useMemo)(() => {
		const q = historySearch.trim().toLowerCase();
		return data.history.filter((h) => {
			if (historyCompanyFilter !== "all" && h.company !== historyCompanyFilter) return false;
			if (historyTypeFilter === "invoice" && h.type !== "invoice") return false;
			if (historyTypeFilter === "manual" && h.type !== "manual") return false;
			if (historyTypeFilter === "invest" && h.type !== "offer" && h.type !== "buy" && h.type !== "save") return false;
			if (!q) return true;
			return h.company.toLowerCase().includes(q) || h.vendor.toLowerCase().includes(q) || (h.vendorCode || "").toLowerCase().includes(q) || (h.invoiceNumber || "").toLowerCase().includes(q) || h.product.toLowerCase().includes(q) || h.typeLabel.toLowerCase().includes(q) || h.note.toLowerCase().includes(q);
		});
	}, [
		data.history,
		historySearch,
		historyCompanyFilter,
		historyTypeFilter
	]);
	const sortedCustomers = (0, import_react.useMemo)(() => {
		const q = custSearch.trim().toLowerCase();
		return [...customers].filter((c) => {
			if (!q) return true;
			return c.name.toLowerCase().includes(q) || (c.phone || "").toLowerCase().includes(q);
		}).sort((a, b) => (b.points || 0) - (a.points || 0));
	}, [customers, custSearch]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-3 sm:p-5 lg:p-6",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-7xl mx-auto space-y-5",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col md:flex-row md:items-end justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Coins, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight",
							children: isAr ? "صندوق الريميز — قراءة الفواتير تلقائياً" : "Remise Box & Auto-Invoice OCR"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs sm:text-sm text-slate-600 dark:text-slate-400",
							children: isAr ? "صور الفاتورة — هو يقراها ويوجد السطور بوحدو · كل شركة عندها صندوق مستقل" : "Snap supplier invoices to auto-extract BRUT/NET lines, collect rebates, and reinvest."
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0 tabular-nums",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								walletList.length,
								" ",
								isAr ? "شركة" : "companies"
							] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								"aria-hidden": "true",
								children: "·"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								data.history.length,
								" ",
								isAr ? "عملية مسجلة" : "entries"
							] })
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-2 lg:grid-cols-4 gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "الرصيد المتاح للاستثمار" : "Available Remise"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-1 text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums",
								children: [
									fmtMoney(totals.available),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold",
										children: currencySymbol
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "إجمالي الريميز المجموع" : "Total Collected"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-1 text-xl sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums",
								children: [
									fmtMoney(totals.collected),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold",
										children: currencySymbol
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "المستثمر والمصروف" : "Invested / Used"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-1 text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums",
								children: [
									fmtMoney(totals.used),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold",
										children: currencySymbol
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold text-slate-500 dark:text-slate-400",
								children: isAr ? "صافي أرباح العروض" : "Offers Net Profit"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `mt-1 text-xl sm:text-2xl font-black tabular-nums ${totals.offersProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
								children: [
									totals.offersProfit >= 0 ? "+" : "",
									fmtMoney(totals.offersProfit),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold",
										children: currencySymbol
									})
								]
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-6 space-y-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-2 bg-slate-100 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-1",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActionMode("invoice"),
										className: `min-h-[44px] px-2 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${actionMode === "invoice" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilePlus2, { className: "w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "قراءة وحفظ فاتورة" : "Scan Invoice" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActionMode("manual"),
										className: `min-h-[44px] px-2 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${actionMode === "manual" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(HandCoins, { className: "w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ريميز يدوي" : "Manual" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActionMode("invest"),
										className: `min-h-[44px] px-2 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${actionMode === "invest" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استثمار" : "Invest" })]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4",
								children: [
									actionMode === "invoice" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
										onSubmit: handleAddInvoice,
										className: "space-y-4",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-2.5 pb-4 border-b border-slate-200 dark:border-slate-800",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center justify-between gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
															className: "text-sm font-black text-slate-900 dark:text-white",
															children: "1 - صور الفاتورة"
														}), ocrRawText && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => setShowOcrText((v) => !v),
															className: "text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1",
															children: [showOcrText ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: showOcrText ? "إخفاء النص" : "شوف شنو قرا" })]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														ref: fileInputRef,
														type: "file",
														accept: "image/*",
														capture: "environment",
														onChange: handleInvoicePhotoSelected,
														className: "hidden"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														disabled: isScanningOcr,
														onClick: () => fileInputRef.current?.click(),
														className: "w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-violet-700 hover:bg-violet-800 disabled:opacity-60 text-white text-sm font-black flex items-center justify-center gap-2 transition-colors",
														children: isScanningOcr ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
															"كنقرا الفاتورة... ",
															ocrProgress,
															"%"
														] })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "صور الفاتورة ولا اختار تصويرة" })] })
													}),
													previewUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
															src: previewUrl,
															alt: "معاينة الفاتورة المصورة",
															referrerPolicy: "no-referrer",
															className: "w-full max-h-56 object-contain"
														})
													}),
													ocrStatusMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-xs font-bold text-slate-600 dark:text-slate-300",
														children: ocrStatusMsg
													}),
													showOcrText && ocrRawText && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
														className: "p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-300 max-h-40 overflow-y-auto whitespace-pre-wrap",
														children: ocrRawText
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border-2 border-amber-400 dark:border-amber-700 space-y-2.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
														className: "text-sm font-black text-amber-950 dark:text-amber-200",
														children: "1 - الفندور — هنا بوحدو (ماشي سلعة)"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-[11px] font-semibold text-amber-800 dark:text-amber-300 mt-0.5",
														children: "البرتقالي = الفندور | الزرق = السلع · مستحيل يتخلطو"
													})] }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
																className: "block text-xs font-bold text-amber-950 dark:text-amber-200 mb-1",
																children: "سميت الشركة *"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
																value: companyChoice,
																onChange: (e) => handleSelectCompany(e.target.value),
																className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-bold",
																children: companyDropdownOptions.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																	value: opt,
																	children: opt
																}, opt))
															}),
															companyChoice === OTHER_COMPANY_VALUE && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																type: "text",
																value: companyOtherInput,
																onChange: (e) => setCompanyOtherInput(e.target.value),
																placeholder: "كتب سميت الشركة إلا ما كانتش في الليستة",
																className: "mt-2 w-full min-h-[42px] px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
															})
														] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
															className: "block text-xs font-bold text-amber-950 dark:text-amber-200 mb-1",
															children: "رقم الفاتورة"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "text",
															value: invNumInput,
															onChange: (e) => setInvNumInput(e.target.value),
															placeholder: "70310011253",
															className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
														})] })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "grid grid-cols-1 sm:grid-cols-3 gap-2.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "sm:col-span-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
																className: "block text-xs font-bold text-amber-950 dark:text-amber-200 mb-1",
																children: "سميت الفندور (هادا ماشي سلعة)"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																type: "text",
																value: vendorInput,
																readOnly: isFixedCompanyVendor,
																onChange: (e) => setVendorInput(e.target.value),
																placeholder: "OUALI ALAMI AHMED",
																className: `w-full min-h-[44px] px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 text-slate-900 dark:text-white text-sm font-bold ${isFixedCompanyVendor ? "bg-white/90 dark:bg-slate-900/90 cursor-not-allowed" : "bg-white dark:bg-slate-950"}`
															})]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
															className: "block text-xs font-bold text-amber-950 dark:text-amber-200 mb-1",
															children: "كود الفندور"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "text",
															value: vendorCodeInput,
															readOnly: isFixedCompanyVendor,
															onChange: (e) => setVendorCodeInput(e.target.value),
															placeholder: "E16",
															className: `w-full min-h-[44px] px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 text-slate-900 dark:text-white text-sm font-mono ${isFixedCompanyVendor ? "bg-white/90 dark:bg-slate-900/90 cursor-not-allowed" : "bg-white dark:bg-slate-950"}`
														})] })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-[11px] font-semibold text-amber-900 dark:text-amber-300",
														children: "سميت الفندور ثابتة هنا، ما كتقدرش تدخل للسلع لتحت. باش تبدل الفندور، بدل الشركة الفوق."
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-3",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex flex-wrap items-center justify-between gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
															className: "text-sm font-black text-blue-900 dark:text-blue-300",
															children: "2 - السلع — اختار من الليستة (ما تكتبش بيدك)"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
															className: "text-[11px] text-slate-600 dark:text-slate-400 tabular-nums",
															children: autoCountNote || `عدد السلع: ${invoiceLines.length} · كليكي على + زيد سطر`
														})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: handleResetInvoiceLines,
																className: "min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold",
																children: "تفريغ"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																onClick: handleAddBlankLine,
																className: "min-h-[36px] px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "زيد سطر سلعة" })]
															})]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "space-y-3",
														children: invoiceLines.map((line, index) => {
															const b = parseFloat(line.brut || "0");
															const n = parseFloat(line.net || "0");
															const lineRem = Number.isFinite(b) && Number.isFinite(n) ? roundMoney(b - n) : 0;
															const resolvedName = getLineProductName(line);
															const isBad = containsVendorOrTotalLeak(resolvedName, vendorInput);
															const isNetOverBrut = Number.isFinite(b) && Number.isFinite(n) && n > b;
															return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border-2 border-blue-400 dark:border-blue-700 space-y-2.5",
																children: [
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "flex items-center justify-between gap-2",
																		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																			className: "flex items-center gap-2",
																			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																				className: "w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center tabular-nums shrink-0",
																				children: index + 1
																			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																				className: "text-xs font-bold text-blue-950 dark:text-blue-200",
																				children: "اختار السلعة من الليستة"
																			})]
																		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																			type: "button",
																			onClick: () => handleRemoveLine(line.id),
																			className: "px-2.5 py-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center gap-1",
																			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "حيد هاد السطر" })]
																		})]
																	}),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
																		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
																			value: line.selectedOption,
																			onChange: (e) => handleUpdateLine(line.id, {
																				selectedOption: e.target.value,
																				customName: e.target.value === OTHER_PRODUCT_VALUE ? line.customName : ""
																			}),
																			className: "w-full min-h-[42px] px-3 py-2 rounded-xl border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-bold",
																			children: productDropdownOptions.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																				value: opt,
																				children: opt
																			}, opt))
																		}),
																		line.selectedOption === OTHER_PRODUCT_VALUE && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																			type: "text",
																			value: line.customName,
																			onChange: (e) => handleUpdateLine(line.id, { customName: e.target.value }),
																			placeholder: "كتب سميت السلعة الجديدة هنا",
																			className: `mt-2 w-full min-h-[42px] px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm ${isBad ? "border-rose-500 dark:border-rose-500" : "border-blue-300 dark:border-blue-700"}`
																		}),
																		isBad && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																			className: "text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-1",
																			children: [
																				"⛔ \"",
																				resolvedName,
																				"\" ماشي سلعة! هادي سميت فندور ولا TOTAL — حيدها."
																			]
																		})
																	] }),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "grid grid-cols-3 gap-2",
																		children: [
																			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
																				className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-0.5",
																				children: "الكمية"
																			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																				type: "number",
																				min: "0",
																				step: "1",
																				value: line.qty,
																				onChange: (e) => handleUpdateLine(line.id, { qty: e.target.value }),
																				placeholder: "7",
																				className: "w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
																			})] }),
																			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
																				className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-0.5",
																				children: "BRUT"
																			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																				type: "number",
																				min: "0",
																				step: "0.01",
																				value: line.brut,
																				onChange: (e) => handleUpdateLine(line.id, { brut: e.target.value }),
																				placeholder: "273",
																				className: "w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
																			})] }),
																			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
																				className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-0.5",
																				children: "NET"
																			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																				type: "number",
																				min: "0",
																				step: "0.01",
																				value: line.net,
																				onChange: (e) => handleUpdateLine(line.id, { net: e.target.value }),
																				placeholder: "252.01",
																				className: `w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-mono tabular-nums ${isNetOverBrut ? "border-rose-500 dark:border-rose-500" : "border-blue-200 dark:border-blue-800"}`
																			})] })
																		]
																	}),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "flex items-center justify-between text-xs tabular-nums",
																		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																			className: "text-slate-600 dark:text-slate-300",
																			children: "ريميز هاد السطر:"
																		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																			className: `font-mono font-bold ${isNetOverBrut ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`,
																			children: isNetOverBrut ? "NET أكبر من BRUT!" : `${fmtMoney(lineRem)} ${currencySymbol}`
																		})]
																	})
																]
															}, line.id);
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
														children: "أو إلا خلصتي أقل من إجمالي الفاتورة — شحال خلصتي؟ (اختياري)"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "number",
														step: "0.01",
														min: "0",
														value: paidOverrideInput,
														onChange: (e) => setPaidOverrideInput(e.target.value),
														placeholder: "خليه خاوي إلا خلصتي كامل",
														className: "w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
													})] }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-xs sm:text-sm font-extrabold text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 tabular-nums",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["BRUT: ", fmtMoney(invoiceLineSummary.totalBrut)] }),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																"aria-hidden": "true",
																children: "|"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["NET: ", fmtMoney(invoiceLineSummary.totalNet)] }),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																"aria-hidden": "true",
																children: "|"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "text-emerald-700 dark:text-emerald-300",
																children: [
																	"الريميز: ",
																	fmtMoney(invoiceLineSummary.totalRemise),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																"aria-hidden": "true",
																children: "|"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["عدد السلع: ", invoiceLines.length] })
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "submit",
														className: "w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black transition-colors",
														children: "حفظ الفاتورة + جمع الريميز"
													}),
													invoiceFeedback && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: `flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border ${invoiceFeedback.isError ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300" : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"}`,
														children: [invoiceFeedback.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: invoiceFeedback.text })]
													})
												]
											})
										]
									}),
									actionMode === "manual" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
										onSubmit: handleAddManual,
										className: "space-y-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
													children: "الشركة"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
													value: manualCompany,
													onChange: (e) => setManualCompany(e.target.value),
													className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm",
													children: [walletList.map((w) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
														value: w.company,
														children: [
															w.company,
															" (متاح: ",
															fmtMoney(getWalletAvailableBalance(w)),
															" ",
															currencySymbol,
															")"
														]
													}, w.company)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "__new__",
														children: "+ شركة جديدة..."
													})]
												}),
												(manualCompany === "__new__" || walletList.length === 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													value: manualNewCompany,
													onChange: (e) => setManualNewCompany(e.target.value),
													placeholder: "كتب سميت الشركة الجديدة (مثال: IDEAL)",
													className: "mt-2 w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
												})
											] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
												children: [
													"المبلغ (",
													currencySymbol,
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												step: "0.01",
												min: "0",
												value: manualAmount,
												onChange: (e) => setManualAmount(e.target.value),
												placeholder: "مثال: 20",
												className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
												children: "النوع"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
												value: manualType,
												onChange: (e) => setManualType(e.target.value),
												className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm",
												children: MANUAL_REMISE_TYPES.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: opt,
													children: opt
												}, opt))
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
												children: "ملاحظة"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: manualNote,
												onChange: (e) => setManualNote(e.target.value),
												placeholder: "مثال: فاتورة 5220 خلصت 5200",
												className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "submit",
												className: "w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-black transition-colors",
												children: "زيد الريميز اليدوي"
											}),
											manualFeedback && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: `flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border ${manualFeedback.isError ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300" : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"}`,
												children: [manualFeedback.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: manualFeedback.text })]
											})
										]
									}),
									actionMode === "invest" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
										onSubmit: handleInvest,
										className: "space-y-3",
										children: [walletList.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-center space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs font-bold text-slate-600 dark:text-slate-300",
												children: "ما كاين حتى صندوق شركة دابا. صور فاتورة أو زيد ريميز يدوي باش تبدأ الاستثمار."
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setActionMode("invoice"),
												className: "min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold",
												children: "زيد أول فاتورة"
											})]
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between mb-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "text-xs font-bold text-slate-700 dark:text-slate-300",
													children: "الشركة"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums",
													children: [
														"المتاح: ",
														fmtMoney(selectedInvestBalance),
														" ",
														currencySymbol
													]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
												value: investCompany,
												onChange: (e) => setInvestCompany(e.target.value),
												className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm",
												children: walletList.map((w) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
													value: w.company,
													children: [
														w.company,
														" (",
														fmtMoney(getWalletAvailableBalance(w)),
														" ",
														currencySymbol,
														")"
													]
												}, w.company))
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
												children: "شنو بغيتي تدير بيه؟ (اختار واحد من 3)"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid grid-cols-3 gap-1.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setInvestChoice("offer"),
														className: `min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border transition-colors ${investChoice === "offer" ? "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"}`,
														children: "1 - دير عرض"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setInvestChoice("buy"),
														className: `min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border transition-colors ${investChoice === "buy" ? "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"}`,
														children: "2 - شري سلعة"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setInvestChoice("save"),
														className: `min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border transition-colors ${investChoice === "save" ? "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"}`,
														children: "3 - ادخار / هدف"
													})
												]
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between mb-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "text-xs font-bold text-slate-700 dark:text-slate-300",
													children: "المبلغ اللي بغيتي تستثمر"
												}), selectedInvestBalance > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setInvestAmount(String(selectedInvestBalance)),
													className: "text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline",
													children: "استعمل كل الرصيد"
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												step: "0.01",
												min: "0",
												value: investAmount,
												onChange: (e) => setInvestAmount(e.target.value),
												placeholder: "مثال: 100",
												className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
											})] }),
											investChoice === "offer" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-2.5 pt-1 border-t border-slate-100 dark:border-slate-800",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
														children: "اسم السلعة أو العرض (اختياري)"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "text",
														value: buyProductNote,
														onChange: (e) => setBuyProductNote(e.target.value),
														placeholder: "مثال: عرض الخميرة / الزيت",
														className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
													})] }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "grid grid-cols-2 gap-2.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
															className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
															children: "شحال بعتي من بعد العرض؟"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "number",
															step: "1",
															min: "0",
															value: soldQtyInput,
															onChange: (e) => setSoldQtyInput(e.target.value),
															placeholder: "30",
															className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
														})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
															className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
															children: "بشحال بعتي الحبة؟"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "number",
															step: "0.01",
															min: "0",
															value: sellPriceInput,
															onChange: (e) => setSellPriceInput(e.target.value),
															placeholder: "10",
															className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
														})] })]
													}),
													previewOfferProfit !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "font-bold text-slate-600 dark:text-slate-300",
															children: "النتيجة المتوقعة:"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: `font-mono font-black tabular-nums ${previewOfferProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
															children: [
																previewOfferProfit >= 0 ? "+" : "",
																fmtMoney(previewOfferProfit),
																" ",
																currencySymbol,
																" ·",
																" ",
																previewOfferProfit >= 0 ? "عرض ناجح" : "خسارة"
															]
														})]
													})
												]
											}),
											investChoice === "buy" && (() => {
												const normQuery = buyProductNote.trim().toLowerCase();
												const matchedProd = normQuery ? products.find((p) => p.name.trim().toLowerCase() === normQuery || p.nameEn.trim().toLowerCase() === normQuery) : void 0;
												return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
															className: "block text-xs font-bold text-slate-700 dark:text-slate-300",
															children: "شنو السلعة اللي شريتي من الريميز؟"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "text",
															list: "kadi-remise-products",
															value: buyProductNote,
															onChange: (e) => setBuyProductNote(e.target.value),
															placeholder: "اختر سلعة من المتجر أو اكتب اسم سلعة جديدة...",
															className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
															className: "flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																type: "checkbox",
																checked: linkBuyToInventory,
																onChange: (e) => setLinkBuyToInventory(e.target.checked),
																className: "w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "إضافة الكمية تلقائياً إلى مخزون المتجر (بتكلفة 0)" })]
														}),
														linkBuyToInventory && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
																className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
																children: "الكمية المضافة للمخزون"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																type: "number",
																step: "any",
																min: "0",
																value: buyQtyInput,
																onChange: (e) => setBuyQtyInput(e.target.value),
																placeholder: "1",
																className: "w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
															})] }), !matchedProd && buyProductNote.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
																className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
																children: [
																	"ثمن البيع للزبون (",
																	currencySymbol,
																	")"
																]
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																type: "number",
																step: "0.01",
																min: "0",
																value: buySellPriceInput,
																onChange: (e) => setBuySellPriceInput(e.target.value),
																placeholder: "ثمن البيع...",
																className: "w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
															})] })]
														}),
														matchedProd && linkBuyToInventory && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70",
															children: [
																"تم ربطها بـ “",
																matchedProd.name,
																"” (الرصيد الحالي: ",
																matchedProd.stock,
																")"
															]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
															className: "text-xs text-emerald-700 dark:text-emerald-400 font-semibold",
															children: "السلعة المشراة من الريميز ربحها صافي 100% لأن رأس مالها من خصومات المورد."
														})
													]
												});
											})(),
											investChoice === "save" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
													className: "block text-xs font-bold text-slate-700 dark:text-slate-300",
													children: [
														"الهدف (",
														currencySymbol,
														")"
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													step: "0.01",
													min: "0",
													value: saveGoalInput,
													onChange: (e) => setSaveGoalInput(e.target.value),
													placeholder: "2000",
													className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "submit",
												className: "w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black transition-colors",
												children: "استثمر دابا"
											})
										] }), investFeedback && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border ${investFeedback.isError ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300" : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"}`,
											children: [investFeedback.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: investFeedback.text })]
										})]
									})
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Star, { className: "w-4 h-4 text-amber-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-sm font-black text-slate-900 dark:text-white",
											children: "نقاط الزبون"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-[11px] text-slate-500 dark:text-slate-400",
										children: [
											"مربوط بالكاشير · 1 نقطة = ",
											pointValue,
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
									onSubmit: handleAddCustomerPoints,
									className: "space-y-2.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													list: "kadi-remise-customers",
													value: custNameInput,
													onChange: (e) => setCustNameInput(e.target.value),
													placeholder: "سميت الزبون",
													className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("datalist", {
													id: "kadi-remise-customers",
													children: customers.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: c.name }, c.id))
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "tel",
													value: custPhoneInput,
													onChange: (e) => setCustPhoneInput(e.target.value),
													placeholder: "الهاتف (إلا كان زبون جديد)",
													className: "w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												step: "1",
												value: custPointsInput,
												onChange: (e) => setCustPointsInput(e.target.value),
												placeholder: "النقاط",
												className: "w-28 min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono tabular-nums"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "submit",
												className: "flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-sm font-black transition-colors whitespace-nowrap",
												children: "زيد نقطة للزبون"
											})]
										}),
										pointsFeedback && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: `flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border ${pointsFeedback.isError ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300" : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"}`,
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: pointsFeedback.text })
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: custSearch,
											onChange: (e) => setCustSearch(e.target.value),
											placeholder: "قلب على زبون...",
											className: "w-full min-h-[38px] ps-8 pe-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
										})]
									}), sortedCustomers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-slate-400 text-center py-3",
										children: "لا يوجد زبناء مطابقون بعد."
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800",
										children: sortedCustomers.slice(0, 20).map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-2 flex items-center justify-between gap-2 text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-bold text-slate-900 dark:text-white truncate",
													children: c.name
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[11px] text-slate-500 dark:text-slate-400 tabular-nums",
													children: [
														c.points || 0,
														" نقطة · القيمة: ",
														fmtMoney((c.points || 0) * pointValue),
														" ",
														currencySymbol
													]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1 shrink-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => handleQuickAdjustPoints(c.id, c.points || 0, -1),
													className: "w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center",
													title: "نقص نقطة",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3.5 h-3.5" })
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => handleQuickAdjustPoints(c.id, c.points || 0, 1),
													className: "w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 flex items-center justify-center",
													title: "زيد نقطة",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" })
												})]
											})]
										}, c.id))
									})]
								})
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-6 space-y-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "text-sm sm:text-base font-black text-slate-900 dark:text-white",
										children: "صناديق الشركات"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-xs text-slate-500 dark:text-slate-400 tabular-nums",
									children: [walletList.length, " صندوق"]
								})]
							}), walletList.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-10 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-sm font-bold text-slate-700 dark:text-slate-300",
										children: "مازال ما كاين حتى صندوق شركة"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto",
										children: "صور أول فاتورة أو زيد سطور BRUT و NET، وغادي يتفتح صندوق خاص بالشركة ويتعمر تلقائياً."
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "divide-y divide-slate-200 dark:divide-slate-800",
								children: walletList.map((w) => {
									const available = getWalletAvailableBalance(w);
									const goal = w.goal && w.goal > 0 ? w.goal : 0;
									const progressPct = goal > 0 ? Math.min(100, Math.round(available / goal * 100)) : 0;
									const vendorPairs = Object.entries(w.vendors);
									const isEditingGoal = editingGoalCompany === w.company;
									const stars = getWalletStarCount(w);
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "py-3.5 first:pt-1 last:pb-1 space-y-2.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-start justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-base font-black text-slate-900 dark:text-white",
														children: w.company
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "inline-flex items-center gap-0.5 text-amber-500",
														title: `تقييم الصندوق: ${stars}/5`,
														children: Array.from({ length: stars }).map((_, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Star, { className: "w-3.5 h-3.5 fill-amber-400 text-amber-500" }, idx))
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums",
													children: [
														"جمعتي: ",
														fmtMoney(w.collected),
														" · فواتير: ",
														fmtMoney(w.fromInvoice),
														" · يدوي:",
														" ",
														fmtMoney(w.manual),
														" · مستعمل: ",
														fmtMoney(w.used),
														" ",
														currencySymbol
													]
												})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-end",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums",
														children: [
															"الباقي: ",
															fmtMoney(available),
															" ",
															currencySymbol
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: `text-[11px] font-bold tabular-nums ${w.offersProfit >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
														children: [
															"ربح: ",
															w.offersProfit >= 0 ? "+" : "",
															fmtMoney(w.offersProfit),
															" ",
															currencySymbol
														]
													})]
												})]
											}),
											vendorPairs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-bold text-slate-700 dark:text-slate-300",
													children: "الفندورات:"
												}), vendorPairs.map(([vName, count], idx) => {
													const code = w.vendorCodes[vName];
													return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_react.Fragment, { children: [idx > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														"aria-hidden": "true",
														children: "|"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "tabular-nums",
														children: [
															vName,
															code ? ` (${code})` : "",
															": ",
															count
														]
													})] }, vName);
												})]
											}),
											goal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between text-xs tabular-nums",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-slate-600 dark:text-slate-400 font-semibold",
														children: [
															fmtMoney(available),
															" / ",
															fmtMoney(goal),
															" ",
															currencySymbol
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "font-bold text-emerald-600 dark:text-emerald-400",
														children: [progressPct, "%"]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "h-full bg-emerald-600 rounded-full transition-all",
														style: { width: `${progressPct}%` }
													})
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-2 pt-0.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => {
															handleSelectCompany(w.company);
															setActionMode("invoice");
														},
														className: "min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
														children: "+ فاتورة"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => {
															setManualCompany(w.company);
															setActionMode("manual");
														},
														className: "min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
														children: "+ يدوي"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => {
															setInvestCompany(w.company);
															setActionMode("invest");
														},
														className: "min-h-[36px] px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition-colors",
														children: "استثمر"
													}),
													!isEditingGoal ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => {
															setEditingGoalCompany(w.company);
															setEditingGoalValue(goal > 0 ? String(goal) : "");
														},
														className: "min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Target, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: goal > 0 ? "تعديل الهدف" : "حدد هدف" })]
													}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-1.5",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																type: "number",
																min: "0",
																step: "0.01",
																value: editingGoalValue,
																onChange: (e) => setEditingGoalValue(e.target.value),
																placeholder: "2000",
																className: "w-24 min-h-[36px] px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => handleSaveWalletGoal(w.company),
																className: "min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold",
																children: "حفظ"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => setEditingGoalCompany(null),
																className: "min-h-[36px] px-2 py-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white",
																"aria-label": "إلغاء",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
															})
														]
													})
												]
											})
										]
									}, w.company);
								})
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-sm sm:text-base font-black text-slate-900 dark:text-white",
											children: "التاريخ كامل"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: historyCompanyFilter,
											onChange: (e) => setHistoryCompanyFilter(e.target.value),
											className: "min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-200",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "all",
												children: "كل الشركات"
											}), walletList.map((w) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: w.company,
												children: w.company
											}, w.company))]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: historyTypeFilter,
											onChange: (e) => setHistoryTypeFilter(e.target.value),
											className: "min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-200",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "all",
													children: "كل العمليات"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "invoice",
													children: "فواتير"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "manual",
													children: "يدوي"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "invest",
													children: "استثمار"
												})
											]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: historySearch,
										onChange: (e) => setHistorySearch(e.target.value),
										placeholder: "بحث بالشركة، الفندور، رقم الفاتورة، أو السلعة...",
										className: "w-full min-h-[40px] ps-9 pe-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
									})]
								}),
								filteredHistory.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "py-8 text-center text-xs text-slate-500 dark:text-slate-400",
									children: "لا توجد عمليات مسجلة حالياً."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "overflow-x-auto",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
										className: "w-full text-xs border-collapse",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-2 text-start font-bold",
													children: "التاريخ"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-2 text-start font-bold",
													children: "الشركة / الفندور"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-2 text-start font-bold",
													children: "النوع والسلعة"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-2 text-end font-bold",
													children: "المبلغ"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "py-2 px-2 text-end font-bold",
													children: "حذف"
												})
											]
										}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
											className: "divide-y divide-slate-100 dark:divide-slate-800",
											children: filteredHistory.map((h) => {
												const isOut = h.type === "offer" || h.type === "buy";
												const isConfirming = confirmDeleteHistoryId === h.id;
												return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
													className: "hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2.5 px-2 whitespace-nowrap text-slate-500 dark:text-slate-400 tabular-nums align-top",
															children: fmtDateMA(h.date)
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: "py-2.5 px-2 align-top",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "font-bold text-slate-900 dark:text-white",
																children: h.company
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "text-[11px] text-slate-500 dark:text-slate-400",
																children: [h.vendor, h.vendorCode ? ` (${h.vendorCode})` : ""]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: "py-2.5 px-2 align-top",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "font-semibold text-slate-800 dark:text-slate-200",
																children: [h.typeLabel, h.product && h.product !== "-" ? ` · ${h.product}` : ""]
															}), h.note && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums",
																children: h.note
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
															className: "py-2.5 px-2 text-end whitespace-nowrap align-top tabular-nums",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: `font-mono font-black ${h.type === "save" ? "text-slate-700 dark:text-slate-300" : isOut ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`,
																children: [
																	h.type === "save" ? "" : isOut ? "-" : "+",
																	fmtMoney(h.amount),
																	" ",
																	currencySymbol
																]
															}), typeof h.profit === "number" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: `text-[11px] font-bold ${h.profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
																children: [
																	"ربح: ",
																	h.profit >= 0 ? "+" : "",
																	fmtMoney(h.profit),
																	" ",
																	currencySymbol
																]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
															className: "py-2.5 px-2 text-end align-top",
															children: isConfirming ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "inline-flex items-center gap-1",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => handleDeleteHistoryEntry(h),
																	className: "px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold",
																	children: "تأكيد"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => setConfirmDeleteHistoryId(null),
																	className: "px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold",
																	children: "إلغاء"
																})]
															}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => setConfirmDeleteHistoryId(h.id),
																className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors",
																"aria-label": "حذف السجل",
																title: "حذف وتحديث الصندوق",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
															})
														})
													]
												}, h.id);
											})
										})]
									})
								}),
								(walletList.length > 0 || data.history.length > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end",
									children: !confirmClearAll ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setConfirmClearAll(true),
										className: "min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "مسح كلشي" })]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-bold text-rose-600 dark:text-rose-400",
												children: "تمسح جميع الصناديق والتاريخ؟"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: handleClearAllRemise,
												className: "min-h-[36px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold",
												children: "تأكيد المسح"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setConfirmClearAll(false),
												className: "min-h-[36px] px-3 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold",
												children: "إلغاء"
											})
										]
									})
								})
							]
						})]
					})]
				})
			]
		})
	});
};
export { RemiseBoxView };
