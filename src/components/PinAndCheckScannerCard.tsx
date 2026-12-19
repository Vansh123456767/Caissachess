import React, { useMemo } from 'react';
import type { BoardState, PieceColor, PieceType } from '../types/chess';
import {
  coordToSq,
  getLegalMoves,
  isInCheck,
  makeMove,
} from '../engine/chessEngine';
import { Crosshair } from 'lucide-react';

interface PinAndCheckScannerCardProps {
  state: BoardState;
}

interface PinItem {
  pinnedColor: PieceColor;
  pinnerSq: string;
  pinnerType: PieceType;
  pinnedSq: string;
  pinnedType: PieceType;
  kingSq: string;
  axis: 'File' | 'Rank' | 'Diagonal';
}

const PIECE_LETTER: Record<PieceType, string> = {
  k: 'K',
  q: 'Q',
  r: 'R',
  b: 'B',
  n: 'N',
  p: 'P',
};

const SLIDER_DIRS: { dr: number; dc: number; types: PieceType[]; axis: PinItem['axis'] }[] = [
  { dr: -1, dc: 0, types: ['r', 'q'], axis: 'File' },
  { dr: 1, dc: 0, types: ['r', 'q'], axis: 'File' },
  { dr: 0, dc: -1, types: ['r', 'q'], axis: 'Rank' },
  { dr: 0, dc: 1, types: ['r', 'q'], axis: 'Rank' },
  { dr: -1, dc: -1, types: ['b', 'q'], axis: 'Diagonal' },
  { dr: -1, dc: 1, types: ['b', 'q'], axis: 'Diagonal' },
  { dr: 1, dc: -1, types: ['b', 'q'], axis: 'Diagonal' },
  { dr: 1, dc: 1, types: ['b', 'q'], axis: 'Diagonal' },
];

function findPinsForColor(state: BoardState, kingColor: PieceColor): PinItem[] {
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r]?.[c];
      if (p && p.color === kingColor && p.type === 'k') {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return [];

  const pins: PinItem[] = [];
  const kingSq = coordToSq(kr, kc);
  const opp: PieceColor = kingColor === 'w' ? 'b' : 'w';

  for (const dir of SLIDER_DIRS) {
    let r = kr + dir.dr;
    let c = kc + dir.dc;
    let candidate: { sq: string; type: PieceType } | null = null;

    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = state.board[r]?.[c];
      if (p) {
        if (!candidate) {
          if (p.color === kingColor) {
            candidate = { sq: coordToSq(r, c), type: p.type };
          } else {
            break;
          }
        } else {
          if (p.color === opp && dir.types.includes(p.type)) {
            pins.push({
              pinnedColor: kingColor,
              pinnerSq: coordToSq(r, c),
              pinnerType: p.type,
              pinnedSq: candidate.sq,
              pinnedType: candidate.type,
              kingSq,
              axis: dir.axis,
            });
          }
          break;
        }
      }
      r += dir.dr;
      c += dir.dc;
    }
  }

  return pins;
}

export const PinAndCheckScannerCard: React.FC<PinAndCheckScannerCardProps> = ({ state }) => {
  const report = useMemo(() => {
    const whitePins = findPinsForColor(state, 'w');
    const blackPins = findPinsForColor(state, 'b');
    const allPins = [...whitePins, ...blackPins];
    const sideInCheck = isInCheck(state.board, state.turn, state.variant);
    const opp: PieceColor = state.turn === 'w' ? 'b' : 'w';

    const checkingMoves: string[] = [];
    const legal = getLegalMoves(state);
    for (const mv of legal) {
      const res = makeMove(state, mv);
      if (isInCheck(res.next.board, opp, state.variant)) {
        checkingMoves.push(res.san);
      }
      if (checkingMoves.length >= 12) break;
    }

    return {
      allPins,
      sideInCheck,
      checkingMoves,
    };
  }, [state]);

  const turnLabel = state.turn === 'w' ? 'White' : 'Black';

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Pins &amp; Checking Moves
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {report.allPins.length} pin{report.allPins.length === 1 ? '' : 's'} · {report.checkingMoves.length} check{report.checkingMoves.length === 1 ? '' : 's'}
        </span>
      </div>

      {report.sideInCheck && (
        <div className="text-xs font-semibold text-rose-700 dark:text-rose-400">
          {turnLabel} king is currently in check.
        </div>
      )}

      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">
          Absolute Pins
        </div>
        {report.allPins.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            No pieces are currently pinned to either king.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100 dark:divide-zinc-800/70">
            {report.allPins.map((pin) => (
              <li
                key={`${pin.pinnerSq}-${pin.pinnedSq}-${pin.kingSq}`}
                className="py-1.5 flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-stone-800 dark:text-zinc-200 font-mono tabular-nums">
                  {PIECE_LETTER[pin.pinnerType]}{pin.pinnerSq} pins {PIECE_LETTER[pin.pinnedType]}{pin.pinnedSq} to {pin.kingSq}
                </span>
                <span className="text-[11px] text-stone-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                  {pin.pinnedColor === 'w' ? 'White' : 'Black'} · {pin.axis}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="pt-2 border-t border-stone-100 dark:border-zinc-800/70 space-y-1.5">
        <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">
          Available Checks for {turnLabel}
        </div>
        {report.checkingMoves.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            No legal checking moves in this position.
          </p>
        ) : (
          <p className="text-xs font-mono tabular-nums text-stone-800 dark:text-zinc-200 leading-relaxed">
            {report.checkingMoves.join(' · ')}
          </p>
        )}
      </div>
    </div>
  );
};
