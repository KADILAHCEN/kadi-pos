import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { D as generateAndDownloadDetailedInvoicePdf, Dn as generateQRMatrix, J as getT, On as playSound, Qt as cleanPhoneForWhatsApp, S as downloadAndSendInvoiceViaWhatsApp, b as buildOrderWhatsAppSummaryText, en as openExternalLinkSafely, lt as usePos, t as bluetoothPrinter, ut as require_jsx_runtime } from "./index-Cg8ur98g.js";
import { t as BluetoothPrinterModal } from "./BluetoothPrinterModal-CD87LgEY.js";
import { Dt as MessageCircle, Ft as LoaderCircle, Jn as Check, V as Share2, at as Plus, dn as FileText, lr as Bluetooth, m as UserCheck, r as X, rt as Printer, st as Phone, wn as Download } from "./vendor-ui-BbcAwi9B.js";
// src/components/pos/ReceiptModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ReceiptModal = ({ order, onClose, initialViewMode = "thermal" }) => {
	const { settings, updateSettings, currencySymbol, language, customers, addCustomer, linkCustomerToOrder } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [viewMode, setViewMode] = (0, import_react.useState)(initialViewMode);
	const [paperWidth, setPaperWidth] = (0, import_react.useState)(settings.receiptPaperWidth || "80mm");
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
		className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: `relative w-full transition-all duration-200 ${viewMode === "detailed" ? "max-w-3xl" : paperWidth === "58mm" ? "max-w-[320px]" : "max-w-sm"} bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]`,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								onClick: handlePrint,
								className: "px-2.5 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center gap-1.5 shadow-sm transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: viewMode === "detailed" ? isAr ? "طباعة الفاتورة المفصلة" : "Print Detailed Invoice" : `${t.print_receipt} (${paperWidth})` })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleDownloadDetailedPdf,
								disabled: downloadingPdf,
								className: "px-2.5 py-1.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-60 text-white rounded-xl flex items-center gap-1.5 shadow-sm transition-colors",
								children: [downloadingPdf ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin text-emerald-400" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: downloadingPdf ? isAr ? "جاري التحميل..." : "Saving..." : isAr ? "تحميل PDF" : "Save PDF" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleDownloadPdfAndSendWhatsApp(),
								disabled: sendingWaPdf,
								className: "px-2.5 py-1.5 text-xs font-bold bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white rounded-xl flex items-center gap-1.5 shadow-sm transition-colors",
								title: isAr ? "تحميل الفاتورة PDF وبعثها في واتساب مباشرة" : "Download PDF & Send via WhatsApp",
								children: [sendingWaPdf ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: sendingWaPdf ? isAr ? "جاري التجهيز..." : "Preparing..." : isAr ? "PDF + واتساب" : "PDF + WhatsApp" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleBluetoothPrintClick,
								disabled: btPrinterState.status === "printing",
								className: `px-2.5 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-60 ${btPrinterState.status === "connected" || btPrinterState.status === "printing" ? "bg-indigo-600 hover:bg-indigo-700 text-white" : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"}`,
								title: isAr ? "طباعة مباشرة على طابعة البلوتوث الحرارية" : "Direct Bluetooth ESC/POS Print",
								children: [btPrinterState.status === "printing" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: btPrinterState.status === "printing" ? isAr ? "جاري الطباعة..." : "Printing..." : isAr ? "بلوتوث" : "BT Print" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => handleWhatsAppShare(),
								className: "p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-xl transition-colors",
								title: t.share_whatsapp,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, { className: "w-4 h-4" })
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center p-0.5 bg-slate-200 dark:bg-slate-700 rounded-lg text-[10px] font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setViewMode("thermal"),
									className: `px-2 py-1 rounded-md transition-colors flex items-center gap-1 ${viewMode === "thermal" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إيصال حراري" : "Thermal" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setViewMode("detailed"),
									className: `px-2 py-1 rounded-md transition-colors flex items-center gap-1 ${viewMode === "detailed" ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs" : "text-slate-600 dark:text-slate-400"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فاتورة مفصلة" : "Detailed" })]
								})]
							}),
							viewMode === "thermal" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center p-0.5 bg-slate-200 dark:bg-slate-700 rounded-lg text-[10px] font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setPaperWidth("80mm");
										updateSettings({ receiptPaperWidth: "80mm" });
									},
									className: `px-2 py-0.5 rounded-md transition-colors ${paperWidth === "80mm" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400"}`,
									children: "80mm"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setPaperWidth("58mm");
										updateSettings({ receiptPaperWidth: "58mm" });
									},
									className: `px-2 py-0.5 rounded-md transition-colors ${paperWidth === "58mm" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400"}`,
									children: "58mm"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								onClick: onClose,
								className: "p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})
						]
					})]
				}),
				btFeedback && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: `px-4 py-2 text-xs font-bold border-b shrink-0 ${btFeedback.ok ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800" : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"}`,
					children: btFeedback.msg
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 print:hidden space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1 min-w-[170px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "tel",
									dir: "ltr",
									value: waPhoneInput,
									onChange: (e) => {
										setWaPhoneInput(e.target.value);
										if (showQuickRegForm) setQuickRegPhone(e.target.value);
									},
									placeholder: isAr ? "رقم هاتف الزبون لإرسال الفاتورة في واتساب..." : "Customer phone for WhatsApp...",
									className: "w-full ps-8 pe-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
								})]
							}),
							(matchedCustomerByPhone || linkedCustomer) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserCheck, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: (linkedCustomer || matchedCustomerByPhone)?.name })]
							}),
							isUnregisteredPhoneEntered && !showQuickRegForm && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									setQuickRegPhone(waPhoneInput.trim());
									setQuickRegName("");
									setShowQuickRegForm(true);
								},
								className: "px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center gap-1 shadow-2xs transition-colors shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ زبون جديد" : "+ New Customer" })]
							}),
							waDigits.length >= 6 && !isUnregisteredPhoneEntered && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleDownloadPdfAndSendWhatsApp(),
								disabled: sendingWaPdf,
								className: "px-3 py-1.5 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1 shadow-2xs transition-colors shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال في واتساب" : "Send WhatsApp" })]
							})
						]
					}), showQuickRegForm && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleRegisterAndSendWhatsApp,
						className: "p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								required: true,
								autoFocus: true,
								value: quickRegName,
								onChange: (e) => setQuickRegName(e.target.value),
								placeholder: isAr ? "الاسم الكامل للزبون" : "Customer Name",
								className: "flex-1 min-w-[130px] px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "tel",
								required: true,
								dir: "ltr",
								value: quickRegPhone,
								onChange: (e) => setQuickRegPhone(e.target.value),
								placeholder: "06xxxxxxxx",
								className: "w-36 px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: !quickRegName.trim() || !quickRegPhone.trim() || sendingWaPdf,
								className: "px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل وإرسال واتساب" : "Save & WhatsApp" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowQuickRegForm(false),
								className: "p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 dark:bg-slate-950/40 flex justify-center",
					children: viewMode === "detailed" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						id: "thermal-receipt-print",
						className: "w-full max-w-2xl bg-white text-slate-950 shadow-sm border border-slate-200 rounded-2xl p-6 sm:p-8 font-sans select-text space-y-6",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start gap-3",
									children: [settings.storeLogo && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: settings.storeLogo,
										alt: settings.storeName,
										className: "w-14 h-14 object-contain rounded-xl border border-slate-200 bg-white p-1 shrink-0"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-xl font-black text-slate-900",
											children: settings.storeName
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-600 mt-1",
											children: settings.address
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-600 font-mono mt-0.5",
											children: settings.phone
										}),
										settings.taxNumber && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[11px] text-slate-500 font-mono mt-1",
											children: [
												t.tax_no,
												": ",
												settings.taxNumber,
												settings.commercialRegistration ? ` · ${t.cr_no}: ${settings.commercialRegistration}` : ""
											]
										})
									] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-sm font-black text-emerald-700",
											children: settings.showSimplifiedTaxInvoiceLabel === true ? t.tax_invoice : isAr ? "فاتورة مفصلة بالمنتوجات والثمن" : "Detailed Itemized Invoice"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-base font-black font-mono text-slate-900 mt-1",
											children: effectiveOrder.orderNumber
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xs text-slate-500 font-mono mt-0.5",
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
								className: "px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold text-center",
								children: settings.receiptHeaderMsg
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500",
											children: t.customer_name
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-bold text-slate-900 mt-0.5",
											children: effectiveOrder.customerName || (isAr ? "عميل عام" : "Walk-in Customer")
										}),
										effectiveOrder.customerPhone && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] font-mono text-slate-500 mt-0.5",
											children: effectiveOrder.customerPhone
										})
									] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-500",
										children: t.cashier
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-bold text-slate-900 mt-0.5",
										children: order.cashierName
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-500",
										children: isAr ? "طريقة الدفع" : "Payment"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-bold uppercase text-emerald-700 mt-0.5",
										children: order.paymentMethod
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-500",
										children: isAr ? "عدد الأصناف" : "Line Items"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "font-bold font-mono tabular-nums text-slate-900 mt-0.5",
										children: [
											order.items.length,
											" (",
											order.items.reduce((s, i) => s + i.quantity, 0),
											" ",
											isAr ? "قطعة" : "qty",
											")"
										]
									})] })
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "border border-slate-200 rounded-xl overflow-hidden",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-start border-collapse text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
										className: "bg-slate-100 text-slate-700 font-bold border-b border-slate-200",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-start",
												children: "#"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-start",
												children: isAr ? "المنتوج والوصف" : "Product"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-center",
												children: isAr ? "الكمية" : "Qty"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-end",
												children: isAr ? "ثمن الوحدة" : "Unit Price"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-end",
												children: t.discount
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2.5 px-3 text-end",
												children: t.total
											})
										] })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
										className: "divide-y divide-slate-100",
										children: order.items.map((it, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "hover:bg-slate-50/70",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-2.5 px-3 font-mono tabular-nums text-slate-500",
													children: idx + 1
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-3",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "font-bold text-slate-900",
														children: it.productName
													}), (it.variantName || it.modifiers && it.modifiers.length > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[10px] text-slate-500 mt-0.5",
														children: [it.variantName, it.modifiers && it.modifiers.length > 0 ? ` · ${it.modifiers.join(", ")}` : ""]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-2.5 px-3 text-center font-mono font-bold tabular-nums text-slate-800",
													children: it.quantity
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-3 text-end font-mono tabular-nums text-slate-700",
													children: [
														it.price.toFixed(2),
														" ",
														currencySymbol
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-2.5 px-3 text-end font-mono tabular-nums text-rose-600",
													children: it.discount > 0 ? `-${it.discount.toFixed(2)} ${currencySymbol}` : "-"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-2.5 px-3 text-end font-mono font-black tabular-nums text-emerald-700",
													children: [
														it.total.toFixed(2),
														" ",
														currencySymbol
													]
												})
											]
										}, idx))
									})]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-6 pt-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "p-2 bg-white border border-slate-200 rounded-xl shrink-0",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
											viewBox: `0 0 ${qrMatrix.length} ${qrMatrix.length}`,
											className: "w-20 h-20",
											shapeRendering: "crispEdges",
											children: qrMatrix.map((row, rIdx) => row.map((cell, cIdx) => cell ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
												x: cIdx,
												y: rIdx,
												width: "1",
												height: "1",
												fill: "#0f172a"
											}, `${rIdx}-${cIdx}`) : null))
										})
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-500 space-y-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-bold text-slate-700",
											children: isAr ? "فاتورة مفصلة معتمدة" : "Certified Itemized Invoice"
										}), (settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "whitespace-pre-line leading-relaxed",
											children: settings.receiptFooterMsg
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "w-full sm:w-64 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-slate-500",
												children: [t.subtotal, ":"]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-semibold",
												children: [
													order.subtotal.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										order.discountTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between text-rose-600 font-bold",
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
											className: "flex justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-slate-500",
												children: [taxLabel, ":"]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-semibold",
												children: [
													order.taxTotal.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										typeof order.deliveryFee === "number" && order.deliveryFee > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between text-amber-700 font-bold",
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
											className: "flex justify-between text-sm font-black pt-2 border-t border-slate-300 text-slate-900",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.total_to_pay, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums text-emerald-700",
												children: [
													order.grandTotal.toFixed(2),
													" ",
													currencySymbol
												]
											})]
										}),
										order.amountTendered && order.amountTendered > order.grandTotal && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "pt-1 text-[11px] text-slate-500 flex justify-between font-mono tabular-nums",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												t.amount_received,
												": ",
												order.amountTendered.toFixed(2)
											] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												t.change_due,
												": ",
												order.changeAmount?.toFixed(2)
											] })]
										})
									]
								})]
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						id: "thermal-receipt-print",
						className: `w-full bg-white text-slate-950 shadow-sm border border-slate-200/80 font-sans select-text transition-all ${paperWidth === "58mm" ? "print-paper-58mm max-w-[260px] p-3 text-[10px] rounded-xl" : "print-paper-80mm max-w-[320px] p-5 text-xs rounded-2xl"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-center pb-4 border-b border-dashed border-slate-300",
								children: [
									settings.storeLogo && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: settings.storeLogo,
										alt: settings.storeName,
										className: "w-12 h-12 object-contain mx-auto mb-1.5 rounded-lg"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "text-lg font-black tracking-tight",
										children: settings.storeName
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-slate-600 mt-0.5",
										children: settings.address
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[10px] text-slate-600 font-mono",
										children: settings.phone
									}),
									settings.showSimplifiedTaxInvoiceLabel === true && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mt-2 inline-block px-2.5 py-0.5 bg-slate-100 text-[10px] font-bold rounded",
										children: t.tax_invoice
									}),
									(settings.showReceiptHeaderMsg ?? true) && settings.receiptHeaderMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mt-2 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-bold text-slate-800 leading-snug",
										children: settings.receiptHeaderMsg
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-3 border-b border-dashed border-slate-300 space-y-1 text-[11px]",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [t.invoice_no, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold font-mono",
											children: effectiveOrder.orderNumber
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [t.date_time, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												new Date(effectiveOrder.date).toLocaleDateString(),
												" ",
												new Date(effectiveOrder.date).toLocaleTimeString([], {
													hour: "2-digit",
													minute: "2-digit"
												})
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [t.cashier, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: effectiveOrder.cashierName })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [t.tax_no, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono font-bold",
											children: settings.taxNumber
										})]
									}),
									effectiveOrder.customerName && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [t.customer_name, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold",
											children: effectiveOrder.customerName
										})]
									}),
									effectiveOrder.customerPhone && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [t.phone, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono",
											children: effectiveOrder.customerPhone
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "py-3 border-b border-dashed border-slate-300",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-left rtl:text-right",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "border-b border-slate-200 text-[10px] text-slate-500 font-bold",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "pb-1",
												children: t.item
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "pb-1 text-center",
												children: t.qty
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "pb-1 text-right rtl:text-left",
												children: t.total
											})
										]
									}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
										className: "divide-y divide-slate-100 text-[11px]",
										children: order.items.map((it, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "py-1",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-1.5 font-medium leading-tight",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: it.productName }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[9px] text-slate-500 font-mono",
														children: [
															it.quantity,
															" × ",
															it.price.toFixed(2),
															" ",
															currencySymbol,
															it.variantName ? ` · ${it.variantName}` : ""
														]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-1.5 text-center font-mono font-bold tabular-nums",
													children: it.quantity
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-1.5 text-right rtl:text-left font-mono font-bold tabular-nums",
													children: it.total.toFixed(2)
												})
											]
										}, idx))
									})]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-3 border-b border-dashed border-slate-300 space-y-1 text-[11px]",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [t.subtotal, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												order.subtotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									order.discountTotal > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-rose-600 font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.discount, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												"-",
												order.discountTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									settings.showTaxOnInvoice === true && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [taxLabel, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												order.taxTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									typeof order.deliveryFee === "number" && order.deliveryFee > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-amber-700 font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `التوصيل (${order.deliveryZoneName || "توصيل"}):` : `Delivery (${order.deliveryZoneName || ""}):` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												"+",
												order.deliveryFee.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-sm font-black pt-1 border-t border-slate-200",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [t.total_to_pay, ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												order.grandTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-2.5 border-b border-dashed border-slate-300 text-[10px] space-y-0.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [isAr ? "طريقة الدفع" : "Payment", ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold uppercase",
											children: order.paymentMethod
										})]
									}),
									order.amountTendered && order.amountTendered > order.grandTotal && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [t.amount_received, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												order.amountTendered.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-slate-500",
											children: [t.change_due, ":"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono",
											children: [
												order.changeAmount?.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})] }),
									order.pointsRedeemed && order.pointsRedeemed > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-amber-700 font-bold pt-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [isAr ? "النقاط المستبدلة كخصم" : "Points redeemed", ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"-",
											order.pointsRedeemed,
											" pts"
										] })]
									}),
									order.pointsEarned && order.pointsEarned > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-between text-emerald-700 font-bold pt-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [isAr ? "النقاط المكتسبة" : "Points earned", ":"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"+",
											order.pointsEarned,
											" pts"
										] })]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-4 flex flex-col items-center justify-center",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "p-2 bg-white border border-slate-200 rounded-xl shadow-2xs",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
										viewBox: `0 0 ${qrMatrix.length} ${qrMatrix.length}`,
										className: "w-28 h-28",
										shapeRendering: "crispEdges",
										children: qrMatrix.map((row, rIdx) => row.map((cell, cIdx) => cell ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
											x: cIdx,
											y: rIdx,
											width: "1",
											height: "1",
											fill: "#0f172a"
										}, `${rIdx}-${cIdx}`) : null))
									})
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[9px] text-slate-400 font-mono mt-1.5",
									children: isAr ? "فاتورة معتمدة إلكترونياً" : "ZATCA E-Invoice Certified"
								})]
							}),
							(settings.showReceiptFooterMsg ?? true) && settings.receiptFooterMsg?.trim() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-center pt-2 border-t border-dashed border-slate-200 text-[10px] text-slate-600 whitespace-pre-line leading-relaxed",
								children: settings.receiptFooterMsg
							})
						]
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 shrink-0",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: onClose,
						className: "w-full py-3 rounded-2xl font-bold text-white bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2",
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
