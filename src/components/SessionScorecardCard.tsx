import React, { useMemo } from 'react';
import type { GameRecord } from '../types/chess';
import { Activity } from 'lucide-react';

interface SessionScorecardCardProps {
  games: GameRecord[];
}

export const SessionScorecardCard: React.FC<SessionScorecardCardProps> = ({ games }) => {
  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    let w = 0;
    let d = 0;
    let l = 0;
    const recent10: ('W' | 'D' | 'L')[] = [];

    for (const g of games) {
      if (!g.userColor) continue;
      const outcome: 'W' | 'D' | 'L' =
        g.result === '1/2-1/2'
          ? 'D'
          : (g.userColor === 'w' && g.result === '1-0') ||
            (g.userColor === 'b' && g.result === '0-1')
          ? 'W'
          : 'L';
      if (recent10.length < 10) recent10.push(outcome);
      if (g.date?.startsWith(todayStr)) {
        if (outcome === 'W') w += 1;
        else if (outcome === 'D') d += 1;
        else l += 1;
      }
    }

    return { w, d, l, todayTotal: w + d + l, net: w - l, recent10: recent10.reverse() };
  }, [games]);

  if (games.length === 0) return null;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-stone-800 dark:text-zinc-200">
          <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Today&apos;s Session Scorecard</span>
        </div>
        <span className="font-mono tabular-nums text-[11px] text-stone-600 dark:text-zinc-400">
          <span className="text-emerald-600 dark:text-emerald-400 font-bold">+{stats.w}</span>{' '}
          <span>={stats.d}</span>{' '}
          <span className="text-red-500 font-bold">-{stats.l}</span>{' '}
          <span className="ml-1 opacity-75">
            ({stats.net > 0 ? `+${stats.net}` : stats.net})
          </span>
        </span>
      </div>

      {/* Last 10 games form bar */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-stone-500 dark:text-zinc-400 shrink-0">
          Last {stats.recent10.length} form
        </span>
        <div className="flex items-center gap-1">
          {stats.recent10.map((res, idx) => (
            <span
              key={idx}
              className={`w-4 h-4 rounded text-[9px] font-mono font-bold flex items-center justify-center ${
                res === 'W'
                  ? 'bg-emerald-600 text-white'
                  : res === 'L'
                  ? 'bg-red-500 text-white'
                  : 'bg-stone-300 dark:bg-zinc-700 text-stone-800 dark:text-zinc-200'
              }`}
              title={res === 'W' ? 'Win' : res === 'L' ? 'Loss' : 'Draw'}
            >
              {res}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
