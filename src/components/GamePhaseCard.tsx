import React, { useMemo } from 'react';
import type { BoardState, PieceType } from '../types/chess';
import { Layers } from 'lucide-react';

interface GamePhaseCardProps {
  state: BoardState;
  ply: number;
}

const ORDER: { t: PieceType; sym: string }[] = [
  { t: 'q', sym: 'Q' },
  { t: 'r', sym: 'R' },
  { t: 'b', sym: 'B' },
  { t: 'n', sym: 'N' },
  { t: 'p', sym: 'P' },
];

export const GamePhaseCard: React.FC<GamePhaseCardProps> = ({ state, ply }) => {
  const info = useMemo(() => {
    const w: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
    const b: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
    let totalPieces = 0;
    const wBColors = new Set<number>();
    const bBColors = new Set<number>();

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (!p) continue;
        totalPieces += 1;
        if (p.color === 'w') w[p.type] += 1;
        else b[p.type] += 1;
        if (p.type === 'b') {
          if (p.color === 'w') wBColors.add((r + c) % 2);
          else bBColors.add((r + c) % 2);
        }
      }
    }

    const nonKingNonPawn =
      w.q + w.r + w.b + w.n + b.q + b.r + b.b + b.n;
    const phase: 'Opening' | 'Middlegame' | 'Endgame' =
      ply <= 18 && nonKingNonPawn >= 12
        ? 'Opening'
        : nonKingNonPawn <= 6 || (w.q + b.q === 0 && nonKingNonPawn <= 8)
        ? 'Endgame'
        : 'Middlegame';

    const oppBishops =
      w.b === 1 &&
      b.b === 1 &&
      wBColors.size === 1 &&
      bBColors.size === 1 &&
      [...wBColors][0] !== [...bBColors][0];

    const queenless = w.q === 0 && b.q === 0 && nonKingNonPawn > 0;

    return {
      w,
      b,
      totalPieces,
      captured: Math.max(0, 32 - totalPieces),
      phase,
      oppBishops,
      queenless,
    };
  }, [state, ply]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Game Phase &amp; Piece Counts
          </h3>
        </div>
        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
          {info.phase}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px] font-mono tabular-nums text-center">
          <thead>
            <tr className="text-stone-500 dark:text-zinc-400 border-b border-stone-200 dark:border-zinc-800">
              <th className="py-1 text-left font-sans font-medium">Side</th>
              {ORDER.map((o) => (
                <th key={o.t} className="py-1 font-semibold">
                  {o.sym}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70">
            <tr>
              <td className="py-1 text-left font-sans font-medium text-stone-700 dark:text-zinc-300">
                White
              </td>
              {ORDER.map((o) => (
                <td key={o.t} className="py-1 text-stone-900 dark:text-zinc-100">
                  {info.w[o.t]}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-1 text-left font-sans font-medium text-stone-700 dark:text-zinc-300">
                Black
              </td>
              {ORDER.map((o) => (
                <td key={o.t} className="py-1 text-stone-900 dark:text-zinc-100">
                  {info.b[o.t]}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-zinc-400">
        <span className="font-mono tabular-nums">
          {info.totalPieces} pieces left · {info.captured} traded
        </span>
        {(info.oppBishops || info.queenless) && (
          <span className="text-amber-600 dark:text-amber-400 font-medium">
            {info.oppBishops ? 'Opposite-color bishops' : 'Queenless position'}
          </span>
        )}
      </div>
    </div>
  );
};
