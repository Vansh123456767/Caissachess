import React, { useEffect, useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';

interface BlunderGuardCardProps {
  plyCount: number;
}

const CHECKS = [
  'Check opponent’s last move threat',
  'Scan undefended or loose pieces',
  'Confirm king safety after your move',
  'Look for checks, captures, and forcing replies',
];

const STORAGE_KEY = 'caissa_blunder_guard_count_v1';

function loadCount(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export const BlunderGuardCard: React.FC<BlunderGuardCardProps> = ({ plyCount }) => {
  const [checked, setChecked] = useState<boolean[]>([false, false, false, false]);
  const [completedSets, setCompletedSets] = useState<number>(loadCount);
  const [countedThisPly, setCountedThisPly] = useState(false);

  useEffect(() => {
    setChecked([false, false, false, false]);
    setCountedThisPly(false);
  }, [plyCount]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(completedSets));
    } catch {
      // Ignore storage quota errors
    }
  }, [completedSets]);

  const toggle = (index: number) => {
    setChecked((prev) => {
      const next = prev.map((v, i) => (i === index ? !v : v));
      if (next.every(Boolean) && !countedThisPly) {
        setCompletedSets((c) => c + 1);
        setCountedThisPly(true);
      }
      return next;
    });
  };

  const doneCount = checked.filter(Boolean).length;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
            Blunder Guard
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400 shrink-0">
          {doneCount}/4 · {completedSets} saved
        </span>
      </div>

      <div className="space-y-1.5">
        {CHECKS.map((label, idx) => {
          const isOn = checked[idx];
          return (
            <button
              key={label}
              type="button"
              onClick={() => toggle(idx)}
              className={`w-full text-left flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                isOn
                  ? 'border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                  : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800/70'
              }`}
            >
              <span
                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                  isOn
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-stone-300 dark:border-zinc-600'
                }`}
              >
                {isOn && <Check className="w-3 h-3" />}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {doneCount === CHECKS.length && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
          All four checks complete for this move.
        </p>
      )}
    </div>
  );
};
