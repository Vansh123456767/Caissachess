import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';

export interface ShareSessionContext {
  kind: 'live-room' | 'tournament' | 'play' | 'analysis' | 'tab';
  title: string;
  subtitle: string;
  url: string;
}

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  context: ShareSessionContext;
}

export const ShareModal: React.FC<ShareModalProps> = ({ open, onClose, context }) => {
  const [copied, setCopied] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [open, context.url]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const qrSvgData = useMemo(() => {
    if (!open || !context.url) return null;
    try {
      const qr = QRCode.create(context.url, { errorCorrectionLevel: 'M' });
      const size = qr.modules.size;
      const quiet = 3;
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
  }, [open, context.url]);

  if (!open) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(context.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback selection copy
      const input = document.getElementById('caissa-share-url-input') as HTMLInputElement | null;
      if (input) {
        input.focus();
        input.select();
        document.execCommand?.('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  const handleDownloadQrPng = async () => {
    if (!context.url || downloadingQr) return;
    setDownloadingQr(true);
    try {
      const canvas = document.createElement('canvas');
      await QRCode.toCanvas(canvas, context.url, {
        width: 512,
        margin: 3,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#18181b',
          light: '#ffffff',
        },
      });
      canvas.toBlob((blob) => {
        if (!blob) return;
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `caissa-${context.kind}-qr.png`;
        a.click();
        URL.revokeObjectURL(blobUrl);
      }, 'image/png');
    } catch {
      // Ignore canvas export failures
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: `Caissa · ${context.title}`,
        text: context.subtitle,
        url: context.url,
      });
    } catch {
      // Ignore user cancel
    }
  };

  const badgeLabel =
    context.kind === 'live-room'
      ? 'Live Match Room'
      : context.kind === 'tournament'
      ? 'Tournament Lobby'
      : context.kind === 'play'
      ? 'Game Session'
      : context.kind === 'analysis'
      ? 'Analysis Board'
      : 'Caissa Workspace';

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div
        className="w-full max-w-md bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 dark:border-zinc-800 pb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h2
                id="share-modal-title"
                className="text-base font-bold text-stone-900 dark:text-zinc-100 truncate"
              >
                Share Session &amp; QR Code
              </h2>
            </div>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 truncate">
              {badgeLabel} · {context.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-500 dark:text-zinc-400 shrink-0 cursor-pointer"
            aria-label="Close share modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scannable QR Code Card */}
        <div className="flex flex-col items-center gap-3 p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          {qrSvgData ? (
            <div className="p-3 rounded-xl bg-white border border-stone-200 shadow-xs">
              <svg
                viewBox={qrSvgData.viewBox}
                className="w-48 h-48 block"
                role="img"
                aria-label={`Scannable QR code for ${context.title}`}
              >
                <rect width="100%" height="100%" fill="#ffffff" />
                <path d={qrSvgData.path} fill="#18181b" shapeRendering="crispEdges" />
              </svg>
            </div>
          ) : (
            <div className="w-48 h-48 rounded-xl bg-stone-100 dark:bg-zinc-900 flex items-center justify-center text-xs text-stone-500">
              QR unavailable
            </div>
          )}

          <div className="text-center space-y-1">
            <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100 flex items-center justify-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Scan on mobile to join directly
            </div>
            <p className="text-[11px] text-stone-500 dark:text-zinc-400">
              {context.subtitle}
            </p>
          </div>
        </div>

        {/* Copyable Direct URL */}
        <div className="space-y-2">
          <label
            htmlFor="caissa-share-url-input"
            className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400"
          >
            Direct Sharable Link
          </label>
          <div className="flex items-center gap-2">
            <input
              id="caissa-share-url-input"
              type="text"
              readOnly
              value={context.url}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs text-stone-800 dark:text-zinc-200"
            />
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        </div>

        {/* Secondary Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => void handleDownloadQrPng()}
            disabled={downloadingQr}
            className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800 text-xs font-semibold text-stone-700 dark:text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingQr ? 'Saving...' : 'Download QR PNG'}
          </button>

          <div className="flex items-center gap-2">
            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800 text-xs font-semibold text-stone-700 dark:text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Share...
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5" />
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
