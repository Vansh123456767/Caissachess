import React, { useMemo } from 'react';
import type { BoardState, PieceColor, PieceType } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';
import { List } from 'lucide-react';

interface PieceRosterCardProps {
  state: BoardState;
}

const ORDER: PieceType[] = ['k', 'q', 'r', 'b', 'n', 'p'];
const SYM: Record<PieceType, string> = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: 'P' };

export const PieceRosterCard: React.FC<PieceRosterCardProps> = ({ state }) => {
  const roster = useMemo(() => {
    const build = (color: PieceColor) => {
      const grouped: Record<PieceType, string[]> = { k: [], q: [], r: [], b: [], n: [], p: [] };
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = state.board[r]?.[c];
          if (p && p.color === color) grouped[p.type].push(coordToSq(r, c));
        }
      }
      return ORDER.filter((t) => grouped[t].length > 0).map((t) => ({
        label: SYM[t],
        squares: grouped[t].sort().join(', '),
      }));
    };
    return { w: build('w'), b: build('b') };
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <List className="w-4 h-4 text-emerald-600 shrink-0" />
        <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
          Piece Roster (by Square)
        </h3>
      </div>

      <div className="space-y-2.5 text-xs">
        <div>
          <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400 mb-1">
            White Pieces
          </div>
          <p className="font-mono tabular-nums text-stone-800 dark:text-zinc-200 leading-relaxed">
            {roster.w.map((g) => `${g.label}: ${g.squares}`).join(' · ')}
          </p>
        </div>

        <div className="pt-2 border-t border-stone-100 dark:border-zinc-800/70">
          <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400 mb-1">
            Black Pieces
          </div>
          <p className="font-mono tabular-nums text-stone-800 dark:text-zinc-200 leading-relaxed">
            {roster.b.map((g) => `${g.label}: ${g.squares}`).join(' · ')}
          </p>
        </div>
      </div>
    </div>
  );
};
