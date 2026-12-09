import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Dt as MicOff, Et as Mic, G as Send, Gn as CircleCheck, Lt as LoaderCircle, N as Sparkles, Xt as ImagePlus, Zn as Check, _n as FileDown, er as Camera, et as RefreshCw, g as Upload, h as UserCheck, it as Printer, j as Square, l as VolumeX, nt as Radio, pn as FileText, qn as CircleAlert, r as X, rr as CalendarDays, tr as Calendar, u as Volume2, ur as Bot } from "./vendor-ui-BYzNiyuv.js";
import { At as computeExpenseMetrics, Jt as MAX_PRODUCT_IMAGE_BYTES, Mn as calculateOrderSalesMetrics, Nn as calculateSalesReport, Tt as parseDarijaVoiceFallback, Xt as compressImageDataUrl, Zt as compressImageFile, kn as buildProductCostMap, n as usePos, wt as matchEntityByName } from "./PosContext-Dmm9MgFt.js";
import { n as pickPhotoWithCapacitorCamera, t as isNativeCameraPluginAvailable } from "./mobilePhotoPicker-pN227HSj.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
import { p as exportVoiceInvoicePdf } from "./exportReports-C1dpDT-H.js";
import { c as safeParseJsonResponse, l as speakAiText, u as stopAiSpeech } from "./index-BVQnimW_.js";
// src/components/voice/VoiceCameraModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var VoiceCameraModal = ({ isOpen, initialProductName, onClose, onSaved }) => {
	const { products, categories, addProduct, updateProduct, language } = usePos();
	const isAr = language === "ar";
	const videoRef = (0, import_react.useRef)(null);
	const streamRef = (0, import_react.useRef)(null);
	const [cameraError, setCameraError] = (0, import_react.useState)(null);
	const [capturedDataUrl, setCapturedDataUrl] = (0, import_react.useState)(null);
	const [targetName, setTargetName] = (0, import_react.useState)(initialProductName || "");
	(0, import_react.useEffect)(() => {
		setTargetName(initialProductName || "");
		setCapturedDataUrl(null);
		setCameraError(null);
	}, [initialProductName, isOpen]);
	const matchedProduct = (0, import_react.useMemo)(() => {
		const clean = targetName.trim().toLowerCase();
		if (!clean) return null;
		return products.find((p) => p.name.trim().toLowerCase() === clean) || products.find((p) => p.name.toLowerCase().includes(clean) || clean.includes(p.name.trim().toLowerCase())) || null;
	}, [targetName, products]);
	(0, import_react.useEffect)(() => {
		if (!isOpen || capturedDataUrl) return;
		let active = true;
		(async () => {
			try {
				if (!navigator.mediaDevices?.getUserMedia) throw new Error(isAr ? "الكاميرا غير مدعومة في هذا المتصفح" : "Camera API unsupported");
				const stream = await navigator.mediaDevices.getUserMedia({
					video: { facingMode: "environment" },
					audio: false
				});
				if (!active) {
					stream.getTracks().forEach((t) => t.stop());
					return;
				}
				streamRef.current = stream;
				if (videoRef.current) {
					videoRef.current.srcObject = stream;
					await videoRef.current.play().catch(() => {});
				}
				setCameraError(null);
			} catch {
				setCameraError(isAr ? "تعذر فتح الكاميرا مباشرة. يمكنك التقاط أو اختيار صورة من الجهاز أدناه." : "Could not access live camera. You can upload or take a photo from device storage below.");
			}
		})();
		return () => {
			active = false;
			if (streamRef.current) {
				streamRef.current.getTracks().forEach((t) => t.stop());
				streamRef.current = null;
			}
		};
	}, [
		isOpen,
		capturedDataUrl,
		isAr
	]);
	const handleCaptureFrame = async () => {
		const video = videoRef.current;
		if (!video || !video.videoWidth || !video.videoHeight) return;
		const scale = Math.min(1, 300 / Math.max(video.videoWidth, video.videoHeight));
		const w = Math.max(1, Math.round(video.videoWidth * scale));
		const h = Math.max(1, Math.round(video.videoHeight * scale));
		const canvas = document.createElement("canvas");
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext("2d");
		if (ctx) {
			ctx.fillStyle = "#FFFFFF";
			ctx.fillRect(0, 0, w, h);
			ctx.drawImage(video, 0, 0, w, h);
			const rawDataUrl = canvas.toDataURL("image/jpeg", .68);
			const safeDataUrl = await compressImageDataUrl(rawDataUrl, 300, 300, .65, MAX_PRODUCT_IMAGE_BYTES).catch(() => rawDataUrl);
			setCapturedDataUrl(safeDataUrl);
			if (streamRef.current) {
				streamRef.current.getTracks().forEach((t) => t.stop());
				streamRef.current = null;
			}
		}
	};
	const handleFilePick = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		try {
			const compressed = await compressImageFile(file, 300, 300, .65, MAX_PRODUCT_IMAGE_BYTES);
			setCapturedDataUrl(compressed);
		} catch {
			const reader = new FileReader();
			reader.onload = async () => {
				const result = reader.result;
				if (result) {
					const safe = await compressImageDataUrl(result, 300, 300, .65, MAX_PRODUCT_IMAGE_BYTES).catch(() => result);
					setCapturedDataUrl(safe);
				}
			};
			reader.readAsDataURL(file);
		}
	};
	const handleSavePhoto = () => {
		if (!capturedDataUrl) return;
		const cleanName = targetName.trim() || matchedProduct?.name || "سلعة جديدة";
		if (matchedProduct) {
			updateProduct(matchedProduct.id, { image: capturedDataUrl });
			onSaved(matchedProduct.name);
		} else {
			addProduct({
				name: cleanName,
				nameEn: cleanName,
				sku: `VC-${Date.now().toString().slice(-5)}`,
				barcode: "",
				categoryId: categories[0]?.id || "cat-1",
				price: 10,
				costPrice: 0,
				stock: 20,
				lowStockThreshold: 5,
				unitType: "piece",
				image: capturedDataUrl
			});
			onSaved(cleanName);
		}
		onClose();
	};
	if (!isOpen) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-5 py-4 bg-slate-900 text-white flex items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-5 h-5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-sm font-black",
						children: isAr ? "التقاط صورة للسلعة بالكاميرا" : "Capture Product Photo"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onClose,
					className: "p-1 text-slate-400 hover:text-white",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1",
							children: isAr ? "اسم السلعة المقصودة" : "Product Name"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: targetName,
							onChange: (e) => setTargetName(e.target.value),
							list: "voice-camera-products-list",
							placeholder: isAr ? "مثال: التيد، السكر، أتاي..." : "e.g. Tea, Sugar...",
							className: "w-full px-3.5 py-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("datalist", {
							id: "voice-camera-products-list",
							children: products.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: p.name }, p.id))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] mt-1 font-bold text-emerald-600",
							children: matchedProduct ? isAr ? `✓ تم التعرف على المنتج: "${matchedProduct.name}" (${matchedProduct.price} د.م)` : `✓ Matched: ${matchedProduct.name}` : targetName.trim() ? isAr ? `+ سيتم إنشاء منتج جديد باسم "${targetName.trim()}" مع الصورة` : `+ Will create new product "${targetName.trim()}"` : ""
						})
					] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "aspect-video w-full rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center relative",
						children: capturedDataUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: capturedDataUrl,
							alt: "Captured",
							className: "w-full h-full object-contain"
						}) : cameraError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 text-center space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "w-8 h-8 text-slate-500 mx-auto" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-300",
								children: cameraError
							})]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
							ref: videoRef,
							playsInline: true,
							muted: true,
							autoPlay: true,
							className: "w-full h-full object-cover"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: !capturedDataUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [!cameraError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleCaptureFrame,
							className: "flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "التقاط الصورة الآن" : "Snap Photo" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							onClick: (e) => {
								if (isNativeCameraPluginAvailable()) {
									e.preventDefault();
									pickPhotoWithCapacitorCamera({
										source: "photos",
										maxDim: 300,
										quality: .65,
										maxBytes: MAX_PRODUCT_IMAGE_BYTES
									}).then((dataUrl) => {
										if (dataUrl) setCapturedDataUrl(dataUrl);
									}).catch(() => {});
								}
							},
							className: "flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-4 h-4 text-blue-600" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "اختر صورة / كاميرا الهاتف" : "Upload / Device Camera" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "file",
									accept: "image/*",
									capture: "environment",
									onChange: handleFilePick,
									className: "hidden"
								})
							]
						})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setCapturedDataUrl(null),
							className: "px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إعادة التصوير" : "Retake" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleSavePhoto,
							className: "flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ الصورة على السلعة" : "Save Photo to Product" })]
						})] })
					})
				]
			})]
		})
	});
};
// src/components/voice/VoiceInvoicesModal.tsx
var VoiceInvoicesModal = ({ isOpen, initialTab = "daily", initialCustomerName, onClose }) => {
	const { orders, products, customers, creditTransactions, expenses, settings, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [tab, setTab] = (0, import_react.useState)(initialTab);
	const [selectedCustomerId, setSelectedCustomerId] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		setTab(initialTab);
	}, [initialTab, isOpen]);
	(0, import_react.useEffect)(() => {
		if (!isOpen) return;
		if (initialCustomerName?.trim()) {
			const q = initialCustomerName.trim().toLowerCase();
			const matched = customers.find((c) => c.name.trim().toLowerCase() === q) || customers.find((c) => c.name.toLowerCase().includes(q) || q.includes(c.name.trim().toLowerCase()));
			if (matched) {
				setSelectedCustomerId(matched.id);
				return;
			}
		}
		if (!selectedCustomerId && customers.length > 0) setSelectedCustomerId(customers[0].id);
	}, [
		isOpen,
		initialCustomerName,
		customers,
		selectedCustomerId
	]);
	const todayPrefix = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
	const monthPrefix = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
	const productCostMap = (0, import_react.useMemo)(() => buildProductCostMap(products), [products]);
	const dailyData = (0, import_react.useMemo)(() => {
		const todayOrders = orders.filter((o) => o.status !== "refunded" && o.date.startsWith(todayPrefix));
		const byCustomer = {};
		todayOrders.forEach((o) => {
			const key = o.customerId || o.customerName || "walkin";
			const label = o.customerName || (isAr ? "زبون نقدي (عابر)" : "Walk-in");
			const netAmount = o.status === "partially_refunded" ? Math.max(0, o.grandTotal - (o.refundedAmount || 0)) : o.grandTotal;
			if (!byCustomer[key]) byCustomer[key] = {
				customerName: label,
				ordersCount: 0,
				total: 0,
				paidCash: 0,
				onCredit: 0,
				items: []
			};
			byCustomer[key].ordersCount += 1;
			byCustomer[key].total += netAmount;
			if (o.paymentMethod === "credit") byCustomer[key].onCredit += netAmount;
			else byCustomer[key].paidCash += netAmount;
			o.items.forEach((it) => {
				const soldQty = Math.max(0, (it.quantity || 0) - (it.returnedQty || 0));
				if (soldQty <= 0) return;
				const lineTotal = it.quantity > 0 ? it.total * soldQty / it.quantity : it.total;
				byCustomer[key].items.push({
					name: it.productName,
					qty: soldQty,
					total: lineTotal
				});
			});
		});
		const groups = Object.values(byCustomer).sort((a, b) => b.total - a.total);
		const salesReport = calculateSalesReport(todayOrders, products);
		return {
			groups,
			totalSales: salesReport.totalAmount,
			totalProfit: salesReport.totalProfit,
			totalCredit: todayOrders.filter((o) => o.paymentMethod === "credit").reduce((s, o) => s + (o.status === "partially_refunded" ? Math.max(0, o.grandTotal - (o.refundedAmount || 0)) : o.grandTotal), 0),
			count: salesReport.totalInvoices
		};
	}, [
		orders,
		products,
		todayPrefix,
		isAr
	]);
	const monthlyData = (0, import_react.useMemo)(() => {
		const monthOrders = orders.filter((o) => o.status !== "refunded" && o.date.startsWith(monthPrefix));
		const monthOperatingExpenses = expenses.filter((e) => e.date.startsWith(monthPrefix) && e.category !== "merchandise");
		const monthPayments = creditTransactions.filter((tx) => tx.type === "payment" && tx.date.startsWith(monthPrefix));
		const salesReport = calculateSalesReport(monthOrders, products);
		const totalSales = salesReport.totalAmount;
		const totalGrossProfit = salesReport.totalProfit;
		const totalExpenses = Number(monthOperatingExpenses.reduce((s, e) => s + e.amount, 0).toFixed(2));
		const totalPaymentsCollected = monthPayments.reduce((s, p) => s + p.amount, 0);
		const netProfit = Number((totalGrossProfit - totalExpenses).toFixed(2));
		const byDay = {};
		monthOrders.forEach((o) => {
			const d = o.date.slice(0, 10);
			if (!byDay[d]) byDay[d] = {
				date: d,
				count: 0,
				sales: 0,
				profit: 0
			};
			const m = calculateOrderSalesMetrics(o, productCostMap);
			byDay[d].count += 1;
			byDay[d].sales += m.amount;
			byDay[d].profit += m.profit;
		});
		return {
			totalSales,
			totalGrossProfit,
			totalExpenses,
			netProfit,
			totalPaymentsCollected,
			count: salesReport.totalInvoices,
			days: Object.values(byDay).sort((a, b) => b.date.localeCompare(a.date))
		};
	}, [
		orders,
		products,
		productCostMap,
		expenses,
		creditTransactions,
		monthPrefix
	]);
	const customerData = (0, import_react.useMemo)(() => {
		const cust = customers.find((c) => c.id === selectedCustomerId) || null;
		if (!cust) return null;
		const custOrders = orders.filter((o) => o.status === "completed" && (o.customerId === cust.id || o.customerName?.trim().toLowerCase() === cust.name.trim().toLowerCase()));
		const custCreditTx = creditTransactions.filter((t) => t.customerId === cust.id);
		const dayEntries = [];
		custOrders.forEach((o) => {
			const itemSummary = o.items.map((it) => `${it.productName} ×${it.quantity}`).join("، ");
			dayEntries.push({
				date: o.date,
				kind: "purchase",
				description: `${o.orderNumber}: ${itemSummary}`,
				amount: o.grandTotal,
				method: o.paymentMethod === "credit" ? isAr ? "كريدي" : "Credit" : isAr ? "مؤدى" : "Paid"
			});
		});
		custCreditTx.forEach((tx) => {
			if (tx.type === "payment") dayEntries.push({
				date: tx.date,
				kind: "payment",
				description: tx.notes || (isAr ? "دفعة تسديد كريدي" : "Credit payment"),
				amount: tx.amount
			});
			else if (!tx.receiptNumber) dayEntries.push({
				date: tx.date,
				kind: "debt_note",
				description: tx.notes || (isAr ? "قيد كريدي يدوي" : "Manual credit debt"),
				amount: tx.amount
			});
		});
		dayEntries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
		const totalCashOrders = custOrders.filter((o) => o.paymentMethod !== "credit").reduce((s, o) => s + o.grandTotal, 0);
		const totalCreditPayments = custCreditTx.filter((t) => t.type === "payment").reduce((s, t) => s + t.amount, 0);
		const totalPaid = Number((totalCashOrders + totalCreditPayments).toFixed(2));
		return {
			customer: cust,
			dayEntries,
			totalTaken: Number((custOrders.reduce((s, o) => s + o.grandTotal, 0) + custCreditTx.filter((t) => t.type === "debt" && !t.receiptNumber).reduce((s, t) => s + t.amount, 0)).toFixed(2)),
			totalPaid,
			remainingDebt: Number(cust.balance.toFixed(2))
		};
	}, [
		customers,
		selectedCustomerId,
		orders,
		creditTransactions,
		isAr
	]);
	const handleExportCurrentPdf = () => {
		if (tab === "daily") exportVoiceInvoicePdf({
			settings,
			currencySymbol,
			title: isAr ? "فاكتورة اليوم التفصيلية حسب الزبائن" : "Daily Invoice by Customer",
			subtitle: todayPrefix,
			kpis: [
				{
					label: isAr ? "عدد الفواتير" : "Orders",
					value: String(dailyData.count)
				},
				{
					label: isAr ? "مجموع اليوم" : "Today Total",
					value: `${dailyData.totalSales.toFixed(2)} ${currencySymbol}`
				},
				{
					label: isAr ? "كريدي اليوم" : "Today Credit",
					value: `${dailyData.totalCredit.toFixed(2)} ${currencySymbol}`
				},
				{
					label: isAr ? "صافي الربح" : "Profit",
					value: `${dailyData.totalProfit.toFixed(2)} ${currencySymbol}`
				}
			],
			headers: [
				isAr ? "الزبون" : "Customer",
				isAr ? "السلع المشتراة" : "Items",
				isAr ? "المجموع" : "Total"
			],
			rows: dailyData.groups.map((g) => ({
				col1: `${g.customerName} (${g.ordersCount})`,
				col2: g.items.map((i) => `${i.name} ×${i.qty}`).join("، ").slice(0, 48),
				col3: `${g.total.toFixed(2)} ${currencySymbol}`
			})),
			filenamePrefix: "KadiPOS_Daily_Invoice"
		});
		else if (tab === "monthly") exportVoiceInvoicePdf({
			settings,
			currencySymbol,
			title: isAr ? "فاكتورة الشهر الكاملة" : "Monthly Summary Invoice",
			subtitle: monthPrefix,
			kpis: [
				{
					label: isAr ? "مبيعات الشهر" : "Month Sales",
					value: `${monthlyData.totalSales.toFixed(2)} ${currencySymbol}`
				},
				{
					label: isAr ? "المصاريف" : "Expenses",
					value: `${monthlyData.totalExpenses.toFixed(2)} ${currencySymbol}`
				},
				{
					label: isAr ? "تسديد الكريدي" : "Collected",
					value: `${monthlyData.totalPaymentsCollected.toFixed(2)} ${currencySymbol}`
				},
				{
					label: isAr ? "صافي ربح الشهر" : "Net Profit",
					value: `${monthlyData.netProfit.toFixed(2)} ${currencySymbol}`
				}
			],
			headers: [
				isAr ? "اليوم" : "Date",
				isAr ? "الفواتير" : "Orders",
				isAr ? "المجموع والربح" : "Sales / Profit"
			],
			rows: monthlyData.days.map((d) => ({
				col1: d.date,
				col2: `${d.count} ${isAr ? "فواتير" : "orders"}`,
				col3: `${d.sales.toFixed(2)} (${isAr ? "ربح:" : "P:"} ${d.profit.toFixed(0)}) ${currencySymbol}`
			})),
			filenamePrefix: "KadiPOS_Monthly_Invoice"
		});
		else if (customerData) exportVoiceInvoicePdf({
			settings,
			currencySymbol,
			title: isAr ? `فاكتورة الزبون: ${customerData.customer.name}` : `Customer Invoice: ${customerData.customer.name}`,
			subtitle: (/* @__PURE__ */ new Date()).toLocaleDateString("ar-MA"),
			kpis: [
				{
					label: isAr ? "مجموع المشتريات" : "Total Taken",
					value: `${customerData.totalTaken.toFixed(2)} ${currencySymbol}`
				},
				{
					label: isAr ? "شحال خلص" : "Total Paid",
					value: `${customerData.totalPaid.toFixed(2)} ${currencySymbol}`
				},
				{
					label: isAr ? "الباقي بذمته" : "Remaining Debt",
					value: `${customerData.remainingDebt.toFixed(2)} ${currencySymbol}`
				}
			],
			headers: [
				isAr ? "التاريخ" : "Date",
				isAr ? "التفاصيل (شنو خدا / خلص)" : "Details",
				isAr ? "المبلغ" : "Amount"
			],
			rows: customerData.dayEntries.slice(0, 60).map((e) => ({
				col1: e.date.slice(0, 10),
				col2: e.description.slice(0, 52),
				col3: `${e.kind === "payment" ? "-" : "+"}${e.amount.toFixed(2)} ${currencySymbol}`
			})),
			filenamePrefix: `KadiPOS_Customer_${customerData.customer.name}`
		});
	};
	if (!isOpen) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-3xl max-h-[88vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-base font-black",
						children: isAr ? "الفاكتورات الذكية (اليومية / الشهرية / الزبون)" : "Voice & Smart Invoices"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-[11px] text-emerald-300",
						children: [
							settings.storeName,
							" · ",
							(/* @__PURE__ */ new Date()).toLocaleDateString("ar-MA")
						]
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleExportCurrentPdf,
								className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileDown, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "PDF" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => window.print(),
								className: "px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طباعة" : "Print" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: onClose,
								className: "p-1.5 text-slate-400 hover:text-white",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-6 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setTab("daily"),
							className: `px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors ${tab === "daily" ? "bg-emerald-600 text-white" : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "1- فاكتورة اليوم" : "Daily Invoice" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setTab("monthly"),
							className: `px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors ${tab === "monthly" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CalendarDays, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "2- فاكتورة الشهر" : "Monthly Invoice" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setTab("customer"),
							className: `px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors ${tab === "customer" ? "bg-amber-600 text-white" : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "3- فاكتورة الزبون" : "Customer Invoice" })]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex-1 overflow-y-auto p-6 space-y-5",
					children: [
						tab === "daily" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 font-bold",
											children: isAr ? "مجموع اليوم" : "Today Total"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-base font-black font-mono text-emerald-600 mt-0.5",
											children: [
												dailyData.totalSales.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 font-bold",
											children: isAr ? "كريدي اليوم" : "Today Credit"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-base font-black font-mono text-amber-600 mt-0.5",
											children: [
												dailyData.totalCredit.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 font-bold",
											children: isAr ? "ربح اليوم" : "Today Profit"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-base font-black font-mono text-indigo-600 mt-0.5",
											children: [
												dailyData.totalProfit.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 font-bold",
											children: isAr ? "الزبائن / الفواتير" : "Orders"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-base font-black font-mono mt-0.5",
											children: [
												dailyData.groups.length,
												" / ",
												dailyData.count
											]
										})]
									})
								]
							}), dailyData.groups.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-8 text-center text-xs text-slate-500",
								children: isAr ? "لا توجد مبيعات مسجلة لهذا اليوم بعد." : "No sales recorded today yet."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-2.5",
								children: dailyData.groups.map((g, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-sm font-black text-slate-900 dark:text-white",
												children: g.customerName
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-sm font-black font-mono text-emerald-600",
												children: [
													g.total.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex flex-wrap gap-1.5",
											children: g.items.map((it, j) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold",
												children: [
													it.name,
													" ×",
													it.qty,
													" (",
													it.total.toFixed(2),
													" ",
													currencySymbol,
													")"
												]
											}, j))
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[10px] font-mono text-slate-500 flex items-center gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												isAr ? "مؤدى:" : "Cash:",
												" ",
												g.paidCash.toFixed(2),
												" ",
												currencySymbol
											] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												isAr ? "كريدي:" : "Credit:",
												" ",
												g.onCredit.toFixed(2),
												" ",
												currencySymbol
											] })]
										})
									]
								}, idx))
							})]
						}),
						tab === "monthly" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 font-bold",
											children: isAr ? "مبيعات الشهر كامل" : "Monthly Sales"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-base font-black font-mono text-emerald-600 mt-0.5",
											children: [
												monthlyData.totalSales.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 font-bold",
											children: isAr ? "مصاريف الشهر" : "Monthly Expenses"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-base font-black font-mono text-rose-600 mt-0.5",
											children: [
												monthlyData.totalExpenses.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 font-bold",
											children: isAr ? "تسديد الكريدي" : "Credit Collected"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-base font-black font-mono text-blue-600 mt-0.5",
											children: [
												monthlyData.totalPaymentsCollected.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 font-bold",
											children: isAr ? "صافي ربح الشهر" : "Monthly Net Profit"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `text-base font-black font-mono mt-0.5 ${monthlyData.netProfit >= 0 ? "text-emerald-600" : "text-rose-600"}`,
											children: [
												monthlyData.netProfit.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-xs text-start",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
										className: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "p-3 text-start",
												children: isAr ? "التاريخ" : "Date"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "p-3 text-center",
												children: isAr ? "الفواتير" : "Orders"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "p-3 text-end",
												children: isAr ? "المبيعات" : "Sales"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "p-3 text-end",
												children: isAr ? "الربح" : "Profit"
											})
										] })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
										className: "divide-y divide-slate-200 dark:divide-slate-800",
										children: monthlyData.days.map((d) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "p-3 font-mono font-bold",
												children: d.date
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "p-3 text-center font-mono",
												children: d.count
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "p-3 text-end font-mono font-bold text-emerald-600",
												children: [
													d.sales.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "p-3 text-end font-mono font-bold text-indigo-600",
												children: [
													d.profit.toFixed(2),
													" ",
													currencySymbol
												]
											})
										] }, d.date))
									})]
								})
							})]
						}),
						tab === "customer" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-xs font-black text-slate-700 dark:text-slate-300",
									children: isAr ? "اختر الزبون:" : "Select Customer:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
									value: selectedCustomerId,
									onChange: (e) => setSelectedCustomerId(e.target.value),
									className: "px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold min-w-[200px]",
									children: customers.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
										value: c.id,
										children: [
											c.name,
											" (",
											c.balance.toFixed(2),
											" ",
											currencySymbol,
											")"
										]
									}, c.id))
								})]
							}), customerData && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] font-bold text-slate-500",
											children: isAr ? "مجموع ما أخذه (السلع)" : "Total Taken"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-lg font-black font-mono text-slate-900 dark:text-white mt-0.5",
											children: [
												customerData.totalTaken.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-300",
											children: isAr ? "شحال خلص (المدفوع)" : "Total Paid"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-lg font-black font-mono text-emerald-600 mt-0.5",
											children: [
												customerData.totalPaid.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] font-bold text-rose-700 dark:text-rose-300",
											children: isAr ? "الباقي كيسالني / بذمته" : "Remaining Balance"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-lg font-black font-mono text-rose-600 mt-0.5",
											children: [
												customerData.remainingDebt.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
									className: "text-xs font-black text-slate-700 dark:text-slate-300",
									children: isAr ? "التفاصيل نهار بنهار:" : "Day-by-Day History:"
								}), customerData.dayEntries.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "p-6 text-center text-xs text-slate-500",
									children: isAr ? "لا توجد معاملات مسجلة لهذا الزبون بعد." : "No history yet."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden",
									children: customerData.dayEntries.map((e, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 flex items-center justify-between gap-3 text-xs bg-white dark:bg-slate-900",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-bold text-slate-900 dark:text-white truncate",
												children: e.description
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[10px] font-mono text-slate-500",
												children: [
													new Date(e.date).toLocaleString("ar-MA"),
													" ",
													e.method ? `· ${e.method}` : ""
												]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `font-mono font-black shrink-0 ${e.kind === "payment" ? "text-emerald-600" : "text-rose-600"}`,
											children: [
												e.kind === "payment" ? "-" : "+",
												e.amount.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}, i))
								})]
							})] })]
						})
					]
				})
			]
		})
	});
};
// src/components/voice/VoiceAssistantModal.tsx
var EXAMPLE_COMMANDS = [
	"شحال ربحت اليوم وشنو تنصحني؟",
	"محمد خدا التيد ب 100 ريال",
	"فاطمة خدات حليب ب 5 درهم وخبز ب 3 درهم",
	"التيد شريتو ب 60 ريال",
	"محمد خلص 100 ريال",
	"زيد سلعة جديدة عصير ب 10 درهم",
	"زيد زبون جديد رشيد بنعلي",
	"زيد تصويرة ل التيد",
	"عطيني فاكتورة اليوم"
];
var VoiceAssistantModal = () => {
	const { products, categories, customers, orders, expenses, settings, cpuSettings, cpuRecords, zakatSummary, recordVoiceSale, updateProductPurchaseCostAndRecalculateProfit, settleCustomerCredit, addCustomer, addProduct, updateProduct, addActivityLog, currentUser, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [isOpen, setIsOpen] = (0, import_react.useState)(false);
	const [commandText, setCommandText] = (0, import_react.useState)("");
	const [isListeningSpeech, setIsListeningSpeech] = (0, import_react.useState)(false);
	const [isRecordingAudio, setIsRecordingAudio] = (0, import_react.useState)(false);
	const [isProcessing, setIsProcessing] = (0, import_react.useState)(false);
	const [autoSpeakReply, setAutoSpeakReply] = (0, import_react.useState)(true);
	const [speakingLogId, setSpeakingLogId] = (0, import_react.useState)(null);
	const [statusError, setStatusError] = (0, import_react.useState)(null);
	const [logs, setLogs] = (0, import_react.useState)(() => {
		try {
			const saved = localStorage.getItem("kadi_pos_voice_logs_v1");
			return saved ? JSON.parse(saved) : [];
		} catch {
			return [];
		}
	});
	(0, import_react.useEffect)(() => {
		try {
			localStorage.setItem("kadi_pos_voice_logs_v1", JSON.stringify(logs.slice(0, 50)));
		} catch {}
	}, [logs]);
	const [cameraModalState, setCameraModalState] = (0, import_react.useState)({ open: false });
	const [invoiceModalState, setInvoiceModalState] = (0, import_react.useState)({
		open: false,
		tab: "daily"
	});
	const speechRecRef = (0, import_react.useRef)(null);
	const mediaRecorderRef = (0, import_react.useRef)(null);
	const audioChunksRef = (0, import_react.useRef)([]);
	const mediaStreamRef = (0, import_react.useRef)(null);
	const hasWebSpeech = typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
	(0, import_react.useEffect)(() => {
		const handleToggle = () => setIsOpen((prev) => !prev);
		window.addEventListener("kadi:toggle-voice-assistant", handleToggle);
		return () => window.removeEventListener("kadi:toggle-voice-assistant", handleToggle);
	}, []);
	(0, import_react.useEffect)(() => {
		if (!isOpen) {
			stopAiSpeech();
			setSpeakingLogId(null);
			try {
				speechRecRef.current?.stop();
			} catch {}
			setIsListeningSpeech(false);
			if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") mediaRecorderRef.current.stop();
			if (mediaStreamRef.current) {
				mediaStreamRef.current.getTracks().forEach((t) => t.stop());
				mediaStreamRef.current = null;
			}
			setIsRecordingAudio(false);
		}
	}, [isOpen]);
	(0, import_react.useEffect)(() => {
		return () => {
			stopAiSpeech();
		};
	}, []);
	const triggerSpeakLog = (0, import_react.useCallback)((text, logId) => {
		speakAiText(text, language, {
			onStart: () => setSpeakingLogId(logId),
			onEnd: () => setSpeakingLogId((curr) => curr === logId ? null : curr)
		});
	}, [language]);
	const appendLog = (0, import_react.useCallback)((entry) => {
		const id = `vlog-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
		setLogs((prev) => [{
			...entry,
			id,
			time: (/* @__PURE__ */ new Date()).toLocaleTimeString("ar-MA", {
				hour: "2-digit",
				minute: "2-digit"
			})
		}, ...prev.slice(0, 14)]);
		if (autoSpeakReply && entry.status === "success" && entry.summary) triggerSpeakLog(entry.summary, id);
		return id;
	}, [autoSpeakReply, triggerSpeakLog]);
	const answerSpokenQuestion = (0, import_react.useCallback)(async (question) => {
		const completed = orders.filter((o) => o.status !== "refunded");
		const salesReport = calculateSalesReport(completed, products);
		const totalRevenue = salesReport.totalAmount;
		const totalGrossProfit = salesReport.totalProfit;
		const totalExpenses = computeExpenseMetrics(expenses).operatingAllTimeTotal;
		const totalReceivables = customers.reduce((s, c) => s + (c.balance > 0 ? c.balance : 0), 0);
		const unpaidCpuTotal = cpuRecords.filter((r) => r.status !== "paid").reduce((s, r) => s + r.totalDue, 0);
		const criticalLowStockCount = products.filter((p) => p.lowStockThreshold > 0 && p.stock <= p.lowStockThreshold * .2).length;
		const storeSummary = {
			storeName: settings.storeName,
			currencySymbol,
			completedOrdersCount: salesReport.totalInvoices,
			totalRevenue: Number(totalRevenue.toFixed(2)),
			totalGrossProfit: Number(totalGrossProfit.toFixed(2)),
			totalExpenses: Number(totalExpenses.toFixed(2)),
			netProfitBeforeTax: Number((totalGrossProfit - totalExpenses).toFixed(2)),
			criticalLowStockCount,
			customerCreditReceivables: Number(totalReceivables.toFixed(2)),
			annualPatenteTax: cpuSettings.annualPatenteTax || 0,
			unpaidCpuTotal: Number(unpaidCpuTotal.toFixed(2)),
			zakatDueAmount: Number(zakatSummary.zakatDue.toFixed(2))
		};
		try {
			const res = await fetch("/api/ai/chat", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					question,
					history: [],
					storeSummary,
					language,
					mode: "advisor"
				})
			});
			const parsed = await safeParseJsonResponse(res);
			if (res.ok && !parsed.isNonJson && parsed.data?.reply?.trim()) {
				appendLog({
					transcript: question,
					summary: parsed.data.reply.trim(),
					status: "success"
				});
				setCommandText("");
				return;
			}
		} catch {}
		const fallbackReply = isAr ? `ملخص متجرك الآن: المبيعات الإجمالية ${storeSummary.totalRevenue} ${currencySymbol} (${completed.length} فاتورة)، صافي الربح قبل الضريبة ${storeSummary.netProfitBeforeTax} ${currencySymbol}، ديون الكريدي ${storeSummary.customerCreditReceivables} ${currencySymbol}، والسلع في المخزون الحرج ${criticalLowStockCount} صنف.` : `Live store summary: Revenue ${storeSummary.totalRevenue} ${currencySymbol} (${completed.length} orders), net profit ${storeSummary.netProfitBeforeTax} ${currencySymbol}, customer credit ${storeSummary.customerCreditReceivables} ${currencySymbol}, critical stock items: ${criticalLowStockCount}.`;
		appendLog({
			transcript: question,
			summary: fallbackReply,
			status: "success"
		});
		setCommandText("");
	}, [
		orders,
		expenses,
		customers,
		cpuRecords,
		products,
		settings.storeName,
		currencySymbol,
		cpuSettings.annualPatenteTax,
		zakatSummary.zakatDue,
		language,
		appendLog,
		isAr
	]);
	const applyParsedCommand = (0, import_react.useCallback)((cmd, spokenTranscript) => {
		const riyalBadge = cmd.originalCurrency === "riyal" && cmd.originalAmount && cmd.amountDirham ? `${cmd.originalAmount} ريال = ${cmd.amountDirham.toFixed(2)} ${currencySymbol}` : void 0;
		switch (cmd.intent) {
			case "record_sale": {
				const validItems = (cmd.items || []).filter((it) => Boolean(it.productName?.trim()));
				const hasMulti = validItems.length > 0;
				const totalDirham = hasMulti ? Number(validItems.reduce((s, it) => s + (it.amountDirham || 0), 0).toFixed(2)) : cmd.amountDirham || 0;
				const res = recordVoiceSale({
					customerName: cmd.customerName || "زبون عام",
					productName: cmd.productName || validItems[0]?.productName || "سلعة جديدة",
					priceDirham: totalDirham,
					quantity: cmd.quantity || 1,
					items: hasMulti ? validItems.map((it) => ({
						productName: it.productName,
						priceDirham: it.amountDirham || 0,
						quantity: it.quantity || 1
					})) : void 0,
					paymentMethod: cmd.paymentMethod || "credit",
					note: `تسجيل صوتي: ${spokenTranscript}`
				});
				const prodTag = res.createdProductsCount > 0 ? res.createdProductsCount === 1 ? " (سلعة جديدة أضيفت تلقائياً)" : ` (${res.createdProductsCount} سلع جديدة أضيفت تلقائياً)` : "";
				const custTag = res.createdCustomer ? " (زبون جديد)" : "";
				const itemsLabel = res.order.items.map((it) => `${it.productName}${it.quantity !== 1 ? ` ×${it.quantity}` : ""}`).join(" + ");
				appendLog({
					transcript: spokenTranscript,
					summary: `${res.customer.name}${custTag} أخذ "${itemsLabel}"${prodTag} بمبلغ ${res.order.grandTotal.toFixed(2)} ${currencySymbol} (${res.order.paymentMethod === "credit" ? "كريدي" : "نقداً"})`,
					conversionBadge: riyalBadge,
					status: "success"
				});
				setCommandText("");
				return;
			}
			case "add_product": {
				const cleanProd = (cmd.productName || "").trim();
				if (!cleanProd) {
					setStatusError(isAr ? "المرجو ذكر اسم السلعة لإضافتها. مثال: \"زيد سلعة عصير برتقال ب 10 درهم\"" : "Please mention the product name to register.");
					return;
				}
				const existingProd = matchEntityByName(products, cleanProd);
				if (existingProd) {
					if (cmd.amountDirham && cmd.amountDirham > 0) updateProduct(existingProd.id, { price: cmd.amountDirham });
					appendLog({
						transcript: spokenTranscript,
						summary: cmd.amountDirham ? `✓ تم تحديث سعر "${existingProd.name}" إلى ${cmd.amountDirham.toFixed(2)} ${currencySymbol}` : `✓ السلعة "${existingProd.name}" مسجلة مسبقاً في المخزون`,
						conversionBadge: riyalBadge,
						status: "success"
					});
				} else {
					const price = cmd.amountDirham && cmd.amountDirham > 0 ? cmd.amountDirham : 10;
					addProduct({
						name: cleanProd,
						nameEn: cleanProd,
						sku: `VC-${Date.now().toString().slice(-5)}`,
						barcode: "",
						categoryId: categories[0]?.id || "cat-1",
						price,
						costPrice: 0,
						stock: 20,
						lowStockThreshold: 5,
						unitType: "piece"
					});
					appendLog({
						transcript: spokenTranscript,
						summary: `✓ تمت إضافة السلعة الجديدة "${cleanProd}" (${price.toFixed(2)} ${currencySymbol})`,
						conversionBadge: riyalBadge,
						status: "success"
					});
				}
				setCommandText("");
				return;
			}
			case "add_customer": {
				const cleanCust = (cmd.customerName || "").trim();
				if (!cleanCust) {
					setStatusError(isAr ? "المرجو ذكر اسم الزبون لتسجيله. مثال: \"زيد زبون جديد رشيد بنعلي\"" : "Please specify the customer name to add.");
					return;
				}
				const existingCust = matchEntityByName(customers, cleanCust);
				if (existingCust) appendLog({
					transcript: spokenTranscript,
					summary: `✓ الزبون "${existingCust.name}" مسجل مسبقاً في كناش الكريدي`,
					status: "success"
				});
				else {
					const created = addCustomer({
						name: cleanCust,
						phone: "",
						notes: "تم تسجيله عبر التسجيل الصوتي"
					});
					appendLog({
						transcript: spokenTranscript,
						summary: `✓ تم تسجيل الزبون الجديد "${created.name}" في كناش الكريدي`,
						status: "success"
					});
				}
				setCommandText("");
				return;
			}
			case "record_payment": {
				if (!cmd.amountDirham || cmd.amountDirham <= 0 || !cmd.customerName) {
					setStatusError(isAr ? "المرجو ذكر اسم الزبون والمبلغ. مثال: \"محمد خلص 200 ريال\"" : "Please specify customer name and payment amount.");
					return;
				}
				let targetCust = matchEntityByName(customers, cmd.customerName);
				if (!targetCust) targetCust = addCustomer({
					name: cmd.customerName.trim(),
					phone: "",
					notes: "تم إنشاؤه تلقائياً عند تسديد صوتي"
				});
				const payRes = settleCustomerCredit(targetCust.id, cmd.amountDirham, `تسديد صوتي: ${spokenTranscript}`);
				if (!payRes.success) {
					setStatusError(payRes.message || (isAr ? "تعذر تسجيل الدفعة" : "Payment failed"));
					appendLog({
						transcript: spokenTranscript,
						summary: payRes.message || "تعذر تسجيل الدفعة",
						conversionBadge: riyalBadge,
						status: "error"
					});
					return;
				}
				appendLog({
					transcript: spokenTranscript,
					summary: `✓ تم تسجيل تسديد ${cmd.amountDirham.toFixed(2)} ${currencySymbol} من الزبون "${targetCust.name}"`,
					conversionBadge: riyalBadge,
					status: "success"
				});
				setCommandText("");
				return;
			}
			case "set_cost_price": {
				if (!cmd.amountDirham || cmd.amountDirham <= 0 || !cmd.productName) {
					setStatusError(isAr ? "المرجو ذكر اسم السلعة وثمن الشراء. مثال: \"التيد شريتو ب 60 ريال\"" : "Please specify product name and purchase cost.");
					return;
				}
				const costRes = updateProductPurchaseCostAndRecalculateProfit(cmd.productName, cmd.amountDirham);
				appendLog({
					transcript: spokenTranscript,
					summary: `✓ تم تحديث ثمن الشراء لـ "${costRes.product.name}" إلى ${costRes.product.costPrice.toFixed(2)} ${currencySymbol} — ربح الوحدة: ${costRes.unitProfit.toFixed(2)} ${currencySymbol} (${costRes.marginPct}%)`,
					conversionBadge: riyalBadge,
					status: "success"
				});
				setCommandText("");
				return;
			}
			case "capture_photo":
				setCameraModalState({
					open: true,
					productName: cmd.productName
				});
				appendLog({
					transcript: spokenTranscript,
					summary: cmd.productName ? `📷 تم فتح الكاميرا لإضافة صورة لسلعة "${cmd.productName}"` : "📷 تم فتح الكاميرا لتصوير السلعة",
					status: "success"
				});
				setCommandText("");
				return;
			case "invoice_daily":
				setInvoiceModalState({
					open: true,
					tab: "daily"
				});
				appendLog({
					transcript: spokenTranscript,
					summary: "📄 تم عرض فاكتورة اليوم حسب الزبائن",
					status: "success"
				});
				setCommandText("");
				return;
			case "invoice_monthly":
				setInvoiceModalState({
					open: true,
					tab: "monthly"
				});
				appendLog({
					transcript: spokenTranscript,
					summary: "📊 تم عرض فاكتورة الشهر الكاملة",
					status: "success"
				});
				setCommandText("");
				return;
			case "invoice_customer":
				setInvoiceModalState({
					open: true,
					tab: "customer",
					customerName: cmd.customerName
				});
				appendLog({
					transcript: spokenTranscript,
					summary: cmd.customerName ? `🧾 تم عرض فاكتورة الزبون "${cmd.customerName}" نهار بنهار` : "🧾 تم عرض صفحة فاكتورة الزبون",
					status: "success"
				});
				setCommandText("");
				return;
			case "ask_ai": {
				const question = (cmd.transcript || spokenTranscript || "").trim();
				if (question) answerSpokenQuestion(question);
				return;
			}
			default: {
				const cleanNote = (cmd.explanation || spokenTranscript || "").trim();
				if (!cleanNote) return;
				addActivityLog({
					category: "system",
					title: isAr ? "تسجيل صوتي حر" : "Voice Note",
					description: cleanNote,
					actor: currentUser.name,
					actorRole: currentUser.role,
					amount: cmd.amountDirham,
					severity: "info"
				});
				appendLog({
					transcript: spokenTranscript,
					summary: isAr ? `🎙️ تم حفظ التسجيل الصوتي: "${cleanNote}"` : `🎙️ Voice note saved: "${cleanNote}"`,
					conversionBadge: riyalBadge,
					status: "success"
				});
				setCommandText("");
				return;
			}
		}
	}, [
		isAr,
		currencySymbol,
		products,
		categories,
		recordVoiceSale,
		customers,
		addCustomer,
		addProduct,
		updateProduct,
		addActivityLog,
		currentUser,
		settleCustomerCredit,
		updateProductPurchaseCostAndRecalculateProfit,
		appendLog,
		answerSpokenQuestion
	]);
	const executeVoiceInput = (0, import_react.useCallback)(async (payload) => {
		const trimmedText = payload.transcript?.trim() || "";
		if (!trimmedText && !payload.audioBase64) return;
		setIsProcessing(true);
		setStatusError(null);
		try {
			const res = await fetch("/api/ai/voice-command", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					transcript: trimmedText || void 0,
					audioBase64: payload.audioBase64,
					audioMimeType: payload.audioMimeType,
					existingProducts: products.map((p) => p.name),
					existingCustomers: customers.map((c) => c.name)
				})
			});
			if (res.ok) {
				const serverCmd = (await safeParseJsonResponse(res)).data?.command;
				const finalTranscript = serverCmd?.transcript || trimmedText || "تسجيل صوتي";
				if (serverCmd && serverCmd.intent && serverCmd.intent !== "unknown") {
					applyParsedCommand(serverCmd, finalTranscript);
					return;
				}
				if (finalTranscript) {
					const localFallback = parseDarijaVoiceFallback(finalTranscript);
					applyParsedCommand(localFallback, finalTranscript);
					return;
				}
			}
		} catch {} finally {
			setIsProcessing(false);
		}
		if (trimmedText) {
			const fallbackCmd = parseDarijaVoiceFallback(trimmedText);
			applyParsedCommand(fallbackCmd, trimmedText);
		} else setStatusError(isAr ? "تعذر تفريغ التسجيل الصوتي عبر الخادم. يمكنك استخدام زر التحدث المباشر أو الكتابة." : "Could not transcribe audio clip via server. Try live mic or typing.");
	}, [
		products,
		customers,
		applyParsedCommand,
		isAr
	]);
	const handleToggleWebSpeech = () => {
		setStatusError(null);
		if (isListeningSpeech) {
			try {
				speechRecRef.current?.stop();
			} catch {}
			setIsListeningSpeech(false);
			return;
		}
		const SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
		if (!SpeechCtor) {
			setStatusError(isAr ? "التعرف الصوتي المباشر غير مدعوم هنا — استخدم \"تسجيل صوتي لـ Gemini\" بجانبه." : "Web Speech API unavailable here — use Gemini Audio Record instead.");
			return;
		}
		try {
			const rec = new SpeechCtor();
			rec.lang = "ar-MA";
			rec.continuous = true;
			rec.interimResults = true;
			let latestFinal = "";
			let latestCombined = "";
			rec.onresult = (evt) => {
				let combined = "";
				for (let i = 0; i < evt.results.length; i += 1) {
					const item = evt.results[i];
					combined += `${item[0].transcript} `;
					if (item.isFinal) latestFinal = combined.trim();
				}
				latestCombined = combined.trim();
				setCommandText(latestCombined);
			};
			rec.onerror = (evt) => {
				setIsListeningSpeech(false);
				if (evt.error === "not-allowed") setStatusError(isAr ? "المرجو السماح بإذن الميكروفون في المتصفح." : "Microphone permission denied.");
			};
			rec.onend = () => {
				setIsListeningSpeech(false);
				const toExecute = latestFinal || latestCombined;
				if (toExecute) executeVoiceInput({ transcript: toExecute });
			};
			speechRecRef.current = rec;
			rec.start();
			setIsListeningSpeech(true);
		} catch {
			setIsListeningSpeech(false);
			setStatusError(isAr ? "تعذر تشغيل الميكروفون المباشر." : "Failed to start microphone.");
		}
	};
	const handleToggleAudioRecorder = async () => {
		setStatusError(null);
		if (isRecordingAudio) {
			if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") mediaRecorderRef.current.stop();
			setIsRecordingAudio(false);
			return;
		}
		try {
			if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
				setStatusError(isAr ? "تسجيل الصوت غير مدعوم في هذا المتصفح." : "Audio recording is unsupported.");
				return;
			}
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			mediaStreamRef.current = stream;
			audioChunksRef.current = [];
			const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
			const recorder = new MediaRecorder(stream, { mimeType });
			recorder.ondataavailable = (ev) => {
				if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
			};
			recorder.onstop = () => {
				stream.getTracks().forEach((t) => t.stop());
				mediaStreamRef.current = null;
				const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
				const reader = new FileReader();
				reader.onloadend = () => {
					const base64 = reader.result.split(",")[1];
					if (base64) executeVoiceInput({
						audioBase64: base64,
						audioMimeType: blob.type || "audio/webm"
					});
				};
				reader.readAsDataURL(blob);
			};
			mediaRecorderRef.current = recorder;
			recorder.start();
			setIsRecordingAudio(true);
		} catch {
			setStatusError(isAr ? "تعذر الوصول للميكروفون." : "Microphone access denied.");
			setIsRecordingAudio(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		isOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "fixed top-16 end-4 z-[55] w-[calc(100vw-2rem)] sm:w-[440px] max-h-[82vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-top-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-4 py-3 bg-gradient-to-r from-emerald-900 via-slate-900 to-teal-900 text-white flex items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-4 h-4 text-emerald-300" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-xs font-black tracking-wide",
						children: isAr ? "المساعد الصوتي (Kadi Voice & AI)" : "Kadi Voice & AI Assistant"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[10px] text-emerald-200/90",
						children: isAr ? "هضر بالدارجة · يجيبك بالصوت والكتابة" : "Speak Darija · Voice & Text Replies"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1",
					children: [
						speakingLogId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								stopAiSpeech();
								setSpeakingLogId(null);
							},
							title: isAr ? "إيقاف الصوت" : "Stop Audio",
							className: "p-1.5 rounded-lg bg-rose-500/80 hover:bg-rose-600 text-white",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "w-3.5 h-3.5 fill-current" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								const next = !autoSpeakReply;
								setAutoSpeakReply(next);
								if (!next) {
									stopAiSpeech();
									setSpeakingLogId(null);
								}
							},
							title: autoSpeakReply ? isAr ? "كتم الرد الصوتي" : "Mute Voice Reply" : isAr ? "تفعيل الرد الصوتي" : "Enable Voice Reply",
							className: `p-1.5 rounded-lg transition-colors ${autoSpeakReply ? "bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/40" : "text-slate-300 hover:bg-white/10"}`,
							children: autoSpeakReply ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "w-4 h-4" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setIsOpen(false),
							className: "p-1 text-slate-300 hover:text-white rounded-lg",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})
					]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 overflow-y-auto p-4 space-y-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-3 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bot, { className: "w-4 h-4 shrink-0 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "✓ تسجيل حر أو سؤال مباشر بالصوت — يجيبك الذكاء الاصطناعي فوراً بالصوت والكتابة!" : "✓ Speak commands or ask store questions — AI replies with both voice and text!" })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isProcessing || isRecordingAudio,
							onClick: handleToggleWebSpeech,
							className: `py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-2 transition-all border ${isListeningSpeech ? "bg-rose-600 text-white border-rose-500 animate-pulse shadow-lg shadow-rose-500/30" : hasWebSpeech ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500" : "bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed"}`,
							children: [isListeningSpeech ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MicOff, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isListeningSpeech ? isAr ? "وقف الاستماع..." : "Stop Listening" : isAr ? "تحدث الآن (مباشر)" : "Live Speak" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isProcessing || isListeningSpeech,
							onClick: handleToggleAudioRecorder,
							className: `py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-2 transition-all border ${isRecordingAudio ? "bg-amber-600 text-white border-amber-500 animate-pulse shadow-lg shadow-amber-500/30" : "bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white border-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Radio, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isRecordingAudio ? isAr ? "إنهاء وإرسال الصوت" : "Finish & Send" : isAr ? "تسجيل لـ Gemini" : "Record Clip" })]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: (e) => {
							e.preventDefault();
							executeVoiceInput({ transcript: commandText });
						},
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: commandText,
							onChange: (e) => setCommandText(e.target.value),
							placeholder: isAr ? "مثال: محمد خدا التيد ب 100 ريال..." : "Say or type: Mohamed took Tide for 100 riyal...",
							className: "flex-1 px-3.5 py-2.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							disabled: isProcessing || !commandText.trim(),
							className: "px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5",
							children: [isProcessing ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تنفيذ" : "Run" })]
						})]
					}),
					statusError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-start gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-4 h-4 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: statusError })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 sm:grid-cols-4 gap-1.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setInvoiceModalState({
									open: true,
									tab: "daily"
								}),
								className: "px-2.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[11px] font-black flex items-center justify-center gap-1 hover:bg-emerald-100",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فاكتورة اليوم" : "Daily" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setInvoiceModalState({
									open: true,
									tab: "monthly"
								}),
								className: "px-2.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 text-[11px] font-black flex items-center justify-center gap-1 hover:bg-indigo-100",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CalendarDays, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فاكتورة الشهر" : "Monthly" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setInvoiceModalState({
									open: true,
									tab: "customer"
								}),
								className: "px-2.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-[11px] font-black flex items-center justify-center gap-1 hover:bg-amber-100",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فاكتورة زبون" : "Customer" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setCameraModalState({ open: true }),
								className: "px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-black flex items-center justify-center gap-1 hover:bg-slate-200",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصوير سلعة" : "Camera" })]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[10px] font-black text-slate-500 flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3 h-3 text-emerald-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أمثلة بالدارجة (اضغط للتجربة فوراً):" : "Darija Examples (tap to test):" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap gap-1.5",
							children: EXAMPLE_COMMANDS.map((ex) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setCommandText(ex);
									executeVoiceInput({ transcript: ex });
								},
								className: "px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 transition-colors",
								children: ex
							}, ex))
						})]
					}),
					logs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[11px] font-black text-slate-500 flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سجل الأوامر المنفذة:" : "Executed Commands:" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-2 max-h-48 overflow-y-auto",
							children: logs.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `p-2.5 rounded-xl border text-[11px] space-y-1 ${item.status === "success" ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60" : "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 text-[10px] text-slate-500 font-mono",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "truncate",
											children: [
												"« ",
												item.transcript,
												" »"
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1.5 shrink-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => {
													if (speakingLogId === item.id) {
														stopAiSpeech();
														setSpeakingLogId(null);
													} else triggerSpeakLog(item.summary, item.id);
												},
												title: speakingLogId === item.id ? isAr ? "إيقاف" : "Stop" : isAr ? "استماع" : "Listen",
												className: `p-1 rounded-md transition-colors ${speakingLogId === item.id ? "bg-rose-600 text-white" : "bg-white dark:bg-slate-800 text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-800"}`,
												children: speakingLogId === item.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "w-3 h-3 fill-current" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3 h-3" })
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.time })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-bold text-slate-900 dark:text-white flex items-start gap-1.5 whitespace-pre-wrap leading-relaxed",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: `w-3.5 h-3.5 shrink-0 mt-0.5 ${item.status === "success" ? "text-emerald-600" : "text-rose-500"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.summary })]
									}),
									item.conversionBadge && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "inline-block px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 font-mono text-[10px] font-black",
										children: ["💱 ", item.conversionBadge]
									})
								]
							}, item.id))
						})]
					})
				]
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VoiceCameraModal, {
			isOpen: cameraModalState.open,
			initialProductName: cameraModalState.productName,
			onClose: () => setCameraModalState({ open: false }),
			onSaved: (productName) => {
				appendLog({
					transcript: `تصويرة لـ ${productName}`,
					summary: `✓ تم حفظ الصورة بنجاح على السلعة "${productName}"`,
					status: "success"
				});
			}
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VoiceInvoicesModal, {
			isOpen: invoiceModalState.open,
			initialTab: invoiceModalState.tab,
			initialCustomerName: invoiceModalState.customerName,
			onClose: () => setInvoiceModalState((prev) => ({
				...prev,
				open: false
			}))
		})
	] });
};
export { VoiceAssistantModal };
