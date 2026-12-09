import { o as __toESM } from "./rolldown-runtime-DpEnGzO4.js";
import { y as require_react } from "./vendor-charts-BU-Lo5Ub.js";
import { At as Maximize2, E as Tag, Gn as CircleCheck, Ln as Clock, N as Sparkles, O as Sun, R as ShoppingBag, St as Monitor, Tt as Minimize2, p as User, xt as Moon } from "./vendor-ui-BYzNiyuv.js";
import { a as readStoredCustomerDisplaySnapshot, o as requestCustomerDisplaySync, t as CUSTOMER_DISPLAY_CHANNEL } from "./index-BVQnimW_.js";
import { t as require_jsx_runtime } from "./jsx-runtime-CtAnwN3H.js";
// src/components/pos/CustomerDisplayView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CustomerDisplayView = ({ liveSnapshotOverride, embedded = false }) => {
	const [snapshot, setSnapshot] = (0, import_react.useState)(() => liveSnapshotOverride || readStoredCustomerDisplaySnapshot());
	const [now, setNow] = (0, import_react.useState)(() => /* @__PURE__ */ new Date());
	const [darkDisplay, setDarkDisplay] = (0, import_react.useState)(true);
	const [isFullscreen, setIsFullscreen] = (0, import_react.useState)(false);
	const containerRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (liveSnapshotOverride) setSnapshot(liveSnapshotOverride);
	}, [liveSnapshotOverride]);
	(0, import_react.useEffect)(() => {
		if (liveSnapshotOverride) return;
		requestCustomerDisplaySync();
		let channel = null;
		if (typeof BroadcastChannel !== "undefined") {
			channel = new BroadcastChannel(CUSTOMER_DISPLAY_CHANNEL);
			channel.onmessage = (event) => {
				const data = event.data;
				if (data?.type === "DISPLAY_UPDATE" && data.payload) setSnapshot(data.payload);
			};
		}
		const handleStorage = (e) => {
			if (e.key === "kadi_pos_customer_display_snapshot" && e.newValue) try {
				setSnapshot(JSON.parse(e.newValue));
			} catch {}
		};
		window.addEventListener("storage", handleStorage);
		return () => {
			window.removeEventListener("storage", handleStorage);
			if (channel) channel.close();
		};
	}, [liveSnapshotOverride]);
	(0, import_react.useEffect)(() => {
		const timer = window.setInterval(() => setNow(/* @__PURE__ */ new Date()), 1e3);
		return () => window.clearInterval(timer);
	}, []);
	(0, import_react.useEffect)(() => {
		const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
		document.addEventListener("fullscreenchange", onFsChange);
		return () => document.removeEventListener("fullscreenchange", onFsChange);
	}, []);
	const toggleFullscreen = async () => {
		try {
			if (!document.fullscreenElement) {
				const target = containerRef.current || document.documentElement;
				if (target.requestFullscreen) await target.requestFullscreen();
			} else if (document.exitFullscreen) await document.exitFullscreen();
		} catch {}
	};
	const isAr = (snapshot?.language || "ar") === "ar";
	const currency = snapshot?.currencySymbol || "د.م";
	const items = snapshot?.items || [];
	const completedOrder = snapshot?.completedOrder;
	const isRecentlyCompleted = (0, import_react.useMemo)(() => {
		if (!completedOrder || items.length > 0) return false;
		return now.getTime() - new Date(completedOrder.completedAt).getTime() < 15e3;
	}, [
		completedOrder,
		items.length,
		now
	]);
	const timeString = now.toLocaleTimeString(isAr ? "ar-MA" : "fr-FR", {
		hour: "2-digit",
		minute: "2-digit"
	});
	const dateString = now.toLocaleDateString(isAr ? "ar-MA" : "fr-FR", {
		weekday: "long",
		year: "numeric",
		month: "short",
		day: "numeric"
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		ref: containerRef,
		dir: isAr ? "rtl" : "ltr",
		className: `w-full flex flex-col overflow-hidden select-none transition-colors ${embedded ? "min-h-[540px] h-full rounded-2xl" : "h-screen"} ${darkDisplay ? "bg-slate-950 text-slate-50" : "bg-slate-100 text-slate-900"}`,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
			className: `px-5 sm:px-8 py-4 border-b flex items-center justify-between gap-4 shrink-0 ${darkDisplay ? "bg-slate-900/90 border-slate-800" : "bg-white border-slate-200 shadow-2xs"}`,
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-3.5 min-w-0",
				children: [snapshot?.storeLogo ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: snapshot.storeLogo,
					alt: snapshot.storeName,
					className: "w-12 h-12 rounded-2xl object-contain bg-white p-1 border border-slate-200 shrink-0"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black text-xl shadow-md shrink-0",
					children: "K"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-lg sm:text-2xl font-black tracking-tight truncate",
						children: snapshot?.storeName || "Kadi POS"
					}), snapshot?.welcomeMsg ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-xs sm:text-sm font-bold text-emerald-500 truncate mt-0.5 flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: snapshot.welcomeMsg })]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-400 truncate mt-0.5",
						children: isAr ? "شاشة عرض العميل المباشرة" : "Live Customer Display"
					})]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-2.5 shrink-0",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold ${darkDisplay ? "bg-slate-800 text-slate-200" : "bg-slate-100 text-slate-700"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4 text-emerald-500" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono text-sm font-black",
								children: timeString
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[11px] opacity-70 hidden md:inline",
								children: ["· ", dateString]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 text-[11px] font-black",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-2 h-2 rounded-full bg-emerald-500 animate-pulse" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "متصل مباشر" : "LIVE SYNC" })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setDarkDisplay((d) => !d),
						className: `p-2.5 rounded-xl border transition-colors ${darkDisplay ? "bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700" : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-200"}`,
						title: isAr ? "تبديل الإضاءة" : "Toggle Contrast",
						children: darkDisplay ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sun, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Moon, { className: "w-4 h-4" })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => void toggleFullscreen(),
						className: `p-2.5 rounded-xl border transition-colors ${darkDisplay ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700" : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-200"}`,
						title: isAr ? "ملء الشاشة" : "Fullscreen",
						children: isFullscreen ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minimize2, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize2, { className: "w-4 h-4" })
					})
				]
			})]
		}), isRecentlyCompleted && completedOrder ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex-1 flex flex-col items-center justify-center p-8 text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-24 h-24 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center mb-6 animate-bounce",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-12 h-12 text-emerald-500" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-3xl sm:text-5xl font-black text-emerald-500 mb-3",
					children: isAr ? "تم تسجيل الدفع بنجاح!" : "Payment Confirmed!"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-lg sm:text-xl font-bold opacity-80 mb-8",
					children: snapshot?.footerMsg || (isAr ? "شكراً لتسوقكم معنا! مرحباً بكم دائماً" : "Thank you for shopping with us!")
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: `w-full max-w-lg rounded-3xl p-6 border space-y-4 ${darkDisplay ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200 shadow-lg"}`,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-sm",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "opacity-70",
								children: isAr ? "رقم الفاتورة:" : "Receipt #:"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono font-black",
								children: completedOrder.orderNumber
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-xl sm:text-2xl font-black pt-3 border-t border-slate-700/30",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الإجمالي المدفوع:" : "Total Paid:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono text-emerald-500",
								children: [
									completedOrder.grandTotal.toFixed(2),
									" ",
									currency
								]
							})]
						}),
						completedOrder.changeAmount !== void 0 && completedOrder.changeAmount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-lg font-black text-amber-500 pt-2 border-t border-slate-700/20",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الباقي لكم (الصرف):" : "Change Due:" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono",
								children: [
									completedOrder.changeAmount.toFixed(2),
									" ",
									currency
								]
							})]
						})
					]
				})
			]
		}) : items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex-1 flex flex-col items-center justify-center p-8 text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: `w-24 h-24 rounded-3xl flex items-center justify-center mb-6 border ${darkDisplay ? "bg-emerald-950/50 border-emerald-800/60 text-emerald-400" : "bg-emerald-50 border-emerald-200 text-emerald-600"}`,
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Monitor, { className: "w-12 h-12" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-3xl sm:text-5xl font-black tracking-tight mb-4",
					children: snapshot?.welcomeMsg || (isAr ? `أهلاً وسهلاً بكم في ${snapshot?.storeName || "متجرنا"}` : `Welcome to ${snapshot?.storeName || "Our Store"}`)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-base sm:text-lg opacity-70 max-w-xl leading-relaxed",
					children: isAr ? "ستظهر هنا قائمة السلع المختارة وثمن كل منتج والمجموع المطلوب دفعه بشكل فوري ومباشر أثناء تمرير طلبكم." : "Your selected items, unit prices, discounts, and total due will appear here in real time during checkout."
				}),
				snapshot?.customerName && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-6 px-5 py-2.5 rounded-2xl bg-emerald-600/15 border border-emerald-500/40 text-emerald-500 font-black text-sm flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? `مرحباً بالزبون الكريم: ${snapshot.customerName}` : `Customer: ${snapshot.customerName}` })]
				}),
				snapshot?.footerMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-10 px-6 py-3 rounded-2xl border border-dashed border-slate-500/30 text-sm opacity-75 whitespace-pre-line max-w-lg",
					children: snapshot.footerMsg
				})
			]
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "lg:col-span-7 flex flex-col overflow-hidden p-4 sm:p-6",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-3 mb-3 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 text-sm sm:text-base font-black",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShoppingBag, { className: "w-5 h-5 text-emerald-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "تفاصيل الفاتورة الجارية" : "Current Order Items" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "px-3 py-1 rounded-xl bg-emerald-500/15 text-emerald-500 text-xs font-black font-mono",
						children: [
							snapshot?.totalItemsCount || 0,
							" ",
							isAr ? "قطعة" : "items"
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: `flex-1 overflow-y-auto rounded-3xl border divide-y ${darkDisplay ? "bg-slate-900/70 border-slate-800 divide-slate-800/80" : "bg-white border-slate-200 divide-slate-100 shadow-xs"}`,
					children: items.map((item, idx) => {
						const isLatest = idx === 0;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 transition-colors ${isLatest ? darkDisplay ? "bg-emerald-950/30" : "bg-emerald-50/70" : ""}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-3.5 min-w-0",
								children: [item.image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: item.image,
									alt: item.name,
									className: "w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border border-slate-700/30 bg-white shrink-0"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center font-black text-base shrink-0 ${darkDisplay ? "bg-slate-800 text-emerald-400" : "bg-emerald-100 text-emerald-700"}`,
									children: item.name.slice(0, 2)
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm sm:text-lg font-black truncate",
											children: item.name
										}), isLatest && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black shrink-0",
											children: isAr ? "مضاف الآن" : "LATEST"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-xs sm:text-sm opacity-70 font-mono mt-0.5",
										children: [
											item.quantity,
											" × ",
											item.price.toFixed(2),
											" ",
											currency,
											item.variantName ? ` · ${item.variantName}` : ""
										]
									})]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-end shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-base sm:text-xl font-black font-mono tabular-nums text-emerald-500",
									children: [
										item.lineTotal.toFixed(2),
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs",
											children: currency
										})
									]
								})
							})]
						}, item.id);
					})
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `lg:col-span-5 p-5 sm:p-7 border-t lg:border-t-0 lg:border-s flex flex-col justify-between gap-5 ${darkDisplay ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-4",
					children: [
						snapshot?.customerName && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${darkDisplay ? "bg-slate-800/80 border-slate-700" : "bg-slate-50 border-slate-200"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 font-bold text-sm",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-4 h-4 text-emerald-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: snapshot.customerName })]
							}), typeof snapshot.customerPoints === "number" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-500 text-xs font-black font-mono",
								children: [snapshot.customerPoints, " pts"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `p-5 rounded-3xl border space-y-3 text-sm sm:text-base ${darkDisplay ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between items-center",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "opacity-70 font-bold",
										children: isAr ? "المجموع الفرعي:" : "Subtotal:"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-bold tabular-nums",
										children: [
											(snapshot?.subtotal || 0).toFixed(2),
											" ",
											currency
										]
									})]
								}),
								(snapshot?.discountTotal || 0) > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between items-center text-rose-500 font-black",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tag, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isAr ? "الخصم الممنوح:" : "Discount:" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums",
										children: [
											"-",
											(snapshot?.discountTotal || 0).toFixed(2),
											" ",
											currency
										]
									})]
								}),
								(snapshot?.taxTotal || 0) > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between items-center",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "opacity-70 font-bold",
										children: isAr ? "الضريبة:" : "Tax (VAT):"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono font-bold tabular-nums",
										children: [
											(snapshot?.taxTotal || 0).toFixed(2),
											" ",
											currency
										]
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-xl text-center space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-100",
								children: isAr ? "إجمالي المبلغ المطلوب دفعه" : "TOTAL AMOUNT DUE"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-4xl sm:text-6xl font-black font-mono tabular-nums tracking-tight",
								children: [
									(snapshot?.grandTotal || 0).toFixed(2),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xl sm:text-2xl font-sans font-extrabold text-emerald-100",
										children: currency
									})
								]
							})]
						})
					]
				}), snapshot?.footerMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "text-center text-xs sm:text-sm opacity-75 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-700/25",
					children: snapshot.footerMsg
				})]
			})]
		})]
	});
};
export { CustomerDisplayView };
