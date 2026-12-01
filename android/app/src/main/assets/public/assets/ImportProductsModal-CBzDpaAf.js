import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { n as utils, r as writeFileSync, t as readSync } from "./vendor-xlsx-CFiObV0W.js";
import { On as playSound, lt as usePos, ut as require_jsx_runtime } from "./index-Cg8ur98g.js";
import { $ as RefreshCw, G as Search, Gt as Info, Jn as Check, Un as CircleCheck, b as TriangleAlert, fn as FileSpreadsheet, h as Upload, r as X, wn as Download } from "./vendor-ui-BbcAwi9B.js";
// src/components/inventory/ImportProductsModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var ImportProductsModal = ({ isOpen, onClose, onSuccess }) => {
	const { categories, products, importProductsBulk, currencySymbol, language } = usePos();
	const isAr = language === "ar";
	const fileInputRef = (0, import_react.useRef)(null);
	const [step, setStep] = (0, import_react.useState)("upload");
	const [fileName, setFileName] = (0, import_react.useState)("");
	const [fileSize, setFileSize] = (0, import_react.useState)("");
	const [parsedRows, setParsedRows] = (0, import_react.useState)([]);
	const [discoveredCategories, setDiscoveredCategories] = (0, import_react.useState)([]);
	const [importMode, setImportMode] = (0, import_react.useState)("merge");
	const [isProcessing, setIsProcessing] = (0, import_react.useState)(false);
	const [searchPreview, setSearchPreview] = (0, import_react.useState)("");
	const [filterValidOnly, setFilterValidOnly] = (0, import_react.useState)(false);
	const [uploadError, setUploadError] = (0, import_react.useState)(null);
	const [resultStats, setResultStats] = (0, import_react.useState)(null);
	if (!isOpen) return null;
	const handleDownloadTemplate = (format = "xlsx") => {
		const worksheet = utils.json_to_sheet([
			{
				"اسم المنتج (بالعربية)": "زيت زيتون واد سوس بكر ممتاز (1 لتر)",
				"الاسم بالفرنسية / الإنجليزية": "Huile d'olive Vierge Extra Oued Souss 1L",
				"الباركود (Barcode)": "611100010001",
				"رمز السلعة (SKU)": "OIL-SOU-1L",
				"الفئة / التصنيف": "زيوت ومواد الطبخ",
				"سعر البيع (د.م)": 75,
				"سعر التكلفة (د.م)": 58,
				"الكمية المتوفرة بالمخزون": 45,
				"حد التنبيه للمخزون الأدنى": 10,
				"نوع الوحدة (piece / kg / liter / box)": "liter"
			},
			{
				"اسم المنتج (بالعربية)": "شاي أخضر الصويري ممتاز (200g)",
				"الاسم بالفرنسية / الإنجليزية": "Thé Vert Marocain Souiri Qualité Supérieure (200g)",
				"الباركود (Barcode)": "611100020001",
				"رمز السلعة (SKU)": "TEA-SOU-200",
				"الفئة / التصنيف": "شاي وسكر ومشروبات",
				"سعر البيع (د.م)": 14.5,
				"سعر التكلفة (د.م)": 10.5,
				"الكمية المتوفرة بالمخزون": 80,
				"حد التنبيه للمخزون الأدنى": 15,
				"نوع الوحدة (piece / kg / liter / box)": "piece"
			},
			{
				"اسم المنتج (بالعربية)": "قالب السكر نمر المغربي التقليدي (2kg)",
				"الاسم بالفرنسية / الإنجليزية": "Pain de Sucre Traditionnel Marocain Enmer (2kg)",
				"الباركود (Barcode)": "611100020003",
				"رمز السلعة (SKU)": "SUG-ENM-2K",
				"الفئة / التصنيف": "شاي وسكر ومشروبات",
				"سعر البيع (د.م)": 13,
				"سعر التكلفة (د.م)": 10.8,
				"الكمية المتوفرة بالمخزون": 120,
				"حد التنبيه للمخزون الأدنى": 20,
				"نوع الوحدة (piece / kg / liter / box)": "piece"
			},
			{
				"اسم المنتج (بالعربية)": "كسكس داري المغربي حبة متوسطة (1kg)",
				"الاسم بالفرنسية / الإنجليزية": "Couscous Dari Marocain Moyen (1kg)",
				"الباركود (Barcode)": "611100030001",
				"رمز السلعة (SKU)": "COU-DAR-1K",
				"الفئة / التصنيف": "حبوب ودقيق وقطاني",
				"سعر البيع (د.م)": 13.5,
				"سعر التكلفة (د.م)": 9.8,
				"الكمية المتوفرة بالمخزون": 90,
				"حد التنبيه للمخزون الأدنى": 15,
				"نوع الوحدة (piece / kg / liter / box)": "piece"
			},
			{
				"اسم المنتج (بالعربية)": "جبن أحمر كروان إيدام فاخر (بالكيلو)",
				"الاسم بالفرنسية / الإنجليزية": "Fromage Rouge Marocain Couronne Edam (kg)",
				"الباركود (Barcode)": "611100040003",
				"رمز السلعة (SKU)": "CHE-COU-KG",
				"الفئة / التصنيف": "ألبان وأجبان",
				"سعر البيع (د.م)": 110,
				"سعر التكلفة (د.م)": 86,
				"الكمية المتوفرة بالمخزون": 35.5,
				"حد التنبيه للمخزون الأدنى": 8,
				"نوع الوحدة (piece / kg / liter / box)": "kg"
			},
			{
				"اسم المنتج (بالعربية)": "سردين معلب بالزيت أنكور إسبادون (125g)",
				"الاسم بالفرنسية / الإنجليزية": "Sardines Marocaines à l'Huile (125g)",
				"الباركود (Barcode)": "611100050001",
				"رمز السلعة (SKU)": "SARD-ANC-125",
				"الفئة / التصنيف": "معلبات ومصبرات",
				"سعر البيع (د.م)": 6.5,
				"سعر التكلفة (د.م)": 4.8,
				"الكمية المتوفرة بالمخزون": 150,
				"حد التنبيه للمخزون الأدنى": 25,
				"نوع الوحدة (piece / kg / liter / box)": "piece"
			}
		]);
		const workbook = utils.book_new();
		utils.book_append_sheet(workbook, worksheet, "قائمة المنتجات");
		worksheet["!cols"] = [
			{ wch: 38 },
			{ wch: 40 },
			{ wch: 20 },
			{ wch: 16 },
			{ wch: 22 },
			{ wch: 16 },
			{ wch: 16 },
			{ wch: 22 },
			{ wch: 24 },
			{ wch: 30 }
		];
		if (format === "csv") writeFileSync(workbook, "نموذج_استيراد_منتجات_kadi_pos.csv", { bookType: "csv" });
		else writeFileSync(workbook, "نموذج_استيراد_منتجات_kadi_pos.xlsx");
	};
	const findValue = (row, candidates) => {
		const keys = Object.keys(row);
		for (const cand of candidates) {
			const candNorm = cand.toLowerCase().replace(/[\s\-_()]/g, "");
			const foundKey = keys.find((k) => k.toLowerCase().replace(/[\s\-_()]/g, "").includes(candNorm));
			if (foundKey && row[foundKey] !== void 0 && row[foundKey] !== null) return row[foundKey];
		}
	};
	const handleFileUpload = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		processFile(file);
	};
	const handleDrop = (e) => {
		e.preventDefault();
		const file = e.dataTransfer.files?.[0];
		if (!file) return;
		processFile(file);
	};
	const processFile = (file) => {
		setUploadError(null);
		setFileName(file.name);
		setFileSize((file.size / 1024).toFixed(1) + " KB");
		setIsProcessing(true);
		const reader = new FileReader();
		reader.onload = (evt) => {
			try {
				const buffer = evt.target?.result;
				const workbook = readSync(buffer, { type: "binary" });
				const firstSheetName = workbook.SheetNames[0];
				const sheet = workbook.Sheets[firstSheetName];
				const jsonRows = utils.sheet_to_json(sheet, { defval: "" });
				if (jsonRows.length === 0) {
					playSound("error");
					setUploadError(isAr ? "الملف فارغ أو لا يحتوي على بيانات صالحة" : "The file is empty or has no valid rows");
					setIsProcessing(false);
					return;
				}
				const newDiscoveredCategories = /* @__PURE__ */ new Set();
				let autoBarcodeCounter = Date.now();
				const parsed = jsonRows.map((row, idx) => {
					const issues = [];
					const rawName = findValue(row, [
						"اسم المنتج",
						"الاسم بالعربية",
						"الاسم",
						"product name",
						"name",
						"nom",
						"article",
						"designation",
						"libelle"
					]);
					const name = String(rawName || "").trim();
					if (!name) issues.push(isAr ? "اسم المنتج غير محدد" : "Missing product name");
					const rawNameEn = findValue(row, [
						"الاسم بالفرنسية",
						"الاسم بالانجليزية",
						"name en",
						"english name",
						"nom fr",
						"french name"
					]);
					const nameEn = String(rawNameEn || name).trim();
					let rawBarcode = findValue(row, [
						"الباركود",
						"باركود",
						"كود الترقيم",
						"barcode",
						"code-barres",
						"code barres",
						"ean",
						"upc"
					]);
					let barcode = String(rawBarcode || "").trim();
					let isBarcodeGenerated = false;
					if (!barcode) {
						barcode = `611${autoBarcodeCounter++}`;
						isBarcodeGenerated = true;
					}
					const rawSku = findValue(row, [
						"رمز السلعة",
						"كود الصنف",
						"sku",
						"reference",
						"ref"
					]);
					const sku = String(rawSku || `SKU-${idx + 1}`).trim();
					const rawCategory = findValue(row, [
						"الفئة",
						"التصنيف",
						"القسم",
						"category",
						"categorie",
						"famille"
					]);
					const categoryName = String(rawCategory || "عام").trim();
					if (categoryName) newDiscoveredCategories.add(categoryName);
					const rawPrice = findValue(row, [
						"سعر البيع",
						"السعر",
						"ثمن البيع",
						"price",
						"retail price",
						"prix",
						"prix vente"
					]);
					let price = parseFloat(String(rawPrice).replace(/[^\d.-]/g, ""));
					if (isNaN(price) || price < 0) {
						price = 0;
						issues.push(isAr ? "سعر البيع غير محدد أو غير صالح" : "Invalid price");
					}
					const rawCost = findValue(row, [
						"سعر التكلفة",
						"التكلفة",
						"ثمن الشراء",
						"cost",
						"cost price",
						"cout",
						"prix achat"
					]);
					let costPrice = parseFloat(String(rawCost).replace(/[^\d.-]/g, ""));
					if (isNaN(costPrice) || costPrice < 0) costPrice = Number((price * .75).toFixed(2));
					const rawStock = findValue(row, [
						"الكمية",
						"المخزون",
						"الرصيد",
						"stock",
						"quantity",
						"quantite",
						"qte"
					]);
					let stock = parseFloat(String(rawStock).replace(/[^\d.-]/g, ""));
					if (isNaN(stock) || stock < 0) stock = 0;
					const rawThreshold = findValue(row, [
						"حد التنبيه",
						"الحد الأدنى",
						"تنبيه المخزون",
						"threshold",
						"low stock",
						"alerte",
						"min"
					]);
					let lowStockThreshold = parseFloat(String(rawThreshold).replace(/[^\d.-]/g, ""));
					if (isNaN(lowStockThreshold) || lowStockThreshold <= 0) lowStockThreshold = 5;
					const rawUnit = String(findValue(row, [
						"نوع الوحدة",
						"الوحدة",
						"unit",
						"unite",
						"type"
					]) || "").toLowerCase();
					let unitType = "piece";
					if (rawUnit.includes("kg") || rawUnit.includes("كيلو") || rawUnit.includes("كغ")) unitType = "kg";
					else if (rawUnit === "g" || rawUnit === "غ" || rawUnit.includes("gram") || rawUnit.includes("غرام") || rawUnit === "gr") unitType = "gram";
					else if (rawUnit.includes("liter") || rawUnit.includes("لتر") || rawUnit.includes("litre")) unitType = "liter";
					else if (rawUnit.includes("box") || rawUnit.includes("كرتون") || rawUnit.includes("علبة")) unitType = "box";
					return {
						raw: row,
						name: name || `منتج مستورد ${idx + 1}`,
						nameEn,
						barcode,
						sku,
						categoryName,
						price,
						costPrice,
						stock,
						lowStockThreshold,
						unitType,
						isValid: issues.length === 0,
						validationIssues: issues,
						isBarcodeGenerated
					};
				});
				setParsedRows(parsed);
				setDiscoveredCategories(Array.from(newDiscoveredCategories));
				setStep("preview");
				playSound("beep");
			} catch (err) {
				playSound("error");
				setUploadError(isAr ? `حدث خطأ أثناء قراءة الملف: ${err.message}` : `Error reading file: ${err.message}`);
			} finally {
				setIsProcessing(false);
			}
		};
		reader.readAsBinaryString(file);
	};
	const handleExecuteImport = () => {
		if (parsedRows.length === 0) return;
		setIsProcessing(true);
		const catMap = /* @__PURE__ */ new Map();
		categories.forEach((c) => {
			catMap.set(c.name.trim().toLowerCase(), c.id);
			if (c.nameEn) catMap.set(c.nameEn.trim().toLowerCase(), c.id);
		});
		const newCategoriesToCreate = [];
		const colors = [
			"#059669",
			"#2563EB",
			"#D97706",
			"#DC2626",
			"#7C3AED",
			"#DB2777",
			"#0D9488"
		];
		discoveredCategories.forEach((catName, idx) => {
			if (!catMap.has(catName.trim().toLowerCase())) newCategoriesToCreate.push({
				name: catName.trim(),
				nameEn: catName.trim(),
				color: colors[idx % colors.length]
			});
		});
		const formattedProducts = parsedRows.map((item, idx) => {
			const assignedCatId = catMap.get(item.categoryName.trim().toLowerCase()) || `cat-import-${Date.now()}-${idx}`;
			return {
				name: item.name,
				nameEn: item.nameEn || item.name,
				barcode: item.barcode,
				sku: item.sku,
				categoryId: assignedCatId,
				price: item.price,
				costPrice: item.costPrice,
				stock: item.stock,
				lowStockThreshold: item.lowStockThreshold,
				unitType: item.unitType,
				color: colors[idx % colors.length],
				hasVariants: false
			};
		});
		const stats = importProductsBulk(formattedProducts, importMode, newCategoriesToCreate);
		setResultStats(stats);
		setIsProcessing(false);
		setStep("done");
		playSound("success");
		if (onSuccess) onSuccess(stats);
	};
	const filteredPreview = parsedRows.filter((p) => {
		if (filterValidOnly && !p.isValid) return false;
		if (!searchPreview) return true;
		const q = searchPreview.toLowerCase();
		return p.name.toLowerCase().includes(q) || p.barcode.includes(q) || p.categoryName.toLowerCase().includes(q);
	});
	const validCount = parsedRows.filter((r) => r.isValid).length;
	parsedRows.filter((r) => !r.isValid || r.isBarcodeGenerated).length;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full h-[90vh] shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-slate-900/50",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
							className: "font-extrabold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "استيراد قائمة المنتجات والمخزون" : "Bulk Product & Stock Import" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400",
								children: "Excel & CSV"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-500",
							children: isAr ? "رفع آلاف السلع بضغطة زر وتحديث أسعار ومخزون بقالة صفرو للمواد الغذائية" : "Fast onboarding for thousands of grocery items with live validation"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						onClick: onClose,
						className: "w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-5 h-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-6 space-y-5",
					children: [
						step === "upload" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-6",
							children: [
								uploadError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									role: "alert",
									className: "p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: uploadError })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setUploadError(null),
										className: "p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/50",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "p-2 bg-emerald-600 text-white rounded-xl shrink-0 mt-0.5",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white",
											children: isAr ? "تحميل نموذج إكسل جاهز ومُعبأ بأمثلة سلع مغربية" : "Download Sample Grocery Template"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
											children: isAr ? "نموذج يحتوي على الأعمدة الصحيحة (الاسم، الباركود، الفئة، السعر، التكلفة، المخزون، الوحدة)." : "Pre-formatted spreadsheet with column headers ready to fill."
										})] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											onClick: () => handleDownloadTemplate("xlsx"),
											className: "px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs hover:shadow transition-all flex items-center gap-1.5 active:scale-95",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تحميل Excel (.xlsx)" : "Download Excel" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											onClick: () => handleDownloadTemplate("csv"),
											className: "px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold hover:bg-slate-50 transition-all flex items-center gap-1",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "CSV" })
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									onDragOver: (e) => e.preventDefault(),
									onDrop: handleDrop,
									onClick: () => fileInputRef.current?.click(),
									className: "border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-3xl p-8 sm:p-12 text-center flex flex-col items-center justify-center cursor-pointer transition-all bg-slate-50/50 dark:bg-slate-900/50 hover:bg-emerald-50/20 group",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "file",
											ref: fileInputRef,
											onChange: handleFileUpload,
											accept: ".xlsx, .xls, .csv",
											className: "hidden"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-xs",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-8 h-8" })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
											className: "font-extrabold text-sm sm:text-base text-slate-900 dark:text-white mb-1",
											children: isAr ? "اسحب ملف الإكسل أو اضغط لاختياره من جهازك" : "Drag & drop Excel or CSV file here"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-400 max-w-sm mb-4",
											children: isAr ? "يدعم الملفات بصيغة (.xlsx, .xls, .csv) حتى آلاف المنتجات مع التعرف التلقائي الذكي على العناوين" : "Supports .xlsx, .xls, and .csv files with auto-detected column headers"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold group-hover:bg-emerald-600 transition-colors",
											children: isAr ? "استعراض الملفات..." : "Browse files..."
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Info, { className: "w-4 h-4 text-emerald-600" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "كيف يعمل الاستيراد التلقائي الذكي؟" : "How does auto-mapping work?" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
										className: "text-[11px] text-slate-500 dark:text-slate-400 space-y-1 list-disc list-inside leading-relaxed",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: isAr ? "يتعرف النظام تلقائياً على الأعمدة باللغة العربية، الفرنسية أو الإنجليزية (الاسم، الباركود، الفئة، السعر...)." : "Headers in Arabic, French, and English are detected automatically." }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: isAr ? "في حال عدم وجود باركود لأحد السلع، يقوم النظام بتوليد كود باركود مغربي فريد تلقائياً." : "Missing barcodes are automatically generated." }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: isAr ? "الفئات غير الموجودة مسبقاً في نقطة البيع يتم إنشاؤها وإضافتها وتلوينها تلقائياً." : "New categories are automatically created and assigned." }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: isAr ? "تحديث فوري لأرصدة وحركات المخزون (Stock Movements) مع تسجيل سبب الاستيراد." : "Creates stock audit records with date and reason." })
										]
									})]
								})
							]
						}),
						step === "preview" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] text-slate-400 font-semibold",
													children: isAr ? "إجمالي السلع بالملف" : "Total Items"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5",
													children: parsedRows.length
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] text-slate-400 truncate mt-0.5",
													children: [
														fileName,
														" (",
														fileSize,
														")"
													]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold",
													children: isAr ? "سلع جاهزة ومكتملة" : "Ready to Import"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-lg font-black text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5",
													children: validCount
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] text-emerald-600 mt-0.5",
													children: isAr ? "بيانات مطابقة 100%" : "100% Valid"
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 bg-blue-50 dark:bg-blue-950/40 rounded-2xl border border-blue-200 dark:border-blue-800",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] text-blue-700 dark:text-blue-300 font-semibold",
													children: isAr ? "التصنيفات المكتشفة" : "Categories Found"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-lg font-black text-blue-700 dark:text-blue-300 tabular-nums mt-0.5",
													children: discoveredCategories.length
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[10px] text-blue-600 truncate mt-0.5",
													children: [discoveredCategories.slice(0, 2).join("، "), "..."]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-800",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[11px] text-amber-700 dark:text-amber-400 font-semibold",
													children: isAr ? "توليد باركود تلقائي" : "Auto Barcodes"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-lg font-black text-amber-700 dark:text-amber-400 tabular-nums mt-0.5",
													children: parsedRows.filter((r) => r.isBarcodeGenerated).length
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "text-[10px] text-amber-600 mt-0.5",
													children: isAr ? "تم سد الفراغات" : "Assigned unique IDs"
												})
											]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-bold text-slate-800 dark:text-slate-200",
										children: isAr ? "اختر طريقة معالجة المخزون الحالي:" : "Select Import Mode:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setImportMode("merge"),
												className: `p-3 rounded-xl border text-left rtl:text-right transition-all flex flex-col justify-between ${importMode === "merge" ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-600/30" : "border-slate-200 dark:border-slate-700 hover:border-slate-300"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between mb-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-extrabold text-xs",
														children: isAr ? "دمج وتحديث (مُستحسن)" : "Merge & Update"
													}), importMode === "merge" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-slate-500 leading-tight",
													children: isAr ? "تحديث أسعار ورصيد السلع الموجودة بالباركود، وإضافة السلع الجديدة" : "Update existing products and insert new ones"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setImportMode("append"),
												className: `p-3 rounded-xl border text-left rtl:text-right transition-all flex flex-col justify-between ${importMode === "append" ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-600/30" : "border-slate-200 dark:border-slate-700 hover:border-slate-300"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between mb-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-extrabold text-xs",
														children: isAr ? "إضافة كأصناف جديدة" : "Append Only"
													}), importMode === "append" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-emerald-600" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-slate-500 leading-tight",
													children: isAr ? "إدراج كافة سلع الملف كمنتجات جديدة دون المساس بالمخزون الحالي" : "Keep all current products and append all imported items"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setImportMode("replace"),
												className: `p-3 rounded-xl border text-left rtl:text-right transition-all flex flex-col justify-between ${importMode === "replace" ? "border-rose-600 bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 ring-2 ring-rose-600/30" : "border-slate-200 dark:border-slate-700 hover:border-slate-300"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between mb-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-extrabold text-xs text-rose-600",
														children: isAr ? "استبدال المخزون بالكامل" : "Replace All"
													}), importMode === "replace" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4 text-rose-600" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-slate-500 leading-tight",
													children: isAr ? "مسح المنتجات الحالية واستبدالها بالكامل بملف الإكسل (للبدء من الصفر)" : "Wipe current products and replace with this imported list"
												})]
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative flex-1 max-w-sm",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "absolute right-3 rtl:right-3 rtl:left-auto left-3 rtl:right-auto top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: searchPreview,
											onChange: (e) => setSearchPreview(e.target.value),
											placeholder: isAr ? "بحث سريع في المعاينة..." : "Search preview rows...",
											className: "w-full py-1.5 px-8 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setFilterValidOnly(!filterValidOnly),
											className: `px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${filterValidOnly ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold" : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"}`,
											children: isAr ? "عرض السلع الصالحة فقط" : "Valid only"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setStep("upload"),
											className: "px-3 py-1.5 text-xs text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white font-semibold",
											children: isAr ? "اختيار ملف آخر" : "Change File"
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden max-h-72 overflow-y-auto",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
										className: "w-full text-right rtl:text-right text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
											className: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold sticky top-0 z-10",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "p-2.5",
													children: "#"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "p-2.5",
													children: isAr ? "اسم المنتج" : "Product Name"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "p-2.5",
													children: isAr ? "الباركود" : "Barcode"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "p-2.5",
													children: isAr ? "الفئة" : "Category"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "p-2.5",
													children: isAr ? "سعر البيع" : "Price"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "p-2.5",
													children: isAr ? "التكلفة" : "Cost"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "p-2.5",
													children: isAr ? "الكمية" : "Stock"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "p-2.5",
													children: isAr ? "الوحدة" : "Unit"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
													className: "p-2.5",
													children: isAr ? "الحالة" : "Status"
												})
											] })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
											className: "divide-y divide-slate-100 dark:divide-slate-800",
											children: filteredPreview.slice(0, 100).map((row, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
												className: "hover:bg-slate-50/60 dark:hover:bg-slate-800/40",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 font-mono text-[11px] text-slate-400",
														children: idx + 1
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 font-bold text-slate-900 dark:text-white max-w-[200px] truncate",
														children: row.name
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "p-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300",
														children: [row.barcode, row.isBarcodeGenerated && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "ms-1 px-1 py-0.2 rounded text-[9px] bg-amber-100 text-amber-700 font-sans",
															children: isAr ? "آلي" : "auto"
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 text-slate-600 dark:text-slate-300",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-md font-medium text-[11px]",
															children: row.categoryName
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
														className: "p-2.5 font-extrabold text-slate-900 dark:text-white tabular-nums",
														children: [
															row.price.toFixed(2),
															" ",
															currencySymbol
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 font-mono text-slate-500 tabular-nums",
														children: row.costPrice.toFixed(2)
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 font-bold tabular-nums",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: row.stock <= row.lowStockThreshold ? "text-amber-600" : "text-emerald-600",
															children: row.stock
														})
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5 text-slate-500 text-[11px]",
														children: row.unitType
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
														className: "p-2.5",
														children: row.isValid ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "سليم" : "Valid" })]
														}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-1 text-[10px] font-bold text-rose-600",
															title: row.validationIssues.join(" - "),
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تنبيه" : "Issue" })]
														})
													})
												]
											}, idx))
										})]
									})
								}),
								filteredPreview.length > 100 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-[11px] text-slate-400 text-center",
									children: isAr ? `يتم عرض أول 100 منتج من أصل ${filteredPreview.length} منتج.` : `Showing first 100 of ${filteredPreview.length} items.`
								})
							]
						}),
						step === "done" && resultStats && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "py-8 text-center space-y-5 animate-in zoom-in-95 duration-200",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-lg",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-10 h-10" })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-xl font-black text-slate-900 dark:text-white",
									children: isAr ? "تم استيراد قائمة المنتجات والمخزون بنجاح!" : "Products Imported Successfully!"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 mt-1 max-w-md mx-auto",
									children: isAr ? "أصبحت السلع جاهزة الآن للبيع المباشر عبر الكاشير، مسح الباركود، وإدارة المخزون والتنبيهات." : "The items are immediately available in the POS register, barcode scanner, and inventory ledger."
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-3 gap-4 max-w-lg mx-auto",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs text-emerald-700 dark:text-emerald-400 font-semibold",
												children: isAr ? "أصناف مضافة" : "Added"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-2xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums mt-1",
												children: ["+", resultStats.added]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-4 bg-blue-50 dark:bg-blue-950/40 rounded-2xl border border-blue-200 dark:border-blue-800",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs text-blue-700 dark:text-blue-300 font-semibold",
												children: isAr ? "أصناف محدثة" : "Updated"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-2xl font-black text-blue-700 dark:text-blue-300 tabular-nums mt-1",
												children: resultStats.updated
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-4 bg-purple-50 dark:bg-purple-950/40 rounded-2xl border border-purple-200 dark:border-purple-800",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs text-purple-700 dark:text-purple-300 font-semibold",
												children: isAr ? "فئات جديدة" : "Categories"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-2xl font-black text-purple-700 dark:text-purple-300 tabular-nums mt-1",
												children: ["+", resultStats.categoriesCreated]
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "pt-4 flex items-center justify-center gap-3",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: onClose,
										className: "px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all active:scale-95",
										children: isAr ? "إغلاق والعودة لنقطة البيع" : "Back to POS"
									})
								})
							]
						})
					]
				}),
				step === "preview" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex items-center justify-between shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setStep("upload"),
						className: "px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100",
						children: isAr ? "رجوع" : "Back"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: handleExecuteImport,
						disabled: isProcessing || parsedRows.length === 0,
						className: "px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-xs shadow-md hover:shadow transition-all flex items-center gap-2 active:scale-95",
						children: isProcessing ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-4 h-4 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "جاري الاستيراد والتحديث..." : "Importing..." })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `تأكيد استيراد (${parsedRows.length}) منتج الآن` : `Confirm Import (${parsedRows.length}) Items` })] })
					})]
				})
			]
		})
	});
};
export { ImportProductsModal as t };
