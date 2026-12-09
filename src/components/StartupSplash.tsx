import React, { useEffect, useRef, useState } from 'react';

interface StartupSplashProps {
  isDark?: boolean;
  onComplete: () => void;
}

export const StartupSplash: React.FC<StartupSplashProps> = ({
  isDark = false,
  onComplete,
}) => {
  const [hasNativeSplash] = useState<boolean>(() =>
    typeof document !== 'undefined' && Boolean(document.getElementById('caissa-startup-splash'))
  );
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (hasNativeSplash) {
      if (window.__CAISSA_SPLASH_DONE__ || !document.getElementById('caissa-startup-splash')) {
        onCompleteRef.current();
        return;
      }
      const checkTimer = window.setInterval(() => {
        if (window.__CAISSA_SPLASH_DONE__ || !document.getElementById('caissa-startup-splash')) {
          window.clearInterval(checkTimer);
          onCompleteRef.current();
        }
      }, 100);
      return () => window.clearInterval(checkTimer);
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fillDurationMs = 6000;
    const holdDurationMs = 200;
    const fadeDurationMs = prefersReducedMotion ? 150 : 320;

    let rafId = 0;
    let intervalId: number | undefined;
    let holdTimer: number | undefined;
    let doneTimer: number | undefined;
    let finished = false;
    const startWallTime = Date.now();

    const finishLoading = () => {
      if (finished) return;
      finished = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (intervalId !== undefined) window.clearInterval(intervalId);
      setProgress(100);
      holdTimer = window.setTimeout(() => {
        setFadingOut(true);
        doneTimer = window.setTimeout(() => {
          onCompleteRef.current();
        }, fadeDurationMs);
      }, holdDurationMs);
    };

    const updateProgress = () => {
      if (finished) return;
      const elapsed = Math.max(0, Date.now() - startWallTime);
      const t = Math.min(1, elapsed / fillDurationMs);
      const smooth = -(Math.cos(Math.PI * t) - 1) / 2;
      const eased = 0.45 * t + 0.55 * smooth;
      setProgress(eased * 100);
      if (t >= 1) {
        finishLoading();
      }
    };

    const tick = () => {
      updateProgress();
      if (!finished) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    intervalId = window.setInterval(updateProgress, 50);

    return () => {
      finished = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (intervalId !== undefined) window.clearInterval(intervalId);
      if (holdTimer !== undefined) window.clearTimeout(holdTimer);
      if (doneTimer !== undefined) window.clearTimeout(doneTimer);
    };
  }, [hasNativeSplash]);

  if (hasNativeSplash) {
    return null;
  }

  const roundedPercent = Math.round(progress);
  const barFillWidth = Math.max(0, Math.min(320, (progress / 100) * 320));

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col w-full h-full select-none transition-opacity duration-300 ${
        isDark
          ? 'bg-zinc-950 text-zinc-100'
          : 'bg-stone-50 text-stone-900'
      } ${fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      aria-label="Starting Caissa"
    >
      {/* Upper half: centers "Caissa" horizontally and places it just above vertical center */}
      <div className="h-1/2 w-full flex flex-col items-center justify-end pb-7 sm:pb-9 px-6">
        <h1
          className={`font-display text-5xl sm:text-6xl font-bold tracking-tight ${
            isDark ? 'text-zinc-100' : 'text-stone-900'
          }`}
        >
          Caissa
        </h1>
      </div>

      {/* Lower half: places the loading sign and loading bar just below vertical center */}
      <div className="h-1/2 w-full flex flex-col items-center justify-start pt-7 sm:pt-9 px-6">
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5"
        >
          <svg
            className="w-5 h-5 animate-spin shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="12"
              cy="12"
              r="9.5"
              strokeWidth="2.5"
              className={isDark ? 'stroke-zinc-800' : 'stroke-stone-200'}
            />
            <path
              d="M12 2.5A9.5 9.5 0 0 1 21.5 12"
              strokeWidth="2.5"
              strokeLinecap="round"
              className={isDark ? 'stroke-emerald-500' : 'stroke-emerald-600'}
            />
          </svg>
          <span
            className={`text-sm font-medium tracking-wide ${
              isDark ? 'text-zinc-300' : 'text-stone-700'
            }`}
          >
            Loading
          </span>
          <span
            className={`font-mono tabular-nums text-xs ${
              isDark ? 'text-zinc-500' : 'text-stone-500'
            }`}
          >
            {roundedPercent}%
          </span>
        </div>

        <div
          className={`mt-3.5 w-64 sm:w-80 h-2 rounded-md overflow-hidden ${
            isDark ? 'bg-zinc-800' : 'bg-stone-200'
          }`}
          role="progressbar"
          aria-valuenow={roundedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Loading progress"
        >
          <svg
            viewBox="0 0 320 8"
            preserveAspectRatio="none"
            className="w-full h-full block"
            aria-hidden="true"
          >
            <rect
              x={0}
              y={0}
              width={barFillWidth}
              height={8}
              rx={4}
              className={isDark ? 'fill-emerald-500' : 'fill-emerald-600'}
            />
          </svg>
        </div>
      </div>
    </div>
  );
};
