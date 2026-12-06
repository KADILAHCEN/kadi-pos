import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface WebsiteErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class WebsiteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  WebsiteErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): WebsiteErrorBoundaryState {
    const message = error instanceof Error ? error.message : String(error || 'Unknown error');
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Storefront website runtime error:', error, info);
  }

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen w-full bg-[#FAFAF8] dark:bg-slate-950 text-stone-900 dark:text-slate-100 flex items-center justify-center p-4 font-sans"
        >
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 shadow-xl p-6 space-y-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold">وقع خطأ مؤقت في تحميل الموقع</h1>
              <p className="text-xs text-stone-600 dark:text-slate-400">
                المرجو إعادة تحميل الصفحة للمحاولة من جديد.
              </p>
            </div>
            {this.state.errorMessage && (
              <div
                dir="ltr"
                className="text-[11px] font-mono text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg p-2.5 break-words text-left"
              >
                {this.state.errorMessage}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>تحديث الصفحة</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
