import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { initPwaAutoUpdater } from './utils/pwaUpdater';
import './index.css';

initPwaAutoUpdater();

const LazyWebsiteApp = lazy(() =>
  import('./website/WebsiteApp.tsx').then((m) => ({ default: m.WebsiteApp }))
);
const LazyWebsiteErrorBoundary = lazy(() =>
  import('./website/WebsiteErrorBoundary.tsx').then((m) => ({
    default: m.WebsiteErrorBoundary
  }))
);

const isWebsiteRequested =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('website') === '1';

createRoot(document.getElementById('root')!).render(
  isWebsiteRequested ? (
    <Suspense fallback={null}>
      <LazyWebsiteErrorBoundary>
        <LazyWebsiteApp />
      </LazyWebsiteErrorBoundary>
    </Suspense>
  ) : (
    <App />
  )
);
