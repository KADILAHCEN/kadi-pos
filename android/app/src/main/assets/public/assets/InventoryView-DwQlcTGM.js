import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { B as sendGmailMessageWithAttachment, I as getWorkspaceAccessToken, J as formatFriendlySyncError, L as initGoogleWorkspaceAuth, On as calculateInventoryReport, V as signInWithGoogleWorkspace, Wt as safeLocalStorageSet, _ as prepareCatalogExportItems, b as saveOrShareFileToDevice, g as buildPortableCatalogJson, h as buildPortableCatalogHtml, m as buildCatalogEmailSummaryHtml, n as usePos, nn as clearPriceLabelQueue, on as playSound, rn as loadPriceLabelQueue, tn as PRICE_LABEL_QUEUE_EVENT, v as triggerTextFileDownload, y as utf8StringToBase64 } from "./PosContext-Bp79RfsZ.js";
import { t as getT } from "./translations-jEJC4bAN.js";
import { A as RetailProductSearchSelect, f as AddCategoryModal, k as AddProductModal, m as ShelfLabelPrintModal, p as EditProductModal } from "./index-CvydgY-j.js";
import { t as ImportProductsModal } from "./ImportProductsModal-CmIi219i.js";
import { $ as RefreshCw, At as Mail, Bt as Layers, Cn as Download, Dt as MessageCircle, Ft as LoaderCircle, G as Search, Gn as ChevronUp, Hn as CircleCheck, I as ShoppingCart, In as ClipboardCheck, Jn as Check, M as Sparkles, N as Smartphone, On as Copy, P as SlidersHorizontal, Pn as Clock, Qn as Calendar, S as TrendingUp, Sr as ArrowDown, St as Minus, W as Send, Wn as CircleAlert, Xt as History, Z as RotateCcw, Zn as Camera, _t as PackageOpen, ar as Brain, at as Plus, dn as FileText, fn as FileSpreadsheet, fr as Barcode, g as Upload, gn as FileCode2, gt as PackagePlus, hr as ArrowUp, ht as PackageX, mn as FileJson, or as Boxes, q as ScanLine, qn as ChevronDown, qt as Image, r as X, ut as Pencil, vr as ArrowUpDown, vt as PackageCheck, w as Trash2, wn as DollarSign, x as TriangleAlert, y as Truck } from "./vendor-ui-cArkjv07.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
import { t as BarcodeScannerModal } from "./BarcodeScannerModal-DR1qqsrD.js";
import { t as ProductImageThumb } from "./ProductImageThumb-B_sroZqf.js";
import { t as bluetoothScanner } from "./bluetoothScanner-BHhXZDfX.js";
import { a as exportInventoryToExcel, d as exportReplenishmentPoToPdf, o as exportInventoryToPdf, u as exportReplenishmentPoToExcel } from "./exportReports-F9rJpnt9.js";
// src/components/inventory/BulkUpdateModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var BulkUpdateModal = ({ isOpen, onClose, selectedProducts, onSuccess }) => {
	const { bulkUpdateProducts, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [applyPriceUpdate, setApplyPriceUpdate] = (0, import_react.useState)(true);
	const [applyStockUpdate, setApplyStockUpdate] = (0, import_react.useState)(false);
	const [priceTarget, setPriceTarget] = (0, import_react.useState)("price");
	const [priceAction, setPriceAction] = (0, import_react.useState)("increase_fixed");
	const [priceValue, setPriceValue] = (0, import_react.useState)(5);
	const [stockAction, setStockAction] = (0, import_react.useState)("add");
	const [stockValueInput, setStockValueInput] = (0, import_react.useState)("10");
	const parsedStockVal = parseFloat(stockValueInput.replace(",", "."));
	const stockValue = Number.isFinite(parsedStockVal) && parsedStockVal >= 0 ? parsedStockVal : 0;
	const [stockReason, setStockReason] = (0, import_react.useState)("");
	const [validationError, setValidationError] = (0, import_react.useState)(null);
	if (!isOpen || selectedProducts.length === 0) return null;
	const previewSample = (0, import_react.useMemo)(() => {
		const sample = selectedProducts[0];
		if (!sample) return null;
		let newPrice = sample.price;
		let newCostPrice = sample.costPrice;
		if (applyPriceUpdate) {
			const calcPrice = (curr) => {
				let val = curr;
				if (priceAction === "set_fixed") val = priceValue;
				else if (priceAction === "increase_fixed") val = curr + priceValue;
				else if (priceAction === "decrease_fixed") val = Math.max(0, curr - priceValue);
				else if (priceAction === "increase_percent") val = curr * (1 + priceValue / 100);
				else if (priceAction === "decrease_percent") val = Math.max(0, curr * (1 - priceValue / 100));
				return Number(val.toFixed(2));
			};
			if (priceTarget === "price" || priceTarget === "both") newPrice = calcPrice(sample.price);
			if (priceTarget === "costPrice" || priceTarget === "both") newCostPrice = calcPrice(sample.costPrice);
		}
		let newStock = sample.stock;
		let stockDelta = 0;
		if (applyStockUpdate) {
			if (stockAction === "add") {
				stockDelta = stockValue;
				newStock = sample.stock + stockValue;
			} else if (stockAction === "subtract") {
				stockDelta = -Math.min(sample.stock, stockValue);
				newStock = Math.max(0, sample.stock - stockValue);
			} else if (stockAction === "set_fixed") {
				stockDelta = stockValue - sample.stock;
				newStock = stockValue;
			}
		}
		return {
			name: sample.name,
			currentPrice: sample.price,
			newPrice,
			currentCost: sample.costPrice,
			newCostPrice,
			currentStock: sample.stock,
			newStock,
			stockDelta,
			unit: sample.unitType
		};
	}, [
		selectedProducts,
		applyPriceUpdate,
		applyStockUpdate,
		priceTarget,
		priceAction,
		priceValue,
		stockAction,
		stockValue
	]);
	const handleSubmit = (e) => {
		e.preventDefault();
		if (!applyPriceUpdate && !applyStockUpdate) {
			setValidationError(isAr ? "يرجى تفعيل خيار تعديل الأسعار أو المخزون على الأقل." : "Please select at least one update option (Price or Stock).");
			return;
		}
		setValidationError(null);
		const updates = selectedProducts.map((p) => {
			const changes = {};
			let stockDelta = 0;
			if (applyPriceUpdate) {
				const calcPrice = (curr) => {
					let val = curr;
					if (priceAction === "set_fixed") val = priceValue;
					else if (priceAction === "increase_fixed") val = curr + priceValue;
					else if (priceAction === "decrease_fixed") val = Math.max(0, curr - priceValue);
					else if (priceAction === "increase_percent") val = curr * (1 + priceValue / 100);
					else if (priceAction === "decrease_percent") val = Math.max(0, curr * (1 - priceValue / 100));
					return Number(val.toFixed(2));
				};
				if (priceTarget === "price" || priceTarget === "both") changes.price = calcPrice(p.price);
				if (priceTarget === "costPrice" || priceTarget === "both") changes.costPrice = calcPrice(p.costPrice);
			}
			if (applyStockUpdate) {
				if (stockAction === "add") {
					stockDelta = stockValue;
					changes.stock = p.stock + stockValue;
				} else if (stockAction === "subtract") {
					stockDelta = -Math.min(p.stock, stockValue);
					changes.stock = Math.max(0, p.stock - stockValue);
				} else if (stockAction === "set_fixed") {
					stockDelta = stockValue - p.stock;
					changes.stock = stockValue;
				}
			}
			const defaultReason = stockDelta > 0 ? isAr ? "توريد كميات إضافية (تعديل جماعي)" : "Bulk Restock" : isAr ? "تعديل أو جرد جماعي" : "Bulk Adjustment";
			return {
				id: p.id,
				changes,
				stockDelta: applyStockUpdate ? stockDelta : 0,
				reason: stockReason.trim() || defaultReason
			};
		});
		bulkUpdateProducts(updates);
		playSound("beep");
		if (onSuccess) onSuccess();
		onClose();
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/40",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-base font-black text-slate-900 dark:text-white",
							children: isAr ? "تعديل جماعي للمنتجات المحددة" : "Bulk Product Update"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-500 font-medium",
							children: isAr ? `تطبيق التحديث المتزامن على ${selectedProducts.length} منتج محدد` : `Apply synchronized updates to ${selectedProducts.length} selected products`
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-5 py-2.5 bg-slate-100/60 dark:bg-slate-800/30 border-b border-slate-200/60 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[11px]",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-bold text-slate-500 shrink-0",
							children: isAr ? "الأصناف:" : "Items:"
						}),
						selectedProducts.slice(0, 5).map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold truncate max-w-[140px] shrink-0 shadow-2xs",
							children: p.name
						}, p.id)),
						selectedProducts.length > 5 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold shrink-0",
							children: [
								"+",
								selectedProducts.length - 5,
								" ",
								isAr ? "منتجات أخرى" : "more"
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSubmit,
					className: "flex-1 overflow-y-auto p-5 space-y-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-4 rounded-2xl border transition-all ${applyPriceUpdate ? "bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-800 shadow-sm ring-1 ring-emerald-500/10" : "bg-slate-50/50 dark:bg-slate-800/20 border-slate-200 dark:border-slate-800 opacity-75"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-center gap-2.5 cursor-pointer select-none",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: applyPriceUpdate,
										onChange: (e) => setApplyPriceUpdate(e.target.checked),
										className: "w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DollarSign, { className: "w-4 h-4 text-emerald-600" }), isAr ? "تعديل الأسعار جماعياً" : "Bulk Price Update"]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] font-bold text-slate-400",
									children: applyPriceUpdate ? isAr ? "مُفعّل" : "Enabled" : isAr ? "مُعطّل" : "Disabled"
								})]
							}), applyPriceUpdate && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-4 space-y-3.5 animate-in fade-in",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5",
										children: isAr ? "الأسعار المستهدفة بالتعديل:" : "Target Price Type:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-3 gap-2",
										children: [
											{
												id: "price",
												label: isAr ? "سعر البيع فقط" : "Retail Price Only"
											},
											{
												id: "costPrice",
												label: isAr ? "سعر التكلفة فقط" : "Cost Price Only"
											},
											{
												id: "both",
												label: isAr ? "سعر البيع والتكلفة معاً" : "Both Prices"
											}
										].map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setPriceTarget(t.id),
											className: `py-1.5 px-2 text-xs font-bold rounded-xl border transition-colors ${priceTarget === t.id ? "bg-emerald-600 border-emerald-600 text-white shadow-2xs" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
											children: t.label
										}, t.id))
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5",
										children: isAr ? "طريقة احتساب السعر الجديد:" : "Action Type:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-2 sm:grid-cols-3 gap-1.5",
										children: [
											{
												id: "increase_fixed",
												label: isAr ? `+ زيادة ثابتة (${currencySymbol})` : `+ Add (${currencySymbol})`
											},
											{
												id: "decrease_fixed",
												label: isAr ? `- خفض ثابت (${currencySymbol})` : `- Discount (${currencySymbol})`
											},
											{
												id: "increase_percent",
												label: isAr ? "+ زيادة مئوية (%)" : "+ Increase (%)"
											},
											{
												id: "decrease_percent",
												label: isAr ? "- تخفيض مئوي (%)" : "- Discount (%)"
											},
											{
												id: "set_fixed",
												label: isAr ? `تعيين سعر موحد (${currencySymbol})` : `Set Exact (${currencySymbol})`
											}
										].map((act) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setPriceAction(act.id),
											className: `py-1.5 px-2 text-[11px] font-bold rounded-xl border transition-colors ${priceAction === act.id ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-2xs" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"}`,
											children: act.label
										}, act.id))
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
										children: priceAction.includes("percent") ? isAr ? "النسبة المئوية (%)" : "Percentage (%)" : isAr ? `القيمة (${currencySymbol})` : `Amount (${currencySymbol})`
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "number",
											step: "any",
											min: "0",
											required: applyPriceUpdate,
											value: priceValue,
											onChange: (e) => setPriceValue(parseFloat(e.target.value) || 0),
											className: "w-full py-2.5 px-4 font-mono font-bold text-base bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "absolute right-3 rtl:right-auto rtl:left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400",
											children: priceAction.includes("percent") ? "%" : currencySymbol
										})]
									})] })
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-4 rounded-2xl border transition-all ${applyStockUpdate ? "bg-white dark:bg-slate-900 border-blue-300 dark:border-blue-800 shadow-sm ring-1 ring-blue-500/10" : "bg-slate-50/50 dark:bg-slate-800/20 border-slate-200 dark:border-slate-800 opacity-75"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-center gap-2.5 cursor-pointer select-none",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "checkbox",
										checked: applyStockUpdate,
										onChange: (e) => setApplyStockUpdate(e.target.checked),
										className: "w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Boxes, { className: "w-4 h-4 text-blue-600" }), isAr ? "تعديل المخزون جماعياً" : "Bulk Stock Update"]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] font-bold text-slate-400",
									children: applyStockUpdate ? isAr ? "مُفعّل" : "Enabled" : isAr ? "مُعطّل" : "Disabled"
								})]
							}), applyStockUpdate && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-4 space-y-3.5 animate-in fade-in",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5",
										children: isAr ? "نوع حركة المخزون:" : "Stock Action:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-3 gap-2",
										children: [
											{
												id: "add",
												label: isAr ? "+ إضافة توريد للمخزون" : "+ Add Stock (Restock)"
											},
											{
												id: "subtract",
												label: isAr ? "- خصم كمية (هدر / تسوية)" : "- Subtract Stock"
											},
											{
												id: "set_fixed",
												label: isAr ? "= تعيين كمية موحدة" : "= Set Exact Stock"
											}
										].map((act) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setStockAction(act.id),
											className: `py-2 px-2 text-[11px] font-bold rounded-xl border transition-colors ${stockAction === act.id ? "bg-blue-600 border-blue-600 text-white shadow-2xs" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
											children: act.label
										}, act.id))
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between mb-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-xs font-semibold text-slate-600 dark:text-slate-400",
											children: isAr ? "الكمية المراد تطبيقها على كل صنف" : "Quantity Per Product"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setStockValueInput("0"),
											className: "px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-[10px] font-extrabold text-slate-700 dark:text-slate-200",
											children: "0"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										step: "any",
										min: "0",
										required: applyStockUpdate,
										value: stockValueInput,
										placeholder: "0",
										onFocus: (e) => e.target.select(),
										onChange: (e) => setStockValueInput(e.target.value),
										onBlur: () => {
											if (stockValueInput.trim() === "") setStockValueInput("0");
										},
										className: "w-full py-2.5 px-4 font-mono font-bold text-base bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
										children: isAr ? "سبب التعديل والتوريد (لتسجيله في سجل الحركات)" : "Reason / Note (Audit log):"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: stockReason,
										onChange: (e) => setStockReason(e.target.value),
										placeholder: isAr ? "مثال: توريد شحنة جديدة من المورد، جرد موسمي..." : "e.g., Weekly supplier delivery, stock audit...",
										className: "w-full py-2 px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
									})] })
								]
							})]
						}),
						previewSample && (applyPriceUpdate || applyStockUpdate) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 text-xs font-extrabold text-amber-900 dark:text-amber-200 mb-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5 text-amber-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "معاينة حية للنتائج (على الصنف الأول كمثال):" : "Live Preview (first item):" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs font-bold text-slate-900 dark:text-white mb-1.5 truncate",
									children: previewSample.name
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]",
									children: [applyPriceUpdate && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-amber-200/60 dark:border-amber-900/40",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-slate-500 font-semibold",
												children: [isAr ? "السعر:" : "Price:", " "]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "line-through text-slate-400 tabular-nums",
												children: previewSample.currentPrice.toFixed(2)
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-extrabold text-emerald-600 mx-1 tabular-nums",
												children: [
													"➔ ",
													previewSample.newPrice.toFixed(2),
													" ",
													currencySymbol
												]
											})
										]
									}), applyStockUpdate && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-amber-200/60 dark:border-amber-900/40",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-slate-500 font-semibold",
												children: [isAr ? "المخزون:" : "Stock:", " "]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "line-through text-slate-400 tabular-nums",
												children: previewSample.currentStock
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-extrabold text-blue-600 mx-1 tabular-nums",
												children: [
													"➔ ",
													previewSample.newStock,
													" (",
													previewSample.stockDelta >= 0 ? `+${previewSample.stockDelta}` : previewSample.stockDelta,
													")"
												]
											})
										]
									})]
								})
							]
						}),
						validationError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							role: "alert",
							className: "p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: validationError })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-2 flex items-center justify-end gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: onClose,
								className: "px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-300 transition-colors",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: !applyPriceUpdate && !applyStockUpdate,
								className: "px-6 py-2.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-sm transition-all flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `تطبيق التعديل على ${selectedProducts.length} منتج` : `Apply Updates to ${selectedProducts.length} Items` })]
							})]
						})
					]
				})
			]
		})
	});
};
// src/components/inventory/ExportCatalogGmailModal.tsx
var ExportCatalogGmailModal = ({ isOpen, onClose, selectedProducts = [] }) => {
	const { products, categories, settings, currencySymbol, importUnifiedCatalogFile, language } = usePos();
	const isAr = language === "ar";
	const [scope, setScope] = (0, import_react.useState)(selectedProducts.length > 0 ? "selected" : "all");
	const [format, setFormat] = (0, import_react.useState)("html");
	const [includeImages, setIncludeImages] = (0, import_react.useState)(true);
	const [recipientEmail, setRecipientEmail] = (0, import_react.useState)(settings.scheduledReportEmail || settings.email || "");
	const [emailSubject, setEmailSubject] = (0, import_react.useState)(isAr ? `ملف السلع والصور والأثمان - ${settings.storeName}` : `Product Catalog with Images & Prices - ${settings.storeName}`);
	const [customNote, setCustomNote] = (0, import_react.useState)("");
	const [wsUser, setWsUser] = (0, import_react.useState)(null);
	const [needsAuth, setNeedsAuth] = (0, import_react.useState)(() => !getWorkspaceAccessToken());
	const [isLoggingIn, setIsLoggingIn] = (0, import_react.useState)(false);
	const [isGenerating, setIsGenerating] = (0, import_react.useState)(false);
	const [confirmSendOpen, setConfirmSendOpen] = (0, import_react.useState)(false);
	const [feedback, setFeedback] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		if (!isOpen) return;
		setScope(selectedProducts.length > 0 ? "selected" : "all");
		setFeedback(null);
		setConfirmSendOpen(false);
	}, [isOpen, selectedProducts.length]);
	(0, import_react.useEffect)(() => {
		const unsub = initGoogleWorkspaceAuth((user) => {
			setWsUser(user);
			setNeedsAuth(false);
			if (!recipientEmail && user.email) setRecipientEmail(user.email);
		}, () => {
			setNeedsAuth(true);
		});
		return () => unsub();
	}, [recipientEmail]);
	const targetProducts = (0, import_react.useMemo)(() => {
		if (scope === "selected" && selectedProducts.length > 0) return selectedProducts;
		return products;
	}, [
		scope,
		selectedProducts,
		products
	]);
	const withImageCount = (0, import_react.useMemo)(() => targetProducts.filter((p) => Boolean(p.image)).length, [targetProducts]);
	const buildAttachmentsAndBody = async () => {
		const exportItems = await prepareCatalogExportItems(targetProducts, categories, includeImages);
		const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
		const attachments = [];
		const filenames = [];
		if (format === "html" || format === "both") {
			const htmlContent = buildPortableCatalogHtml({
				items: exportItems,
				settings,
				currencySymbol,
				note: customNote.trim() || void 0
			});
			const htmlFilename = `KadiPOS_Unified_Catalog_${stamp}.html`;
			attachments.push({
				filename: htmlFilename,
				mimeType: "text/html; charset=utf-8",
				contentBase64: utf8StringToBase64(htmlContent)
			});
			filenames.push(htmlFilename);
		}
		if (format === "json" || format === "both") {
			const jsonContent = buildPortableCatalogJson({
				items: exportItems,
				settings,
				currencySymbol
			});
			const jsonFilename = `KadiPOS_Unified_Catalog_${stamp}.json`;
			attachments.push({
				filename: jsonFilename,
				mimeType: "application/json; charset=utf-8",
				contentBase64: utf8StringToBase64(jsonContent)
			});
			filenames.push(jsonFilename);
		}
		return {
			attachments,
			emailHtml: buildCatalogEmailSummaryHtml({
				items: exportItems,
				settings,
				currencySymbol,
				note: customNote.trim() || void 0
			}),
			filenames
		};
	};
	const handleDownloadFilesLocally = async () => {
		if (targetProducts.length === 0) return;
		setIsGenerating(true);
		setFeedback(null);
		try {
			const exportItems = await prepareCatalogExportItems(targetProducts, categories, includeImages);
			const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
			const saved = [];
			if (format === "html" || format === "both") {
				const htmlContent = buildPortableCatalogHtml({
					items: exportItems,
					settings,
					currencySymbol,
					note: customNote.trim() || void 0
				});
				const name = `KadiPOS_Unified_Catalog_${stamp}.html`;
				triggerTextFileDownload(htmlContent, name, "text/html;charset=utf-8");
				saved.push(name);
			}
			if (format === "json" || format === "both") {
				const jsonContent = buildPortableCatalogJson({
					items: exportItems,
					settings,
					currencySymbol
				});
				const name = `KadiPOS_Unified_Catalog_${stamp}.json`;
				triggerTextFileDownload(jsonContent, name, "application/json;charset=utf-8");
				saved.push(name);
			}
			setFeedback({
				type: "success",
				text: isAr ? `✓ تم حفظ ملف السلع والصور والأثمان بنجاح: ${saved.join(" + ")}` : `✓ Catalog file saved: ${saved.join(" + ")}`
			});
		} catch (err) {
			setFeedback({
				type: "error",
				text: err instanceof Error ? err.message : "Failed to generate catalog file"
			});
		} finally {
			setIsGenerating(false);
		}
	};
	const handleGoogleSignIn = async () => {
		setIsLoggingIn(true);
		setFeedback(null);
		try {
			const { user, redirected } = await signInWithGoogleWorkspace();
			if (redirected || !user) {
				setFeedback({
					type: "success",
					text: isAr ? "جاري التحويل لصفحة تسجيل الدخول بـ Google..." : "Redirecting to Google Sign-In..."
				});
				return;
			}
			setWsUser(user);
			setNeedsAuth(false);
			if (!recipientEmail && user.email) setRecipientEmail(user.email);
			setFeedback({
				type: "success",
				text: isAr ? `تم الاتصال بحساب Gmail (${user.email || "متصل"}) بنجاح` : `Connected to Google (${user.email || "active"})`
			});
		} catch (err) {
			const rawMsg = err instanceof Error ? err.message : "Google Sign-In failed";
			setFeedback({
				type: "error",
				text: formatFriendlySyncError(rawMsg, isAr)
			});
		} finally {
			setIsLoggingIn(false);
		}
	};
	const handleConfirmedSendGmail = async () => {
		setConfirmSendOpen(false);
		if (!recipientEmail.trim()) return;
		setIsGenerating(true);
		setFeedback(null);
		try {
			const { attachments, emailHtml, filenames } = await buildAttachmentsAndBody();
			await sendGmailMessageWithAttachment({
				to: recipientEmail.trim(),
				subject: emailSubject.trim() || `Kadi POS Catalog (${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)})`,
				htmlBody: emailHtml,
				attachments
			});
			setFeedback({
				type: "success",
				text: isAr ? `✓ تم إرسال ملف السلع والصور (${filenames.join("، ")}) إلى ${recipientEmail.trim()} عبر Gmail بنجاح!` : `✓ Catalog file (${filenames.join(", ")}) sent via Gmail to ${recipientEmail.trim()}!`
			});
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Gmail send failed";
			if (msg === "AUTH_REQUIRED" || msg === "AUTH_EXPIRED") {
				setNeedsAuth(true);
				setFeedback({
					type: "error",
					text: isAr ? "انتهت جلسة Gmail المؤقتة. اضغط Sign in with Google مجدداً للمتابعة." : "Google session expired. Please sign in again."
				});
			} else setFeedback({
				type: "error",
				text: msg
			});
		} finally {
			setIsGenerating(false);
		}
	};
	const handleImportCatalogJson = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			try {
				const rawText = String(reader.result || "");
				const res = importUnifiedCatalogFile(rawText, "merge");
				if (!res.success) throw new Error(res.message || (isAr ? "ملف الكتالوج لا يحتوي على منتجات صالحة" : "Invalid unified catalog file"));
				setFeedback({
					type: "success",
					text: isAr ? `✓ تم استيراد النسخة الموحدة: +${res.added} سلعة جديدة وتحديث ${res.updated} سلعة (${res.imagesRestored} صورة مستعادة)!` : `✓ Imported ${res.added} new & updated ${res.updated} products (${res.imagesRestored} photos)!`
				});
			} catch (err) {
				setFeedback({
					type: "error",
					text: err instanceof Error ? err.message : "Invalid unified catalog file"
				});
			}
		};
		reader.readAsText(file);
		e.target.value = "";
	};
	if (!isOpen) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-xl max-h-[90vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-6 py-4 bg-gradient-to-r from-rose-700 via-slate-900 to-emerald-800 text-white flex items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-4 h-4 text-rose-200" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-sm font-black",
						children: isAr ? "حفظ وتصدير ملف السلع بالصور والأثمان إلى Gmail" : "Export Products, Images & Prices to Gmail"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-emerald-200",
						children: isAr ? `${targetProducts.length} سلعة (${withImageCount} منها بصورها) جاهزة للتصدير أو الإرسال` : `${targetProducts.length} products (${withImageCount} with photos)`
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onClose,
					className: "p-1.5 text-slate-300 hover:text-white rounded-lg",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 overflow-y-auto p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-black text-slate-700 dark:text-slate-300",
								children: isAr ? "نطاق السلع:" : "Products Scope:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setScope("all"),
									className: `flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold border transition-colors ${scope === "all" ? "bg-emerald-600 text-white border-emerald-600" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
									children: isAr ? `كل السلع (${products.length})` : `All (${products.length})`
								}), selectedProducts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setScope("selected"),
									className: `flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold border transition-colors ${scope === "selected" ? "bg-emerald-600 text-white border-emerald-600" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
									children: isAr ? `المحددة (${selectedProducts.length})` : `Selected (${selectedProducts.length})`
								})]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-black text-slate-700 dark:text-slate-300",
								children: isAr ? "صيغة النسخة الموحدة:" : "Export Format:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex gap-1.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setFormat("html"),
										className: `flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1 ${format === "html" ? "bg-slate-900 dark:bg-emerald-600 text-white border-slate-900" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileCode2, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ملف واحد موحد (HTML)" : "Unified HTML" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setFormat("both"),
										className: `py-1.5 px-2 rounded-xl text-[11px] font-bold border ${format === "both" ? "bg-slate-900 dark:bg-emerald-600 text-white border-slate-900" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
										children: "HTML + JSON"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setFormat("json"),
										className: `py-1.5 px-2.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 ${format === "json" ? "bg-slate-900 dark:bg-emerald-600 text-white border-slate-900" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileJson, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "JSON" })]
									})
								]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between gap-2 cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Image, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `تضمين صور السلع داخل الملف الموحد (${withImageCount} صورة مدمجة تلقائياً)` : `Embed product photos inside unified file (${withImageCount} images)` })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: includeImages,
							onChange: (e) => setIncludeImages(e.target.checked),
							className: "w-4 h-4 text-emerald-600 rounded"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isGenerating || targetProducts.length === 0,
							onClick: () => void handleDownloadFilesLocally(),
							className: "flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50",
							children: [isGenerating ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "حفظ النسخة الموحدة في الجهاز" : "Save Unified File" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "py-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-3.5 h-3.5 text-blue-600" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استيراد ملف موحد (HTML/JSON)" : "Import HTML/JSON" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "file",
									accept: ".html,.htm,.json,text/html,application/json",
									onChange: handleImportCatalogJson,
									className: "hidden"
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs font-black text-rose-900 dark:text-rose-200 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-4 h-4 text-rose-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال الملف مباشرة كمرفق إلى Gmail" : "Send File Directly via Gmail" })]
							}), wsUser?.email && !needsAuth && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300",
								children: ["✓ ", wsUser.email]
							})]
						}), needsAuth ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] font-bold text-slate-600 dark:text-slate-300",
								children: isAr ? "سجّل الدخول بحساب Google لإرسال ملف السلع والصور مباشرة إلى بريدك في Gmail:" : "Sign in with Google to attach and send this catalog via Gmail:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: handleGoogleSignIn,
								disabled: isLoggingIn,
								className: "gsi-material-button inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-xs font-bold shadow-2xs hover:bg-slate-50",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "gsi-material-button-content-wrapper flex items-center gap-2",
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
												})
											]
										})
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "gsi-material-button-contents",
										children: isLoggingIn ? isAr ? "جاري الربط..." : "Connecting..." : "Sign in with Google"
									})]
								})
							})]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
										children: isAr ? "البريد الإلكتروني (Gmail المستلم)" : "Recipient Gmail"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "email",
										value: recipientEmail,
										onChange: (e) => setRecipientEmail(e.target.value),
										placeholder: "name@gmail.com",
										dir: "ltr",
										className: "w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
										children: isAr ? "عنوان الرسالة" : "Email Subject"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: emailSubject,
										onChange: (e) => setEmailSubject(e.target.value),
										className: "w-full px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
									})] })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1",
									children: isAr ? "ملاحظة مرفقة (اختياري)" : "Optional Note"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: customNote,
									onChange: (e) => setCustomNote(e.target.value),
									placeholder: isAr ? "مثال: تحديث أثمنة السلع لشهر نونبر..." : "e.g. Updated catalog prices...",
									className: "w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: isGenerating || !recipientEmail.trim() || targetProducts.length === 0,
									onClick: () => setConfirmSendOpen(true),
									className: "w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 transition-colors",
									children: [isGenerating ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `إرسال ملف السلع والصور (${targetProducts.length} سلعة) إلى Gmail` : `Send Catalog (${targetProducts.length} items) to Gmail` })]
								})
							]
						})]
					}),
					feedback && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-3 rounded-2xl text-xs font-bold flex items-center gap-2 border ${feedback.type === "success" ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300"}`,
						children: [feedback.type === "success" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: feedback.text })]
					})
				]
			})]
		}), confirmSendOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-2 rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "font-black text-sm text-slate-900 dark:text-white",
								children: isAr ? "تأكيد إرسال ملف السلع والصور عبر Gmail" : "Confirm Gmail Catalog Send"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setConfirmSendOpen(false),
							className: "p-1 text-slate-400 hover:text-slate-600",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs leading-relaxed text-slate-600 dark:text-slate-300",
						children: isAr ? `سيتم إرسال بريد إلكتروني عبر حسابك في Gmail إلى "${recipientEmail.trim()}" مرفقاً بملف يحتوي على ${targetProducts.length} سلعة (${withImageCount} منها بصورها وأثمانها بصيغة ${format.toUpperCase()}).` : `An email will be sent via your Gmail account to "${recipientEmail.trim()}" with ${targetProducts.length} products, prices, and ${withImageCount} images attached (${format.toUpperCase()}).`
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-end gap-2 pt-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setConfirmSendOpen(false),
							className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300",
							children: isAr ? "إلغاء" : "Cancel"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => void handleConfirmedSendGmail(),
							className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black",
							children: isAr ? "تأكيد الإرسال الآن" : "Confirm & Send"
						})]
					})
				]
			})
		})]
	});
};
// src/components/inventory/StocktakePanel.tsx
var DRAFT_STORAGE_KEY = "kadi_pos_stocktake_draft_v1";
var StocktakePanel = () => {
	const { products, categories, stocktakeHistory, applyStocktakeSession, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const [countsDraft, setCountsDraft] = (0, import_react.useState)(() => {
		try {
			const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
			return saved ? JSON.parse(saved) : {};
		} catch {
			return {};
		}
	});
	const [notesDraft, setNotesDraft] = (0, import_react.useState)({});
	const [sessionNote, setSessionNote] = (0, import_react.useState)("");
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [selectedCat, setSelectedCat] = (0, import_react.useState)("all");
	const [filterMode, setFilterMode] = (0, import_react.useState)("all");
	const [showScanner, setShowScanner] = (0, import_react.useState)(false);
	const [scanStep, setScanStep] = (0, import_react.useState)(1);
	const [lastScannedProductId, setLastScannedProductId] = (0, import_react.useState)(null);
	const [confirmApplyOpen, setConfirmApplyOpen] = (0, import_react.useState)(false);
	const [lastCompletedSession, setLastCompletedSession] = (0, import_react.useState)(null);
	const [scanBanner, setScanBanner] = (0, import_react.useState)(null);
	const [expandedHistoryId, setExpandedHistoryId] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		safeLocalStorageSet(DRAFT_STORAGE_KEY, JSON.stringify(countsDraft));
	}, [countsDraft]);
	(0, import_react.useEffect)(() => {
		const onQuickCreated = (evt) => {
			const detail = evt.detail;
			if (detail?.sourceContext !== "inventory" || !detail.product) return;
			const created = detail.product;
			setCountsDraft((prev) => ({
				...prev,
				[created.id]: Math.max(scanStep, created.stock || scanStep)
			}));
			setLastScannedProductId(created.id);
			setScanBanner({ text: isAr ? `✅ تمت إضافة "${created.name}" للمخزون وعدّها في الجرد` : `✅ Added "${created.name}" & counted in stocktake` });
		};
		window.addEventListener("kadi:quick-barcode-product-created", onQuickCreated);
		return () => window.removeEventListener("kadi:quick-barcode-product-created", onQuickCreated);
	}, [isAr, scanStep]);
	const setProductCount = (productId, value) => {
		const clean = Math.max(0, Number(value.toFixed(2)));
		setCountsDraft((prev) => ({
			...prev,
			[productId]: clean
		}));
	};
	const clearProductCount = (productId) => {
		setCountsDraft((prev) => {
			const next = { ...prev };
			delete next[productId];
			return next;
		});
	};
	const fillRemainingAsSystemMatch = () => {
		setCountsDraft((prev) => {
			const next = { ...prev };
			products.forEach((p) => {
				if (next[p.id] === void 0) next[p.id] = p.stock;
			});
			return next;
		});
	};
	const resetDraft = () => {
		setCountsDraft({});
		setNotesDraft({});
		setSessionNote("");
		setConfirmApplyOpen(false);
	};
	const handleBarcodeScanned = (code) => {
		const clean = code.trim().toLowerCase();
		const matched = products.find((p) => p.barcode.toLowerCase() === clean || p.sku.toLowerCase() === clean);
		if (!matched) {
			setScanBanner({
				text: isAr ? `⚠️ هذا الباركود غير موجود في السلع: ${code}` : `⚠️ Barcode not found: ${code}`,
				isError: true,
				unknownCode: code.trim()
			});
			return;
		}
		const currentVal = countsDraft[matched.id] ?? 0;
		const nextVal = Number((currentVal + scanStep).toFixed(2));
		setProductCount(matched.id, nextVal);
		setLastScannedProductId(matched.id);
		setScanBanner({ text: isAr ? `📷 تم عدّ +${scanStep} لـ "${matched.name}" (العدّ الحالي: ${nextVal})` : `📷 Counted +${scanStep} for "${matched.name}" (Total: ${nextVal})` });
		window.setTimeout(() => setScanBanner(null), 4e3);
	};
	const lastScannedProduct = (0, import_react.useMemo)(() => lastScannedProductId ? products.find((p) => p.id === lastScannedProductId) || null : null, [lastScannedProductId, products]);
	const summary = (0, import_react.useMemo)(() => {
		let countedItems = 0;
		let matchedItems = 0;
		let discrepancyItems = 0;
		let shrinkageUnits = 0;
		let shrinkageValue = 0;
		let surplusUnits = 0;
		let surplusValue = 0;
		let realCostValuation = 0;
		let realRetailValuation = 0;
		products.forEach((p) => {
			const counted = countsDraft[p.id];
			const effectiveQty = counted !== void 0 ? counted : p.stock;
			realCostValuation += effectiveQty * p.costPrice;
			realRetailValuation += effectiveQty * p.price;
			if (counted !== void 0) {
				countedItems += 1;
				const diff = Number((counted - p.stock).toFixed(2));
				if (diff === 0) matchedItems += 1;
				else {
					discrepancyItems += 1;
					const diffVal = Number((diff * p.costPrice).toFixed(2));
					if (diff < 0) {
						shrinkageUnits += Math.abs(diff);
						shrinkageValue += Math.abs(diffVal);
					} else {
						surplusUnits += diff;
						surplusValue += diffVal;
					}
				}
			}
		});
		return {
			totalProducts: products.length,
			countedItems,
			uncountedItems: products.length - countedItems,
			matchedItems,
			discrepancyItems,
			shrinkageUnits: Number(shrinkageUnits.toFixed(2)),
			shrinkageValue: Number(shrinkageValue.toFixed(2)),
			surplusUnits: Number(surplusUnits.toFixed(2)),
			surplusValue: Number(surplusValue.toFixed(2)),
			netVarianceValue: Number((surplusValue - shrinkageValue).toFixed(2)),
			realCostValuation: Number(realCostValuation.toFixed(2)),
			realRetailValuation: Number(realRetailValuation.toFixed(2))
		};
	}, [products, countsDraft]);
	const filteredProducts = (0, import_react.useMemo)(() => {
		const q = searchQuery.trim().toLowerCase();
		return products.filter((p) => {
			if (selectedCat !== "all" && p.categoryId !== selectedCat) return false;
			if (q) {
				if (!(p.name.toLowerCase().includes(q) || (p.nameEn || "").toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q))) return false;
			}
			const counted = countsDraft[p.id];
			if (filterMode === "uncounted") return counted === void 0;
			if (filterMode === "matched") return counted !== void 0 && counted === p.stock;
			if (filterMode === "variance") return counted !== void 0 && counted !== p.stock;
			return true;
		});
	}, [
		products,
		searchQuery,
		selectedCat,
		filterMode,
		countsDraft
	]);
	const handleConfirmApply = () => {
		const entries = Object.entries(countsDraft).map(([productId, countedStock]) => ({
			productId,
			countedStock,
			note: notesDraft[productId]
		}));
		if (entries.length === 0) return;
		const session = applyStocktakeSession(entries, sessionNote.trim() || (isAr ? "جرد المخزون الحقيقي بالمحل" : "Physical Shop Stocktake"));
		setLastCompletedSession(session);
		resetDraft();
	};
	const exportStocktakeCsv = () => {
		const headers = [
			isAr ? "اسم السلعة" : "Product",
			"SKU",
			isAr ? "الباركود" : "Barcode",
			isAr ? "الوحدة" : "Unit",
			isAr ? "المسجل بالنظام" : "System Stock",
			isAr ? "الجرد الحقيقي" : "Counted Stock",
			isAr ? "الفرق" : "Variance",
			isAr ? "ثمن الشراء" : "Cost",
			isAr ? "قيمة الفرق" : "Variance Value",
			isAr ? "ملاحظة" : "Note"
		];
		const rows = products.map((p) => {
			const counted = countsDraft[p.id];
			const variance = counted !== void 0 ? Number((counted - p.stock).toFixed(2)) : 0;
			const varianceVal = counted !== void 0 ? Number((variance * p.costPrice).toFixed(2)) : 0;
			return [
				`"${p.name.replace(/"/g, "\"\"")}"`,
				`"${p.sku}"`,
				`"${p.barcode}"`,
				p.unitType,
				p.stock,
				counted !== void 0 ? counted : "",
				counted !== void 0 ? variance : "",
				p.costPrice.toFixed(2),
				counted !== void 0 ? varianceVal.toFixed(2) : "",
				`"${(notesDraft[p.id] || "").replace(/"/g, "\"\"")}"`
			].join(",");
		});
		const csv = "﻿" + [headers.join(","), ...rows].join("\n");
		const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `stocktake_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col overflow-y-auto p-5 space-y-5",
		children: [
			lastCompletedSession && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3 animate-in fade-in",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-sm font-black text-emerald-900 dark:text-emerald-200",
						children: isAr ? `✅ تم اعتماد الجرد الحقيقي (${lastCompletedSession.sessionNumber}) وتحديث أرصدة الحانوت!` : `✅ Stocktake ${lastCompletedSession.sessionNumber} Applied!`
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-xs text-emerald-700 dark:text-emerald-300 mt-0.5",
						children: isAr ? `تم جرد ${lastCompletedSession.totalCountedItems} صنف (${lastCompletedSession.discrepancyItemsCount} بها تعديل) · القيمة الحقيقية للمخزون الآن بالتكلفة: ${lastCompletedSession.totalRealStockCostValue.toFixed(2)} ${currencySymbol}` : `Counted ${lastCompletedSession.totalCountedItems} items · Real cost value: ${lastCompletedSession.totalRealStockCostValue.toFixed(2)} ${currencySymbol}`
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => setLastCompletedSession(null),
					className: "px-3 py-1 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700",
					children: isAr ? "إخفاء" : "Dismiss"
				})]
			}),
			scanBanner && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `p-3 rounded-2xl text-xs font-black flex flex-wrap items-center justify-between gap-2 ${scanBanner.isError ? "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800" : "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: scanBanner.text }), scanBanner.unknownCode && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => {
						setShowScanner(false);
						window.dispatchEvent(new CustomEvent("kadi:open-quick-new-barcode", { detail: {
							barcode: scanBanner.unknownCode,
							sourceContext: "inventory"
						} }));
					},
					className: "px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black",
					children: isAr ? "+ إضافة سلعة جديدة بهذا الباركود" : "+ Quick Add Product"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
								children: isAr ? "تقدم الجرد الحقيقي" : "Stocktake Progress"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1",
								children: [
									summary.countedItems,
									" / ",
									summary.totalProducts
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-500 mt-1",
								children: isAr ? `${summary.matchedItems} مطابق · ${summary.discrepancyItems} به فرق · ${summary.uncountedItems} متبقي` : `${summary.matchedItems} matched · ${summary.discrepancyItems} varied`
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-emerald-700 dark:text-emerald-300",
								children: isAr ? "القيمة الحقيقية للمخزون في الحانوت" : "Real Shop Stock Valuation"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-1",
								children: [
									summary.realCostValuation.toLocaleString("en-US", {
										minimumFractionDigits: 2,
										maximumFractionDigits: 2
									}),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-1 tabular-nums",
								children: [
									isAr ? "بسعر البيع:" : "Retail:",
									" ",
									summary.realRetailValuation.toLocaleString("en-US", {
										minimumFractionDigits: 2,
										maximumFractionDigits: 2
									}),
									" ",
									currencySymbol
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-rose-700 dark:text-rose-300",
								children: isAr ? "العجز / الناقص المكتشف في الجرد" : "Detected Shortage"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1",
								children: [
									"-",
									summary.shrinkageValue.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-rose-600/80 dark:text-rose-400/80 mt-1 tabular-nums",
								children: isAr ? `${summary.shrinkageUnits} وحدة ناقصة عن النظام` : `${summary.shrinkageUnits} units short`
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] font-bold text-blue-700 dark:text-blue-300",
								children: isAr ? "الفائض المكتشف / صافي الفرق" : "Surplus / Net Variance"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xl font-black font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-1",
								children: [
									"+",
									summary.surplusValue.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-bold tabular-nums",
								children: [
									isAr ? "صافي الفرق:" : "Net:",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: summary.netVarianceValue === 0 ? "text-emerald-600" : summary.netVarianceValue > 0 ? "text-blue-600" : "text-rose-600",
										children: [
											summary.netVarianceValue > 0 ? "+" : "",
											summary.netVarianceValue.toFixed(2),
											" ",
											currencySymbol
										]
									})
								]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative flex-1 min-w-[220px]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: searchQuery,
								onChange: (e) => setSearchQuery(e.target.value),
								placeholder: isAr ? "ابحث باسم السلعة أو الباركود للعدّ السريع..." : "Search product or barcode to count...",
								className: "w-full ps-9 pe-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-xl p-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] font-black text-slate-500 px-1.5",
								children: isAr ? "خطوة المسح:" : "Step:"
							}), [
								1,
								5,
								10,
								12
							].map((stepVal) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setScanStep(stepVal),
								className: `px-2 py-1 rounded-lg text-[11px] font-black font-mono tabular-nums transition-colors ${scanStep === stepVal ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
								children: ["×", stepVal]
							}, stepVal))]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowScanner(true),
							className: "min-h-[42px] px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 shadow-2xs transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `مسح متتالي بالكاميرا (+${scanStep})` : `Continuous Cam Scan (+${scanStep})` })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
							value: selectedCat,
							onChange: (e) => setSelectedCat(e.target.value),
							className: "px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: "all",
								children: isAr ? "جميع الفئات" : "All Categories"
							}), categories.filter((c) => c.id !== "cat-all").map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: c.id,
								children: c.name
							}, c.id))]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: fillRemainingAsSystemMatch,
							className: "px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1.5 transition-colors",
							title: isAr ? "تعيين كل السلع غير المعدودة كـ مطابقة للنظام ثم تعديل السلع التي بها فرق فقط" : "Prefill remaining items with system stock",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "اعتبار الباقي مطابقاً للنظام" : "Match Remaining" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: exportStocktakeCsv,
							className: "px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ورقة الجرد CSV" : "Export Sheet" })]
						}),
						summary.countedItems > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: resetDraft,
							className: "px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 hover:bg-rose-100 text-xs font-bold flex items-center gap-1 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصفير العدّ" : "Reset" })]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap items-center gap-1.5",
						children: [
							{
								id: "all",
								label: isAr ? `الكل (${products.length})` : `All (${products.length})`
							},
							{
								id: "uncounted",
								label: isAr ? `لم يُجرد بعد (${summary.uncountedItems})` : `Uncounted (${summary.uncountedItems})`
							},
							{
								id: "variance",
								label: isAr ? `به فرق (${summary.discrepancyItems})` : `With Variance (${summary.discrepancyItems})`
							},
							{
								id: "matched",
								label: isAr ? `مطابق ✓ (${summary.matchedItems})` : `Matched (${summary.matchedItems})`
							}
						].map((chip) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setFilterMode(chip.id),
							className: `px-3 py-1 rounded-xl text-[11px] font-bold transition-colors ${filterMode === chip.id ? "bg-slate-900 dark:bg-emerald-600 text-white" : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100"}`,
							children: chip.label
						}, chip.id))
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: sessionNote,
							onChange: (e) => setSessionNote(e.target.value),
							placeholder: isAr ? "ملاحظة جلسة الجرد (مثلاً: جرد نهاية اليوم)..." : "Stocktake note...",
							className: "px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs w-56 outline-none"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: summary.countedItems === 0,
							onClick: () => setConfirmApplyOpen(true),
							className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `اعتماد الجرد وتحديث المخزون (${summary.countedItems})` : `Apply Stocktake (${summary.countedItems})` })]
						})]
					})]
				})]
			}),
			confirmApplyOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5 text-amber-600 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-sm font-black text-amber-950 dark:text-amber-100",
						children: isAr ? `تأكيد اعتماد الجرد الفعلي لـ ${summary.countedItems} سلعة؟` : `Confirm updating ${summary.countedItems} items?`
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-amber-800 dark:text-amber-300 mt-0.5",
						children: isAr ? `سيتم استبدال الكميات المسجلة بالكميات الحقيقية اللي عدّيتها في الحانوت (${summary.discrepancyItems} سلعة بها فرق، صافي قيمة الفرق: ${summary.netVarianceValue > 0 ? "+" : ""}${summary.netVarianceValue.toFixed(2)} ${currencySymbol}).` : `System stock will be updated to counted quantities (${summary.discrepancyItems} variances).`
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setConfirmApplyOpen(false),
						className: "px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200",
						children: isAr ? "تراجع" : "Cancel"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleConfirmApply,
						className: "px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نعم، اعتمد المخزون الحقيقي الآن" : "Confirm & Update Stock" })]
					})]
				})]
			}),
			lastScannedProduct && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[10px] font-black text-indigo-600 dark:text-indigo-400",
							children: isAr ? "آخر سلعة ممسوحة في الجرد:" : "Last Scanned Item:"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-sm font-black text-slate-900 dark:text-white truncate",
							children: lastScannedProduct.name
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums",
							children: [
								isAr ? "في النظام:" : "System:",
								" ",
								lastScannedProduct.stock,
								" ·",
								" ",
								isAr ? "العدّ الحالي:" : "Counted:",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-indigo-700 dark:text-indigo-300 font-black",
									children: countsDraft[lastScannedProduct.id] ?? 0
								})
							]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								const cur = countsDraft[lastScannedProduct.id] ?? 0;
								setProductCount(lastScannedProduct.id, Math.max(0, cur - 5));
							},
							className: "min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black font-mono",
							children: "-5"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								const cur = countsDraft[lastScannedProduct.id] ?? 0;
								setProductCount(lastScannedProduct.id, Math.max(0, cur - 1));
							},
							className: "min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black font-mono",
							children: "-1"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								const cur = countsDraft[lastScannedProduct.id] ?? 0;
								setProductCount(lastScannedProduct.id, cur + 1);
							},
							className: "min-h-[40px] px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black font-mono",
							children: "+1"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								const cur = countsDraft[lastScannedProduct.id] ?? 0;
								setProductCount(lastScannedProduct.id, cur + 5);
							},
							className: "min-h-[40px] px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black font-mono",
							children: "+5"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setProductCount(lastScannedProduct.id, lastScannedProduct.stock),
							className: "min-h-[40px] px-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold",
							children: isAr ? "مطابق" : "Match"
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "overflow-x-auto max-h-[460px] overflow-y-auto",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
						className: "w-full text-start text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
							className: "sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-700",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-4 text-start",
									children: isAr ? "السلعة" : "Product"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3 text-center",
									children: isAr ? "في النظام" : "System"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3 text-center",
									children: isAr ? "العدّ الحقيقي في الحانوت" : "Actual in Shop"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3 text-center",
									children: isAr ? "الفرق" : "Variance"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3 text-center",
									children: isAr ? "قيمة الفرق" : "Value Diff"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-4 text-start",
									children: isAr ? "ملاحظة / سبب الفرق" : "Note"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "py-3 px-3 text-center",
									children: isAr ? "إجراء سريع" : "Quick"
								})
							] })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
							className: "divide-y divide-slate-100 dark:divide-slate-800",
							children: filteredProducts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
								colSpan: 7,
								className: "py-10 text-center text-slate-400",
								children: isAr ? "لا توجد سلع مطابقة لهذا الفلتر" : "No matching items"
							}) }) : filteredProducts.slice(0, 150).map((p) => {
								const counted = countsDraft[p.id];
								const isCounted = counted !== void 0;
								const variance = isCounted ? Number((counted - p.stock).toFixed(2)) : 0;
								const varianceVal = isCounted ? Number((variance * p.costPrice).toFixed(2)) : 0;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
									className: `transition-colors ${!isCounted ? "hover:bg-slate-50 dark:hover:bg-slate-800/40" : variance === 0 ? "bg-emerald-50/40 dark:bg-emerald-950/15" : variance < 0 ? "bg-rose-50/50 dark:bg-rose-950/20" : "bg-blue-50/50 dark:bg-blue-950/20"}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-2.5 px-4",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "w-8 h-8 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProductImageThumb, {
														src: p.image,
														productId: p.id,
														alt: p.name,
														color: p.color || "#64748b",
														fallbackText: p.name.slice(0, 2),
														className: "w-full h-full object-cover",
														fallbackClassName: "w-full h-full flex items-center justify-center text-white text-[10px] font-bold"
													})
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "font-bold text-slate-900 dark:text-white truncate max-w-[200px]",
														children: p.name
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "text-[10px] text-slate-400 font-mono",
														children: [
															p.barcode || p.sku,
															" · ",
															isAr ? "التكلفة:" : "Cost:",
															" ",
															p.costPrice.toFixed(2),
															" ",
															currencySymbol
														]
													})]
												})]
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-2.5 px-3 text-center font-mono font-bold tabular-nums text-slate-700 dark:text-slate-300",
											children: p.stock
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-2.5 px-3",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-center gap-1",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => {
															const base = isCounted ? counted : p.stock;
															setProductCount(p.id, Math.max(0, base - 1));
														},
														className: "w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200",
														title: "-1",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "number",
														step: "any",
														min: "0",
														value: isCounted ? counted : "",
														placeholder: String(p.stock),
														onChange: (e) => {
															const val = e.target.value;
															if (val === "") clearProductCount(p.id);
															else setProductCount(p.id, parseFloat(val) || 0);
														},
														className: `w-20 px-2 py-1.5 rounded-xl border text-center font-mono font-black text-xs outline-none focus:ring-2 focus:ring-emerald-500 ${isCounted ? "bg-white dark:bg-slate-950 border-emerald-400 dark:border-emerald-700 text-slate-900 dark:text-white" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500"}`
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => {
															const base = isCounted ? counted : p.stock;
															setProductCount(p.id, base + 1);
														},
														className: "w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200",
														title: "+1",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" })
													})
												]
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-2.5 px-3 text-center font-mono font-black tabular-nums",
											children: !isCounted ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-slate-400 text-[11px]",
												children: "—"
											}) : variance === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px]",
												children: isAr ? "مقاد ✓" : "Match ✓"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `px-2 py-0.5 rounded-md text-[11px] ${variance < 0 ? "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300" : "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300"}`,
												children: variance > 0 ? `+${variance}` : variance
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-2.5 px-3 text-center font-mono font-bold tabular-nums",
											children: !isCounted || variance === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-slate-400",
												children: "—"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: varianceVal < 0 ? "text-rose-600" : "text-blue-600",
												children: [
													varianceVal > 0 ? "+" : "",
													varianceVal.toFixed(2),
													" ",
													currencySymbol
												]
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-2.5 px-4",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: notesDraft[p.id] || "",
												onChange: (e) => setNotesDraft((prev) => ({
													...prev,
													[p.id]: e.target.value
												})),
												placeholder: isAr ? "سبب الفرق (اختياري)..." : "Reason...",
												className: "w-full min-w-[130px] px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-800 dark:text-slate-200 outline-none"
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "py-2.5 px-3 text-center",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setProductCount(p.id, p.stock),
												className: `px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors ${isCounted && counted === p.stock ? "bg-emerald-600 text-white" : "bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-300"}`,
												children: isAr ? "مطابق" : "Match"
											})
										})
									]
								}, p.id);
							})
						})]
					})
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 font-extrabold text-xs text-slate-900 dark:text-white",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سجل جلسات الجرد السابقة" : "Past Stocktake Sessions" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "text-[11px] font-bold text-slate-400",
						children: [
							stocktakeHistory.length,
							" ",
							isAr ? "جلسة" : "sessions"
						]
					})]
				}), stocktakeHistory.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "p-6 text-center text-xs text-slate-400",
					children: isAr ? "لم يتم اعتماد أي جلسة جرد فعلي بعد. أدخل الكميات الحقيقية أعلاه ثم اضغط \"اعتماد الجرد\"." : "No completed stocktake sessions yet."
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "divide-y divide-slate-100 dark:divide-slate-800",
					children: stocktakeHistory.map((sess) => {
						const isExpanded = expandedHistoryId === sess.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-2 py-0.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white font-mono text-[11px] font-black",
											children: sess.sessionNumber
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-bold text-slate-800 dark:text-slate-200",
											children: new Date(sess.date).toLocaleString("ar-MA")
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[11px] text-slate-500",
											children: ["· ", sess.conductedBy]
										}),
										sess.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[11px] text-slate-500 italic",
											children: [
												"(",
												sess.notes,
												")"
											]
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-3 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-bold text-slate-600 dark:text-slate-300",
											children: [
												sess.totalCountedItems,
												" ",
												isAr ? "صنف" : "items",
												" (",
												sess.discrepancyItemsCount,
												" ",
												isAr ? "بها فرق" : "varied",
												")"
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `font-mono font-black ${sess.netVarianceValue === 0 ? "text-emerald-600" : sess.netVarianceValue < 0 ? "text-rose-600" : "text-blue-600"}`,
											children: [
												sess.netVarianceValue > 0 ? "+" : "",
												sess.netVarianceValue.toFixed(2),
												" ",
												currencySymbol
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setExpandedHistoryId(isExpanded ? null : sess.id),
											className: "px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "التفاصيل" : "Details" }), isExpanded ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "w-3.5 h-3.5" })]
										})
									]
								})]
							}), isExpanded && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "pt-2 border-t border-slate-100 dark:border-slate-800 overflow-x-auto",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
										className: "text-[10px] text-slate-500 bg-slate-50 dark:bg-slate-800/50",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-1.5 px-3 text-start",
												children: isAr ? "السلعة" : "Item"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-1.5 px-2 text-center",
												children: isAr ? "النظام" : "System"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-1.5 px-2 text-center",
												children: isAr ? "الحقيقي" : "Counted"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-1.5 px-2 text-center",
												children: isAr ? "الفرق" : "Diff"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-1.5 px-2 text-center",
												children: isAr ? "قيمة الفرق" : "Value"
											})
										] })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", {
										className: "divide-y divide-slate-100 dark:divide-slate-800",
										children: [sess.items.filter((it) => it.variance !== 0).map((it) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-1.5 px-3 font-bold text-slate-800 dark:text-slate-200",
												children: it.productName
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-1.5 px-2 text-center font-mono",
												children: it.systemStock
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-1.5 px-2 text-center font-mono font-bold",
												children: it.countedStock
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: `py-1.5 px-2 text-center font-mono font-black ${it.variance < 0 ? "text-rose-600" : "text-blue-600"}`,
												children: it.variance > 0 ? `+${it.variance}` : it.variance
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: `py-1.5 px-2 text-center font-mono font-bold ${it.varianceValue < 0 ? "text-rose-600" : "text-blue-600"}`,
												children: [
													it.varianceValue > 0 ? "+" : "",
													it.varianceValue.toFixed(2),
													" ",
													currencySymbol
												]
											})
										] }, it.productId)), sess.items.every((it) => it.variance === 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											colSpan: 5,
											className: "py-3 text-center text-emerald-600 font-bold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageCheck, { className: "w-4 h-4 inline me-1" }), isAr ? "جميع الأصناف المعدودة كانت مطابقة 100%" : "All counted items matched 100%"]
										}) })]
									})]
								})
							})]
						}, sess.id);
					})
				})]
			}),
			showScanner && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BarcodeScannerModal, {
				mode: "field",
				allowContinuous: true,
				defaultContinuous: true,
				title: isAr ? `جرد مستمر بالكاميرا (+${scanStep} عند كل مسح)` : `Continuous Stocktake (+${scanStep} per scan)`,
				onClose: () => setShowScanner(false),
				onScanned: handleBarcodeScanned
			})
		]
	});
};
// src/components/inventory/SupplyOrderModal.tsx
function normalizeWhatsAppPhone(raw) {
	const digits = raw.replace(/[^0-9]/g, "");
	if (!digits) return "";
	if (digits.startsWith("0") && digits.length === 10) return `212${digits.slice(1)}`;
	return digits;
}
var SupplyOrderModal = ({ isOpen, onClose, products, supplierInvoices, lowStockProducts, storeName, isAr, initialPreset }) => {
	const [supplierName, setSupplierName] = (0, import_react.useState)("");
	const [supplierPhone, setSupplierPhone] = (0, import_react.useState)("");
	const [productNameInput, setProductNameInput] = (0, import_react.useState)("");
	const [productQtyInput, setProductQtyInput] = (0, import_react.useState)("1");
	const [notes, setNotes] = (0, import_react.useState)("");
	const [items, setItems] = (0, import_react.useState)([]);
	const [copied, setCopied] = (0, import_react.useState)(false);
	const knownSuppliers = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		for (const inv of supplierInvoices) {
			const name = (inv.supplierName || "").trim();
			if (!name) continue;
			if (!map.has(name)) map.set(name, (inv.supplierPhone || "").trim());
			else if (!map.get(name) && inv.supplierPhone) map.set(name, inv.supplierPhone.trim());
		}
		return Array.from(map.entries()).map(([name, phone]) => ({
			name,
			phone
		}));
	}, [supplierInvoices]);
	(0, import_react.useEffect)(() => {
		if (!isOpen) return;
		setCopied(false);
		if (initialPreset) {
			setSupplierName(initialPreset.supplierName || "");
			setSupplierPhone(initialPreset.supplierPhone || "");
			setItems((initialPreset.items || []).map((it, idx) => ({
				id: `preset_${idx}_${Date.now()}`,
				name: it.name,
				qty: it.qty
			})));
			setNotes("");
		}
	}, [isOpen, initialPreset]);
	const handleSelectSupplier = (name) => {
		setSupplierName(name);
		const match = knownSuppliers.find((s) => s.name === name);
		if (match?.phone) setSupplierPhone(match.phone);
	};
	const handleAddItem = () => {
		const cleanName = productNameInput.trim();
		if (!cleanName) return;
		const cleanQty = productQtyInput.trim() || "1";
		setItems((prev) => [...prev, {
			id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
			name: cleanName,
			qty: cleanQty
		}]);
		setProductNameInput("");
		setProductQtyInput("1");
	};
	const handleFillLowStock = () => {
		if (lowStockProducts.length === 0) return;
		setItems((prev) => {
			const existingNames = new Set(prev.map((it) => it.name.trim().toLowerCase()));
			const additions = [];
			for (const p of lowStockProducts) {
				if (existingNames.has(p.name.trim().toLowerCase())) continue;
				const needed = Math.max(1, Math.ceil((p.lowStockThreshold || 5) * 2 - (p.stock || 0)));
				additions.push({
					id: `low_${p.id}_${Date.now()}`,
					name: p.name,
					qty: String(needed)
				});
			}
			return [...prev, ...additions];
		});
	};
	const handleUpdateQty = (id, qty) => {
		setItems((prev) => prev.map((it) => it.id === id ? {
			...it,
			qty
		} : it));
	};
	const handleRemoveItem = (id) => {
		setItems((prev) => prev.filter((it) => it.id !== id));
	};
	const orderText = (0, import_react.useMemo)(() => {
		const lines = [isAr ? `*📦 طلب توريد جديد - ${storeName || "Kadi POS"}*` : `*📦 New Supply Order - ${storeName || "Kadi POS"}*`];
		if (supplierName.trim()) lines.push(isAr ? `المورد: ${supplierName.trim()}` : `Supplier: ${supplierName.trim()}`);
		lines.push("----------------");
		items.forEach((it, idx) => {
			lines.push(isAr ? `${idx + 1}. ${it.name} — الكمية: ${it.qty || "1"}` : `${idx + 1}. ${it.name} — Qty: ${it.qty || "1"}`);
		});
		if (notes.trim()) {
			lines.push("----------------");
			lines.push(isAr ? `ملاحظات: ${notes.trim()}` : `Notes: ${notes.trim()}`);
		}
		return lines.join("\n");
	}, [
		items,
		supplierName,
		notes,
		storeName,
		isAr
	]);
	const whatsappUrl = (0, import_react.useMemo)(() => {
		const normalized = normalizeWhatsAppPhone(supplierPhone);
		const encoded = encodeURIComponent(orderText);
		return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
	}, [supplierPhone, orderText]);
	const handleCopyOrder = async () => {
		if (items.length === 0) return;
		try {
			await navigator.clipboard.writeText(orderText);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 2200);
		} catch {}
	};
	if (!isOpen) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl max-w-lg w-full p-4 sm:p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3.5 my-auto",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-black text-sm sm:text-base text-slate-900 dark:text-white",
							children: isAr ? "طلب توريد للمورد (واتساب)" : "Supplier Supply Order (WhatsApp)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-slate-500 dark:text-slate-400",
							children: isAr ? "جهّز قائمة السلع المطلوبة وأرسلها مباشرة للمورد" : "Build your restock order and send directly via WhatsApp"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-xs font-extrabold text-slate-700 dark:text-slate-200",
						children: isAr ? "بيانات المورد" : "Supplier Details"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							list: "kadi-supply-suppliers-list",
							value: supplierName,
							onChange: (e) => handleSelectSupplier(e.target.value),
							placeholder: isAr ? "اسم المورد / الشركة" : "Supplier name",
							className: "w-full px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("datalist", {
							id: "kadi-supply-suppliers-list",
							children: knownSuppliers.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: s.name }, s.name))
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "tel",
							dir: "ltr",
							value: supplierPhone,
							onChange: (e) => setSupplierPhone(e.target.value),
							placeholder: isAr ? "رقم واتساب (0612345678)" : "WhatsApp phone (06...)",
							className: "w-full px-3 py-2 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs font-extrabold text-slate-700 dark:text-slate-200",
							children: isAr ? "إضافة سلعة للطلبية" : "Add Product to Order"
						}), lowStockProducts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleFillLowStock,
							className: "px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/70 text-amber-800 dark:text-amber-300 text-[11px] font-black flex items-center gap-1 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `تعبئة النواقص (${lowStockProducts.length})` : `Add Low Stock (${lowStockProducts.length})` })]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								list: "kadi-supply-products-list",
								value: productNameInput,
								onChange: (e) => setProductNameInput(e.target.value),
								onKeyDown: (e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										handleAddItem();
									}
								},
								placeholder: isAr ? "اسم السلعة أو ابحث..." : "Product name...",
								className: "flex-1 px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("datalist", {
								id: "kadi-supply-products-list",
								children: products.slice(0, 400).map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: p.name }, p.id))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: productQtyInput,
								onChange: (e) => setProductQtyInput(e.target.value),
								onKeyDown: (e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										handleAddItem();
									}
								},
								placeholder: isAr ? "الكمية" : "Qty",
								className: "w-24 px-2.5 py-2 text-xs font-mono font-black text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleAddItem,
								className: "px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1 shrink-0 transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إضافة" : "Add" })]
							})
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "max-h-52 overflow-y-auto space-y-1.5 pe-1",
					children: items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "py-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400 flex flex-col items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackagePlus, { className: "w-5 h-5 opacity-60" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "أضف السلع المطلوبة أو اضغط \"تعبئة النواقص\"" : "Add items above or click \"Add Low Stock\"" })]
					}) : items.map((it) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs font-extrabold text-slate-900 dark:text-white truncate flex-1",
							children: it.name
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1.5 shrink-0",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] text-slate-400 font-bold",
									children: isAr ? "الكمية:" : "Qty:"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: it.qty,
									onChange: (e) => handleUpdateQty(it.id, e.target.value),
									className: "w-20 px-2 py-1 text-xs font-mono font-black text-center bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => handleRemoveItem(it.id),
									className: "p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 transition-colors",
									title: isAr ? "حذف" : "Remove",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
								})
							]
						})]
					}, it.id))
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
					rows: 2,
					value: notes,
					onChange: (e) => setNotes(e.target.value),
					placeholder: isAr ? "ملاحظات إضافية للمورد (اختياري)..." : "Notes for supplier (optional)...",
					className: "w-full px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white resize-none"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-2 pt-1",
					children: [items.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
						href: whatsappUrl,
						target: "_blank",
						rel: "noopener noreferrer",
						className: "w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال الطلب عبر واتساب" : "Send Order via WhatsApp" })]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						disabled: true,
						className: "w-full py-2.5 rounded-xl bg-emerald-600/40 text-white/80 font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-not-allowed",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "إرسال الطلب عبر واتساب" : "Send Order via WhatsApp" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: items.length === 0,
							onClick: () => void handleCopyOrder(),
							className: "flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors",
							children: [copied ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-emerald-600" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copied ? isAr ? "تم النسخ!" : "Copied!" : isAr ? "نسخ نص الطلب" : "Copy Order" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: items.length === 0 && !notes,
							onClick: () => {
								setItems([]);
								setNotes("");
							},
							className: "px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-600 dark:text-slate-300 text-xs font-bold transition-colors",
							children: isAr ? "تفريغ" : "Clear"
						})]
					})]
				})
			]
		})
	});
};
// src/components/inventory/InventoryView.tsx
var resolveProductSupplier = (product, categoryName, invoices, isAr) => {
	const prodNameLower = product.name.trim().toLowerCase();
	const prodEnLower = (product.nameEn || "").trim().toLowerCase();
	for (let i = invoices.length - 1; i >= 0; i--) {
		const inv = invoices[i];
		const inItems = inv.itemsSummary?.some((it) => {
			const itName = it.productName.trim().toLowerCase();
			return itName.includes(prodNameLower) || prodNameLower.includes(itName) || prodEnLower && itName.includes(prodEnLower);
		});
		const inNotes = inv.notes && inv.notes.toLowerCase().includes(prodNameLower);
		if (inItems || inNotes) return {
			supplierName: inv.supplierName,
			supplierPhone: inv.supplierPhone,
			source: "invoice"
		};
	}
	const combined = `${prodNameLower} ${prodEnLower} ${categoryName.toLowerCase()}`;
	if (/(حليب|لبن|ياغورت|رايبي|جبن|فرماج|زبدة|أجبان|milk|danone|yogurt|lait|dairy)/.test(combined)) return {
		supplierName: isAr ? "موزع الحليب ومشتقاته (سنطرال / جودة / كوباك)" : "Dairy Distributor",
		source: "category"
	};
	if (/(كوكا|بيبسي|فانتا|سبرايت|عصير|ماء|سيدي علي|والماس|مشروب|soda|juice|water|boisson|drink|beverage)/.test(combined)) return {
		supplierName: isAr ? "مستودع المشروبات الغازية والمياه" : "Beverages Wholesaler",
		source: "category"
	};
	if (/(شاي|أتاي|قهوة|سكر|زيت|دقيق|طماطم|أرز|مقرونة|عدس|فاصوليا|سميد|كسكس|tea|sugar|oil|flour|grocery|أغذية)/.test(combined)) return {
		supplierName: isAr ? "تاجر جملة المواد الغذائية الأساسية (درب عمر / سوق الجملة)" : "Dry Groceries Wholesaler",
		source: "category"
	};
	if (/(جافيل|أومو|تيد|صابون|شامبو|نظافة|منظف|حفاضات|بامبرز|detergent|soap|clean|hygiene)/.test(combined)) return {
		supplierName: isAr ? "مورد مواد التنظيف والعناية الشخصية" : "Cleaning & Care Supplier",
		source: "category"
	};
	if (/(بيمو|شوكولا|بسكويت|حلوة|علكة|شيبس|كيك|chocolate|biscuit|snack|حلويات)/.test(combined)) return {
		supplierName: isAr ? "موزع البسكويت والحلويات (بيمو / أولي)" : "Snacks & Confectionery Distributor",
		source: "category"
	};
	if (/(خبز|كرواصة|مسمن|بيض|دجاج|لاندون|كاشير|مخبز|bread|egg|bakery)/.test(combined)) return {
		supplierName: isAr ? "موزع المخبز والبيض واللحوم المحولة" : "Fresh & Bakery Supplier",
		source: "category"
	};
	return {
		supplierName: isAr ? "سوق الجملة العام / المورد المعتمد" : "General Wholesale Supplier",
		source: "category"
	};
};
var InventoryView = () => {
	const { products, categories, addProduct, updateProduct, deleteProduct, adjustStock, addProductBatch, unpackBoxProduct, stockMovements, expiringSoonProducts, lowStockProducts, criticalLowStockProducts, orders, supplierInvoices, settings, setCurrentTab, exportDatabaseJson, restoreCompleteBackupFile, supabaseSyncState, syncSupabaseNow, purgeDemoProducts, currencySymbol, language } = usePos();
	const t = getT(language);
	const isAr = language === "ar";
	const isFr = language === "fr";
	const [activeTab, setActiveTab] = (0, import_react.useState)("catalog");
	import_react.useEffect(() => {
		const handleOpenStocktake = () => setActiveTab("stocktake");
		const handleOpenSmartPlanning = () => {
			setActiveTab("ai_prediction");
			setAiSubView("supplier_po");
		};
		const handleInvoiceScanned = (evt) => {
			const detail = evt.detail;
			if (detail?.message) {
				setProductToast(detail.message);
				setTimeout(() => setProductToast(null), 4500);
			}
		};
		window.addEventListener("kadi:open-stocktake", handleOpenStocktake);
		window.addEventListener("kadi:open-smart-planning", handleOpenSmartPlanning);
		window.addEventListener("kadi:purchase-invoice-completed", handleInvoiceScanned);
		return () => {
			window.removeEventListener("kadi:open-stocktake", handleOpenStocktake);
			window.removeEventListener("kadi:open-smart-planning", handleOpenSmartPlanning);
			window.removeEventListener("kadi:purchase-invoice-completed", handleInvoiceScanned);
		};
	}, []);
	const [selectedPoIds, setSelectedPoIds] = (0, import_react.useState)(/* @__PURE__ */ new Set());
	const [poTargetDays, setPoTargetDays] = (0, import_react.useState)(14);
	const [aiSubView, setAiSubView] = (0, import_react.useState)("supplier_po");
	const [onlyNeedsReorder, setOnlyNeedsReorder] = (0, import_react.useState)(false);
	const [copiedSupplierKey, setCopiedSupplierKey] = (0, import_react.useState)(null);
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const deferredSearchQuery = import_react.useDeferredValue(searchQuery);
	const [selectedCat, setSelectedCat] = (0, import_react.useState)("all");
	const [selectedUnit, setSelectedUnit] = (0, import_react.useState)("all");
	const [onlyLowStock, setOnlyLowStock] = (0, import_react.useState)(false);
	const [onlyOutOfStock, setOnlyOutOfStock] = (0, import_react.useState)(false);
	const [onlyExpiring, setOnlyExpiring] = (0, import_react.useState)(false);
	const [onlyStagnant, setOnlyStagnant] = (0, import_react.useState)(false);
	const [sortField, setSortField] = (0, import_react.useState)("stock");
	const [sortOrder, setSortOrder] = (0, import_react.useState)("asc");
	const [tablePage, setTablePage] = (0, import_react.useState)(1);
	const pageSize = 50;
	const [listScrollMode, setListScrollMode] = (0, import_react.useState)(() => {
		try {
			return localStorage.getItem("kadi_pos_inv_scroll_mode") === "paged" ? "paged" : "infinite";
		} catch {
			return "infinite";
		}
	});
	const [infiniteLimit, setInfiniteLimit] = (0, import_react.useState)(40);
	const loadMoreSentinelRef = (0, import_react.useRef)(null);
	const [showAddModal, setShowAddModal] = (0, import_react.useState)(false);
	const [showAddCategoryModal, setShowAddCategoryModal] = (0, import_react.useState)(false);
	const [categoryModalTab, setCategoryModalTab] = (0, import_react.useState)("manage");
	const [editingProduct, setEditingProduct] = (0, import_react.useState)(null);
	const [showImportModal, setShowImportModal] = (0, import_react.useState)(false);
	const [showAdjustModal, setShowAdjustModal] = (0, import_react.useState)(false);
	const [showBulkModal, setShowBulkModal] = (0, import_react.useState)(false);
	const [showBarcodeScanner, setShowBarcodeScanner] = (0, import_react.useState)(false);
	const [showCatalogGmailModal, setShowCatalogGmailModal] = (0, import_react.useState)(false);
	const [showLabelPrintModal, setShowLabelPrintModal] = (0, import_react.useState)(false);
	const [showSupplyOrderModal, setShowSupplyOrderModal] = (0, import_react.useState)(false);
	const [supplyOrderPreset, setSupplyOrderPreset] = (0, import_react.useState)(null);
	const [labelPrintInitialProducts, setLabelPrintInitialProducts] = (0, import_react.useState)(void 0);
	const [unpackModalProduct, setUnpackModalProduct] = (0, import_react.useState)(null);
	const [unpackBoxesCount, setUnpackBoxesCount] = (0, import_react.useState)("1");
	const [unpackChildId, setUnpackChildId] = (0, import_react.useState)("");
	const [unpackUnitsPerBox, setUnpackUnitsPerBox] = (0, import_react.useState)("");
	const [selectedProductForAdjust, setSelectedProductForAdjust] = (0, import_react.useState)(null);
	const [productToast, setProductToast] = (0, import_react.useState)(null);
	const [isRestoringInventoryBackup, setIsRestoringInventoryBackup] = (0, import_react.useState)(false);
	const [isPurgingDemoProducts, setIsPurgingDemoProducts] = (0, import_react.useState)(false);
	const [highlightedProductId, setHighlightedProductId] = (0, import_react.useState)(null);
	const [showMobileTools, setShowMobileTools] = (0, import_react.useState)(false);
	const [priceLabelQueueIds, setPriceLabelQueueIds] = (0, import_react.useState)(() => loadPriceLabelQueue());
	import_react.useEffect(() => {
		const syncQueue = () => setPriceLabelQueueIds(loadPriceLabelQueue());
		window.addEventListener(PRICE_LABEL_QUEUE_EVENT, syncQueue);
		window.addEventListener("storage", syncQueue);
		return () => {
			window.removeEventListener(PRICE_LABEL_QUEUE_EVENT, syncQueue);
			window.removeEventListener("storage", syncQueue);
		};
	}, []);
	const priceChangedQueueProducts = import_react.useMemo(() => {
		if (priceLabelQueueIds.length === 0) return [];
		const byId = new Map(products.map((p) => [p.id, p]));
		return priceLabelQueueIds.map((id) => byId.get(id)).filter((p) => Boolean(p));
	}, [priceLabelQueueIds, products]);
	import_react.useEffect(() => {
		bluetoothScanner.init({ enabled: settings.bluetoothScannerEnabled ?? true });
		const unsubScan = bluetoothScanner.onScan((payload) => {
			if (bluetoothScanner.getActiveScope() !== null) return;
			const clean = payload.barcode.trim();
			const matched = products.find((p) => p.barcode === clean || p.sku.toLowerCase() === clean.toLowerCase());
			if (matched) {
				if (settings.bluetoothSoundFeedback !== false) playSound("beep");
				setActiveTab("catalog");
				setSelectedCat("all");
				setSelectedUnit("all");
				setOnlyLowStock(false);
				setOnlyOutOfStock(false);
				setOnlyExpiring(false);
				setOnlyStagnant(false);
				setSearchQuery(matched.barcode || matched.name);
				setHighlightedProductId(matched.id);
				setProductToast(isAr ? `🔊 بيب! تلقات فـ المخزون: ${matched.name} (${matched.stock} ${matched.unitType})` : `🔊 Found in stock: ${matched.name} (${matched.stock})`);
				setTimeout(() => setProductToast(null), 3200);
				setTimeout(() => setHighlightedProductId((prev) => prev === matched.id ? null : prev), 4e3);
			} else {
				playSound("error");
				window.dispatchEvent(new CustomEvent("kadi:open-quick-new-barcode", { detail: {
					barcode: clean,
					sourceContext: "inventory"
				} }));
			}
		});
		const handleQuickCreated = (evt) => {
			const detail = evt.detail;
			if (detail?.sourceContext !== "inventory" || !detail.product) return;
			const created = detail.product;
			setActiveTab("catalog");
			setSelectedCat("all");
			setSelectedUnit("all");
			setOnlyLowStock(false);
			setOnlyOutOfStock(false);
			setOnlyExpiring(false);
			setOnlyStagnant(false);
			setSearchQuery(created.barcode || created.name);
			setHighlightedProductId(created.id);
			setProductToast(isAr ? `✅ تسجلات "${created.name}" وتحفظ الباركود فـ المخزون!` : `✅ Saved "${created.name}" to inventory!`);
			setTimeout(() => setProductToast(null), 3500);
		};
		window.addEventListener("kadi:quick-barcode-product-created", handleQuickCreated);
		return () => {
			unsubScan();
			window.removeEventListener("kadi:quick-barcode-product-created", handleQuickCreated);
		};
	}, [
		products,
		settings.bluetoothScannerEnabled,
		settings.bluetoothSoundFeedback,
		isAr
	]);
	const [selectedProductIds, setSelectedProductIds] = (0, import_react.useState)(/* @__PURE__ */ new Set());
	const [adjustQty, setAdjustQty] = (0, import_react.useState)(10);
	const [adjustType, setAdjustType] = (0, import_react.useState)("restock");
	const [adjustReason, setAdjustReason] = (0, import_react.useState)("");
	const [adjustBatchExpiry, setAdjustBatchExpiry] = (0, import_react.useState)("");
	const inventoryMetrics = import_react.useMemo(() => {
		const report = calculateInventoryReport(products);
		return {
			totalProducts: products.length,
			totalUnits: report.totalItems,
			totalCostVal: report.totalCostValue,
			totalRetailVal: report.totalSaleValue,
			expectedGrossProfit: report.expectedProfit,
			avgMarginPercent: report.inventoryMargin,
			lowStockCount: report.lowStock,
			outOfStockCount: report.outOfStock
		};
	}, [products]);
	const aiPredictions = import_react.useMemo(() => {
		const activeOrders = orders.filter((o) => o.status !== "refunded");
		const thirtyDaysAgoMs = Date.now() - 2592e6;
		const recent30dOrders = activeOrders.filter((o) => {
			const tMs = new Date(o.date).getTime();
			return !isNaN(tMs) && tMs >= thirtyDaysAgoMs;
		});
		const sold30dByProduct = /* @__PURE__ */ new Map();
		recent30dOrders.forEach((o) => {
			o.items.forEach((it) => {
				const netSoldQty = Math.max(0, (it.quantity || 0) - (it.returnedQty || 0));
				if (netSoldQty <= 0) return;
				sold30dByProduct.set(it.productId, (sold30dByProduct.get(it.productId) || 0) + netSoldQty);
			});
		});
		const categoryMap = new Map(categories.map((c) => [c.id, isAr ? c.name : c.nameEn || c.name]));
		return products.map((p) => {
			const soldLast30d = sold30dByProduct.get(p.id) || 0;
			const dailyVelocity = soldLast30d / 30;
			const safetyBuffer = Math.max(2, Math.round(p.lowStockThreshold * .5));
			const reorderPoint = Math.max(5, p.lowStockThreshold, Math.ceil(dailyVelocity * 5) + safetyBuffer);
			const isBelowFive = p.stock < 5;
			const needsReorder = isBelowFive || p.stock <= reorderPoint;
			const daysToZero = p.stock <= 0 ? 0 : dailyVelocity > 0 ? Math.floor(p.stock / dailyVelocity) : null;
			const estimatedZeroDate = daysToZero !== null ? new Date(Date.now() + daysToZero * 864e5).toISOString().slice(0, 10) : null;
			const isCriticalThreshold = p.stock <= 0 || isBelowFive || p.lowStockThreshold > 0 && p.stock <= p.lowStockThreshold * .2;
			const isBelowMin = isBelowFive || p.stock <= p.lowStockThreshold;
			const targetStock = Math.max(Math.ceil(dailyVelocity * poTargetDays), reorderPoint * 2, 10);
			const recommendedQty = Math.max(0, Math.ceil(targetStock - p.stock));
			const estimatedCost = Number((recommendedQty * p.costPrice).toFixed(2));
			const urgency = p.stock <= 0 || isBelowFive || isCriticalThreshold || daysToZero !== null && daysToZero <= 5 ? "critical" : needsReorder || isBelowMin || daysToZero !== null && daysToZero <= 14 ? "warning" : "healthy";
			const supplierInfo = resolveProductSupplier(p, categoryMap.get(p.categoryId) || "", supplierInvoices, isAr);
			return {
				product: p,
				totalSold: soldLast30d,
				soldLast30d,
				dailyVelocity,
				reorderPoint,
				isBelowFive,
				needsReorder,
				daysToZero,
				estimatedZeroDate,
				isCriticalThreshold,
				isBelowMin,
				recommendedQty,
				estimatedCost,
				urgency,
				supplierName: supplierInfo.supplierName,
				supplierPhone: supplierInfo.supplierPhone,
				supplierSource: supplierInfo.source
			};
		}).sort((a, b) => {
			if (a.needsReorder !== b.needsReorder) return a.needsReorder ? -1 : 1;
			const rank = {
				critical: 0,
				warning: 1,
				healthy: 2
			};
			if (rank[a.urgency] !== rank[b.urgency]) return rank[a.urgency] - rank[b.urgency];
			const aDays = a.daysToZero ?? 9999;
			const bDays = b.daysToZero ?? 9999;
			if (aDays !== bDays) return aDays - bDays;
			return b.dailyVelocity - a.dailyVelocity;
		});
	}, [
		products,
		categories,
		orders,
		supplierInvoices,
		poTargetDays,
		isAr
	]);
	const stagnantProductIds = import_react.useMemo(() => {
		const thirtyDaysAgo = Date.now() - 2592e6;
		const recentSoldIds = /* @__PURE__ */ new Set();
		orders.forEach((o) => {
			if (o.status === "refunded") return;
			const tMs = new Date(o.date).getTime();
			if (!isNaN(tMs) && tMs >= thirtyDaysAgo) o.items.forEach((it) => {
				if (Math.max(0, (it.quantity || 0) - (it.returnedQty || 0)) > 0) recentSoldIds.add(it.productId);
			});
		});
		const set = /* @__PURE__ */ new Set();
		products.forEach((p) => {
			if (p.stock > 0 && !recentSoldIds.has(p.id)) set.add(p.id);
		});
		return set;
	}, [products, orders]);
	import_react.useEffect(() => {
		setTablePage(1);
		setInfiniteLimit(40);
	}, [
		searchQuery,
		selectedCat,
		selectedUnit,
		onlyLowStock,
		onlyOutOfStock,
		onlyExpiring,
		onlyStagnant,
		sortField,
		sortOrder
	]);
	const handleSortClick = (field) => {
		if (sortField === field) setSortOrder((prev) => prev === "asc" ? "desc" : "asc");
		else {
			setSortField(field);
			setSortOrder(field === "name" || field === "stock" ? "asc" : "desc");
		}
	};
	const renderSortIndicator = (field) => {
		if (sortField !== field) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpDown, { className: "w-3 h-3 text-slate-400 dark:text-slate-500 opacity-40 group-hover:opacity-100 transition-opacity shrink-0" });
		return sortOrder === "asc" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUp, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDown, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" });
	};
	const filteredProducts = import_react.useMemo(() => {
		const query = deferredSearchQuery.trim().toLowerCase();
		const today = /* @__PURE__ */ new Date();
		today.setHours(0, 0, 0, 0);
		return products.filter((p) => {
			const matchesCat = selectedCat === "all" || p.categoryId === selectedCat;
			const matchesUnit = selectedUnit === "all" || p.unitType === selectedUnit;
			const matchesLow = !onlyLowStock || p.stock > 0 && (p.stock < 5 || p.lowStockThreshold > 0 && p.stock <= p.lowStockThreshold);
			const matchesOutOfStock = !onlyOutOfStock || p.stock <= 0;
			const matchesStagnant = !onlyStagnant || stagnantProductIds.has(p.id);
			let matchesExpiring = true;
			if (onlyExpiring) {
				if (!p.expiryDate) matchesExpiring = false;
				else {
					const exp = new Date(p.expiryDate);
					matchesExpiring = !isNaN(exp.getTime()) && exp.getTime() - today.getTime() <= 2592e6;
				}
			}
			if (!matchesCat || !matchesUnit || !matchesLow || !matchesOutOfStock || !matchesExpiring || !matchesStagnant) return false;
			if (!query) return true;
			return p.name.toLowerCase().includes(query) || p.nameEn.toLowerCase().includes(query) || p.sku.toLowerCase().includes(query) || p.barcode.toLowerCase().includes(query);
		}).sort((a, b) => {
			let comparison = 0;
			if (sortField === "stock") comparison = a.stock - b.stock;
			else if (sortField === "price") comparison = a.price - b.price;
			else if (sortField === "costPrice") comparison = a.costPrice - b.costPrice;
			else if (sortField === "margin") comparison = (a.price > 0 ? (a.price - a.costPrice) / a.price : 0) - (b.price > 0 ? (b.price - b.costPrice) / b.price : 0);
			else {
				const nameA = isAr ? a.name : a.nameEn;
				const nameB = isAr ? b.name : b.nameEn;
				comparison = nameA.localeCompare(nameB, isAr ? "ar" : "en", { sensitivity: "base" });
			}
			return sortOrder === "asc" ? comparison : -comparison;
		});
	}, [
		products,
		selectedCat,
		selectedUnit,
		onlyLowStock,
		onlyOutOfStock,
		onlyExpiring,
		onlyStagnant,
		stagnantProductIds,
		deferredSearchQuery,
		sortField,
		sortOrder,
		isAr
	]);
	const totalPages = Math.ceil(filteredProducts.length / pageSize) || 1;
	const paginatedProducts = import_react.useMemo(() => {
		if (listScrollMode === "infinite") return filteredProducts.slice(0, infiniteLimit);
		const start = (tablePage - 1) * pageSize;
		return filteredProducts.slice(start, start + pageSize);
	}, [
		filteredProducts,
		tablePage,
		pageSize,
		listScrollMode,
		infiniteLimit
	]);
	(0, import_react.useEffect)(() => {
		if (listScrollMode !== "infinite") return;
		const target = loadMoreSentinelRef.current;
		if (!target || infiniteLimit >= filteredProducts.length) return;
		if (typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) setInfiniteLimit((prev) => Math.min(filteredProducts.length, prev + 40));
		}, { rootMargin: "220px" });
		observer.observe(target);
		return () => observer.disconnect();
	}, [
		listScrollMode,
		infiniteLimit,
		filteredProducts.length
	]);
	const selectedProductsList = import_react.useMemo(() => {
		return products.filter((p) => selectedProductIds.has(p.id));
	}, [products, selectedProductIds]);
	const isAllPageSelected = paginatedProducts.length > 0 && paginatedProducts.every((p) => selectedProductIds.has(p.id));
	const toggleSelectProduct = (id) => {
		setSelectedProductIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};
	const toggleSelectPage = () => {
		setSelectedProductIds((prev) => {
			const next = new Set(prev);
			if (isAllPageSelected) paginatedProducts.forEach((p) => next.delete(p.id));
			else paginatedProducts.forEach((p) => next.add(p.id));
			return next;
		});
	};
	const selectAllFiltered = () => {
		setSelectedProductIds(new Set(filteredProducts.map((p) => p.id)));
	};
	const clearSelection = () => {
		setSelectedProductIds(/* @__PURE__ */ new Set());
	};
	const handleApplyAdjustment = (e) => {
		e.preventDefault();
		if (!selectedProductForAdjust) return;
		const delta = adjustType === "waste" ? -Math.abs(adjustQty) : Math.abs(adjustQty);
		const reasonText = adjustReason.trim() || (adjustType === "restock" ? "توريد كمية جديدة" : adjustType === "waste" ? "هدر وتالف" : "تعديل جرد يدوي");
		adjustStock(selectedProductForAdjust.id, delta, reasonText, adjustType);
		if (adjustType === "restock" && delta > 0 && adjustBatchExpiry.trim()) addProductBatch(selectedProductForAdjust.id, {
			quantity: delta,
			expiryDate: adjustBatchExpiry.trim(),
			costPrice: selectedProductForAdjust.costPrice
		}, { skipStockIncrement: true });
		setShowAdjustModal(false);
		setSelectedProductForAdjust(null);
		setAdjustReason("");
		setAdjustBatchExpiry("");
	};
	const exportCsv = () => {
		const headers = [
			"ID",
			"Name",
			"NameEn",
			"SKU",
			"Barcode",
			"Unit",
			"CostPrice",
			"Price",
			"Stock",
			"Threshold"
		];
		const rows = products.map((p) => [
			p.id,
			`"${p.name}"`,
			`"${p.nameEn}"`,
			p.sku,
			p.barcode,
			p.unitType,
			p.costPrice,
			p.price,
			p.stock,
			p.lowStockThreshold
		]);
		const csvContent = "﻿" + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
		saveOrShareFileToDevice({
			content: csvContent,
			filename: `kadi_pos_inventory_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`,
			mimeType: "text/csv;charset=utf-8",
			title: "Kadi POS Inventory CSV"
		});
	};
	const getUnitName = (u) => {
		switch (u) {
			case "kg": return t.unit_kg;
			case "gram": return t.unit_gram;
			case "liter": return t.unit_liter;
			case "box": return t.unit_box;
			default: return t.unit_piece;
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col h-full overflow-y-auto lg:overflow-hidden bg-slate-50 dark:bg-slate-950 p-2 sm:p-4",
		children: [
			productToast && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-emerald-600 text-white rounded-xl shadow-xl text-xs font-extrabold flex items-center gap-2 animate-in fade-in slide-in-from-top-2",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: productToast })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2 mb-2 sm:mb-3 shrink-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-base sm:text-xl font-black text-slate-900 dark:text-white leading-tight",
					children: isAr ? "إدارة المخزون والسلع والأصناف" : isFr ? "Inventaire, Produits & Catégories" : "Inventory, Products & Categories"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[11px] text-slate-500 dark:text-slate-400",
					children: isAr ? "إضافة السلع والأصناف ومراقبة الرصيد وحركات التوريد" : "Add items, organize categories, and track stock movements"
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5 shrink-0 w-full sm:w-auto",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setShowAddModal(true),
						className: "flex-1 sm:flex-none min-h-[38px] px-2.5 py-1.5 text-xs leading-tight font-extrabold rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackagePlus, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "+ إضافة سلعة" : t.add_product })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => {
							setSupplyOrderPreset(null);
							setShowSupplyOrderModal(true);
						},
						className: "flex-1 sm:flex-none min-h-[38px] px-2.5 py-1.5 text-xs leading-tight font-extrabold rounded-[10px] bg-blue-600 hover:bg-blue-700 text-white transition-colors flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "طلب توريد" : "Supply Order" })]
					})]
				})]
			}),
			lowStockProducts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mb-2 sm:mb-3 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 min-w-0 flex-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "p-1 rounded-lg bg-rose-600 text-white shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-black text-amber-950 dark:text-amber-200",
							children: isAr ? `تنبيه المخزون (${lowStockProducts.length} منتجات): ` : isFr ? `Alerte Stock (${lowStockProducts.length} produits): ` : `Stock Alert (${lowStockProducts.length} products): `
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-amber-800 dark:text-amber-300 font-medium",
							children: [lowStockProducts.slice(0, 4).map((p) => `${p.name} (${p.stock}/${p.lowStockThreshold})`).join(" · "), lowStockProducts.length > 4 && ` +${lowStockProducts.length - 4}`]
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							setActiveTab("catalog");
							setOnlyLowStock((prev) => !prev);
							setOnlyOutOfStock(false);
							setOnlyStagnant(false);
						},
						className: `px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors whitespace-nowrap ${onlyLowStock ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900" : "bg-amber-600 hover:bg-amber-700 text-white"}`,
						children: onlyLowStock ? isAr ? "عرض كل المنتجات" : isFr ? "Voir tout" : "Show All" : isAr ? "تصفية الناقصة" : isFr ? "Filtrer stock faible" : "Filter Low Stock"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setCurrentTab("alerts"),
						className: "px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[11px] font-bold hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors whitespace-nowrap",
						children: isAr ? "مركز التنبيهات" : isFr ? "Alertes" : "Alerts"
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-2.5 mb-2 sm:mb-3 shrink-0",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-indigo-50/75 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] sm:text-xs font-bold text-indigo-700 dark:text-indigo-300 leading-tight",
								children: isAr ? "قيمة المخزون (سعر التكلفة)" : "Stock Cost Value"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[15px] sm:text-xl font-black text-indigo-950 dark:text-white mt-0.5 sm:mt-1 tabular-nums leading-tight",
								children: [
									inventoryMetrics.totalCostVal.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-indigo-700/80 dark:text-indigo-300/80 mt-0.5 sm:mt-1 tabular-nums",
								children: [
									inventoryMetrics.totalProducts,
									" ",
									isAr ? "صنف" : "products",
									" · ",
									inventoryMetrics.totalUnits,
									" ",
									isAr ? "وحدة" : "units"
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-blue-50/75 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] sm:text-xs font-bold text-blue-700 dark:text-blue-300 leading-tight",
								children: isAr ? "القيمة البيعية للمخزون" : "Retail Stock Value"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[15px] sm:text-xl font-black text-blue-950 dark:text-white mt-0.5 sm:mt-1 tabular-nums leading-tight",
								children: [
									inventoryMetrics.totalRetailVal.toFixed(2),
									" ",
									currencySymbol
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-emerald-700 dark:text-emerald-400 font-bold mt-0.5 sm:mt-1",
								children: [
									"+",
									inventoryMetrics.expectedGrossProfit.toFixed(2),
									" ",
									currencySymbol,
									" ",
									t.profit
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 shadow-2xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-300 leading-tight",
								children: isAr ? "متوسط نسبة هامش الربح" : "Avg Profit Margin"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[15px] sm:text-xl font-black text-emerald-700 dark:text-emerald-400 mt-0.5 sm:mt-1 tabular-nums leading-tight",
								children: [inventoryMetrics.avgMarginPercent, "%"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5 sm:mt-1",
								children: isAr ? "هامش ربح المخزون المتوقع" : "Expected stock margin"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border shadow-2xs ${inventoryMetrics.outOfStockCount > 0 ? "bg-rose-50/80 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/70" : inventoryMetrics.lowStockCount > 0 ? "bg-amber-50/80 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70" : "bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/70"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `text-[11px] sm:text-xs font-bold leading-tight ${inventoryMetrics.outOfStockCount > 0 ? "text-rose-800 dark:text-rose-300" : inventoryMetrics.lowStockCount > 0 ? "text-amber-800 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`,
								children: isAr ? "تنبيهات انخفاض المخزون" : "Low Stock Alerts"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `text-[15px] sm:text-xl font-black mt-0.5 sm:mt-1 tabular-nums leading-tight ${inventoryMetrics.outOfStockCount > 0 ? "text-rose-600 dark:text-rose-400" : inventoryMetrics.lowStockCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`,
								children: inventoryMetrics.lowStockCount
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 sm:mt-1 flex items-center justify-between gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: inventoryMetrics.lowStockCount > 0 ? isAr ? "أصناف تحتاج إعادة طلب" : "Reorder needed" : inventoryMetrics.outOfStockCount > 0 ? isAr ? "يوجد سلع نافدة (0)" : "Out-of-stock items" : isAr ? "المخزون متوازن" : "Stock healthy" }), inventoryMetrics.outOfStockCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setActiveTab("catalog");
										setOnlyOutOfStock((prev) => !prev);
										setOnlyLowStock(false);
										setOnlyStagnant(false);
									},
									className: "px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black hover:bg-red-700 transition-colors",
									title: isAr ? "اضغط لعرض المنتجات النافدة (0)" : "Show out-of-stock (0)",
									children: isAr ? `${inventoryMetrics.outOfStockCount} نفذت (0)` : `${inventoryMetrics.outOfStockCount} out (0)`
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						onClick: () => setOnlyExpiring(!onlyExpiring),
						className: `col-span-2 md:col-span-1 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border transition-all cursor-pointer shadow-2xs ${onlyExpiring ? "bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 ring-2 ring-rose-400" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-rose-300"}`,
						title: isAr ? "انقر لتصفية المنتجات قريبة الصلاحية" : "Click to filter expiring products",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 leading-tight",
									children: isAr ? "تنبيهات تاريخ الصلاحية" : "Expiry Alerts"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-500" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[15px] sm:text-xl font-black text-rose-600 dark:text-rose-400 mt-0.5 sm:mt-1 tabular-nums leading-tight",
								children: expiringSoonProducts.length
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[11px] text-slate-400 mt-0.5 sm:mt-1",
								children: expiringSoonProducts.length > 0 ? isAr ? "أصناف قريبة أو منتهية الصلاحية" : "Expiring within 30 days" : isAr ? "جميع التواريخ صالحة" : "All dates healthy"
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 min-h-[480px] lg:min-h-0 flex flex-col bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-visible lg:overflow-hidden",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-2 sm:p-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "w-full sm:w-auto flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto max-w-full",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										onClick: () => setActiveTab("catalog"),
										className: `px-2.5 py-1.5 min-h-[34px] text-xs leading-tight font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${activeTab === "catalog" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.catalog_tab })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										onClick: () => setActiveTab("stocktake"),
										className: `px-2.5 py-1.5 min-h-[34px] text-xs leading-tight font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${activeTab === "stocktake" ? "bg-emerald-600 text-white shadow-2xs" : "text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جرد المخزون الحقيقي" : "Stocktake" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										onClick: () => setActiveTab("movements"),
										className: `px-2.5 py-1.5 min-h-[34px] text-xs leading-tight font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${activeTab === "movements" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"}`,
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-3.5 h-3.5" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.movements_tab }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-1.5 py-0.2 text-[10px] bg-emerald-600 text-white rounded-full",
												children: stockMovements.length
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										onClick: () => setActiveTab("ai_prediction"),
										className: `px-2.5 py-1.5 min-h-[34px] text-xs leading-tight font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${activeTab === "ai_prediction" ? "bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-2xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"}`,
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Brain, { className: "w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "التخطيط الذكي وقائمة الشراء" : "Smart Planning & PO" }),
											aiPredictions.filter((r) => r.needsReorder).length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-1.5 py-0.2 text-[10px] bg-rose-600 text-white rounded-full font-black font-mono tabular-nums",
												children: aiPredictions.filter((r) => r.needsReorder).length
											})
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowMobileTools((prev) => !prev),
								className: "sm:hidden w-full py-3 px-3 rounded-xl text-sm font-black bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center gap-2",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `⚙️ أدوات إضافية ${showMobileTools ? "▲" : "▼"}` : isFr ? `⚙️ Plus d'outils ${showMobileTools ? "▲" : "▼"}` : `⚙️ More Tools ${showMobileTools ? "▲" : "▼"}` })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `${showMobileTools ? "grid" : "hidden"} sm:flex w-full sm:w-auto grid-cols-2 gap-2 sm:flex-wrap sm:items-center sm:gap-1.5`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setCurrentTab("invoice_ocr"),
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-black rounded-[10px] bg-teal-600 hover:bg-teal-700 text-white transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-xs shrink-0 whitespace-nowrap",
										title: isAr ? "إدخال صورة الفاتورة من الهاتف أو الألبوم وقراءتها مباشرة" : "Upload or snap invoice photo from phone (OCR)",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "فاتورة من الهاتف (OCR)" : "Phone Invoice OCR"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-purchase-invoice-scanner")),
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-black rounded-[10px] bg-amber-400 hover:bg-amber-500 text-slate-950 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-xs shrink-0 whitespace-nowrap",
										title: isAr ? "صور فاتورة الشراء بالهاتف (رسمية ICE للأرشيف أو نوار للمخزون فقط)" : "Scan purchase invoice photo (Official ICE or Stock-Only)",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "تصوير فاتورة شراء" : "Scan Purchase Invoice"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => window.dispatchEvent(new CustomEvent("kadi:open-purchase-invoice-scanner", { detail: {
											defaultMode: "official_ice",
											manualEntry: true
										} })),
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-black rounded-[10px] bg-indigo-600 hover:bg-indigo-700 text-white transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-xs shrink-0 whitespace-nowrap",
										title: isAr ? "إدخال معلومات الفاتورة والمورد والسلع وتسجيلها يدوياً" : "Enter & save purchase invoice details manually",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "إدخال فاتورة وتسجيلها" : "Enter & Save Invoice"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										onClick: () => setShowAddModal(true),
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-bold rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-xs shrink-0 whitespace-nowrap",
										title: isAr ? "إضافة سلعة جديدة بالاسم والباركود والمخزون" : "Add new item",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackagePlus, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "+ إضافة سلعة" : t.add_product
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										onClick: () => setShowImportModal(true),
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-bold rounded-[10px] bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-400 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-2xs whitespace-nowrap",
										title: isAr ? "استيراد آلاف المنتجات من ملف إكسل أو CSV" : "Import products from Excel / CSV",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-3.5 h-3.5 text-emerald-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "استيراد إكسل / CSV" : "Import Excel / CSV"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											const filename = exportInventoryToExcel(products, categories, currencySymbol, language);
											setProductToast(isAr ? `📊 تم تصدير المخزون إكسل: ${filename}` : `📊 Exported Excel: ${filename}`);
											setTimeout(() => setProductToast(null), 3500);
										},
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-bold rounded-[10px] border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-2xs whitespace-nowrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "تصدير إكسل" : "Excel"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											const filename = exportInventoryToPdf({
												products,
												settings,
												currencySymbol,
												language
											});
											setProductToast(isAr ? `📄 تم تصدير جرد المخزون PDF: ${filename}` : `📄 Exported PDF: ${filename}`);
											setTimeout(() => setProductToast(null), 3500);
										},
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-bold rounded-[10px] border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-blue-700 dark:text-blue-300 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-2xs whitespace-nowrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "تصدير PDF" : "PDF"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											setLabelPrintInitialProducts(priceChangedQueueProducts.length > 0 ? priceChangedQueueProducts : void 0);
											setShowLabelPrintModal(true);
										},
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-bold rounded-[10px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-2xs whitespace-nowrap",
										title: isAr ? "طباعة ملصقات الأسعار والباركود للرفوف (A4 أو 80mm/58mm)" : "Print Shelf Price & Barcode Labels",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Barcode, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "truncate",
												children: isAr ? "ملصقات الباركود" : "Shelf Labels"
											}),
											priceChangedQueueProducts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 font-black text-[10px] tabular-nums",
												children: priceChangedQueueProducts.length
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShowCatalogGmailModal(true),
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-black rounded-[10px] border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-700 dark:text-rose-300 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-2xs whitespace-nowrap",
										title: isAr ? "تسجيل السلع وصورها وثمنها في ملف وإرساله إلى Gmail" : "Export catalog with images & prices to Gmail",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "ملف السلع والصور ➔ Gmail" : "Catalog + Photos ➔ Gmail"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										onClick: exportCsv,
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-bold rounded-[10px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-2xs whitespace-nowrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "تصدير CSV" : "Export CSV"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: supabaseSyncState.isSyncing,
										onClick: async () => {
											const res = await syncSupabaseNow();
											setProductToast(res.success ? `✅ ${res.message}` : `⚠️ ${res.error || res.message}`);
											setTimeout(() => setProductToast(null), 4500);
										},
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-black rounded-[10px] border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-2xs shrink-0 whitespace-nowrap disabled:opacity-60",
										title: supabaseSyncState.lastSyncedAt ? isAr ? `مزامنة فورية مع Supabase kadi_products (آخر مزامنة: ${new Date(supabaseSyncState.lastSyncedAt).toLocaleTimeString("ar-MA")})` : `Sync now with Supabase kadi_products (Last: ${new Date(supabaseSyncState.lastSyncedAt).toLocaleTimeString()})` : isAr ? "مزامنة فورية للسلع والصور مع Supabase" : "Sync products & photos with Supabase now",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 shrink-0 ${supabaseSyncState.isSyncing ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: supabaseSyncState.isSyncing ? isAr ? "جاري المزامنة..." : "Syncing..." : isAr ? "مزامنة الآن" : "Sync Now"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: async () => {
											await exportDatabaseJson();
											setProductToast(isAr ? "💾 تم تصدير النسخة الاحتياطية بنجاح" : "💾 Backup exported");
											setTimeout(() => setProductToast(null), 3200);
										},
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-black rounded-[10px] bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-2xs shrink-0 whitespace-nowrap",
										title: isAr ? "تصدير نسخة احتياطية كاملة لجميع السلع والبيانات" : "Export full JSON backup",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? "تصدير نسخة" : "Export Backup"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: `px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-black rounded-[10px] border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 transition-colors flex items-center justify-center sm:justify-start gap-1.5 shadow-2xs shrink-0 whitespace-nowrap cursor-pointer ${isRestoringInventoryBackup ? "opacity-60 pointer-events-none" : ""}`,
										title: isAr ? "استرجاع نسخة احتياطية كاملة (JSON أو HTML)" : "Restore backup file (JSON or HTML)",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-3.5 h-3.5 shrink-0" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "truncate",
												children: isRestoringInventoryBackup ? isAr ? "جاري الاسترجاع..." : "Restoring..." : isAr ? "استرجاع نسخة" : "Restore Backup"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "file",
												accept: ".json,.html,application/json,text/html,*/*",
												disabled: isRestoringInventoryBackup,
												onChange: async (e) => {
													const file = e.target.files?.[0];
													e.target.value = "";
													if (!file || isRestoringInventoryBackup) return;
													setIsRestoringInventoryBackup(true);
													try {
														const text = typeof file.text === "function" ? await file.text() : await new Promise((resolve, reject) => {
															const reader = new FileReader();
															reader.onload = (evt) => resolve(String(evt.target?.result || ""));
															reader.onerror = () => reject(reader.error || /* @__PURE__ */ new Error("Read failed"));
															reader.readAsText(file);
														});
														const res = await restoreCompleteBackupFile(text);
														if (res.success) {
															setProductToast(isAr ? `✅ تم استرجاع النسخة (${res.stats?.productsCount ?? 0} منتج)` : `✅ Backup restored (${res.stats?.productsCount ?? 0} products)`);
															syncSupabaseNow({ silent: true });
														} else setProductToast(`⚠️ ${res.error || (isAr ? "ملف النسخة غير صالح" : "Invalid backup file")}`);
													} catch {
														setProductToast(isAr ? "⚠️ تعذر قراءة ملف النسخة الاحتياطية" : "⚠️ Failed to read backup file");
													} finally {
														setIsRestoringInventoryBackup(false);
														setTimeout(() => setProductToast(null), 4500);
													}
												},
												className: "hidden"
											})
										]
									}),
									selectedProductIds.size > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										onClick: () => setShowBulkModal(true),
										className: "px-1.5 py-2.5 min-h-[40px] sm:px-2.5 sm:py-1.5 sm:min-h-[34px] text-xs leading-tight font-bold rounded-[10px] bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 transition-all flex items-center justify-center sm:justify-start gap-1.5 shadow-xs whitespace-nowrap",
										title: isAr ? `تعديل جماعي لـ ${selectedProductIds.size} منتج محدد` : `Bulk edit ${selectedProductIds.size} items`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: isAr ? `تعديل جماعي (${selectedProductIds.size})` : `Bulk Edit (${selectedProductIds.size})`
										})]
									})
								]
							})
						]
					}),
					activeTab === "stocktake" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StocktakePanel, {}),
					activeTab === "catalog" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex-1 flex flex-col overflow-visible lg:overflow-hidden",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "sticky top-0 z-20 sm:static sm:z-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-2 py-2 sm:px-2.5 sm:py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 sm:gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative flex-1 min-w-[160px]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "absolute right-3 rtl:right-3 rtl:left-auto left-3 rtl:right-auto top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: searchQuery,
											onChange: (e) => setSearchQuery(e.target.value),
											placeholder: t.search_placeholder,
											className: "w-full py-2 ps-9 pe-10 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setShowBarcodeScanner(true),
											className: "absolute end-2 top-1/2 -translate-y-1/2 p-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 transition-colors",
											title: isAr ? "البحث بالباركود عبر الكاميرا" : "Search by camera barcode",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "w-3.5 h-3.5" })
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowBarcodeScanner(true),
									className: "py-2 px-3 text-xs font-bold rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white border border-slate-700/60 transition-colors flex items-center gap-1.5 shrink-0",
									title: isAr ? "فتح الماسح الضوئي بالكاميرا للبحث في المخزون" : "Scan Barcode with Camera",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScanLine, { className: "w-3.5 h-3.5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ماسح الكاميرا" : "Camera Scan" })]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-2 sm:px-2.5 sm:py-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5 sm:gap-2 bg-slate-50/50 dark:bg-slate-900/50",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: isPurgingDemoProducts,
										onClick: async () => {
											if (isPurgingDemoProducts) return;
											setIsPurgingDemoProducts(true);
											try {
												const res = await purgeDemoProducts();
												if (res.removedCount > 0) setProductToast(isAr ? `✅ تم مسح ${res.removedCount} منتج تجريبي نهائياً ولن يعود (تم الاحتفاظ بـ ${res.remainingCount} منتج حقيقي)` : `✅ Permanently deleted ${res.removedCount} demo product(s); kept ${res.remainingCount} real product(s)`);
												else setProductToast(isAr ? `✅ لا توجد أي منتجات تجريبية — جميع منتجاتك (${res.remainingCount}) محفوظة` : `✅ No demo products found — all ${res.remainingCount} real product(s) preserved`);
											} finally {
												setIsPurgingDemoProducts(false);
												setTimeout(() => setProductToast(null), 5e3);
											}
										},
										className: "px-3 py-1.5 min-h-[34px] text-xs leading-tight font-black rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 transition-colors flex items-center gap-1.5 shadow-2xs shrink-0 whitespace-nowrap disabled:opacity-60",
										title: isAr ? "مسح نهائي لكل المنتجات التجريبية والوهمية (مثل prod-17948...) دون المساس بمنتجاتك الحقيقية" : "Permanently delete all demo/auto-generated products without touching real products",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isPurgingDemoProducts ? isAr ? "جاري المسح..." : "Clearing..." : isAr ? "مسح كل المنتجات التجريبية" : "Clear All Demo Products" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: selectedCat,
										onChange: (e) => setSelectedCat(e.target.value),
										className: "py-2 px-3 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "all",
											children: t.all_categories
										}), categories.filter((c) => c.id !== "cat-all").map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: c.id,
											children: isAr ? c.name : c.nameEn
										}, c.id))]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: selectedUnit,
										onChange: (e) => setSelectedUnit(e.target.value),
										className: "py-2 px-3 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "all",
												children: isAr ? "جميع الوحدات" : "All Units"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "piece",
												children: t.unit_piece
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "kg",
												children: t.unit_kg
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "gram",
												children: t.unit_gram
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "liter",
												children: t.unit_liter
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "box",
												children: t.unit_box
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											const next = !onlyLowStock;
											setOnlyLowStock(next);
											if (next) setOnlyOutOfStock(false);
										},
										className: `py-2 px-3 text-xs font-bold rounded-xl border transition-colors flex items-center gap-1.5 ${onlyLowStock ? "bg-amber-500 border-amber-500 text-white" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "المخزون المنخفض فقط" : "Low stock only" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											const next = !onlyOutOfStock;
											setOnlyOutOfStock(next);
											if (next) {
												setOnlyLowStock(false);
												setOnlyStagnant(false);
											}
										},
										className: `py-2 px-3 text-xs font-bold rounded-xl border transition-colors flex items-center gap-1.5 ${onlyOutOfStock ? "bg-red-600 border-red-600 text-white shadow-2xs" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-red-300"}`,
										title: isAr ? "عرض المنتجات التي نفذت تماماً (الكمية = 0) لتسهيل إعادة الطلب" : "Show completely out-of-stock products (Quantity = 0) for restocking",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageX, { className: "w-3.5 h-3.5" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نفذت تماماً (0)" : isFr ? "Rupture totale (0)" : "Out of stock (0)" }),
											inventoryMetrics.outOfStockCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `px-1.5 py-0.2 rounded-full text-[10px] font-black tabular-nums ${onlyOutOfStock ? "bg-white text-red-600" : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"}`,
												children: inventoryMetrics.outOfStockCount
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setOnlyExpiring(!onlyExpiring),
										className: `py-2 px-3 text-xs font-bold rounded-xl border transition-colors flex items-center gap-1.5 ${onlyExpiring ? "bg-rose-500 border-rose-500 text-white shadow-2xs" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "قريبة الصلاحية" : "Expiring soon" }),
											expiringSoonProducts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `px-1.5 py-0.2 rounded-full text-[10px] font-black ${onlyExpiring ? "bg-white text-rose-600" : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"}`,
												children: expiringSoonProducts.length
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											const next = !onlyStagnant;
											setOnlyStagnant(next);
											if (next) setOnlyOutOfStock(false);
										},
										className: `py-2 px-3 text-xs font-bold rounded-xl border transition-colors flex items-center gap-1.5 ${onlyStagnant ? "bg-violet-600 border-violet-600 text-white shadow-2xs" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"}`,
										title: isAr ? "السلع المتوفرة في المخزون ولم تُبع منذ 30 يوماً" : "Products in stock with 0 sales in last 30 days",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سلع راكدة +30 يوم" : "Stagnant +30d" }),
											stagnantProductIds.size > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `px-1.5 py-0.2 rounded-full text-[10px] font-black ${onlyStagnant ? "bg-white text-violet-700" : "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"}`,
												children: stagnantProductIds.size
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs shadow-2xs",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpDown, { className: "w-3.5 h-3.5 text-emerald-600 shrink-0" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-slate-500 dark:text-slate-400 font-semibold shrink-0 hidden sm:inline",
												children: isAr ? "الترتيب:" : "Sort:"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
												value: `${sortField}_${sortOrder}`,
												onChange: (e) => {
													const [field, order] = e.target.value.split("_");
													setSortField(field);
													setSortOrder(order);
												},
												className: "bg-transparent text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "stock_asc",
														children: isAr ? "المخزون: من الأقل للأعلى (نواقص)" : "Stock: Low to High"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "stock_desc",
														children: isAr ? "المخزون: من الأعلى للأقل (فائض)" : "Stock: High to Low"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "name_asc",
														children: isAr ? "الاسم: أ - ي (أبجدي)" : "Name: A to Z"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "name_desc",
														children: isAr ? "الاسم: ي - أ (تنازلي)" : "Name: Z to A"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "price_asc",
														children: isAr ? "سعر البيع: من الأقل للأعلى" : "Price: Low to High"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "price_desc",
														children: isAr ? "سعر البيع: من الأعلى للأقل" : "Price: High to Low"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "costPrice_desc",
														children: isAr ? "سعر التكلفة: الأعلى تكلفة" : "Cost: High to Low"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "margin_desc",
														children: isAr ? "هامش الربح: الأعلى ربحية" : "Margin: High to Low"
													})
												]
											})
										]
									})
								]
							}),
							priceChangedQueueProducts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mx-3 sm:mx-4 mt-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Barcode, { className: "w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-bold text-amber-900 dark:text-amber-200 truncate",
										children: isAr ? `تغيّر ثمن ${priceChangedQueueProducts.length} سلعة وتنتظر تحديث ملصق الرف` : `${priceChangedQueueProducts.length} products changed price & need shelf labels`
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => {
											setLabelPrintInitialProducts(priceChangedQueueProducts);
											setShowLabelPrintModal(true);
										},
										className: "px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-[11px] transition-colors whitespace-nowrap",
										children: isAr ? "طباعة الملصقات المحدّثة" : "Print Updated Labels"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => clearPriceLabelQueue(),
										className: "px-2 py-1 rounded-lg text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-200/50 dark:hover:bg-amber-900/50 transition-colors",
										children: isAr ? "مسح" : "Clear"
									})]
								})]
							}),
							selectedProductIds.size > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mx-4 my-2.5 p-3 bg-slate-900 text-white dark:bg-slate-800 rounded-2xl shadow-xl flex flex-wrap items-center justify-between gap-3 border border-slate-700/80 animate-in fade-in slide-in-from-top-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs",
										children: selectedProductIds.size
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-bold block",
										children: isAr ? `تم تحديد ${selectedProductIds.size} منتج للعمليات الجماعية` : `${selectedProductIds.size} products selected for bulk actions`
									}), selectedProductIds.size < filteredProducts.length && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: selectAllFiltered,
										className: "text-[11px] font-semibold text-emerald-400 hover:underline",
										children: isAr ? `تحديد كافة نتائج التصفية (${filteredProducts.length} منتج)` : `Select all filtered (${filteredProducts.length} items)`
									})] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: clearSelection,
											className: "px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white transition-colors",
											children: isAr ? "إلغاء التحديد" : "Deselect All"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setLabelPrintInitialProducts(selectedProductsList);
												setShowLabelPrintModal(true);
											},
											className: "px-3.5 py-1.5 text-xs font-bold rounded-xl bg-slate-700 hover:bg-slate-600 text-white transition-colors shadow-sm flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Barcode, { className: "w-3.5 h-3.5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `طباعة ملصقات (${selectedProductIds.size})` : `Print Labels (${selectedProductIds.size})` })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setShowBulkModal(true),
											className: "px-4 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-sm flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تعديل جماعي للأسعار والمخزون" : "Bulk Edit Prices & Stock" })]
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex-1 overflow-visible lg:overflow-y-auto",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "sm:hidden p-2 bg-slate-50/70 dark:bg-slate-950/40",
										children: [paginatedProducts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between px-2.5 py-1.5 mb-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "flex items-center gap-2 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "checkbox",
													checked: isAllPageSelected,
													onChange: toggleSelectPage,
													className: "w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 cursor-pointer"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحديد كل الصفحة" : "Select all on page" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[11px] text-slate-400",
												children: paginatedProducts.length
											})]
										}), paginatedProducts.map((p) => {
											const unitProfit = p.price - p.costPrice;
											const marginPercent = p.price > 0 ? (unitProfit / p.price * 100).toFixed(1) : "0";
											const isBelowFive = p.stock > 0 && p.stock < 5;
											const isLow = p.stock > 0 && (isBelowFive || p.stock <= p.lowStockThreshold);
											const isOut = p.stock <= 0;
											const isSelected = selectedProductIds.has(p.id);
											const isHighlighted = highlightedProductId === p.id;
											const marginNum = Number(marginPercent);
											const profitColor = unitProfit < 0 ? "text-rose-600 dark:text-rose-400" : marginNum < 15 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400";
											let expiryText = null;
											let expiryClass = "text-slate-500 dark:text-slate-400";
											if (p.expiryDate) {
												const exp = new Date(p.expiryDate);
												if (!isNaN(exp.getTime())) {
													const todayTime = (/* @__PURE__ */ new Date()).setHours(0, 0, 0, 0);
													const expTime = exp.setHours(0, 0, 0, 0);
													const diffDays = Math.round((expTime - todayTime) / 864e5);
													if (diffDays < 0) {
														expiryText = isAr ? "منتهي الصلاحية" : "Expired";
														expiryClass = "text-rose-600 dark:text-rose-400 font-black";
													} else if (diffDays <= 30) {
														expiryText = isAr ? `ينتهي خلال ${diffDays} يوم` : `${diffDays}d left`;
														expiryClass = "text-amber-600 dark:text-amber-400 font-black";
													} else expiryText = p.expiryDate;
												}
											}
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: `mb-2 rounded-xl p-2.5 border shadow-xs space-y-2 transition-colors ${isHighlighted ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-500" : isSelected ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"}`,
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-start justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-2.5 min-w-0",
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																	type: "checkbox",
																	checked: isSelected,
																	onChange: () => toggleSelectProduct(p.id),
																	className: "w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 shrink-0"
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																	className: "w-9 h-9 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0",
																	children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProductImageThumb, {
																		src: p.image,
																		productId: p.id,
																		alt: p.name,
																		color: p.color || "#059669",
																		fallbackText: p.name.slice(0, 2),
																		className: "w-full h-full object-cover",
																		fallbackClassName: "w-full h-full flex items-center justify-center text-white font-bold text-xs",
																		lazy: true
																	})
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																	onClick: () => setEditingProduct(p),
																	className: "min-w-0 cursor-pointer",
																	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																		className: "font-black text-sm text-slate-900 dark:text-white truncate",
																		children: isAr ? p.name : p.nameEn
																	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "text-[10px] text-slate-400 font-mono truncate",
																		children: [
																			p.sku,
																			" ",
																			p.barcode ? `· ${p.barcode}` : ""
																		]
																	})]
																})
															]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: `px-2 py-0.5 text-[11px] font-black rounded-lg tabular-nums shrink-0 ${isOut ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400" : isLow ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"}`,
															children: [
																p.stock,
																" ",
																getUnitName(p.unitType)
															]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "space-y-1 text-xs",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center justify-between gap-2",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-bold text-slate-500 dark:text-slate-400",
																	children: t.unit_type
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-semibold text-slate-800 dark:text-slate-200",
																	children: getUnitName(p.unitType)
																})]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center justify-between gap-2",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-bold text-slate-500 dark:text-slate-400",
																	children: t.cost
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: "font-mono tabular-nums text-slate-600 dark:text-slate-300",
																	children: [
																		p.costPrice.toFixed(2),
																		" ",
																		currencySymbol
																	]
																})]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center justify-between gap-2",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-bold text-slate-500 dark:text-slate-400",
																	children: t.price
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: "font-mono font-black tabular-nums text-slate-900 dark:text-white",
																	children: [
																		p.price.toFixed(2),
																		" ",
																		currencySymbol
																	]
																})]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center justify-between gap-2",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-bold text-slate-500 dark:text-slate-400",
																	children: t.profit_margin
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: `font-extrabold tabular-nums ${profitColor}`,
																	children: [
																		unitProfit >= 0 ? "+" : "",
																		marginPercent,
																		"% (",
																		unitProfit >= 0 ? "+" : "",
																		unitProfit.toFixed(2),
																		" ",
																		currencySymbol,
																		")"
																	]
																})]
															}),
															expiryText && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center justify-between gap-2",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "font-bold text-slate-500 dark:text-slate-400",
																	children: isAr ? "تاريخ الصلاحية" : "Expiry Date"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: `font-mono text-[11px] ${expiryClass}`,
																	children: expiryText
																})]
															})
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex flex-wrap items-center gap-1",
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => {
																		adjustStock(p.id, 10, isAr ? "توريد سريع (+10)" : "Quick restock (+10)", "restock");
																		setProductToast(isAr ? `✅ تزادت +10 لـ "${p.name}"` : `✅ Added +10 to "${p.name}"`);
																		setTimeout(() => setProductToast(null), 2200);
																	},
																	className: "px-2 py-1 text-[11px] font-black rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300",
																	children: "+10"
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => {
																		adjustStock(p.id, 50, isAr ? "توريد سريع (+50)" : "Quick restock (+50)", "restock");
																		setProductToast(isAr ? `✅ تزادت +50 لـ "${p.name}"` : `✅ Added +50 to "${p.name}"`);
																		setTimeout(() => setProductToast(null), 2200);
																	},
																	className: "px-2 py-1 text-[11px] font-black rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300",
																	children: "+50"
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => {
																		setSelectedProductForAdjust(p);
																		setShowAdjustModal(true);
																	},
																	className: "px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400",
																	children: isAr ? "تعديل / توريد" : "Adjust"
																}),
																p.unitType === "box" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => {
																		setUnpackModalProduct(p);
																		setUnpackBoxesCount("1");
																		setUnpackChildId(p.boxChildProductId || "");
																		setUnpackUnitsPerBox(String(p.unitsPerBox || 24));
																	},
																	className: "px-2 py-1 text-[11px] font-black rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300",
																	children: isAr ? "فك كرتون" : "Unpack"
																})
															]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-1",
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => setEditingProduct(p),
																	className: "p-1.5 text-slate-600 hover:text-emerald-600 dark:text-slate-300 rounded-lg",
																	title: isAr ? "تعديل" : "Edit",
																	children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" })
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => {
																		setLabelPrintInitialProducts([p]);
																		setShowLabelPrintModal(true);
																	},
																	className: "p-1.5 text-slate-600 hover:text-indigo-600 dark:text-slate-300 rounded-lg",
																	title: isAr ? "ملصق" : "Label",
																	children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Barcode, { className: "w-3.5 h-3.5" })
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																	type: "button",
																	onClick: () => deleteProduct(p.id),
																	className: "p-1.5 text-slate-400 hover:text-rose-600 rounded-lg",
																	title: isAr ? "حذف" : "Delete",
																	children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
																})
															]
														})]
													})
												]
											}, p.id);
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "hidden sm:block overflow-x-auto",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
											className: "w-full min-w-[820px] text-left rtl:text-right border-collapse text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
												className: "sticky top-0 bg-slate-100 dark:bg-slate-800/80 backdrop-blur-xs text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-700 whitespace-nowrap",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
														className: "py-3 px-3 w-10 text-center",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "checkbox",
															checked: isAllPageSelected,
															onChange: toggleSelectPage,
															className: "w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 cursor-pointer",
															title: isAr ? "تحديد كل الصفحة" : "Select all on page"
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
														onClick: () => handleSortClick("name"),
														className: "py-3 px-4 cursor-pointer select-none group hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors",
														title: isAr ? "انقر للترتيب حسب اسم المنتج" : "Click to sort by product name",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.product_name }), renderSortIndicator("name")]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
														className: "py-3 px-3",
														children: t.unit_type
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
														onClick: () => handleSortClick("costPrice"),
														className: "py-3 px-3 font-mono cursor-pointer select-none group hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors",
														title: isAr ? "انقر للترتيب حسب سعر التكلفة" : "Click to sort by cost price",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.cost }), renderSortIndicator("costPrice")]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
														onClick: () => handleSortClick("price"),
														className: "py-3 px-3 font-mono cursor-pointer select-none group hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors",
														title: isAr ? "انقر للترتيب حسب سعر البيع" : "Click to sort by price",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.price }), renderSortIndicator("price")]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
														onClick: () => handleSortClick("margin"),
														className: "py-3 px-3 cursor-pointer select-none group hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors",
														title: isAr ? "انقر للترتيب حسب هامش الربح" : "Click to sort by profit margin",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.profit_margin }), renderSortIndicator("margin")]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
														onClick: () => handleSortClick("stock"),
														className: "py-3 px-3 cursor-pointer select-none group hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors",
														title: isAr ? "انقر للترتيب حسب مستوى المخزون (نواقص وفائض)" : "Click to sort by stock level",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.stock_qty }), renderSortIndicator("stock")]
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
														className: "py-3 px-3",
														children: isAr ? "تاريخ الصلاحية" : "Expiry Date"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
														className: "py-3 px-4 text-center",
														children: t.actions
													})
												] })
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
												className: "divide-y divide-slate-100 dark:divide-slate-800 text-slate-900 dark:text-slate-100 whitespace-nowrap",
												children: paginatedProducts.map((p) => {
													const unitProfit = p.price - p.costPrice;
													const marginPercent = p.price > 0 ? (unitProfit / p.price * 100).toFixed(1) : "0";
													const isBelowFive = p.stock > 0 && p.stock < 5;
													const isLow = p.stock > 0 && (isBelowFive || p.stock <= p.lowStockThreshold);
													const isOut = p.stock <= 0;
													const isSelected = selectedProductIds.has(p.id);
													let expiryBadge = null;
													if (p.expiryDate) {
														const exp = new Date(p.expiryDate);
														if (!isNaN(exp.getTime())) {
															const todayTime = (/* @__PURE__ */ new Date()).setHours(0, 0, 0, 0);
															const expTime = exp.setHours(0, 0, 0, 0);
															const diffDays = Math.round((expTime - todayTime) / 864e5);
															if (diffDays < 0) expiryBadge = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300 dark:border-rose-800",
																title: p.expiryDate,
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3 h-3 text-rose-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "منتهي الصلاحية" : "Expired" })]
															});
															else if (diffDays <= 30) expiryBadge = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800",
																title: p.expiryDate,
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3 h-3 text-amber-600 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `ينتهي خلال ${diffDays} يوم` : `${diffDays}d left` })]
															});
															else expiryBadge = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "text-[11px] font-mono text-slate-500 dark:text-slate-400",
																children: p.expiryDate
															});
														}
													}
													const isHighlighted = highlightedProductId === p.id;
													return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
														className: `transition-colors ${isHighlighted ? "bg-emerald-100/90 dark:bg-emerald-950/70 ring-2 ring-inset ring-emerald-500" : isSelected ? "bg-emerald-50/70 dark:bg-emerald-950/40" : "hover:bg-slate-50 dark:hover:bg-slate-800/50"}`,
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																className: "py-3 px-3 text-center",
																onClick: (e) => e.stopPropagation(),
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																	type: "checkbox",
																	checked: isSelected,
																	onChange: () => toggleSelectProduct(p.id),
																	className: "w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 cursor-pointer"
																})
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																className: "py-3 px-4",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																	onClick: () => setEditingProduct(p),
																	className: "flex items-center gap-3 cursor-pointer group/item",
																	title: isAr ? "انقر لتعديل بيانات المنتج" : "Click to edit product",
																	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																		className: "w-10 h-10 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 group-hover/item:border-emerald-500 transition-colors",
																		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProductImageThumb, {
																			src: p.image,
																			productId: p.id,
																			alt: p.name,
																			color: p.color || "#059669",
																			fallbackText: p.name.slice(0, 2),
																			className: "w-full h-full object-cover",
																			fallbackClassName: "w-full h-full flex items-center justify-center text-white font-bold text-xs",
																			lazy: true
																		})
																	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "font-bold text-slate-900 dark:text-white group-hover/item:text-emerald-600 dark:group-hover/item:text-emerald-400 transition-colors flex flex-wrap items-center gap-1.5",
																		children: [
																			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? p.name : p.nameEn }),
																			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3 h-3 text-slate-400 opacity-0 group-hover/item:opacity-100 transition-opacity" }),
																			stagnantProductIds.has(p.id) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																				className: "px-1.5 py-0.2 rounded-md text-[10px] font-black bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300 border border-violet-200 dark:border-violet-800",
																				children: isAr ? "راكد +30 يوم" : "Stagnant +30d"
																			})
																		]
																	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "text-[10px] text-slate-400 font-mono",
																		children: [
																			"SKU: ",
																			p.sku,
																			" · ",
																			p.barcode
																		]
																	})] })]
																})
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																className: "py-3 px-3",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300",
																	children: getUnitName(p.unitType)
																})
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																className: "py-3 px-3 font-mono font-semibold tabular-nums text-slate-500 dark:text-slate-400",
																children: [
																	p.costPrice.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																className: "py-3 px-3 font-mono font-extrabold tabular-nums text-slate-900 dark:text-white",
																children: [
																	p.price.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																className: "py-3 px-3",
																children: (() => {
																	const marginNum = Number(marginPercent);
																	const profitColor = unitProfit < 0 ? "text-rose-600 dark:text-rose-400" : marginNum < 15 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400";
																	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																		className: `font-extrabold tabular-nums ${profitColor}`,
																		children: [
																			unitProfit >= 0 ? "+" : "",
																			marginPercent,
																			"%"
																		]
																	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: `text-[10px] font-semibold tabular-nums ${profitColor}`,
																		children: [
																			unitProfit >= 0 ? "+" : "",
																			unitProfit.toFixed(2),
																			" ",
																			currencySymbol
																		]
																	})] });
																})()
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																className: "py-3 px-3",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																	className: "flex flex-wrap items-center gap-1.5",
																	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																		className: `px-2.5 py-1 text-xs font-bold rounded-lg tabular-nums ${isOut ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400" : isLow ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"}`,
																		children: [
																			p.stock,
																			" ",
																			getUnitName(p.unitType)
																		]
																	}), p.stock < 5 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																		className: "px-1.5 py-0.5 rounded-md text-[10px] font-black bg-rose-600 text-white",
																		children: isAr ? "قل من 5!" : "< 5!"
																	})]
																})
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																className: "py-3 px-3",
																children: expiryBadge || /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "text-slate-300 dark:text-slate-600",
																	children: "-"
																})
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																className: "py-3 px-4 text-center",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																	className: "flex items-center justify-center gap-1.5",
																	children: [
																		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																			type: "button",
																			onClick: () => setEditingProduct(p),
																			className: "p-1.5 text-slate-600 hover:text-emerald-600 dark:text-slate-300 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 rounded-lg transition-colors",
																			title: isAr ? "تعديل بيانات المنتج (الاسم، السعر، الفئة، الصورة، الباركود)" : "Edit Product",
																			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" })
																		}),
																		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																			type: "button",
																			onClick: () => {
																				setLabelPrintInitialProducts([p]);
																				setShowLabelPrintModal(true);
																			},
																			className: "p-1.5 text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition-colors",
																			title: isAr ? "طباعة ملصق الثمن والباركود" : "Print Shelf Label",
																			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Barcode, { className: "w-3.5 h-3.5" })
																		}),
																		p.unitType === "box" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																			type: "button",
																			onClick: () => {
																				setUnpackModalProduct(p);
																				setUnpackBoxesCount("1");
																				setUnpackChildId(p.boxChildProductId || "");
																				setUnpackUnitsPerBox(String(p.unitsPerBox || 24));
																			},
																			className: "px-2 py-1 text-[11px] font-black rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 hover:bg-amber-100 border border-amber-200 dark:border-amber-800/70 transition-colors inline-flex items-center gap-1 whitespace-nowrap",
																			title: isAr ? "فك الكرتون / الصندوق وتحويله إلى وحدات بيع" : "Unpack Box to Pieces",
																			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageOpen, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "فك كرتون" : "Unpack" })]
																		}),
																		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																			type: "button",
																			onClick: () => {
																				adjustStock(p.id, 10, isAr ? "توريد سريع (+10)" : "Quick restock (+10)", "restock");
																				setProductToast(isAr ? `✅ تزادت +10 لـ "${p.name}"` : `✅ Added +10 to "${p.name}"`);
																				setTimeout(() => setProductToast(null), 2200);
																			},
																			className: "px-2 py-1 text-[11px] font-black rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 hover:bg-sky-100 transition-colors",
																			title: isAr ? "زيادة سريعة +10 للمخزون" : "Quick +10 stock",
																			children: "+10"
																		}),
																		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																			type: "button",
																			onClick: () => {
																				adjustStock(p.id, 50, isAr ? "توريد سريع (+50)" : "Quick restock (+50)", "restock");
																				setProductToast(isAr ? `✅ تزادت +50 لـ "${p.name}"` : `✅ Added +50 to "${p.name}"`);
																				setTimeout(() => setProductToast(null), 2200);
																			},
																			className: "px-2 py-1 text-[11px] font-black rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition-colors",
																			title: isAr ? "زيادة سريعة +50 للمخزون" : "Quick +50 stock",
																			children: "+50"
																		}),
																		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																			type: "button",
																			onClick: () => {
																				setSelectedProductForAdjust(p);
																				setShowAdjustModal(true);
																			},
																			className: "px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 transition-colors",
																			title: t.adjust_stock,
																			children: isAr ? "تعديل / توريد" : "Adjust"
																		}),
																		stagnantProductIds.has(p.id) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																			type: "button",
																			onClick: () => setCurrentTab("remote_sales"),
																			className: "px-2 py-1 text-[11px] font-bold rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 hover:bg-violet-100 transition-colors inline-flex items-center gap-1",
																			title: isAr ? "ترويج المنتج الراكد في صحيفة العروض والبيع عن بعد" : "Promote in Remote Sales Flyer",
																			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "ترويج" : "Promote" })]
																		}),
																		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																			type: "button",
																			onClick: () => deleteProduct(p.id),
																			className: "p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors",
																			title: isAr ? "حذف" : "Delete",
																			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
																		})
																	]
																})
															})
														]
													}, p.id);
												})
											})]
										})
									}),
									listScrollMode === "infinite" && infiniteLimit < filteredProducts.length && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										ref: loadMoreSentinelRef,
										className: "py-3 text-center text-[11px] font-bold text-slate-400",
										children: isAr ? "جاري تحميل المزيد أثناء التمرير..." : "Loading more as you scroll..."
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: listScrollMode === "infinite" ? isAr ? `يُعرض ${paginatedProducts.length} من إجمالي ${filteredProducts.length} منتج` : `Showing ${paginatedProducts.length} of ${filteredProducts.length} items` : isAr ? `يُعرض ${(tablePage - 1) * pageSize + 1} - ${Math.min(tablePage * pageSize, filteredProducts.length)} من إجمالي ${filteredProducts.length} منتج` : `Showing ${(tablePage - 1) * pageSize + 1} - ${Math.min(tablePage * pageSize, filteredProducts.length)} of ${filteredProducts.length} items` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => {
											const next = listScrollMode === "infinite" ? "paged" : "infinite";
											setListScrollMode(next);
											try {
												localStorage.setItem("kadi_pos_inv_scroll_mode", next);
											} catch {}
										},
										className: "px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-black text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-700",
										children: listScrollMode === "infinite" ? isAr ? "وضع: تمرير مستمر ∞" : "Mode: Smooth Scroll ∞" : isAr ? "وضع: صفحات (50)" : "Mode: Pages (50)"
									})]
								}), listScrollMode === "infinite" ? infiniteLimit < filteredProducts.length && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setInfiniteLimit((prev) => Math.min(filteredProducts.length, prev + 60)),
										className: "px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold",
										children: isAr ? "+60 سلعة أخرى" : "+60 More"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setInfiniteLimit(filteredProducts.length),
										className: "px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold",
										children: isAr ? "عرض الكل" : "Show All"
									})]
								}) : totalPages > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setTablePage((p) => Math.max(1, p - 1)),
											disabled: tablePage === 1,
											className: "px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-100 text-slate-700 dark:text-slate-300 font-bold",
											children: isAr ? "← السابق" : "← Prev"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "px-2 font-mono tabular-nums text-slate-700 dark:text-slate-300",
											children: [
												tablePage,
												" / ",
												totalPages
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setTablePage((p) => Math.min(totalPages, p + 1)),
											disabled: tablePage === totalPages,
											className: "px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-100 text-slate-700 dark:text-slate-300 font-bold",
											children: isAr ? "التالي →" : "Next →"
										})
									]
								})]
							})
						]
					}),
					activeTab === "movements" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex-1 overflow-y-auto",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "sm:hidden p-3 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/40",
							children: stockMovements.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-400",
								children: isAr ? "لا توجد حركات مخزون مسجلة بعد" : "No stock movements recorded yet"
							}) : stockMovements.map((mov) => {
								const isPositive = mov.quantityChange > 0;
								const typeLabel = mov.type === "sale" ? t.movement_sale : mov.type === "restock" ? t.movement_restock : mov.type === "waste" ? t.movement_waste : t.movement_audit;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 shadow-xs space-y-1.5 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold text-slate-500 dark:text-slate-400",
												children: t.date_time
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums",
												children: [
													new Date(mov.date).toLocaleDateString(),
													" ",
													new Date(mov.date).toLocaleTimeString([], {
														hour: "2-digit",
														minute: "2-digit"
													})
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold text-slate-500 dark:text-slate-400",
												children: t.product_name
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-black text-slate-900 dark:text-white text-end",
												children: mov.productName
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold text-slate-500 dark:text-slate-400",
												children: t.movement_type
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `px-2 py-0.5 rounded-md text-[11px] font-bold ${mov.type === "sale" ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400" : mov.type === "restock" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400" : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"}`,
												children: typeLabel
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold text-slate-500 dark:text-slate-400",
												children: t.quantity_changed
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: `font-mono font-black tabular-nums ${isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
												children: [
													isPositive ? `+${mov.quantityChange}` : mov.quantityChange,
													" ",
													getUnitName(mov.unit)
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold text-slate-500 dark:text-slate-400",
												children: t.new_balance
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-bold tabular-nums text-slate-700 dark:text-slate-300",
												children: [
													mov.newStock,
													" ",
													getUnitName(mov.unit)
												]
											})]
										}),
										mov.reason && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-bold text-slate-500 dark:text-slate-400 shrink-0",
												children: t.reason
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] text-slate-500 dark:text-slate-400 text-end",
												children: mov.reason
											})]
										})
									]
								}, mov.id);
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "hidden sm:block overflow-x-auto",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
								className: "w-full min-w-[650px] text-left rtl:text-right border-collapse text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
									className: "sticky top-0 bg-slate-100 dark:bg-slate-800/80 backdrop-blur-xs text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-700 whitespace-nowrap",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-4",
											children: t.date_time
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-4",
											children: t.product_name
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3",
											children: t.movement_type
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3",
											children: t.quantity_changed
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-3",
											children: t.new_balance
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
											className: "py-3 px-4",
											children: t.reason
										})
									] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
									className: "divide-y divide-slate-100 dark:divide-slate-800 text-slate-900 dark:text-slate-100 font-medium whitespace-nowrap",
									children: stockMovements.map((mov) => {
										const isPositive = mov.quantityChange > 0;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
											className: "hover:bg-slate-50 dark:hover:bg-slate-800/50",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-4 font-mono text-[11px] text-slate-500",
													children: [
														new Date(mov.date).toLocaleDateString(),
														" ",
														new Date(mov.date).toLocaleTimeString([], {
															hour: "2-digit",
															minute: "2-digit"
														})
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-4 font-bold text-slate-900 dark:text-white",
													children: mov.productName
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-3",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: `px-2 py-0.5 rounded-md text-[11px] font-bold ${mov.type === "sale" ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400" : mov.type === "restock" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400" : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"}`,
														children: mov.type === "sale" ? t.movement_sale : mov.type === "restock" ? t.movement_restock : mov.type === "waste" ? t.movement_waste : t.movement_audit
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-3 font-mono font-bold tabular-nums",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: isPositive ? "text-emerald-600" : "text-rose-600",
														children: [
															isPositive ? `+${mov.quantityChange}` : mov.quantityChange,
															" ",
															getUnitName(mov.unit)
														]
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
													className: "py-3 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400",
													children: [
														mov.newStock,
														" ",
														getUnitName(mov.unit)
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
													className: "py-3 px-4 text-slate-500 text-[11px]",
													children: mov.reason || "-"
												})
											]
										}, mov.id);
									})
								})]
							})
						})]
					}),
					activeTab === "ai_prediction" && (() => {
						const buildPoLines = (subset) => subset.filter((r) => r.recommendedQty > 0).map((r) => ({
							productId: r.product.id,
							productName: isAr ? r.product.name : r.product.nameEn || r.product.name,
							sku: r.product.sku,
							currentStock: r.product.stock,
							dailyVelocity: r.dailyVelocity,
							daysLeft: r.daysToZero,
							recommendedQty: r.recommendedQty,
							unitCost: r.product.costPrice,
							estimatedTotal: r.estimatedCost,
							unitType: getUnitName(r.product.unitType)
						}));
						const reorderItems = aiPredictions.filter((r) => r.needsReorder && r.recommendedQty > 0);
						const poLines = buildPoLines(selectedPoIds.size > 0 ? aiPredictions.filter((r) => selectedPoIds.has(r.product.id)) : reorderItems);
						const totalPoBudget = poLines.reduce((s, l) => s + l.estimatedTotal, 0);
						const urgentCount = aiPredictions.filter((r) => r.urgency === "critical").length;
						const needsReorderCount = reorderItems.length;
						const supplierGroupsMap = /* @__PURE__ */ new Map();
						reorderItems.forEach((row) => {
							const key = row.supplierName;
							const existing = supplierGroupsMap.get(key);
							if (!existing) supplierGroupsMap.set(key, {
								supplierName: row.supplierName,
								supplierPhone: row.supplierPhone,
								supplierSource: row.supplierSource,
								items: [row],
								totalUnits: row.recommendedQty,
								estimatedCost: row.estimatedCost,
								criticalCount: row.urgency === "critical" ? 1 : 0
							});
							else {
								existing.items.push(row);
								existing.totalUnits += row.recommendedQty;
								existing.estimatedCost = Number((existing.estimatedCost + row.estimatedCost).toFixed(2));
								if (row.urgency === "critical") existing.criticalCount += 1;
								if (!existing.supplierPhone && row.supplierPhone) existing.supplierPhone = row.supplierPhone;
							}
						});
						const supplierGroups = Array.from(supplierGroupsMap.values()).sort((a, b) => {
							if (b.criticalCount !== a.criticalCount) return b.criticalCount - a.criticalCount;
							return b.estimatedCost - a.estimatedCost;
						});
						const displayedTableRows = onlyNeedsReorder ? aiPredictions.filter((r) => r.needsReorder) : aiPredictions;
						const copySupplierPo = async (group) => {
							const linesText = [
								`📦 ${isAr ? "طلبية شراء تلقائية للمورد" : "Auto Purchase Order"}: ${group.supplierName}`,
								`${isAr ? "التاريخ" : "Date"}: ${(/* @__PURE__ */ new Date()).toLocaleDateString(isAr ? "ar-MA" : "en-US")}`,
								"------------------------",
								...group.items.map((it, i) => `${i + 1}. ${it.product.name} — ${isAr ? "الطلب" : "Qty"}: ${it.recommendedQty} ${getUnitName(it.product.unitType)} (${isAr ? "الباقي" : "Stock"}: ${it.product.stock} | ROP: ${it.reorderPoint})`),
								"------------------------",
								`${isAr ? "التكلفة التقديرية" : "Est. Total"}: ${group.estimatedCost.toFixed(2)} ${currencySymbol}`
							].join("\n");
							try {
								await navigator.clipboard.writeText(linesText);
								setCopiedSupplierKey(group.supplierName);
								setTimeout(() => setCopiedSupplierKey(null), 2500);
							} catch {}
						};
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex-1 flex flex-col overflow-hidden",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 border-b border-slate-200 dark:border-slate-800 bg-indigo-50/40 dark:bg-indigo-950/20 flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Brain, { className: "w-5 h-5" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
											className: "text-sm font-black text-slate-900 dark:text-white",
											children: isAr ? "التخطيط الذكي للمخزون — معدل بيع آخر 30 يوم ونقطة إعادة الطلب (ROP)" : "Smart Inventory Planning — 30-Day Velocity & Reorder Points"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums",
											children: isAr ? `${needsReorderCount} سلع وصلت لنقطة إعادة الطلب (${urgentCount} حرجة) موزعة على ${supplierGroups.length} موردين · التكلفة التقديرية: ${totalPoBudget.toFixed(2)} ${currencySymbol}` : `${needsReorderCount} items at/below ROP (${urgentCount} critical) across ${supplierGroups.length} suppliers · Est. PO: ${totalPoBudget.toFixed(2)} ${currencySymbol}`
										})] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "inline-flex bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1 text-xs font-bold",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => setAiSubView("supplier_po"),
													className: `px-3 py-1 rounded-lg flex items-center gap-1.5 transition-colors ${aiSubView === "supplier_po" ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"}`,
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `قائمة الشراء حسب المورد (${supplierGroups.length})` : `By Supplier (${supplierGroups.length})` })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => setAiSubView("forecast_table"),
													className: `px-3 py-1 rounded-lg flex items-center gap-1.5 transition-colors ${aiSubView === "forecast_table" ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"}`,
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "معدل 30 يوم ونقطة إعادة الطلب" : "30d Rate & ROP Table" })]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1 text-xs font-bold",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-slate-500",
													children: isAr ? "تغطية لـ:" : "Cover:"
												}), [
													7,
													14,
													30
												].map((d) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => setPoTargetDays(d),
													className: `px-2 py-0.5 rounded-lg font-mono ${poTargetDays === d ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"}`,
													children: [
														d,
														" ",
														isAr ? "ي" : "d"
													]
												}, d))]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												disabled: poLines.length === 0,
												onClick: () => {
													const fname = exportReplenishmentPoToPdf({
														lines: poLines,
														settings,
														currencySymbol,
														language
													});
													setProductToast(isAr ? `🧾 تم توليد أمر الشراء التعويضي PDF: ${fname}` : `🧾 Generated Replenishment PO PDF: ${fname}`);
													setTimeout(() => setProductToast(null), 4e3);
												},
												className: "px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-xs",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingCart, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تصدير كل الطلبيات PDF" : "All POs PDF" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												disabled: poLines.length === 0,
												onClick: () => {
													const fname = exportReplenishmentPoToExcel(poLines, currencySymbol, language);
													setProductToast(isAr ? `📊 تم توليد أمر الشراء التعويضي Excel: ${fname}` : `📊 Generated Replenishment PO Excel: ${fname}`);
													setTimeout(() => setProductToast(null), 4e3);
												},
												className: "px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-xs",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "Excel" : "PO Excel" })]
											})
										]
									})]
								}),
								aiPredictions.some((r) => r.isBelowFive) && (() => {
									const belowFiveList = aiPredictions.filter((r) => r.isBelowFive);
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "px-4 py-2.5 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900 flex flex-wrap items-center justify-between gap-2 text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2 min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "p-1.5 rounded-xl bg-rose-600 text-white shrink-0",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4" })
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-black text-rose-800 dark:text-rose-200",
													children: isAr ? `تنبيه المخزون الذكي (< 5): كاين ${belowFiveList.length} سلع بقى فيها قل من 5 حبات!` : `Smart Stock Alert (< 5): ${belowFiveList.length} items have less than 5 units left!`
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "hidden md:inline text-rose-700 dark:text-rose-300 ms-2 font-semibold",
													children: belowFiveList.slice(0, 4).map((r) => `${r.product.name} (${r.product.stock})`).join(" · ")
												})]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												setAiSubView("forecast_table");
												setOnlyNeedsReorder(true);
											},
											className: "px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] shrink-0",
											children: isAr ? "شوف السلع اللي < 5" : "View < 5 Items"
										})]
									});
								})(),
								aiSubView === "supplier_po" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex-1 overflow-y-auto p-4 space-y-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 lg:grid-cols-4 gap-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
													children: isAr ? "سلع وصلت لنقطة إعادة الطلب" : "Items At/Below ROP"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xl font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1",
													children: needsReorderCount
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
													children: isAr ? "عدد الموردين المطلوبين" : "Active Suppliers in PO"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xl font-black font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1",
													children: supplierGroups.length
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
													children: isAr ? `مجموع الوحدات (تغطية ${poTargetDays} يوم)` : `Total Units (${poTargetDays}d cover)`
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1",
													children: supplierGroups.reduce((s, g) => s + g.totalUnits, 0)
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] font-bold text-slate-500 dark:text-slate-400",
													children: isAr ? "ميزانية الشراء التقديرية" : "Estimated Purchase Total"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1",
													children: [
														supplierGroups.reduce((s, g) => s + g.estimatedCost, 0).toFixed(2),
														" ",
														currencySymbol
													]
												})]
											})
										]
									}), supplierGroups.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-8 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 text-center space-y-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-10 h-10 text-emerald-600 mx-auto" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
												className: "text-sm font-black text-slate-900 dark:text-white",
												children: isAr ? "ممتاز! جميع السلع فوق نقطة إعادة الطلب حالياً" : "All products are above their reorder points"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs text-slate-500 dark:text-slate-400",
												children: isAr ? "ملي تقرب شي سلعة تسالي (توصل لنقطة إعادة الطلب المحسوبة من بيع آخر 30 يوم)، غادي تبان ليك هنا أوتوماتيكياً مرتبة حسب كل مورد." : "Products approaching stockout based on 30-day velocity automatically appear here grouped by supplier."
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setAiSubView("forecast_table"),
												className: "mt-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold",
												children: isAr ? "عرض جدول معدل البيع ونقطة إعادة الطلب لجميع السلع" : "View Full 30-Day Velocity Table"
											})
										]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-4",
										children: supplierGroups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "p-3.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { className: "w-4 h-4" })
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex flex-wrap items-center gap-2",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
																className: "text-sm font-black text-slate-900 dark:text-white",
																children: group.supplierName
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: `px-2 py-0.5 rounded-lg text-[10px] font-bold ${group.supplierSource === "invoice" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300"}`,
																children: group.supplierSource === "invoice" ? isAr ? "مورد مسجل من الفواتير" : "Matched from Invoices" : isAr ? "تصنيف جملة تلقائي" : "Auto Category Supplier"
															}),
															group.criticalCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "px-2 py-0.5 rounded-lg text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
																children: [
																	group.criticalCount,
																	" ",
																	isAr ? "حرج" : "Critical"
																]
															})
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5",
														children: [
															group.items.length,
															" ",
															isAr ? "سلع" : "items",
															" · ",
															group.totalUnits,
															" ",
															isAr ? "وحدة للطلب" : "units",
															" ·",
															" ",
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "font-bold text-emerald-700 dark:text-emerald-400",
																children: [
																	group.estimatedCost.toFixed(2),
																	" ",
																	currencySymbol
																]
															}),
															group.supplierPhone ? ` · 📞 ${group.supplierPhone}` : ""
														]
													})] })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center gap-2",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => {
																setSupplyOrderPreset({
																	supplierName: group.supplierName,
																	supplierPhone: group.supplierPhone || "",
																	items: group.items.map((it) => ({
																		name: it.product.name,
																		qty: String(it.recommendedQty)
																	}))
																});
																setShowSupplyOrderModal(true);
															},
															className: "px-2.5 py-1.5 rounded-xl bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 text-xs font-bold flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "واتساب" : "WhatsApp" })]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => copySupplierPo(group),
															className: "px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1",
															children: copiedSupplierKey === group.supplierName ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تم النسخ" : "Copied" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "نسخ الطلبية" : "Copy PO" })] })
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => {
																const lines = buildPoLines(group.items);
																const fname = exportReplenishmentPoToPdf({
																	lines,
																	settings: {
																		...settings,
																		storeName: `${settings.storeName} — ${group.supplierName}`
																	},
																	currencySymbol,
																	language
																});
																setProductToast(isAr ? `🧾 تم تصدير طلبية "${group.supplierName}": ${fname}` : `🧾 Exported PO for ${group.supplierName}: ${fname}`);
																setTimeout(() => setProductToast(null), 3500);
															},
															className: "px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "PDF" })]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => {
																group.items.forEach((it) => {
																	adjustStock(it.product.id, it.recommendedQty, `توريد تلقائي لمورد: ${group.supplierName}`, "restock");
																});
																setProductToast(isAr ? `✅ تم توريد جميع سلع "${group.supplierName}" (${group.items.length} سلع) للمخزون` : `✅ Restocked all ${group.items.length} items from ${group.supplierName}`);
																setTimeout(() => setProductToast(null), 4e3);
															},
															className: "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "توريد الكل للمورد" : "Restock Supplier" })]
														})
													]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "overflow-x-auto",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
													className: "w-full text-start border-collapse text-xs",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
														className: "bg-slate-50/70 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
																className: "py-2 px-3 text-start",
																children: isAr ? "السلعة" : "Product"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
																className: "py-2 px-3 text-center",
																children: isAr ? "المخزون الحالي" : "Stock"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
																className: "py-2 px-3 text-center",
																children: isAr ? "نقطة إعادة الطلب (ROP)" : "Reorder Point"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
																className: "py-2 px-3 text-center",
																children: isAr ? "معدل بيع 30 يوم" : "30d Rate"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
																className: "py-2 px-3 text-center",
																children: isAr ? "الكمية للطلب" : "Order Qty"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
																className: "py-2 px-3 text-end",
																children: isAr ? "التكلفة التقديرية" : "Est. Cost"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
																className: "py-2 px-3 text-center",
																children: isAr ? "توريد سريع" : "Restock"
															})
														] })
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
														className: "divide-y divide-slate-100 dark:divide-slate-800",
														children: group.items.map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
															className: "hover:bg-slate-50 dark:hover:bg-slate-800/40",
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																	className: "py-2.5 px-3",
																	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "font-bold text-slate-900 dark:text-white flex items-center gap-1.5",
																		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: row.product.name }), row.urgency === "critical" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																			className: "px-1.5 py-0.2 rounded text-[9px] font-black bg-rose-600 text-white",
																			children: isAr ? "حرج" : "CRITICAL"
																		})]
																	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																		className: "text-[10px] font-mono text-slate-400",
																		children: row.product.sku
																	})]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																	className: "py-2.5 px-3 text-center font-mono font-black tabular-nums text-rose-600 dark:text-rose-400",
																	children: [
																		row.product.stock,
																		" ",
																		getUnitName(row.product.unitType)
																	]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																	className: "py-2.5 px-3 text-center font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300",
																	children: [
																		row.reorderPoint,
																		" ",
																		getUnitName(row.product.unitType)
																	]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																	className: "py-2.5 px-3 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300",
																	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
																		row.dailyVelocity.toFixed(2),
																		"/",
																		isAr ? "يوم" : "d"
																	] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "text-[10px] text-slate-400",
																		children: [
																			"(",
																			row.soldLast30d,
																			" / 30",
																			isAr ? "ي" : "d",
																			")"
																		]
																	})]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																	className: "py-2.5 px-3 text-center font-mono font-black tabular-nums text-indigo-700 dark:text-indigo-300",
																	children: ["+", row.recommendedQty]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																	className: "py-2.5 px-3 text-end font-mono font-bold tabular-nums text-slate-800 dark:text-slate-200",
																	children: [
																		row.estimatedCost.toFixed(2),
																		" ",
																		currencySymbol
																	]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																	className: "py-2.5 px-3 text-center",
																	children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																		type: "button",
																		onClick: () => {
																			adjustStock(row.product.id, row.recommendedQty, `توريد قائمة شراء المورد (${group.supplierName})`, "restock");
																			setProductToast(isAr ? `✅ تم توريد +${row.recommendedQty} لمنتج "${row.product.name}"` : `✅ Restocked +${row.recommendedQty} for ${row.product.name}`);
																			setTimeout(() => setProductToast(null), 3e3);
																		},
																		className: "px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black inline-flex items-center gap-1",
																		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["+", row.recommendedQty] })]
																	})
																})
															]
														}, row.product.id))
													})]
												})
											})]
										}, group.supplierName))
									})]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex-1 flex flex-col overflow-hidden",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2 text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setOnlyNeedsReorder(false),
												className: `px-3 py-1 rounded-lg font-bold ${!onlyNeedsReorder ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"}`,
												children: isAr ? `جميع السلع (${aiPredictions.length})` : `All (${aiPredictions.length})`
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setOnlyNeedsReorder(true),
												className: `px-3 py-1 rounded-lg font-bold ${onlyNeedsReorder ? "bg-rose-600 text-white" : "bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800"}`,
												children: isAr ? `قريبة تسالي / ≤ نقطة إعادة الطلب (${needsReorderCount})` : `At/Below ROP (${needsReorderCount})`
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												const urgentIds = new Set(reorderItems.map((r) => r.product.id));
												setSelectedPoIds(urgentIds);
											},
											className: "px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50",
											children: isAr ? "تحديد كل التي وصلت لنقطة إعادة الطلب" : "Select All Below ROP"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex-1 overflow-y-auto",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "sm:hidden p-3 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/40",
											children: displayedTableRows.map((row) => {
												const isChecked = selectedPoIds.has(row.product.id);
												return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: `rounded-2xl p-3 border shadow-xs space-y-1.5 text-xs ${row.urgency === "critical" ? "bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800" : row.needsReorder ? "bg-amber-50/40 dark:bg-amber-950/15 border-amber-200 dark:border-amber-800" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"}`,
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-start justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-start gap-2 min-w-0",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																	type: "checkbox",
																	checked: isChecked,
																	onChange: () => {
																		setSelectedPoIds((prev) => {
																			const next = new Set(prev);
																			if (next.has(row.product.id)) next.delete(row.product.id);
																			else next.add(row.product.id);
																			return next;
																		});
																	},
																	className: "w-4 h-4 rounded text-indigo-600 cursor-pointer mt-0.5 shrink-0"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																	className: "min-w-0",
																	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																		className: "font-black text-slate-900 dark:text-white truncate",
																		children: row.product.name
																	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																		className: "text-[10px] text-slate-500 dark:text-slate-400 truncate",
																		children: row.supplierName
																	})]
																})]
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: `font-mono font-black tabular-nums shrink-0 ${row.urgency === "critical" ? "text-rose-600" : row.urgency === "warning" ? "text-amber-600" : "text-emerald-600"}`,
																children: [
																	row.product.stock,
																	" ",
																	getUnitName(row.product.unitType)
																]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center justify-between gap-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "font-bold text-slate-500 dark:text-slate-400",
																children: isAr ? "معدل البيع (30 يوم)" : "30d Rate"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "font-mono font-bold text-slate-700 dark:text-slate-200",
																children: [
																	row.dailyVelocity.toFixed(2),
																	"/",
																	isAr ? "يوم" : "d",
																	" (",
																	row.soldLast30d,
																	")"
																]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center justify-between gap-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "font-bold text-slate-500 dark:text-slate-400",
																children: isAr ? "نقطة إعادة الطلب (ROP)" : "ROP"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "font-mono font-bold text-slate-700 dark:text-slate-200",
																children: [
																	row.reorderPoint,
																	" ",
																	getUnitName(row.product.unitType)
																]
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center justify-between gap-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "font-bold text-slate-500 dark:text-slate-400",
																children: isAr ? "توقع النفاد" : "Stockout"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "font-bold text-slate-700 dark:text-slate-200",
																children: row.daysToZero === null ? isAr ? "سحب بطيء" : "Slow" : row.daysToZero === 0 ? isAr ? "نفد (0 ي)" : "Out (0d)" : isAr ? `بعد ${row.daysToZero} ي` : `${row.daysToZero}d`
															})]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "font-mono font-bold text-slate-700 dark:text-slate-300",
																children: [
																	row.estimatedCost.toFixed(2),
																	" ",
																	currencySymbol
																]
															}), row.recommendedQty > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																onClick: () => {
																	adjustStock(row.product.id, row.recommendedQty, `توريد تعويضي بناءً على نقطة إعادة الطلب (${row.supplierName})`, "restock");
																	setProductToast(isAr ? `✅ تم توريد +${row.recommendedQty} لمنتج "${row.product.name}"` : `✅ Restocked +${row.recommendedQty} for ${row.product.name}`);
																	setTimeout(() => setProductToast(null), 3e3);
																},
																className: "px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["+", row.recommendedQty] })]
															}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "text-[11px] text-emerald-600 font-bold",
																children: isAr ? "مكتفي ✓" : "OK ✓"
															})]
														})
													]
												}, row.product.id);
											})
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "hidden sm:block overflow-x-auto",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
												className: "w-full min-w-[780px] text-start border-collapse text-xs",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
													className: "sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 whitespace-nowrap",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
															className: "py-3 px-3 text-center w-10",
															children: "#"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
															className: "py-3 px-4 text-start",
															children: isAr ? "المنتج والمورد" : "Product & Supplier"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
															className: "py-3 px-3 text-center",
															children: isAr ? "الرصيد الحالي" : "Stock"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
															className: "py-3 px-3 text-center",
															children: isAr ? "معدل البيع (آخر 30 يوم)" : "30d Sales Rate"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
															className: "py-3 px-3 text-center",
															children: isAr ? "نقطة إعادة الطلب (ROP)" : "Reorder Point"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
															className: "py-3 px-3 text-center",
															children: isAr ? "توقع النفاد" : "Est. Stockout"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
															className: "py-3 px-3 text-center",
															children: isAr ? `طلبية مقترحة (${poTargetDays} ي)` : `Suggested Qty (${poTargetDays}d)`
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
															className: "py-3 px-3 text-end",
															children: isAr ? "التكلفة التقديرية" : "Est. Cost"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
															className: "py-3 px-4 text-center",
															children: isAr ? "توريد فوري" : "Quick Restock"
														})
													] })
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
													className: "divide-y divide-slate-100 dark:divide-slate-800 whitespace-nowrap",
													children: displayedTableRows.map((row) => {
														const isChecked = selectedPoIds.has(row.product.id);
														return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
															className: `hover:bg-slate-50 dark:hover:bg-slate-800/50 ${row.urgency === "critical" ? "bg-rose-50/40 dark:bg-rose-950/15" : row.needsReorder ? "bg-amber-50/30 dark:bg-amber-950/10" : ""}`,
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																	className: "py-3 px-3 text-center",
																	children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																		type: "checkbox",
																		checked: isChecked,
																		onChange: () => {
																			setSelectedPoIds((prev) => {
																				const next = new Set(prev);
																				if (next.has(row.product.id)) next.delete(row.product.id);
																				else next.add(row.product.id);
																				return next;
																			});
																		},
																		className: "w-4 h-4 rounded text-indigo-600 cursor-pointer"
																	})
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																	className: "py-3 px-4",
																	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "font-bold text-slate-900 dark:text-white flex items-center gap-1.5",
																		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: row.product.name }), row.needsReorder && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																			className: "px-1.5 py-0.2 rounded text-[9px] font-black bg-amber-500 text-slate-950",
																			children: isAr ? "في قائمة الشراء" : "IN PO"
																		})]
																	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "text-[10px] text-slate-500 dark:text-slate-400",
																		children: [
																			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																				className: "font-mono",
																				children: row.product.sku
																			}),
																			" · ",
																			row.supplierName
																		]
																	})]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																	className: "py-3 px-3 text-center font-mono font-black tabular-nums",
																	children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																		className: row.urgency === "critical" ? "text-rose-600" : row.urgency === "warning" ? "text-amber-600" : "text-emerald-600",
																		children: [
																			row.product.stock,
																			" ",
																			getUnitName(row.product.unitType)
																		]
																	})
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																	className: "py-3 px-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300",
																	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "font-bold",
																		children: [
																			row.dailyVelocity.toFixed(2),
																			" / ",
																			isAr ? "يوم" : "d"
																		]
																	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "text-[10px] text-slate-400",
																		children: [
																			row.soldLast30d,
																			" ",
																			isAr ? "فآخر 30 يوم" : "in 30d"
																		]
																	})]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																	className: "py-3 px-3 text-center font-mono tabular-nums",
																	children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																		className: `px-2 py-0.5 rounded-lg text-[10px] font-black ${row.needsReorder ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"}`,
																		children: [
																			row.reorderPoint,
																			" ",
																			getUnitName(row.product.unitType)
																		]
																	})
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																	className: "py-3 px-3 text-center",
																	children: row.daysToZero === null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																		className: "px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-bold",
																		children: isAr ? "سحب بطيء" : "Slow"
																	}) : row.daysToZero === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																		className: "px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-black",
																		children: isAr ? "نفد (0 ي)" : "Out (0d)"
																	}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "inline-flex flex-col items-center",
																		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																			className: `px-2 py-0.5 rounded-lg text-[10px] font-black font-mono ${row.daysToZero <= 5 ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" : row.daysToZero <= 14 ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"}`,
																			children: isAr ? `بعد ${row.daysToZero} ي` : `${row.daysToZero}d`
																		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																			className: "text-[9px] font-mono text-slate-400 mt-0.5",
																			children: row.estimatedZeroDate
																		})]
																	})
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																	className: "py-3 px-3 text-center font-mono font-black text-indigo-700 dark:text-indigo-300 tabular-nums",
																	children: row.recommendedQty > 0 ? `+${row.recommendedQty}` : "0"
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
																	className: "py-3 px-3 text-end font-mono font-bold tabular-nums text-slate-700 dark:text-slate-300",
																	children: [
																		row.estimatedCost.toFixed(2),
																		" ",
																		currencySymbol
																	]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
																	className: "py-3 px-4 text-center",
																	children: row.recommendedQty > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																		type: "button",
																		onClick: () => {
																			adjustStock(row.product.id, row.recommendedQty, `توريد تعويضي بناءً على نقطة إعادة الطلب (${row.supplierName})`, "restock");
																			setProductToast(isAr ? `✅ تم توريد +${row.recommendedQty} لمنتج "${row.product.name}"` : `✅ Restocked +${row.recommendedQty} for ${row.product.name}`);
																			setTimeout(() => setProductToast(null), 3e3);
																		},
																		className: "px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black inline-flex items-center gap-1",
																		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["+", row.recommendedQty] })]
																	}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																		className: "text-[10px] text-emerald-600 font-bold",
																		children: isAr ? "مكتفي ✓" : "OK ✓"
																	})
																})
															]
														}, row.product.id);
													})
												})]
											})
										})]
									})]
								})
							]
						});
					})()
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddProductModal, {
				isOpen: showAddModal,
				onClose: () => setShowAddModal(false),
				defaultCategoryId: selectedCat === "all" ? void 0 : selectedCat,
				onProductAdded: (newProd) => {
					setSelectedCat("all");
					setSearchQuery("");
					setOnlyLowStock(false);
					setOnlyExpiring(false);
					setTablePage(1);
					setProductToast(isAr ? `✅ تمت إضافة سلعة "${newProd.name}" إلى المخزون بنجاح!` : `✅ Added "${newProd.name}" successfully!`);
					setTimeout(() => setProductToast(null), 3500);
				}
			}),
			showAdjustModal && selectedProductForAdjust && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleApplyAdjustment,
					className: "w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "font-extrabold text-slate-900 dark:text-white text-base",
								children: t.adjust_stock
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-xs text-slate-500 font-medium",
								children: [
									selectedProductForAdjust.name,
									" (",
									isAr ? "الرصيد الحالي" : "Current",
									": ",
									selectedProductForAdjust.stock,
									" ",
									getUnitName(selectedProductForAdjust.unitType),
									")"
								]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowAdjustModal(false),
								className: "text-slate-400 hover:text-slate-600",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: t.movement_type
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-3 gap-1.5",
							children: [
								{
									id: "restock",
									label: t.movement_restock
								},
								{
									id: "waste",
									label: t.movement_waste
								},
								{
									id: "audit_adjustment",
									label: t.movement_audit
								}
							].map((type) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setAdjustType(type.id),
								className: `py-2 text-[11px] font-bold rounded-xl border transition-colors ${adjustType === type.id ? "bg-emerald-600 border-emerald-600 text-white" : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"}`,
								children: type.label
							}, type.id))
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between mb-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-xs font-semibold text-slate-600 dark:text-slate-400",
								children: [
									isAr ? "الكمية المراد تعديلها" : "Quantity",
									" (",
									getUnitName(selectedProductForAdjust.unitType),
									")"
								]
							}), selectedProductForAdjust.stock > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									setAdjustType("waste");
									setAdjustQty(selectedProductForAdjust.stock);
								},
								className: "px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-[10px] font-extrabold text-rose-700 dark:text-rose-300 hover:bg-rose-200",
								children: isAr ? "تصفير المخزون (0)" : "Set to 0"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							step: "any",
							min: "0",
							required: true,
							value: adjustQty,
							onFocus: (e) => e.target.select(),
							onChange: (e) => setAdjustQty(parseFloat(e.target.value) || 0),
							className: "w-full px-3 py-2 text-lg font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: t.reason
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: adjustReason,
							onChange: (e) => setAdjustReason(e.target.value),
							placeholder: isAr ? "رقم فاتورة المورد، سبب التلف، جرد..." : "Supplier invoice #, damage reason...",
							className: "w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						adjustType === "restock" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1",
							children: isAr ? "تاريخ صلاحية الدفعة الجديدة (FEFO - اختياري)" : "New Batch Expiry Date (FEFO - Optional)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "date",
							value: adjustBatchExpiry,
							onChange: (e) => setAdjustBatchExpiry(e.target.value),
							className: "w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "submit",
							className: "w-full py-3 rounded-2xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm",
							children: isAr ? "تأكيد التعديل وتسجيل الحركة" : "Confirm Movement"
						})
					]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImportProductsModal, {
				isOpen: showImportModal,
				onClose: () => setShowImportModal(false)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EditProductModal, {
				product: editingProduct,
				isOpen: !!editingProduct,
				onClose: () => setEditingProduct(null)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddCategoryModal, {
				isOpen: showAddCategoryModal,
				onClose: () => setShowAddCategoryModal(false),
				initialTab: categoryModalTab
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BulkUpdateModal, {
				isOpen: showBulkModal,
				onClose: () => setShowBulkModal(false),
				selectedProducts: selectedProductsList,
				onSuccess: () => {
					clearSelection();
				}
			}),
			showBarcodeScanner && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BarcodeScannerModal, {
				mode: "field",
				title: isAr ? "البحث عن منتج في المخزون بالكاميرا" : "Scan Barcode to Search Inventory",
				onClose: () => setShowBarcodeScanner(false),
				onScanned: (code) => {
					const clean = code.trim();
					const matched = products.find((p) => p.barcode === clean || p.sku.toLowerCase() === clean.toLowerCase());
					setSelectedCat("all");
					setSelectedUnit("all");
					setOnlyLowStock(false);
					setOnlyExpiring(false);
					if (matched) {
						if (settings.bluetoothSoundFeedback !== false) playSound("beep");
						setSearchQuery(matched.barcode || clean);
						setHighlightedProductId(matched.id);
						setProductToast(isAr ? `🔊 بيب! تلقات فـ المخزون: ${matched.name}` : `📷 Found: ${matched.name}`);
						setTimeout(() => setProductToast(null), 3e3);
					} else {
						playSound("error");
						setShowBarcodeScanner(false);
						window.dispatchEvent(new CustomEvent("kadi:open-quick-new-barcode", { detail: {
							barcode: clean,
							sourceContext: "inventory"
						} }));
					}
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExportCatalogGmailModal, {
				isOpen: showCatalogGmailModal,
				onClose: () => setShowCatalogGmailModal(false),
				selectedProducts: selectedProductsList
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShelfLabelPrintModal, {
				isOpen: showLabelPrintModal,
				onClose: () => setShowLabelPrintModal(false),
				initialProducts: labelPrintInitialProducts
			}),
			unpackModalProduct && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs",
				onClick: () => setUnpackModalProduct(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onClick: (e) => e.stopPropagation(),
					onSubmit: (e) => {
						e.preventDefault();
						const boxesVal = parseFloat(unpackBoxesCount) || 0;
						const unitsVal = parseFloat(unpackUnitsPerBox) || 0;
						const res = unpackBoxProduct(unpackModalProduct.id, boxesVal, unpackChildId || void 0, unitsVal > 0 ? unitsVal : void 0);
						setProductToast(res.message);
						setTimeout(() => setProductToast(null), 4e3);
						if (res.success) setUnpackModalProduct(null);
					},
					className: "w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageOpen, { className: "w-5 h-5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-black text-sm text-slate-900 dark:text-white",
									children: isAr ? "فك الكرتون إلى حبات" : "Unpack Box to Pieces"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-[11px] text-slate-500",
									children: [
										unpackModalProduct.name,
										" (",
										isAr ? `المتوفر: ${unpackModalProduct.stock}` : `Stock: ${unpackModalProduct.stock}`,
										")"
									]
								})] })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setUnpackModalProduct(null),
								className: "p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
								children: isAr ? "عدد الكراتين المراد فكها" : "Boxes to Unpack"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								min: "1",
								max: Math.max(1, unpackModalProduct.stock),
								step: "1",
								required: true,
								value: unpackBoxesCount,
								onChange: (e) => setUnpackBoxesCount(e.target.value),
								className: "w-full px-3 py-2 text-sm font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
								children: isAr ? "عدد الحبات داخل الكرتون" : "Pieces per Box"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								min: "1",
								step: "1",
								required: true,
								value: unpackUnitsPerBox,
								onChange: (e) => setUnpackUnitsPerBox(e.target.value),
								className: "w-full px-3 py-2 text-sm font-mono font-black bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1",
							children: isAr ? "منتج الحبة / التجزئة المستهدف" : "Target Piece Product"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RetailProductSearchSelect, {
							products,
							value: unpackChildId,
							onChange: setUnpackChildId,
							excludeProductId: unpackModalProduct.id,
							currencySymbol,
							isAr,
							required: true,
							placeholder: isAr ? "ابحث عن منتج الحبة لإضافة الكمية إليه..." : "Search target retail piece product...",
							inputClassName: "w-full ps-8 pe-7 py-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-colors"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الكمية المضافة للحبة:" : "Units added to piece:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono font-black text-sm tabular-nums",
								children: ["+", Math.max(0, parseFloat(unpackBoxesCount) || 0) * Math.max(0, parseFloat(unpackUnitsPerBox) || 0)]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-end gap-2 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setUnpackModalProduct(null),
								className: "px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300",
								children: isAr ? "إلغاء" : "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: !unpackChildId || unpackModalProduct.stock <= 0,
								className: "px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 text-xs font-black flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageOpen, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تأكيد فك الكرتون" : "Confirm Unpack" })]
							})]
						})
					]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SupplyOrderModal, {
				isOpen: showSupplyOrderModal,
				onClose: () => setShowSupplyOrderModal(false),
				products,
				supplierInvoices,
				lowStockProducts,
				storeName: settings.storeName,
				isAr,
				initialPreset: supplyOrderPreset
			})
		]
	});
};
export { InventoryView };
