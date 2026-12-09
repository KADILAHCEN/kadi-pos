import { t as require_src } from "./vendor-ocr-4GTQT3VP.js";
// src/utils/offlineInvoiceOcr.ts
var import_src = require_src();
/**
* Loads a Blob or Data URL into a decoded HTMLImageElement.
*/
var loadBlobToImage = (blobOrDataUrl) => new Promise((resolve, reject) => {
	const decode = (src) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => reject(/* @__PURE__ */ new Error("تعذر فتح الصورة"));
		img.src = src;
	};
	if (typeof blobOrDataUrl === "string") {
		decode(blobOrDataUrl);
		return;
	}
	const reader = new FileReader();
	reader.onerror = () => reject(/* @__PURE__ */ new Error("تعذر قراءة ملف الصورة"));
	reader.onload = () => decode(String(reader.result || ""));
	reader.readAsDataURL(blobOrDataUrl);
});
/**
* Pure client-side Laplacian variance & local gradient blur detector.
* Runs entirely offline on a scaled 420px canvas in ~15ms.
*/
function assessImageSharpness(img) {
	const targetW = 420;
	const aspect = (img.height || 1) / Math.max(1, img.width || 1);
	const w = Math.max(80, Math.min(targetW, img.width || targetW));
	const h = Math.max(80, Math.round(w * aspect));
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");
	if (!ctx) return {
		isBlurry: false,
		sharpnessScore: 200,
		meanLuminance: 128,
		contrastStd: 40,
		reason: "ok"
	};
	ctx.drawImage(img, 0, 0, w, h);
	const { data } = ctx.getImageData(0, 0, w, h);
	const gray = new Float32Array(w * h);
	let lumSum = 0;
	for (let i = 0; i < w * h; i++) {
		const p = i * 4;
		const y = .299 * data[p] + .587 * data[p + 1] + .114 * data[p + 2];
		gray[i] = y;
		lumSum += y;
	}
	const meanLuminance = lumSum / (w * h);
	let lumVarSum = 0;
	for (let i = 0; i < gray.length; i++) {
		const d = gray[i] - meanLuminance;
		lumVarSum += d * d;
	}
	const contrastStd = Math.sqrt(lumVarSum / gray.length);
	const startX = Math.max(2, Math.floor(w * .12));
	const endX = Math.min(w - 2, Math.ceil(w * .88));
	const startY = Math.max(2, Math.floor(h * .12));
	const endY = Math.min(h - 2, Math.ceil(h * .88));
	let lapSum = 0;
	let lapSqSum = 0;
	let count = 0;
	for (let y = startY; y < endY; y++) {
		const rowOff = y * w;
		for (let x = startX; x < endX; x++) {
			const idx = rowOff + x;
			const lap = gray[idx - 1] + gray[idx + 1] + gray[idx - w] + gray[idx + w] - 4 * gray[idx];
			lapSum += lap;
			lapSqSum += lap * lap;
			count++;
		}
	}
	const lapMean = count > 0 ? lapSum / count : 0;
	const lapVariance = count > 0 ? lapSqSum / count - lapMean * lapMean : 0;
	const isTooDarkOrFlat = meanLuminance < 28 || contrastStd < 12;
	const isBlurry = lapVariance < 85 || isTooDarkOrFlat;
	canvas.width = 0;
	canvas.height = 0;
	return {
		isBlurry,
		sharpnessScore: Math.round(lapVariance),
		meanLuminance: Math.round(meanLuminance),
		contrastStd: Math.round(contrastStd),
		reason: isTooDarkOrFlat ? "dark" : isBlurry ? "blur" : "ok"
	};
}
var NORM_W = 10;
var NORM_H = 14;
var COMPILED_TEMPLATES = [
	{
		char: "0",
		rows: [
			"..######..",
			".########.",
			"###....###",
			"##......##",
			"##......##",
			"##......##",
			"##......##",
			"##......##",
			"##......##",
			"##......##",
			"##......##",
			"###....###",
			".########.",
			"..######.."
		]
	},
	{
		char: "0",
		rows: [
			"..######..",
			".###..###.",
			"##....###.",
			"##...####.",
			"##..##.##.",
			"##.##..##.",
			"####...##.",
			"###....##.",
			"##.....##.",
			"##.....##.",
			"##.....##.",
			"###...###.",
			".#######..",
			"..#####..."
		]
	},
	{
		char: "1",
		rows: [
			"....###...",
			"...####...",
			"..#####...",
			".######...",
			"...####...",
			"...####...",
			"...####...",
			"...####...",
			"...####...",
			"...####...",
			"...####...",
			"...####...",
			".########.",
			".########."
		]
	},
	{
		char: "1",
		rows: [
			"....##....",
			"...###....",
			"..####....",
			"....##....",
			"....##....",
			"....##....",
			"....##....",
			"....##....",
			"....##....",
			"....##....",
			"....##....",
			"....##....",
			"....##....",
			"....##...."
		]
	},
	{
		char: "2",
		rows: [
			".#######..",
			"#########.",
			"##.....##.",
			".......##.",
			".......##.",
			"......###.",
			".....###..",
			"....###...",
			"...###....",
			"..###.....",
			".###......",
			"###.......",
			"#########.",
			"#########."
		]
	},
	{
		char: "2",
		rows: [
			"..#####...",
			".#######..",
			"##....##..",
			"......##..",
			".....###..",
			"....###...",
			"...###....",
			"..###.....",
			".###......",
			"###.......",
			"##........",
			"##........",
			"########..",
			"########.."
		]
	},
	{
		char: "3",
		rows: [
			".#######..",
			"########..",
			"##....###.",
			"......###.",
			"......##..",
			"...#####..",
			"...#####..",
			"......###.",
			".......##.",
			".......##.",
			"##.....##.",
			"###...###.",
			".#######..",
			"..#####..."
		]
	},
	{
		char: "4",
		rows: [
			".....###..",
			"....####..",
			"...#####..",
			"..###.##..",
			".###..##..",
			"###...##..",
			"##....##..",
			"#########.",
			"#########.",
			"......##..",
			"......##..",
			"......##..",
			"......##..",
			"......##.."
		]
	},
	{
		char: "4",
		rows: [
			".##...##..",
			".##...##..",
			".##...##..",
			".##...##..",
			".##...##..",
			".##...##..",
			".########.",
			".########.",
			"......##..",
			"......##..",
			"......##..",
			"......##..",
			"......##..",
			"......##.."
		]
	},
	{
		char: "5",
		rows: [
			".########.",
			".########.",
			".##.......",
			".##.......",
			".#######..",
			".########.",
			"......###.",
			".......##.",
			".......##.",
			".......##.",
			"##.....##.",
			"###...###.",
			".#######..",
			"..#####..."
		]
	},
	{
		char: "6",
		rows: [
			"...#####..",
			"..#######.",
			".###......",
			"###.......",
			"##........",
			"########..",
			"#########.",
			"###...###.",
			"##.....##.",
			"##.....##.",
			"##.....##.",
			"###...###.",
			".#######..",
			"..#####..."
		]
	},
	{
		char: "7",
		rows: [
			"#########.",
			"#########.",
			"......###.",
			".....###..",
			".....##...",
			"....###...",
			"....##....",
			"...###....",
			"...##.....",
			"..###.....",
			"..##......",
			"..##......",
			"..##......",
			"..##......"
		]
	},
	{
		char: "7",
		rows: [
			"#########.",
			"#########.",
			".....###..",
			"....###...",
			"...###....",
			"..#######.",
			"..#######.",
			"...###....",
			"..###.....",
			"..##......",
			".###......",
			".##.......",
			".##.......",
			".##......."
		]
	},
	{
		char: "8",
		rows: [
			"..######..",
			".########.",
			"###....###",
			"##......##",
			"###....###",
			".########.",
			"..######..",
			".########.",
			"###....###",
			"##......##",
			"##......##",
			"###....###",
			".########.",
			"..######.."
		]
	},
	{
		char: "9",
		rows: [
			"..######..",
			".########.",
			"###....###",
			"##......##",
			"##......##",
			"###...####",
			".#########",
			"..#######.",
			".......##.",
			"......###.",
			".....###..",
			"...####...",
			".#####....",
			".####....."
		]
	}
].map((tpl) => {
	const vec = /* @__PURE__ */ new Float32Array(140);
	for (let y = 0; y < NORM_H; y++) {
		const line = tpl.rows[y] || "";
		for (let x = 0; x < NORM_W; x++) vec[y * NORM_W + x] = line[x] === "#" ? 1 : 0;
	}
	return {
		char: tpl.char,
		vec
	};
});
function classifyDigitGlyph(binary, imgW, box, lineHeight) {
	const bw = box.x1 - box.x0 + 1;
	const bh = box.y1 - box.y0 + 1;
	if (bw <= Math.max(5, lineHeight * .25) && bh <= Math.max(6, lineHeight * .28)) return {
		char: ".",
		score: .8
	};
	if (bh < Math.max(7, lineHeight * .32)) return null;
	const aspect = bw / bh;
	if (aspect > 1.45) return null;
	if (aspect < .34 && bh >= lineHeight * .45) {
		let fg = 0;
		for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) fg += binary[y * imgW + x];
		if (fg / (bw * bh) > .36) return {
			char: "1",
			score: .72
		};
	}
	const sample = /* @__PURE__ */ new Float32Array(140);
	let fgTotal = 0;
	for (let ty = 0; ty < NORM_H; ty++) {
		const sy0 = box.y0 + Math.floor(ty * bh / NORM_H);
		const sy1 = Math.max(sy0, box.y0 + Math.floor((ty + 1) * bh / NORM_H) - 1);
		for (let tx = 0; tx < NORM_W; tx++) {
			const sx0 = box.x0 + Math.floor(tx * bw / NORM_W);
			const sx1 = Math.max(sx0, box.x0 + Math.floor((tx + 1) * bw / NORM_W) - 1);
			let hits = 0;
			let area = 0;
			for (let y = sy0; y <= sy1; y++) for (let x = sx0; x <= sx1; x++) {
				hits += binary[y * imgW + x];
				area++;
			}
			const val = area > 0 ? hits / area : 0;
			sample[ty * NORM_W + tx] = val;
			if (val > .35) fgTotal++;
		}
	}
	if (fgTotal < 8) return null;
	let bestChar = "0";
	let bestScore = -1;
	for (const tpl of COMPILED_TEMPLATES) {
		let dot = 0;
		let normA = 0;
		let normB = 0;
		for (let i = 0; i < sample.length; i++) {
			const a = sample[i];
			const b = tpl.vec[i];
			dot += a * b;
			normA += a * a;
			normB += b * b;
		}
		const cosine = normA > 0 && normB > 0 ? dot / Math.sqrt(normA * normB) : 0;
		if (cosine > bestScore) {
			bestScore = cosine;
			bestChar = tpl.char;
		}
	}
	if (bestScore < .64) return null;
	return {
		char: bestChar,
		score: bestScore
	};
}
/**
* Pure offline OCR reader using `<canvas>` integral adaptive thresholding,
* horizontal row segmentation, glyph isolation, and local digit classification.
* Extracts quantities & prices even when offline or server AI is unreachable.
*/
function runOfflineInvoiceNumberOcr(img) {
	const scale = Math.min(1, 800 / Math.max(1, img.width || 1));
	const w = Math.max(120, Math.round((img.width || 1) * scale));
	const h = Math.max(120, Math.round((img.height || 1) * scale));
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");
	if (!ctx) return {
		rows: [],
		detectedTotal: 0,
		rawNumbersFound: 0,
		processedWidth: w,
		processedHeight: h,
		rowBandsFound: 0,
		avgConfidenceScore: 0,
		looksHandwritten: false
	};
	ctx.drawImage(img, 0, 0, w, h);
	const { data } = ctx.getImageData(0, 0, w, h);
	const gray = new Float32Array(w * h);
	const integral = new Float64Array(w * h);
	for (let y = 0; y < h; y++) {
		let rowSum = 0;
		for (let x = 0; x < w; x++) {
			const idx = y * w + x;
			const p = idx * 4;
			const lum = .299 * data[p] + .587 * data[p + 1] + .114 * data[p + 2];
			gray[idx] = lum;
			rowSum += lum;
			integral[idx] = (y > 0 ? integral[(y - 1) * w + x] : 0) + rowSum;
		}
	}
	const binary = new Uint8Array(w * h);
	const winR = Math.max(10, Math.floor(w / 24));
	const sensitivity = .87;
	const darkPixelMinContrast = 12;
	for (let y = 0; y < h; y++) {
		const y1 = Math.max(0, y - winR);
		const y2 = Math.min(h - 1, y + winR);
		for (let x = 0; x < w; x++) {
			const x1 = Math.max(0, x - winR);
			const x2 = Math.min(w - 1, x + winR);
			const area = (x2 - x1 + 1) * (y2 - y1 + 1);
			const localMean = (integral[y2 * w + x2] - (y1 > 0 ? integral[(y1 - 1) * w + x2] : 0) - (x1 > 0 ? integral[y2 * w + (x1 - 1)] : 0) + (y1 > 0 && x1 > 0 ? integral[(y1 - 1) * w + (x1 - 1)] : 0)) / area;
			const val = gray[y * w + x];
			binary[y * w + x] = val < localMean * sensitivity && localMean - val > darkPixelMinContrast ? 1 : 0;
		}
	}
	const rowCounts = new Int32Array(h);
	for (let y = 0; y < h; y++) {
		let c = 0;
		const off = y * w;
		for (let x = 0; x < w; x++) c += binary[off + x];
		rowCounts[y] = c;
	}
	const minRowInk = Math.max(4, Math.floor(w * .008));
	const rowBands = [];
	let inBand = false;
	let bandStart = 0;
	for (let y = 0; y < h; y++) if (rowCounts[y] >= minRowInk) {
		if (!inBand) {
			inBand = true;
			bandStart = y;
		}
	} else if (inBand) {
		const bandH = y - bandStart;
		if (bandH >= 8 && bandH <= Math.floor(h * .14)) rowBands.push({
			y0: Math.max(0, bandStart - 2),
			y1: Math.min(h - 1, y + 1)
		});
		inBand = false;
	}
	const rows = [];
	let rawNumbersFound = 0;
	let detectedTotal = 0;
	let scoreSum = 0;
	let scoreCount = 0;
	for (let bIdx = 0; bIdx < rowBands.length && rows.length < 30; bIdx++) {
		const band = rowBands[bIdx];
		const bh = band.y1 - band.y0 + 1;
		const colCounts = new Int32Array(w);
		for (let x = 0; x < w; x++) {
			let c = 0;
			for (let y = band.y0; y <= band.y1; y++) c += binary[y * w + x];
			colCounts[x] = c;
		}
		const rawGlyphs = [];
		let gx0 = -1;
		for (let x = 0; x < w; x++) if (colCounts[x] > 0) {
			if (gx0 === -1) gx0 = x;
		} else if (gx0 !== -1) {
			let minY = band.y1;
			let maxY = band.y0;
			for (let y = band.y0; y <= band.y1; y++) for (let px = gx0; px < x; px++) if (binary[y * w + px]) {
				if (y < minY) minY = y;
				if (y > maxY) maxY = y;
			}
			if (maxY >= minY) rawGlyphs.push({
				x0: gx0,
				x1: x - 1,
				y0: minY,
				y1: maxY
			});
			gx0 = -1;
		}
		const gapLimit = Math.max(4, Math.round(bh * .42));
		const numericTokens = [];
		let curChars = [];
		const flushToken = () => {
			if (curChars.length === 0) return;
			const str = curChars.map((c) => c.ch).join("").replace(/^\.+|\.+$/g, "");
			const avgScore = curChars.reduce((s, c) => s + c.score, 0) / curChars.length;
			const digitsOnly = str.replace(/\./g, "");
			if (/^\d{1,5}(\.\d{1,2})?$/.test(str) && digitsOnly.length <= 6) {
				const val = parseFloat(str);
				if (Number.isFinite(val) && val > 0 && val < 5e4) {
					const centerX = (curChars[0].x0 + curChars[curChars.length - 1].x1) / 2;
					numericTokens.push({
						value: val,
						avgScore,
						raw: str,
						centerX
					});
				}
			}
			curChars = [];
		};
		for (const g of rawGlyphs) {
			const cls = classifyDigitGlyph(binary, w, g, bh);
			if (!cls) {
				flushToken();
				continue;
			}
			if (curChars.length > 0) {
				const prev = curChars[curChars.length - 1];
				if (g.x0 - prev.x1 > gapLimit) flushToken();
			}
			curChars.push({
				ch: cls.char,
				score: cls.score,
				x0: g.x0,
				x1: g.x1
			});
		}
		flushToken();
		if (numericTokens.length === 0) continue;
		rawNumbersFound += numericTokens.length;
		const nums = numericTokens.map((t) => t.value);
		const avgRowScore = numericTokens.reduce((s, t) => s + t.avgScore, 0) / numericTokens.length;
		scoreSum += avgRowScore;
		scoreCount += 1;
		let quantity = 1;
		let unitCost = 0;
		let lineTotal = 0;
		if (nums.length >= 3) {
			const tail = nums.slice(-3);
			if (Math.abs(tail[0] * tail[1] - tail[2]) <= Math.max(1, tail[2] * .15)) {
				quantity = tail[0];
				unitCost = tail[1];
				lineTotal = tail[2];
			} else {
				quantity = tail[0] <= 200 ? Math.max(1, tail[0]) : 1;
				unitCost = tail[1];
				lineTotal = tail[2];
			}
		} else if (nums.length === 2) {
			const [a, b] = nums;
			if (a <= 100 && Number.isInteger(a) && b >= a) {
				quantity = a;
				unitCost = b;
				lineTotal = Number((a * b).toFixed(2));
			} else if (b <= 100 && Number.isInteger(b) && a > b) {
				quantity = b;
				unitCost = a;
				lineTotal = Number((a * b).toFixed(2));
			} else {
				quantity = 1;
				unitCost = Math.max(a, b);
				lineTotal = unitCost;
			}
		} else {
			const n = nums[0];
			if (n <= 50 && Number.isInteger(n)) {
				quantity = n;
				unitCost = 0;
				lineTotal = 0;
			} else {
				quantity = 1;
				unitCost = n;
				lineTotal = n;
			}
		}
		let linePreviewDataUrl;
		try {
			const stripCanvas = document.createElement("canvas");
			stripCanvas.width = Math.min(w, 640);
			stripCanvas.height = Math.max(20, Math.min(64, bh + 6));
			const sCtx = stripCanvas.getContext("2d");
			if (sCtx) {
				sCtx.fillStyle = "#ffffff";
				sCtx.fillRect(0, 0, stripCanvas.width, stripCanvas.height);
				sCtx.drawImage(canvas, 0, Math.max(0, band.y0 - 2), w, Math.min(h - band.y0, bh + 4), 0, 0, stripCanvas.width, stripCanvas.height);
				linePreviewDataUrl = stripCanvas.toDataURL("image/jpeg", .72);
			}
			stripCanvas.width = 0;
			stripCanvas.height = 0;
		} catch {
			linePreviewDataUrl = void 0;
		}
		if (bIdx >= Math.floor(rowBands.length * .65) && lineTotal > detectedTotal) detectedTotal = lineTotal;
		rows.push({
			lineIndex: rows.length + 1,
			rawTextHint: numericTokens.map((t) => t.raw).join(" · "),
			quantity: Math.max(.5, Number(quantity.toFixed(2))),
			unitCost: Math.max(0, Number(unitCost.toFixed(2))),
			lineTotal: Math.max(0, Number(lineTotal.toFixed(2))),
			detectedNumbers: nums,
			confidence: avgRowScore >= .78 ? "medium" : "low",
			linePreviewDataUrl
		});
	}
	if (rows.length >= 3) {
		const last = rows[rows.length - 1];
		const sumBefore = rows.slice(0, -1).reduce((s, r) => s + (r.lineTotal || r.quantity * r.unitCost), 0);
		if (last.detectedNumbers.length === 1 && sumBefore > 0 && Math.abs(last.unitCost - sumBefore) <= Math.max(2, sumBefore * .12)) {
			detectedTotal = last.unitCost;
			rows.pop();
		}
	}
	canvas.width = 0;
	canvas.height = 0;
	const avgConfidenceScore = scoreCount > 0 ? Number((scoreSum / scoreCount).toFixed(2)) : 0;
	const looksHandwritten = rowBands.length > 0 && rows.length === 0 || rows.length > 0 && avgConfidenceScore > 0 && avgConfidenceScore < .74;
	return {
		rows,
		detectedTotal: Number(detectedTotal.toFixed(2)),
		rawNumbersFound,
		processedWidth: w,
		processedHeight: h,
		rowBandsFound: rowBands.length,
		avgConfidenceScore,
		looksHandwritten
	};
}
var tesseractWorkerPromise = null;
async function getTesseractWorker() {
	if (!tesseractWorkerPromise) tesseractWorkerPromise = (0, import_src.createWorker)([
		"ara",
		"fra",
		"eng"
	]).catch((err) => {
		tesseractWorkerPromise = null;
		throw err;
	});
	return tesseractWorkerPromise;
}
var IGNORED_INVOICE_LINE_REGEX = /(المجموع|الاجمالي|الإجمالي|الصافي|الباقي|الضريبة|تاريخ|فاتورة|توصيل|هاتف|شكراً|شكرا|توقيع|طابع|السجل|total|sous[\s-]*total|net\s*[aà]\s*payer|tva|ttc|\bht\b|remise|esp[eè]ces|monnaie|rendu|merci|client|fournisseur|produit|facture|ticket|caisse|adresse|marrakech|sefrou|hanout|el\s*kadi|hay\s*jdid|payer|signature|cachet|\btel\b|\bgsm\b|\bice\b|cnss|patente|\brc\b|\bdate\b)/i;
function detectUnitFromItemName(name) {
	const lower = name.toLowerCase();
	if (/(?:\bkg\b|كيلو|كلغ|كغ)/i.test(lower)) return "kg";
	if (/(?:\b\d*\s*l\b|\bltr\b|\blitre\b|لتر|ليتر)/i.test(lower)) return "liter";
	if (/(?:\b\d*\s*gr?\b|غرام)/i.test(lower)) return "gram";
	return "piece";
}
function extractIsoDateFromLine(line) {
	const dmy = line.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2}|\d{2})\b/);
	if (dmy) {
		const day = dmy[1].padStart(2, "0");
		const month = dmy[2].padStart(2, "0");
		const rawYear = dmy[3];
		const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
		const mNum = Number(month);
		const dNum = Number(day);
		if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) return `${year}-${month}-${day}`;
	}
	const ymd = line.match(/\b(20\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
	if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, "0")}-${ymd[3].padStart(2, "0")}`;
}
/**
* Parses raw OCR text (Arabic / French / English) into structured invoice items + supplier metadata (ICE, RC, Date).
* Automatically merges duplicate item names by summing their quantities.
*/
function parseTesseractInvoiceText(text) {
	const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
	const mergedByName = /* @__PURE__ */ new Map();
	let detectedTotal = 0;
	let supplierHint;
	let supplierIce;
	let supplierRc;
	let invoiceDate;
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (!supplierIce) {
			const iceMatch = line.match(/\b(?:ice|i\.c\.e)\s*[:#\-]?\s*(\d[\d\s\-]{10,20}\d)/i) || line.match(/\b(00\d{13})\b/);
			if (iceMatch) {
				const cleanIce = iceMatch[1].replace(/\D/g, "");
				if (cleanIce.length >= 12 && cleanIce.length <= 18) supplierIce = cleanIce;
			}
		}
		if (!supplierRc) {
			const rcMatch = line.match(/\b(?:rc|r\.c)\s*[:#\-]?\s*([A-Za-z0-9\u0600-\u06FF\-\/\s]{2,28})/i);
			if (rcMatch) {
				const cleanRc = rcMatch[1].replace(/\s+/g, " ").trim();
				if (cleanRc.length >= 2) supplierRc = cleanRc;
			}
		}
		if (!invoiceDate) {
			const foundDate = extractIsoDateFromLine(line);
			if (foundDate) invoiceDate = foundDate;
		}
		const normalizedLine = line.replace(/(\d),(\d)/g, "$1.$2");
		const rawNums = normalizedLine.match(/\d+(?:\.\d+)?/g);
		if (!rawNums && i <= 3 && !supplierHint) {
			const cleanHeader = line.replace(/[|:;_~`#*]+/g, " ").trim();
			if (cleanHeader.length >= 3 && !IGNORED_INVOICE_LINE_REGEX.test(cleanHeader)) supplierHint = cleanHeader.slice(0, 60);
			continue;
		}
		if (!rawNums || rawNums.length === 0) continue;
		if (extractIsoDateFromLine(line) && rawNums.length <= 3 && !/kg|l\b|pcs/i.test(line)) continue;
		const nums = rawNums.map((n) => parseFloat(n)).filter((n) => Number.isFinite(n) && n > 0 && n < 1e5);
		if (nums.length === 0) continue;
		if (/(المجموع|الاجمالي|الإجمالي|total|ttc|net\s*[aà]\s*payer)/i.test(line)) {
			const candidate = nums[nums.length - 1];
			if (candidate > detectedTotal) detectedTotal = candidate;
			continue;
		}
		if (IGNORED_INVOICE_LINE_REGEX.test(line)) continue;
		const name = normalizedLine.replace(/\d+(?:\.\d+)?/g, " ").replace(/\b(dh|dhs|mad|x|pcs|pc|u)\b/gi, " ").replace(/[|\-:_/*.,+=[\]()]+/g, " ").replace(/\s+/g, " ").trim();
		if (name.length < 2) continue;
		let quantity = 1;
		let unitCost = 0;
		let lineTotal = 0;
		if (nums.length >= 3) {
			const tail = nums.slice(-3);
			if (Math.abs(tail[0] * tail[1] - tail[2]) <= Math.max(1, tail[2] * .15)) {
				quantity = tail[0];
				unitCost = tail[1];
				lineTotal = tail[2];
			} else {
				quantity = tail[0] < 100 ? Math.max(1, tail[0]) : 1;
				unitCost = tail[1];
				lineTotal = tail[2];
			}
		} else if (nums.length === 2) {
			const [first, second] = nums;
			if (first < 100 && Number.isInteger(first)) {
				quantity = Math.max(1, first);
				unitCost = second;
				lineTotal = Number((quantity * unitCost).toFixed(2));
			} else if (second < 100 && Number.isInteger(second) && first > second) {
				quantity = Math.max(1, second);
				unitCost = first;
				lineTotal = Number((quantity * unitCost).toFixed(2));
			} else {
				quantity = 1;
				unitCost = second;
				lineTotal = second;
			}
		} else {
			quantity = 1;
			unitCost = nums[0];
			lineTotal = nums[0];
		}
		const unitType = detectUnitFromItemName(name);
		const key = name.toLowerCase();
		const existing = mergedByName.get(key);
		if (existing) {
			existing.quantity = Number((existing.quantity + quantity).toFixed(3));
			if (unitCost > 0) existing.unitCost = unitCost;
			existing.lineTotal = Number((existing.quantity * existing.unitCost).toFixed(2));
		} else mergedByName.set(key, {
			name,
			quantity: Number(quantity.toFixed(3)),
			unitCost: Number(unitCost.toFixed(2)),
			lineTotal: Number(lineTotal.toFixed(2)),
			unitType
		});
	}
	return {
		items: Array.from(mergedByName.values()),
		detectedTotal: Number(detectedTotal.toFixed(2)),
		supplierHint,
		supplierIce,
		supplierRc,
		invoiceDate
	};
}
/**
* Runs Tesseract.js ('ara' + 'fra' + 'eng') on an invoice photo or data URL.
*/
async function runTesseractInvoiceOcr(imageInput) {
	const rawText = (await (await getTesseractWorker()).recognize(imageInput))?.data?.text || "";
	const parsed = parseTesseractInvoiceText(rawText);
	return {
		rawText,
		items: parsed.items,
		detectedTotal: parsed.detectedTotal,
		supplierHint: parsed.supplierHint,
		supplierIce: parsed.supplierIce,
		supplierRc: parsed.supplierRc,
		invoiceDate: parsed.invoiceDate
	};
}
var REMISE_OCR_BLACKLIST = [
	"TOTAL",
	"BRUT",
	"NET A PAYER",
	"TVA",
	"TIMBRE",
	"DROIT",
	"FRAIS",
	"VENDEUR",
	"MONTANT",
	"TTC",
	"HT",
	"REMISE",
	"SOLDE"
];
function isRemiseBlacklistedName(name) {
	const upper = (name || "").toUpperCase().trim();
	if (!upper) return false;
	return REMISE_OCR_BLACKLIST.some((term) => upper.includes(term));
}
var KNOWN_REMISE_PRODUCTS = [
	{
		key: "LEVURE",
		name: "LEVURE IDEAL 100 SAC"
	},
	{
		key: "CACAO",
		name: "CACAO SPECIAL"
	},
	{
		key: "VANIL",
		name: "SUCRE VANILLINE"
	},
	{
		key: "ETUI",
		name: "ETUI SUCRE"
	},
	{
		key: "SUCRE",
		name: "SUCRE"
	},
	{
		key: "FARINE",
		name: "FARINE"
	},
	{
		key: "HUILE",
		name: "HUILE"
	}
];
function parseRemiseInvoiceText(text) {
	const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 3);
	const upperAll = text.toUpperCase();
	let companyHint;
	if (upperAll.includes("IDEAL")) companyHint = "IDEAL";
	const vendorMatch = text.match(/Vendeur\s*:?\s*([A-ZÀ-Ÿ][A-ZÀ-Ÿ\s]{2,40})/i);
	const vendor = vendorMatch ? vendorMatch[1].replace(/\s+/g, " ").trim() : void 0;
	const codeMatch = text.match(/\b(E\d{2,3})\b/i);
	const vendorCode = codeMatch ? codeMatch[1].toUpperCase() : void 0;
	const numMatch = text.match(/\b(70\d{8,})\b/) || text.match(/(?:Facture|Bon|BL|N°)\s*[:#\-]?\s*([A-Z0-9\-\/]{5,20})/i);
	const invoiceNumber = numMatch ? numMatch[1].trim() : void 0;
	const products = [];
	for (const line of lines) {
		const upper = line.toUpperCase();
		if (isRemiseBlacklistedName(upper)) continue;
		if (upper.includes("CLIENT") || upper.includes("KADI") || upper.includes("COMMANDE") || upper.includes("DATE")) continue;
		const rawNums = line.match(/(\d+[.,]\d+|\d+)/g);
		if (!rawNums || rawNums.length < 2) continue;
		const cleanName = line.replace(/[\d.,]+/g, " ").replace(/[^A-Za-zÀ-ÿ\u0600-\u06FF ]/g, " ").replace(/\s+/g, " ").trim();
		if (cleanName.length < 3 || isRemiseBlacklistedName(cleanName)) continue;
		const parsedNums = rawNums.map((n) => parseFloat(n.replace(",", "."))).filter((n) => Number.isFinite(n) && n > 0 && n < 5e4);
		if (parsedNums.length < 2) continue;
		const brut = parsedNums[parsedNums.length - 2];
		const net = parsedNums[parsedNums.length - 1];
		const first = parsedNums[0];
		const qty = parsedNums.length >= 3 && Number.isInteger(first) && first > 0 && first < 500 ? first : 1;
		if (brut > 0 && net > 0 && brut >= net && brut < 25e3) products.push({
			name: cleanName.toUpperCase(),
			qty,
			brut: Number(brut.toFixed(2)),
			net: Number(net.toFixed(2))
		});
	}
	if (products.length === 0) {
		for (const k of KNOWN_REMISE_PRODUCTS) if (upperAll.includes(k.key)) products.push({
			name: k.name,
			qty: 1,
			brut: 0,
			net: 0
		});
	}
	const deduped = products.filter((p, idx) => products.findIndex((other) => other.name === p.name) === idx);
	return {
		companyHint,
		vendor,
		vendorCode,
		invoiceNumber,
		items: deduped
	};
}
async function runRemiseInvoiceOcr(imageInput, onProgress) {
	onProgress?.(15);
	const worker = await getTesseractWorker();
	onProgress?.(55);
	const ret = await worker.recognize(imageInput);
	onProgress?.(95);
	const rawText = ret?.data?.text || "";
	const parsed = parseRemiseInvoiceText(rawText);
	onProgress?.(100);
	return {
		rawText,
		...parsed
	};
}
export { parseTesseractInvoiceText as a, runTesseractInvoiceOcr as c, loadBlobToImage as i, detectUnitFromItemName as n, runOfflineInvoiceNumberOcr as o, isRemiseBlacklistedName as r, runRemiseInvoiceOcr as s, assessImageSharpness as t };
