import React, { useMemo } from 'react';
import type { BoardState, PieceType } from '../types/chess';
import { coordToSq, getLegalMoves, isInCheck, makeMove } from '../engine/chessEngine';
import { findHangingSquares } from '../engine/aiSearch';
import { Crosshair, ShieldAlert } from 'lucide-react';

interface TacticalRadarCardProps {
  state: BoardState;
  onPlaySan?: (san: string) => void;
}

const PIECE_NAME: Record<PieceType, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

const PIECE_VALUE: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const TacticalRadarCard: React.FC<TacticalRadarCardProps> = ({
  state,
  onPlaySan,
}) => {
  const scan = useMemo(() => {
    const inCheckNow = isInCheck(state.board, state.turn, state.variant);
    const legal = getLegalMoves(state);
    const hangingSet = findHangingSquares(state);

    const hangingList: { sq: string; piece: string; color: string }[] = [];
    hangingSet.forEach((sq) => {
      const f = sq.charCodeAt(0) - 97;
      const r = 8 - parseInt(sq[1], 10);
      const pc = state.board[r]?.[f];
      if (pc) {
        hangingList.push({
          sq,
          piece: PIECE_NAME[pc.type],
          color: pc.color === 'w' ? 'White' : 'Black',
        });
      }
    });

    const captures: { san: string; gain: number; targetSq: string }[] = [];
    const checks: string[] = [];

    for (const mv of legal) {
      const res = makeMove(state, mv);
      if (res.san.includes('+') || res.san.includes('#')) {
        checks.push(res.san);
      }
      if (mv.captured) {
        const gain = (PIECE_VALUE[mv.captured] || 0) - (PIECE_VALUE[mv.piece] || 0);
        captures.push({
          san: res.san,
          gain,
          targetSq: coordToSq(mv.to[0], mv.to[1]),
        });
      }
    }

    captures.sort((a, b) => b.gain - a.gain);

    return {
      inCheckNow,
      hangingList: hangingList.slice(0, 6),
      captures: captures.slice(0, 6),
      checks: checks.slice(0, 6),
    };
  }, [state]);

  const sideLabel = state.turn === 'w' ? 'White' : 'Black';

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-amber-500 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Threat &amp; Capture Scanner
          </h3>
        </div>
        <span className="text-[11px] font-mono text-stone-500 dark:text-zinc-400">
          {sideLabel} to move
        </span>
      </div>

      {scan.inCheckNow && (
        <div className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-900 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>{sideLabel} King is currently in check!</span>
        </div>
      )}

      <div className="space-y-2 text-xs">
        {/* Hanging pieces */}
        <div>
          <div className="text-[11px] font-semibold text-stone-500 dark:text-zinc-400 mb-1">
            Undefended / Hanging Pieces
          </div>
          {scan.hangingList.length === 0 ? (
            <p className="text-[11px] text-stone-500 dark:text-zinc-400">
              All pieces are currently defended.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {scan.hangingList.map((h) => (
                <span
                  key={`${h.color}-${h.sq}`}
                  className="px-2 py-0.5 rounded border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 font-mono text-[11px] text-amber-800 dark:text-amber-300"
                >
                  {h.color[0]}-{h.piece}@{h.sq}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Immediate captures */}
        <div>
          <div className="text-[11px] font-semibold text-stone-500 dark:text-zinc-400 mb-1">
            Available Captures ({scan.captures.length})
          </div>
          {scan.captures.length === 0 ? (
            <p className="text-[11px] text-stone-500 dark:text-zinc-400">No legal captures right now.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {scan.captures.map((c) => (
                <button
                  key={c.san}
                  type="button"
                  onClick={() => onPlaySan?.(c.san)}
                  className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 hover:border-emerald-500 font-mono text-[11px] text-stone-800 dark:text-zinc-200 transition-colors"
                >
                  {c.san}
                  {c.gain > 0 ? <span className="text-emerald-600 dark:text-emerald-400 ml-1">+{c.gain}</span> : null}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Checking moves */}
        {scan.checks.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold text-stone-500 dark:text-zinc-400 mb-1">
              Forcing Checks ({scan.checks.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {scan.checks.map((chk) => (
                <button
                  key={chk}
                  type="button"
                  onClick={() => onPlaySan?.(chk)}
                  className="px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 transition-colors"
                >
                  {chk}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
