import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Copy,
  MessageCircle,
  Pin,
  Plus,
  Trash2,
  X
} from 'lucide-react';
import { usePos } from '../../context/PosContext';

export type NotebookCategory = 'restock' | 'customer' | 'maintenance' | 'general';

export interface ShopNoteItem {
  id: string;
  text: string;
  category: NotebookCategory;
  pinned: boolean;
  done: boolean;
  createdAt: string;
}

const STORAGE_KEY = 'kadi_pos_daily_notebook_v1';
export const NOTEBOOK_UPDATED_EVENT = 'kadi:notebook-updated';

export function readShopNotebookItems(): ShopNoteItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveShopNotebookItems(items: ShopNoteItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(
      new CustomEvent(NOTEBOOK_UPDATED_EVENT, {
        detail: { pendingCount: items.filter((i) => !i.done).length }
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export const DailyShopNotebookModal: React.FC = () => {
  const { language, settings } = usePos();
  const isAr = language === 'ar';

  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<ShopNoteItem[]>(() => readShopNotebookItems());
  const [draftText, setDraftText] = useState('');
  const [draftCategory, setDraftCategory] = useState<NotebookCategory>('restock');
  const [draftPinned, setDraftPinned] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleOpen = () => {
      setItems(readShopNotebookItems());
      setIsOpen(true);
    };
    window.addEventListener('kadi:open-daily-notebook', handleOpen);
    return () => window.removeEventListener('kadi:open-daily-notebook', handleOpen);
  }, []);

  const updateAndPersist = (updater: (prev: ShopNoteItem[]) => ShopNoteItem[]) => {
    setItems((prev) => {
      const next = updater(prev);
      saveShopNotebookItems(next);
      return next;
    });
  };

  const handleAddNote = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = draftText.trim();
    if (!clean) return;
    updateAndPersist((prev) => [
      {
        id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        category: draftCategory,
        pinned: draftPinned,
        done: false,
        createdAt: new Date().toISOString()
      },
      ...prev
    ]);
    setDraftText('');
    setDraftPinned(false);
  };

  const toggleDone = (id: string) => {
    updateAndPersist((prev) => prev.map((it) => (it.id === id ? { ...it, done: !it.done } : it)));
  };

  const togglePinned = (id: string) => {
    updateAndPersist((prev) => prev.map((it) => (it.id === id ? { ...it, pinned: !it.pinned } : it)));
  };

  const deleteNote = (id: string) => {
    updateAndPersist((prev) => prev.filter((it) => it.id !== id));
  };

  const clearCompleted = () => {
    updateAndPersist((prev) => prev.filter((it) => !it.done));
  };

  const categoryMeta: Record<NotebookCategory, { labelAr: string; labelEn: string; cls: string }> = {
    restock: {
      labelAr: 'توريد',
      labelEn: 'Restock',
      cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
    },
    customer: {
      labelAr: 'زبناء',
      labelEn: 'Customer',
      cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
    },
    maintenance: {
      labelAr: 'صيانة',
      labelEn: 'Maintenance',
      cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
    },
    general: {
      labelAr: 'عام',
      labelEn: 'General',
      cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
    }
  };

  const pendingCount = useMemo(() => items.filter((it) => !it.done).length, [items]);
  const doneCount = items.length - pendingCount;

  const visibleItems = useMemo(() => {
    const filtered = items.filter((it) => {
      if (filter === 'pending') return !it.done;
      if (filter === 'done') return it.done;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [items, filter]);

  const exportText = useMemo(() => {
    const active = items.filter((it) => !it.done);
    const lines = [
      isAr
        ? `*📝 مفكرة المحل اليومية - ${settings.storeName || 'Kadi POS'}*`
        : `*📝 Daily Shop Notes - ${settings.storeName || 'Kadi POS'}*`
    ];
    active.forEach((it, idx) => {
      const cat = isAr ? categoryMeta[it.category].labelAr : categoryMeta[it.category].labelEn;
      lines.push(`${idx + 1}. [${cat}] ${it.pinned ? '📌 ' : ''}${it.text}`);
    });
    return lines.join('\n');
  }, [items, isAr, settings.storeName]);

  const handleCopy = async () => {
    if (pendingCount === 0) return;
    try {
      await navigator.clipboard.writeText(exportText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl max-w-lg w-full p-4 sm:p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3.5 my-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                {isAr ? 'مفكرة البقال والمهام اليومية' : 'Daily Shop Notebook'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr
                  ? `${pendingCount} قيد الانتظار · ${doneCount} منجزة`
                  : `${pendingCount} pending · ${doneCount} completed`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Add Note Form */}
        <form
          onSubmit={handleAddNote}
          className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={
                isAr
                  ? 'اكتب ملاحظة أو مهمة سريعة (مثال: الاتصال بموزع الحليب غداً)...'
                  : 'Write a quick shop reminder or task...'
              }
              className="flex-1 px-3 py-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={() => setDraftPinned((v) => !v)}
              title={isAr ? 'تثبيت في الأعلى' : 'Pin note'}
              className={`p-2 rounded-xl border transition-colors ${
                draftPinned
                  ? 'bg-amber-500 border-amber-500 text-slate-950'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-500'
              }`}
            >
              <Pin className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 flex-wrap">
              {(Object.keys(categoryMeta) as NotebookCategory[]).map((catKey) => {
                const active = draftCategory === catKey;
                return (
                  <button
                    key={catKey}
                    type="button"
                    onClick={() => setDraftCategory(catKey)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {isAr ? categoryMeta[catKey].labelAr : categoryMeta[catKey].labelEn}
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={!draftText.trim()}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'حفظ الملاحظة' : 'Add Note'}</span>
            </button>
          </div>
        </form>

        {/* Filter Tabs */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-black">
            {(
              [
                { id: 'all', label: isAr ? `الكل (${items.length})` : `All (${items.length})` },
                { id: 'pending', label: isAr ? `المتبقي (${pendingCount})` : `Pending (${pendingCount})` },
                { id: 'done', label: isAr ? `المنجز (${doneCount})` : `Done (${doneCount})` }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  filter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {doneCount > 0 && (
            <button
              type="button"
              onClick={clearCompleted}
              className="text-[11px] font-bold text-rose-600 hover:underline"
            >
              {isAr ? 'مسح المنجزة' : 'Clear done'}
            </button>
          )}
        </div>

        {/* Notes List */}
        <div className="max-h-64 overflow-y-auto space-y-1.5 pe-1">
          {visibleItems.length === 0 ? (
            <div className="py-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
              {isAr ? 'المفكرة فارغة حالياً — أضف أول ملاحظة للمحل' : 'Notebook is empty'}
            </div>
          ) : (
            visibleItems.map((item) => (
              <div
                key={item.id}
                className={`flex items-start justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                  item.done
                    ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 opacity-65'
                    : item.pinned
                    ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/70'
                    : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleDone(item.id)}
                  className="mt-0.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                >
                  {item.done ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-400 hover:text-emerald-500" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div
                    className={`text-xs font-bold break-words ${
                      item.done
                        ? 'line-through text-slate-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {item.text}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                        categoryMeta[item.category].cls
                      }`}
                    >
                      {isAr ? categoryMeta[item.category].labelAr : categoryMeta[item.category].labelEn}
                    </span>
                    <span className="text-[9px] text-slate-400 font-mono">
                      {new Date(item.createdAt).toLocaleDateString(isAr ? 'ar-MA' : 'en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => togglePinned(item.id)}
                    className={`p-1 rounded-lg transition-colors ${
                      item.pinned
                        ? 'text-amber-500 bg-amber-100/80 dark:bg-amber-950/60'
                        : 'text-slate-400 hover:text-amber-500'
                    }`}
                    title={isAr ? 'تثبيت' : 'Pin'}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(item.id)}
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 transition-colors"
                    title={isAr ? 'حذف' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Share / Copy */}
        {pendingCount > 0 && (
          <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(exportText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{isAr ? 'مشاركة المهام عبر واتساب' : 'Share via WhatsApp'}</span>
            </a>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isAr ? 'تم النسخ!' : 'Copied!') : isAr ? 'نسخ' : 'Copy'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
