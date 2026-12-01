import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PwaUpdateState, subscribePwaUpdateState } from '../../utils/pwaUpdater';
import { usePos } from '../../context/PosContext';

export const PwaUpdateBanner: React.FC = () => {
  const { language } = usePos();
  const isAr = language === 'ar';
  const [pwaState, setPwaState] = useState<PwaUpdateState | null>(null);

  useEffect(() => {
    return subscribePwaUpdateState(setPwaState);
  }, []);

  if (!pwaState || pwaState.status !== 'updating') {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 sm:bottom-5 left-1/2 -translate-x-1/2 z-[90] flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-emerald-600 text-white shadow-2xl border border-emerald-400/50 text-xs font-black animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
      <span>
        {isAr
          ? 'تم العثور على تحديث جديد — جاري تطبيق النسخة الجديدة تلقائياً...'
          : 'New version detected — updating automatically...'}
      </span>
    </div>
  );
};
