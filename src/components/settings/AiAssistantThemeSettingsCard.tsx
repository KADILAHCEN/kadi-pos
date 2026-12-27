import React, { useEffect, useState } from 'react';
import { Check, Info, Moon, Sparkles, Sun, Type, ArrowUpRight } from 'lucide-react';
import {
  AI_ASSISTANT_THEME_EVENT,
  AI_ASSISTANT_THEMES,
  AI_THEME_ORDER,
  AiAssistantFontScale,
  AiAssistantThemeId,
  AiAssistantThemePrefs,
  loadAiAssistantThemePrefs,
  resolveEffectiveAiThemeId,
  saveAiAssistantThemePrefs
} from '../../utils/aiAssistantTheme';
import { usePos } from '../../context/PosContext';

const FONT_SCALE_OPTIONS: Array<{ id: AiAssistantFontScale; label: string }> = [
  { id: 'lg', label: 'كبير' },
  { id: 'md', label: 'متوسط' },
  { id: 'sm', label: 'صغير' }
];

const MiniDashboardPreview: React.FC<{ themeId: AiAssistantThemeId }> = ({ themeId }) => {
  const def = AI_ASSISTANT_THEMES[themeId];
  const t = def.tokens;
  const gradId = `mini-grad-${themeId}`;

  return (
    <div
      className="w-full rounded-2xl p-2.5 space-y-2 border overflow-hidden select-none"
      style={{
        backgroundColor: t.canvasBg,
        borderColor: t.cardBorder,
        color: t.textPrimary
      }}
    >
      {/* Top Mini KPI + Curve Row */}
      <div className="grid grid-cols-12 gap-1 sm:gap-1.5 items-stretch min-w-0">
        <div
          className="col-span-7 rounded-xl p-1.5 sm:p-2 border flex flex-col justify-between min-w-0 overflow-hidden"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="text-[8px] sm:text-[9px] font-bold truncate min-w-0" style={{ color: t.textMuted }}>
              الربح الصافي
            </span>
            <span
              className="text-[7.5px] sm:text-[8px] font-black px-1 py-0.5 rounded-md tabular-nums shrink-0"
              style={{ backgroundColor: t.accentSoftBg, color: t.accentBright }}
            >
              +18%
            </span>
          </div>
          <div className="text-[10px] sm:text-xs font-black tabular-nums mt-0.5 truncate" style={{ color: t.textPrimary }}>
            1,450.00 <span className="text-[8px] sm:text-[9px]" style={{ color: t.textMuted }}>د.م</span>
          </div>
          <svg viewBox="0 0 120 34" className="w-full max-w-full h-6 sm:h-7 mt-1 overflow-hidden block">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={t.chartProfitStroke} stopOpacity="0.45" />
                <stop offset="100%" stopColor={t.chartProfitStroke} stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <path
              d="M2,28 C18,24 28,27 44,18 C60,10 74,20 92,10 C104,4 112,6 118,3 L118,34 L2,34 Z"
              fill={`url(#${gradId})`}
            />
            <path
              d="M2,28 C18,24 28,27 44,18 C60,10 74,20 92,10 C104,4 112,6 118,3"
              fill="none"
              stroke={t.chartProfitStroke}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Mini Gauge Card */}
        <div
          className="col-span-5 rounded-xl p-1.5 sm:p-2 border flex flex-col items-center justify-center min-w-0 overflow-hidden"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <span className="text-[7.5px] sm:text-[8px] font-bold mb-1 truncate max-w-full" style={{ color: t.textMuted }}>
            صحة المحال
          </span>
          <div className="relative w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center">
            <svg viewBox="0 0 40 40" className="w-full h-full max-w-full -rotate-90 block">
              <circle
                cx="20"
                cy="20"
                r="15"
                fill="none"
                stroke={t.ringTrack}
                strokeWidth="4"
              />
              <circle
                cx="20"
                cy="20"
                r="15"
                fill="none"
                stroke={t.ringFill}
                strokeWidth="4"
                strokeDasharray="94.2"
                strokeDashoffset={themeId === 'bento_orange' ? '22' : '16'}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute text-[9px] font-black tabular-nums" style={{ color: t.textPrimary }}>
              {themeId === 'bento_orange' ? '78%' : '82'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Mini Bars / Heatmap Strip */}
      <div className="grid grid-cols-2 gap-1.5">
        <div
          className="rounded-xl p-1.5 border"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="text-[8px] font-bold mb-1" style={{ color: t.textMuted }}>
            خريطة المبيعات
          </div>
          <div className="grid grid-cols-5 gap-0.5">
            {[1, 2, 4, 3, 5, 2, 5, 4, 2, 3].map((lvl, i) => (
              <div
                key={i}
                className="h-2 rounded-[2px]"
                style={{ backgroundColor: t.heatmapLevels[lvl] }}
              />
            ))}
          </div>
        </div>
        <div
          className="rounded-xl p-1.5 border flex flex-col justify-between"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="text-[8px] font-bold" style={{ color: t.textMuted }}>
            مبيعات الأسبوع
          </div>
          <div className="flex items-end gap-1 h-4 pt-0.5">
            {[45, 70, 55, 85, 65, 100].map((pct, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-[2px]"
                style={{
                  height: `${pct}%`,
                  backgroundColor: i === 5 ? t.barActive : t.barInactive
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AiAssistantThemeSettingsCard: React.FC = () => {
  const { setCurrentTab } = usePos();
  const [prefs, setPrefs] = useState<AiAssistantThemePrefs>(() => loadAiAssistantThemePrefs());
  const [appliedToast, setAppliedToast] = useState(false);

  useEffect(() => {
    const onSync = () => {
      setPrefs(loadAiAssistantThemePrefs());
    };
    window.addEventListener(AI_ASSISTANT_THEME_EVENT, onSync);
    return () => window.removeEventListener(AI_ASSISTANT_THEME_EVENT, onSync);
  }, []);

  const effectiveThemeId = resolveEffectiveAiThemeId(prefs);
  const selectedThemeDef = AI_ASSISTANT_THEMES[prefs.themeId];

  const handleSelectTheme = (id: AiAssistantThemeId) => {
    setPrefs((prev) => {
      const next = { ...prev, themeId: id };
      saveAiAssistantThemePrefs(next);
      return next;
    });
  };

  const handleToggleAutoDayNight = () => {
    setPrefs((prev) => {
      const next = { ...prev, autoDayNight: !prev.autoDayNight };
      saveAiAssistantThemePrefs(next);
      return next;
    });
  };

  const handleChangeFontScale = (scale: AiAssistantFontScale) => {
    setPrefs((prev) => {
      const next = { ...prev, fontScale: scale };
      saveAiAssistantThemePrefs(next);
      return next;
    });
  };

  const handleApplyStyle = () => {
    saveAiAssistantThemePrefs(prefs);
    setAppliedToast(true);
    setTimeout(() => setAppliedToast(false), 3000);
  };

  const sliderValue = prefs.fontScale === 'lg' ? 0 : prefs.fontScale === 'md' ? 1 : 2;
  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    const scale: AiAssistantFontScale = v === 0 ? 'lg' : v === 2 ? 'sm' : 'md';
    handleChangeFontScale(scale);
  };

  return (
    <div
      dir="rtl"
      className="ai-card-contain p-3 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 sm:space-y-5"
    >
      {/* Header matching reference design */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base sm:text-lg text-slate-900 dark:text-white leading-tight break-words">
                ستايل المساعد الذكي
              </h3>
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300 break-words">
                بدّل شكل الصفحة كيف ما بغيتي
              </p>
            </div>
          </div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 break-words">
            4 ستايلات جاهزة — اختار اللي يعجبك و طبقو مباشرة
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCurrentTab('ai_assistant')}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-black text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
        >
          <span>افتح المساعد الذكي</span>
          <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100" />
        </button>
      </div>

      {/* 2x2 Grid of 4 Interactive Dashboard Style Cards */}
      <div className="ai-two-col-grid sm:gap-3.5">
        {AI_THEME_ORDER.map((themeId) => {
          const theme = AI_ASSISTANT_THEMES[themeId];
          const isSelected = prefs.themeId === themeId;
          const isCurrentlyActive = effectiveThemeId === themeId;

          return (
            <button
              key={themeId}
              type="button"
              onClick={() => handleSelectTheme(themeId)}
              aria-pressed={isSelected}
              className={`ai-card-contain group text-start rounded-2xl sm:rounded-3xl p-2 sm:p-2.5 border-2 transition-all cursor-pointer focus:outline-hidden ${
                isSelected
                  ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/25 shadow-md ring-2 ring-emerald-500/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="relative w-full max-w-full overflow-hidden">
                <MiniDashboardPreview themeId={themeId} />
                {isSelected && (
                  <span className="absolute top-1.5 start-1.5 sm:top-2 sm:start-2 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                    <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]" />
                  </span>
                )}
              </div>

              <div className="pt-2 px-1 pb-0.5 flex items-center justify-between gap-1.5 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                    <span className="font-black text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                      {theme.nameAr}
                    </span>
                    {prefs.autoDayNight && isCurrentlyActive && (
                      <span className="text-[9px] sm:text-[10px] font-black px-1 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        مفعّل دابا
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {theme.subtitleAr}
                  </p>
                </div>

                <span
                  className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-500'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {isSelected && <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white" />}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Auto Day/Night Toggle */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            {prefs.autoDayNight ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="font-black text-xs sm:text-sm text-slate-900 dark:text-white">
              وضع تلقائي نهار/ليل
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              يبدل الستايل حسب الوقت أوتوماتيكياً (نهاراً الفاتح النقي، وليلاً {selectedThemeDef.id === 'pure_light' ? 'الأخضر الليلي' : selectedThemeDef.nameAr})
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={prefs.autoDayNight}
          onClick={handleToggleAutoDayNight}
          className={`relative w-14 h-8 rounded-full transition-colors shrink-0 p-1 flex items-center ${
            prefs.autoDayNight ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
          }`}
        >
          <span className="w-6 h-6 rounded-full bg-white shadow-sm block" />
        </button>
      </div>

      {/* Font Size Slider & Presets */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              <Type className="w-4 h-4" />
            </div>
            <div>
              <div className="font-black text-xs sm:text-sm text-slate-900 dark:text-white">
                حجم الخط
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                كبّر ولا صغّر النصوص ديال المساعد
              </p>
            </div>
          </div>

          <span className="text-xs font-black px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            {prefs.fontScale === 'lg' ? 'كبير' : prefs.fontScale === 'sm' ? 'صغير' : 'متوسط'}
          </span>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <span className="text-xs font-black text-slate-500 dark:text-slate-400 shrink-0">A+</span>
          <input
            type="range"
            min={0}
            max={2}
            step={1}
            value={sliderValue}
            onChange={handleSliderChange}
            aria-label="حجم الخط"
            className="w-full accent-emerald-500 cursor-pointer h-2 rounded-lg"
          />
          <span className="text-xs font-black text-slate-500 dark:text-slate-400 shrink-0">A-</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {FONT_SCALE_OPTIONS.map((opt) => {
            const active = prefs.fontScale === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChangeFontScale(opt.id)}
                className={`min-h-[38px] rounded-xl text-xs font-black border transition-all ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Apply Button + Reassurance Message */}
      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={handleApplyStyle}
          className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.99]"
        >
          <Check className="w-4 h-4" />
          <span>تطبيق الستايل ({selectedThemeDef.nameAr})</span>
        </button>

        {appliedToast && (
          <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-black flex items-center justify-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>تم تطبيق ستايل «{selectedThemeDef.nameAr}» وحفظه في التطبيق</span>
          </div>
        )}

        <div className="px-4 py-2.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center justify-center gap-2">
          <Info className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>المعطيات ما كتبدلش، غير الشكل</span>
        </div>
      </div>
    </div>
  );
};
