import React, { useMemo, useState } from 'react';
import type { GameRecord } from '../types/chess';
import { Flame, Minus, Plus } from 'lucide-react';

interface DailyPlayStreakCardProps {
  games: GameRecord[];
}

const TARGET_KEY = 'caissa_daily_games_target_v1';

export const DailyPlayStreakCard: React.FC<DailyPlayStreakCardProps> = ({ games }) => {
  const [target, setTarget] = useState<number>(() => {
    try {
      const saved = parseInt(localStorage.getItem(TARGET_KEY) || '3', 10);
      return Number.isFinite(saved) && saved >= 1 && saved <= 20 ? saved : 3;
    } catch {
      return 3;
    }
  });

  const adjustTarget = (delta: number) => {
    setTarget((prev) => {
      const next = Math.max(1, Math.min(20, prev + delta));
      try {
        localStorage.setItem(TARGET_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const stats = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    let todayGames = 0;
    let todayWins = 0;
    let todayDraws = 0;
    let todayLosses = 0;

    for (const g of games) {
      const gDate = (g.date || '').slice(0, 10);
      const isToday = gDate === todayIso || (!gDate && false);
      if (!isToday) continue;
      todayGames += 1;
      const uCol = g.userColor || 'w';
      const win = (uCol === 'w' && g.result === '1-0') || (uCol === 'b' && g.result === '0-1');
      if (win) todayWins += 1;
      else if (g.result === '1/2-1/2') todayDraws += 1;
      else todayLosses += 1;
    }

    // Current consecutive win streak from most recent games
    let winStreak = 0;
    for (const g of games) {
      const uCol = g.userColor || 'w';
      const win = (uCol === 'w' && g.result === '1-0') || (uCol === 'b' && g.result === '0-1');
      if (win) winStreak += 1;
      else break;
    }

    const pct = Math.min(100, Math.round((todayGames / target) * 100));
    return { todayGames, todayWins, todayDraws, todayLosses, winStreak, pct };
  }, [games, target]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-amber-500 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Daily Play Goal
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {stats.todayGames}/{target} today
        </span>
      </div>

      <div className="h-2 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
        <div
          className="h-full bg-emerald-600 rounded-full transition-all duration-200"
          style={{ width: `${stats.pct}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-300">
          {stats.todayWins}W · {stats.todayDraws}D · {stats.todayLosses}L · Streak {stats.winStreak}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => adjustTarget(-1)}
            aria-label="Decrease daily target"
            className="p-1 rounded border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400 w-10 text-center">
            Goal {target}
          </span>
          <button
            type="button"
            onClick={() => adjustTarget(1)}
            aria-label="Increase daily target"
            className="p-1 rounded border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
