import React, { useMemo, useState } from 'react';
import type { GameRecord } from '../types/chess';
import { Award, BookOpen, TrendingDown } from 'lucide-react';

interface RepertoireStatsCardProps {
  games: GameRecord[];
}

interface OpeningStatRow {
  name: string;
  eco: string;
  count: number;
  wins: number;
  draws: number;
  losses: number;
  scorePct: number;
}

export const RepertoireStatsCard: React.FC<RepertoireStatsCardProps> = ({ games }) => {
  const [side, setSide] = useState<'w' | 'b'>('w');

  const rows = useMemo<OpeningStatRow[]>(() => {
    const map = new Map<string, OpeningStatRow>();
    for (const g of games) {
      if (g.userColor !== side) continue;
      const name = g.openingName || `${g.variant.toUpperCase()} Start`;
      const eco = g.openingEco || '—';
      const key = `${eco}:${name}`;
      const existing = map.get(key) || {
        name,
        eco,
        count: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        scorePct: 0,
      };
      existing.count += 1;
      const won =
        (side === 'w' && g.result === '1-0') || (side === 'b' && g.result === '0-1');
      const drew = g.result === '1/2-1/2';
      if (won) existing.wins += 1;
      else if (drew) existing.draws += 1;
      else existing.losses += 1;
      existing.scorePct = Math.round(((existing.wins + existing.draws * 0.5) / existing.count) * 100);
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [games, side]);

  const qualified = rows.filter((r) => r.count >= 1);
  const best = qualified.length
    ? [...qualified].sort((a, b) => b.scorePct - a.scorePct || b.count - a.count)[0]
    : null;
  const weakest = qualified.length >= 2
    ? [...qualified].sort((a, b) => a.scorePct - b.scorePct || b.count - a.count)[0]
    : null;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Repertoire Readiness by Color
          </h3>
        </div>
        <div className="inline-flex p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-800 text-[11px]">
          <button
            type="button"
            onClick={() => setSide('w')}
            className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
              side === 'w'
                ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-500 dark:text-zinc-400'
            }`}
          >
            As White
          </button>
          <button
            type="button"
            onClick={() => setSide('b')}
            className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
              side === 'b'
                ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-500 dark:text-zinc-400'
            }`}
          >
            As Black
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-zinc-400 py-2">
          No games recorded as {side === 'w' ? 'White' : 'Black'} yet.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {best && (
              <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-emerald-700 dark:text-emerald-400">
                    Strongest Line
                  </div>
                  <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                    {best.name} ({best.scorePct}%)
                  </div>
                </div>
              </div>
            )}
            {weakest && weakest.name !== best?.name && (
              <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-amber-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-amber-700 dark:text-amber-400">
                    Needs Study
                  </div>
                  <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                    {weakest.name} ({weakest.scorePct}%)
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2 max-h-44 overflow-y-auto thin-scroll">
            {rows.slice(0, 8).map((r) => (
              <div key={`${r.eco}:${r.name}`} className="space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-stone-800 dark:text-zinc-200 truncate">
                    <span className="font-mono text-[11px] text-stone-400 mr-1.5">{r.eco}</span>
                    {r.name}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-stone-500 dark:text-zinc-400 shrink-0">
                    +{r.wins} ={r.draws} -{r.losses} ({r.scorePct}%)
                  </span>
                </div>
                <div className="h-1.5 bg-stone-100 dark:bg-zinc-800 rounded overflow-hidden flex">
                  <div className="bg-emerald-500" style={{ width: `${(r.wins / r.count) * 100}%` }} />
                  <div className="bg-stone-400" style={{ width: `${(r.draws / r.count) * 100}%` }} />
                  <div className="bg-red-500" style={{ width: `${(r.losses / r.count) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
