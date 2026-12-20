import React, { useMemo } from 'react';
import type { BoardState } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';
import { Compass } from 'lucide-react';

interface KingDistanceCardProps {
  state: BoardState;
}

export const KingDistanceCard: React.FC<KingDistanceCardProps> = ({ state }) => {
  const info = useMemo(() => {
    let wr = -1, wc = -1, br = -1, bc = -1;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (!p || p.type !== 'k') continue;
        if (p.color === 'w') { wr = r; wc = c; }
        else { br = r; bc = c; }
      }
    }
    if (wr === -1 || br === -1) return null;

    const dr = Math.abs(wr - br);
    const dc = Math.abs(wc - bc);
    const chebyshev = Math.max(dr, dc);
    const manhattan = dr + dc;

    let opposition = 'None';
    if ((dr === 0 && dc === 2) || (dc === 0 && dr === 2)) {
      opposition = 'Direct opposition';
    } else if ((dr === 0 && dc > 2 && dc % 2 === 0) || (dc === 0 && dr > 2 && dr % 2 === 0)) {
      opposition = 'Distant opposition';
    } else if (dr === 2 && dc === 2) {
      opposition = 'Diagonal opposition';
    }

    const holder =
      opposition !== 'None'
        ? state.turn === 'w'
          ? 'Black holds opposition'
          : 'White holds opposition'
        : null;

    return {
      wSq: coordToSq(wr, wc),
      bSq: coordToSq(br, bc),
      chebyshev,
      manhattan,
      opposition,
      holder,
    };
  }, [state]);

  if (!info) return null;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            King Distance &amp; Opposition
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {info.wSq} ↔ {info.bSq}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center text-[11px]">
        <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[10px] font-sans text-stone-500 dark:text-zinc-400">King Moves</div>
          <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">{info.chebyshev}</div>
        </div>
        <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[10px] font-sans text-stone-500 dark:text-zinc-400">Manhattan</div>
          <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">{info.manhattan}</div>
        </div>
        <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[10px] font-sans text-stone-500 dark:text-zinc-400">Opposition</div>
          <div className={`text-[11px] font-sans font-semibold leading-tight pt-0.5 ${info.opposition !== 'None' ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-500 dark:text-zinc-400'}`}>
            {info.opposition === 'None' ? 'No' : info.opposition.replace(' opposition', '')}
          </div>
        </div>
      </div>

      {info.holder && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
          {info.opposition} — {info.holder}.
        </p>
      )}
    </div>
  );
};
