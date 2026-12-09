import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { k as onAuthStateChanged } from "./vendor-firebase-QwNe-HSH.js";
import { Er as ArrowDownUp, K as Search, Nt as LogOut, O as Sun, Pn as Cloud, Pt as LogIn, R as ShoppingBag, Y as Scale, Zn as Check, et as RefreshCw, ht as Package, jt as MapPin, lt as Phone, ot as Plus, r as X, w as Trash2, wt as Minus, xt as Moon } from "./vendor-ui-BYzNiyuv.js";
import { a as resolveOwnerKadiPosDocId, f as consumeGoogleRedirectResult, n as formatUnitLabel, o as subscribeOwnerKadiPosCatalog, r as publishCatalogSnapshot, s as subscribePublicStorefrontCatalog, t as fetchPublicStorefrontCatalog, u as auth, v as signInWithGoogleForFirestore, y as signOutFromFirestore } from "./catalogService-BEkcApPV.js";
import { t as catalog_empty_shelf_1796573053200_default } from "./catalog_empty_shelf_1796573053200-D_aTU4QA.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/assets/images/hero_storefront_display_1796573053298.jpg
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var hero_storefront_display_1796573053298_default = "/assets/hero_storefront_display_1796573053298-nsdiOFVh.jpg";
// src/website/ProductImage.tsx
var import_jsx_runtime = require_jsx_runtime();
var ProductImage = ({ src, alt, accentColor, className = "" }) => {
	const [hasError, setHasError] = (0, import_react.useState)(false);
	const cleanSrc = (src || "").trim();
	if (Boolean(cleanSrc) && !hasError) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
		src: cleanSrc,
		alt,
		referrerPolicy: "no-referrer",
		loading: "lazy",
		onError: () => setHasError(true),
		className: `w-full h-full object-cover ${className}`
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `relative w-full h-full overflow-hidden bg-stone-100 dark:bg-slate-800 ${className}`,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
			src: catalog_empty_shelf_1796573053200_default,
			alt,
			referrerPolicy: "no-referrer",
			loading: "lazy",
			className: "w-full h-full object-cover opacity-55 dark:opacity-35"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-gradient-to-t from-stone-900/55 via-stone-900/15 to-transparent",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "w-11 h-11 rounded-lg flex items-center justify-center mb-2 bg-white/90 dark:bg-slate-900/90 text-stone-700 dark:text-slate-200 border border-stone-200/80 dark:border-slate-700/80",
				style: accentColor ? { borderColor: accentColor } : void 0,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { className: "w-5 h-5" })
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-xs font-semibold text-white drop-shadow-sm line-clamp-2 max-w-[18ch]",
				children: alt
			})]
		})]
	});
};
// src/website/WebsiteApp.tsx
function isWeightedProduct(product) {
	return product.unitType === "kg" || product.unitType === "gram" || product.unitType === "liter";
}
function getWeightPresets(product) {
	if (product.unitType === "gram") return [
		{
			label: "100 غ",
			qty: 100,
			kgDisplay: "0.1"
		},
		{
			label: "250 غ",
			sub: "رابعة",
			qty: 250,
			kgDisplay: "0.25"
		},
		{
			label: "500 غ",
			sub: "نص كيلو",
			qty: 500,
			kgDisplay: "0.5"
		},
		{
			label: "1 كغ",
			sub: "1000 غ",
			qty: 1e3,
			kgDisplay: "1"
		},
		{
			label: "2 كغ",
			sub: "2000 غ",
			qty: 2e3,
			kgDisplay: "2"
		}
	];
	if (product.unitType === "liter") return [
		{
			label: "0.5 لتر",
			sub: "نص لتر",
			qty: .5,
			kgDisplay: "0.5"
		},
		{
			label: "1 لتر",
			qty: 1,
			kgDisplay: "1"
		},
		{
			label: "2 لتر",
			qty: 2,
			kgDisplay: "2"
		},
		{
			label: "5 لتر",
			qty: 5,
			kgDisplay: "5"
		}
	];
	return [
		{
			label: "250 غ",
			sub: "رابعة",
			qty: .25,
			kgDisplay: "0.25"
		},
		{
			label: "500 غ",
			sub: "نص كيلو",
			qty: .5,
			kgDisplay: "0.5"
		},
		{
			label: "1 كغ",
			qty: 1,
			kgDisplay: "1"
		},
		{
			label: "1.5 كغ",
			qty: 1.5,
			kgDisplay: "1.5"
		},
		{
			label: "2 كغ",
			qty: 2,
			kgDisplay: "2"
		},
		{
			label: "5 كغ",
			qty: 5,
			kgDisplay: "5"
		}
	];
}
function formatSelectedMeasure(product, qty) {
	if (product.unitType === "kg") {
		if (qty > 0 && qty < 1) return `${qty} كغ (${Math.round(qty * 1e3)} غ)`;
		return `${qty} كغ`;
	}
	if (product.unitType === "gram") {
		if (qty >= 1e3) return `${Number((qty / 1e3).toFixed(3))} كغ (${qty} غ)`;
		return `${qty} غ`;
	}
	if (product.unitType === "liter") return `${qty} لتر`;
	return `${qty} ${formatUnitLabel(product.unitType)}`;
}
var WebsiteApp = () => {
	const [theme, setTheme] = (0, import_react.useState)(() => {
		if (typeof document !== "undefined") return document.documentElement.classList.contains("dark") ? "dark" : "light";
		return "light";
	});
	(0, import_react.useEffect)(() => {
		const root = document.documentElement;
		if (theme === "dark") root.classList.add("dark");
		else root.classList.remove("dark");
		root.setAttribute("dir", "rtl");
		root.setAttribute("lang", "ar");
	}, [theme]);
	const requestedStoreId = (0, import_react.useMemo)(() => {
		if (typeof window === "undefined") return null;
		const params = new URLSearchParams(window.location.search);
		return params.get("store") || params.get("catalog") || null;
	}, []);
	const [authReady, setAuthReady] = (0, import_react.useState)(false);
	const [firebaseUser, setFirebaseUser] = (0, import_react.useState)(null);
	const [catalog, setCatalog] = (0, import_react.useState)(null);
	const [publicCatalogTimestamp, setPublicCatalogTimestamp] = (0, import_react.useState)(0);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [errorMessage, setErrorMessage] = (0, import_react.useState)(null);
	const [authBusy, setAuthBusy] = (0, import_react.useState)(false);
	const [publishing, setPublishing] = (0, import_react.useState)(false);
	const [publishNotice, setPublishNotice] = (0, import_react.useState)(null);
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [selectedCategoryId, setSelectedCategoryId] = (0, import_react.useState)("all");
	const [onlyInStock, setOnlyInStock] = (0, import_react.useState)(false);
	const [sortOrder, setSortOrder] = (0, import_react.useState)("default");
	const [activeProduct, setActiveProduct] = (0, import_react.useState)(null);
	const [detailQty, setDetailQty] = (0, import_react.useState)(1);
	const [weightInputStr, setWeightInputStr] = (0, import_react.useState)("1");
	const [cart, setCart] = (0, import_react.useState)([]);
	const [isCartOpen, setIsCartOpen] = (0, import_react.useState)(false);
	const [customerName, setCustomerName] = (0, import_react.useState)("");
	const [customerPhone, setCustomerPhone] = (0, import_react.useState)("");
	const [customerAddress, setCustomerAddress] = (0, import_react.useState)("");
	const [orderCopied, setOrderCopied] = (0, import_react.useState)(false);
	const lastAutoPublishedTsRef = (0, import_react.useRef)(0);
	(0, import_react.useEffect)(() => {
		consumeGoogleRedirectResult();
		const unsub = onAuthStateChanged(auth, (user) => {
			setFirebaseUser(user);
			setAuthReady(true);
		});
		return () => unsub();
	}, []);
	(0, import_react.useEffect)(() => {
		if (!authReady) return;
		let active = true;
		let unsubFirestore = null;
		const loadCatalog = async () => {
			setLoading(true);
			setErrorMessage(null);
			try {
				if (firebaseUser && firebaseUser.emailVerified) {
					const existingPub = await fetchPublicStorefrontCatalog(requestedStoreId);
					if (!active) return;
					if (existingPub && existingPub.isPublished) {
						setCatalog(existingPub);
						setPublicCatalogTimestamp(existingPub.sourceLastUpdated || 0);
						setLoading(false);
						unsubFirestore = subscribePublicStorefrontCatalog(existingPub.catalogId, (updated) => {
							if (!active) return;
							if (updated && updated.isPublished) {
								setCatalog(updated);
								setPublicCatalogTimestamp(updated.sourceLastUpdated || 0);
							}
						}, () => {});
						return;
					}
					const ownerDocId = await resolveOwnerKadiPosDocId(firebaseUser);
					if (!active) return;
					if (ownerDocId) {
						unsubFirestore = subscribeOwnerKadiPosCatalog(ownerDocId, (liveCatalog) => {
							if (!active) return;
							setCatalog(liveCatalog);
							setLoading(false);
						}, (err) => {
							if (!active) return;
							setErrorMessage(err.message);
							setLoading(false);
						});
						return;
					}
				}
				const publicData = await fetchPublicStorefrontCatalog(requestedStoreId);
				if (!active) return;
				setCatalog(publicData);
				setPublicCatalogTimestamp(publicData?.sourceLastUpdated || 0);
				setLoading(false);
				if (publicData?.catalogId) unsubFirestore = subscribePublicStorefrontCatalog(publicData.catalogId, (updated) => {
					if (!active) return;
					if (updated && updated.isPublished) {
						setCatalog(updated);
						setPublicCatalogTimestamp(updated.sourceLastUpdated || 0);
					}
				}, () => {});
			} catch (err) {
				if (!active) return;
				setErrorMessage(err instanceof Error ? err.message : "تعذر قراءة المنتجات من Firestore. تأكد من الاتصال بالإنترنت.");
				setLoading(false);
			}
		};
		loadCatalog();
		return () => {
			active = false;
			if (unsubFirestore) unsubFirestore();
		};
	}, [
		authReady,
		firebaseUser,
		requestedStoreId
	]);
	const handlePublishCatalog = (0, import_react.useCallback)(async (silent = false) => {
		if (!firebaseUser || !catalog || !catalog.ownerUid) return;
		if (catalog.ownerUid !== firebaseUser.uid) return;
		setPublishing(true);
		try {
			await publishCatalogSnapshot({
				user: firebaseUser,
				catalog,
				catalogId: requestedStoreId || "main"
			});
			setPublicCatalogTimestamp(catalog.sourceLastUpdated || Date.now());
			lastAutoPublishedTsRef.current = catalog.sourceLastUpdated || Date.now();
			if (!silent) {
				setPublishNotice("تم تحديث الكتالوج العام بنجاح ليشاهده جميع الزوار");
				window.setTimeout(() => setPublishNotice(null), 4e3);
			}
		} catch (err) {
			if (!silent) setErrorMessage(err instanceof Error ? err.message : "تعذر نشر الكتالوج العام في Firestore");
		} finally {
			setPublishing(false);
		}
	}, [
		firebaseUser,
		catalog,
		requestedStoreId
	]);
	(0, import_react.useEffect)(() => {
		if (!firebaseUser || !firebaseUser.emailVerified || !catalog) return;
		if (!catalog.ownerUid || catalog.ownerUid !== firebaseUser.uid) return;
		if (catalog.products.length === 0) return;
		const sourceTs = catalog.sourceLastUpdated || 0;
		if (sourceTs <= publicCatalogTimestamp || sourceTs === lastAutoPublishedTsRef.current) return;
		const timer = window.setTimeout(() => {
			lastAutoPublishedTsRef.current = sourceTs;
			handlePublishCatalog(true);
		}, 1500);
		return () => window.clearTimeout(timer);
	}, [
		firebaseUser,
		catalog,
		publicCatalogTimestamp,
		handlePublishCatalog
	]);
	const handleGoogleSignIn = async () => {
		setAuthBusy(true);
		setErrorMessage(null);
		try {
			await signInWithGoogleForFirestore();
		} catch (err) {
			const msg = err instanceof Error ? err.message : "تعذر تسجيل الدخول عبر Google";
			if (msg !== "auth/popup-closed-by-user") setErrorMessage(msg);
		} finally {
			setAuthBusy(false);
		}
	};
	const handleSignOut = async () => {
		setAuthBusy(true);
		try {
			await signOutFromFirestore();
		} finally {
			setAuthBusy(false);
		}
	};
	const categoryNameMap = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		(catalog?.categories || []).forEach((c) => {
			map.set(c.id, c.name);
		});
		return map;
	}, [catalog]);
	const filteredProducts = (0, import_react.useMemo)(() => {
		const list = catalog?.products || [];
		const q = searchQuery.trim().toLowerCase();
		const filtered = list.filter((p) => {
			if (selectedCategoryId !== "all" && p.categoryId !== selectedCategoryId) return false;
			if (onlyInStock && p.stock <= 0) return false;
			if (q) {
				const catName = (categoryNameMap.get(p.categoryId) || "").toLowerCase();
				return p.name.toLowerCase().includes(q) || (p.nameEn || "").toLowerCase().includes(q) || catName.includes(q);
			}
			return true;
		});
		if (sortOrder === "price_asc") return [...filtered].sort((a, b) => a.price - b.price);
		if (sortOrder === "price_desc") return [...filtered].sort((a, b) => b.price - a.price);
		return filtered;
	}, [
		catalog,
		searchQuery,
		selectedCategoryId,
		onlyInStock,
		sortOrder,
		categoryNameMap
	]);
	const storeStats = (0, import_react.useMemo)(() => {
		const all = catalog?.products || [];
		const inStockCount = all.filter((p) => p.stock > 0).length;
		const weightedCount = all.filter((p) => isWeightedProduct(p)).length;
		const categoriesCount = (catalog?.categories || []).length;
		return {
			totalProducts: all.length,
			inStockCount,
			weightedCount,
			categoriesCount
		};
	}, [catalog]);
	const openProductModal = (product) => {
		setActiveProduct(product);
		if (product.unitType === "gram") {
			setDetailQty(500);
			setWeightInputStr("0.5");
		} else if (product.unitType === "kg" || product.unitType === "liter") {
			setDetailQty(1);
			setWeightInputStr("1");
		} else {
			setDetailQty(1);
			setWeightInputStr("1");
		}
	};
	const addToCart = (product, qty = 1) => {
		if (product.stock <= 0 || qty <= 0) return;
		setCart((prev) => {
			const idx = prev.findIndex((item) => item.product.id === product.id);
			if (idx >= 0) {
				const next = [...prev];
				const newQty = Number((next[idx].quantity + qty).toFixed(3));
				next[idx] = {
					...next[idx],
					quantity: newQty
				};
				return next;
			}
			return [...prev, {
				product,
				quantity: Number(qty.toFixed(3))
			}];
		});
	};
	const updateCartItemQty = (productId, delta) => {
		setCart((prev) => prev.map((item) => {
			if (item.product.id !== productId) return item;
			const nextQty = Number((item.quantity + delta).toFixed(3));
			if (nextQty <= 0) return null;
			return {
				...item,
				quantity: nextQty
			};
		}).filter((x) => x !== null));
	};
	const removeFromCart = (productId) => {
		setCart((prev) => prev.filter((item) => item.product.id !== productId));
	};
	const cartCount = cart.length;
	const cartTotal = (0, import_react.useMemo)(() => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0), [cart]);
	const currency = catalog?.currency || "د.م";
	const storeName = (catalog?.storeName || "").trim() || "kadi pos";
	const storeImage = (catalog?.storeImage || "").trim();
	const storeDescription = (catalog?.storeDescription || "").trim();
	const storeAddress = (catalog?.storeAddress || "").trim();
	const storePhone = (catalog?.storePhone || "").trim();
	(0, import_react.useEffect)(() => {
		if (typeof document !== "undefined" && storeName) document.title = storeName;
	}, [storeName]);
	const buildOrderText = () => {
		const lines = cart.map((item, idx) => `${idx + 1}. ${item.product.name} — ${formatSelectedMeasure(item.product, item.quantity)} × ${item.product.price.toFixed(2)} = ${(item.product.price * item.quantity).toFixed(2)} ${currency}`);
		const header = `طلب جديد من موقع ${storeName}`;
		const customerBlock = [
			customerName.trim() ? `الاسم: ${customerName.trim()}` : "",
			customerPhone.trim() ? `الهاتف: ${customerPhone.trim()}` : "",
			customerAddress.trim() ? `العنوان: ${customerAddress.trim()}` : ""
		].filter(Boolean).join("\n");
		return [
			header,
			"---",
			...lines,
			"---",
			`المجموع الإجمالي: ${cartTotal.toFixed(2)} ${currency}`,
			customerBlock
		].filter(Boolean).join("\n");
	};
	const handleCopyOrder = async () => {
		try {
			await navigator.clipboard.writeText(buildOrderText());
			setOrderCopied(true);
			window.setTimeout(() => setOrderCopied(false), 2500);
		} catch {}
	};
	const whatsappOrderHref = (0, import_react.useMemo)(() => {
		const rawPhone = (catalog?.storePhone || "").replace(/[^0-9]/g, "");
		if (!rawPhone || cart.length === 0) return null;
		return `https://wa.me/${rawPhone.startsWith("0") ? `212${rawPhone.slice(1)}` : rawPhone}?text=${encodeURIComponent(buildOrderText())}`;
	}, [
		catalog?.storePhone,
		cart,
		customerName,
		customerPhone,
		customerAddress,
		storeName,
		currency,
		cartTotal
	]);
	const isOwnerSession = Boolean(firebaseUser && firebaseUser.emailVerified && catalog?.ownerUid && catalog.ownerUid === firebaseUser.uid);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-screen flex flex-col bg-[#FAFAF8] dark:bg-slate-950 text-stone-900 dark:text-slate-100 font-sans",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
				className: "sticky top-0 z-40 bg-[#FAFAF8]/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-stone-200 dark:border-slate-800",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
							href: "#hero",
							className: "flex items-center gap-2.5 text-lg sm:text-xl font-extrabold tracking-tight text-stone-900 dark:text-white whitespace-nowrap shrink-0",
							children: [storeImage && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: storeImage,
								alt: storeName,
								referrerPolicy: "no-referrer",
								className: "w-8 h-8 rounded-lg object-cover border border-stone-200 dark:border-slate-700 shrink-0"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: storeName })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("nav", {
							className: "hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-slate-300",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: "#hero",
									className: "hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0",
									children: "الرئيسية"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: "#products",
									className: "hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0",
									children: "المنتجات"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: "#categories",
									className: "hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0",
									children: "الأقسام"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: "#store-footer",
									className: "hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0",
									children: "معلومات المتجر"
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setIsCartOpen(true),
								className: "inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-4 h-4 shrink-0" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الطلبية" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums",
										children: [
											"(",
											cartCount,
											")"
										]
									})
								]
							})
						})
					]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
				className: "flex-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
					id: "hero",
					className: "border-b border-stone-200 dark:border-slate-800",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "lg:col-span-6 flex flex-col justify-center gap-5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-semibold text-emerald-700 dark:text-emerald-400",
										children: "كتالوج المتجر المباشر · متزامن مع Firestore"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
										className: "text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight text-stone-900 dark:text-white [text-wrap:balance]",
										children: [
											"جميع منتجات ",
											storeName,
											" بالصور والأثمنة"
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-base text-stone-600 dark:text-slate-300 leading-relaxed max-w-xl",
										children: storeDescription || "تصفح المنتجات المعروضة مباشرة من المتجر، وتأكد من الثمن وخيارات العبار بالكيلو في الوقت الحقيقي قبل تأكيد طلبك."
									}),
									(storePhone || storeAddress) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-700 dark:text-slate-300",
										children: [storePhone && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
											href: `tel:${storePhone}`,
											className: "inline-flex items-center gap-1.5 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 hover:underline",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Phone, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												dir: "ltr",
												children: storePhone
											})]
										}), storeAddress && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "inline-flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, { className: "w-4 h-4 shrink-0 text-stone-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: storeAddress })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-3 pt-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
											href: "#products",
											className: "px-6 py-3 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-sm font-bold transition-colors whitespace-nowrap shrink-0",
											children: "تصفح المنتجات"
										}), !firebaseUser ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: handleGoogleSignIn,
											disabled: authBusy,
											className: "inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-stone-100 dark:hover:bg-slate-800 text-stone-800 dark:text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogIn, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: authBusy ? "جاري الدخول..." : "ربط حساب المتجر" })]
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [isOwnerSession && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => handlePublishCatalog(false),
												disabled: publishing,
												className: "inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-4 h-4 shrink-0 ${publishing ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: publishing ? "جاري التحديث..." : "تحديث الكتالوج للزوار" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: handleSignOut,
												disabled: authBusy,
												className: "inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-stone-300 dark:border-slate-700 text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "خروج" })]
											})]
										})]
									}),
									publishNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-emerald-700 dark:text-emerald-400",
										children: publishNotice
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "lg:col-span-6",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-xl overflow-hidden border border-stone-200 dark:border-slate-800 bg-stone-100 dark:bg-slate-900",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: storeImage || hero_storefront_display_1796573053298_default,
										alt: `عرض منتجات ${storeName}`,
										referrerPolicy: "no-referrer",
										className: "w-full h-full object-cover"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-6",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-white",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs text-stone-200 mb-1",
												children: storeAddress || "عرض مباشر من قاعدة بيانات Firestore"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-lg font-bold",
												children: storeStats.totalProducts > 0 ? `${storeStats.totalProducts} منتج معروض الآن` : "منتجات محدثة من التطبيق مباشرة"
											})]
										})
									})]
								})
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-10 pt-8 border-t border-stone-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-6",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-stone-500 dark:text-slate-400",
									children: "إجمالي المنتجات"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white",
									children: storeStats.totalProducts
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-stone-500 dark:text-slate-400",
									children: "متوفرة حالياً"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400",
									children: storeStats.inStockCount
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-stone-500 dark:text-slate-400",
									children: "منتجات العبار بالكيلو"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white",
									children: storeStats.weightedCount
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-stone-500 dark:text-slate-400",
									children: "الأقسام"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white",
									children: storeStats.categoriesCount
								})] })
							]
						})]
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					id: "products",
					className: "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white",
								children: "كتالوج المنتجات"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-1 text-sm text-stone-600 dark:text-slate-400",
								children: "كل منتج يعرض التصويرة والثمن الحالي، مع إمكانية اختيار الوزن بالكيلو لمنتجات العبار."
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative flex-1 sm:w-64",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "search",
										value: searchQuery,
										onChange: (e) => setSearchQuery(e.target.value),
										placeholder: "ابحث عن منتج...",
										"aria-label": "ابحث عن منتج",
										className: "w-full pr-9 pl-3 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDownUp, { className: "w-4 h-4 text-stone-500 dark:text-slate-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: sortOrder,
										onChange: (e) => setSortOrder(e.target.value),
										"aria-label": "ترتيب المنتجات",
										className: "py-2.5 px-3 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-stone-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "default",
												children: "الترتيب الافتراضي"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "price_asc",
												children: "الأقل ثمناً"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "price_desc",
												children: "الأعلى ثمناً"
											})
										]
									})]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							id: "categories",
							className: "flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-stone-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-1.5 p-1 bg-stone-100 dark:bg-slate-900 rounded-lg border border-stone-200 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSelectedCategoryId("all"),
									className: `px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${selectedCategoryId === "all" ? "bg-white dark:bg-slate-800 text-stone-900 dark:text-white shadow-xs" : "text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white"}`,
									children: "الكل"
								}), (catalog?.categories || []).map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSelectedCategoryId(cat.id),
									className: `px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${selectedCategoryId === cat.id ? "bg-white dark:bg-slate-800 text-stone-900 dark:text-white shadow-xs" : "text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white"}`,
									children: cat.name
								}, cat.id))]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setOnlyInStock((v) => !v),
								className: `px-4 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${onlyInStock ? "bg-emerald-700 border-emerald-700 text-white" : "bg-white dark:bg-slate-900 border-stone-300 dark:border-slate-700 text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"}`,
								children: onlyInStock ? "عرض المتوفر فقط: مفعل" : "عرض المتوفر فقط"
							})]
						}),
						errorMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mb-8 p-5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 text-sm",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-bold mb-1",
								children: "حدث مشكل أثناء قراءة البيانات من Firestore"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs opacity-90 break-words",
								children: errorMessage
							})]
						}),
						loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8",
							children: Array.from({ length: 6 }).map((_, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "aspect-[4/3] bg-stone-200 dark:bg-slate-800 animate-pulse" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-5 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-3 w-20 bg-stone-200 dark:bg-slate-800 rounded" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-5 w-44 bg-stone-200 dark:bg-slate-800 rounded" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-4 w-28 bg-stone-200 dark:bg-slate-800 rounded" })
									]
								})]
							}, idx))
						}) : !catalog || catalog.products.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12 text-center max-w-2xl mx-auto",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-14 h-14 mx-auto mb-4 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cloud, { className: "w-7 h-7" })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-xl font-bold text-stone-900 dark:text-white mb-2",
									children: "لا توجد منتجات منشورة في Firestore بعد"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm text-stone-600 dark:text-slate-400 leading-relaxed mb-6",
									children: firebaseUser ? "حسابك مسجل حالياً، لكن لم يتم العثور على منتجات في مخزون المتجر السحابي. تأكد من مزامنة المنتجات من تطبيق Kadi POS إلى السحابة أولاً." : "إذا كنت صاحب المتجر، سجل الدخول بحساب Google المرتبط بتطبيق Kadi POS لقراءة المنتجات وعرضها هنا مباشرة."
								}),
								!firebaseUser && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleGoogleSignIn,
									disabled: authBusy,
									className: "inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors whitespace-nowrap",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogIn, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: authBusy ? "جاري الاتصال..." : "تسجيل الدخول بحساب المتجر" })]
								})
							]
						}) : filteredProducts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-base font-semibold text-stone-800 dark:text-slate-200",
								children: "ما لقينا حتى منتج يطابق البحث ديالك"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setSearchQuery("");
									setSelectedCategoryId("all");
									setOnlyInStock(false);
								},
								className: "mt-4 px-4 py-2 rounded-lg border border-stone-300 dark:border-slate-700 text-sm font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors",
								children: "إعادة ضبط البحث"
							})]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8",
							children: filteredProducts.map((product) => {
								const categoryLabel = categoryNameMap.get(product.categoryId) || "منتجات المتجر";
								const inStock = product.stock > 0;
								const weighted = isWeightedProduct(product);
								const unitLabel = formatUnitLabel(product.unitType);
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
									className: "group flex flex-col rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => openProductModal(product),
										className: "relative aspect-[4/3] w-full overflow-hidden bg-stone-100 dark:bg-slate-800 text-right focus:outline-none",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProductImage, {
											src: product.image,
											alt: product.name,
											accentColor: product.color,
											className: "transition-transform duration-300 group-hover:scale-[1.02]"
										})
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex-1 p-5 flex flex-col justify-between gap-4",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2 text-xs text-stone-500 dark:text-slate-400",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "truncate",
													children: categoryLabel
												}),
												weighted && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													"aria-hidden": "true",
													children: "·"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-amber-700 dark:text-amber-400 font-medium",
													children: [
														"بالعبار (",
														unitLabel,
														")"
													]
												})] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													"aria-hidden": "true",
													children: "·"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: inStock ? "text-emerald-700 dark:text-emerald-400 font-medium" : "text-rose-700 dark:text-rose-400 font-medium",
													children: inStock ? "متوفر" : "غير متوفر"
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
											className: "mt-1.5 text-base font-semibold text-stone-900 dark:text-white line-clamp-2",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => openProductModal(product),
												className: "text-right hover:underline",
												children: product.name
											})
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "pt-3 border-t border-stone-100 dark:border-slate-800 flex items-end justify-between gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-lg font-bold font-mono tabular-nums text-stone-900 dark:text-white",
												children: [
													product.price.toFixed(2),
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-xs font-sans font-semibold text-stone-500 dark:text-slate-400",
														children: [currency, weighted ? ` / ${unitLabel}` : ""]
													})
												]
											}), product.unitType === "gram" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "mt-0.5 text-xs text-stone-500 dark:text-slate-400 font-mono tabular-nums",
												children: [
													(product.price * 1e3).toFixed(2),
													" ",
													currency,
													" / كغ"
												]
											})] }), !inStock ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												disabled: true,
												className: "px-4 py-2 rounded-lg bg-stone-200 dark:bg-slate-800 text-stone-500 dark:text-slate-400 text-xs font-semibold cursor-not-allowed whitespace-nowrap shrink-0",
												children: "غير متوفر"
											}) : weighted ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => openProductModal(product),
												className: "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scale, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: product.unitType === "liter" ? "شحال باللتر" : "شحال بالكيلو" })]
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => addToCart(product, 1),
												className: "px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0",
												children: "أضف للطلبية"
											})]
										})]
									})]
								}, product.id);
							})
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("footer", {
				id: "store-footer",
				className: "border-t border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/60",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-sm text-stone-600 dark:text-slate-400 space-y-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-bold text-stone-900 dark:text-white",
								children: storeName
							}),
							storeDescription && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs max-w-xl",
								children: storeDescription
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-xs",
								children: [storeAddress || "متجر متصل بقاعدة بيانات Firestore", storePhone ? ` · ${storePhone}` : ""]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center gap-3",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setTheme((t) => t === "dark" ? "light" : "dark"),
							className: "inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 text-xs font-medium text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap",
							children: theme === "dark" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sun, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الوضع النهاري" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Moon, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "الوضع الليلي" })] })
						})
					})]
				})
			}),
			activeProduct && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs",
				onClick: () => setActiveProduct(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 overflow-hidden shadow-2xl",
					onClick: (e) => e.stopPropagation(),
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 md:grid-cols-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "aspect-[4/3] md:aspect-auto md:min-h-[340px] bg-stone-100 dark:bg-slate-800",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProductImage, {
								src: activeProduct.image,
								alt: activeProduct.name,
								accentColor: activeProduct.color
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 flex flex-col justify-between gap-5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-stone-500 dark:text-slate-400",
										children: categoryNameMap.get(activeProduct.categoryId) || "منتجات المتجر"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setActiveProduct(null),
										"aria-label": "إغلاق",
										className: "p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-slate-800",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "mt-2 text-xl font-bold text-stone-900 dark:text-white",
									children: activeProduct.name
								}),
								activeProduct.nameEn && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-0.5 text-xs text-stone-500 dark:text-slate-400",
									children: activeProduct.nameEn
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-4 pt-4 border-t border-stone-200 dark:border-slate-800 space-y-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-sm",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-stone-600 dark:text-slate-400",
												children: isWeightedProduct(activeProduct) ? `ثمن ${formatUnitLabel(activeProduct.unitType)}` : "الثمن"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-xl font-extrabold font-mono tabular-nums text-stone-900 dark:text-white",
												children: [
													activeProduct.price.toFixed(2),
													" ",
													currency
												]
											})]
										}),
										activeProduct.unitType === "gram" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-xs text-stone-500 dark:text-slate-400",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "ثمن الكيلو (1000 غ)" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-semibold",
												children: [
													(activeProduct.price * 1e3).toFixed(2),
													" ",
													currency
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-sm",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-stone-600 dark:text-slate-400",
												children: "الحالة"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `font-semibold ${activeProduct.stock > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`,
												children: activeProduct.stock > 0 ? "متوفر للطلب" : "غير متوفر حالياً"
											})]
										})
									]
								})
							] }), activeProduct.stock > 0 ? isWeightedProduct(activeProduct) ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-stone-700 dark:text-slate-200",
											children: activeProduct.unitType === "liter" ? "شحال بغيتي باللتر؟" : "شحال بغيتي بالكيلو؟"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold",
											children: formatSelectedMeasure(activeProduct, detailQty)
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-3 gap-2",
										children: getWeightPresets(activeProduct).map((preset) => {
											const isSelected = Math.abs(detailQty - preset.qty) < .001;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => {
													setDetailQty(preset.qty);
													setWeightInputStr(preset.kgDisplay);
												},
												className: `py-2 px-2 rounded-lg border text-xs font-semibold transition-colors flex flex-col items-center justify-center leading-tight ${isSelected ? "bg-emerald-700 border-emerald-700 text-white" : "bg-stone-50 dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-stone-800 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-700"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono tabular-nums",
													children: preset.label
												}), preset.sub && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `text-[10px] mt-0.5 ${isSelected ? "text-emerald-100" : "text-stone-500 dark:text-slate-400"}`,
													children: preset.sub
												})]
											}, preset.label);
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 border border-stone-300 dark:border-slate-700 rounded-lg px-3 py-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											htmlFor: "custom-weight-input",
											className: "text-xs font-medium text-stone-600 dark:text-slate-400 whitespace-nowrap",
											children: activeProduct.unitType === "liter" ? "وزن مخصص (لتر)" : "وزن مخصص (كغ)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														const nextKg = Math.max(.1, Number(((parseFloat(weightInputStr) || 0) - .25).toFixed(2)));
														setWeightInputStr(String(nextKg));
														setDetailQty(activeProduct.unitType === "gram" ? Math.round(nextKg * 1e3) : nextKg);
													},
													className: "p-1.5 rounded-md hover:bg-stone-100 dark:hover:bg-slate-800",
													"aria-label": "إنقاص الوزن",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3.5 h-3.5" })
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													id: "custom-weight-input",
													type: "number",
													min: "0.05",
													step: "0.25",
													value: weightInputStr,
													onChange: (e) => {
														const raw = e.target.value;
														setWeightInputStr(raw);
														const num = parseFloat(raw);
														if (Number.isFinite(num) && num > 0) setDetailQty(activeProduct.unitType === "gram" ? Math.round(num * 1e3) : Number(num.toFixed(3)));
													},
													className: "w-16 text-center font-mono tabular-nums font-bold text-sm py-1 rounded border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-emerald-600"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														const nextKg = Number(((parseFloat(weightInputStr) || 0) + .25).toFixed(2));
														setWeightInputStr(String(nextKg));
														setDetailQty(activeProduct.unitType === "gram" ? Math.round(nextKg * 1e3) : nextKg);
													},
													className: "p-1.5 rounded-md hover:bg-stone-100 dark:hover:bg-slate-800",
													"aria-label": "زيادة الوزن",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" })
												})
											]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: detailQty <= 0,
										onClick: () => {
											addToCart(activeProduct, detailQty);
											setActiveProduct(null);
											setIsCartOpen(true);
										},
										className: "w-full py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors disabled:opacity-50",
										children: [
											"أضف للطلبية · ",
											(activeProduct.price * detailQty).toFixed(2),
											" ",
											currency
										]
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between border border-stone-300 dark:border-slate-700 rounded-lg px-3 py-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-medium text-stone-600 dark:text-slate-400",
										children: "الكمية المطلوبة"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setDetailQty((q) => Math.max(1, q - 1)),
												className: "p-1.5 rounded-md hover:bg-stone-100 dark:hover:bg-slate-800",
												"aria-label": "إنقاص الكمية",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-4 h-4" })
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono tabular-nums font-bold text-sm w-8 text-center",
												children: detailQty
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setDetailQty((q) => q + 1),
												className: "p-1.5 rounded-md hover:bg-stone-100 dark:hover:bg-slate-800",
												"aria-label": "زيادة الكمية",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" })
											})
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										addToCart(activeProduct, detailQty);
										setActiveProduct(null);
										setIsCartOpen(true);
									},
									className: "w-full py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors",
									children: [
										"أضف للطلبية · ",
										(activeProduct.price * detailQty).toFixed(2),
										" ",
										currency
									]
								})]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "py-3 px-4 rounded-lg bg-stone-100 dark:bg-slate-800 text-center text-xs font-semibold text-stone-600 dark:text-slate-400",
								children: "هذا المنتج غير متوفر حالياً"
							})]
						})]
					})
				})
			}),
			isCartOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs",
				onClick: () => setIsCartOpen(false),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
					className: "w-full max-w-md h-full bg-white dark:bg-slate-900 border-r border-stone-200 dark:border-slate-800 flex flex-col shadow-2xl",
					onClick: (e) => e.stopPropagation(),
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-5 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-base font-bold text-stone-900 dark:text-white",
								children: [
									"سلة الطلبية (",
									cartCount,
									")"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setIsCartOpen(false),
								"aria-label": "إغلاق السلة",
								className: "p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex-1 overflow-y-auto p-5 space-y-4",
							children: cart.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "py-16 text-center text-sm text-stone-500 dark:text-slate-400",
								children: "السلة فارغة حالياً. اختر منتجات من الكتالوج لإضافتها هنا."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "divide-y divide-stone-200 dark:divide-slate-800",
								children: cart.map((item) => {
									const stepAmount = item.product.unitType === "gram" ? 50 : isWeightedProduct(item.product) ? .25 : 1;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "py-3.5 flex items-center gap-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "w-16 h-14 rounded-lg overflow-hidden bg-stone-100 dark:bg-slate-800 shrink-0",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProductImage, {
													src: item.product.image,
													alt: item.product.name
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex-1 min-w-0",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-sm font-semibold text-stone-900 dark:text-white truncate",
														children: item.product.name
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-xs font-mono tabular-nums text-stone-500 dark:text-slate-400",
														children: [
															item.product.price.toFixed(2),
															" ",
															currency,
															" / ",
															formatUnitLabel(item.product.unitType)
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "mt-1.5 flex items-center gap-2",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => updateCartItemQty(item.product.id, -stepAmount),
																className: "p-1 rounded border border-stone-300 dark:border-slate-700",
																"aria-label": "نقص الكمية",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3 h-3" })
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "font-mono tabular-nums text-xs font-bold px-1",
																children: formatSelectedMeasure(item.product, item.quantity)
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => updateCartItemQty(item.product.id, stepAmount),
																className: "p-1 rounded border border-stone-300 dark:border-slate-700",
																"aria-label": "زد الكمية",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3 h-3" })
															})
														]
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-left shrink-0 space-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-sm font-bold font-mono tabular-nums text-stone-900 dark:text-white",
													children: [
														(item.product.price * item.quantity).toFixed(2),
														" ",
														currency
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => removeFromCart(item.product.id),
													className: "text-stone-400 hover:text-rose-600 p-1",
													"aria-label": "حذف المنتج",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
												})]
											})
										]
									}, item.product.id);
								})
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "pt-4 border-t border-stone-200 dark:border-slate-800 space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-semibold text-stone-700 dark:text-slate-300",
										children: "معلومات الزبون (اختياري)"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: customerName,
										onChange: (e) => setCustomerName(e.target.value),
										placeholder: "الاسم الكامل",
										className: "w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "tel",
										value: customerPhone,
										onChange: (e) => setCustomerPhone(e.target.value),
										placeholder: "رقم الهاتف",
										className: "w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: customerAddress,
										onChange: (e) => setCustomerAddress(e.target.value),
										placeholder: "العنوان أو الحي",
										className: "w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
									})
								]
							})] })
						}),
						cart.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-5 border-t border-stone-200 dark:border-slate-800 space-y-3 bg-stone-50 dark:bg-slate-950",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-base font-bold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "المجموع الإجمالي" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-emerald-700 dark:text-emerald-400",
									children: [
										cartTotal.toFixed(2),
										" ",
										currency
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col gap-2",
								children: [whatsappOrderHref && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: whatsappOrderHref,
									target: "_blank",
									rel: "noopener noreferrer",
									className: "w-full py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold text-center transition-colors",
									children: "إرسال الطلب عبر واتساب"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleCopyOrder,
									className: "w-full py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-stone-800 dark:text-slate-100 hover:bg-stone-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 transition-colors",
									children: [orderCopied ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600" }) : null, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: orderCopied ? "تم نسخ تفاصيل الطلب" : "نسخ تفاصيل الطلب" })]
								})]
							})]
						})
					]
				})
			})
		]
	});
};
export { WebsiteApp };
