import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Wind } from 'lucide-react';

const TOTAL_SECONDS = 48; // 4 complete 4-4-4 box-breath cycles

export const FocusBreathCard: React.FC = () => {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= TOTAL_SECONDS) {
          setRunning(false);
          return TOTAL_SECONDS;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const cyclePos = elapsed % 12;
  const phaseLabel =
    elapsed >= TOTAL_SECONDS
      ? 'Reset complete — ready to play'
      : !running && elapsed === 0
      ? '4s inhale · 4s hold · 4s exhale'
      : cyclePos < 4
      ? 'Inhale slowly'
      : cyclePos < 8
      ? 'Hold steady'
      : 'Exhale gently';

  const remaining = Math.max(0, TOTAL_SECONDS - elapsed);
  const pct = Math.round((elapsed / TOTAL_SECONDS) * 100);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wind className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Pre-Game Focus Reset
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {remaining}s left
        </span>
      </div>

      <div className="h-1.5 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
        <div
          className="h-full bg-emerald-600 rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-stone-600 dark:text-zinc-300">
          {phaseLabel}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (elapsed >= TOTAL_SECONDS) setElapsed(0);
              setRunning((r) => !r);
            }}
            className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {running ? 'Pause' : elapsed > 0 && elapsed < TOTAL_SECONDS ? 'Resume' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setElapsed(0);
            }}
            aria-label="Reset timer"
            className="p-1.5 rounded-md border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
