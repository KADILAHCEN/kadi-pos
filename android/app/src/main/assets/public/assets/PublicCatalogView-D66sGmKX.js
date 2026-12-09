import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { $ as REMOTE_ORDERS_CHANNEL, Q as PUBLIC_CATALOG_SNAPSHOT_KEY, Y as DEFAULT_DELIVERY_ZONES, c as PUBLISHED_WEB_CATALOG_CHANGED_EVENT, d as resolvePublishedProductsList, l as REMOTE_CATALOG_BROADCAST_CHANNEL, n as usePos, nt as buildCustomerWhatsAppOrderUrl, on as playSound, ot as decodeCatalogFromHash, st as openExternalLinkSafely, u as hasCuratedWebCatalog } from "./PosContext-D12rrcE0.js";
import { s as subscribePublicStorefrontCatalog, t as fetchPublicStorefrontCatalog } from "./catalogService-BEkcApPV.js";
import { G as Search, Hn as CircleCheck, Jn as Check, L as ShoppingBag, O as Store, On as Copy, St as Minus, W as Send, at as Plus, ct as Phone, kt as MapPin, mt as Package, p as User, w as Trash2, y as Truck, yr as ArrowRight } from "./vendor-ui-cArkjv07.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/remote/PublicCatalogView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var PublicCatalogView = ({ isPreview = false, onClosePreview, onOrderCreated }) => {
	const { products: contextProducts, categories, deliveryZones: contextZones, settings, currencySymbol: ctxCurrency, language, createRemoteOrder, publishedWebProductIds } = usePos();
	const isAr = language === "ar";
	const [liveCloudCatalog, setLiveCloudCatalog] = (0, import_react.useState)(null);
	const [snapshotTick, setSnapshotTick] = (0, import_react.useState)(0);
	const hashCatalog = (0, import_react.useMemo)(() => {
		if (isPreview) return null;
		return decodeCatalogFromHash();
	}, [isPreview]);
	(0, import_react.useEffect)(() => {
		const bump = () => setSnapshotTick((n) => n + 1);
		window.addEventListener(PUBLISHED_WEB_CATALOG_CHANGED_EVENT, bump);
		window.addEventListener("storage", bump);
		let bc = null;
		try {
			if (typeof BroadcastChannel !== "undefined") {
				bc = new BroadcastChannel(REMOTE_CATALOG_BROADCAST_CHANNEL);
				bc.onmessage = () => bump();
			}
		} catch {}
		return () => {
			window.removeEventListener(PUBLISHED_WEB_CATALOG_CHANGED_EVENT, bump);
			window.removeEventListener("storage", bump);
			bc?.close();
		};
	}, []);
	(0, import_react.useEffect)(() => {
		if (isPreview) return;
		let active = true;
		let unsub = null;
		const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
		const requestedStore = params?.get("storeId") || params?.get("store") || null;
		fetchPublicStorefrontCatalog(requestedStore).then((cat) => {
			if (!active || !cat) return;
			setLiveCloudCatalog(cat);
			if (cat.catalogId) unsub = subscribePublicStorefrontCatalog(cat.catalogId, (updated) => {
				if (!active) return;
				if (updated && updated.isPublished) setLiveCloudCatalog(updated);
			}, () => {});
		}).catch(() => {});
		return () => {
			active = false;
			unsub?.();
		};
	}, [isPreview]);
	const snapshot = (0, import_react.useMemo)(() => {
		try {
			const raw = localStorage.getItem(PUBLIC_CATALOG_SNAPSHOT_KEY);
			return raw ? JSON.parse(raw) : null;
		} catch {
			return null;
		}
	}, [snapshotTick]);
	const isCurated = hasCuratedWebCatalog();
	const externalPayload = hashCatalog || (!isPreview && contextProducts.length === 0 ? snapshot : null);
	const catalogProducts = (0, import_react.useMemo)(() => {
		if (contextProducts.length > 0 && isCurated) return resolvePublishedProductsList(contextProducts, publishedWebProductIds);
		if (!isPreview && contextProducts.length === 0 && liveCloudCatalog) return liveCloudCatalog.products.map((p) => ({
			id: p.id,
			name: p.name,
			price: p.price,
			costPrice: 0,
			stock: p.stock,
			image: p.image,
			unitType: p.unitType,
			categoryId: p.categoryId
		}));
		if (externalPayload && externalPayload.products.length > 0) return externalPayload.products;
		if (contextProducts && contextProducts.length > 0) return contextProducts.filter((p) => (p.stock || 0) > 0).slice(0, 80);
		return snapshot?.products || [];
	}, [
		contextProducts,
		isCurated,
		publishedWebProductIds,
		isPreview,
		liveCloudCatalog,
		externalPayload,
		snapshot
	]);
	const activeZones = (0, import_react.useMemo)(() => {
		const filtered = (externalPayload && externalPayload.zones.length > 0 ? externalPayload.zones : contextZones && contextZones.length > 0 ? contextZones : snapshot?.zones || DEFAULT_DELIVERY_ZONES).filter((z) => z.active);
		return filtered.length > 0 ? filtered : DEFAULT_DELIVERY_ZONES;
	}, [
		externalPayload,
		contextZones,
		snapshot
	]);
	const preferCloudStoreMeta = !isPreview && contextProducts.length === 0 && Boolean(liveCloudCatalog);
	const storeName = (preferCloudStoreMeta ? liveCloudCatalog?.storeName : void 0) || externalPayload?.storeName || settings.storeName || snapshot?.storeName || "متجر كادي";
	const storeAddress = (preferCloudStoreMeta ? liveCloudCatalog?.storeAddress : void 0) || externalPayload?.storeAddress || settings.address || snapshot?.storeAddress || "";
	const storeDescription = (preferCloudStoreMeta ? liveCloudCatalog?.storeDescription : void 0) || externalPayload?.storeDescription || settings.storeDescription || snapshot?.storeDescription || "";
	const storeImage = (preferCloudStoreMeta ? liveCloudCatalog?.storeImage : void 0) || externalPayload?.storeImage || settings.websiteImage || settings.storeLogo || snapshot?.storeImage || "";
	const currencySymbol = (preferCloudStoreMeta ? liveCloudCatalog?.currency : void 0) || externalPayload?.currencySymbol || ctxCurrency || snapshot?.currencySymbol || "د.م";
	const merchantWa = (preferCloudStoreMeta ? liveCloudCatalog?.storePhone : void 0) || externalPayload?.whatsappPhone || settings.whatsappBusinessPhone || settings.phone || snapshot?.whatsappPhone || "";
	const [searchTerm, setSearchTerm] = (0, import_react.useState)("");
	const [selectedCatId, setSelectedCatId] = (0, import_react.useState)("cat-all");
	const [quantities, setQuantities] = (0, import_react.useState)({});
	const [selectedZoneId, setSelectedZoneId] = (0, import_react.useState)(activeZones[0]?.id || "zone-douar");
	const [customerName, setCustomerName] = (0, import_react.useState)("");
	const [customerPhone, setCustomerPhone] = (0, import_react.useState)("");
	const [customerAddress, setCustomerAddress] = (0, import_react.useState)("");
	const [notes, setNotes] = (0, import_react.useState)("");
	const [errorMsg, setErrorMsg] = (0, import_react.useState)(null);
	const [submittedOrderNo, setSubmittedOrderNo] = (0, import_react.useState)(null);
	const [copiedMsg, setCopiedMsg] = (0, import_react.useState)(false);
	const selectedZone = (0, import_react.useMemo)(() => activeZones.find((z) => z.id === selectedZoneId) || activeZones[0] || DEFAULT_DELIVERY_ZONES[0], [activeZones, selectedZoneId]);
	const filteredProducts = (0, import_react.useMemo)(() => {
		const q = searchTerm.trim().toLowerCase();
		return catalogProducts.filter((p) => {
			const matchesSearch = !q || p.name.toLowerCase().includes(q);
			const matchesCat = selectedCatId === "cat-all" || !("categoryId" in p) || p.categoryId === selectedCatId;
			return matchesSearch && matchesCat;
		});
	}, [
		catalogProducts,
		searchTerm,
		selectedCatId
	]);
	const CATALOG_PAGE_SIZE = 36;
	const [visibleCatalogLimit, setVisibleCatalogLimit] = (0, import_react.useState)(CATALOG_PAGE_SIZE);
	const loadMoreCatalogRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		setVisibleCatalogLimit(CATALOG_PAGE_SIZE);
	}, [searchTerm, selectedCatId]);
	const visibleCatalogProducts = (0, import_react.useMemo)(() => filteredProducts.slice(0, visibleCatalogLimit), [filteredProducts, visibleCatalogLimit]);
	(0, import_react.useEffect)(() => {
		const sentinel = loadMoreCatalogRef.current;
		if (!sentinel || visibleCatalogLimit >= filteredProducts.length) return;
		if (typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) setVisibleCatalogLimit((prev) => Math.min(filteredProducts.length, prev + CATALOG_PAGE_SIZE));
		}, { rootMargin: "240px" });
		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [visibleCatalogLimit, filteredProducts.length]);
	const cartItems = (0, import_react.useMemo)(() => {
		return Object.entries(quantities).filter(([, qty]) => qty > 0).map(([productId, qty]) => {
			const prod = catalogProducts.find((p) => p.id === productId);
			if (!prod) return null;
			return {
				productId: prod.id,
				productName: prod.name,
				price: prod.price,
				costPrice: prod.costPrice || 0,
				quantity: qty,
				total: Number((prod.price * qty).toFixed(2)),
				image: prod.image
			};
		}).filter((it) => it !== null);
	}, [quantities, catalogProducts]);
	const itemsSubtotal = (0, import_react.useMemo)(() => Number(cartItems.reduce((s, it) => s + it.total, 0).toFixed(2)), [cartItems]);
	const deliveryFee = Number(selectedZone?.fee || 0);
	const grandTotal = Number((itemsSubtotal + deliveryFee).toFixed(2));
	const totalItemsCount = (0, import_react.useMemo)(() => cartItems.reduce((s, it) => s + it.quantity, 0), [cartItems]);
	const changeQty = (productId, delta) => {
		setQuantities((prev) => {
			const next = Math.max(0, Number(((prev[productId] || 0) + delta).toFixed(2)));
			if (next === 0) {
				const copy = { ...prev };
				delete copy[productId];
				return copy;
			}
			return {
				...prev,
				[productId]: next
			};
		});
		if (settings.enableSoundEffects) playSound("click");
	};
	const handleSubmitWhatsAppOrder = (e) => {
		e.preventDefault();
		setErrorMsg(null);
		if (cartItems.length === 0) {
			setErrorMsg(isAr ? "المرجو اختيار منتج واحد على الأقل من الكتالوج." : "Please select at least one product.");
			return;
		}
		if (!customerName.trim()) {
			setErrorMsg(isAr ? "المرجو إدخال اسم الزبون الكامل." : "Please enter your name.");
			return;
		}
		const created = createRemoteOrder({
			customerName: customerName.trim(),
			customerPhone: customerPhone.trim() || "غير مسجل",
			customerAddress: customerAddress.trim() || void 0,
			deliveryZoneId: selectedZone.id,
			deliveryZoneName: selectedZone.name,
			deliveryFee,
			items: cartItems,
			itemsSubtotal,
			grandTotal,
			notes: notes.trim() || void 0,
			source: isPreview ? "storefront" : "catalog_link"
		});
		try {
			if (typeof BroadcastChannel !== "undefined") {
				const bc = new BroadcastChannel(REMOTE_ORDERS_CHANNEL);
				bc.postMessage({
					type: "NEW_REMOTE_ORDER",
					order: created
				});
				bc.close();
			}
		} catch {}
		const { url } = buildCustomerWhatsAppOrderUrl(merchantWa, {
			storeName,
			customerName: customerName.trim(),
			customerPhone: customerPhone.trim(),
			customerAddress: customerAddress.trim(),
			zone: selectedZone,
			items: cartItems,
			itemsSubtotal,
			grandTotal,
			currencySymbol,
			notes: notes.trim()
		});
		openExternalLinkSafely(url);
		setSubmittedOrderNo(created.orderNumber);
		setQuantities({});
		onOrderCreated?.(created.orderNumber);
	};
	const handleCopyOrderSummary = async () => {
		if (cartItems.length === 0) return;
		const { message } = buildCustomerWhatsAppOrderUrl(merchantWa, {
			storeName,
			customerName: customerName.trim() || (isAr ? "زبون" : "Customer"),
			customerPhone: customerPhone.trim(),
			customerAddress: customerAddress.trim(),
			zone: selectedZone,
			items: cartItems,
			itemsSubtotal,
			grandTotal,
			currencySymbol,
			notes: notes.trim()
		});
		try {
			await navigator.clipboard.writeText(message);
			setCopiedMsg(true);
			setTimeout(() => setCopiedMsg(false), 2e3);
		} catch {}
	};
	const exitCatalogToPos = () => {
		if (onClosePreview) {
			onClosePreview();
			return;
		}
		if (typeof window !== "undefined") {
			const cleanUrl = `${window.location.origin}${window.location.pathname}`;
			window.history.replaceState({}, "", cleanUrl);
			window.location.reload();
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
				className: "sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0 overflow-hidden border border-emerald-500/20",
							children: storeImage ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: storeImage,
								alt: storeName,
								referrerPolicy: "no-referrer",
								className: "w-full h-full object-cover"
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Store, { className: "w-6 h-6" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight truncate",
								children: storeName
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5",
								children: [
									merchantWa && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "inline-flex items-center gap-1 font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3 h-3 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											dir: "ltr",
											children: merchantWa
										})]
									}),
									storeAddress && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "inline-flex items-center gap-1 truncate max-w-[220px] sm:max-w-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, { className: "w-3 h-3 shrink-0 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: storeAddress
										})]
									}),
									!merchantWa && !storeAddress && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-bold text-emerald-600 dark:text-emerald-400",
										children: isAr ? "كتالوج الطلب المباشر عبر واتساب" : "Direct WhatsApp Storefront"
									})
								]
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 font-mono tabular-nums",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-4 h-4 text-emerald-600" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									totalItemsCount,
									" ",
									isAr ? "منتج" : "items"
								] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									grandTotal.toFixed(2),
									" ",
									currencySymbol
								] })
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: exitCatalogToPos,
							className: "px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isPreview ? isAr ? "إغلاق المعاينة" : "Close Preview" : isAr ? "دخول التاجر / POS" : "Merchant POS" })]
						})]
					})]
				})
			}),
			(storeDescription || storeImage || storeAddress) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center gap-4",
					children: [storeImage && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-full sm:w-28 h-28 sm:h-20 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: storeImage,
							alt: storeName,
							referrerPolicy: "no-referrer",
							className: "w-full h-full object-cover"
						})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex-1 min-w-0 space-y-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-sm sm:text-base font-black text-slate-900 dark:text-white",
								children: storeName
							}),
							storeDescription && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed",
								children: storeDescription
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-0.5",
								children: [merchantWa && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										dir: "ltr",
										children: merchantWa
									})]
								}), storeAddress && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, { className: "w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: storeAddress })]
								})]
							})
						]
					})]
				})
			}),
			submittedOrderNo && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "bg-emerald-600 text-white px-4 py-3",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-5 h-5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `تم إرسال طلبك بنجاح! رقم الطلب: ${submittedOrderNo} — وصل إلى "طلبات جديدة" في المتجر.` : `Order ${submittedOrderNo} sent & registered in New Orders!` })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setSubmittedOrderNo(null),
						className: "px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[11px]",
						children: isAr ? "إخفاء" : "Dismiss"
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "lg:col-span-7 space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: searchTerm,
								onChange: (e) => setSearchTerm(e.target.value),
								placeholder: isAr ? "ابحث عن منتج بالاسم..." : "Search products...",
								className: "w-full ps-10 pe-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden focus:border-emerald-500"
							})]
						}), categories.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-1.5 overflow-x-auto pb-1",
							children: categories.map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setSelectedCatId(cat.id),
								className: `px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${selectedCatId === cat.id ? "bg-emerald-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`,
								children: isAr ? cat.name : cat.nameEn || cat.name
							}, cat.id))
						})]
					}), filteredProducts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-10 rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-10 h-10 text-slate-300 mx-auto" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm font-bold text-slate-500",
							children: isAr ? "لا توجد منتجات مطابقة للبحث حالياً" : "No matching products available"
						})]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-2 sm:grid-cols-3 gap-3.5",
							children: visibleCatalogProducts.map((prod) => {
								const qty = quantities[prod.id] || 0;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `rounded-2xl bg-white dark:bg-slate-900 border overflow-hidden flex flex-col justify-between transition-all shadow-2xs ${qty > 0 ? "border-emerald-500 ring-2 ring-emerald-500/20" : "border-slate-200 dark:border-slate-800 hover:border-slate-300"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "aspect-[4/3] bg-slate-100 dark:bg-slate-800 relative overflow-hidden flex items-center justify-center",
										children: [prod.image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: prod.image,
											alt: prod.name,
											className: "w-full h-full object-cover",
											loading: "lazy"
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-10 h-10 text-slate-300 dark:text-slate-600" }), qty > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "absolute top-2 end-2 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-black font-mono tabular-nums shadow",
											children: ["×", qty]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 flex-1 flex flex-col justify-between gap-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
											className: "text-xs font-extrabold text-slate-900 dark:text-white line-clamp-2 leading-snug",
											children: prod.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-sm font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono tabular-nums",
											children: [
												prod.price.toFixed(2),
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[11px] font-bold",
													children: currencySymbol
												})
											]
										})] }), qty === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => changeQty(prod.id, 1),
											className: "w-full py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 dark:bg-slate-800 dark:hover:bg-emerald-600 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أضف للطلب" : "Add" })]
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-1 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-1",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => changeQty(prod.id, -1),
													className: "w-7 h-7 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-rose-50 hover:text-rose-600 transition-colors",
													children: qty <= 1 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3.5 h-3.5" })
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono font-black text-xs text-emerald-800 dark:text-emerald-300 tabular-nums",
													children: qty
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => changeQty(prod.id, 1),
													className: "w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 transition-colors",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" })
												})
											]
										})]
									})]
								}, prod.id);
							})
						}), filteredProducts.length > visibleCatalogProducts.length && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							ref: loadMoreCatalogRef,
							className: "p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-bold text-slate-600 dark:text-slate-300 tabular-nums",
								children: isAr ? `عرض ${visibleCatalogProducts.length} من أصل ${filteredProducts.length} منتج` : `Showing ${visibleCatalogProducts.length} of ${filteredProducts.length}`
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setVisibleCatalogLimit((prev) => Math.min(filteredProducts.length, prev + CATALOG_PAGE_SIZE)),
									className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold",
									children: isAr ? `عرض المزيد (+${CATALOG_PAGE_SIZE})` : `Load +${CATALOG_PAGE_SIZE}`
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setVisibleCatalogLimit(filteredProducts.length),
									className: "px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold",
									children: isAr ? "عرض الكل" : "All"
								})]
							})]
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSubmitWhatsAppOrder,
					className: "lg:col-span-5 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 lg:sticky lg:top-24",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
								className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سلة طلبك وإرسال واتساب" : "Your Order & WhatsApp Checkout" })]
							}), cartItems.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setQuantities({}),
								className: "text-[11px] font-bold text-rose-600 hover:underline",
								children: isAr ? "إفراغ السلة" : "Clear"
							})]
						}),
						cartItems.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "py-6 px-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500",
							children: isAr ? "اختر المنتجات من الكتالوج لتظهر هنا ويُحسب المجموع تلقائياً." : "Select items from the catalog to build your order."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800",
							children: cartItems.map((it) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-2.5 flex items-center justify-between gap-2 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "font-bold text-slate-900 dark:text-white truncate",
										children: it.productName
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] text-slate-500 font-mono tabular-nums",
										children: [
											it.quantity,
											" × ",
											it.price.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-black text-emerald-700 dark:text-emerald-400 tabular-nums",
										children: [
											it.total.toFixed(2),
											" ",
											currencySymbol
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => changeQty(it.productId, -it.quantity),
										className: "p-1 text-slate-400 hover:text-rose-600",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
									})]
								})]
							}, it.productId))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "text-xs font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "اختر منطقة التوصيل:" : "Delivery Zone:" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2",
								children: activeZones.map((zone) => {
									const isSelected = selectedZone?.id === zone.id;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setSelectedZoneId(zone.id),
										className: `p-2.5 rounded-xl border text-start flex items-center justify-between transition-all ${isSelected ? "border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20" : "border-slate-200 dark:border-slate-800 hover:border-slate-300"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-xs font-extrabold text-slate-900 dark:text-white",
											children: zone.name
										}), zone.estimatedMinutes !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] text-slate-500",
											children: isAr ? `حوالي ${zone.estimatedMinutes} دقيقة` : `~${zone.estimatedMinutes} min`
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `px-2 py-0.5 rounded-lg text-xs font-black font-mono tabular-nums ${zone.fee === 0 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"}`,
											children: zone.fee === 0 ? isAr ? "فابور (0)" : "Free" : `+${zone.fee.toFixed(2)} ${currencySymbol}`
										})]
									}, zone.id);
								})
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1 mb-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الاسم الكامل *" : "Full Name *" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									required: true,
									value: customerName,
									onChange: (e) => setCustomerName(e.target.value),
									placeholder: isAr ? "مثال: كريم بنعلي" : "Customer Name",
									className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1 mb-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "رقم الهاتف / واتساب" : "Phone / WhatsApp" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "tel",
										value: customerPhone,
										onChange: (e) => setCustomerPhone(e.target.value),
										placeholder: "06XXXXXXXX",
										className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1 mb-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "العنوان / الحي / الدوار" : "Address" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: customerAddress,
										onChange: (e) => setCustomerAddress(e.target.value),
										placeholder: isAr ? "رقم الدار أو الحي..." : "Street / Neighborhood",
										className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
									})] })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: notes,
									onChange: (e) => setNotes(e.target.value),
									placeholder: isAr ? "ملاحظة إضافية للطلب (اختياري)..." : "Optional delivery note...",
									className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-500",
										children: isAr ? "مجموع المنتجات:" : "Items Subtotal:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-bold tabular-nums",
										children: [
											itemsSubtotal.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-500",
										children: isAr ? `التوصيل (${selectedZone?.name || ""}):` : "Delivery Fee:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums",
										children: deliveryFee === 0 ? isAr ? "فابور (0.00)" : "Free" : `+${deliveryFee.toFixed(2)} ${currencySymbol}`
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center text-sm font-black",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المجموع النهائي:" : "Grand Total:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono text-emerald-600 dark:text-emerald-400 text-base tabular-nums",
										children: [
											grandTotal.toFixed(2),
											" ",
											currencySymbol
										]
									})]
								})
							]
						}),
						errorMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300",
							children: errorMsg
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "flex-1 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال الطلب واتساب تلقائياً" : "Send Order via WhatsApp" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: handleCopyOrderSummary,
								disabled: cartItems.length === 0,
								className: "py-3 px-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40",
								title: isAr ? "نسخ نص الطلب" : "Copy order message",
								children: copiedMsg ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-4 h-4" })
							})]
						})
					]
				})]
			})
		]
	});
};
export { PublicCatalogView };
