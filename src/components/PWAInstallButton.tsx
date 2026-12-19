import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const PUBLIC_PHONE_APP_URL = 'https://caissachessstudio.in';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [platformTab, setPlatformTab] = useState<'android' | 'ios'>(() =>
    isIOS ? 'ios' : 'android'
  );
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (isIOS) setPlatformTab('ios');
    else if (isAndroid) setPlatformTab('android');
  }, [isIOS, isAndroid]);

  useEffect(() => {
    if (!showPhoneModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPhoneModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showPhoneModal]);

  const phoneInstallUrl = useMemo(() => {
    if (typeof window === 'undefined') return PUBLIC_PHONE_APP_URL;
    const host = window.location.hostname;
    if (host === 'caissachessstudio.in' || host === 'www.caissachessstudio.in') {
      return window.location.origin;
    }
    if (host.endsWith('.github.io')) {
      return window.location.origin + window.location.pathname.replace(/\/index\.html$/, '');
    }
    return PUBLIC_PHONE_APP_URL;
  }, []);

  const qrSvgData = useMemo(() => {
    if (!showPhoneModal) return null;
    try {
      const qr = QRCode.create(phoneInstallUrl, { errorCorrectionLevel: 'M' });
      const size = qr.modules.size;
      const quiet = 2;
      const totalSize = size + quiet * 2;
      const parts: string[] = [];
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          if (qr.modules.get(r, c)) {
            parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
          }
        }
      }
      return {
        viewBox: `0 0 ${totalSize} ${totalSize}`,
        path: parts.join(''),
      };
    } catch {
      return null;
    }
  }, [showPhoneModal, phoneInstallUrl]);

  if (isInstalled) return null;

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowPhoneModal(true);
  };

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(phoneInstallUrl).then(() => {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handlePrimaryClick()}
        className="px-2.5 py-1.5 rounded-lg border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        title="Download & install Caissa Chess app on your phone"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{isInstallable ? 'Install App' : 'Get App'}</span>
      </button>

      {showPhoneModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          onClick={() => setShowPhoneModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="phone-install-title"
            className="w-full max-w-md rounded-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="phone-install-title"
                    className="text-base font-bold text-stone-900 dark:text-zinc-100"
                  >
                    Download Caissa on Phone
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Installs directly on your home screen &amp; works offline.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPhoneModal(false)}
                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Install App Now
              </button>
            )}

            <div className="flex items-center gap-4 p-3 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950/60">
              {qrSvgData && (
                <div className="bg-white p-1.5 rounded-lg border border-stone-200 shrink-0">
                  <svg
                    viewBox={qrSvgData.viewBox}
                    className="w-20 h-20 text-zinc-950"
                    role="img"
                    aria-label="QR code to open Caissa Chess on phone"
                  >
                    <rect width="100%" height="100%" fill="#ffffff" />
                    <path d={qrSvgData.path} fill="currentColor" />
                  </svg>
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <div className="text-xs font-semibold text-stone-800 dark:text-zinc-200">
                  1. Open on your phone browser:
                </div>
                <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400 truncate">
                  {phoneInstallUrl}
                </div>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="px-2.5 py-1 rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-[11px] font-semibold text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied Link
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Phone Link
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-stone-100 dark:bg-zinc-800">
                <button
                  type="button"
                  onClick={() => setPlatformTab('android')}
                  className={`py-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    platformTab === 'android'
                      ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                      : 'text-stone-600 dark:text-zinc-400'
                  }`}
                >
                  Android (Chrome)
                </button>
                <button
                  type="button"
                  onClick={() => setPlatformTab('ios')}
                  className={`py-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    platformTab === 'ios'
                      ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                      : 'text-stone-600 dark:text-zinc-400'
                  }`}
                >
                  iPhone / iPad (Safari)
                </button>
              </div>

              {platformTab === 'android' ? (
                <ol className="text-xs text-stone-600 dark:text-zinc-300 space-y-1.5 pl-4 list-decimal leading-relaxed">
                  <li>
                    Open <strong>caissachessstudio.in</strong> in <strong>Chrome</strong> on your
                    phone.
                  </li>
                  <li>
                    Tap the <strong>Install App</strong> button at the top, or tap Chrome&apos;s{' '}
                    <strong>⋮</strong> menu → <strong>Install app</strong> (or{' '}
                    <strong>Add to Home screen</strong>).
                  </li>
                  <li>
                    Tap <strong>Install</strong>—the Caissa Chess icon appears on your home screen.
                  </li>
                </ol>
              ) : (
                <ol className="text-xs text-stone-600 dark:text-zinc-300 space-y-1.5 pl-4 list-decimal leading-relaxed">
                  <li>
                    Open <strong>caissachessstudio.in</strong> in <strong>Safari</strong> on your
                    iPhone or iPad.
                  </li>
                  <li>
                    Tap the <strong>Share</strong> button (square with an up arrow) in the Safari
                    toolbar.
                  </li>
                  <li>
                    Scroll down, tap <strong>Add to Home Screen</strong>, then tap{' '}
                    <strong>Add</strong>.
                  </li>
                </ol>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowPhoneModal(false)}
              className="w-full py-2 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode — Local Play &amp; Puzzles Ready</span>
    </div>
  );
};
