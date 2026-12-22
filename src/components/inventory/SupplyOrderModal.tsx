import React, { useEffect, useMemo, useState } from 'react';
import { Product, SupplierInvoice } from '../../types';
import {
  Check,
  Copy,
  MessageCircle,
  PackagePlus,
  Plus,
  Sparkles,
  Trash2,
  Truck,
  X
} from 'lucide-react';

export interface SupplyOrderDraftItem {
  id: string;
  name: string;
  qty: string;
}

export interface SupplyOrderInitialPreset {
  supplierName?: string;
  supplierPhone?: string;
  items?: Array<{ name: string; qty: string }>;
}

interface SupplyOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  supplierInvoices: SupplierInvoice[];
  lowStockProducts: Product[];
  storeName: string;
  isAr: boolean;
  initialPreset?: SupplyOrderInitialPreset | null;
}

function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `212${digits.slice(1)}`;
  }
  return digits;
}

export const SupplyOrderModal: React.FC<SupplyOrderModalProps> = ({
  isOpen,
  onClose,
  products,
  supplierInvoices,
  lowStockProducts,
  storeName,
  isAr,
  initialPreset
}) => {
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [productNameInput, setProductNameInput] = useState('');
  const [productQtyInput, setProductQtyInput] = useState('1');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<SupplyOrderDraftItem[]>([]);
  const [copied, setCopied] = useState(false);

  const knownSuppliers = useMemo(() => {
    const map = new Map<string, string>();
    for (const inv of supplierInvoices) {
      const name = (inv.supplierName || '').trim();
      if (!name) continue;
      if (!map.has(name)) {
        map.set(name, (inv.supplierPhone || '').trim());
      } else if (!map.get(name) && inv.supplierPhone) {
        map.set(name, inv.supplierPhone.trim());
      }
    }
    return Array.from(map.entries()).map(([name, phone]) => ({ name, phone }));
  }, [supplierInvoices]);

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    if (initialPreset) {
      setSupplierName(initialPreset.supplierName || '');
      setSupplierPhone(initialPreset.supplierPhone || '');
      setItems(
        (initialPreset.items || []).map((it, idx) => ({
          id: `preset_${idx}_${Date.now()}`,
          name: it.name,
          qty: it.qty
        }))
      );
      setNotes('');
    }
  }, [isOpen, initialPreset]);

  const handleSelectSupplier = (name: string) => {
    setSupplierName(name);
    const match = knownSuppliers.find((s) => s.name === name);
    if (match?.phone) {
      setSupplierPhone(match.phone);
    }
  };

  const handleAddItem = () => {
    const cleanName = productNameInput.trim();
    if (!cleanName) return;
    const cleanQty = productQtyInput.trim() || '1';
    setItems((prev) => [
      ...prev,
      {
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        qty: cleanQty
      }
    ]);
    setProductNameInput('');
    setProductQtyInput('1');
  };

  const handleFillLowStock = () => {
    if (lowStockProducts.length === 0) return;
    setItems((prev) => {
      const existingNames = new Set(prev.map((it) => it.name.trim().toLowerCase()));
      const additions: SupplyOrderDraftItem[] = [];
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

  const handleUpdateQty = (id: string, qty: string) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, qty } : it)));
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const orderText = useMemo(() => {
    const lines = [
      isAr
        ? `*طلب توريد جديد - ${storeName || 'Kadi POS'}*`
        : `*New Supply Order - ${storeName || 'Kadi POS'}*`
    ];
    if (supplierName.trim()) {
      lines.push(isAr ? `المورد: ${supplierName.trim()}` : `Supplier: ${supplierName.trim()}`);
    }
    lines.push('----------------');
    items.forEach((it, idx) => {
      lines.push(
        isAr
          ? `${idx + 1}. ${it.name} — الكمية: ${it.qty || '1'}`
          : `${idx + 1}. ${it.name} — Qty: ${it.qty || '1'}`
      );
    });
    if (notes.trim()) {
      lines.push('----------------');
      lines.push(isAr ? `ملاحظات: ${notes.trim()}` : `Notes: ${notes.trim()}`);
    }
    return lines.join('\n');
  }, [items, supplierName, notes, storeName, isAr]);

  const whatsappUrl = useMemo(() => {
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
    } catch {
      // ignore clipboard errors inside restricted frames
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-4 sm:p-5 shadow-sm border border-slate-200 dark:border-slate-800 space-y-3.5 my-auto">
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                {isAr ? 'طلب توريد للمورد (واتساب)' : 'Supplier Supply Order (WhatsApp)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'جهّز قائمة السلع المطلوبة وأرسلها مباشرة للمورد'
                  : 'Build your restock order and send directly via WhatsApp'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Supplier Info */}
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
          <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
            {isAr ? 'بيانات المورد' : 'Supplier Details'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <input
                type="text"
                list="kadi-supply-suppliers-list"
                value={supplierName}
                onChange={(e) => handleSelectSupplier(e.target.value)}
                placeholder={isAr ? 'اسم المورد / الشركة' : 'Supplier name'}
                className="w-full px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
              <datalist id="kadi-supply-suppliers-list">
                {knownSuppliers.map((s) => (
                  <option key={s.name} value={s.name} />
                ))}
              </datalist>
            </div>
            <input
              type="tel"
              dir="ltr"
              value={supplierPhone}
              onChange={(e) => setSupplierPhone(e.target.value)}
              placeholder={isAr ? 'رقم واتساب (0612345678)' : 'WhatsApp phone (06...)'}
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Add Product Row */}
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
              {isAr ? 'إضافة سلعة للطلبية' : 'Add Product to Order'}
            </span>
            {lowStockProducts.length > 0 && (
              <button
                type="button"
                onClick={handleFillLowStock}
                className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/70 text-amber-800 dark:text-amber-300 text-[11px] font-black flex items-center gap-1 transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>
                  {isAr
                    ? `تعبئة النواقص (${lowStockProducts.length})`
                    : `Add Low Stock (${lowStockProducts.length})`}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="search"
              dir="auto"
              data-barcode-allow-input="true"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              list="kadi-supply-products-list"
              value={productNameInput}
              onChange={(e) => setProductNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddItem();
                }
              }}
              placeholder={isAr ? 'اسم السلعة أو ابحث...' : 'Product name...'}
              className="flex-1 px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
            />
            <datalist id="kadi-supply-products-list">
              {products.slice(0, 400).map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
            <input
              type="text"
              value={productQtyInput}
              onChange={(e) => setProductQtyInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddItem();
                }
              }}
              placeholder={isAr ? 'الكمية' : 'Qty'}
              className="w-24 px-2.5 py-2 text-xs font-mono font-black text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleAddItem}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة' : 'Add'}</span>
            </button>
          </div>
        </div>

        {/* Order Items List */}
        <div className="max-h-52 overflow-y-auto space-y-1.5 pe-1">
          {items.length === 0 ? (
            <div className="py-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400 flex flex-col items-center gap-1.5">
              <PackagePlus className="w-5 h-5 opacity-60" />
              <span>
                {isAr
                  ? 'أضف السلع المطلوبة أو اضغط "تعبئة النواقص"'
                  : 'Add items above or click "Add Low Stock"'}
              </span>
            </div>
          ) : (
            items.map((it) => (
              <div
                key={it.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"
              >
                <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate flex-1">
                  {it.name}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] text-slate-400 font-bold">
                    {isAr ? 'الكمية:' : 'Qty:'}
                  </span>
                  <input
                    type="text"
                    value={it.qty}
                    onChange={(e) => handleUpdateQty(it.id, e.target.value)}
                    className="w-20 px-2 py-1 text-xs font-mono font-black text-center bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(it.id)}
                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 transition-colors"
                    title={isAr ? 'حذف' : 'Remove'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Notes */}
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={isAr ? 'ملاحظات إضافية للمورد (اختياري)...' : 'Notes for supplier (optional)...'}
          className="w-full px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white resize-none"
        />

        {/* Actions */}
        <div className="space-y-2 pt-1">
          {items.length > 0 ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{isAr ? 'إرسال الطلب عبر واتساب' : 'Send Order via WhatsApp'}</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-2.5 rounded-xl bg-emerald-600/40 text-white/80 font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-not-allowed"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{isAr ? 'إرسال الطلب عبر واتساب' : 'Send Order via WhatsApp'}</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => void handleCopyOrder()}
              className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copied
                  ? isAr ? 'تم النسخ!' : 'Copied!'
                  : isAr ? 'نسخ نص الطلب' : 'Copy Order'}
              </span>
            </button>
            <button
              type="button"
              disabled={items.length === 0 && !notes}
              onClick={() => {
                setItems([]);
                setNotes('');
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-600 dark:text-slate-300 text-xs font-bold transition-colors"
            >
              {isAr ? 'تفريغ' : 'Clear'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
