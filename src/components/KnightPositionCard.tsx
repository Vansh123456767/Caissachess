import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';
import { ShieldAlert } from 'lucide-react';

interface KnightPositionCardProps {
  state: BoardState;
}

interface KnightEntry {
  id: string;
  color: PieceColor;
  sq: string;
  zone: 'Center' | 'Inner' | 'Rim';
  moves: number;
  pawnProtected: boolean;
  pawnAttacked: boolean;
}

const KNIGHT_OFFSETS: [number, number][] = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

function classifyZone(r: number, c: number): KnightEntry['zone'] {
  const onRim = r === 0 || r === 7 || c === 0 || c === 7;
  if (onRim) return 'Rim';
  const inCenter = r >= 2 && r <= 5 && c >= 2 && c <= 5;
  return inCenter ? 'Center' : 'Inner';
}

export const KnightPositionCard: React.FC<KnightPositionCardProps> = ({ state }) => {
  const knights = useMemo<KnightEntry[]>(() => {
    const out: KnightEntry[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (!p || p.type !== 'n') continue;

        let moves = 0;
        for (const [dr, dc] of KNIGHT_OFFSETS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const target = state.board[nr]?.[nc];
          if (!target || target.color !== p.color) moves += 1;
        }

        const friendlyPawnRow = p.color === 'w' ? r + 1 : r - 1;
        const enemyPawnRow = p.color === 'w' ? r - 1 : r + 1;

        const pawnProtected = [c - 1, c + 1].some((fc) => {
          const fp = state.board[friendlyPawnRow]?.[fc];
          return fp && fp.color === p.color && fp.type === 'p';
        });

        const pawnAttacked = [c - 1, c + 1].some((ec) => {
          const ep = state.board[enemyPawnRow]?.[ec];
          return ep && ep.color !== p.color && ep.type === 'p';
        });

        out.push({
          id: `${p.color}-${r}-${c}`,
          color: p.color,
          sq: coordToSq(r, c),
          zone: classifyZone(r, c),
          moves,
          pawnProtected,
          pawnAttacked,
        });
      }
    }
    return out;
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
            Knight Zones &amp; Outposts
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400 shrink-0">
          {knights.length} on board
        </span>
      </div>

      {knights.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-zinc-400">
          No knights remain in this position.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] tabular-nums text-left">
            <thead>
              <tr className="text-stone-500 dark:text-zinc-400 border-b border-stone-200 dark:border-zinc-800">
                <th className="py-1 font-medium">Knight</th>
                <th className="py-1 font-medium">Zone</th>
                <th className="py-1 font-medium">Moves</th>
                <th className="py-1 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70 text-stone-900 dark:text-zinc-100">
              {knights.map((k) => {
                const status = k.pawnAttacked
                  ? 'Attacked by pawn'
                  : k.zone === 'Center' && k.pawnProtected
                    ? 'Anchored outpost'
                    : k.pawnProtected
                      ? 'Pawn-supported'
                      : k.zone === 'Rim'
                        ? 'Rim square'
                        : 'Unprotected';
                return (
                  <tr key={k.id}>
                    <td className="py-1.5 font-mono">
                      {k.color === 'w' ? 'W' : 'B'} N{k.sq}
                    </td>
                    <td className="py-1.5 text-stone-600 dark:text-zinc-300">{k.zone}</td>
                    <td className="py-1.5 font-mono">{k.moves}</td>
                    <td className="py-1.5 text-stone-600 dark:text-zinc-300">{status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
