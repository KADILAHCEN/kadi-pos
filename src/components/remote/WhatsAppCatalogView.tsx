import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FolderOpen,
  ImageOff,
  Loader2,
  MessageCircle,
  Save,
  Search,
  Share2,
  X
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { StickyPageHeader } from '../ui/UnifiedLayout';
import {
  buildWhatsAppCatalogUrl,
  copyTextToClipboard,
  formatSalePriceForCopy,
  formatWhatsAppProductCopyText,
  groupPublishedProductsForWhatsApp,
  loadWhatsAppAddedIds,
  normalizeWhatsAppCatalogPhone,
  prepareWhatsAppCatalogPhoneForSave,
  saveOrShareProductImageToDevice,
  shareWhatsAppCatalogLink,
  toggleWhatsAppAddedId,
  type WhatsAppCatalogProductItem
} from '../../utils/whatsappCatalog';
import { pushStoreSettingsToSupabase } from '../../utils/supabaseSync';

export function WhatsAppCatalogView() {
  const {
    products,
    categories,
    publishedWebProductIds,
    settings,
    updateSettings,
    currencySymbol,
    language
  } = usePos();
  const isAr = language === 'ar';

  const [searchQuery, setSearchQuery] = useState('');
  const [hideAdded, setHideAdded] = useState(false);
  const [addedIds, setAddedIds] = useState<Set<string>>(() => loadWhatsAppAddedIds());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savingImageId, setSavingImageId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState(settings.whatsappCatalogPhone || '');
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [phoneEditError, setPhoneEditError] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const showToast = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  const markCopied = (key: string) => {
    setCopiedKey(key);
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const publishedIdSet = useMemo(
    () => new Set<string>(Array.isArray(publishedWebProductIds) ? publishedWebProductIds : []),
    [publishedWebProductIds]
  );

  // Catalog link ONLY exists when the merchant configured a valid phone number in settings.
  const catalogUrl = useMemo(
    () => buildWhatsAppCatalogUrl(settings.whatsappCatalogPhone),
    [settings.whatsappCatalogPhone]
  );

  const grouped = useMemo(
    () =>
      groupPublishedProductsForWhatsApp(products, categories, addedIds, {
        search: searchQuery,
        hideAdded,
        publishedIds: publishedIdSet
      }),
    [products, categories, addedIds, searchQuery, hideAdded, publishedIdSet]
  );

  const progressPct =
    grouped.totalPublished > 0
      ? Math.round((grouped.totalAdded / grouped.totalPublished) * 100)
      : 0;

  const handleToggleAdded = (productId: string) => {
    setAddedIds((prev) => toggleWhatsAppAddedId(prev, productId));
  };

  const handleCopyProduct = async (item: WhatsAppCatalogProductItem) => {
    const text = formatWhatsAppProductCopyText(item, currencySymbol);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      markCopied(`prod:${item.id}`);
      showToast(isAr ? `تم نسخ "${item.name}" مع الثمن` : `Copied "${item.name}"`);
    } else {
      showToast(isAr ? 'تعذر النسخ إلى الحافظة' : 'Copy failed', 'error');
    }
  };

  const handleCopyCategory = async (categoryId: string, title: string) => {
    const ok = await copyTextToClipboard(title);
    if (ok) {
      markCopied(`cat:${categoryId}`);
      showToast(isAr ? `تم نسخ اسم الصنف: ${title}` : `Copied category: ${title}`);
    } else {
      showToast(isAr ? 'تعذر نسخ اسم الصنف' : 'Copy failed', 'error');
    }
  };

  const handleSaveOrShareImage = async (item: WhatsAppCatalogProductItem) => {
    if (!item.imageUrl) {
      showToast(isAr ? 'هاد المنتج ما عندوش صورة حالياً.' : 'No image for this product.', 'error');
      return;
    }
    setSavingImageId(item.id);
    try {
      const result = await saveOrShareProductImageToDevice({
        imageUrl: item.imageUrl,
        productName: item.name
      });
      if (result.ok) {
        showToast(result.message, 'success');
      } else if (!result.cancelled) {
        showToast(result.message, 'error');
      }
    } finally {
      setSavingImageId(null);
    }
  };

  const handleCopyCatalogUrl = async () => {
    if (!catalogUrl) return;
    const ok = await copyTextToClipboard(catalogUrl);
    if (ok) {
      markCopied('catalog_url');
      showToast(isAr ? 'تم نسخ رابط كتالوج واتساب' : 'Catalog link copied');
    } else {
      showToast(isAr ? 'تعذر نسخ الرابط' : 'Copy failed', 'error');
    }
  };

  const handleShareCatalogUrl = async () => {
    if (!catalogUrl) return;
    const res = await shareWhatsAppCatalogLink({
      url: catalogUrl,
      storeName: settings.storeName
    });
    showToast(res.message, res.ok ? 'success' : 'error');
  };

  const handleOpenPhoneEditor = () => {
    setPhoneDraft(settings.whatsappCatalogPhone || '');
    setPhoneEditError(null);
    setIsEditingPhone(true);
  };

  const handleCancelPhoneEditor = () => {
    setIsEditingPhone(false);
    setPhoneDraft(settings.whatsappCatalogPhone || '');
    setPhoneEditError(null);
  };

  const handleSaveCatalogPhone = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const prepared = prepareWhatsAppCatalogPhoneForSave(phoneDraft);
    if (!prepared.ok) {
      setPhoneEditError(
        isAr
          ? prepared.error || 'صيغة الرقم غير صالحة.'
          : 'Invalid phone format. Use international digits such as 2126XXXXXXXX.'
      );
      return;
    }

    setIsSavingPhone(true);
    setPhoneEditError(null);
    try {
      updateSettings({ whatsappCatalogPhone: prepared.normalized });
      const syncRes = await pushStoreSettingsToSupabase({
        whatsappCatalogPhone: prepared.normalized
      });
      setIsEditingPhone(false);

      if (!syncRes.success) {
        showToast(
          isAr
            ? `تم الحفظ محلياً فقط — تعذر التزامن مع Supabase: ${syncRes.error || 'خطأ'}`
            : `Saved locally only — Supabase sync failed`,
          'error'
        );
      } else if (syncRes.settings?.whatsapp_catalog_phone === undefined && prepared.normalized) {
        showToast(
          isAr
            ? 'تحفظ محلياً فقط — عمود whatsapp_catalog_phone ناقص فـ store_settings.'
            : 'Saved locally — missing whatsapp_catalog_phone column.',
          'error'
        );
      } else {
        showToast(
          prepared.isCleared
            ? isAr
              ? 'تم مسح رقم واتساب الكتالوج ومزامنة التغيير مع الموقع.'
              : 'Catalog WhatsApp number cleared and synced.'
            : isAr
            ? 'تم تعديل وحفظ رقم الواتساب ومزامنته مع الموقع.'
            : 'WhatsApp number updated and synced.',
          'success'
        );
      }
    } finally {
      setIsSavingPhone(false);
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex-1 h-full overflow-y-auto bg-stone-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-5 pb-24 lg:pb-10">
        <StickyPageHeader
          title={isAr ? 'كتالوج واتساب' : 'WhatsApp Catalog'}
          subtitle={
            isAr
              ? `تزاد في واتساب: ${grouped.totalAdded} / ${grouped.totalPublished} (${progressPct}%)`
              : `Added: ${grouped.totalAdded} / ${grouped.totalPublished} (${progressPct}%)`
          }
          subtitleTone={grouped.totalAdded > 0 && grouped.totalAdded === grouped.totalPublished ? 'green' : 'slate'}
        />

        {/* Overall Progress Bar */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'تقدم إضافة المنتجات المنشورة لواتساب' : 'WhatsApp Upload Progress'}
              </h2>
            </div>
            <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {grouped.totalAdded} / {grouped.totalPublished} ({progressPct}%)
            </div>
          </div>

          <progress
            value={grouped.totalAdded}
            max={Math.max(1, grouped.totalPublished)}
            aria-label={isAr ? 'نسبة المنتجات المضافة لواتساب' : 'WhatsApp catalog progress'}
            className="w-full h-2.5 rounded-full overflow-hidden accent-emerald-600 [&::-webkit-progress-bar]:bg-slate-100 dark:[&::-webkit-progress-bar]:bg-slate-800 [&::-webkit-progress-value]:bg-emerald-600 [&::-moz-progress-bar]:bg-emerald-600"
          />

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAr
              ? 'تظهر هنا المنتجات المنشورة فقط مع الصورة والاسم وثمن البيع فقط، ومرتبة حسب أصناف التطبيق.'
              : 'Displays published products only with image, name, and sale price grouped by app category.'}
          </p>
        </section>

        {/* Catalog Link Card & Dedicated Edit WhatsApp Number Control */}
        {isEditingPhone ? (
          <form
            onSubmit={handleSaveCatalogPhone}
            data-testid="whatsapp-catalog-phone-editor"
            className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 p-4 sm:p-5 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                <Edit3 className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'تعديل رقم واتساب الكتالوج' : 'Edit Catalog WhatsApp Number'}</span>
              </div>
              <button
                type="button"
                onClick={handleCancelPhoneEditor}
                disabled={isSavingPhone}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label={isAr ? 'إلغاء' : 'Cancel'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="tel"
                dir="ltr"
                value={phoneDraft}
                onChange={(e) => {
                  setPhoneDraft(e.target.value);
                  setPhoneEditError(null);
                }}
                placeholder="2126XXXXXXXX / 06XXXXXXXX"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                autoFocus
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={isSavingPhone}
                  data-testid="save-whatsapp-catalog-phone-btn"
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {isSavingPhone ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{isSavingPhone ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ ومزامنة' : 'Save & Sync')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelPhoneEditor}
                  disabled={isSavingPhone}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>

            {phoneEditError ? (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {phoneEditError}
              </p>
            ) : (() => {
              const normalizedPreview = normalizeWhatsAppCatalogPhone(phoneDraft);
              const urlPreview = buildWhatsAppCatalogUrl(phoneDraft);
              if (!phoneDraft.trim()) {
                return (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isAr
                      ? 'إلى خليتيه خاوي وحفظتي، كيتخبا زر واتساب في الموقع.'
                      : 'Saving an empty value hides the WhatsApp button on the storefront.'}
                  </p>
                );
              }
              if (!normalizedPreview) {
                return (
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    {isAr
                      ? 'مثال صحيح: 2126XXXXXXXX أو 06XXXXXXXX'
                      : 'Valid example: 2126XXXXXXXX or 06XXXXXXXX'}
                  </p>
                );
              }
              return (
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex flex-wrap items-center gap-1.5">
                  <span>{isAr ? 'الرابط لي غيتستعمل:' : 'Preview link:'}</span>
                  <span dir="ltr" className="font-mono break-all">{urlPreview}</span>
                </p>
              );
            })()}
          </form>
        ) : catalogUrl ? (
          <section
            data-testid="whatsapp-catalog-link-card"
            className="rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'رابط كتالوج واتساب المحل' : 'Store WhatsApp Catalog Link'}</span>
              </div>
              <a
                href={catalogUrl}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="block text-xs sm:text-sm font-mono font-bold text-emerald-700 dark:text-emerald-300 underline decoration-emerald-400/70 break-all"
              >
                {catalogUrl}
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleOpenPhoneEditor}
                data-testid="edit-whatsapp-catalog-phone-btn"
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isAr ? 'تعديل رقم الواتساب' : 'Edit WhatsApp Number'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyCatalogUrl}
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-700 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedKey === 'catalog_url' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'catalog_url' ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ الرابط' : 'Copy')}</span>
              </button>

              <button
                type="button"
                onClick={handleShareCatalogUrl}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'مشاركة' : 'Share'}</span>
              </button>
            </div>
          </section>
        ) : (
          <section
            data-testid="whatsapp-catalog-missing-phone-card"
            className="rounded-3xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 shrink-0 text-amber-600" />
                <span>{isAr ? 'رقم واتساب الكتالوج ما زال ما متسجلش' : 'No Catalog WhatsApp Number Set'}</span>
              </div>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
                {isAr
                  ? 'زيد رقم الواتساب باش يبان زر الطلب ومشاركة الكتالوج في الموقع ويتزامن مع store_settings.'
                  : 'Add your store WhatsApp number to enable catalog sharing and website WhatsApp ordering.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenPhoneEditor}
              data-testid="edit-whatsapp-catalog-phone-btn"
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة / تعديل رقم الواتساب' : 'Add / Edit WhatsApp Number'}</span>
            </button>
          </section>
        )}

        {/* Search & Hide Added Controls */}
        <section className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'ابحث باسم المنتج...' : 'Search by product name...'}
              className="w-full ps-10 pe-9 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setHideAdded((prev) => !prev)}
            aria-pressed={hideAdded}
            className={`px-4 py-2.5 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer ${
              hideAdded
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {hideAdded ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>
              {hideAdded
                ? isAr
                  ? 'إظهار ما تزاد'
                  : 'Show added'
                : isAr
                ? 'إخفاء ما تزاد'
                : 'Hide added'}
            </span>
          </button>
        </section>

        {/* Inline Toast Feedback */}
        {toast && (
          <div
            role="status"
            className={`fixed bottom-20 lg:bottom-6 start-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-2xl shadow-lg text-xs font-extrabold flex items-center gap-2 border ${
              toast.tone === 'success'
                ? 'bg-emerald-700 border-emerald-600 text-white'
                : 'bg-rose-700 border-rose-600 text-white'
            }`}
          >
            <span>{toast.text}</span>
          </div>
        )}

        {/* Empty States */}
        {grouped.totalPublished === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
            <FolderOpen className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
              {isAr ? 'لا توجد منتجات منشورة حالياً' : 'No published products yet'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'انشر المنتجات من صفحة "سكان و نشر" لتظهر هنا جاهزة لكتالوج واتساب.'
                : 'Publish products from Scan & Publish to see them here.'}
            </p>
          </div>
        ) : grouped.groups.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
            <Search className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
              {hideAdded && !searchQuery
                ? isAr
                  ? 'كل المنتجات المنشورة تزادت في واتساب'
                  : 'All published products are added'
                : isAr
                ? 'ما لقينا حتى منتج مطابق للبحث'
                : 'No matching products'}
            </h3>
            {hideAdded && (
              <button
                type="button"
                onClick={() => setHideAdded(false)}
                className="mt-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                {isAr ? 'إظهار جميع المنتجات' : 'Show all products'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {grouped.groups.map((group) => {
              const catCopied = copiedKey === `cat:${group.categoryId}`;
              return (
                <section
                  key={group.categoryId}
                  className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4 shadow-xs"
                >
                  {/* Category Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                          {group.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                          {isAr ? `${group.totalCount} منتج` : `${group.totalCount} items`}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {isAr
                          ? `تقدم الصنف: ${group.addedCount} / ${group.totalCount}`
                          : `Progress: ${group.addedCount} / ${group.totalCount}`}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyCategory(group.categoryId, group.title)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      {catCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {catCopied
                          ? isAr
                            ? 'تم النسخ'
                            : 'Copied'
                          : isAr
                          ? 'نسخ اسم الصنف'
                          : 'Copy Category'}
                      </span>
                    </button>
                  </div>

                  {/* Product Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {group.items.map((item) => {
                      const isAdded = addedIds.has(item.id);
                      const isCopied = copiedKey === `prod:${item.id}`;
                      const isSaving = savingImageId === item.id;
                      const showImage = Boolean(item.imageUrl) && !brokenImages.has(item.id);

                      return (
                        <article
                          key={item.id}
                          className={`rounded-2xl border p-3 flex flex-col gap-3 transition-colors ${
                            isAdded
                              ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                              : 'bg-stone-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80'
                          }`}
                        >
                          {/* Image + Name + Sale Price ONLY */}
                          <div className="flex items-start gap-3">
                            <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
                              {showImage ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  loading="lazy"
                                  onError={() =>
                                    setBrokenImages((prev) => {
                                      const next = new Set(prev);
                                      next.add(item.id);
                                      return next;
                                    })
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageOff className="w-6 h-6 text-slate-400" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2">
                                {item.name}
                              </h4>
                              <div className="text-base font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                                {formatSalePriceForCopy(item.price, currencySymbol)}
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="grid grid-cols-2 gap-2 mt-auto">
                            <button
                              type="button"
                              onClick={() => handleCopyProduct(item)}
                              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{isCopied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
                            </button>

                            <button
                              type="button"
                              disabled={isSaving || !item.imageUrl}
                              onClick={() => handleSaveOrShareImage(item)}
                              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>
                                {isSaving
                                  ? isAr
                                    ? 'جاري...'
                                    : 'Saving...'
                                  : isAr
                                  ? 'حفظ / مشاركة'
                                  : 'Save / Share'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleAdded(item.id)}
                              aria-pressed={isAdded}
                              className={`col-span-2 px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                isAdded
                                  ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                              }`}
                            >
                              {isAdded ? (
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                              ) : (
                                <Circle className="w-4 h-4 shrink-0" />
                              )}
                              <span>{isAr ? 'تزاد في واتساب' : 'Added to WhatsApp'}</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default WhatsAppCatalogView;
