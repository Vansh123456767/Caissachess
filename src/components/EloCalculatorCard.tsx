import React, { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';

export const EloCalculatorCard: React.FC = () => {
  const [myRating, setMyRating] = useState(1450);
  const [oppRating, setOppRating] = useState(1500);
  const [kFactor, setKFactor] = useState(20);

  const calc = useMemo(() => {
    const exp = 1 / (1 + Math.pow(10, (oppRating - myRating) / 400));
    const winDelta = Math.round(kFactor * (1 - exp));
    const drawDelta = Math.round(kFactor * (0.5 - exp));
    const lossDelta = Math.round(kFactor * (0 - exp));

    return {
      expectedPct: Math.round(exp * 1000) / 10,
      winDelta,
      drawDelta,
      lossDelta,
    };
  }, [myRating, oppRating, kFactor]);

  const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Elo Rating &amp; Expected Score Calculator
          </h3>
        </div>
        <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          Expected {calc.expectedPct}%
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-stone-500 dark:text-zinc-400">Your Rating</span>
          <input
            type="number"
            min={100}
            max={3500}
            value={myRating}
            onChange={(e) => setMyRating(Number(e.target.value) || 0)}
            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono tabular-nums text-stone-900 dark:text-zinc-100"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-stone-500 dark:text-zinc-400">Opponent Rating</span>
          <input
            type="number"
            min={100}
            max={3500}
            value={oppRating}
            onChange={(e) => setOppRating(Number(e.target.value) || 0)}
            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono tabular-nums text-stone-900 dark:text-zinc-100"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-stone-500 dark:text-zinc-400">K-Factor</span>
          <select
            value={kFactor}
            onChange={(e) => setKFactor(Number(e.target.value))}
            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono tabular-nums text-stone-900 dark:text-zinc-100"
          >
            <option value={10}>10 (Grandmaster / stable)</option>
            <option value={15}>15 (Established)</option>
            <option value={20}>20 (Standard FIDE)</option>
            <option value={32}>32 (Active club)</option>
            <option value={40}>40 (Junior / provisional)</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3 font-mono tabular-nums text-center">
        <div className="p-3 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60">
          <div className="text-[11px] font-sans text-emerald-700 dark:text-emerald-400">If You Win</div>
          <div className="text-lg font-bold text-stone-900 dark:text-zinc-100">{myRating + calc.winDelta}</div>
          <div className="text-xs text-emerald-700 dark:text-emerald-400">{fmt(calc.winDelta)}</div>
        </div>
        <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[11px] font-sans text-stone-500 dark:text-zinc-400">If Draw</div>
          <div className="text-lg font-bold text-stone-900 dark:text-zinc-100">{myRating + calc.drawDelta}</div>
          <div className="text-xs text-stone-600 dark:text-zinc-400">{fmt(calc.drawDelta)}</div>
        </div>
        <div className="p-3 rounded-lg bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60">
          <div className="text-[11px] font-sans text-rose-700 dark:text-rose-400">If Loss</div>
          <div className="text-lg font-bold text-stone-900 dark:text-zinc-100">{myRating + calc.lossDelta}</div>
          <div className="text-xs text-rose-700 dark:text-rose-400">{fmt(calc.lossDelta)}</div>
        </div>
      </div>
    </div>
  );
};
