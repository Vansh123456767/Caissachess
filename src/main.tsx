import React, { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __CAISSA_APP_MOUNTED__?: boolean;
    __CAISSA_APP_ERROR__?: boolean;
    __CAISSA_SPLASH_DONE__?: boolean;
    __caissaDismissSplash?: () => void;
  }
}

interface BoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    if (typeof window !== 'undefined') {
      window.__CAISSA_APP_ERROR__ = true;
      window.__caissaDismissSplash?.();
    }
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (typeof window !== 'undefined') {
      window.__CAISSA_APP_ERROR__ = true;
      window.__caissaDismissSplash?.();
    }
    console.error('Caissa render error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-stone-50 text-stone-900">
          <div className="max-w-md w-full bg-white border border-stone-200 rounded-xl p-6 space-y-4 shadow-sm">
            <h1 className="text-lg font-bold">Unable to load Caissa Chess</h1>
            <p className="text-sm text-stone-600">
              {this.state.error.message || 'An unexpected browser error occurred.'}
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.clear();
                } catch {
                  // ignore
                }
                window.location.reload();
              }}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold"
            >
              Reset Local Data &amp; Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if (typeof window !== 'undefined' && 'caches' in window) {
  window.caches.delete('caissa-pages-cache').catch(() => {});
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    try {
      if (sessionStorage.getItem('caissa_sw_reloaded_v5')) return;
      sessionStorage.setItem('caissa_sw_reloaded_v5', '1');
    } catch {
      // ignore
    }
    refreshing = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        regs.forEach((reg) => {
          reg.update().catch(() => {});
        });
      })
      .catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
