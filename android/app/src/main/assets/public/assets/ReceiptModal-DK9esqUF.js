import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { Mn as calculateOrderSalesMetrics, at as cleanPhoneForWhatsApp, cn as playSound, kn as buildProductCostMap, n as usePos, sn as generateQRMatrix, st as openExternalLinkSafely } from "./PosContext-Dmm9MgFt.js";
import { t as getT } from "./translations-jEJC4bAN.js";
import { K as bluetoothPrinter, _ as buildOrderWhatsAppSummaryText, w as generateAndDownloadDetailedInvoicePdf, y as downloadAndSendInvoiceViaWhatsApp } from "./index-BVQnimW_.js";
import { t as BluetoothPrinterModal } from "./BluetoothPrinterModal-DJ2skAeb.js";
import { H as Share2, Lt as LoaderCircle, S as TrendingUp, Tn as Download, Zn as Check, fr as Bluetooth, h as UserCheck, it as Printer, kt as MessageCircle, lt as Phone, ot as Plus, pn as FileText, r as X } from "./vendor-ui-BYzNiyuv.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/pos/ReceiptModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ReceiptModal = ({ order, onClose, initialViewMode = "thermal" }) => {
	const { settings, updateSettings, currencySymbol, language, customers, products, addCustomer, linkCustomerToOrder } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [viewMode, setViewMode] = (0, import_react.useState)(initialViewMode);
	const [paperWidth, setPaperWidth] = (0, import_react.useState)(settings.receiptPaperWidth || "80mm");
	const [showMerchantProfit, setShowMerchantProfit] = (0, import_react.useState)(false);
	const [btPrinterState, setBtPrinterState] = (0, import_react.useState)(() => bluetoothPrinter.getState());
	const [showBtPrinterModal, setShowBtPrinterModal] = (0, import_react.useState)(false);
	const [btFeedback, setBtFeedback] = (0, import_react.useState)(null);
	const [downloadingPdf, setDownloadingPdf] = (0, import_react.useState)(false);
	const [sendingWaPdf, setSendingWaPdf] = (0, import_react.useState)(false);
	const [linkedCustomer, setLinkedCustomer] = (0, import_react.useState)(null);
	const [waPhoneInput, setWaPhoneInput] = (0, import_react.useState)("");
	const [showQuickRegForm, setShowQuickRegForm] = (0, import_react.useState)(false);
	const [quickRegName, setQuickRegName] = (0, import_react.useState)("");
	const [quickRegPhone, setQuickRegPhone] = (0, import_react.useState)("");
	const effectiveOrder = (0, import_react.useMemo)(() => {
		if (!linkedCustomer) return order;
		return {
			...order,
			customerId: linkedCustomer.id,
			customerName: linkedCustomer.name,
			customerPhone: linkedCustomer.phone
		};
	}, [order, linkedCustomer]);
	const initialOrderPhone = (0, import_react.useMemo)(() => {
		if (order.customerPhone) return order.customerPhone;
		if (order.customerId) return customers.find((c) => c.id === order.customerId)?.phone || "";
		return "";
	}, [
		order.customerPhone,
		order.customerId,
		customers
	]);
	const matchedCustomerByPhone = (0, import_react.useMemo)(() => {
		const digits = waPhoneInput.replace(/\D+/g, "");
		if (digits.length < 6) return null;
		return customers.find((c) => {
			const cDigits = (c.phone || "").replace(/\D+/g, "");
			return cDigits.length >= 6 && (cDigits === digits || cDigits.endsWith(digits) || digits.endsWith(cDigits));
		}) || null;
	}, [waPhoneInput, customers]);
	const waDigits = waPhoneInput.replace(/\D+/g, "");
	const isUnregisteredPhoneEntered = waDigits.length >= 6 && !matchedCustomerByPhone;
	const resolvedCustomerPhone = (0, import_react.useMemo)(() => {
		if (linkedCustomer?.phone) return linkedCustomer.phone;
		if (matchedCustomerByPhone?.phone) return matchedCustomerByPhone.phone;
		if (waPhoneInput.trim()) return waPhoneInput.trim();
		return initialOrderPhone;
	}, [
		linkedCustomer,
		matchedCustomerByPhone,
		waPhoneInput,
		initialOrderPhone
	]);
	(0, import_react.useEffect)(() => {
		setViewMode(initialViewMode);
		setLinkedCustomer(null);
		setShowQuickRegForm(false);
		setQuickRegName("");
		setQuickRegPhone("");
		setWaPhoneInput(initialOrderPhone);
	}, [
		initialViewMode,
		order.id,
		initialOrderPhone
	]);
	(0, import_react.useEffect)(() => {
		return bluetoothPrinter.subscribe(setBtPrinterState);
	}, []);
	const qrMatrix = (0, import_react.useMemo)(() => {
		return generateQRMatrix(order.zatcaQrString || order.orderNumber, 25);
	}, [order]);
	const orderSalesMetrics = (0, import_react.useMemo)(() => {
		const costMap = buildProductCostMap(products);
		const metrics = calculateOrderSalesMetrics(order, costMap);
		const pct = metrics.amount > 0 ? (metrics.profit / metrics.amount * 100).toFixed(1) : "0.0";
		return {
			...metrics,
			profitPercent: pct
		};
	}, [order, products]);
	const taxLabel = (0, import_react.useMemo)(() => {
		if (!order.taxTotal || order.taxTotal <= 0) return `${t.vat_tax} (0%)`;
		const taxableBase = Math.max(.01, order.subtotal - (order.discountTotal || 0));
		const rate = Math.round(order.taxTotal / taxableBase * 1e3) / 10;
		return rate > 0 ? `${t.vat_tax} (${rate}%)` : t.vat_tax;
	}, [
		order.taxTotal,
		order.subtotal,
		order.discountTotal,
		t.vat_tax
	]);
	const paymentMethodLabel = (0, import_react.useMemo)(() => {
		const method = effectiveOrder.paymentMethod;
		if (method === "cash") return isAr ? "نقداً (كاش)" : isFr ? "Espèces" : "Cash";
		if (method === "card") return isAr ? "بطاقة بنكية" : isFr ? "Carte bancaire" : "Card";
		if (method === "credit") return isAr ? "بالكريدي (آجل)" : isFr ? "Crédit" : "Credit";
		if (method === "split") return isAr ? "دفع مجزأ" : isFr ? "Paiement mixte" : "Split";
		return String(method || "").toUpperCase();
	}, [
		effectiveOrder.paymentMethod,
		isAr,
		isFr
	]);
	const totalItemsQty = (0, import_react.useMemo)(() => order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0), [order.items]);
	const handlePrint = () => {
		window.print();
	};
	const executeBluetoothPrint = async () => {
		setBtFeedback(null);
		const res = await bluetoothPrinter.printOrderReceipt(effectiveOrder, {
			...settings,
			receiptPaperWidth: paperWidth
		}, currencySymbol, language);
		if (res.success) {
			playSound("success");
			setBtFeedback({
				ok: true,
				msg: isAr ? `✅ تمت طباعة الفاتورة عبر البلوتوث (${paperWidth})` : `✅ Printed via Bluetooth (${paperWidth})`
			});
		} else {
			playSound("error");
			setBtFeedback({
				ok: false,
				msg: res.error || (isAr ? "فشل الطباعة عبر البلوتوث" : "Bluetooth print failed")
			});
		}
		setTimeout(() => setBtFeedback(null), 4e3);
	};
	const handleBluetoothPrintClick = async () => {
		if (!bluetoothPrinter.isConnected()) {
			setShowBtPrinterModal(true);
			return;
		}
		await executeBluetoothPrint();
	};
	const handleWhatsAppShare = (phoneOverride, orderOverride) => {
		const targetOrder = orderOverride || effectiveOrder;
		const cleanPhone = cleanPhoneForWhatsApp(phoneOverride || resolvedCustomerPhone);
		const summaryText = buildOrderWhatsAppSummaryText(targetOrder, settings, currencySymbol, language);
		const url = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(summaryText)}` : `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
		openExternalLinkSafely(url);
	};
	const handleDownloadDetailedPdf = () => {
		if (downloadingPdf) return;
		setDownloadingPdf(true);
		setBtFeedback(null);
		try {
			const res = generateAndDownloadDetailedInvoicePdf({
				order: effectiveOrder,
				settings,
				currencySymbol,
				language
			});
			playSound("success");
			setBtFeedback({
				ok: true,
				msg: isAr ? `✅ تم تحميل الفاتورة بصيغة PDF بنجاح: ${res.filename}` : `✅ Downloaded Invoice PDF: ${res.filename}`
			});
		} catch (err) {
			playSound("error");
			const msg = err instanceof Error ? err.message : "";
			setBtFeedback({
				ok: false,
				msg: isAr ? `⚠️ تعذر إنشاء ملف PDF للفاتورة ${msg ? `(${msg})` : ""}` : `⚠️ Failed to generate PDF ${msg ? `(${msg})` : ""}`
			});
		} finally {
			setDownloadingPdf(false);
			setTimeout(() => setBtFeedback(null), 4500);
		}
	};
	const handleDownloadPdfAndSendWhatsApp = async (phoneOverride, orderOverride) => {
		if (sendingWaPdf) return;
		setSendingWaPdf(true);
		setBtFeedback(null);
		try {
			const res = await downloadAndSendInvoiceViaWhatsApp({
				order: orderOverride || effectiveOrder,
				settings,
				currencySymbol,
				language,
				customerPhoneOverride: phoneOverride || resolvedCustomerPhone
			});
			playSound("success");
			setBtFeedback({
				ok: true,
				msg: res.mode === "native_file_share" ? isAr ? `✅ تم تحميل ومشاركة الفاتورة PDF (${res.filename}) بنجاح` : `✅ Shared Invoice PDF (${res.filename})` : res.phoneTargeted ? isAr ? `✅ تم تحميل PDF (${res.filename}) وفتح واتساب الزبون — أرفق الملف واضغط إرسال` : `✅ PDF downloaded (${res.filename}) & WhatsApp opened for customer` : isAr ? `✅ تم تحميل PDF (${res.filename}) وفتح واتساب — اختر الزبون وأرفق الملف` : `✅ PDF downloaded (${res.filename}) & WhatsApp opened`
			});
		} catch (err) {
			playSound("error");
			const msg = err instanceof Error ? err.message : "";
			setBtFeedback({
				ok: false,
				msg: isAr ? `⚠️ تعذر تحميل وإرسال الفاتورة ${msg ? `(${msg})` : ""}` : `⚠️ Failed to send PDF via WhatsApp ${msg ? `(${msg})` : ""}`
			});
		} finally {
			setSendingWaPdf(false);
			setTimeout(() => setBtFeedback(null), 5500);
		}
	};
	const handleRegisterAndSendWhatsApp = (e) => {
		e.preventDefault();
		const cleanName = quickRegName.trim();
		const cleanPhone = quickRegPhone.trim();
		if (!cleanName || !cleanPhone) return;
		const customer = customers.find((c) => {
			const cDigits = (c.phone || "").replace(/\D+/g, "");
			const nDigits = cleanPhone.replace(/\D+/g, "");
			return cDigits.length >= 6 && cDigits === nDigits;
		}) || addCustomer({
			name: cleanName,
			phone: cleanPhone
		});
		linkCustomerToOrder(order.id, customer);
		setLinkedCustomer(customer);
		setWaPhoneInput(customer.phone);
		setShowQuickRegForm(false);
		setQuickRegName("");
		setQuickRegPhone("");
		const updatedOrder = {
			...order,
			customerId: customer.id,
			customerName: customer.name,
			customerPhone: customer.phone
		};
		handleDownloadPdfAndSendWhatsApp(customer.phone, updatedOrder);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: `relative w-full transition-all duration-200 ${viewMode === "detailed" ? "max-w-3xl" : paperWidth === "58mm" ? "max-w-[320px]" : "max-w-sm"} bg-white text-black rounded-3xl shadow-2xl border border-black/15 overflow-hidden flex flex-col max-h-[92vh]`,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-black/15 bg-white shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5 flex-wrap",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								onClick: handlePrint,
								className: "px-2.5 py-1.5 text-xs font-bold bg-black hover:bg-neutral-800 text-white rounded-xl flex items-center gap-1.5 shadow-2xs transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: viewMode === "detailed" ? isAr ? "طباعة الفاتورة المفصلة" : "Print Detailed Invoice" : `${t.print_receipt} (${paperWidth})` })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleDownloadDetailedPdf,
								disabled: downloadingPdf,
								className: "px-2.5 py-1.5 text-xs font-bold bg-white hover:bg-neutral-100 disabled:opacity-60 text-black border border-black/25 rounded-xl flex items-center gap-1.5 transition-colors",
								children: [downloadingPdf ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: downloadingPdf ? isAr ? "جاري التحميل..." : "Saving..." : isAr ? "تحميل PDF" : "Save PDF" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleDownloadPdfAndSendWhatsApp(),
								disabled: sendingWaPdf,
								className: "px-2.5 py-1.5 text-xs font-bold bg-white hover:bg-neutral-100 disabled:opacity-60 text-black border border-black/25 rounded-xl flex items-center gap-1.5 transition-colors",
								title: isAr ? "تحميل الفاتورة PDF وبعثها في واتساب مباشرة" : "Download PDF & Send via WhatsApp",
								children: [sendingWaPdf ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: sendingWaPdf ? isAr ? "جاري التجهيز..." : "Preparing..." : isAr ? "PDF + واتساب" : "PDF + WhatsApp" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleBluetoothPrintClick,
								disabled: btPrinterState.status === "printing",
								className: `px-2.5 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-60 border ${btPrinterState.status === "connected" || btPrinterState.status === "printing" ? "bg-black text-white border-black hover:bg-neutral-800" : "bg-white text-black border-black/25 hover:bg-neutral-100"}`,
								title: isAr ? "طباعة مباشرة على طابعة البلوتوث الحرارية" : "Direct Bluetooth ESC/POS Print",
								children: [btPrinterState.status === "printing" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: btPrinterState.status === "printing" ? isAr ? "جاري الطباعة..." : "Printing..." : isAr ? "بلوتوث" : "BT Print" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => handleWhatsAppShare(),
								className: "p-1.5 text-black hover:bg-neutral-100 border border-black/20 rounded-xl transition-colors",
								title: t.share_whatsapp,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, { className: "w-4 h-4" })
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 flex-wrap",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center p-0.5 bg-white border border-black/20 rounded-lg text-[10px] font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setViewMode("thermal"),
									className: `px-2 py-1 rounded-md transition-colors flex items-center gap-1 ${viewMode === "thermal" ? "bg-black text-white" : "bg-white text-black hover:bg-neutral-100"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إيصال حراري" : "Thermal" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setViewMode("detailed"),
									className: `px-2 py-1 rounded-md transition-colors flex items-center gap-1 ${viewMode === "detailed" ? "bg-black text-white" : "bg-white text-black hover:bg-neutral-100"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فاتورة مفصلة" : "Detailed" })]
								})]
							}),
							viewMode === "thermal" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center p-0.5 bg-white border border-black/20 rounded-lg text-[10px] font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setPaperWidth("80mm");
										updateSettings({ receiptPaperWidth: "80mm" });
									},
									className: `px-2 py-0.5 rounded-md transition-colors ${paperWidth === "80mm" ? "bg-black text-white" : "bg-white text-black hover:bg-neutral-100"}`,
									children: "80mm"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setPaperWidth("58mm");
										updateSettings({ receiptPaperWidth: "58mm" });
									},
									className: `px-2 py-0.5 rounded-md transition-colors ${paperWidth === "58mm" ? "bg-black text-white" : "bg-white text-black hover:bg-neutral-100"}`,
									children: "58mm"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setShowMerchantProfit((prev) => !prev),
								className: `px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors flex items-center gap-1 ${showMerchantProfit ? "bg-black text-white border-black" : "bg-white text-black border-black/25 hover:bg-neutral-100"}`,
								title: isAr ? "إظهار أو إخفاء تكلفة المبيعات والربح (نسخة التاجر)" : "Toggle Merchant Cost & Profit Box",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "التكلفة والربح" : "Cost & Profit" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								onClick: onClose,
								className: "p-1.5 text-black hover:bg-neutral-100 rounded-lg transition-colors",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})
						]
					})]
				}),
				btFeedback && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "px-4 py-2 text-xs font-bold border-b border-black/15 bg-white text-black shrink-0",
					children: btFeedback.msg
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-4 py-2.5 border-b border-black/15 bg-white shrink-0 print:hidden space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1 min-w-[170px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3.5 h-3.5 text-neutral-600 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "tel",
									dir: "ltr",
									value: waPhoneInput,
									onChange: (e) => {
										setWaPhoneInput(e.target.value);
										if (showQuickRegForm) setQuickRegPhone(e.target.value);
									},
									placeholder: isAr ? "رقم هاتف الزبون لإرسال الفاتورة في واتساب..." : "Customer phone for WhatsApp...",
									className: "w-full ps-8 pe-2.5 py-1.5 text-xs font-mono bg-white border border-black/25 rounded-xl text-black placeholder:text-neutral-500 focus:outline-hidden focus:ring-2 focus:ring-black"
								})]
							}),
							(matchedCustomerByPhone || linkedCustomer) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-black/25 text-black text-[11px] font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserCheck, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: (linkedCustomer || matchedCustomerByPhone)?.name })]
							}),
							isUnregisteredPhoneEntered && !showQuickRegForm && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									setQuickRegPhone(waPhoneInput.trim());
									setQuickRegName("");
									setShowQuickRegForm(true);
								},
								className: "px-3 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-black flex items-center gap-1 transition-colors shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ زبون جديد" : "+ New Customer" })]
							}),
							waDigits.length >= 6 && !isUnregisteredPhoneEntered && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleDownloadPdfAndSendWhatsApp(),
								disabled: sendingWaPdf,
								className: "px-3 py-1.5 rounded-xl bg-black hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1 transition-colors shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال في واتساب" : "Send WhatsApp" })]
							})
						]
					}), showQuickRegForm && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleRegisterAndSendWhatsApp,
						className: "p-2.5 rounded-xl bg-white border border-black/25 flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								required: true,
								autoFocus: true,
								value: quickRegName,
								onChange: (e) => setQuickRegName(e.target.value),
								placeholder: isAr ? "الاسم الكامل للزبون" : "Customer Name",
								className: "flex-1 min-w-[130px] px-2.5 py-1.5 text-xs bg-white border border-black/25 rounded-lg text-black placeholder:text-neutral-500"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "tel",
								required: true,
								dir: "ltr",
								value: quickRegPhone,
								onChange: (e) => setQuickRegPhone(e.target.value),
								placeholder: "06xxxxxxxx",
								className: "w-36 px-2.5 py-1.5 text-xs font-mono bg-white border border-black/25 rounded-lg text-black placeholder:text-neutral-500"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: !quickRegName.trim() || !quickRegPhone.trim() || sendingWaPdf,
								className: "px-3 py-1.5 rounded-lg bg-black hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل وإرسال واتساب" : "Save & WhatsApp" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowQuickRegForm(false),
								className: "p-1.5 text-black hover:bg-neutral-100 rounded-lg",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-6 bg-white flex justify-center",
					children: viewMode === "detailed" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						id: "thermal-receipt-print",
						className: "w-full max-w-2xl bg-white text-black border border-black rounded-2xl p-6 sm:p-8 font-sans select-text space-y-5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-dashed border-black",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start gap-3",
									children: [settings.storeLogo && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: settings.storeLogo,
										alt: settings.storeName,
										className: "w-14 h-14 object-contain rounded-lg border border-black p-1 shrink-0"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-xl font-bold text-black",
											children: settings.storeName
										}),
										settings.address && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-black mt-1",
											children: settings.address
										}),
										settings.phone && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-black font-mono mt-0.5",
											children: settings.phone
										}),
										(settings.taxNumber || settings.commercialRegistration) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[11px] text-black font-mono mt-1",
											children: [
												settings.taxNumber ? `${t.tax_no}: ${settings.taxNumber}` : "",
												settings.taxNumber && settings.commercialRegistration ? " · " : "",
												settings.commercialRegistration ? `${t.cr_no}: ${settings.commercialRegistration}` : ""
											]
										})
									] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-sm font-bold text-black",
											children: settings.showSimplifiedTaxInvoiceLabel === true ? t.tax_invoice : isAr ? "فاتورة مفصلة" : "Detailed Invoice"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-base font-bold font-mono text-black mt-1",
											children: effectiveOrder.orderNumber
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xs text-black font-mono mt-0.5",
											children: [
												new Date(effectiveOrder.date).toLocaleDateString(isAr ? "ar-MA" : "fr-FR"),
												" ",
												new Date(effectiveOrder.date).toLocaleTimeString([], {
													hour: "2-digit",
													minute: "2-digit"
												})
											]
										})
									]
								})]
							}),
							(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "px-4 py-2 border border-dashed border-black text-black text-xs font-bold text-center",
								children: settings.receiptHeaderMsg
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 border-y border-dashed border-black text-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-black",
											children: t.customer_name
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-bold text-black mt-0.5",
											children: effectiveOrder.customerName || (isAr ? "عميل عام" : "Walk-in Customer")
										}),
										effectiveOrder.customerPhone && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] font-mono text-black mt-0.5",
											children: effectiveOrder.customerPhone
										}),
										effectiveOrder.customerAddress && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] text-black mt-0.5",
											children: effectiveOrder.customerAddress
										})
									] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-black",
										children: t.cashier
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-bold text-black mt-0.5",
										children: order.cashierName || "-"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-black",
											children: isAr ? "طريقة الدفع" : "Payment"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-bold text-black mt-0.5",
											children: paymentMethodLabel
										}),
										order.paymentMethod === "split" && order.splitDetails && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[10px] font-mono text-black mt-0.5",
											children: [
												isAr ? "كاش:" : "Cash:",
												" ",
												(order.splitDetails.cash || 0).toFixed(2),
												" ·",
												" ",
												isAr ? "بطاقة:" : "Card:",
												" ",
												((order.splitDetails.card || 0) + (order.splitDetails.applePay || 0)).toFixed(2)
											]
										})
									] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-black",
										children: isAr ? "عدد الأصناف" : "Line Items"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-bold font-mono tabular-nums text-black mt-0.5",
										children: [
											order.items.length,
											" (",
											totalItemsQty,
											" ",
											isAr ? "قطعة" : "qty",
											")"
										]
									})] })
								]
							}),
							order.note?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "px-3 py-2 border border-dashed border-black text-xs text-black",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-bold",
										children: isAr ? "ملاحظات:" : "Notes:"
									}),
									" ",
									order.note
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "border-y border-black overflow-hidden",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-start border-collapse text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
										className: "text-black font-bold border-b border-dashed border-black",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-start",
												children: "#"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-start",
												children: isAr ? "المنتج" : "Product"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-center",
												children: isAr ? "الكمية" : "Qty"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-end",
												children: isAr ? "الثمن" : "Unit Price"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-end",
												children: t.discount
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 px-2 text-end",
												children: t.total
											})
										] })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: order.items.map((it, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "border-b border-dashed border-black last:border-b-0",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-2 font-mono tabular-nums text-black",
												children: idx + 1
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2 px-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "font-bold text-black",
													children: it.productName
												}), (it.variantName || it.modifiers && it.modifiers.length > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] text-black mt-0.5",
													children: [it.variantName, it.modifiers && it.modifiers.length > 0 ? ` · ${it.modifiers.join(", ")}` : ""]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-2 text-center font-mono font-bold tabular-nums text-black",
												children: it.quantity
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2 px-2 text-end font-mono tabular-nums text-black",
												children: [
													it.price.toFixed(2),
													" ",
													currencySymbol
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2 px-2 text-end font-mono tabular-nums text-black",
												children: it.discount > 0 ? `-${it.discount.toFixed(2)} ${currencySymbol}` : "-"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2 px-2 text-end font-mono font-bold tabular-nums text-black",
												children: [
													it.total.toFixed(2),
													" ",
													currencySymbol
												]
											})
										]
									}, idx)) })]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-6 pt-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "p-2 border border-black shrink-0",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
											viewBox: `0 0 ${qrMatrix.length} ${qrMatrix.length}`,
											className: "w-20 h-20",
											shapeRendering: "crispEdges",
											children: qrMatrix.map((row, rIdx) => row.map((cell, cIdx) => cell ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
												x: cIdx,
												y: rIdx,
												width: "1",
												height: "1",
												fill: "#000000"
											}, `${rIdx}-${cIdx}`) : null))
										})
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-black space-y-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-bold text-black",
											children: isAr ? "فاتورة معتمدة" : "Certified Invoice"
										}), (settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "whitespace-pre-line leading-relaxed text-black",
											children: settings.receiptFooterMsg
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "w-full sm:w-64 space-y-1.5 text-xs text-black",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between py-0.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.subtotal, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold",
												children: [
													order.subtotal.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										order.discountTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between py-0.5 font-bold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.discount, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums",
												children: [
													"-",
													order.discountTotal.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										settings.showTaxOnInvoice === true && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between py-0.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [taxLabel, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-bold",
												children: [
													order.taxTotal.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										typeof order.deliveryFee === "number" && order.deliveryFee > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between py-0.5 font-bold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `التوصيل (${order.deliveryZoneName || "توصيل"}):` : `Delivery (${order.deliveryZoneName || ""}):` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums",
												children: [
													"+",
													order.deliveryFee.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between text-[17px] font-bold py-2 mt-1 border-y-2 border-black text-black",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.total_to_pay, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums",
												children: [
													order.grandTotal.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										order.amountTendered && order.amountTendered > order.grandTotal && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "pt-1 text-[11px] text-black flex justify-between font-mono tabular-nums",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												t.amount_received,
												": ",
												order.amountTendered.toFixed(2)
											] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												t.change_due,
												": ",
												order.changeAmount?.toFixed(2)
											] })]
										}),
										showMerchantProfit && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "mt-2 border border-black p-2 text-center text-xs space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex justify-between",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تكلفة المبيعات:" : "Sales Cost:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono font-bold",
													children: [
														orderSalesMetrics.cost.toFixed(2),
														" ",
														currencySymbol
													]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex justify-between font-bold",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الربح الصافي:" : "Net Profit:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono",
													children: [
														orderSalesMetrics.profit.toFixed(2),
														" ",
														currencySymbol,
														" (",
														orderSalesMetrics.profitPercent,
														"%)"
													]
												})]
											})]
										})
									]
								})]
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						id: "thermal-receipt-print",
						className: `w-full bg-white text-black border border-black font-sans select-text transition-all ${paperWidth === "58mm" ? "print-paper-58mm max-w-[260px] p-2.5 text-[10px]" : "print-paper-80mm max-w-[80mm] p-4 text-[13px]"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-center pb-2.5",
								children: [
									settings.storeLogo && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: settings.storeLogo,
										alt: settings.storeName,
										className: "w-12 h-12 object-contain mx-auto mb-1.5"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[20px] font-bold leading-tight text-black",
										children: settings.storeName
									}),
									(settings.address || settings.phone) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[12px] text-black mt-1 leading-snug",
										children: [settings.address, settings.phone ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [settings.address ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("br", {}) : null, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: ["Tel: ", settings.phone]
										})] }) : null]
									}),
									(settings.taxNumber || settings.commercialRegistration) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[10.5px] text-black font-mono mt-0.5",
										children: [
											settings.taxNumber ? `${t.tax_no}: ${settings.taxNumber}` : "",
											settings.taxNumber && settings.commercialRegistration ? " · " : "",
											settings.commercialRegistration ? `${t.cr_no}: ${settings.commercialRegistration}` : ""
										]
									}),
									settings.showSimplifiedTaxInvoiceLabel === true && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mt-1.5 inline-block px-2 py-0.5 border border-black text-[10px] font-bold",
										children: t.tax_invoice
									}),
									(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mt-2 px-2 py-1 border border-dashed border-black text-[11px] font-bold text-black leading-snug",
										children: settings.receiptHeaderMsg
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "border-y border-dashed border-black py-2 mb-2.5 space-y-1 text-[11.5px]",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											isAr ? "فاتورة:" : `${t.invoice_no}:`,
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold font-mono",
												children: effectiveOrder.orderNumber
											})
										] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												new Date(effectiveOrder.date).toLocaleDateString(isAr ? "ar-MA" : "fr-FR"),
												" ",
												new Date(effectiveOrder.date).toLocaleTimeString([], {
													hour: "2-digit",
													minute: "2-digit"
												})
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between gap-2 text-[11px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											t.cashier,
											": ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold",
												children: order.cashierName || "-"
											})
										] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											isAr ? "الدفع:" : "Pay:",
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold",
												children: paymentMethodLabel
											})
										] })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between gap-2 text-[11px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											t.customer_name,
											":",
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold",
												children: effectiveOrder.customerName || (isAr ? "عميل عام" : "Walk-in")
											})
										] }), effectiveOrder.customerPhone && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono",
											children: effectiveOrder.customerPhone
										})]
									}),
									effectiveOrder.customerAddress && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[10.5px]",
										children: [
											isAr ? "العنوان:" : "Address:",
											" ",
											effectiveOrder.customerAddress
										]
									}),
									order.note?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[10.5px]",
										children: [
											isAr ? "ملاحظات:" : "Notes:",
											" ",
											order.note
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full border-collapse text-[12px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
									className: "border-b border-dashed border-black font-bold",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-1.5 text-start",
											children: isAr ? "المنتج" : t.item
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-1.5 text-center",
											children: isAr ? "الكمية" : t.qty
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-1.5 text-end",
											children: isAr ? "الثمن" : "Price"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-1.5 text-end",
											children: isAr ? "المجموع" : t.total
										})
									]
								}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: order.items.map((it, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
									className: "border-b border-dashed border-black",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: "py-1.5 pe-1 font-medium leading-tight",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: it.productName }),
												(it.variantName || it.modifiers && it.modifiers.length > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px]",
													children: [it.variantName, it.modifiers && it.modifiers.length > 0 ? ` · ${it.modifiers.join(", ")}` : ""]
												}),
												it.discount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] font-mono",
													children: [
														t.discount,
														": -",
														it.discount.toFixed(2),
														" ",
														currencySymbol
													]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-1.5 text-center font-mono font-bold tabular-nums",
											children: it.quantity
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-1.5 text-end font-mono tabular-nums",
											children: it.price.toFixed(2)
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-1.5 text-end font-mono font-bold tabular-nums",
											children: it.total.toFixed(2)
										})
									]
								}, idx)) })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-2.5 text-[12.5px] space-y-1",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between py-0.5 text-[11px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "عدد الأصناف / القطع:" : "Items / Qty:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold",
											children: [
												order.items.length,
												" / ",
												totalItemsQty
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between py-0.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المبلغ الإجمالي:" : `${t.subtotal}:` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums font-bold",
											children: [
												order.subtotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									order.discountTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between py-0.5 font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.discount, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums",
											children: [
												"-",
												order.discountTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									settings.showTaxOnInvoice === true && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between py-0.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [taxLabel, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums",
											children: [
												order.taxTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									typeof order.deliveryFee === "number" && order.deliveryFee > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between py-0.5 font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `التوصيل (${order.deliveryZoneName || "توصيل"}):` : `Delivery (${order.deliveryZoneName || ""}):` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums",
											children: [
												"+",
												order.deliveryFee.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between items-center font-bold text-[17px] border-y-2 border-black mt-1.5 py-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الصافي للدفع:" : `${t.total_to_pay}:` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono tabular-nums",
											children: [
												order.grandTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							}),
							showMerchantProfit && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-2.5 border border-black p-2 text-[12px] text-center space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تكلفة المبيعات:" : "Sales Cost:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-bold",
										children: [
											orderSalesMetrics.cost.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between font-bold",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الربح الصافي:" : "Net Profit:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono",
										children: [
											orderSalesMetrics.profit.toFixed(2),
											" ",
											currencySymbol,
											" (",
											orderSalesMetrics.profitPercent,
											"%)"
										]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-2 border-b border-dashed border-black text-[11px] space-y-0.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طريقة الدفع:" : "Payment:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold",
											children: paymentMethodLabel
										})]
									}),
									order.paymentMethod === "split" && order.splitDetails && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between font-mono text-[10.5px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تفصيل الدفع:" : "Split:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											isAr ? "كاش:" : "Cash:",
											" ",
											(order.splitDetails.cash || 0).toFixed(2),
											" ·",
											" ",
											isAr ? "بطاقة:" : "Card:",
											" ",
											((order.splitDetails.card || 0) + (order.splitDetails.applePay || 0)).toFixed(2)
										] })]
									}),
									order.amountTendered && order.amountTendered > order.grandTotal && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.amount_received, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												order.amountTendered.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.change_due, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												order.changeAmount?.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})] }),
									order.pointsRedeemed && order.pointsRedeemed > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between font-bold pt-0.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "النقاط المستبدلة:" : "Points redeemed:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"-",
											order.pointsRedeemed,
											" pts"
										] })]
									}),
									order.pointsEarned && order.pointsEarned > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between font-bold pt-0.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "النقاط المكتسبة:" : "Points earned:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"+",
											order.pointsEarned,
											" pts"
										] })]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-3 flex flex-col items-center justify-center",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "p-1.5 border border-black",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
										viewBox: `0 0 ${qrMatrix.length} ${qrMatrix.length}`,
										className: "w-24 h-24",
										shapeRendering: "crispEdges",
										children: qrMatrix.map((row, rIdx) => row.map((cell, cIdx) => cell ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
											x: cIdx,
											y: rIdx,
											width: "1",
											height: "1",
											fill: "#000000"
										}, `${rIdx}-${cIdx}`) : null))
									})
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[10px] text-black font-mono mt-1",
									children: isAr ? "فاتورة معتمدة إلكترونياً" : "ZATCA E-Invoice Certified"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-center mt-2 pt-2 border-t border-dashed border-black text-[12px] text-black whitespace-pre-line leading-relaxed",
								children: (settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() ? settings.receiptFooterMsg : isAr ? "شكراً لتسوقكم معنا!" : "Thank you for your visit!"
							})
						]
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "p-4 border-t border-black/15 bg-white shrink-0",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: onClose,
						className: "w-full py-3 rounded-2xl font-bold text-white bg-black hover:bg-neutral-800 transition-colors flex items-center justify-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-5 h-5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تم - طلب جديد" : isFr ? "Terminé - Nouvelle vente" : "Done - New Order" })]
					})
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BluetoothPrinterModal, {
			isOpen: showBtPrinterModal,
			onClose: () => setShowBtPrinterModal(false),
			onConnectedAndPrint: async () => {
				setShowBtPrinterModal(false);
				await executeBluetoothPrint();
			}
		})]
	});
};
export { ReceiptModal };
