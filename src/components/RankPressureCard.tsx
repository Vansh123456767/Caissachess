import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { ArrowUpRight } from 'lucide-react';

interface RankPressureCardProps {
  state: BoardState;
}

export const RankPressureCard: React.FC<RankPressureCardProps> = ({ state }) => {
  const data = useMemo(() => {
    const calc = (color: PieceColor) => {
      let inEnemyHalf = 0;
      let onSeventh = 0;
      let pawnSum = 0;
      let pawnCount = 0;

      for (let r = 0; r < 8; r++) {
        const rankNum = 8 - r;
        const advRank = color === 'w' ? rankNum : 9 - rankNum; // 1..8 from own side
        for (let c = 0; c < 8; c++) {
          const p = state.board[r]?.[c];
          if (!p || p.color !== color) continue;
          if (p.type !== 'k' && advRank >= 5) inEnemyHalf += 1;
          if ((p.type === 'r' || p.type === 'q') && advRank === 7) onSeventh += 1;
          if (p.type === 'p') {
            pawnSum += advRank;
            pawnCount += 1;
          }
        }
      }

      return {
        inEnemyHalf,
        onSeventh,
        avgPawnRank: pawnCount > 0 ? (pawnSum / pawnCount).toFixed(1) : '—',
      };
    };

    return { w: calc('w'), b: calc('b') };
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <ArrowUpRight className="w-4 h-4 text-emerald-600 shrink-0" />
        <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
          Rank Pressure &amp; Invasion
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px] font-mono tabular-nums text-left">
          <thead>
            <tr className="text-stone-500 dark:text-zinc-400 border-b border-stone-200 dark:border-zinc-800 font-sans">
              <th className="py-1 font-medium">Metric</th>
              <th className="py-1 font-medium">White</th>
              <th className="py-1 font-medium">Black</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70 text-stone-900 dark:text-zinc-100">
            <tr>
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">Units in Enemy Half</td>
              <td className="py-1.5">{data.w.inEnemyHalf}</td>
              <td className="py-1.5">{data.b.inEnemyHalf}</td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">Heavy Pieces on 7th</td>
              <td className="py-1.5">{data.w.onSeventh}</td>
              <td className="py-1.5">{data.b.onSeventh}</td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">Avg. Pawn Rank</td>
              <td className="py-1.5">{data.w.avgPawnRank}</td>
              <td className="py-1.5">{data.b.avgPawnRank}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
