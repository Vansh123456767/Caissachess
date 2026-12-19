import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { Grid3x3 } from 'lucide-react';

interface CenterControlCardProps {
  state: BoardState;
}

const CENTER_FILES = [2, 3, 4, 5]; // c, d, e, f
const CENTER_RANKS = [2, 3, 4, 5]; // row indices 2..5 => rank 6..3
const FILE_LABELS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function countAttackers(state: BoardState, targetR: number, targetC: number, color: PieceColor): number {
  let count = 0;
  const board = state.board;

  // Pawn attacks
  const pawnDir = color === 'w' ? 1 : -1;
  const pr = targetR + pawnDir;
  if (pr >= 0 && pr < 8) {
    for (const dc of [-1, 1]) {
      const pc = targetC + dc;
      if (pc >= 0 && pc < 8) {
        const p = board[pr]?.[pc];
        if (p && p.color === color && p.type === 'p') count += 1;
      }
    }
  }

  // Knights
  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightDeltas) {
    const r = targetR + dr;
    const c = targetC + dc;
    const p = board[r]?.[c];
    if (p && p.color === color && p.type === 'n') count += 1;
  }

  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const p = board[targetR + dr]?.[targetC + dc];
      if (p && p.color === color && p.type === 'k') count += 1;
    }
  }

  // Sliders (bishops/rooks/queens)
  const rays: [number, number, ('b' | 'r' | 'q')[]][] = [
    [-1, -1, ['b', 'q']], [-1, 1, ['b', 'q']],
    [1, -1, ['b', 'q']], [1, 1, ['b', 'q']],
    [-1, 0, ['r', 'q']], [1, 0, ['r', 'q']],
    [0, -1, ['r', 'q']], [0, 1, ['r', 'q']],
  ];
  for (const [dr, dc, types] of rays) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[r]?.[c];
      if (p) {
        if (p.color === color && types.includes(p.type as 'b' | 'r' | 'q')) {
          count += 1;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return count;
}

export const CenterControlCard: React.FC<CenterControlCardProps> = ({ state }) => {
  const matrix = useMemo(() => {
    let whiteInner = 0;
    let blackInner = 0;
    const cells = CENTER_RANKS.map((r) =>
      CENTER_FILES.map((c) => {
        const w = countAttackers(state, r, c, 'w');
        const b = countAttackers(state, r, c, 'b');
        const isInner = (r === 3 || r === 4) && (c === 3 || c === 4);
        if (isInner) {
          whiteInner += w;
          blackInner += b;
        }
        return {
          sq: `${FILE_LABELS[c]}${8 - r}`,
          w,
          b,
          diff: w - b,
          isInner,
        };
      })
    );
    return { cells, whiteInner, blackInner };
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Grid3x3 className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Center Control Matrix (c3–f6)
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          Inner 4: W {matrix.whiteInner} · B {matrix.blackInner}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1">
        {matrix.cells.flat().map((cell) => {
          const bg =
            cell.diff > 0
              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-900 dark:text-emerald-200'
              : cell.diff < 0
              ? 'bg-sky-500/15 border-sky-500/50 text-sky-900 dark:text-sky-200'
              : 'bg-stone-50 dark:bg-zinc-950 border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-400';
          return (
            <div
              key={cell.sq}
              className={`rounded-md border px-2 py-1.5 text-center font-mono tabular-nums ${bg} ${
                cell.isInner ? 'ring-1 ring-amber-400/70' : ''
              }`}
              title={`${cell.sq}: White ${cell.w} attackers vs Black ${cell.b} attackers`}
            >
              <div className="text-[10px] opacity-75">{cell.sq}</div>
              <div className="text-xs font-bold">
                {cell.w}/{cell.b}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[10px] text-stone-500 dark:text-zinc-400">
        <span>Format: White / Black attackers</span>
        <span>Amber outline = Inner center (d4, e4, d5, e5)</span>
      </div>
    </div>
  );
};
