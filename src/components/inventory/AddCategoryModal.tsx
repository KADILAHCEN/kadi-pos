import React, { useState, useEffect, useRef } from 'react';
import { usePos } from '../../context/PosContext';
import { Category } from '../../types';
import {
  Layers,
  X,
  Camera,
  Upload,
  Check,
  Palette,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  Plus,
  AlertTriangle,
  Pencil,
  RotateCcw,
  Smartphone,
  Eye,
  GitMerge
} from 'lucide-react';
import { playSound } from '../../utils/audio';
import {
  detectImageFormatLabel,
  formatImageTypeLabelMessage,
  SAFE_RASTER_IMAGE_ACCEPT
} from '../../utils/imageUtils';
import { uploadAnyProductImageSafe } from '../../utils/cloudinaryUpload';
import { resolveProductImageUrl } from '../../utils/productImages';
import { ProductImageThumb } from '../pos/ProductImageThumb';
import {
  computeCategoryMergePreview,
  findDuplicateCategoryGroups,
  findSimilarCategoriesForInput
} from '../../utils/categoryDuplicateUtils';

interface AddCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCategoryCreated?: (cat: Category) => void;
  initialTab?: 'create' | 'manage';
  initialCategoryId?: string | null;
}

export const AddCategoryModal: React.FC<AddCategoryModalProps> = ({
  isOpen,
  onClose,
  onCategoryCreated,
  initialTab = 'create',
  initialCategoryId = null
}) => {
  const { categories, products, addCategory, updateCategory, deleteCategory, mergeCategories, language, settings } = usePos();
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [activeTab, setActiveTab] = useState<'create' | 'manage'>('create');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameFr, setNameFr] = useState('');
  const [selectedColor, setSelectedColor] = useState('#059669');
  const [selectedImage, setSelectedImage] = useState<string>('');

  // Image upload state
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [imageToast, setImageToast] = useState<string | null>(null);
  const [pendingDeleteCategory, setPendingDeleteCategory] = useState<Category | null>(null);

  // Duplicate advice & merge state
  const [selectedKeepByGroup, setSelectedKeepByGroup] = useState<Record<string, string>>({});
  const [confirmMergeGroupId, setConfirmMergeGroupId] = useState<string | null>(null);
  const [manualMergeSourceId, setManualMergeSourceId] = useState<string | null>(null);
  const [manualMergeTargetId, setManualMergeTargetId] = useState<string>('');
  const lastInitKeyRef = useRef<string | null>(null);

  const duplicateGroups = React.useMemo(
    () => findDuplicateCategoryGroups(categories, products),
    [categories, products]
  );

  const similarInputMatches = React.useMemo(
    () =>
      findSimilarCategoriesForInput(
        { name, nameEn, nameFr },
        categories,
        products,
        editingCategoryId
      ),
    [name, nameEn, nameFr, categories, products, editingCategoryId]
  );

  useEffect(() => {
    if (!isOpen) {
      lastInitKeyRef.current = null;
      return;
    }
    const initKey = `${initialTab}:${initialCategoryId || 'none'}`;
    if (lastInitKeyRef.current === initKey) return;
    lastInitKeyRef.current = initKey;

    if (initialCategoryId) {
      const found = categories.find((c) => c.id === initialCategoryId);
      if (found && found.id !== 'cat-all') {
        setEditingCategoryId(found.id);
        setName(found.name);
        setNameEn(found.nameEn || found.name);
        setNameFr(found.nameFr || found.nameEn || '');
        setSelectedColor(found.color || '#059669');
        setSelectedImage(found.image ? resolveProductImageUrl(found.image) : '');
        setActiveTab('create');
        setPendingDeleteCategory(null);
        setIsProcessingImage(false);
        setImageToast(null);
        return;
      }
    }
    setActiveTab(initialTab);
    setEditingCategoryId(null);
    setPendingDeleteCategory(null);
    setName('');
    setNameEn('');
    setNameFr('');
    setSelectedColor('#059669');
    setSelectedImage('');
    setIsProcessingImage(false);
    setImageToast(null);
  }, [isOpen, initialTab, initialCategoryId, categories]);


  const categoryColors = [
    '#059669', // Emerald
    '#2563EB', // Blue
    '#D97706', // Amber
    '#DC2626', // Red
    '#7C3AED', // Purple
    '#DB2777', // Pink
    '#0D9488', // Teal
    '#B45309', // Brown
    '#4B5563'  // Slate
  ];

  if (!isOpen) return null;

  // Handle image upload from Gallery or Phone Camera (with immediate Cloudinary upload when online)
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const detectedType = await detectImageFormatLabel(file);

    try {
      setIsProcessingImage(true);
      const result = await uploadAnyProductImageSafe({
        fileOrDataUrl: file,
        productId: editingCategoryId || `cat_${Date.now()}`,
        slotSuffix: 'category_thumb'
      });
      const resolvedUrl = result.cloudUrl || result.previewDataUrl || result.displayUrl;
      if (resolvedUrl) {
        setSelectedImage(resolvedUrl);
      }
      playSound('beep');
      setImageToast(
        result.cloudUrl
          ? isAr
            ? 'تم رفع وتحديث صورة الصنف بنجاح'
            : 'Category photo uploaded successfully'
          : isAr
          ? 'تم تحميل وتحديث صورة الصنف من الهاتف بنجاح'
          : 'Category photo updated from phone'
      );
      setTimeout(() => setImageToast(null), 3000);
    } catch (err) {
      console.warn('Image compression error:', err);
      const rawMsg = err instanceof Error ? err.message : '';
      setImageToast(
        rawMsg.includes('نوع الصورة:')
          ? rawMsg
          : formatImageTypeLabelMessage(detectedType, 'تعذر قراءة الصورة المختارة من الهاتف')
      );
      setTimeout(() => setImageToast(null), 3500);
    } finally {
      setIsProcessingImage(false);
      if (e.target) e.target.value = '';
    }
  };

  // Switch to edit existing category
  const startEditCategory = (cat: Category) => {
    setEditingCategoryId(cat.id);
    setName(cat.name);
    setNameEn(cat.nameEn || cat.name);
    setNameFr(cat.nameFr || cat.nameEn || '');
    setSelectedColor(cat.color || '#059669');
    setSelectedImage(cat.image ? resolveProductImageUrl(cat.image) : '');
    setActiveTab('create');
  };

  const cancelEditMode = () => {
    setEditingCategoryId(null);
    setName('');
    setNameEn('');
    setNameFr('');
    setSelectedColor('#059669');
    setSelectedImage('');
    setPendingDeleteCategory(null);
  };

  // Form submit for new category or update
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const trimmedName = name.trim();
    const trimmedEn = nameEn.trim() || trimmedName;
    const trimmedFr = nameFr.trim() || trimmedEn;
    const finalCatImage = selectedImage.trim() ? (resolveProductImageUrl(selectedImage) || selectedImage) : '';

    if (editingCategoryId) {
      // Update existing category
      updateCategory(editingCategoryId, {
        name: trimmedName,
        nameEn: trimmedEn,
        nameFr: trimmedFr,
        color: selectedColor,
        image: finalCatImage
      });

      if (settings.enableSoundEffects) playSound('success');
      setImageToast(isAr ? 'تم حفظ تعديلات الصنف بنجاح!' : 'Category updated successfully!');
      setTimeout(() => {
        setImageToast(null);
        if (initialCategoryId) {
          onClose();
        } else {
          setEditingCategoryId(null);
          setActiveTab('manage');
        }
      }, 700);
      return;
    }

    // Create new category
    const newCatData: Omit<Category, 'id'> = {
      name: trimmedName,
      nameEn: trimmedEn,
      nameFr: trimmedFr,
      color: selectedColor,
      image: finalCatImage || undefined
    };

    const created = addCategory(newCatData);
    if (settings.enableSoundEffects) playSound('success');

    if (onCategoryCreated) {
      onCategoryCreated(created);
    }

    setName('');
    setNameEn('');
    setNameFr('');
    onClose();
  };

  const handleDeleteCategory = (cat: Category) => {
    setPendingDeleteCategory(cat);
  };

  const confirmDeleteCategoryNow = () => {
    if (!pendingDeleteCategory) return;
    const deletedId = pendingDeleteCategory.id;
    deleteCategory(deletedId);
    if (settings.enableSoundEffects) playSound('click');
    setPendingDeleteCategory(null);
    if (editingCategoryId === deletedId) {
      cancelEditMode();
      if (initialCategoryId === deletedId) {
        onClose();
      } else {
        setActiveTab('manage');
      }
    }
  };

  const executeMerge = (keepId: string, sourceIds: string[]) => {
    const res = mergeCategories(keepId, sourceIds);
    if (!res.success) return;
    setConfirmMergeGroupId(null);
    setManualMergeSourceId(null);
    setManualMergeTargetId('');
    setPendingDeleteCategory(null);
    if (editingCategoryId && sourceIds.includes(editingCategoryId)) {
      cancelEditMode();
    }
    if (settings.enableSoundEffects) playSound('success');
    setImageToast(
      isAr
        ? `تم دمج ${res.removedCategoriesCount} ${res.removedCategoriesCount === 1 ? 'قسم' : 'أقسام'} داخل "${res.targetName}" ونقل ${res.movedProductsCount} منتج بأمان!`
        : `Merged ${res.removedCategoriesCount} categor${res.removedCategoriesCount === 1 ? 'y' : 'ies'} into "${res.targetName}" (${res.movedProductsCount} items moved).`
    );
    setTimeout(() => setImageToast(null), 3800);
  };

  const customCategories = categories.filter((c) => c.id !== 'cat-all');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75">
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                {editingCategoryId
                  ? (isAr ? 'تعديل صورة وبيانات واسم الصنف' : 'Edit Category, Name & Photo')
                  : (isAr ? 'إدارة وإضافة وتعديل وحذف الأصناف' : 'Category Management & Photos')}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? 'التقاط الصورة من الكاميرا أو الهاتف وتعديل الاسم واللون أو الحذف بأمان'
                  : 'Snap photo from phone camera, edit name, or delete safely'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher: Add vs Manage & Delete */}
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-800/30 flex gap-2">
          <button
            type="button"
            onClick={() => {
              if (editingCategoryId) cancelEditMode();
              setActiveTab('create');
            }}
            className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'create'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>
              {editingCategoryId
                ? (isAr ? 'تعديل الصنف الحالي' : 'Edit Category')
                : (isAr ? '+ إضافة صنف جديد' : '+ Create Category')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (editingCategoryId) cancelEditMode();
              setActiveTab('manage');
            }}
            className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'manage'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>{isAr ? 'إدارة وتعديل وإلغاء الأصناف' : 'Manage & Edit'}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
              {customCategories.length}
            </span>
            {duplicateGroups.length > 0 && (
              <span
                className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-500 text-white"
                title={isAr ? `${duplicateGroups.length} مجموعات أقسام متكررة` : `${duplicateGroups.length} duplicate groups`}
              >
                {duplicateGroups.length}
              </span>
            )}
          </button>
        </div>

        {/* Floating image feedback toast */}
        {imageToast && (
          <div className="bg-emerald-600 text-white text-xs font-bold px-4 py-2 text-center animate-in fade-in flex items-center justify-center gap-1.5 shadow-md">
            <Check className="w-4 h-4" />
            <span>{imageToast}</span>
          </div>
        )}

        {/* Global Pending Delete Category Banner */}
        {pendingDeleteCategory && (
          <div
            role="alert"
            className="m-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 space-y-2.5 animate-in fade-in duration-150"
          >
            <div className="flex items-start gap-2 text-xs font-bold text-rose-900 dark:text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                {isAr
                  ? `هل أنت متأكد من حذف صنف "${pendingDeleteCategory.name}"؟ سيتم نقل كافة منتجاته (${products.filter((p) => p.categoryId === pendingDeleteCategory.id).length} منتج) تلقائياً إلى صنف آخر حتى لا تضيع.`
                  : `Delete category "${pendingDeleteCategory.name}"? Its ${products.filter((p) => p.categoryId === pendingDeleteCategory.id).length} products will be safely moved.`}
              </span>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteCategory(null)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={confirmDeleteCategoryNow}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-2xs"
              >
                {isAr ? 'تأكيد الحذف' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        )}

        {/* Body content based on activeTab */}
        {activeTab === 'create' ? (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
            {/* Category Preview Card */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-14 h-14 rounded-2xl overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-white shadow-2xs group">
                  <ProductImageThumb
                    src={selectedImage}
                    alt={name || 'Category preview'}
                    color={selectedColor}
                    fallbackIcon={<Layers className="w-6 h-6 opacity-90" />}
                    className="w-full h-full object-cover"
                  />
                  <span
                    className="absolute top-1 right-1 rtl:right-1 rtl:left-auto left-1 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs"
                    style={{ backgroundColor: selectedColor }}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                    <span>{isAr ? 'معاينة بطاقة الصنف' : 'Category Preview'}</span>
                    {editingCategoryId && (
                      <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-700 text-[9px] font-bold">
                        {isAr ? 'وضع التعديل' : 'Editing'}
                      </span>
                    )}
                  </div>
                  <div className="font-black text-sm text-slate-900 dark:text-white truncate">
                    {name || (isAr ? 'اسم الصنف الجديد...' : 'New Category...')}
                  </div>
                  <div className="text-xs text-slate-500 truncate font-sans">
                    {nameFr || nameEn || (isAr ? 'الاسم بالفرنسية / الإنجليزية' : 'English name')}
                  </div>
                </div>
              </div>

              {selectedImage && (
                <button
                  type="button"
                  onClick={() => setSelectedImage('')}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs flex items-center gap-1"
                  title={isAr ? 'حذف الصورة' : 'Remove photo'}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-bold">{isAr ? 'إزالة الصورة' : 'Remove'}</span>
                </button>
              )}
            </div>

            {/* Name fields */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'اسم الصنف (بالعربية) *' : 'Category Name (AR) *'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isAr ? 'مثال: ألبان وأجبان طازجة، تمور وفواكه جافة...' : 'e.g. Fresh Dairy, Dry Fruits...'}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-emerald-500 text-slate-900 dark:text-white font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isAr ? 'الاسم بالفرنسية / الإنجليزية (Nom en Français)' : 'Name in French / English (Optional)'}
                </label>
                <input
                  type="text"
                  value={nameFr || nameEn}
                  onChange={(e) => {
                    setNameFr(e.target.value);
                    setNameEn(e.target.value);
                  }}
                  placeholder="e.g. Produits Laitiers & Fromages"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-emerald-500 font-sans text-slate-900 dark:text-white"
                />
              </div>

              {/* Live Duplicate Category Advice while typing */}
              {similarInputMatches.length > 0 && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2">
                  <div className="flex items-start gap-2 text-xs font-extrabold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      {isAr
                        ? 'نصيحة: كاين قسم بحال هاد الاسم ديجا! باش ما يتكرروش الأقسام، راجع قبل ما تحفظ:'
                        : 'Advice: Similar category already exists. Review before saving:'}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {similarInputMatches.slice(0, 3).map((m) => (
                      <div
                        key={m.category.id}
                        className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/70 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-black text-slate-900 dark:text-white truncate">
                            {m.category.name}
                            {m.category.nameFr ? ` (${m.category.nameFr})` : ''}
                          </div>
                          <div className="text-amber-700 dark:text-amber-300 font-semibold">
                            {m.reasonLabelAr} · {m.productCount} {isAr ? 'منتج' : 'items'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {editingCategoryId ? (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('manage');
                                setManualMergeSourceId(editingCategoryId);
                                setManualMergeTargetId(m.category.id);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center gap-1"
                            >
                              <GitMerge className="w-3 h-3" />
                              <span>{isAr ? 'دمج معاه' : 'Merge'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEditCategory(m.category)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                            >
                              {isAr ? 'افتح القسم القديم' : 'Edit Existing'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Camera / Phone Image Capture Controls ("إضافة الصور من الكاميرة والهاتف") */}
            <div className="p-3.5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/40 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-emerald-600" />
                  <span>{isAr ? 'تعديل أو إضافة صورة الصنف من الكاميرا أو الهاتف:' : 'Add/Update Photo from Camera or Phone:'}</span>
                </label>
                {isProcessingImage && (
                  <span className="text-[10px] text-emerald-600 font-bold">
                    {isAr ? 'جاري تحسين وضغط الصورة...' : 'Processing photo...'}
                  </span>
                )}
              </div>

              {/* Direct Gallery & Camera File Inputs (overlay inputs, no fullscreen modal) */}
              <div className="grid grid-cols-2 gap-2">
                <div
                  className="relative overflow-hidden p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer"
                  title={isAr ? 'اختيار صورة محفوظة في ألبوم الهاتف' : 'Choose from photo album'}
                >
                  <Upload className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{isAr ? 'معرض الصور' : 'Gallery'}</span>
                  <input
                    id="kadi-cat-gallery-upload"
                    type="file"
                    accept={SAFE_RASTER_IMAGE_ACCEPT}
                    onClick={(e) => {
                      e.currentTarget.value = '';
                    }}
                    onChange={handleImageFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                </div>

                <div
                  className="relative overflow-hidden p-2.5 rounded-xl border border-emerald-400 dark:border-emerald-700 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer"
                  title={isAr ? 'التقاط فوري عبر تطبيق كاميرا الهاتف' : 'Instant phone camera'}
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'كاميرا الهاتف' : 'Phone Snap'}</span>
                  <input
                    id="kadi-cat-camera-upload"
                    type="file"
                    accept={SAFE_RASTER_IMAGE_ACCEPT}
                    capture="environment"
                    onClick={(e) => {
                      e.currentTarget.value = '';
                    }}
                    onChange={handleImageFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                </div>
              </div>
            </div>

            {/* Color Badge Palette */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {isAr ? 'لون تمييز الصنف في الشاشة:' : 'Badge Color on POS:'}
              </label>
              <div className="flex items-center gap-2">
                {categoryColors.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setSelectedColor(col)}
                    className={`w-7 h-7 rounded-full transition-transform flex items-center justify-center ${
                      selectedColor === col ? 'scale-115 ring-2 ring-offset-2 ring-emerald-500' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: col }}
                  >
                    {selectedColor === col && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (editingCategoryId) cancelEditMode();
                    onClose();
                  }}
                  className="flex-1 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-sm"
                >
                  {editingCategoryId
                    ? (isAr ? 'حفظ تعديلات الصنف' : 'Save Changes')
                    : (isAr ? 'حفظ الصنف الجديد' : 'Save Category')}
                </button>
              </div>

              {editingCategoryId && (
                <button
                  type="button"
                  onClick={() => {
                    const cat = categories.find((c) => c.id === editingCategoryId);
                    if (cat) handleDeleteCategory(cat);
                  }}
                  className="w-full py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors flex items-center justify-center gap-1.5 border border-rose-200 dark:border-rose-900/60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حذف هذا الصنف نهائياً' : 'Delete Category'}</span>
                </button>
              )}
            </div>
          </form>
        ) : (
          /* Manage & Edit & Delete Existing Categories Tab */
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
            {/* Integrated Add Category Header inside Manage Categories */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isAr ? `قائمة الأصناف المسجلة (${customCategories.length})` : `Categories (${customCategories.length})`}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isAr ? 'أضف صنفاً جديداً أو عدّل الأصناف الحالية' : 'Create a new category or edit existing ones'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  cancelEditMode();
                  setActiveTab('create');
                }}
                className="px-3.5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1.5 shadow-xs shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? '+ إضافة صنف' : '+ Add Category'}</span>
              </button>
            </div>

            {/* Duplicate Categories Advice & Merge Section */}
            {duplicateGroups.length > 0 ? (
              <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800 space-y-3">
                <div className="flex items-start gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <GitMerge className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h5 className="text-xs font-black text-amber-950 dark:text-amber-100">
                      {isAr
                        ? `نصيحة ذكية: لقينا ${duplicateGroups.length} ${duplicateGroups.length === 1 ? 'مجموعة أقسام متكررة' : 'مجموعات أقسام متكررة/متشابهة'}`
                        : `Found ${duplicateGroups.length} duplicate/similar category group(s)`}
                    </h5>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed">
                      {isAr
                        ? 'اختار القسم اللي بغيتي تحتافظ بيه، والدمج كينقل جميع المنتجات ديال الأقسام الأخرى إليه بلا ما يضيع حتى منتج ولا صورة.'
                        : 'Choose which category to keep; merging safely moves all products without losing photos.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {duplicateGroups.map((group) => {
                    const keepId =
                      selectedKeepByGroup[group.id] &&
                      group.members.some((m) => m.category.id === selectedKeepByGroup[group.id])
                        ? selectedKeepByGroup[group.id]
                        : group.recommendedKeepId;
                    const sourceIds = group.members
                      .map((m) => m.category.id)
                      .filter((id) => id !== keepId);
                    const preview = computeCategoryMergePreview(
                      categories,
                      products,
                      keepId,
                      sourceIds
                    );
                    const isConfirming = confirmMergeGroupId === group.id;

                    return (
                      <div
                        key={group.id}
                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/70 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                          <span className="font-black text-amber-700 dark:text-amber-300">
                            {group.reasonLabelAr} ({group.confidence}%)
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 font-semibold">
                            {group.members.length} {isAr ? 'أقسام' : 'categories'} · {group.totalProducts} {isAr ? 'منتج' : 'items'}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {group.members.map((m) => {
                            const isSelectedKeep = m.category.id === keepId;
                            return (
                              <button
                                key={m.category.id}
                                type="button"
                                onClick={() => {
                                  setSelectedKeepByGroup((prev) => ({
                                    ...prev,
                                    [group.id]: m.category.id
                                  }));
                                  if (isConfirming) setConfirmMergeGroupId(null);
                                }}
                                className={`w-full p-2 rounded-xl border text-start flex items-center justify-between gap-2 transition-colors ${
                                  isSelectedKeep
                                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                      isSelectedKeep
                                        ? 'border-emerald-600 bg-emerald-600 text-white'
                                        : 'border-slate-300 dark:border-slate-600'
                                    }`}
                                  >
                                    {isSelectedKeep && <Check className="w-2.5 h-2.5" />}
                                  </span>
                                  <div className="w-7 h-7 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
                                    <ProductImageThumb
                                      src={m.category.image}
                                      alt={m.category.name}
                                      color={m.category.color || '#059669'}
                                      fallbackIcon={<Layers className="w-3.5 h-3.5" />}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                      {m.category.name}
                                    </div>
                                    <div className="text-[10px] text-slate-500 truncate">
                                      {m.category.nameFr || m.category.nameEn || m.category.name} · {m.productCount} {isAr ? 'منتج' : 'items'}
                                    </div>
                                  </div>
                                </div>
                                <span
                                  className={`text-[10px] font-black px-2 py-0.5 rounded-md shrink-0 ${
                                    isSelectedKeep
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                  }`}
                                >
                                  {isSelectedKeep
                                    ? (isAr ? 'يتحافظ عليه' : 'Keep')
                                    : (isAr ? 'غادي يتدمج' : 'Merge')}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {preview && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-2 rounded-lg leading-relaxed">
                            {isAr ? (
                              <>
                                غادي يتنقلو <span className="font-black text-emerald-700 dark:text-emerald-400">{preview.movedProductsCount}</span> منتج لقسم{' '}
                                <span className="font-black text-slate-900 dark:text-white">«{preview.keepCategory.name}»</span>{' '}
                                (المجموع: {preview.finalProductsCount} منتج) ويتمسحو {preview.sourceCategories.length}{' '}
                                {preview.sourceCategories.length === 1 ? 'قسم مكرر' : 'أقسام مكررة'}.
                                {preview.inheritedImage && ' غادي يحتافظ تلقائياً بصورة القسم المدموج.'}
                              </>
                            ) : (
                              <>
                                {preview.movedProductsCount} items will move into "{preview.keepCategory.name}" (total {preview.finalProductsCount}) and {preview.sourceCategories.length} duplicate(s) removed.
                              </>
                            )}
                          </div>
                        )}

                        {isConfirming ? (
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setConfirmMergeGroupId(null)}
                              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => executeMerge(keepId, sourceIds)}
                              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-2xs"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{isAr ? 'تأكيد الدمج دابا' : 'Confirm Merge'}</span>
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmMergeGroupId(group.id)}
                            className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                          >
                            <GitMerge className="w-3.5 h-3.5" />
                            <span>{isAr ? 'ادمج هاد الأقسام' : 'Merge these categories'}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : customCategories.length >= 2 ? (
              <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {isAr
                    ? 'الأقسام ديالك منظمة مزيان وما لقيناش دابا أقسام متكررة. تقدر تدمج أي جوج أقسام يدوياً من زر «دمج».'
                    : 'No duplicate categories detected. You can still merge any two categories manually.'}
                </span>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {isAr
                    ? 'يمكنك تعديل أي صنف لتغيير اسمه أو التقاط صورة جديدة له من كاميرا الهاتف، أو حذفه مع نقل منتجاته بأمان.'
                    : 'You can edit any category to update its name or snap a new photo with your phone camera, or delete it safely.'}
                </span>
              </div>
            )}

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              {customCategories.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  {isAr ? 'لا توجد أصناف قابلة للتعديل أو الحذف' : 'No custom categories'}
                </div>
              ) : (
                customCategories.map((cat) => {
                  const prodCount = products.filter((p) => p.categoryId === cat.id).length;
                  const isManualMergingThis = manualMergeSourceId === cat.id;
                  const mergeTargets = customCategories.filter((c) => c.id !== cat.id);
                  const chosenTargetId =
                    manualMergeTargetId && mergeTargets.some((t) => t.id === manualMergeTargetId)
                      ? manualMergeTargetId
                      : mergeTargets[0]?.id || '';
                  const chosenTarget = mergeTargets.find((t) => t.id === chosenTargetId);

                  return (
                    <div
                      key={cat.id}
                      className="p-3.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
                            <ProductImageThumb
                              src={cat.image}
                              alt={cat.name}
                              color={cat.color || '#059669'}
                              fallbackIcon={<Layers className="w-5 h-5" />}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {cat.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {cat.nameEn || cat.name} · <span className="font-bold text-emerald-600 dark:text-emerald-400">{prodCount}</span> {isAr ? 'منتج مسجل' : 'items'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {mergeTargets.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isManualMergingThis) {
                                  setManualMergeSourceId(null);
                                  setManualMergeTargetId('');
                                } else {
                                  setManualMergeSourceId(cat.id);
                                  setManualMergeTargetId(mergeTargets[0]?.id || '');
                                }
                              }}
                              className={`px-2 py-1.5 rounded-xl border text-xs font-bold transition-colors flex items-center gap-1 ${
                                isManualMergingThis
                                  ? 'border-amber-500 bg-amber-500 text-white'
                                  : 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100'
                              }`}
                              title={isAr ? `دمج صنف ${cat.name} داخل صنف آخر` : `Merge ${cat.name} into another category`}
                            >
                              <GitMerge className="w-3.5 h-3.5" />
                              <span>{isAr ? 'دمج' : 'Merge'}</span>
                            </button>
                          )}

                          {/* Edit Category (with camera & phone photo upload) */}
                          <button
                            type="button"
                            onClick={() => startEditCategory(cat)}
                            className="px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-bold transition-colors flex items-center gap-1"
                            title={isAr ? `تعديل صنف ${cat.name} وصورته` : `Edit category ${cat.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تعديل' : 'Edit'}</span>
                          </button>

                          {/* Delete Category */}
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            className="px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 text-xs font-bold transition-colors flex items-center gap-1"
                            title={isAr ? `إلغاء وحذف صنف ${cat.name}` : `Delete category ${cat.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'حذف' : 'Delete'}</span>
                          </button>
                        </div>
                      </div>

                      {isManualMergingThis && chosenTarget && (
                        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2 text-[11px]">
                          <div className="font-bold text-amber-900 dark:text-amber-200">
                            {isAr
                              ? `دمج «${cat.name}» (${prodCount} منتج) داخل:`
                              : `Merge "${cat.name}" (${prodCount} items) into:`}
                          </div>
                          <select
                            value={chosenTargetId}
                            onChange={(e) => setManualMergeTargetId(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-xs font-bold text-slate-900 dark:text-white"
                          >
                            {mergeTargets.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({products.filter((p) => p.categoryId === t.id).length} {isAr ? 'منتج' : 'items'})
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setManualMergeSourceId(null);
                                setManualMergeTargetId('');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-300"
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => executeMerge(chosenTargetId, [cat.id])}
                              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" />
                              <span>{isAr ? `تأكيد الدمج في ${chosenTarget.name}` : 'Confirm Merge'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  cancelEditMode();
                  setActiveTab('create');
                }}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? '+ إنشاء صنف جديد الآن' : '+ Create Category'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 transition-colors"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
};
