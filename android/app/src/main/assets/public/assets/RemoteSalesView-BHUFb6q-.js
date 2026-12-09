import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { an as generateQRMatrix, ct as parseWhatsAppOrderMessage, et as buildCatalogLink, it as buildQrImageUrl, n as usePos, on as playSound, rt as buildOrderStatusWhatsAppUrl, st as openExternalLinkSafely, tt as buildCatalogShareWhatsAppUrl } from "./PosContext-D12rrcE0.js";
import { PublicCatalogView } from "./PublicCatalogView-D66sGmKX.js";
import { ReceiptModal } from "./ReceiptModal-mHGqS6ck.js";
import { D as shareRemoteFlyerOnWhatsApp, T as generateAndDownloadRemoteFlyerPng, v as downloadAndSendInvoiceViaWhatsApp, w as generateAndDownloadRemoteFlyerPdf } from "./index-C1L5AVYO.js";
import { Cn as Download, Dt as MessageCircle, Ft as LoaderCircle, Hn as CircleCheck, Jn as Check, L as ShoppingBag, On as Copy, Pn as Clock, Rn as CircleX, Rt as Link2, V as Share2, W as Send, at as Plus, bn as ExternalLink, ct as Phone, dn as FileText, ft as PenLine, kt as MapPin, nt as QrCode, qt as Image, r as X, s as WandSparkles, vn as Eye, w as Trash2, y as Truck, yt as Newspaper } from "./vendor-ui-cArkjv07.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/remote/RemoteSalesView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var RemoteSalesView = () => {
	const { products, categories, orders, deliveryZones, addDeliveryZone, updateDeliveryZone, deleteDeliveryZone, remoteOrders, createRemoteOrder, acceptRemoteOrderToInvoice, updateRemoteOrderStatus, markRemoteOrderDeliveredAndCollected, deleteRemoteOrder, currentUser, settings, updateSettings, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [activeTab, setActiveTab] = (0, import_react.useState)("orders");
	const [statusFilter, setStatusFilter] = (0, import_react.useState)("all");
	const [courierModeToggle, setCourierModeToggle] = (0, import_react.useState)(false);
	const isCourierMode = currentUser.role === "courier" || courierModeToggle;
	const [toastMsg, setToastMsg] = (0, import_react.useState)(null);
	const [generatedUrl, setGeneratedUrl] = (0, import_react.useState)("");
	const [copiedLink, setCopiedLink] = (0, import_react.useState)(false);
	const [copiedStatusText, setCopiedStatusText] = (0, import_react.useState)(false);
	const [copiedQrImage, setCopiedQrImage] = (0, import_react.useState)(false);
	const [qrMode, setQrMode] = (0, import_react.useState)("app");
	const [qrImgFailed, setQrImgFailed] = (0, import_react.useState)(false);
	const [showCatalogPreview, setShowCatalogPreview] = (0, import_react.useState)(false);
	const [waPhoneInput, setWaPhoneInput] = (0, import_react.useState)(settings.whatsappBusinessPhone || settings.phone || "");
	const [invoiceModalOrder, setInvoiceModalOrder] = (0, import_react.useState)(null);
	const [showManualOrderModal, setShowManualOrderModal] = (0, import_react.useState)(false);
	const [waPasteText, setWaPasteText] = (0, import_react.useState)("");
	const [waParseFeedback, setWaParseFeedback] = (0, import_react.useState)(null);
	const [manualCustomerName, setManualCustomerName] = (0, import_react.useState)("");
	const [manualCustomerPhone, setManualCustomerPhone] = (0, import_react.useState)("");
	const [manualCustomerAddress, setManualCustomerAddress] = (0, import_react.useState)("");
	const [manualZoneId, setManualZoneId] = (0, import_react.useState)(deliveryZones[0]?.id || "");
	const [manualNotes, setManualNotes] = (0, import_react.useState)("");
	const [manualItemQtyMap, setManualItemQtyMap] = (0, import_react.useState)({});
	const [manualProdSearch, setManualProdSearch] = (0, import_react.useState)("");
	const [newZoneName, setNewZoneName] = (0, import_react.useState)("");
	const [newZoneFee, setNewZoneFee] = (0, import_react.useState)("5");
	const [newZoneMinutes, setNewZoneMinutes] = (0, import_react.useState)("25");
	const [editingZoneId, setEditingZoneId] = (0, import_react.useState)(null);
	const [editZoneName, setEditZoneName] = (0, import_react.useState)("");
	const [editZoneFee, setEditZoneFee] = (0, import_react.useState)("");
	const [flyerTitle, setFlyerTitle] = (0, import_react.useState)(`صحيفة عروض ${settings.storeName || "المتجر"} — اطلب عن بعد`);
	const [flyerSubtitle, setFlyerSubtitle] = (0, import_react.useState)("اختر منتجاتك واطلب عبر واتساب مع التوصيل السريع حتى لباب الدار");
	const [flyerSearch, setFlyerSearch] = (0, import_react.useState)("");
	const [selectedFlyerProductIds, setSelectedFlyerProductIds] = (0, import_react.useState)(() => products.filter((p) => (p.stock || 0) > 0).slice(0, 9).map((p) => p.id));
	const [exportingFlyer, setExportingFlyer] = (0, import_react.useState)(false);
	const showToast = (text, ok = true) => {
		setToastMsg({
			ok,
			text
		});
		setTimeout(() => setToastMsg(null), 3500);
	};
	const catalogData = (0, import_react.useMemo)(() => {
		return buildCatalogLink(products, deliveryZones, settings, currencySymbol);
	}, [
		products,
		deliveryZones,
		settings,
		currencySymbol
	]);
	const effectiveCatalogUrl = generatedUrl || catalogData.url;
	const storeAppUrl = (settings.publicAppUrl || "https://kadi-pos.vercel.app").trim();
	const activeQrTargetUrl = qrMode === "app" ? storeAppUrl : effectiveCatalogUrl;
	const activeQrImageUrl = (0, import_react.useMemo)(() => buildQrImageUrl(activeQrTargetUrl, 300), [activeQrTargetUrl]);
	const catalogQrMatrix = (0, import_react.useMemo)(() => generateQRMatrix(activeQrTargetUrl, 25), [activeQrTargetUrl]);
	const sharePayload = (0, import_react.useMemo)(() => buildCatalogShareWhatsAppUrl(effectiveCatalogUrl, settings.storeName || "متجر كادي", deliveryZones, currencySymbol, catalogData.payload.products.length), [
		effectiveCatalogUrl,
		settings.storeName,
		deliveryZones,
		currencySymbol,
		catalogData.payload.products.length
	]);
	const handleGenerateMyCatalog = () => {
		const res = buildCatalogLink(products, deliveryZones, settings, currencySymbol);
		setGeneratedUrl(res.url);
		setActiveTab("catalog");
		if (settings.enableSoundEffects) playSound("success");
		showToast(isAr ? `✅ تم توليد رابط كتالوجي بنجاح (${res.payload.products.length} منتج بالثمن والصور)` : `✅ Catalog link generated (${res.payload.products.length} items)`);
	};
	const handleCopyCatalogUrl = async () => {
		try {
			await navigator.clipboard.writeText(effectiveCatalogUrl);
			setCopiedLink(true);
			setTimeout(() => setCopiedLink(false), 2e3);
		} catch {}
	};
	const handleCopyWhatsAppStatusText = async () => {
		try {
			await navigator.clipboard.writeText(sharePayload.statusText);
			setCopiedStatusText(true);
			setTimeout(() => setCopiedStatusText(false), 2e3);
			showToast(isAr ? "تم نسخ نص الستاتوس الجاهز للنشر في واتساب" : "Status text copied!");
		} catch {}
	};
	const counts = (0, import_react.useMemo)(() => {
		return {
			all: remoteOrders.length,
			new: remoteOrders.filter((r) => r.status === "new").length,
			on_the_way: remoteOrders.filter((r) => r.status === "on_the_way").length,
			delivered: remoteOrders.filter((r) => r.status === "delivered").length,
			rejected: remoteOrders.filter((r) => r.status === "rejected").length
		};
	}, [remoteOrders]);
	const activeDeliveries = (0, import_react.useMemo)(() => remoteOrders.filter((r) => r.status === "new" || r.status === "on_the_way"), [remoteOrders]);
	const courierTotalToCollect = (0, import_react.useMemo)(() => activeDeliveries.reduce((sum, r) => sum + (r.grandTotal || 0), 0), [activeDeliveries]);
	const filteredOrders = (0, import_react.useMemo)(() => {
		const base = isCourierMode && statusFilter === "all" ? activeDeliveries : remoteOrders;
		if (statusFilter === "all") return base;
		return remoteOrders.filter((r) => r.status === statusFilter);
	}, [
		remoteOrders,
		statusFilter,
		isCourierMode,
		activeDeliveries
	]);
	const handleAcceptOrder = (ro) => {
		const res = acceptRemoteOrderToInvoice(ro.id, "cash");
		if (res.success && res.order) {
			showToast(isAr ? `✅ تم قبول الطلب ${ro.orderNumber} وتحويله لفاتورة ${res.order.orderNumber} مع التوصيل (+${ro.deliveryFee.toFixed(2)} ${currencySymbol})` : `✅ Converted ${ro.orderNumber} to Invoice ${res.order.orderNumber}`);
			setInvoiceModalOrder(res.order);
		} else showToast(res.message || (isAr ? "تعذر تحويل الطلب" : "Failed to convert"), false);
	};
	const handleStatusChange = (ro, nextStatus, notifyWa = false) => {
		updateRemoteOrderStatus(ro.id, nextStatus);
		if (notifyWa) {
			const { url } = buildOrderStatusWhatsAppUrl(ro, nextStatus, settings.storeName || "متجر كادي", currencySymbol);
			openExternalLinkSafely(url);
		}
		const label = nextStatus === "on_the_way" ? isAr ? "في الطريق" : "On the way" : nextStatus === "delivered" ? isAr ? "تم التوصيل" : "Delivered" : nextStatus === "rejected" ? isAr ? "مرفوض" : "Rejected" : isAr ? "جديد" : "New";
		showToast(isAr ? `تم تحديث حالة الطلب ${ro.orderNumber} إلى: ${label}` : `Updated ${ro.orderNumber} → ${label}`);
	};
	const handleSendWaStatusMessage = (ro, targetStatus) => {
		const { url } = buildOrderStatusWhatsAppUrl(ro, targetStatus, settings.storeName || "متجر كادي", currencySymbol);
		openExternalLinkSafely(url);
	};
	const handleCreateManualOrder = (e) => {
		e.preventDefault();
		const zone = deliveryZones.find((z) => z.id === manualZoneId) || deliveryZones[0] || {
			id: "zone-douar",
			name: "الدوار (فابور)",
			fee: 0,
			active: true
		};
		const items = Object.entries(manualItemQtyMap).filter(([, q]) => q > 0).map(([pid, qty]) => {
			const prod = products.find((p) => p.id === pid);
			if (!prod) return null;
			return {
				productId: prod.id,
				productName: prod.name,
				price: prod.price,
				costPrice: prod.costPrice,
				quantity: qty,
				total: Number((prod.price * qty).toFixed(2)),
				image: prod.image
			};
		}).filter((x) => x !== null);
		if (items.length === 0) {
			showToast(isAr ? "اختر منتجاً واحداً على الأقل" : "Pick at least one item", false);
			return;
		}
		const subtotal = Number(items.reduce((s, it) => s + it.total, 0).toFixed(2));
		const deliveryFee = Number(zone.fee || 0);
		const grandTotal = Number((subtotal + deliveryFee).toFixed(2));
		const created = createRemoteOrder({
			customerName: manualCustomerName.trim() || (isAr ? "زبون واتساب" : "WhatsApp Customer"),
			customerPhone: manualCustomerPhone.trim() || "-",
			customerAddress: manualCustomerAddress.trim() || void 0,
			deliveryZoneId: zone.id,
			deliveryZoneName: zone.name,
			deliveryFee,
			items,
			itemsSubtotal: subtotal,
			grandTotal,
			notes: manualNotes.trim() || void 0,
			source: "whatsapp_manual"
		});
		setShowManualOrderModal(false);
		setWaPasteText("");
		setWaParseFeedback(null);
		setManualCustomerName("");
		setManualCustomerPhone("");
		setManualCustomerAddress("");
		setManualNotes("");
		setManualItemQtyMap({});
		setActiveTab("orders");
		setStatusFilter("new");
		showToast(isAr ? `✅ تم تسجيل طلب واتساب جديد: ${created.orderNumber}` : `Created ${created.orderNumber}`);
	};
	const handleAutoParseWhatsAppText = () => {
		if (!waPasteText.trim()) return;
		const parsed = parseWhatsAppOrderMessage(waPasteText, products, deliveryZones);
		if (parsed.customerName) setManualCustomerName(parsed.customerName);
		if (parsed.customerPhone) setManualCustomerPhone(parsed.customerPhone);
		if (parsed.customerAddress) setManualCustomerAddress(parsed.customerAddress);
		if (parsed.notes) setManualNotes(parsed.notes);
		if (parsed.zoneId) setManualZoneId(parsed.zoneId);
		if (parsed.matchedCount > 0) setManualItemQtyMap(parsed.matchedItems);
		if (settings.enableSoundEffects) playSound("success");
		setWaParseFeedback(isAr ? `✅ تم التعرف على ${parsed.matchedCount} منتج(ات)${parsed.customerName ? ` للزبون "${parsed.customerName}"` : ""}${parsed.zoneId ? " وتحديد منطقة التوصيل تلقائياً" : ""}.` : `✅ Parsed ${parsed.matchedCount} item(s)${parsed.customerName ? ` for ${parsed.customerName}` : ""}.`);
	};
	const handleAddZone = (e) => {
		e.preventDefault();
		if (!newZoneName.trim()) return;
		addDeliveryZone({
			name: newZoneName.trim(),
			fee: Math.max(0, parseFloat(newZoneFee) || 0),
			active: true,
			estimatedMinutes: Math.max(5, parseInt(newZoneMinutes, 10) || 20)
		});
		setNewZoneName("");
		setNewZoneFee("5");
		setNewZoneMinutes("25");
		showToast(isAr ? "✅ تمت إضافة منطقة التوصيل" : "Delivery zone added");
	};
	const saveEditZone = (zone) => {
		updateDeliveryZone(zone.id, {
			name: editZoneName.trim() || zone.name,
			fee: Math.max(0, parseFloat(editZoneFee) || 0)
		});
		setEditingZoneId(null);
		showToast(isAr ? "تم تحديث منطقة التوصيل" : "Zone updated");
	};
	const manualFilteredProducts = (0, import_react.useMemo)(() => {
		const q = manualProdSearch.trim().toLowerCase();
		return products.filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, 24);
	}, [products, manualProdSearch]);
	const statusBadge = (st) => {
		switch (st) {
			case "new": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "px-2.5 py-1 rounded-lg text-[11px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
				children: isAr ? "جديد" : "New"
			});
			case "on_the_way": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "px-2.5 py-1 rounded-lg text-[11px] font-black bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border border-sky-200 dark:border-sky-800",
				children: isAr ? "في الطريق" : "On the way"
			});
			case "delivered": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "px-2.5 py-1 rounded-lg text-[11px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
				children: isAr ? "تم التوصيل" : "Delivered"
			});
			case "rejected": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "px-2.5 py-1 rounded-lg text-[11px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
				children: isAr ? "مرفوض" : "Rejected"
			});
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
					className: "text-xl font-black text-slate-900 dark:text-white flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "البيع عن بعد وطلبات واتساب" : "Remote Sales & WhatsApp Orders" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5",
					children: isAr ? "رابط كتالوجي بالثمن والصور، استقبال طلبات واتساب، قبول وتحويل لفاتورة، ومناطق التوصيل" : "Shareable product catalog, incoming WhatsApp orders, invoice conversion & delivery zones"
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleGenerateMyCatalog,
							className: "px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 shadow-sm transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link2, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "كتالوجي (توليد ومشاركة الرابط)" : "My Catalog Link" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setActiveTab("flyer"),
							className: "px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Newspaper, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صحيفة العروض PDF/صورة" : "Catalog Flyer" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowCatalogPreview(true),
							className: "px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صفحة البيع عن بعد (كزبون)" : "Customer Page" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setCourierModeToggle((prev) => !prev),
							className: `px-3.5 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors border ${isCourierMode ? "bg-violet-600 text-white border-violet-600 shadow-sm" : "bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800 hover:bg-violet-50"}`,
							title: isAr ? "وضع الموزّع لمتابعة التوصيلات وتحصيل المبالغ" : "Courier Delivery Mode",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? isCourierMode ? "وضع الموزّع مفعّل" : "وضع الموزّع (Livreur)" : "Courier Mode" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowManualOrderModal(true),
							className: "px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل طلب واتساب" : "Add WhatsApp Order" })]
						})
					]
				})]
			}),
			isCourierMode && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-violet-600 text-white flex flex-wrap items-center justify-between gap-3 shadow-sm",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-sm font-black",
						children: isAr ? `وضع الموزّع (Livreur) — ${currentUser.name}` : `Courier Delivery Mode — ${currentUser.name}`
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-xs text-violet-100",
						children: isAr ? `${activeDeliveries.length} طلبات جاهزة أو في الطريق للتوصيل` : `${activeDeliveries.length} active deliveries`
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-center gap-4",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-end",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[11px] text-violet-100",
							children: isAr ? "المبلغ الواجب تحصيله عند التسليم" : "Cash on Delivery Total"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xl font-black font-mono tabular-nums",
							children: [
								courierTotalToCollect.toFixed(2),
								" ",
								currencySymbol
							]
						})]
					})
				})]
			}),
			toastMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: `px-4 py-2.5 rounded-xl text-xs font-bold border ${toastMsg.ok ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"}`,
				children: toastMsg.text
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 lg:grid-cols-4 gap-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طلبات جديدة" : "New Orders" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums",
								children: counts.new
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 mt-0.5",
								children: isAr ? "تنتظر القبول أو الرفض" : "Awaiting accept/reject"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900/60 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs font-bold text-sky-700 dark:text-sky-300 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "في الطريق" : "On The Way" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-4 h-4" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums",
								children: counts.on_the_way
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 mt-0.5",
								children: isAr ? "تم إشعار الزبائن عبر واتساب" : "Dispatched for delivery"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تم التوصيل" : "Delivered" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums",
								children: counts.delivered
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 mt-0.5",
								children: isAr ? "مكتملة ومُفوترة" : "Completed & invoiced"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مناطق التوصيل" : "Delivery Zones" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, { className: "w-4 h-4 text-emerald-600" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums",
								children: deliveryZones.filter((z) => z.active).length
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 mt-0.5",
								children: isAr ? "مفعلة في الكتالوج والفواتير" : "Active in catalog & orders"
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setActiveTab("orders"),
						className: `px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${activeTab === "orders" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-4 h-4" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طلبات جديدة والتتبع" : "Orders Inbox" }),
							counts.new > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 font-mono",
								children: counts.new
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setActiveTab("catalog"),
						className: `px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${activeTab === "catalog" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "كتالوجي ومشاركة واتساب" : "Catalog & WhatsApp Share" })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setActiveTab("flyer"),
						className: `px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${activeTab === "flyer" ? "bg-amber-500 text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Newspaper, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صحيفة العروض للبيع عن بعد" : "Promotional Flyer" })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setActiveTab("zones"),
						className: `px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${activeTab === "zones" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مناطق التوصيل" : "Delivery Zones" })]
					})
				]
			}),
			activeTab === "orders" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						{
							id: "all",
							label: isAr ? `الكل (${counts.all})` : `All (${counts.all})`
						},
						{
							id: "new",
							label: isAr ? `طلبات جديدة (${counts.new})` : `New (${counts.new})`
						},
						{
							id: "on_the_way",
							label: isAr ? `في الطريق (${counts.on_the_way})` : `On the way (${counts.on_the_way})`
						},
						{
							id: "delivered",
							label: isAr ? `تم التوصيل (${counts.delivered})` : `Delivered (${counts.delivered})`
						},
						{
							id: "rejected",
							label: isAr ? `مرفوض (${counts.rejected})` : `Rejected (${counts.rejected})`
						}
					].map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setStatusFilter(f.id),
						className: `px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${statusFilter === f.id ? "bg-slate-900 dark:bg-emerald-600 text-white border-transparent" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300"}`,
						children: f.label
					}, f.id))
				}), filteredOrders.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-10 rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-10 h-10 text-slate-300 mx-auto" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-sm font-bold text-slate-600 dark:text-slate-300",
							children: isAr ? "لا توجد طلبات عن بعد في هذا التصنيف حالياً" : "No remote orders in this filter"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowCatalogPreview(true),
								className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold",
								children: isAr ? "جرّب طلب زبون من الكتالوج" : "Try Customer Catalog Order"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowManualOrderModal(true),
								className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold",
								children: isAr ? "+ تسجيل طلب واتساب يدوياً" : "+ Log WhatsApp Order"
							})]
						})
					]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-1 xl:grid-cols-2 gap-4",
					children: filteredOrders.map((ro) => {
						const linkedOrder = ro.linkedOrderId ? orders.find((o) => o.id === ro.linkedOrderId) : void 0;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between gap-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-start justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono font-black text-sm text-slate-900 dark:text-white",
												children: ro.orderNumber
											}),
											statusBadge(ro.status),
											ro.linkedOrderNumber && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
												children: isAr ? `فاتورة ${ro.linkedOrderNumber}` : `Inv ${ro.linkedOrderNumber}`
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "text-[11px] text-slate-400 mt-1 font-mono",
										children: new Date(ro.createdAt).toLocaleString(isAr ? "ar-MA" : "fr-FR")
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-end",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500",
											children: isAr ? "المجموع مع التوصيل" : "Total incl. delivery"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums",
											children: [
												ro.grandTotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "font-extrabold text-slate-900 dark:text-white",
												children: ro.customerName
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-slate-500 flex items-center gap-1.5 font-mono",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3 h-3" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: ro.customerPhone }),
													ro.customerPhone && ro.customerPhone !== "-" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
														href: `tel:${ro.customerPhone.replace(/\s+/g, "")}`,
														className: "px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-sans font-bold hover:underline",
														children: isAr ? "اتصال" : "Call"
													})
												]
											}),
											ro.customerAddress && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-slate-500 flex items-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, { className: "w-3 h-3 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: ro.customerAddress })]
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "sm:text-end space-y-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-bold text-[11px]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-3.5 h-3.5" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: ro.deliveryZoneName }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono",
													children: [
														"(",
														ro.deliveryFee === 0 ? isAr ? "فابور" : "Free" : `+${ro.deliveryFee.toFixed(2)} ${currencySymbol}`,
														")"
													]
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[11px] text-slate-500 font-mono tabular-nums",
											children: [
												isAr ? "السلع:" : "Items:",
												" ",
												ro.itemsSubtotal.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs",
									children: ro.items.map((it, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "px-3 py-2 flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-semibold text-slate-800 dark:text-slate-200 truncate",
											children: [it.productName, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-slate-400 font-mono ms-1.5",
												children: ["×", it.quantity]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "font-mono font-bold text-slate-900 dark:text-white tabular-nums shrink-0",
											children: [
												it.total.toFixed(2),
												" ",
												currencySymbol
											]
										})]
									}, idx))
								}),
								ro.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] text-slate-500 italic px-1",
									children: isAr ? `ملاحظة: ${ro.notes}` : `Note: ${ro.notes}`
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-1.5",
										children: [
											ro.status === "new" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => handleAcceptOrder(ro),
												className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-2xs",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "قبول وتحويل لفاتورة" : "Accept → Invoice" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => handleStatusChange(ro, "rejected"),
												className: "px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold flex items-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رفض" : "Reject" })]
											})] }),
											ro.status !== "rejected" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold",
												children: [
													{
														id: "new",
														label: isAr ? "جديد" : "New"
													},
													{
														id: "on_the_way",
														label: isAr ? "في الطريق" : "On Way"
													},
													{
														id: "delivered",
														label: isAr ? "تم التوصيل" : "Delivered"
													}
												].map((st) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => handleStatusChange(ro, st.id),
													className: `px-2.5 py-1 rounded-lg transition-colors ${ro.status === st.id ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs" : "text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white"}`,
													children: st.label
												}, st.id))
											}),
											(ro.status === "new" || ro.status === "on_the_way") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => {
													markRemoteOrderDeliveredAndCollected(ro.id, currentUser.name);
													if (settings.enableSoundEffects) playSound("success");
													showToast(isAr ? `✅ تم تأكيد التوصيل وتحصيل ${ro.grandTotal.toFixed(2)} ${currencySymbol} (${ro.orderNumber})` : `✅ Delivered & collected ${ro.grandTotal.toFixed(2)} ${currencySymbol}`);
												},
												className: "px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-black flex items-center gap-1.5 shadow-2xs",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تم التوصيل وتحصيل المبلغ ✓" : "Delivered & Collected ✓" })]
											}),
											ro.status === "delivered" && ro.collectedOnDelivery && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[10px] font-black text-emerald-700 dark:text-emerald-300",
												children: isAr ? `تم التحصيل (${ro.assignedCourierName || currentUser.name}) ✓` : `Collected (${ro.assignedCourierName || currentUser.name}) ✓`
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => handleSendWaStatusMessage(ro, ro.status === "delivered" ? "delivered" : ro.status === "rejected" ? "rejected" : "on_the_way"),
												className: "px-2.5 py-1.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-[11px] font-bold flex items-center gap-1",
												title: isAr ? "إرسال رسالة واتساب للزبون: الطلب ديالك في الطريق" : "Notify customer via WhatsApp",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: ro.status === "delivered" ? isAr ? "واتساب: تم التوصيل" : "WA Delivered" : isAr ? "واتساب: في الطريق" : "WA On the way" })]
											}),
											linkedOrder && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setInvoiceModalOrder(linkedOrder),
												className: "px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-[11px] font-bold flex items-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الفاتورة / PDF" : "Invoice" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: async () => {
													try {
														const res = await downloadAndSendInvoiceViaWhatsApp({
															order: linkedOrder,
															settings,
															currencySymbol,
															language,
															customerPhoneOverride: ro.customerPhone
														});
														if (settings.enableSoundEffects) playSound("success");
														showToast(res.mode === "native_file_share" ? isAr ? `✅ تم تحميل ومشاركة PDF (${res.filename})` : `✅ Shared PDF (${res.filename})` : isAr ? `✅ تم تحميل PDF (${res.filename}) وفتح واتساب الزبون — أرفق الملف واضغط إرسال` : `✅ PDF downloaded (${res.filename}) & WhatsApp opened`);
													} catch {
														if (settings.enableSoundEffects) playSound("error");
														showToast(isAr ? "تعذر تجهيز PDF للفاتورة" : "Failed to export invoice PDF", false);
													}
												},
												className: "px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1",
												title: isAr ? "تنزيل الفاتورة PDF وإرسالها في واتساب للزبون" : "Download PDF & Send via WhatsApp",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "PDF + واتساب" : "PDF + WA" })]
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => deleteRemoteOrder(ro.id),
												className: "p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40",
												title: isAr ? "حذف" : "Delete",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
											})
										]
									})]
								})
							]
						}, ro.id);
					})
				})]
			}),
			activeTab === "catalog" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5 shadow-xs",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link2, { className: "w-5 h-5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رابط كتالوجي الإلكتروني بالثمن والصور" : "My Shareable Store Catalog Link" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 mt-0.5",
								children: isAr ? `يتضمن ${catalogData.payload.products.length} منتجاً متوفراً مع الصور والأثمان ومناطق التوصيل.` : `Includes ${catalogData.payload.products.length} in-stock products with prices, images, and delivery zones.`
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleGenerateMyCatalog,
								className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحديث الرابط الآن" : "Refresh Catalog Link" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4 text-green-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رقم الواتساب الذي يستقبل طلبات الزبائن:" : "WhatsApp Number for Incoming Orders:" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "tel",
									value: waPhoneInput,
									onChange: (e) => setWaPhoneInput(e.target.value),
									placeholder: "06XXXXXXXX / +2126XXXXXXXX",
									className: "flex-1 px-3.5 py-2 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										updateSettings({ whatsappBusinessPhone: waPhoneInput.trim() });
										showToast(isAr ? "✅ تم حفظ رقم واتساب المتجر" : "WhatsApp phone saved");
									},
									className: "px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold",
									children: isAr ? "حفظ" : "Save"
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "text-xs font-bold text-slate-600 dark:text-slate-400",
								children: isAr ? "رابط الكتالوج الجاهز للمشاركة:" : "Generated Catalog URL:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									readOnly: true,
									value: effectiveCatalogUrl,
									dir: "ltr",
									className: "flex-1 px-3.5 py-2.5 text-xs font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleCopyCatalogUrl,
									className: "px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5",
									children: [copiedLink ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedLink ? isAr ? "تم النسخ" : "Copied" : isAr ? "نسخ" : "Copy" })]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => openExternalLinkSafely(sharePayload.url),
									className: "py-3 px-4 rounded-2xl bg-green-600 hover:bg-green-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مشاركة في واتساب" : "Share on WhatsApp" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										handleCopyWhatsAppStatusText();
										openExternalLinkSafely(sharePayload.url);
									},
									className: "py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نشر في ستاتوس واتساب" : "Share to WA Status" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowCatalogPreview(true),
									className: "py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-bold flex items-center justify-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "معاينة كزبون" : "Open Storefront" })]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs font-black text-emerald-900 dark:text-emerald-300",
									children: isAr ? "نص رسالة واتساب / الستاتوس الجاهز:" : "Ready WhatsApp / Status Caption:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleCopyWhatsAppStatusText,
									className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1",
									children: [copiedStatusText ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نسخ النص" : "Copy Text" })]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
								className: "text-xs font-sans whitespace-pre-wrap text-slate-700 dark:text-slate-300 leading-relaxed",
								children: sharePayload.statusText
							})]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center text-center space-y-4 shadow-xs",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "w-full flex items-center justify-between gap-2 flex-wrap",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رمز QR المتجر الحقيقي" : "Scannable Store QR" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-[11px] font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setQrMode("app");
										setQrImgFailed(false);
									},
									className: `px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap ${qrMode === "app" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900"}`,
									children: isAr ? "التطبيق المباشر" : "Store App"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setQrMode("catalog");
										setQrImgFailed(false);
									},
									className: `px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap ${qrMode === "catalog" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 dark:text-slate-300 hover:text-slate-900"}`,
									children: isAr ? "رابط الكتالوج" : "Catalog Link"
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-4 rounded-2xl bg-white border border-slate-200 shadow-xs",
							children: !qrImgFailed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: activeQrImageUrl,
								alt: isAr ? "رمز QR متجر كادي بوس" : "Kadi POS Store QR Code",
								width: 192,
								height: 192,
								onError: () => setQrImgFailed(true),
								className: "w-48 h-48 object-contain rounded-lg"
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
								viewBox: `0 0 ${catalogQrMatrix.length} ${catalogQrMatrix.length}`,
								className: "w-48 h-48",
								shapeRendering: "crispEdges",
								children: catalogQrMatrix.map((row, rIdx) => row.map((cell, cIdx) => cell ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
									x: cIdx,
									y: rIdx,
									width: "1",
									height: "1",
									fill: "#0f172a"
								}, `${rIdx}-${cIdx}`) : null))
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							dir: "ltr",
							className: "w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate",
							children: activeQrTargetUrl
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "w-full grid grid-cols-2 gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: async () => {
									try {
										await navigator.clipboard.writeText(activeQrImageUrl);
										setCopiedQrImage(true);
										setTimeout(() => setCopiedQrImage(false), 2e3);
									} catch {}
								},
								className: "py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap",
								children: [copiedQrImage ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedQrImage ? isAr ? "تم نسخ QR" : "QR Copied" : isAr ? "نسخ رابط QR" : "Copy QR URL" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => openExternalLinkSafely(activeQrImageUrl),
								className: "py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح / تحميل QR" : "Open QR" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-500 max-w-xs leading-relaxed",
							children: isAr ? "يمكن للزبون مسح هذا الرمز بكاميرا الهاتف لفتح التطبيق أو كتالوج متجرك مباشرة." : "Customers can scan this QR code with their phone camera to open your store directly."
						})
					]
				})]
			}),
			activeTab === "zones" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleAddZone,
					className: "lg:col-span-4 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة منطقة توصيل جديدة" : "Add Delivery Zone" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1",
							children: isAr ? "اسم المنطقة *" : "Zone Name *"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							required: true,
							value: newZoneName,
							onChange: (e) => setNewZoneName(e.target.value),
							placeholder: isAr ? "مثال: الحي الصناعي" : "e.g. Downtown",
							className: "w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? `ثمن التوصيل (${currencySymbol})` : `Fee (${currencySymbol})`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								step: "any",
								min: "0",
								required: true,
								value: newZoneFee,
								onChange: (e) => setNewZoneFee(e.target.value),
								className: "w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1",
								children: isAr ? "المدة (دقيقة)" : "ETA (min)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								min: "5",
								value: newZoneMinutes,
								onChange: (e) => setNewZoneMinutes(e.target.value),
								className: "w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							className: "w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة المنطقة" : "Save Zone" })]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "lg:col-span-8 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-sm font-black text-slate-900 dark:text-white",
							children: isAr ? "مناطق التوصيل المفعلة وتكلفة الشحن" : "Configured Delivery Zones & Pricing"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] text-slate-500",
							children: isAr ? "يُضاف الثمن تلقائياً للفاتورة عند الطلب" : "Automatically added to invoices"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden",
						children: deliveryZones.map((zone) => {
							const isEditing = editingZoneId === zone.id;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40",
								children: isEditing ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2 flex-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: editZoneName,
											onChange: (e) => setEditZoneName(e.target.value),
											className: "px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											step: "any",
											min: "0",
											value: editZoneFee,
											onChange: (e) => setEditZoneFee(e.target.value),
											className: "w-24 px-3 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => saveEditZone(zone),
											className: "px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold",
											children: isAr ? "حفظ" : "Save"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setEditingZoneId(null),
											className: "px-3 py-1.5 rounded-xl border border-slate-300 text-xs",
											children: isAr ? "إلغاء" : "Cancel"
										})
									]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-4 h-4" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: zone.name }), !zone.active && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-1.5 py-0.2 rounded text-[10px] bg-slate-200 dark:bg-slate-800 text-slate-500",
											children: isAr ? "معطلة" : "Paused"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-500 font-mono tabular-nums mt-0.5",
										children: [zone.fee === 0 ? isAr ? "التوصيل فابور (0.00)" : "Free Delivery (0.00)" : `${zone.fee.toFixed(2)} ${currencySymbol}`, zone.estimatedMinutes ? ` · ~${zone.estimatedMinutes} min` : ""]
									})] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => updateDeliveryZone(zone.id, { active: !zone.active }),
											className: `px-2.5 py-1 rounded-lg text-[11px] font-bold border ${zone.active ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300" : "bg-slate-100 border-slate-200 text-slate-500 dark:bg-slate-800 dark:border-slate-700"}`,
											children: zone.active ? isAr ? "مفعلة" : "Active" : isAr ? "موقفة" : "Inactive"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												setEditingZoneId(zone.id);
												setEditZoneName(zone.name);
												setEditZoneFee(String(zone.fee));
											},
											className: "p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
											title: isAr ? "تعديل" : "Edit",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PenLine, { className: "w-4 h-4" })
										}),
										deliveryZones.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => deleteDeliveryZone(zone.id),
											className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40",
											title: isAr ? "حذف" : "Delete",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
										})
									]
								})] })
							}, zone.id);
						})
					})]
				})]
			}),
			activeTab === "flyer" && (() => {
				const availableProducts = products.filter((p) => (p.stock || 0) > 0);
				const flyerProducts = availableProducts.filter((p) => selectedFlyerProductIds.includes(p.id));
				const effectiveFlyerProducts = (flyerProducts.length > 0 ? flyerProducts : availableProducts.slice(0, 9)).slice(0, 18);
				const flyerPayloadItems = effectiveFlyerProducts.map((p) => {
					const cat = categories.find((c) => c.id === p.categoryId);
					return {
						id: p.id,
						name: p.name,
						price: p.price,
						unitType: p.unitType,
						categoryName: cat?.name || (isAr ? "عرض متوفر" : "Featured"),
						color: p.color || "#059669"
					};
				});
				const flyerInput = {
					title: flyerTitle,
					subtitle: flyerSubtitle,
					products: flyerPayloadItems,
					zones: deliveryZones,
					catalogUrl: effectiveCatalogUrl,
					qrMatrix: catalogQrMatrix,
					whatsappPhone: waPhoneInput || settings.whatsappBusinessPhone || settings.phone || "",
					settings,
					currencySymbol,
					language
				};
				const filteredPicker = availableProducts.filter((p) => !flyerSearch.trim() || p.name.toLowerCase().includes(flyerSearch.trim().toLowerCase())).slice(0, 40);
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-5 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-base font-black text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Newspaper, { className: "w-5 h-5 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إعداد صحيفة العروض للبيع عن بعد" : "Promotional Catalog Flyer" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-500 mt-0.5",
								children: isAr ? "أنشئ نشرة عروض مصوّرة بأثمان المنتجات ومناطق التوصيل ورمز QR وحمّلها كملف PDF أو صورة للستاتوس والواتساب." : "Build a printable A4 catalog newspaper/flyer with prices, zones & QR code."
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "عنوان الصحيفة الرئيسي:" : "Flyer Headline:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: flyerTitle,
									onChange: (e) => setFlyerTitle(e.target.value),
									className: "w-full px-3 py-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
									children: isAr ? "النص الترويجي:" : "Promo Subtitle:"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: flyerSubtitle,
									onChange: (e) => setFlyerSubtitle(e.target.value),
									className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: exportingFlyer,
										onClick: () => {
											try {
												const res = generateAndDownloadRemoteFlyerPdf(flyerInput);
												if (settings.enableSoundEffects) playSound("success");
												showToast(isAr ? `📄 تم تحميل صحيفة العروض PDF: ${res.filename}` : `Downloaded ${res.filename}`);
											} catch {
												if (settings.enableSoundEffects) playSound("error");
												showToast(isAr ? "تعذر إنشاء ملف PDF" : "PDF export failed", false);
											}
										},
										className: "py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 text-white text-xs font-black flex items-center justify-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحميل الصحيفة PDF" : "Save Flyer PDF" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: exportingFlyer,
										onClick: async () => {
											setExportingFlyer(true);
											try {
												const res = await generateAndDownloadRemoteFlyerPng(flyerInput);
												if (settings.enableSoundEffects) playSound("success");
												showToast(isAr ? `🖼️ تم حفظ صورة الصحيفة للستاتوس: ${res.filename}` : `Saved ${res.filename}`);
											} catch {
												if (settings.enableSoundEffects) playSound("error");
												showToast(isAr ? "تعذر حفظ الصورة" : "PNG export failed", false);
											} finally {
												setExportingFlyer(false);
											}
										},
										className: "py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center justify-center gap-1.5",
										children: [exportingFlyer ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Image, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "صورة للستاتوس PNG" : "Save Image PNG" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: exportingFlyer,
										onClick: async () => {
											setExportingFlyer(true);
											try {
												const res = await shareRemoteFlyerOnWhatsApp(flyerInput);
												if (settings.enableSoundEffects) playSound("success");
												showToast(res.mode === "native_file_share" ? isAr ? `✅ تمت مشاركة الصحيفة (${res.filename})` : `Shared ${res.filename}` : isAr ? `✅ تم حفظ صورة الصحيفة (${res.filename}) وفتح واتساب لإرسالها مع رابط الطلب` : `Saved ${res.filename} & opened WhatsApp`);
											} catch {
												if (settings.enableSoundEffects) playSound("error");
												showToast(isAr ? "تعذر مشاركة الصحيفة" : "Share failed", false);
											} finally {
												setExportingFlyer(false);
											}
										},
										className: "sm:col-span-2 py-2.5 px-3 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحميل صورة الصحيفة + إرسال في واتساب" : "Download Flyer & Share on WhatsApp" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShowCatalogPreview(true),
										className: "sm:col-span-2 py-2.5 px-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-black flex items-center justify-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فتح صفحة البيع عن بعد التفاعلية (للزبون)" : "Open Interactive Storefront Page" })]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-extrabold text-slate-800 dark:text-slate-200",
											children: isAr ? `المنتجات المعروضة بالصحيفة (${effectiveFlyerProducts.length}/18)` : `Featured Items (${effectiveFlyerProducts.length}/18)`
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2 text-[11px]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setSelectedFlyerProductIds(availableProducts.slice(0, 12).map((p) => p.id)),
												className: "font-bold text-emerald-600 hover:underline",
												children: isAr ? "أول 12 منتج" : "Top 12"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setSelectedFlyerProductIds([]),
												className: "font-bold text-slate-400 hover:text-rose-500",
												children: isAr ? "مسح" : "Clear"
											})]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: flyerSearch,
										onChange: (e) => setFlyerSearch(e.target.value),
										placeholder: isAr ? "ابحث عن منتج لإضافته للصحيفة..." : "Search product...",
										className: "w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "max-h-56 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800",
										children: filteredPicker.map((p) => {
											const checked = selectedFlyerProductIds.includes(p.id);
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2 min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "checkbox",
														checked,
														onChange: () => setSelectedFlyerProductIds((prev) => prev.includes(p.id) ? prev.filter((id) => id !== p.id) : prev.length >= 18 ? prev : [...prev, p.id]),
														className: "w-4 h-4 rounded text-emerald-600"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-semibold text-slate-800 dark:text-slate-200 truncate",
														children: p.name
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono font-bold text-emerald-600 shrink-0",
													children: [
														p.price.toFixed(2),
														" ",
														currencySymbol
													]
												})]
											}, p.id);
										})
									})
								]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-7 bg-white text-slate-900 rounded-3xl border border-slate-200 shadow-sm overflow-hidden",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "bg-emerald-950 text-white p-5 sm:p-6 border-b-4 border-emerald-400 flex flex-wrap items-center justify-between gap-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "inline-block px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black mb-1.5",
										children: isAr ? "📰 نشرة وعروض البيع عن بعد" : "📰 REMOTE CATALOG FLYER"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
										className: "text-xl font-black tracking-tight",
										children: flyerTitle
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-emerald-100 mt-1",
										children: flyerSubtitle
									})
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-end space-y-0.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-sm font-black text-emerald-300",
											children: settings.storeName
										}),
										waPhoneInput && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xs font-mono text-white flex items-center justify-end gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: waPhoneInput })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] font-mono text-emerald-200/80",
											children: (/* @__PURE__ */ new Date()).toLocaleDateString(isAr ? "ar-MA" : "fr-FR")
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-5 bg-slate-50",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3",
									children: effectiveFlyerProducts.map((p) => {
										const cat = categories.find((c) => c.id === p.categoryId);
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs flex flex-col justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "px-3 py-1.5 text-[10px] font-black text-white flex items-center justify-between",
													style: { backgroundColor: p.color || "#059669" },
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "truncate",
														children: cat?.name || (isAr ? "عرض متوفر" : "Available")
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-mono opacity-90",
														children: p.unitType
													})]
												}),
												p.image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "h-24 w-full bg-slate-100 overflow-hidden",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
														src: p.image,
														alt: p.name,
														className: "w-full h-full object-cover"
													})
												}) : null,
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "p-3",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-xs font-extrabold text-slate-900 leading-snug line-clamp-2",
														children: p.name
													})
												})
											] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "px-3 pb-3",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "py-1.5 px-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-center font-mono font-black text-base text-emerald-700 tabular-nums",
													children: [
														p.price.toFixed(2),
														" ",
														currencySymbol
													]
												})
											})]
										}, p.id);
									})
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "bg-slate-900 text-white p-5 flex flex-wrap items-center justify-between gap-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2 flex-1 min-w-[220px]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xs font-black text-amber-400 flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "مناطق التوصيل المتاحة:" : "Delivery Zones:" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex flex-wrap gap-1.5",
											children: deliveryZones.filter((z) => z.active).map((z) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-100",
												children: [
													z.name,
													":",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-emerald-400 font-mono",
														children: z.fee === 0 ? isAr ? "فابور" : "Free" : `${z.fee} ${currencySymbol}`
													})
												]
											}, z.id))
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-emerald-200",
											children: isAr ? "📱 امسح رمز QR لفتح صفحة البيع عن بعد واختيار المنتجات وإرسال الطلب واتساب مباشرة." : "📱 Scan QR code to open storefront and order via WhatsApp."
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "p-2 rounded-2xl bg-white shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
										viewBox: `0 0 ${catalogQrMatrix.length} ${catalogQrMatrix.length}`,
										className: "w-24 h-24",
										shapeRendering: "crispEdges",
										children: catalogQrMatrix.map((row, rIdx) => row.map((cell, cIdx) => cell ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
											x: cIdx,
											y: rIdx,
											width: "1",
											height: "1",
											fill: "#0f172a"
										}, `${rIdx}-${cIdx}`) : null))
									})
								})]
							})
						]
					})]
				});
			})(),
			showCatalogPreview && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs overflow-y-auto",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PublicCatalogView, {
					isPreview: true,
					onClosePreview: () => setShowCatalogPreview(false),
					onOrderCreated: (num) => {
						showToast(isAr ? `📥 وصل طلب جديد #${num} إلى طلبات جديدة!` : `New Order #${num} received!`);
						setActiveTab("orders");
						setStatusFilter("new");
					}
				})
			}),
			showManualOrderModal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleCreateManualOrder,
					className: "w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4 text-green-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تسجيل طلب وارد من واتساب" : "Log Incoming WhatsApp Order" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowManualOrderModal(false),
								className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-5 overflow-y-auto space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "text-xs font-black text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(WandSparkles, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "لصق رسالة طلب واتساب (تفكيك تلقائي)" : "Paste WhatsApp Order Message (Auto-Parse)" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: handleAutoParseWhatsAppText,
												disabled: !waPasteText.trim(),
												className: "px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-[11px] font-black transition-colors",
												children: isAr ? "تحليل وتعبئة تلقائية" : "Auto-Fill Order"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
											rows: 3,
											value: waPasteText,
											onChange: (e) => setWaPasteText(e.target.value),
											placeholder: isAr ? "ألصق هنا رسالة الطلب التي أرسلها الزبون في واتساب لاستخراج الاسم، الهاتف، المنطقة، والمنتجات تلقائياً..." : "Paste the incoming WhatsApp order message here to auto-fill customer, zone & items...",
											className: "w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl focus:outline-hidden focus:border-emerald-500"
										}),
										waParseFeedback && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-300",
											children: waParseFeedback
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "اسم الزبون *" : "Customer Name *"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											required: true,
											value: manualCustomerName,
											onChange: (e) => setManualCustomerName(e.target.value),
											placeholder: isAr ? "مثال: سعاد التازي" : "Customer Name",
											className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "رقم الهاتف *" : "Phone *"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "tel",
											required: true,
											value: manualCustomerPhone,
											onChange: (e) => setManualCustomerPhone(e.target.value),
											placeholder: "06XXXXXXXX",
											className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1",
											children: isAr ? "منطقة التوصيل *" : "Delivery Zone *"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
											value: manualZoneId,
											onChange: (e) => setManualZoneId(e.target.value),
											className: "w-full px-3 py-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl",
											children: deliveryZones.filter((z) => z.active).map((z) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
												value: z.id,
												children: [
													z.name,
													" (",
													z.fee === 0 ? isAr ? "فابور" : "Free" : `+${z.fee} ${currencySymbol}`,
													")"
												]
											}, z.id))
										})] })
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: manualCustomerAddress,
										onChange: (e) => setManualCustomerAddress(e.target.value),
										placeholder: isAr ? "العنوان بالتفصيل (اختياري)..." : "Delivery Address...",
										className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: manualNotes,
										onChange: (e) => setManualNotes(e.target.value),
										placeholder: isAr ? "ملاحظات الطلب..." : "Notes...",
										className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "text-xs font-extrabold text-slate-700 dark:text-slate-300",
											children: isAr ? "اختر السلع المطلوبة:" : "Select Ordered Items:"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: manualProdSearch,
											onChange: (e) => setManualProdSearch(e.target.value),
											placeholder: isAr ? "بحث..." : "Search...",
											className: "px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800",
										children: manualFilteredProducts.map((p) => {
											const q = manualItemQtyMap[p.id] || 0;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-2.5 flex items-center justify-between gap-2 text-xs",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "font-bold text-slate-900 dark:text-white truncate",
														children: p.name
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[11px] font-mono text-emerald-600",
														children: [
															p.price.toFixed(2),
															" ",
															currencySymbol
														]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2 shrink-0",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => setManualItemQtyMap((prev) => ({
																...prev,
																[p.id]: Math.max(0, (prev[p.id] || 0) - 1)
															})),
															className: "w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold",
															children: "-"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "w-6 text-center font-mono font-bold tabular-nums",
															children: q
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => setManualItemQtyMap((prev) => ({
																...prev,
																[p.id]: (prev[p.id] || 0) + 1
															})),
															className: "w-7 h-7 rounded-lg bg-emerald-600 text-white font-bold",
															children: "+"
														})
													]
												})]
											}, p.id);
										})
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex justify-end gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowManualOrderModal(false),
								className: "px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black",
								children: isAr ? "إدراج في طلبات جديدة" : "Add to New Orders"
							})]
						})
					]
				})
			}),
			invoiceModalOrder && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReceiptModal, {
				order: invoiceModalOrder,
				initialViewMode: "detailed",
				onClose: () => setInvoiceModalOrder(null)
			})
		]
	});
};
export { RemoteSalesView };
