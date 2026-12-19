import React, { useMemo } from 'react';
import type { GameRecord, UserRatings } from '../types/chess';
import { BarChart3, CalendarDays, Flame } from 'lucide-react';

interface ActivityHeatmapStatsProps {
  games: GameRecord[];
  userRatings?: UserRatings;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const ActivityHeatmapStats: React.FC<ActivityHeatmapStatsProps> = ({
  games,
  userRatings,
}) => {
  const stats = useMemo(() => {
    const dayCounts = new Map<string, { games: number; puzzles: number }>();

    for (const g of games) {
      const dateStr = (g.date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
      const cur = dayCounts.get(dateStr) || { games: 0, puzzles: 0 };
      cur.games += 1;
      dayCounts.set(dateStr, cur);
    }

    try {
      const rawHistory = localStorage.getItem('caissa_solved_puzzle_history_v1');
      if (rawHistory) {
        const parsed = JSON.parse(rawHistory) as Record<string, string>;
        for (const dt of Object.values(parsed)) {
          if (typeof dt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dt)) {
            const key = dt.slice(0, 10);
            const cur = dayCounts.get(key) || { games: 0, puzzles: 0 };
            cur.puzzles += 1;
            dayCounts.set(key, cur);
          }
        }
      }
    } catch {
      // ignore storage errors
    }

    const today = new Date();
    const cells: { date: string; games: number; puzzles: number; total: number }[] = [];
    for (let i = 90; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = toIsoDate(d);
      const rec = dayCounts.get(iso) || { games: 0, puzzles: 0 };
      cells.push({
        date: iso,
        games: rec.games,
        puzzles: rec.puzzles,
        total: rec.games + rec.puzzles,
      });
    }

    const activeDays = cells.filter((c) => c.total > 0).length;

    // Group into 13 columns of 7 days for GitHub-style calendar grid
    const weeks: typeof cells[] = [];
    for (let w = 0; w < cells.length; w += 7) {
      weeks.push(cells.slice(w, w + 7));
    }

    // White vs Black W/D/L split
    const whiteGames = games.filter((g) => (g.userColor || 'w') === 'w');
    const blackGames = games.filter((g) => g.userColor === 'b');

    const summarize = (list: GameRecord[], color: 'w' | 'b') => {
      const total = list.length;
      if (total === 0) return { total: 0, w: 0, d: 0, l: 0 };
      const wins = list.filter((g) => (color === 'w' ? g.result === '1-0' : g.result === '0-1')).length;
      const draws = list.filter((g) => g.result === '1/2-1/2').length;
      const losses = total - wins - draws;
      return {
        total,
        w: Math.round((wins / total) * 100),
        d: Math.round((draws / total) * 100),
        l: Math.round((losses / total) * 100),
      };
    };

    return {
      weeks,
      activeDays,
      whiteSplit: summarize(whiteGames, 'w'),
      blackSplit: summarize(blackGames, 'b'),
    };
  }, [games]);

  const tcPools = userRatings
    ? [
        { label: 'Bullet', rating: userRatings.bullet, rd: userRatings.glicko?.bullet?.rd },
        { label: 'Blitz', rating: userRatings.blitz, rd: userRatings.glicko?.blitz?.rd },
        { label: 'Rapid', rating: userRatings.rapid, rd: userRatings.glicko?.rapid?.rd },
        { label: 'Classical', rating: userRatings.classical, rd: userRatings.glicko?.classical?.rd },
        { label: 'Chess960', rating: userRatings.chess960, rd: userRatings.glicko?.chess960?.rd },
      ]
    : [];

  return (
    <section className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 dark:border-zinc-800 pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100">
              90-Day Chess Calendar &amp; ELO Analytics
            </h2>
          </div>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Daily games played + puzzles solved across the last 13 weeks
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-stone-600 dark:text-zinc-300">
          <span className="flex items-center gap-1 font-semibold">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            {stats.activeDays} active days
          </span>
          <span>·</span>
          <span>{games.length} recorded games</span>
        </div>
      </div>

      {/* 90-Day Activity Heatmap Grid */}
      <div className="space-y-2 overflow-x-auto thin-scroll pb-1">
        <div className="flex gap-1.5 min-w-max">
          {stats.weeks.map((week, wi) => (
            <div key={wi} className="grid grid-rows-7 gap-1.5">
              {week.map((day) => {
                const intensity =
                  day.total === 0
                    ? 'bg-stone-100 dark:bg-zinc-800 border-stone-200/70 dark:border-zinc-700/60'
                    : day.total === 1
                    ? 'bg-emerald-200 dark:bg-emerald-900/60 border-emerald-300 dark:border-emerald-800'
                    : day.total <= 3
                    ? 'bg-emerald-400 dark:bg-emerald-700 border-emerald-500 dark:border-emerald-600'
                    : 'bg-emerald-600 dark:bg-emerald-500 border-emerald-700 dark:border-emerald-400';
                return (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.games} games, ${day.puzzles} puzzles`}
                    className={`w-3.5 h-3.5 rounded-[3px] border ${intensity}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-zinc-400">
          <span>90 days ago</span>
          <div className="flex items-center gap-1.5">
            <span>Less</span>
            <span className="w-2.5 h-2.5 rounded-[2px] bg-stone-100 dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700" />
            <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-200 dark:bg-emerald-900/60" />
            <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-400 dark:bg-emerald-700" />
            <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-600 dark:bg-emerald-500" />
            <span>More</span>
          </div>
          <span>Today</span>
        </div>
      </div>

      {/* White vs Black Win/Draw/Loss Bars & ELO Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-stone-200/80 dark:border-zinc-800">
        <div className="lg:col-span-6 space-y-3">
          <div className="text-xs font-bold text-stone-800 dark:text-zinc-200 flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Win / Draw / Loss Split by Color
          </div>

          {[
            { label: 'Playing White', split: stats.whiteSplit },
            { label: 'Playing Black', split: stats.blackSplit },
          ].map((row) => (
            <div key={row.label} className="space-y-1 text-xs">
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-stone-600 dark:text-zinc-400">
                <span className="font-sans font-semibold text-stone-800 dark:text-zinc-200">
                  {row.label} ({row.split.total})
                </span>
                <span>
                  {row.split.w}% W · {row.split.d}% D · {row.split.l}% L
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full overflow-hidden bg-stone-200 dark:bg-zinc-800 flex">
                {row.split.total > 0 && (
                  <>
                    <div className="bg-emerald-500" style={{ width: `${row.split.w}%` }} />
                    <div className="bg-stone-400 dark:bg-zinc-500" style={{ width: `${row.split.d}%` }} />
                    <div className="bg-rose-500" style={{ width: `${row.split.l}%` }} />
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        {tcPools.length > 0 && (
          <div className="lg:col-span-6 space-y-2.5">
            <div className="text-xs font-bold text-stone-800 dark:text-zinc-200">
              Time-Control &amp; Variant ELO Breakdown
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {tcPools.map((tc) => (
                <div
                  key={tc.label}
                  className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950"
                >
                  <div className="text-[11px] text-stone-500 dark:text-zinc-400">{tc.label}</div>
                  <div className="font-mono text-sm font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                    {tc.rating}
                    {typeof tc.rd === 'number' && tc.rd >= 110 ? '?' : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
