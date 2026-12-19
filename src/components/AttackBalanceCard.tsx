import React, { useMemo, useState } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';
import { Grid } from 'lucide-react';

interface AttackBalanceCardProps {
  state: BoardState;
}

type GridFilter = 'all' | 'contested' | 'white' | 'black';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function countSquareAttackers(
  state: BoardState,
  targetR: number,
  targetC: number,
  color: PieceColor
): number {
  let count = 0;
  const board = state.board;

  // Pawns
  const pawnDir = color === 'w' ? 1 : -1;
  const pr = targetR + pawnDir;
  if (pr >= 0 && pr < 8) {
    for (const dc of [-1, 1]) {
      const p = board[pr]?.[targetC + dc];
      if (p && p.color === color && p.type === 'p') count += 1;
    }
  }

  // Knights
  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightDeltas) {
    const p = board[targetR + dr]?.[targetC + dc];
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

  // Sliders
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

export const AttackBalanceCard: React.FC<AttackBalanceCardProps> = ({ state }) => {
  const [filter, setFilter] = useState<GridFilter>('all');
  const [selectedSq, setSelectedSq] = useState<string>('e4');

  const data = useMemo(() => {
    const cells: {
      sq: string;
      r: number;
      c: number;
      w: number;
      b: number;
      diff: number;
      occupant: string | null;
    }[] = [];
    let whiteDom = 0;
    let blackDom = 0;
    let contested = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const w = countSquareAttackers(state, r, c, 'w');
        const b = countSquareAttackers(state, r, c, 'b');
        const diff = w - b;
        if (diff > 0) whiteDom += 1;
        else if (diff < 0) blackDom += 1;
        if (w > 0 && b > 0) contested += 1;
        const p = state.board[r]?.[c];
        cells.push({
          sq: coordToSq(r, c),
          r,
          c,
          w,
          b,
          diff,
          occupant: p ? `${p.color === 'w' ? 'White' : 'Black'} ${p.type.toUpperCase()}` : null,
        });
      }
    }

    return { cells, whiteDom, blackDom, contested };
  }, [state]);

  const activeCell =
    data.cells.find((c) => c.sq === selectedSq) || data.cells[0];

  const isHighlighted = (cell: (typeof data.cells)[number]) => {
    if (filter === 'all') return true;
    if (filter === 'contested') return cell.w > 0 && cell.b > 0;
    if (filter === 'white') return cell.diff > 0;
    return cell.diff < 0;
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Grid className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Attack Balance Map (64 Squares)
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          W {data.whiteDom} · B {data.blackDom} · Contested {data.contested}
        </span>
      </div>

      <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg">
        {(
          [
            ['all', 'All'],
            ['white', 'White'],
            ['black', 'Black'],
            ['contested', 'Contested'],
          ] as [GridFilter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`flex-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === id
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-8 gap-0.5 max-w-[288px] mx-auto">
        {data.cells.map((cell) => {
          const shown = isHighlighted(cell);
          const colorCls = !shown
            ? 'bg-stone-100 dark:bg-zinc-950 text-stone-300 dark:text-zinc-700'
            : cell.diff >= 2
            ? 'bg-emerald-600/35 text-emerald-950 dark:text-emerald-100'
            : cell.diff === 1
            ? 'bg-emerald-500/20 text-emerald-900 dark:text-emerald-200'
            : cell.diff <= -2
            ? 'bg-sky-600/35 text-sky-950 dark:text-sky-100'
            : cell.diff === -1
            ? 'bg-sky-500/20 text-sky-900 dark:text-sky-200'
            : cell.w > 0 && cell.b > 0
            ? 'bg-amber-500/20 text-amber-900 dark:text-amber-200'
            : 'bg-stone-50 dark:bg-zinc-950 text-stone-400 dark:text-zinc-600';

          const isSelected = cell.sq === selectedSq;
          const label =
            cell.diff > 0 ? `+${cell.diff}` : cell.diff < 0 ? `${cell.diff}` : cell.w > 0 ? '=' : '·';

          return (
            <button
              key={cell.sq}
              type="button"
              onClick={() => setSelectedSq(cell.sq)}
              title={`${cell.sq}: W ${cell.w} / B ${cell.b}`}
              className={`h-8 w-full rounded-[4px] font-mono tabular-nums text-[10px] font-semibold flex items-center justify-center transition-colors ${colorCls} ${
                isSelected ? 'ring-2 ring-stone-900 dark:ring-zinc-100' : ''
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-stone-500 dark:text-zinc-400 max-w-[288px] mx-auto px-0.5">
        {FILES.map((f) => (
          <span key={f} className="w-8 text-center">
            {f}
          </span>
        ))}
      </div>

      <div className="pt-2 border-t border-stone-100 dark:border-zinc-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono tabular-nums text-stone-900 dark:text-zinc-100 font-semibold">
          {activeCell.sq}: White {activeCell.w} · Black {activeCell.b}
        </span>
        <span className="text-stone-500 dark:text-zinc-400">
          {activeCell.occupant || 'Empty square'}
        </span>
      </div>
    </div>
  );
};
