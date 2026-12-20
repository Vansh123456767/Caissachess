import React, { useMemo } from 'react';
import type { BoardState, PieceType } from '../types/chess';
import { getLegalMoves, isInCheck } from '../engine/chessEngine';
import { Activity } from 'lucide-react';

interface MobilitySummaryCardProps {
  state: BoardState;
}

const PIECE_ORDER: { type: PieceType; label: string }[] = [
  { type: 'q', label: 'Queen' },
  { type: 'r', label: 'Rook' },
  { type: 'b', label: 'Bishop' },
  { type: 'n', label: 'Knight' },
  { type: 'p', label: 'Pawn' },
  { type: 'k', label: 'King' },
];

export const MobilitySummaryCard: React.FC<MobilitySummaryCardProps> = ({ state }) => {
  const data = useMemo(() => {
    const emptyCounts = (): Record<PieceType, number> => ({
      p: 0, n: 0, b: 0, r: 0, q: 0, k: 0,
    });

    const wCounts = emptyCounts();
    const bCounts = emptyCounts();

    const wMoves =
      state.turn === 'w' || !isInCheck(state.board, 'b', state.variant)
        ? getLegalMoves({ ...state, turn: 'w' })
        : [];
    const bMoves =
      state.turn === 'b' || !isInCheck(state.board, 'w', state.variant)
        ? getLegalMoves({ ...state, turn: 'b' })
        : [];

    for (const mv of wMoves) {
      if (!mv.from) continue;
      const p = state.board[mv.from[0]]?.[mv.from[1]];
      if (p) wCounts[p.type] += 1;
    }
    for (const mv of bMoves) {
      if (!mv.from) continue;
      const p = state.board[mv.from[0]]?.[mv.from[1]];
      if (p) bCounts[p.type] += 1;
    }

    const wTotal = wMoves.length;
    const bTotal = bMoves.length;
    const diff = wTotal - bTotal;

    return { wCounts, bCounts, wTotal, bTotal, diff };
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Mobility by Piece Type
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          W {data.wTotal} · B {data.bTotal} ({data.diff >= 0 ? `+${data.diff}` : data.diff})
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px] font-mono tabular-nums text-center">
          <thead>
            <tr className="text-stone-500 dark:text-zinc-400 border-b border-stone-200 dark:border-zinc-800 font-sans">
              <th className="py-1 text-left font-medium">Piece</th>
              <th className="py-1 font-medium">White</th>
              <th className="py-1 font-medium">Black</th>
              <th className="py-1 text-right font-medium">Diff</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70">
            {PIECE_ORDER.map(({ type, label }) => {
              const w = data.wCounts[type];
              const b = data.bCounts[type];
              const d = w - b;
              return (
                <tr key={type}>
                  <td className="py-1 text-left font-sans text-stone-700 dark:text-zinc-300">
                    {label}
                  </td>
                  <td className="py-1 text-stone-900 dark:text-zinc-100">{w}</td>
                  <td className="py-1 text-stone-900 dark:text-zinc-100">{b}</td>
                  <td
                    className={`py-1 text-right font-semibold ${
                      d > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : d < 0
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-stone-400 dark:text-zinc-500'
                    }`}
                  >
                    {d > 0 ? `+${d}` : d}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
