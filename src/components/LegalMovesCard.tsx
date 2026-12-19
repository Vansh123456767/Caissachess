import React, { useMemo, useState } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { getLegalMoves, isInCheck, makeMove } from '../engine/chessEngine';
import { ListChecks } from 'lucide-react';

interface LegalMovesCardProps {
  state: BoardState;
}

type MoveFilter = 'all' | 'checks' | 'captures' | 'special' | 'quiet';

export const LegalMovesCard: React.FC<LegalMovesCardProps> = ({ state }) => {
  const [filter, setFilter] = useState<MoveFilter>('all');

  const breakdown = useMemo(() => {
    const opp: PieceColor = state.turn === 'w' ? 'b' : 'w';
    const checks: string[] = [];
    const captures: string[] = [];
    const special: string[] = [];
    const quiet: string[] = [];
    const all: string[] = [];

    for (const mv of getLegalMoves(state)) {
      const res = makeMove(state, mv);
      const san = res.san;
      all.push(san);

      const givesCheck = isInCheck(res.next.board, opp, state.variant) || san.includes('#') || san.includes('+');
      const isSpecial = Boolean(mv.promotion || mv.isCastle || mv.isEnPassant);
      const isCap = Boolean(mv.captured);

      if (givesCheck) checks.push(san);
      else if (isSpecial) special.push(san);
      else if (isCap) captures.push(san);
      else quiet.push(san);
    }

    return { all, checks, captures, special, quiet };
  }, [state]);

  const visibleMoves =
    filter === 'all'
      ? breakdown.all
      : filter === 'checks'
      ? breakdown.checks
      : filter === 'captures'
      ? breakdown.captures
      : filter === 'special'
      ? breakdown.special
      : breakdown.quiet;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Legal Moves ({state.turn === 'w' ? 'White' : 'Black'})
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {breakdown.all.length} total
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg">
        {(
          [
            ['all', `All (${breakdown.all.length})`],
            ['checks', `Checks (${breakdown.checks.length})`],
            ['captures', `Captures (${breakdown.captures.length})`],
            ['special', `Special (${breakdown.special.length})`],
            ['quiet', `Quiet (${breakdown.quiet.length})`],
          ] as [MoveFilter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filter === id
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visibleMoves.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-zinc-400">
          No legal moves in this category.
        </p>
      ) : (
        <p className="text-xs font-mono tabular-nums text-stone-800 dark:text-zinc-200 leading-relaxed max-h-28 overflow-y-auto thin-scroll">
          {visibleMoves.join(' · ')}
        </p>
      )}
    </div>
  );
};
