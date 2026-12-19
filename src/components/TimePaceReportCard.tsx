import React, { useMemo } from 'react';
import type { GameRecord } from '../types/chess';
import { Clock, Flame, Hourglass } from 'lucide-react';

interface TimePaceReportCardProps {
  games: GameRecord[];
}

export const TimePaceReportCard: React.FC<TimePaceReportCardProps> = ({ games }) => {
  const stats = useMemo(() => {
    const openingMs: number[] = [];
    const middleMs: number[] = [];
    const endMs: number[] = [];
    let rushCount = 0;
    let deepCount = 0;
    let trackedMoves = 0;
    let trackedGames = 0;

    for (const g of games) {
      if (!g.moveTimesMs || g.moveTimesMs.length === 0) continue;
      trackedGames += 1;
      for (let i = 0; i < g.moveTimesMs.length; i++) {
        // Filter to user's own moves when userColor is known
        const isWhiteMove = i % 2 === 0;
        if (g.userColor && ((g.userColor === 'w') !== isWhiteMove)) continue;
        const ms = g.moveTimesMs[i];
        if (typeof ms !== 'number' || ms <= 0 || ms > 600000) continue;
        trackedMoves += 1;
        if (ms < 3000) rushCount += 1;
        if (ms > 15000) deepCount += 1;
        const moveNum = Math.floor(i / 2) + 1;
        if (moveNum <= 10) openingMs.push(ms);
        else if (moveNum <= 25) middleMs.push(ms);
        else endMs.push(ms);
      }
    }

    const avgSec = (arr: number[]) =>
      arr.length === 0 ? 0 : arr.reduce((a, b) => a + b, 0) / arr.length / 1000;

    const phases = [
      { label: 'Opening (1–10)', avg: avgSec(openingMs), count: openingMs.length },
      { label: 'Middlegame (11–25)', avg: avgSec(middleMs), count: middleMs.length },
      { label: 'Endgame (26+)', avg: avgSec(endMs), count: endMs.length },
    ];
    const maxAvg = Math.max(1, ...phases.map((p) => p.avg));

    return { trackedGames, trackedMoves, phases, maxAvg, rushCount, deepCount };
  }, [games]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Time-Management &amp; Move-Pace Report
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {stats.trackedGames} games · {stats.trackedMoves} timed moves
        </span>
      </div>

      {stats.trackedMoves === 0 ? (
        <p className="text-xs text-stone-500 dark:text-zinc-400 py-2">
          Play a timed game to unlock your phase-by-phase thinking speed breakdown.
        </p>
      ) : (
        <>
          <div className="space-y-2.5">
            {stats.phases.map((p) => (
              <div key={p.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-stone-700 dark:text-zinc-300">
                    {p.label}
                  </span>
                  <span className="font-mono tabular-nums text-stone-900 dark:text-zinc-100">
                    {p.count > 0 ? `${p.avg.toFixed(1)}s / move` : '—'}
                  </span>
                </div>
                <div className="h-2 bg-stone-100 dark:bg-zinc-800 rounded overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded transition-all"
                    style={{ width: `${Math.round((p.avg / stats.maxAvg) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-200/70 dark:border-zinc-800 text-xs">
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500 shrink-0" />
              <div className="font-mono tabular-nums">
                <div className="text-[11px] font-sans text-stone-500 dark:text-zinc-400">
                  Fast Rushes (&lt;3s)
                </div>
                <div className="font-bold text-stone-900 dark:text-zinc-100">
                  {stats.rushCount} ({Math.round((stats.rushCount / stats.trackedMoves) * 100)}%)
                </div>
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 flex items-center gap-2">
              <Hourglass className="w-4 h-4 text-sky-500 shrink-0" />
              <div className="font-mono tabular-nums">
                <div className="text-[11px] font-sans text-stone-500 dark:text-zinc-400">
                  Deep Thinks (&gt;15s)
                </div>
                <div className="font-bold text-stone-900 dark:text-zinc-100">
                  {stats.deepCount} ({Math.round((stats.deepCount / stats.trackedMoves) * 100)}%)
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
