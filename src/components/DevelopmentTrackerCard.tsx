import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { Rocket } from 'lucide-react';

interface DevelopmentTrackerCardProps {
  state: BoardState;
  ply: number;
}

const MINOR_HOME: Record<PieceColor, [number, number, 'n' | 'b'][]> = {
  w: [
    [7, 1, 'n'],
    [7, 2, 'b'],
    [7, 5, 'b'],
    [7, 6, 'n'],
  ],
  b: [
    [0, 1, 'n'],
    [0, 2, 'b'],
    [0, 5, 'b'],
    [0, 6, 'n'],
  ],
};

export const DevelopmentTrackerCard: React.FC<DevelopmentTrackerCardProps> = ({ state, ply }) => {
  const stats = useMemo(() => {
    const evalSide = (color: PieceColor) => {
      const homeRow = color === 'w' ? 7 : 0;
      let stuckMinors = 0;
      for (const [r, c, type] of MINOR_HOME[color]) {
        const p = state.board[r]?.[c];
        if (p && p.color === color && p.type === type) stuckMinors += 1;
      }
      const developed = 4 - stuckMinors;
      const kingHome = state.board[homeRow]?.[4];
      const castled = !(kingHome && kingHome.color === color && kingHome.type === 'k');

      const queenHome = state.board[homeRow]?.[3];
      const queenMovedEarly =
        ply <= 14 && !(queenHome && queenHome.color === color && queenHome.type === 'q');

      const dPawnHome = state.board[color === 'w' ? 6 : 1]?.[3];
      const ePawnHome = state.board[color === 'w' ? 6 : 1]?.[4];
      const centerPawnsMoved =
        (dPawnHome && dPawnHome.color === color && dPawnHome.type === 'p' ? 0 : 1) +
        (ePawnHome && ePawnHome.color === color && ePawnHome.type === 'p' ? 0 : 1);

      return { developed, castled, queenMovedEarly, centerPawnsMoved };
    };

    const w = evalSide('w');
    const b = evalSide('b');
    const lead = w.developed - b.developed;
    return { w, b, lead };
  }, [state, ply]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Rocket className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Development Tracker
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {stats.lead === 0
            ? 'Even development'
            : stats.lead > 0
            ? `White +${stats.lead}`
            : `Black +${Math.abs(stats.lead)}`}
        </span>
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
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">Minors Off Start</td>
              <td className="py-1.5">{stats.w.developed} / 4</td>
              <td className="py-1.5">{stats.b.developed} / 4</td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">Center Pawns Moved</td>
              <td className="py-1.5">{stats.w.centerPawnsMoved} / 2</td>
              <td className="py-1.5">{stats.b.centerPawnsMoved} / 2</td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">King Left e-file</td>
              <td className="py-1.5 font-sans">{stats.w.castled ? 'Yes' : 'No'}</td>
              <td className="py-1.5 font-sans">{stats.b.castled ? 'Yes' : 'No'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {(stats.w.queenMovedEarly || stats.b.queenMovedEarly) && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400">
          Early queen move detected for{' '}
          {stats.w.queenMovedEarly && stats.b.queenMovedEarly
            ? 'both sides'
            : stats.w.queenMovedEarly
            ? 'White'
            : 'Black'}
          . Watch for tempo losses.
        </p>
      )}
    </div>
  );
};
