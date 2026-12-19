import React, { useMemo } from 'react';
import type { GameRecord } from '../types/chess';
import { Filter, Swords } from 'lucide-react';

interface RivalTrackerCardProps {
  games: GameRecord[];
  onFilterByOpponent: (name: string) => void;
}

interface RivalRow {
  opponent: string;
  wins: number;
  draws: number;
  losses: number;
  total: number;
  lastResult: 'W' | 'D' | 'L';
  streak: number;
}

export const RivalTrackerCard: React.FC<RivalTrackerCardProps> = ({
  games,
  onFilterByOpponent,
}) => {
  const rivals = useMemo<RivalRow[]>(() => {
    const map = new Map<string, { wins: number; draws: number; losses: number; outcomes: ('W' | 'D' | 'L')[] }>();

    for (const g of games) {
      if (!g.userColor) continue;
      const opponent = g.userColor === 'w' ? g.black : g.white;
      if (!opponent) continue;
      const outcome: 'W' | 'D' | 'L' =
        g.result === '1/2-1/2'
          ? 'D'
          : (g.userColor === 'w' && g.result === '1-0') || (g.userColor === 'b' && g.result === '0-1')
          ? 'W'
          : 'L';
      const entry = map.get(opponent) || { wins: 0, draws: 0, losses: 0, outcomes: [] };
      if (outcome === 'W') entry.wins += 1;
      else if (outcome === 'D') entry.draws += 1;
      else entry.losses += 1;
      entry.outcomes.push(outcome);
      map.set(opponent, entry);
    }

    return Array.from(map.entries())
      .map(([opponent, data]) => {
        const lastResult = data.outcomes[0] || 'D';
        let streak = 0;
        for (const o of data.outcomes) {
          if (o === lastResult) streak += 1;
          else break;
        }
        return {
          opponent,
          wins: data.wins,
          draws: data.draws,
          losses: data.losses,
          total: data.outcomes.length,
          lastResult,
          streak,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [games]);

  if (rivals.length === 0) return null;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
          <Swords className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Head-to-Head Rival Scoreboard</span>
        </div>
        <span className="text-[11px] font-mono text-stone-400">
          {rivals.length} opponents
        </span>
      </div>

      <div className="space-y-1.5 max-h-48 overflow-y-auto thin-scroll">
        {rivals.slice(0, 8).map((r) => {
          const pct = Math.round(((r.wins + r.draws * 0.5) / r.total) * 100);
          return (
            <div
              key={r.opponent}
              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-100 dark:border-zinc-800 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                  {r.opponent}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                  +{r.wins} ={r.draws} -{r.losses} ({pct}%) · {r.lastResult}
                  {r.streak > 1 ? `×${r.streak}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onFilterByOpponent(r.opponent)}
                title={`Filter archive by ${r.opponent}`}
                className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[10px] font-semibold text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Filter className="w-3 h-3" />
                Games
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
