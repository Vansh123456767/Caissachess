import React, { useMemo } from 'react';
import type { GameRecord } from '../types/chess';
import { BarChart3 } from 'lucide-react';

interface ColorAndLengthCardProps {
  games: GameRecord[];
}

interface BucketStats {
  label: string;
  w: number;
  d: number;
  l: number;
  total: number;
}

export const ColorAndLengthCard: React.FC<ColorAndLengthCardProps> = ({ games }) => {
  const { byColor, byLength } = useMemo(() => {
    const colorMap: Record<'w' | 'b', BucketStats> = {
      w: { label: 'As White', w: 0, d: 0, l: 0, total: 0 },
      b: { label: 'As Black', w: 0, d: 0, l: 0, total: 0 },
    };
    const lengthMap: BucketStats[] = [
      { label: 'Short (≤20 moves)', w: 0, d: 0, l: 0, total: 0 },
      { label: 'Medium (21–40)', w: 0, d: 0, l: 0, total: 0 },
      { label: 'Long (41+ moves)', w: 0, d: 0, l: 0, total: 0 },
    ];

    for (const g of games) {
      if (!g.userColor) continue;
      const outcome: 'w' | 'd' | 'l' =
        g.result === '1/2-1/2'
          ? 'd'
          : (g.userColor === 'w' && g.result === '1-0') ||
            (g.userColor === 'b' && g.result === '0-1')
          ? 'w'
          : 'l';

      const cb = colorMap[g.userColor];
      cb[outcome] += 1;
      cb.total += 1;

      const fullMoves = Math.ceil((g.moves?.length || 0) / 2);
      const lb =
        fullMoves <= 20 ? lengthMap[0] : fullMoves <= 40 ? lengthMap[1] : lengthMap[2];
      lb[outcome] += 1;
      lb.total += 1;
    }

    return { byColor: [colorMap.w, colorMap.b], byLength: lengthMap };
  }, [games]);

  const renderRow = (b: BucketStats) => {
    const pct = b.total ? Math.round(((b.w + b.d * 0.5) / b.total) * 100) : 0;
    return (
      <div key={b.label} className="space-y-1 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-stone-700 dark:text-zinc-300">{b.label}</span>
          <span className="font-mono tabular-nums text-[11px] text-stone-500 dark:text-zinc-400">
            {b.total === 0 ? 'No games' : `+${b.w} =${b.d} -${b.l} (${pct}%)`}
          </span>
        </div>
        <div className="h-2 bg-stone-100 dark:bg-zinc-800 rounded overflow-hidden flex">
          {b.total > 0 && (
            <>
              <div className="bg-emerald-500" style={{ width: `${(b.w / b.total) * 100}%` }} />
              <div className="bg-stone-400" style={{ width: `${(b.d / b.total) * 100}%` }} />
              <div className="bg-red-500" style={{ width: `${(b.l / b.total) * 100}%` }} />
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-4 h-4 text-emerald-600 shrink-0" />
        <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
          Color Split &amp; Game Length Insights
        </h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-2.5">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-stone-500 dark:text-zinc-400">
            Performance by Color
          </div>
          {byColor.map(renderRow)}
        </div>
        <div className="space-y-2.5">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-stone-500 dark:text-zinc-400">
            Performance by Game Length
          </div>
          {byLength.map(renderRow)}
        </div>
      </div>
    </div>
  );
};
