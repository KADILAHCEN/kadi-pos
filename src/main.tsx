import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import { WebsiteApp } from './website/WebsiteApp.tsx';
import { WebsiteErrorBoundary } from './website/WebsiteErrorBoundary.tsx';
import { initPwaAutoUpdater } from './utils/pwaUpdater';
import './index.css';

initPwaAutoUpdater();

const LazyPosApp = lazy(() => import('./App.tsx'));

const isPosAppRequested =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('pos') === '1';

createRoot(document.getElementById('root')!).render(
  isPosAppRequested ? (
    <AppErrorBoundary>
      <Suspense fallback={null}>
        <LazyPosApp />
      </Suspense>
    </AppErrorBoundary>
  ) : (
    <WebsiteErrorBoundary>
      <WebsiteApp />
    </WebsiteErrorBoundary>
  )
);

