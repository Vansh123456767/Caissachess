import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';
import { Flag } from 'lucide-react';

interface OutpostsAndPassersCardProps {
  state: BoardState;
}

function isPassedPawn(state: BoardState, r: number, c: number, color: PieceColor): boolean {
  const opp: PieceColor = color === 'w' ? 'b' : 'w';
  const rStart = color === 'w' ? 0 : r + 1;
  const rEnd = color === 'w' ? r : 8;
  for (let rr = rStart; rr < rEnd; rr++) {
    for (let cc = Math.max(0, c - 1); cc <= Math.min(7, c + 1); cc++) {
      const p = state.board[rr]?.[cc];
      if (p && p.color === opp && p.type === 'p') return false;
    }
  }
  return true;
}

function isKnightOutpost(state: BoardState, r: number, c: number, color: PieceColor): boolean {
  // White outpost ranks 4..6 => row indices 4..2; Black outpost ranks 5..3 => row indices 3..5
  const inEnemyZone = color === 'w' ? r >= 2 && r <= 4 : r >= 3 && r <= 5;
  if (!inEnemyZone) return false;
  const opp: PieceColor = color === 'w' ? 'b' : 'w';
  const rStart = color === 'w' ? 0 : r + 1;
  const rEnd = color === 'w' ? r : 8;
  for (let rr = rStart; rr < rEnd; rr++) {
    for (const cc of [c - 1, c + 1]) {
      if (cc < 0 || cc > 7) continue;
      const p = state.board[rr]?.[cc];
      if (p && p.color === opp && p.type === 'p') return false;
    }
  }
  return true;
}

export const OutpostsAndPassersCard: React.FC<OutpostsAndPassersCardProps> = ({ state }) => {
  const info = useMemo(() => {
    const passers: { color: PieceColor; sq: string; steps: number }[] = [];
    const outposts: { color: PieceColor; sq: string }[] = [];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (!p) continue;
        if (p.type === 'p' && isPassedPawn(state, r, c, p.color)) {
          passers.push({
            color: p.color,
            sq: coordToSq(r, c),
            steps: p.color === 'w' ? r : 7 - r,
          });
        } else if (p.type === 'n' && isKnightOutpost(state, r, c, p.color)) {
          outposts.push({ color: p.color, sq: coordToSq(r, c) });
        }
      }
    }

    return {
      passers: passers.sort((a, b) => a.steps - b.steps),
      outposts,
    };
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flag className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Passed Pawns &amp; Outposts
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {info.passers.length} passer{info.passers.length === 1 ? '' : 's'} · {info.outposts.length} outpost{info.outposts.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="space-y-2 text-xs">
        <div>
          <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400 mb-1">
            Passed Pawns
          </div>
          {info.passers.length === 0 ? (
            <p className="text-stone-500 dark:text-zinc-400">No passed pawns on the board yet.</p>
          ) : (
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono tabular-nums text-stone-800 dark:text-zinc-200">
              {info.passers.map((p) => (
                <span key={`${p.color}-${p.sq}`}>
                  {p.color === 'w' ? 'White' : 'Black'} {p.sq} ({p.steps} to promote)
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-stone-100 dark:border-zinc-800/70">
          <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400 mb-1">
            Knight Outposts
          </div>
          {info.outposts.length === 0 ? (
            <p className="text-stone-500 dark:text-zinc-400">No unchaseable knight outposts detected.</p>
          ) : (
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono tabular-nums text-stone-800 dark:text-zinc-200">
              {info.outposts.map((o) => (
                <span key={`${o.color}-${o.sq}`}>
                  {o.color === 'w' ? 'White' : 'Black'} N{o.sq}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
