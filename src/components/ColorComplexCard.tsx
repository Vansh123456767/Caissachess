import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { Contrast } from 'lucide-react';

interface ColorComplexCardProps {
  state: BoardState;
}

// Row 0 = rank 8, col 0 = file a => (row + col) % 2 === 0 is light (a8 is light!)
function isLight(r: number, c: number): boolean {
  return (r + c) % 2 === 0;
}

export const ColorComplexCard: React.FC<ColorComplexCardProps> = ({ state }) => {
  const stats = useMemo(() => {
    const res: Record<
      PieceColor,
      { lightPawns: number; darkPawns: number; lightB: number; darkB: number }
    > = {
      w: { lightPawns: 0, darkPawns: 0, lightB: 0, darkB: 0 },
      b: { lightPawns: 0, darkPawns: 0, lightB: 0, darkB: 0 },
    };

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (!p) continue;
        const light = isLight(r, c);
        if (p.type === 'p') {
          if (light) res[p.color].lightPawns += 1;
          else res[p.color].darkPawns += 1;
        } else if (p.type === 'b') {
          if (light) res[p.color].lightB += 1;
          else res[p.color].darkB += 1;
        }
      }
    }

    const tips: string[] = [];
    if (res.w.lightB === 1 && res.w.darkB === 0 && res.w.lightPawns >= 4) {
      tips.push('White has a light-squared bishop with many pawns on light squares (check dark-square control).');
    } else if (res.w.darkB === 1 && res.w.lightB === 0 && res.w.darkPawns >= 4) {
      tips.push('White has a dark-squared bishop with many pawns on dark squares (watch light-square holes).');
    }
    if (res.b.lightB === 1 && res.b.darkB === 0 && res.b.lightPawns >= 4) {
      tips.push('Black’s light-squared bishop is somewhat blocked by pawns on light squares.');
    } else if (res.b.darkB === 1 && res.b.lightB === 0 && res.b.darkPawns >= 4) {
      tips.push('Black’s dark-squared bishop is somewhat blocked by pawns on dark squares.');
    }

    return { res, tips };
  }, [state]);

  const fmtBishops = (light: number, dark: number) => {
    if (light > 0 && dark > 0) return 'Pair (L+D)';
    if (light > 0) return 'Light only';
    if (dark > 0) return 'Dark only';
    return 'None';
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Contrast className="w-4 h-4 text-emerald-600 shrink-0" />
        <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
          Color-Complex Alignment
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px] font-mono tabular-nums text-left">
          <thead>
            <tr className="text-stone-500 dark:text-zinc-400 border-b border-stone-200 dark:border-zinc-800 font-sans">
              <th className="py-1 font-medium">Side</th>
              <th className="py-1 font-medium">Light Pawns</th>
              <th className="py-1 font-medium">Dark Pawns</th>
              <th className="py-1 font-medium">Bishops</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70 text-stone-900 dark:text-zinc-100">
            <tr>
              <td className="py-1.5 font-sans font-medium text-stone-700 dark:text-zinc-300">White</td>
              <td className="py-1.5">{stats.res.w.lightPawns}</td>
              <td className="py-1.5">{stats.res.w.darkPawns}</td>
              <td className="py-1.5 font-sans">{fmtBishops(stats.res.w.lightB, stats.res.w.darkB)}</td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans font-medium text-stone-700 dark:text-zinc-300">Black</td>
              <td className="py-1.5">{stats.res.b.lightPawns}</td>
              <td className="py-1.5">{stats.res.b.darkPawns}</td>
              <td className="py-1.5 font-sans">{fmtBishops(stats.res.b.lightB, stats.res.b.darkB)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {stats.tips.length > 0 ? (
        <div className="space-y-1 text-[11px] text-amber-700 dark:text-amber-400 leading-snug">
          {stats.tips.map((t, i) => (
            <p key={i}>{t}</p>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-stone-500 dark:text-zinc-400">
          Place pawns opposite your remaining bishop to keep its diagonals open.
        </p>
      )}
    </div>
  );
};
