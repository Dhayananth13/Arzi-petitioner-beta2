import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const SelfTestRunner = lazy(() =>
  import('./components/SelfTestRunner.tsx').then((m) => ({
    default: m.SelfTestRunner,
  }))
);

const isSelfTest =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('selftest') === '1';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    {isSelfTest ? (
      <Suspense
        fallback={
          <div
            role="status"
            className="flex min-h-screen items-center justify-center bg-[#f6f1e7] text-sm font-semibold text-[#1d2a4d]"
          >
            Loading self-test suite…
          </div>
        }
      >
        <SelfTestRunner />
      </Suspense>
    ) : (
      <App />
    )}
  </ErrorBoundary>
);

if (
  !isSelfTest &&
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator
) {
  if ('caches' in window) {
    caches.delete('arzi-shell-v1').catch(() => undefined);
  }
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => undefined))
      .catch(() => {
        // Ignore SW registration errors in restricted/embedded contexts
      });
  });
}
